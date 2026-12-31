#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use tauri::webview::WebviewBuilder;

#[cfg(feature = "local-db")]
mod db;
mod policy;
mod site_route;

const LAUNCHER_VERSION: &str = env!("MUZIC_LAUNCHER_VERSION");
const GAME_VERSION: &str = env!("MUZIC_GAME_VERSION");
const BUILD_CHANNEL: &str = env!("MUZIC_CHANNEL");
const BUILD_DATE: &str = env!("MUZIC_BUILD_DATE");
const CHANGELOG_URL: &str = env!("MUZIC_CHANGELOG_URL");

/// Atajos dentro del webview del juego. El webview remoto no puede invocar
/// comandos Tauri directamente; en lugar de navegar (lo que podía dejar una
/// página de error del servidor), escribe la acción en el fragmento de la URL
/// y el watcher del launcher la lee y ejecuta sin recargar ni hacer peticiones.
const GAME_SHORTCUT_SCRIPT: &str = r#"
(() => {
  const altMap = { F1: 'minimize', F2: 'hub', F3: 'maximize', F4: 'close', F6: 'refresh', F7: 'profile', F8: 'downloads' };
  const ctrlMap = { H: 'hub', Q: 'close', M: 'minimize', X: 'maximize' };
  window.__muzicLauncherAction = function (kind, arg) {
    try {
      const url = new URL(window.location.href);
      const params = new URLSearchParams(url.hash.replace(/^#/, ''));
      params.set('launcher_kind', String(kind || ''));
      params.set('launcher_action', String(kind || '') + '@' + Date.now());
      if (arg) params.set('launcher_arg', String(arg)); else params.delete('launcher_arg');
      url.hash = params.toString();
      window.history.replaceState(null, '', url.toString());
      return true;
    } catch (e) {
      return false;
    }
  };
  window.addEventListener('keydown', (event) => {
    let action = '';
    if (event.altKey && altMap[event.key]) action = altMap[event.key];
    if (event.ctrlKey && event.shiftKey && ctrlMap[event.key.toUpperCase()]) action = ctrlMap[event.key.toUpperCase()];
    if (event.key === 'Escape' && (event.altKey || event.shiftKey)) action = 'menu';
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    window.__muzicLauncherAction(action);
  }, true);
})();
"#;

/// Hook de volumen maestro inyectado antes que el código de la web del juego.
/// Envuelve `HTMLMediaElement.prototype.volume` para que el juego siga leyendo
/// y escribiendo su volumen base (0..1) mientras el valor real aplicado es
/// `base * master`. También enruta las conexiones WebAudio al destino a través
/// de una ganancia maestra por contexto.
const GAME_VOLUME_SCRIPT_TEMPLATE: &str = r#"
(function () {
  if (window.__muzicMasterVolumeInstalled) {
    try {
      if (window.__muzicSetMasterVolume) window.__muzicSetMasterVolume(__MUZIC_MASTER_VOLUME__);
    } catch (e) {}
    return;
  }
  window.__muzicMasterVolumeInstalled = true;
  var initial = Number(__MUZIC_MASTER_VOLUME__);
  if (!isFinite(initial)) initial = 100;
  var master = Math.max(0, Math.min(1, initial / 100));
  var clamp01 = function (value) {
    var n = Number(value);
    return isFinite(n) ? Math.max(0, Math.min(1, n)) : 1;
  };
  var elementBase = new WeakMap();
  var mediaProto = window.HTMLMediaElement && window.HTMLMediaElement.prototype;
  var volumeDesc = mediaProto ? Object.getOwnPropertyDescriptor(mediaProto, 'volume') : null;
  var nativeVolumeGet = volumeDesc && volumeDesc.get;
  var nativeVolumeSet = volumeDesc && volumeDesc.set;
  var applyElement = function (el) {
    if (!el || !nativeVolumeGet || !nativeVolumeSet) return;
    try {
      var base = elementBase.has(el) ? elementBase.get(el) : clamp01(nativeVolumeGet.call(el));
      elementBase.set(el, base);
      nativeVolumeSet.call(el, clamp01(base * master));
    } catch (e) {}
  };
  if (mediaProto && nativeVolumeGet && nativeVolumeSet) {
    try {
      Object.defineProperty(mediaProto, 'volume', {
        configurable: true,
        enumerable: volumeDesc.enumerable,
        get: function () {
          if (elementBase.has(this)) return elementBase.get(this);
          try { return nativeVolumeGet.call(this); } catch (e) { return 1; }
        },
        set: function (value) {
          var base = clamp01(value);
          elementBase.set(this, base);
          try { nativeVolumeSet.call(this, clamp01(base * master)); } catch (e) {}
        }
      });
    } catch (e) {}
    var nativePlay = mediaProto.play;
    if (typeof nativePlay === 'function') {
      try {
        mediaProto.play = function () {
          if (!elementBase.has(this)) applyElement(this);
          return nativePlay.apply(this, arguments);
        };
      } catch (e) {}
    }
  }
  var masterNodes = new Set();
  var audioCtor = window.AudioContext || window.webkitAudioContext;
  var audioNodeProto = window.AudioNode && window.AudioNode.prototype;
  if (audioCtor && audioCtor.prototype && typeof audioCtor.prototype.createGain === 'function' && audioNodeProto && typeof audioNodeProto.connect === 'function') {
    var nativeCreateGain = audioCtor.prototype.createGain;
    var nativeConnect = audioNodeProto.connect;
    var ctxMasters = new WeakMap();
    var getMasterNode = function (ctx) {
      var node = ctxMasters.get(ctx);
      if (!node) {
        try {
          node = nativeCreateGain.call(ctx);
          if (node && node.gain) node.gain.value = master;
          ctxMasters.set(ctx, node);
          masterNodes.add(node);
          nativeConnect.call(node, ctx.destination, 0, 0);
        } catch (e) { node = null; }
      }
      return node;
    };
    try {
      audioNodeProto.connect = function (destination) {
        try {
          var target = arguments.length > 0 ? destination : null;
          var isDest = Boolean(target) && (
            (window.AudioDestinationNode && target instanceof window.AudioDestinationNode) ||
            (this.context && target === this.context.destination)
          );
          if (isDest && this.context) {
            var masterNode = getMasterNode(this.context);
            if (masterNode) {
              var rest = Array.prototype.slice.call(arguments, 1);
              return nativeConnect.apply(this, [masterNode].concat(rest));
            }
          }
        } catch (e) {}
        return nativeConnect.apply(this, arguments);
      };
    } catch (e) {}
  }
  var updateMaster = function (value) {
    var pct = Number(value);
    if (!isFinite(pct)) pct = 100;
    pct = Math.max(0, Math.min(100, pct));
    master = pct / 100;
    masterNodes.forEach(function (node) {
      try { if (node && node.gain) node.gain.value = master; } catch (e) {}
    });
    try {
      var media = document.querySelectorAll('audio, video');
      for (var i = 0; i < media.length; i += 1) applyElement(media[i]);
    } catch (e) {}
    return pct;
  };
  window.__muzicSetMasterVolume = function (value) {
    return updateMaster(value);
  };
  window.__muzicGetMasterVolume = function () {
    return Math.round(master * 100);
  };
})();
"#;

fn game_volume_script(volume: u8) -> String {
    GAME_VOLUME_SCRIPT_TEMPLATE.replace("__MUZIC_MASTER_VOLUME__", &clamp_master_volume(volume).to_string())
}

fn apply_master_volume_to_game(app: &tauri::AppHandle, volume: u8) {
    if let Some(webview) = app.get_webview("game") {
        let _ = webview.eval(&format!(
            "window.__muzicSetMasterVolume && window.__muzicSetMasterVolume({});",
            clamp_master_volume(volume)
        ));
    }
}

fn launcher_fragment_parts(fragment: Option<&str>) -> (String, String, String, String) {
    let mut mode = String::new();
    let mut token = String::new();
    let mut kind = String::new();
    let mut arg = String::new();
    if let Some(fragment) = fragment {
        for (key, value) in url::form_urlencoded::parse(fragment.as_bytes()) {
            match key.as_ref() {
                "muzic" => mode = value.into_owned(),
                "launcher_action" => token = value.into_owned(),
                "launcher_kind" => kind = value.into_owned(),
                "launcher_arg" => arg = value.into_owned(),
                _ => {}
            }
        }
    }
    (mode, token, kind, arg)
}

fn spawn_game_bridge_watcher(app: tauri::AppHandle, require_online_flag: bool) {
    std::thread::spawn(move || {
        let mut last_mode = String::new();
        let mut last_url = String::new();
        let mut last_action = String::new();
        loop {
            if require_online_flag {
                if !GAME_ONLINE_ACTIVE.load(Ordering::SeqCst) {
                    break;
                }
            } else {
                if app.get_webview("game").is_none() {
                    break;
                }
            }
            if let Some(webview) = app.get_webview("game") {
                if let Ok(url) = webview.url() {
                    let full = url.to_string();
                    let (raw_mode, action_token, action_kind, action_arg) =
                        launcher_fragment_parts(url.fragment());
                    let mode = if raw_mode == "web" || raw_mode == "game" {
                        raw_mode
                    } else {
                        "game".to_string()
                    };
                    if let Some(win) = app.get_webview_window("launcher") {
                        if mode != last_mode {
                            last_mode = mode.clone();
                            let _ = win.eval(&format!(
                                "window.setLauncherMode && window.setLauncherMode('{}');",
                                mode
                            ));
                        }
                        if full != last_url {
                            last_url = full.clone();
                            let json = serde_json::to_string(&full).unwrap_or_else(|_| "\"\"".to_string());
                            let _ = win.eval(&format!(
                                "window.setLauncherUrl && window.setLauncherUrl({json});"
                            ));
                        }
                        if !action_token.is_empty()
                            && action_token != last_action
                            && !action_kind.is_empty()
                        {
                            last_action = action_token;
                            match action_kind.as_str() {
                                "open" => {
                                    if action_arg.starts_with("https://")
                                        || action_arg.starts_with("http://")
                                    {
                                        let _ = open_default_browser(&action_arg);
                                    }
                                }
                                "close" => {
                                    let _ = win.eval(
                                        "window.showCloseDialog && window.showCloseDialog(true);",
                                    );
                                }
                                kind if [
                                    "hub",
                                    "minimize",
                                    "maximize",
                                    "notifications",
                                    "refresh",
                                    "profile",
                                    "downloads",
                                    "theme",
                                    "menu",
                                ]
                                .contains(&kind) =>
                                {
                                    let _ = win.eval(&format!(
                                        "window.launcherShortcut && window.launcherShortcut('{}');",
                                        kind
                                    ));
                                }
                                _ => {}
                            }
                        }
                    }
                }
            }
            std::thread::sleep(Duration::from_millis(220));
        }
    });
}

static FORCE_CLOSE: AtomicBool = AtomicBool::new(false);
static LAUNCHER_FORCE_CLOSE: AtomicBool = AtomicBool::new(false);
static GAME_ONLINE_ACTIVE: AtomicBool = AtomicBool::new(false);
static GAME_WEBVIEW: Mutex<Option<tauri::Webview>> = Mutex::new(None);
static LAUNCHER_HOME_URL: OnceLock<String> = OnceLock::new();
static INSTALLER_FORCE_CLOSE: AtomicBool = AtomicBool::new(false);
static UNINSTALLER_FORCE_CLOSE: AtomicBool = AtomicBool::new(false);
static CLOSE_TIMEOUT_ACTIVE: AtomicBool = AtomicBool::new(false);
static POLICY_BLOCKED: AtomicBool = AtomicBool::new(false);
static LAST_HEARTBEAT: AtomicU64 = AtomicU64::new(0);
static INSTALLER_SETUP_PATH: OnceLock<String> = OnceLock::new();

/// En Linux, Tauri/Wry añade las webviews hijas a un `gtk::Box` vertical, lo
/// que parte la ventana en dos mitades apiladas (hub arriba, juego abajo).
/// Las movemos a un `gtk::Fixed` superpuesto: el hub (titlebar + HTML del
/// launcher) ocupa toda la ventana y el juego se coloca debajo del titlebar.
#[cfg(target_os = "linux")]
fn linux_sync_webview_layout(launcher: &tauri::WebviewWindow) {
  use gtk::prelude::*;

  let Ok(vbox) = launcher.default_vbox() else {
    return;
  };
  let mut fixed = vbox
    .children()
    .into_iter()
    .find_map(|child| child.downcast::<gtk::Fixed>().ok());

  if fixed.is_none() {
    let Some(main_widget) = vbox.children().into_iter().next() else {
      return;
    };
    vbox.remove(&main_widget);
    let overlay = gtk::Fixed::new();
    overlay.set_hexpand(true);
    overlay.set_vexpand(true);
    vbox.pack_start(&overlay, true, true, 0);
    overlay.put(&main_widget, 0, 0);
    overlay.show();
    fixed = Some(overlay);
  }

  let Some(fixed) = fixed else {
    return;
  };

  // Mueve al overlay cualquier webview hija que Tauri acabe de empaquetar en el vbox.
  for child in vbox.children() {
    if child.is::<gtk::Fixed>() {
      continue;
    }
    vbox.remove(&child);
    fixed.put(&child, 0, 40);
  }

  let Ok(physical) = launcher.inner_size() else {
    return;
  };
  let scale = launcher.scale_factor().unwrap_or(1.0);
  let logical = physical.to_logical::<f64>(scale);
  let width = logical.width.round().max(1.0) as i32;
  let height = logical.height.round().max(1.0) as i32;
  let titlebar = 40i32;

  for (index, child) in fixed.children().iter().enumerate() {
    if index == 0 {
      child.set_size_request(width, height);
      fixed.move_(child, 0, 0);
    } else {
      child.set_size_request(width, (height - titlebar).max(1));
      fixed.move_(child, 0, titlebar);
    }
  }
}

#[cfg(target_os = "linux")]
fn linux_schedule_webview_layout(app: &tauri::AppHandle) {
  let app_ui = app.clone();
  let _ = app.run_on_main_thread(move || {
    if let Some(win) = app_ui.get_webview_window("launcher") {
      linux_sync_webview_layout(&win);
    }
  });
}

/// Ajusta el webview hijo `game` para ocupar toda la ventana justo debajo del
/// titlebar (40 px lógicos). Se invoca antes/después de maximizar, al crear el
/// hijo y en cada cambio de tamaño/posición/escala de la ventana.
fn sync_game_webview_bounds(window: &tauri::WebviewWindow) {
    let Ok(size) = window.inner_size() else {
        return;
    };
    let scale = window.scale_factor().unwrap_or(1.0);
    let titlebar = (40.0 * scale).round() as u32;
    let game = GAME_WEBVIEW.lock().unwrap().clone();
    if let Some(webview) = game {
        let _ = webview.set_bounds(tauri::Rect {
            position: tauri::Position::Physical(tauri::PhysicalPosition::new(0, titlebar as i32)),
            size: tauri::Size::Physical(tauri::PhysicalSize::new(
                size.width,
                size.height.saturating_sub(titlebar).max(1),
            )),
        });
    }
}

fn sync_game_layout(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        sync_game_webview_bounds(&window);
    }
    #[cfg(target_os = "linux")]
    linux_schedule_webview_layout(app);
}

fn schedule_game_layout_sync(app: &tauri::AppHandle, delay_ms: u64) {
    let app_handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(delay_ms));
        if app_handle.get_webview_window("launcher").is_some() {
            sync_game_layout(&app_handle);
        }
    });
}

fn default_master_volume() -> u8 {
    100
}

fn clamp_master_volume(value: u8) -> u8 {
    value.min(100)
}

fn default_true() -> bool {
    true
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
struct DesktopSettings {
    #[serde(default = "default_true")]
    close_confirm: bool,
    #[serde(default = "default_true")]
    link_confirm: bool,
    #[serde(default = "default_true")]
    auto_update: bool,
    #[serde(default = "default_true")]
    tutorial_done: bool,
    #[serde(default = "default_language")]
    language: String,
    #[serde(default = "default_theme")]
    theme: String,
    #[serde(default)]
    launch_on_startup: bool,
    #[serde(default = "default_close_action")]
    close_action: String,
    #[serde(default)]
    update_channel: String,
    #[serde(default)]
    auto_switch_release: bool,
    #[serde(default)]
    release_prompted_version: String,
    #[serde(default = "default_true")]
    telemetry_enabled: bool,
    #[serde(default = "default_true")]
    seasonal_decorations: bool,
    #[serde(default = "default_master_volume")]
    master_volume: u8,
}

fn default_language() -> String {
    "es-latam".to_string()
}

fn default_theme() -> String {
    "dark".to_string()
}

fn default_close_action() -> String {
    "ask".to_string()
}

impl Default for DesktopSettings {
    fn default() -> Self {
        Self {
            close_confirm: true,
            link_confirm: true,
            auto_update: true,
            tutorial_done: false,
            language: default_language(),
            theme: default_theme(),
            launch_on_startup: false,
            close_action: default_close_action(),
            update_channel: String::new(),
            auto_switch_release: false,
            release_prompted_version: String::new(),
            telemetry_enabled: true,
            seasonal_decorations: true,
            master_volume: default_master_volume(),
        }
    }
}

struct SettingsState(Mutex<DesktopSettings>);

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug, Default)]
struct LauncherSession {
    #[serde(default)]
    guest: bool,
    #[serde(default)]
    user_id: String,
    #[serde(default)]
    username: String,
    #[serde(default)]
    display_name: String,
    #[serde(default)]
    avatar_url: String,
    #[serde(default)]
    launcher_token: String,
    #[serde(default)]
    role: String,
    #[serde(default)]
    vip: bool,
    #[serde(default)]
    label_skin: String,
    #[serde(default)]
    label_skin_animated: bool,
    #[serde(default)]
    profile_frame: String,
    #[serde(default)]
    equipped_title: String,
    #[serde(default = "default_true")]
    remember: bool,
}

struct LauncherState(Mutex<Option<LauncherSession>>);

#[derive(serde::Serialize, Clone, Debug, Default)]
struct UpdateStatus {
    state: String,
    downloaded: u64,
    total: u64,
    version: String,
    error: String,
    path: String,
    cached: bool,
}

struct UpdateState(Mutex<UpdateStatus>);

fn launcher_session_path() -> Option<std::path::PathBuf> {
    settings_path().map(|path| path.with_file_name("launcher_session.json"))
}

fn load_launcher_session() -> Option<LauncherSession> {
    let path = launcher_session_path()?;
    let data = std::fs::read_to_string(&path).ok()?;
    let session = serde_json::from_str::<LauncherSession>(&data).ok()?;
    // Reescribe el JSON sin campos heredados (access_token/refresh_token/email).
    // `launcher_token` es un token de alcance limitado (solo notificaciones).
    if let Ok(sanitized) = serde_json::to_string(&session) {
        let _ = std::fs::write(&path, sanitized);
    }
    Some(session)
}

fn save_launcher_session(session: Option<&LauncherSession>) {
    let Some(path) = launcher_session_path() else {
        return;
    };
    match session {
        Some(session) if session.remember => {
            if let Ok(data) = serde_json::to_string(session) {
                let _ = std::fs::write(path, data);
            }
        }
        _ => {
            let _ = std::fs::remove_file(path);
        }
    }
}

fn guest_name_valid(name: &str) -> bool {
    name.len() == 11
        && name.starts_with("Guest")
        && name[5..].chars().all(|character| character.is_ascii_digit())
}

fn new_guest_name() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    format!("Guest{:06}", 100000 + (nanos % 900000) as u32)
}

fn guest_session() -> LauncherSession {
    if let Some(saved) = load_launcher_session() {
        if saved.guest && guest_name_valid(&saved.display_name) {
            return saved;
        }
    }
    let name = new_guest_name();
    LauncherSession {
        guest: true,
        display_name: name.clone(),
        username: name.to_lowercase(),
        role: "guest".to_string(),
        remember: true,
        ..LauncherSession::default()
    }
}

#[cfg(target_os = "windows")]
fn hidden_command(program: &str) -> std::process::Command {
    use std::os::windows::process::CommandExt;
    let mut command = std::process::Command::new(program);
    command.creation_flags(0x08000000);
    command
}

#[cfg(not(target_os = "windows"))]
fn hidden_command(program: &str) -> std::process::Command {
    std::process::Command::new(program)
}

#[cfg(target_os = "windows")]
fn set_taskbar_identity() {
    use windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID;
    let _ = unsafe {
        SetCurrentProcessExplicitAppUserModelID(windows::core::w!("com.ciszunetwork.muzicmania"))
    };
}

#[cfg(target_os = "windows")]
fn xml_escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}

#[cfg(target_os = "windows")]
fn show_windows_toast(title: &str, body: &str) {
    use windows::core::HSTRING;
    use windows::Data::Xml::Dom::XmlDocument;
    use windows::UI::Notifications::{ToastNotification, ToastNotificationManager};

    let xml_text = format!(
        "<toast><visual><binding template=\"ToastGeneric\"><text>{}</text><text>{}</text></binding></visual></toast>",
        xml_escape(title),
        xml_escape(body)
    );
    let Ok(xml) = XmlDocument::new() else {
        return;
    };
    if xml.LoadXml(&HSTRING::from(xml_text)).is_err() {
        return;
    }
    let Ok(toast) = ToastNotification::CreateToastNotification(&xml) else {
        return;
    };
    let Ok(notifier) = ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(
        "com.ciszunetwork.muzicmania",
    )) else {
        return;
    };
    let _ = notifier.Show(&toast);
}

fn windows_build_number() -> u32 {
    read_reg_value(
        r"HKLM\SOFTWARE\Microsoft\Windows NT\CurrentVersion",
        "CurrentBuildNumber",
    )
    .and_then(|value| value.trim().parse::<u32>().ok())
    .unwrap_or(0)
}

fn write_pin_result(result: &str) {
    let path = std::env::var("APPDATA")
        .map(|base| std::path::PathBuf::from(base).join("MuzicMania"))
        .unwrap_or_else(|_| std::env::temp_dir());
    let _ = std::fs::create_dir_all(&path);
    let _ = std::fs::write(path.join("pin-result.txt"), result);
}

#[cfg(target_os = "windows")]
fn find_start_menu_shortcut(root: &std::path::Path, depth: u8) -> Option<std::path::PathBuf> {
    let entries = std::fs::read_dir(root).ok()?;
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_ascii_lowercase();
        if name == "muzicmania.lnk" {
            return Some(path);
        }
        if depth > 0 && path.is_dir() {
            if let Some(found) = find_start_menu_shortcut(&path, depth - 1) {
                return Some(found);
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn remove_user_start_menu_shortcut() {
    let Some(roaming) = std::env::var("APPDATA").ok() else {
        return;
    };
    let shortcut = std::path::PathBuf::from(roaming)
        .join("Microsoft")
        .join("Windows")
        .join("Start Menu")
        .join("Programs")
        .join("MuzicMania.lnk");
    let _ = std::fs::remove_file(shortcut);
}

#[cfg(target_os = "windows")]
fn ensure_user_start_menu_shortcut() {
    let Some(common) = std::env::var("PROGRAMDATA").ok() else {
        return;
    };
    let Some(roaming) = std::env::var("APPDATA").ok() else {
        return;
    };
    let common_programs = std::path::PathBuf::from(common)
        .join("Microsoft")
        .join("Windows")
        .join("Start Menu")
        .join("Programs");
    let Some(source) = find_start_menu_shortcut(&common_programs, 2) else {
        return;
    };
    let user_programs = std::path::PathBuf::from(roaming)
        .join("Microsoft")
        .join("Windows")
        .join("Start Menu")
        .join("Programs");
    if std::fs::create_dir_all(&user_programs).is_ok() {
        let _ = std::fs::copy(source, user_programs.join("MuzicMania.lnk"));
    }
}

#[cfg(target_os = "windows")]
fn pin_taskbar_win11() -> Result<bool, String> {
    use windows::core::factory;
    use windows::UI::Shell::{ITaskbarManagerDesktopAppSupportStatics, TaskbarManager};

    let _: ITaskbarManagerDesktopAppSupportStatics =
        factory::<TaskbarManager, ITaskbarManagerDesktopAppSupportStatics>()
            .map_err(|error| format!("desktop_support: {error}"))?;

    let manager = TaskbarManager::GetDefault().map_err(|error| error.to_string())?;
    if !manager.IsSupported().map_err(|error| error.to_string())? {
        return Err("taskbar_not_supported".to_string());
    }
    if manager
        .IsCurrentAppPinnedAsync()
        .map_err(|error| error.to_string())?
        .join()
        .map_err(|error| error.to_string())?
    {
        return Ok(true);
    }
    if !manager
        .IsPinningAllowed()
        .map_err(|error| error.to_string())?
    {
        return Err("pinning_not_allowed".to_string());
    }

    manager
        .RequestPinCurrentAppAsync()
        .map_err(|error| error.to_string())?
        .join()
        .map_err(|error| error.to_string())
}

#[cfg(target_os = "windows")]
fn pin_taskbar_legacy() -> Result<(), String> {
    let script = r#"$ErrorActionPreference = 'SilentlyContinue';
$roots = @(
  [Environment]::GetFolderPath('CommonStartMenu'),
  [Environment]::GetFolderPath('StartMenu')
);
$shortcut = @($roots | Where-Object { $_ } | ForEach-Object {
  Get-ChildItem -LiteralPath $_ -Filter 'MuzicMania.lnk' -Recurse -ErrorAction SilentlyContinue
}) | Select-Object -First 1;
if (-not $shortcut) { Write-Output 'NO_SHORTCUT'; exit 0 }
$shell = New-Object -ComObject Shell.Application;
$folder = $shell.NameSpace($shortcut.DirectoryName);
$item = $folder.ParseName($shortcut.Name);
$verbs = @($item.Verbs());
$pin = $verbs | Where-Object { $_.Name -match '(?i)taskbar|barra de tareas|tálc|tálca|taskleiste|barre des tâches|barra delle applicazioni|taakbalk|pasek zadań|görev çubuğu|شريط المهام|タスク バー|작업 표시줄|任务栏|工作列' } | Select-Object -First 1;
if ($pin) { $pin.DoIt(); Write-Output 'PINNED'; exit 0 }
try { $item.InvokeVerb('taskbarpin'); Write-Output 'PINNED'; exit 0 } catch {}
Write-Output 'NO_VERB';"#;
    let output = hidden_command("powershell")
        .args([
            "-NoProfile",
            "-NonInteractive",
            "-WindowStyle",
            "Hidden",
            "-Command",
            script,
        ])
        .output()
        .map_err(|error| error.to_string())?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    if stdout.lines().any(|line| line.trim() == "PINNED") {
        Ok(())
    } else {
        Err(stdout.trim().to_string())
    }
}

#[cfg(target_os = "windows")]
fn show_taskbar_pin_help() {
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::{
        MessageBoxW, IDYES, MB_ICONINFORMATION, MB_SETFOREGROUND, MB_TOPMOST, MB_YESNO,
        SW_SHOWNORMAL,
    };

    let message = windows::core::w!(
        "MuzicMania no pudo anclarse automáticamente.\n\n\
         Abre Inicio > MuzicMania, clic derecho > Anclar a la barra de tareas.\n\n\
         Windows couldn't pin MuzicMania automatically. Open Start > MuzicMania, right-click > Pin to taskbar.\n\n\
         ¿Abrir la lista de aplicaciones? / Open the app list?"
    );
    let caption = windows::core::w!("MuzicMania");
    let result = unsafe {
        MessageBoxW(
            None,
            message,
            caption,
            MB_YESNO | MB_ICONINFORMATION | MB_SETFOREGROUND | MB_TOPMOST,
        )
    };
    if result == IDYES {
        unsafe {
            let _ = ShellExecuteW(
                None,
                windows::core::w!("open"),
                windows::core::w!("shell:AppsFolder"),
                windows::core::PCWSTR::null(),
                windows::core::PCWSTR::null(),
                SW_SHOWNORMAL,
            );
        }
    }
}

#[cfg(target_os = "windows")]
fn request_taskbar_pin() {
    ensure_user_start_menu_shortcut();
    if windows_build_number() >= 22000 {
        match pin_taskbar_win11() {
            Ok(_) => {
                write_pin_result("pin:win11");
            }
            Err(error) => {
                write_pin_result(&format!("manual:win11:{error}"));
                show_taskbar_pin_help();
            }
        }
        return;
    }

    match pin_taskbar_legacy() {
        Ok(()) => {
            write_pin_result("pin:legacy");
        }
        Err(error) => {
            write_pin_result(&format!("manual:legacy:{error}"));
            show_taskbar_pin_help();
        }
    }
}

fn settings_path() -> Option<std::path::PathBuf> {
    let base = dirs::config_dir()?;
    let dir = base.join("MuzicMania");
    let _ = std::fs::create_dir_all(&dir);
    Some(dir.join("desktop_settings.json"))
}

fn load_settings_from_disk() -> DesktopSettings {
    if let Some(path) = settings_path() {
        if let Ok(data) = std::fs::read_to_string(&path) {
            if let Ok(mut s) = serde_json::from_str::<DesktopSettings>(&data) {
                s.master_volume = clamp_master_volume(s.master_volume);
                return s;
            }
        }
    }
    DesktopSettings::default()
}

fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}

fn launcher_log_path() -> Option<std::path::PathBuf> {
    settings_path().map(|path| path.with_file_name("launcher.log"))
}

fn append_launcher_log(level: &str, message: &str, source: &str) {
    let Some(path) = launcher_log_path() else {
        return;
    };
    let entry = serde_json::json!({
        "time": now_millis(),
        "level": level,
        "message": message,
        "source": source,
    });
    if let Ok(mut file) = std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
    {
        use std::io::Write;
        let _ = writeln!(file, "{}", entry);
    }
}

#[tauri::command]
fn launcher_log(level: String, message: String, source: Option<String>) {
    append_launcher_log(&level, &message, source.as_deref().unwrap_or("webview"));
}

#[tauri::command]
fn launcher_logs_read(limit: Option<usize>) -> Vec<serde_json::Value> {
    let Some(path) = launcher_log_path() else {
        return Vec::new();
    };
    let Ok(text) = std::fs::read_to_string(path) else {
        return Vec::new();
    };
    let max = limit.unwrap_or(200).clamp(1, 1000);
    let mut entries: Vec<serde_json::Value> = text
        .lines()
        .rev()
        .take(max)
        .filter_map(|line| serde_json::from_str::<serde_json::Value>(line).ok())
        .collect();
    entries.reverse();
    entries
}

#[tauri::command]
fn launcher_logs_clear() -> Result<(), String> {
    if let Some(path) = launcher_log_path() {
        if path.exists() {
            std::fs::remove_file(path).map_err(|error| error.to_string())?;
        }
    }
    Ok(())
}

fn rotate_launcher_log() {
    let Some(path) = launcher_log_path() else {
        return;
    };
    let Ok(metadata) = std::fs::metadata(&path) else {
        return;
    };
    if metadata.len() < 2_000_000 {
        return;
    }
    let Ok(text) = std::fs::read_to_string(&path) else {
        return;
    };
    let mut lines: Vec<&str> = text.lines().rev().take(1500).collect();
    lines.reverse();
    let _ = std::fs::write(path, format!("{}\n", lines.join("\n")));
}

fn previous_session_unclean() -> bool {
    let Some(path) = launcher_log_path() else {
        return false;
    };
    let Ok(text) = std::fs::read_to_string(path) else {
        return false;
    };
    let Some(last) = text.lines().rev().find(|line| !line.trim().is_empty()) else {
        return false;
    };
    let Ok(entry) = serde_json::from_str::<serde_json::Value>(last) else {
        return false;
    };
    let message = entry
        .get("message")
        .and_then(|value| value.as_str())
        .unwrap_or("");
    !message.starts_with("launcher_closed")
}

#[tauri::command]
fn launcher_heartbeat() {
    LAST_HEARTBEAT.store(now_millis(), Ordering::SeqCst);
}

fn curl_json(
    url: &str,
    method: &str,
    token: &str,
    body: Option<&str>,
) -> Result<serde_json::Value, String> {
    use std::io::Write;
    use std::process::Stdio;
    let mut command = hidden_command("curl");
    command.args(["-fsSL", "--max-time", "15", "-X", method, "-K", "-"]);
    if let Some(body) = body {
        command.args(["-H", "Content-Type: application/json", "--data-binary", body]);
    }
    command.arg(url);
    command.stdin(Stdio::piped());
    command.stdout(Stdio::piped());
    command.stderr(Stdio::piped());
    let mut child = command.spawn().map_err(|error| format!("curl: {error}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        let clean = token.replace(['"', '\\', '\n', '\r'], "");
        let config = format!("header = \"Authorization: Bearer {clean}\"\n");
        stdin
            .write_all(config.as_bytes())
            .map_err(|error| error.to_string())?;
    }
    let output = child
        .wait_with_output()
        .map_err(|error| error.to_string())?;
    if !output.status.success() {
        return Err(format!(
            "http_error: {}",
            String::from_utf8_lossy(&output.stderr).trim()
        ));
    }
    serde_json::from_slice(&output.stdout).map_err(|error| format!("json: {error}"))
}

#[tauri::command]
async fn launcher_changelog(limit: Option<usize>) -> Result<serde_json::Value, String> {
    let max = limit.unwrap_or(3).clamp(1, 12);
    let api_path = format!("/api/changelogs?limit={}", max);
    for attempt in 0..2 {
        if let Ok(value) = site_route::curl_json_site(&api_path, "GET", "", None) {
            if value
                .get("items")
                .and_then(|items| items.as_array())
                .map(|items| !items.is_empty())
                .unwrap_or(false)
            {
                return Ok(value);
            }
        }
        if attempt == 0 {
            std::thread::sleep(Duration::from_millis(350));
        }
    }
    // Fallback público mientras la web está pausada: el JSON vive en el repo.
    let raw_url = "https://raw.githubusercontent.com/Ciszu-Network/CiszuNetwork/main/projects/ciszugames/muzicmania/website/public/changelog.json";
    for attempt in 0..2 {
        if let Ok(value) = curl_json(raw_url, "GET", "", None) {
            if value
                .get("items")
                .and_then(|items| items.as_array())
                .map(|items| !items.is_empty())
                .unwrap_or(false)
            {
                return Ok(value);
            }
        }
        if attempt == 0 {
            std::thread::sleep(Duration::from_millis(350));
        }
    }
    Err("changelog_unavailable".to_string())
}
#[tauri::command]
async fn launcher_changelog_likes(
    state: tauri::State<'_, LauncherState>,
) -> Result<serde_json::Value, String> {
    let token = state
        .0
        .lock()
        .unwrap()
        .as_ref()
        .map(|session| if session.guest { String::new() } else { session.launcher_token.clone() })
        .unwrap_or_default();
    match site_route::curl_json_site("/api/launcher/changelog-like", "GET", &token, None) {
        Ok(value) => Ok(value),
        Err(_) => Ok(serde_json::json!({
            "success": false,
            "counts": {},
            "liked": []
        })),
    }
}

#[tauri::command]
async fn launcher_changelog_like(
    state: tauri::State<'_, LauncherState>,
    entry_id: String,
    liked: bool,
) -> Result<serde_json::Value, String> {
    let entry = entry_id.trim().to_string();
    if entry.is_empty() || entry.len() > 160 {
        return Err("invalid_entry".to_string());
    }
    let token = state
        .0
        .lock()
        .unwrap()
        .as_ref()
        .map(|session| if session.guest { String::new() } else { session.launcher_token.clone() })
        .unwrap_or_default();
    if token.is_empty() {
        return Err("unauthorized".to_string());
    }
    let body = serde_json::json!({ "entry_id": entry, "liked": liked }).to_string();
    site_route::curl_json_site(
        "/api/launcher/changelog-like",
        "POST",
        &token,
        Some(&body),
    )
}

#[tauri::command]
async fn launcher_notifications(
    state: tauri::State<'_, LauncherState>,
) -> Result<serde_json::Value, String> {
    let token = state
        .0
        .lock()
        .unwrap()
        .as_ref()
        .map(|session| session.launcher_token.clone())
        .unwrap_or_default();
    if token.is_empty() {
        return Ok(serde_json::json!({
            "notifications": [],
            "unread": 0,
            "unauthorized": false,
            "localOnly": true
        }));
    }
    site_route::curl_json_site(
        "/api/launcher/notifications?limit=50",
        "GET",
        &token,
        None,
    )
}

#[tauri::command]
async fn launcher_notifications_read(
    state: tauri::State<'_, LauncherState>,
    ids: Vec<String>,
    all: bool,
) -> Result<serde_json::Value, String> {
    let token = state
        .0
        .lock()
        .unwrap()
        .as_ref()
        .map(|session| session.launcher_token.clone())
        .unwrap_or_default();
    if token.is_empty() {
        return Ok(serde_json::json!({ "ok": false, "unauthorized": true }));
    }
    let body = serde_json::json!({ "ids": ids, "all": all }).to_string();
    site_route::curl_json_site(
        "/api/launcher/notifications",
        "PATCH",
        &token,
        Some(&body),
    )
}

fn save_settings_to_disk(settings: &DesktopSettings) {
    if let Some(path) = settings_path() {
        if let Ok(data) = serde_json::to_string(settings) {
            let _ = std::fs::write(&path, &data);
        }
    }
}

fn center_window(window: &tauri::WebviewWindow) {
    let _ = window.center();
    let Ok(Some(monitor)) = window.current_monitor() else {
        return;
    };
    let Ok(size) = window.outer_size() else {
        return;
    };
    let monitor_position = monitor.position();
    let monitor_size = monitor.size();
    let x = monitor_position.x + (monitor_size.width as i32 - size.width as i32) / 2;
    let y = monitor_position.y + (monitor_size.height as i32 - size.height as i32) / 2;
    let _ = window.set_position(tauri::PhysicalPosition::new(x, y));
}

#[tauri::command]
fn close_window(app: tauri::AppHandle) {
    CLOSE_TIMEOUT_ACTIVE.store(false, Ordering::SeqCst);
    FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.close();
    }
}

#[tauri::command]
fn cancel_close() {
    CLOSE_TIMEOUT_ACTIVE.store(false, Ordering::SeqCst);
}

fn url_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for byte in input.as_bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(*byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

fn apply_profile_patch(session: &mut LauncherSession, patch: &serde_json::Value) {
    if let Some(value) = patch.get("label_skin").and_then(serde_json::Value::as_str) {
        session.label_skin = value.to_string();
    }
    if let Some(value) = patch.get("label_skin_animated").and_then(serde_json::Value::as_bool) {
        session.label_skin_animated = value;
    } else if let Some(value) = patch.get("label_skin_animated").and_then(serde_json::Value::as_str) {
        session.label_skin_animated = value == "1" || value == "true";
    }
    if let Some(value) = patch.get("profile_frame").and_then(serde_json::Value::as_str) {
        session.profile_frame = if value.is_empty() { "default".to_string() } else { value.to_string() };
    }
    if let Some(value) = patch.get("equipped_title").and_then(serde_json::Value::as_str) {
        session.equipped_title = value.to_string();
    }
}

fn launcher_profile_payload(session: &LauncherSession) -> serde_json::Value {
    serde_json::json!({
        "label_skin": session.label_skin,
        "label_skin_animated": session.label_skin_animated,
        "profile_frame": if session.profile_frame.is_empty() { "default" } else { session.profile_frame.as_str() },
        "equipped_title": session.equipped_title,
    })
}

fn emit_launcher_profile(app: &tauri::AppHandle, payload: &serde_json::Value) {
    if let Some(win) = app.get_webview_window("launcher") {
        let text = payload.to_string();
        let _ = win.eval(&format!(
            "window.applyLauncherProfile && window.applyLauncherProfile({text});"
        ));
    }
}

fn handle_launcher_profile(app: &tauri::AppHandle, url: &tauri::Url) {
    let mut patch = serde_json::Map::new();
    for (key, value) in url.query_pairs() {
        match key.as_ref() {
            "skin" => { patch.insert("label_skin".to_string(), serde_json::Value::String(value.to_string())); }
            "animated" => { patch.insert("label_skin_animated".to_string(), serde_json::Value::Bool(value == "1")); }
            "frame" => { patch.insert("profile_frame".to_string(), serde_json::Value::String(value.to_string())); }
            "title" => { patch.insert("equipped_title".to_string(), serde_json::Value::String(value.to_string())); }
            _ => {}
        }
    }
    let patch = serde_json::Value::Object(patch);
    let state = app.state::<LauncherState>();
    let payload = {
        let mut guard = state.0.lock().unwrap();
        if let Some(session) = guard.as_mut() {
            apply_profile_patch(session, &patch);
            save_launcher_session(Some(session));
            launcher_profile_payload(session)
        } else {
            let mut fallback = LauncherSession { profile_frame: "default".to_string(), ..LauncherSession::default() };
            apply_profile_patch(&mut fallback, &patch);
            launcher_profile_payload(&fallback)
        }
    };
    emit_launcher_profile(app, &payload);
}

#[tauri::command]
fn launcher_update_profile(app: tauri::AppHandle, patch: serde_json::Value) -> serde_json::Value {
    let state = app.state::<LauncherState>();
    let payload = {
        let mut guard = state.0.lock().unwrap();
        if let Some(session) = guard.as_mut() {
            apply_profile_patch(session, &patch);
            save_launcher_session(Some(session));
            launcher_profile_payload(session)
        } else {
            let mut fallback = LauncherSession { profile_frame: "default".to_string(), ..LauncherSession::default() };
            apply_profile_patch(&mut fallback, &patch);
            launcher_profile_payload(&fallback)
        }
    };
    emit_launcher_profile(&app, &payload);
    payload
}

fn launcher_web_session(token: &str) -> Option<serde_json::Value> {
    if token.is_empty() {
        return None;
    }
    let value = site_route::curl_json_site(
        "/api/launcher/web-session",
        "POST",
        token,
        Some("{}"),
    )
    .ok()?;
    value.get("session").cloned()
}

/// Devuelve la sesión web de Supabase del launcher para inyectarla en los
/// paneles embebidos (iframe) del hub. El token del launcher no sale del
/// proceso nativo; el panel recibe la sesión por postMessage.
#[tauri::command]
async fn launcher_embed_session(app: tauri::AppHandle) -> Option<serde_json::Value> {
    let token = app
        .state::<LauncherState>()
        .0
        .lock()
        .unwrap()
        .as_ref()
        .map(|session| {
            if session.guest {
                String::new()
            } else {
                session.launcher_token.clone()
            }
        })
        .unwrap_or_default();
    if token.is_empty() {
        return None;
    }
    tauri::async_runtime::spawn_blocking(move || launcher_web_session(&token))
        .await
        .ok()
        .flatten()
}

fn launcher_web_session_script(token: &str) -> String {
    match launcher_web_session(token) {
        Some(session) => {
            let json = serde_json::to_string(&session).unwrap_or_default();
            format!(
                "window.__MUZIC_LAUNCHER__ = true; try {{ localStorage.setItem('sb-obwzzmbvkrcscqwptlqo-auth-token', JSON.stringify({json})); }} catch (e) {{}}"
            )
        }
        None => "window.__MUZIC_LAUNCHER__ = true;".to_string(),
    }
}

#[tauri::command]
fn launcher_ready(app: tauri::AppHandle, vip_enabled: Option<bool>) -> Result<(), String> {
    if POLICY_BLOCKED.load(Ordering::SeqCst) {
        let _ = app.emit("launcher-blocked", ());
        return Ok(());
    }
    let mut play_url = site_route::site_url("/play");
    let mut params: Vec<String> = Vec::new();
    let mut launcher_token = String::new();
    if let Some(session) = app.state::<LauncherState>().0.lock().unwrap().clone() {
        launcher_token = session.launcher_token.clone();
        if session.guest && guest_name_valid(&session.display_name) {
            params.push(format!("guest={}", url_encode(&session.display_name)));
        } else if !session.guest {
            // Identidad real de la sesión online: el juego la muestra en la
            // tarjeta del jugador aunque el webview no tenga sesión web propia.
            if !session.display_name.is_empty() {
                params.push(format!("name={}", url_encode(&session.display_name)));
            }
            if !session.username.is_empty() {
                params.push(format!("user={}", url_encode(&session.username)));
            }
            if !session.avatar_url.is_empty() {
                params.push(format!("avatar={}", url_encode(&session.avatar_url)));
            }
            // VIP solo llega del servidor (rol vip o staff) y solo en modo
            // online: nunca en invitado local/offline.
            if session.vip && vip_enabled.unwrap_or(true) {
                params.push("vip=1".to_string());
            }
        }
    }
    if !params.is_empty() {
        play_url.push('?');
        play_url.push_str(&params.join("&"));
    }
    play_url.push(if play_url.contains('?') { '&' } else { '?' });
    play_url.push_str("launcher=1");

    // Puente de sesión: el launcher ya está autenticado. Se pide una sesión web
    // de Supabase y se inyecta en el localStorage del webview del juego antes
    // de que arranque, para no volver a pedir login.
    let session_script = launcher_web_session_script(&launcher_token);
    if !launcher_token.is_empty() && !session_script.contains("localStorage") {
        append_launcher_log("warn", "play_online_web_session_missing", "rust");
    }

    // El juego se abre como webview hijo de la MISMA ventana del launcher.
    // Asi el titlebar propio (HUB, minimizar, maximizar, cerrar) sigue visible
    // y el juego queda debajo, igual que el modo offline pero en remoto.
    let launcher = app
        .get_webview_window("launcher")
        .ok_or_else(|| "launcher_window_missing".to_string())?;
    if let Ok(home) = launcher.url() {
        let _ = LAUNCHER_HOME_URL.set(home.to_string());
    }
    append_launcher_log(
        "info",
        &format!("play_online_child_creating url={play_url}"),
        "rust",
    );
    let master_volume = clamp_master_volume(app.state::<SettingsState>().0.lock().unwrap().master_volume);
    let _ = launcher.eval("window.showOnlineLoading && window.showOnlineLoading();");
    let _ = launcher.set_title("MuzicMania — Online");
    let _ = launcher.set_resizable(true);
    let _ = launcher.set_maximizable(true);
    let _ = launcher.unminimize();
    let _ = launcher.show();
    sync_game_layout(&app);
    let _ = launcher.maximize();
    sync_game_layout(&app);
    schedule_game_layout_sync(&app, 220);
    GAME_ONLINE_ACTIVE.store(true, Ordering::SeqCst);

    let app_handle = app.clone();
    let play_url_thread = play_url.clone();
    std::thread::spawn(move || {
        if !GAME_ONLINE_ACTIVE.load(Ordering::SeqCst) {
            return;
        }
        if let Some(existing) = app_handle.get_webview("game") {
            let _ = existing.close();
        }
        // En algunas plataformas `maximize()` se aplica de forma asíncrona;
        // esperamos un breve instante para leer el tamaño ya maximizado.
        std::thread::sleep(Duration::from_millis(120));
        if !GAME_ONLINE_ACTIVE.load(Ordering::SeqCst) {
            return;
        }
        let Some(window) = app_handle.get_webview_window("launcher") else {
            return;
        };
        let native = window.as_ref().window();
        let scale = native.scale_factor().unwrap_or(1.0);
        let physical = match native.inner_size() {
            Ok(size) => size,
            Err(error) => {
                append_launcher_log("error", &format!("play_online_size_failed: {error}"), "rust");
                return;
            }
        };
        let titlebar = (40.0 * scale).round() as u32;
        let target = match play_url_thread.parse::<tauri::Url>() {
            Ok(target) => target,
            Err(error) => {
                append_launcher_log("error", &format!("play_online_url_invalid: {error}"), "rust");
                if let Some(win) = app_handle.get_webview_window("launcher") {
                    let _ = win.eval("window.showOnlineError && window.showOnlineError();");
                }
                return;
            }
        };
        let builder = WebviewBuilder::new("game", WebviewUrl::External(target))
            .initialization_script(session_script)
            .initialization_script(GAME_SHORTCUT_SCRIPT)
            .initialization_script(game_volume_script(master_volume))
            .on_navigation({
                let nav_app = app_handle.clone();
                move |url| {
                    let path = url.path().to_string();
                    if path == "/launcher/open" {
                        if let Some((_, target)) = url.query_pairs().find(|(key, _)| key == "url") {
                            let _ = open_default_browser(target.as_ref());
                        }
                        return false;
                    }
                    if path == "/launcher/profile" {
                        handle_launcher_profile(&nav_app, url);
                        return false;
                    }
                    if path == "/launcher/presentation" {
                        if let Some((_, mode)) = url.query_pairs().find(|(key, _)| key == "mode") {
                            let mode = mode.to_string();
                            if mode == "web" || mode == "game" {
                                if let Some(win) = nav_app.get_webview_window("launcher") {
                                    let _ = win.eval(&format!(
                                        "window.setLauncherMode && window.setLauncherMode('{}');",
                                        mode
                                    ));
                                }
                            }
                        }
                        return false;
                    }
                    if path == "/launcher/exit" || path == "/launcher/close" || path.starts_with("/launcher/action/") {
                        let action = if path == "/launcher/exit" {
                            "hub"
                        } else if path == "/launcher/close" {
                            "close"
                        } else {
                            path.trim_start_matches("/launcher/action/")
                        };
                        if ["hub", "close", "minimize", "maximize", "notifications", "refresh", "profile", "downloads", "theme", "menu"].contains(&action) {
                            let action = action.to_string();
                            let app = nav_app.clone();
                            std::thread::spawn(move || {
                                std::thread::sleep(Duration::from_millis(80));
                                if let Some(win) = app.get_webview_window("launcher") {
                                    if action == "close" {
                                        let _ = win.eval("window.showCloseDialog && window.showCloseDialog(true);");
                                    } else {
                                        let _ = win.eval(&format!("window.launcherShortcut && window.launcherShortcut('{}');", action));
                                    }
                                }
                            });
                        }
                        return false;
                    }
                    true
                }
            })
            .on_page_load({
                let app_page = app_handle.clone();
                move |_webview, payload| {
                    if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                        if let Some(win) = app_page.get_webview_window("launcher") {
                            let _ = win.eval("window.hideOnlineLoading && window.hideOnlineLoading();");
                        }
                    }
                }
            });
        let position = tauri::PhysicalPosition::new(0, titlebar as i32);
        let child_size = tauri::PhysicalSize::new(
            physical.width,
            physical.height.saturating_sub(titlebar).max(1),
        );
        match native.add_child(builder, position, child_size) {
            Ok(webview) => {
                if !GAME_ONLINE_ACTIVE.load(Ordering::SeqCst) {
                    let _ = webview.close();
                    append_launcher_log("info", "play_online_child_cancelled", "rust");
                    return;
                }
                let _ = webview.set_bounds(tauri::Rect {
                    position: tauri::Position::Physical(position),
                    size: tauri::Size::Physical(child_size),
                });
                *GAME_WEBVIEW.lock().unwrap() = Some(webview);
                append_launcher_log("info", "play_online_child_created", "rust");
                sync_game_layout(&app_handle);
                schedule_game_layout_sync(&app_handle, 220);
                schedule_game_layout_sync(&app_handle, 450);

                // La web expone el modo y las acciones del launcher en el
                // fragmento (`#muzic=web|game&launcher_kind=...`). El watcher
                // mantiene titlebar, URL y acciones sin navegación HTTP.
                spawn_game_bridge_watcher(app_handle.clone(), true);
            }
            Err(error) => {
                append_launcher_log(
                    "error",
                    &format!("play_online_child_failed: {error}"),
                    "rust",
                );
                if let Some(win) = app_handle.get_webview_window("launcher") {
                    let _ = win.eval("window.showOnlineError && window.showOnlineError();");
                }
            }
        }
    });
    let _ = launcher.set_focus();
    Ok(())
}

#[tauri::command]
fn launcher_open_embed(app: tauri::AppHandle, url: String) -> Result<(), String> {
    if POLICY_BLOCKED.load(Ordering::SeqCst) {
        return Err("launcher_update_required".to_string());
    }
    if GAME_ONLINE_ACTIVE.load(Ordering::SeqCst) {
        return Err("game_active".to_string());
    }
    let target = url
        .parse::<tauri::Url>()
        .map_err(|_| "invalid_embed_url".to_string())?;
    if target.scheme() != "https" {
        return Err("invalid_embed_url".to_string());
    }
    let launcher = app
        .get_webview_window("launcher")
        .ok_or_else(|| "launcher_window_missing".to_string())?;
    if let Some(existing) = app.get_webview("game") {
        let _ = existing.close();
    }
    let token = app
        .state::<LauncherState>()
        .0
        .lock()
        .unwrap()
        .as_ref()
        .map(|session| session.launcher_token.clone())
        .unwrap_or_default();
    let session_script = launcher_web_session_script(&token);
    let master_volume = clamp_master_volume(app.state::<SettingsState>().0.lock().unwrap().master_volume);
    let _ = launcher.eval("window.hideOnlineLoading && window.hideOnlineLoading();");
    let _ = launcher.set_title("MuzicMania — Web");
    let _ = launcher.set_resizable(true);
    let _ = launcher.set_maximizable(true);
    let _ = launcher.unminimize();
    let _ = launcher.show();
    sync_game_layout(&app);
    let _ = launcher.maximize();
    sync_game_layout(&app);
    schedule_game_layout_sync(&app, 220);
    let _ = launcher.eval("window.setLauncherMode && window.setLauncherMode('web');");

    let app_handle = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_millis(120));
        let Some(window) = app_handle.get_webview_window("launcher") else {
            return;
        };
        let native = window.as_ref().window();
        let scale = native.scale_factor().unwrap_or(1.0);
        let physical = match native.inner_size() {
            Ok(size) => size,
            Err(_) => return,
        };
        let titlebar = (40.0 * scale).round() as u32;
        let position = tauri::PhysicalPosition::new(0, titlebar as i32);
        let child_size = tauri::PhysicalSize::new(
            physical.width,
            physical.height.saturating_sub(titlebar).max(1),
        );
        let builder = WebviewBuilder::new("game", WebviewUrl::External(target))
            .initialization_script(session_script)
            .initialization_script(GAME_SHORTCUT_SCRIPT)
            .initialization_script(game_volume_script(master_volume))
            .on_navigation({
                let nav_app = app_handle.clone();
                move |url| {
                    let path = url.path().to_string();
                    if path == "/launcher/open" {
                        if let Some((_, target)) = url.query_pairs().find(|(key, _)| key == "url") {
                            let _ = open_default_browser(target.as_ref());
                        }
                        return false;
                    }
                    if path == "/launcher/profile" {
                        handle_launcher_profile(&nav_app, url);
                        return false;
                    }
                    if path == "/launcher/close" {
                        if let Some(win) = nav_app.get_webview_window("launcher") {
                            let _ = win.eval("window.showCloseDialog && window.showCloseDialog(true);");
                        }
                        return false;
                    }
                    if path == "/launcher/exit" || path.starts_with("/launcher/action/") {
                        let action = if path == "/launcher/exit" {
                            "hub"
                        } else {
                            path.trim_start_matches("/launcher/action/")
                        };
                        if ["hub", "close", "minimize", "maximize", "notifications", "refresh", "profile", "downloads", "theme", "menu"].contains(&action) {
                            let action = action.to_string();
                            let app = nav_app.clone();
                            std::thread::spawn(move || {
                                std::thread::sleep(Duration::from_millis(80));
                                if let Some(win) = app.get_webview_window("launcher") {
                                    if action == "close" {
                                        let _ = win.eval("window.showCloseDialog && window.showCloseDialog(true);");
                                    } else {
                                        let _ = win.eval(&format!("window.launcherShortcut && window.launcherShortcut('{}');", action));
                                    }
                                }
                            });
                        }
                        return false;
                    }
                    true
                }
            })
            .on_page_load({
                let app_page = app_handle.clone();
                move |_webview, payload| {
                    if matches!(payload.event(), tauri::webview::PageLoadEvent::Finished) {
                        if let Some(win) = app_page.get_webview_window("launcher") {
                            let url = payload.url().to_string();
                            let json = serde_json::to_string(&url).unwrap_or_else(|_| "\"\"".to_string());
                            let _ = win.eval(&format!(
                                "window.setLauncherUrl && window.setLauncherUrl({json}); window.setLauncherMode && window.setLauncherMode('web');"
                            ));
                        }
                    }
                }
            });
        match native.add_child(builder, position, child_size) {
            Ok(webview) => {
                let _ = webview.set_bounds(tauri::Rect {
                    position: tauri::Position::Physical(position),
                    size: tauri::Size::Physical(child_size),
                });
                *GAME_WEBVIEW.lock().unwrap() = Some(webview);
                append_launcher_log("info", "launcher_embed_created", "rust");
                sync_game_layout(&app_handle);
                schedule_game_layout_sync(&app_handle, 220);
                schedule_game_layout_sync(&app_handle, 450);
                spawn_game_bridge_watcher(app_handle.clone(), false);
            }
            Err(error) => {
                append_launcher_log("error", &format!("launcher_embed_failed: {error}"), "rust");
            }
        }
    });
    Ok(())
}

#[tauri::command]
fn launcher_online_close(app: tauri::AppHandle) -> Result<(), String> {
    // Sacar la referencia del mutex ANTES de tocar la webview: `hide()` y
    // `close()` pueden disparar callbacks que intenten volver a bloquearlo.
    let game = GAME_WEBVIEW.lock().unwrap().take();
    if let Some(webview) = game {
        let _ = webview.hide();
    }
    GAME_ONLINE_ACTIVE.store(false, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("launcher") {
        let _ = win.eval("window.hideOnlineLoading && window.hideOnlineLoading();");
        let _ = win.set_title("MuzicMania");
    }
    // El cierre real se hace fuera del hilo de la UI y sin el mutex tomado.
    std::thread::spawn(move || {
        if let Some(webview) = app.get_webview("game") {
            let _ = webview.close();
        }
    });
    Ok(())
}

#[tauri::command]
fn launcher_hide_game() {
    let game = GAME_WEBVIEW.lock().unwrap().clone();
    if let Some(webview) = game {
        let _ = webview.hide();
    }
}

#[tauri::command]
fn launcher_show_game() {
    let game = GAME_WEBVIEW.lock().unwrap().clone();
    if let Some(webview) = game {
        let _ = webview.show();
    }
}

#[tauri::command]
fn launcher_set_presentation(app: tauri::AppHandle, mode: String) {
    if mode != "web" && mode != "game" {
        return;
    }
    if let Some(webview) = app.get_webview("game") {
        let _ = webview.eval(&format!(
            "window.__muzicSetPresentation && window.__muzicSetPresentation('{}');",
            mode
        ));
    }
    if let Some(win) = app.get_webview_window("launcher") {
        let _ = win.eval(&format!(
            "window.setLauncherMode && window.setLauncherMode('{}');",
            mode
        ));
    }
}

#[tauri::command]
fn launcher_set_presence(app: tauri::AppHandle, status: String) -> Result<(), String> {
    if !["active", "dnd", "offline"].contains(&status.as_str()) {
        return Err("invalid_presence".to_string());
    }
    let token = app
        .state::<LauncherState>()
        .0
        .lock()
        .unwrap()
        .as_ref()
        .map(|session| session.launcher_token.clone())
        .unwrap_or_default();
    let web_session = launcher_web_session(&token).ok_or_else(|| "no_web_session".to_string())?;
    let access = web_session
        .get("access_token")
        .and_then(|value| value.as_str())
        .ok_or_else(|| "no_web_session".to_string())?;
    let body = serde_json::json!({
        "website": "muzicmania",
        "client": "launcher",
        "status": status,
        "device": "desktop",
    })
    .to_string();
    let _ = site_route::curl_json_site(
        "/api/account/presence",
        "PUT",
        access,
        Some(&body),
    )?;
    if let Some(win) = app.get_webview_window("launcher") {
        let _ = win.eval(&format!(
            "window.setPresenceStatus && window.setPresenceStatus('{}');",
            status
        ));
    }
    if let Some(webview) = app.get_webview("game") {
        let _ = webview.eval(&format!(
            "window.__muzicSetPresence && window.__muzicSetPresence('{}');",
            status
        ));
    }
    Ok(())
}

#[tauri::command]
fn launcher_web_back(app: tauri::AppHandle) {
    if let Some(webview) = app.get_webview("game") {
        let _ = webview.eval("window.history.back();");
    }
}

#[tauri::command]
fn launcher_web_refresh(app: tauri::AppHandle) {
    if let Some(webview) = app.get_webview("game") {
        let _ = webview.eval("window.location.reload();");
    }
}

#[tauri::command]
fn launcher_web_copy_url(app: tauri::AppHandle) {
    if let Some(webview) = app.get_webview("game") {
        let _ = webview.eval(
            "navigator.clipboard && navigator.clipboard.writeText(window.location.href).catch(function(){});",
        );
    }
    if let Some(win) = app.get_webview_window("launcher") {
        let _ = win.eval("window.launcherToast && window.launcherToast('URL copiada', 'success');");
    }
}

#[tauri::command]
fn launcher_web_open_external(app: tauri::AppHandle) {
    if let Some(webview) = app.get_webview("game") {
        if let Ok(url) = webview.url() {
            let _ = open_default_browser(url.as_str());
        }
    }
}

#[tauri::command]
fn launcher_web_url(app: tauri::AppHandle) -> String {
    app.get_webview("game")
        .and_then(|webview| webview.url().ok())
        .map(|url| url.to_string())
        .unwrap_or_default()
}

#[tauri::command]
async fn launcher_site_routes() -> serde_json::Value {
    site_route::routes_snapshot()
}

#[tauri::command]
async fn launcher_site_url(site: Option<String>, path: Option<String>) -> String {
    let key = site.unwrap_or_else(|| "muzicmania".to_string());
    let clean_path = path.unwrap_or_default();
    site_route::site_url_for(&key, &clean_path)
}

#[tauri::command]
fn open_url(url: String) {
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return;
    }
    let _ = open_default_browser(&url);
}

/// Abre una URL con el navegador predeterminado del usuario.
///
/// `open::that` usa ShellExecute/`xdg-open`, que respetan la asociación del
/// sistema. No se fuerza ningún navegador: el que abre es el configurado por
/// el usuario (p. ej. Opera GX si es su predeterminado).
fn open_default_browser(url: &str) -> Result<(), String> {
    match open::that(url) {
        Ok(()) => {
            append_launcher_log("info", "browser_open_ok method=open_crate", "rust");
            return Ok(());
        }
        Err(error) => {
            append_launcher_log(
                "warn",
                &format!("browser_open_retry method=open_crate error={error}"),
                "rust",
            );
        }
    }

    #[cfg(target_os = "windows")]
    {
        // Fallbacks nativos de Windows. `cmd start` y `rundll32` usan
        // ShellExecute igual que el Explorador, así que respetan al navegador
        // predeterminado aunque la asociación de protocolo esté incompleta.
        let attempts: [(&str, &[&str]); 2] = [
            ("cmd", &["/C", "start", "", url]),
            ("rundll32", &["url.dll,FileProtocolHandler", url]),
        ];
        for (program, args) in attempts {
            match hidden_command(program).args(args).spawn() {
                Ok(_) => {
                    append_launcher_log(
                        "info",
                        &format!("browser_open_ok method={program}"),
                        "rust",
                    );
                    return Ok(());
                }
                Err(error) => {
                    append_launcher_log(
                        "warn",
                        &format!("browser_open_retry method={program} error={error}"),
                        "rust",
                    );
                }
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        match hidden_command("xdg-open").arg(url).spawn() {
            Ok(_) => {
                append_launcher_log("info", "browser_open_ok method=xdg-open", "rust");
                return Ok(());
            }
            Err(error) => {
                append_launcher_log(
                    "warn",
                    &format!("browser_open_retry method=xdg-open error={error}"),
                    "rust",
                );
            }
        }
    }

    Err("browser_open_failed".to_string())
}

#[cfg(target_os = "windows")]
const NULL_DEVICE: &str = "NUL";
#[cfg(not(target_os = "windows"))]
const NULL_DEVICE: &str = "/dev/null";

#[tauri::command]
fn server_status(url: String) -> u16 {
    // Primero HEAD (rápido); si el host/proxy rechaza HEAD o curl falla,
    // reintenta con GET para no declarar offline un servicio que sí responde.
    for extra in [Some("--head"), None] {
        let mut args: Vec<&str> = vec![
            "-sS",
            "-o",
            NULL_DEVICE,
            "-w",
            "%{http_code}",
            "--max-time",
            "6",
            "-A",
            "MuzicMania-Launcher/2",
        ];
        if let Some(flag) = extra {
            args.push(flag);
        }
        args.push(&url);
        let output = hidden_command("curl").args(&args).output();
        if let Ok(output) = output {
            let text = String::from_utf8_lossy(&output.stdout);
            if let Ok(code) = text.trim().parse::<u16>() {
                if code > 0 {
                    return code;
                }
            }
        }
    }
    0
}

#[tauri::command]
fn launcher_offline_game(app: tauri::AppHandle) -> Result<(), String> {
    if POLICY_BLOCKED.load(Ordering::SeqCst) {
        return Err("launcher_update_required".to_string());
    }
    let win = app
        .get_webview_window("launcher")
        .ok_or_else(|| "launcher_window_missing".to_string())?;
    win.set_title("MuzicMania — Offline").map_err(|e| e.to_string())?;
    win.set_resizable(true).map_err(|e| e.to_string())?;
    win.set_maximizable(true).map_err(|e| e.to_string())?;
    win.maximize().map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn offline_back_to_hub(app: tauri::AppHandle) -> Result<(), String> {
    let window = app
        .get_webview_window("launcher")
        .ok_or_else(|| "launcher_window_missing".to_string())?;
    let current = window.url().map_err(|error| error.to_string())?;
    let target = current
        .join("/index.html?offline=1")
        .map_err(|error| error.to_string())?;
    window.navigate(target).map_err(|error| error.to_string())
}

#[tauri::command]
fn offline_start_game(app: tauri::AppHandle) -> Result<(), String> {
    if POLICY_BLOCKED.load(Ordering::SeqCst) {
        return Err("launcher_update_required".to_string());
    }
    let window = app
        .get_webview_window("launcher")
        .ok_or_else(|| "launcher_window_missing".to_string())?;
    let current = window.url().map_err(|error| error.to_string())?;
    let target = current
        .join("local/index.html")
        .map_err(|error| error.to_string())?;
    window.navigate(target).map_err(|error| error.to_string())
}

#[tauri::command]
fn offline_game_close(app: tauri::AppHandle) {
    append_launcher_log("info", "launcher_closed_offline", "rust");
    LAUNCHER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(launcher) = app.get_webview_window("launcher") {
        let _ = launcher.close();
    }
}
#[tauri::command]
fn launcher_close(app: tauri::AppHandle) {
    append_launcher_log("info", "launcher_closed", "rust");
    LAUNCHER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(launcher) = app.get_webview_window("launcher") {
        let _ = launcher.close();
    }
    app.exit(0);
}

#[tauri::command]
fn launcher_minimize(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.minimize();
    }
}

#[tauri::command]
fn launcher_maximize(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.set_resizable(true);
        let _ = window.set_maximizable(true);
        let _ = window.unminimize();
        let _ = window.show();
        sync_game_layout(&app);
        if !window.is_maximized().unwrap_or(false) {
            let _ = window.maximize();
        }
        let _ = window.set_focus();
        sync_game_layout(&app);
        schedule_game_layout_sync(&app, 200);
    }
}

#[tauri::command]
fn launcher_toggle_maximize(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.set_resizable(true);
        let _ = window.set_maximizable(true);
        let _ = window.unminimize();
        let _ = window.show();
        sync_game_layout(&app);
        if window.is_maximized().unwrap_or(false) {
            let _ = window.unmaximize();
        } else {
            let _ = window.maximize();
        }
        let _ = window.set_focus();
        sync_game_layout(&app);
        schedule_game_layout_sync(&app, 200);
    }
}

#[tauri::command]
fn launcher_start_drag(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.start_dragging();
    }
}

#[tauri::command]
fn launcher_hide(app: tauri::AppHandle) {
    if let Some(launcher) = app.get_webview_window("launcher") {
        let _ = launcher.hide();
    }
}

#[tauri::command]
fn set_launch_on_startup(enabled: bool) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let exe = std::env::current_exe().map_err(|error| error.to_string())?;
        let value = format!("\"{}\"", exe.display());
        let key = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
        let output = if enabled {
            hidden_command("reg")
                .args([
                    "add",
                    key,
                    "/v",
                    "MuzicMania",
                    "/t",
                    "REG_SZ",
                    "/d",
                    &value,
                    "/f",
                ])
                .output()
        } else {
            hidden_command("reg")
                .args(["delete", key, "/v", "MuzicMania", "/f"])
                .output()
        };
        let output = output.map_err(|error| error.to_string())?;
        if enabled && !output.status.success() {
            return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
        }
    }

    #[cfg(target_os = "linux")]
    {
        let path = linux_autostart_path()
            .ok_or_else(|| "No se pudo resolver ~/.config/autostart".to_string())?;
        if enabled {
            if let Some(parent) = path.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|error| format!("No se pudo crear autostart: {error}"))?;
            }
            std::fs::write(&path, desktop_entry(true))
                .map_err(|error| format!("No se pudo escribir el autostart: {error}"))?;
        } else if path.exists() {
            std::fs::remove_file(&path)
                .map_err(|error| format!("No se pudo quitar el autostart: {error}"))?;
        }
    }

    #[cfg(target_os = "macos")]
    {
        let path = macos_launch_agent_path()
            .ok_or_else(|| "No se pudo resolver ~/Library/LaunchAgents".to_string())?;
        if enabled {
            if let Some(parent) = path.parent() {
                std::fs::create_dir_all(parent)
                    .map_err(|error| format!("No se pudo crear LaunchAgents: {error}"))?;
            }
            let exe = std::env::current_exe()
                .map_err(|error| error.to_string())?
                .display()
                .to_string()
                .replace('&', "&amp;")
                .replace('<', "&lt;")
                .replace('>', "&gt;");
            let plist = format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\">\n<dict>\n  <key>Label</key><string>network.ciszu.muzicmania</string>\n  <key>ProgramArguments</key><array><string>{exe}</string></array>\n  <key>RunAtLoad</key><true/>\n</dict>\n</plist>\n"
            );
            std::fs::write(&path, plist)
                .map_err(|error| format!("No se pudo escribir el LaunchAgent: {error}"))?;
        } else if path.exists() {
            std::fs::remove_file(&path)
                .map_err(|error| format!("No se pudo quitar el LaunchAgent: {error}"))?;
        }
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "macos")))]
    {
        let _ = enabled;
    }
    Ok(())
}

#[tauri::command]
fn launcher_cancel_close() {
    let game = GAME_WEBVIEW.lock().unwrap().clone();
    if let Some(webview) = game {
        let _ = webview.show();
    }
}

#[tauri::command]
fn get_settings(state: tauri::State<SettingsState>) -> DesktopSettings {
    state.0.lock().unwrap().clone()
}

#[tauri::command]
fn is_first_run() -> bool {
    !settings_path()
        .map(|p| p.exists())
        .unwrap_or(false)
}

#[tauri::command]
fn mark_first_run_done() {
    if let Some(path) = settings_path() {
        let settings = DesktopSettings::default();
        if let Ok(data) = serde_json::to_string(&settings) {
            let _ = std::fs::write(&path, &data);
        }
    }
}

#[derive(serde::Serialize, Clone, Debug, Default)]
struct PlatformInfo {
    os: String,
    os_label: String,
    distro: String,
    distro_id: String,
    distro_version: String,
    arch: String,
    package_format: String,
    install_path: String,
    session_type: String,
    desktop: String,
    kernel: String,
    startup_supported: bool,
    startup_enabled: bool,
}

fn read_os_release() -> std::collections::BTreeMap<String, String> {
    let mut values = std::collections::BTreeMap::new();
    if let Ok(text) = std::fs::read_to_string("/etc/os-release") {
        for line in text.lines() {
            let Some((key, value)) = line.split_once('=') else {
                continue;
            };
            values.insert(
                key.trim().to_string(),
                value.trim().trim_matches('"').to_string(),
            );
        }
    }
    values
}

fn detect_package_format() -> String {
    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("APPIMAGE").is_some() {
            return "appimage".to_string();
        }
        if std::path::Path::new("/.flatpak-info").exists()
            || std::env::var_os("FLATPAK_ID").is_some()
        {
            return "flatpak".to_string();
        }
        if std::env::var_os("SNAP").is_some() {
            return "snap".to_string();
        }
        if std::path::Path::new("/usr/lib/sysimage/rpm").exists()
            || std::path::Path::new("/var/lib/rpm").exists()
        {
            return "rpm".to_string();
        }
        if std::path::Path::new("/var/lib/dpkg/status").exists() {
            return "deb".to_string();
        }
        "portable".to_string()
    }
    #[cfg(target_os = "windows")]
    {
        "exe".to_string()
    }
    #[cfg(target_os = "macos")]
    {
        "dmg".to_string()
    }
    #[cfg(not(any(target_os = "linux", target_os = "windows", target_os = "macos")))]
    {
        std::env::consts::OS.to_string()
    }
}

fn launch_command() -> String {
    #[cfg(target_os = "linux")]
    {
        if std::path::Path::new("/.flatpak-info").exists()
            || std::env::var_os("FLATPAK_ID").is_some()
        {
            return "flatpak run network.ciszu.muzicmania".to_string();
        }
        if let Ok(snap) = std::env::var("SNAP_INSTANCE_NAME") {
            return format!("snap run {snap}");
        }
        if let Ok(appimage) = std::env::var("APPIMAGE") {
            if !appimage.trim().is_empty() {
                return format!("\"{appimage}\"");
            }
        }
    }
    let executable = std::env::current_exe()
        .map(|path| path.display().to_string())
        .unwrap_or_else(|_| "muzicmania".to_string());
    format!("\"{executable}\"")
}

fn linux_autostart_path() -> Option<std::path::PathBuf> {
    dirs::config_dir().map(|base| {
        base.join("autostart")
            .join("network.ciszu.muzicmania.desktop")
    })
}

fn linux_menu_entry_path() -> Option<std::path::PathBuf> {
    dirs::data_dir().map(|base| {
        base.join("applications")
            .join("network.ciszu.muzicmania.desktop")
    })
}

fn macos_launch_agent_path() -> Option<std::path::PathBuf> {
    dirs::home_dir().map(|home| {
        home.join("Library")
            .join("LaunchAgents")
            .join("network.ciszu.muzicmania.plist")
    })
}

fn desktop_entry(autostart: bool) -> String {
    let icon = if detect_package_format() == "flatpak" {
        "network.ciszu.muzicmania"
    } else {
        "muzicmania"
    };
    let autostart_lines = if autostart {
        "X-GNOME-Autostart-enabled=true\nX-KDE-autostart-after=panel\n"
    } else {
        ""
    };
    format!(
        "[Desktop Entry]\nType=Application\nVersion=1.0\nName=MuzicMania\nComment=Launcher de MuzicMania\nExec={}\nIcon={}\nTerminal=false\nCategories=Game;\nStartupNotify=true\n{}",
        launch_command(),
        icon,
        autostart_lines
    )
}

fn platform_info() -> PlatformInfo {
    let mut info = PlatformInfo {
        arch: detect_arch_key(),
        package_format: detect_package_format(),
        install_path: std::env::current_exe()
            .map(|path| path.display().to_string())
            .unwrap_or_default(),
        startup_supported: true,
        ..PlatformInfo::default()
    };

    #[cfg(target_os = "linux")]
    {
        let os_release = read_os_release();
        let name = os_release
            .get("NAME")
            .cloned()
            .unwrap_or_else(|| "Linux".to_string());
        let version = os_release
            .get("VERSION_ID")
            .cloned()
            .or_else(|| os_release.get("BUILD_ID").cloned())
            .unwrap_or_default();
        info.os = "linux".to_string();
        info.os_label = if version.is_empty() {
            name.clone()
        } else {
            format!("{name} {version}")
        };
        info.distro = name;
        info.distro_id = os_release.get("ID").cloned().unwrap_or_default();
        info.distro_version = version;
        info.session_type = std::env::var("XDG_SESSION_TYPE").unwrap_or_else(|_| {
            if std::env::var_os("WAYLAND_DISPLAY").is_some() {
                "wayland".to_string()
            } else if std::env::var_os("DISPLAY").is_some() {
                "x11".to_string()
            } else {
                "unknown".to_string()
            }
        });
        info.desktop = std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_default();
        info.kernel = std::fs::read_to_string("/proc/sys/kernel/osrelease")
            .map(|value| value.trim().to_string())
            .unwrap_or_default();
        info.startup_enabled = linux_autostart_path()
            .map(|path| path.exists())
            .unwrap_or(false);
    }

    #[cfg(target_os = "windows")]
    {
        info.os = "windows".to_string();
        info.os_label = detect_windows_version();
        info.distro = "Windows".to_string();
        info.distro_version = windows_build_number().to_string();
        info.session_type = "desktop".to_string();
        info.desktop = "Windows".to_string();
        info.kernel = format!("build {}", windows_build_number());
        info.startup_enabled = read_reg_value(
            r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
            "MuzicMania",
        )
        .is_some();
    }

    #[cfg(target_os = "macos")]
    {
        info.os = "macos".to_string();
        info.os_label = "macOS".to_string();
        info.distro = "macOS".to_string();
        info.session_type = "aqua".to_string();
        info.desktop = "Aqua".to_string();
        info.startup_enabled = macos_launch_agent_path()
            .map(|path| path.exists())
            .unwrap_or(false);
    }

    info
}

#[derive(serde::Serialize)]
struct LauncherBoot {
    version: String,
    game_version: String,
    channel: String,
    build_date: String,
    changelog_url: String,
    platform: PlatformInfo,
    first_run: bool,
    tutorial_done: bool,
    auto_update: bool,
    update_channel: String,
    auto_switch_release: bool,
    release_prompted_version: String,
    session: Option<LauncherSession>,
}

#[tauri::command]
fn launcher_boot(state: tauri::State<LauncherState>) -> LauncherBoot {
    let settings = load_settings_from_disk();
    let session = {
        let mut guard = state.0.lock().unwrap();
        if let Some(current) = guard.as_mut() {
            if current.guest && !guest_name_valid(&current.display_name) {
                let name = new_guest_name();
                current.display_name = name.clone();
                current.username = name.to_lowercase();
                save_launcher_session(Some(current));
            }
        }
        guard.clone()
    };
    LauncherBoot {
        version: LAUNCHER_VERSION.to_string(),
        game_version: GAME_VERSION.to_string(),
        channel: BUILD_CHANNEL.to_string(),
        build_date: BUILD_DATE.to_string(),
        changelog_url: CHANGELOG_URL.to_string(),
        platform: platform_info(),
        first_run: !settings_path().map(|path| path.exists()).unwrap_or(false),
        tutorial_done: settings.tutorial_done,
        auto_update: settings.auto_update,
        update_channel: settings_channel(&settings),
        auto_switch_release: settings.auto_switch_release,
        release_prompted_version: settings.release_prompted_version,
        session,
    }
}

#[tauri::command]
fn launcher_session(state: tauri::State<LauncherState>) -> Option<LauncherSession> {
    state.0.lock().unwrap().clone()
}

#[tauri::command]
fn launcher_guest(state: tauri::State<LauncherState>) -> LauncherSession {
    let session = guest_session();
    save_launcher_session(Some(&session));
    *state.0.lock().unwrap() = Some(session.clone());
    session
}

#[tauri::command]
fn launcher_logout(app: tauri::AppHandle, state: tauri::State<LauncherState>) {
    save_launcher_session(None);
    *state.0.lock().unwrap() = None;
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.clear_all_browsing_data();
    }
}

#[tauri::command]
fn launcher_mark_tutorial_done(state: tauri::State<SettingsState>) {
    let mut settings = state.0.lock().unwrap();
    settings.tutorial_done = true;
    save_settings_to_disk(&settings);
}

#[tauri::command]
fn launcher_show_hub(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.set_title("MuzicMania");
        let _ = window.set_always_on_top(false);
        let _ = window.set_resizable(true);
        let _ = window.set_maximizable(true);
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.maximize();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn launcher_pin_taskbar(app: tauri::AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.set_focus();
    }
    #[cfg(target_os = "windows")]
    request_taskbar_pin();
    #[cfg(target_os = "linux")]
    {
        let path = linux_menu_entry_path()
            .ok_or_else(|| "No se pudo resolver ~/.local/share/applications".to_string())?;
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|error| format!("No se pudo crear el menú: {error}"))?;
        }
        std::fs::write(&path, desktop_entry(false))
            .map_err(|error| format!("No se pudo escribir el acceso: {error}"))?;
    }
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    let _ = app;
    Ok(())
}

#[tauri::command]
fn launcher_show_info(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        let _ = window.eval("window.showInstallInfo && window.showInstallInfo()");
    }
}

#[tauri::command]
fn launcher_show_small(app: tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.set_always_on_top(true);
        let _ = window.set_resizable(true);
        let _ = window.set_maximizable(true);
        let _ = window.unmaximize();
        let _ = window.set_size(tauri::LogicalSize::new(560.0, 700.0));
        center_window(&window);
        let _ = window.show();
        let _ = window.set_focus();
    }
}

const MUZIC_ISOTIPO_SVG: &str = include_str!("../../../content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg");

fn oauth_callback_html(valid: bool) -> String {
    let (title, message, accent) = if valid {
        (
            "Sesión recibida",
            "El launcher ya inició sesión. Puedes cerrar esta pestaña y volver a MuzicMania.",
            "#34d399",
        )
    } else {
        (
            "No se pudo completar la sesión",
            "Vuelve al launcher e inténtalo de nuevo. Puedes cerrar esta pestaña.",
            "#fb7185",
        )
    };
    let isotipo = MUZIC_ISOTIPO_SVG
        .lines()
        .filter(|line| !line.trim_start().starts_with("<?xml"))
        .collect::<Vec<_>>()
        .join("\n");
    format!(
        r#"<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MuzicMania</title>
<style>
:root{{color-scheme:dark}}*{{box-sizing:border-box}}body{{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:radial-gradient(circle at 20% 10%,rgba(34,211,238,.16),transparent 42%),radial-gradient(circle at 85% 90%,rgba(176,38,255,.14),transparent 42%),#05050a;color:#eef1f8;font-family:system-ui,-apple-system,"Segoe UI",sans-serif}}
.card{{width:100%;max-width:440px;border:1px solid {accent}55;border-radius:24px;background:rgba(8,10,18,.94);padding:34px 28px;text-align:center;box-shadow:0 30px 90px -30px {accent}88}}
.iso{{width:78px;height:78px;margin:0 auto 14px;display:grid;place-items:center}}
.iso svg{{width:100%;height:100%;display:block;filter:drop-shadow(0 0 18px rgba(168,85,247,.45))}}
h1{{margin:8px 0;font-size:20px;letter-spacing:.04em}}p{{margin:8px 0;color:#9aa4b8;font-size:13px;line-height:1.65}}
.count{{display:inline-flex;align-items:center;justify-content:center;min-width:52px;height:52px;margin:14px auto 4px;border-radius:50%;border:1px solid {accent}66;color:{accent};font-size:22px;font-weight:900}}
.tag{{display:inline-block;margin-top:10px;padding:5px 10px;border:1px solid #22d3ee55;border-radius:999px;color:#67e8f9;font-size:9px;font-weight:900;letter-spacing:.16em;text-transform:uppercase}}
button{{appearance:none;border:0;cursor:pointer;margin-top:14px;border-radius:12px;padding:11px 16px;font-size:10px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#05050a;background:linear-gradient(135deg,#22d3ee,#b026ff)}}
button:hover{{filter:brightness(1.1)}}
</style></head><body><main class="card">
<div class="iso" aria-label="MuzicMania">{isotipo}</div>
<h1>{title}</h1>
<p>{message}</p>
<div class="count" id="count">✓</div>
<p id="close-note">Intentando cerrar la pestaña automáticamente…</p>
<button type="button" id="close">Cerrar pestaña</button>
<div class="tag">CISZU ID · LAUNCHER</div>
</main>
<script>
(function(){{
  var count=document.getElementById('count'), note=document.getElementById('close-note'), btn=document.getElementById('close');
  function markManual(){{
    if (count) count.textContent='✓';
    if (note) note.textContent='El acceso ya se envió al launcher. Si la pestaña no se cierra sola, pulsa «Cerrar pestaña».';
  }}
  function closeTab(){{
    try{{ window.close(); }}catch(e){{}}
    try{{ var w=window.open('', '_self'); if (w && !w.closed) w.close(); }}catch(e){{}}
    try{{ if (window.top && window.top !== window) window.top.close(); }}catch(e){{}}
    setTimeout(function(){{
      if (window.closed) return;
      try{{ window.close(); }}catch(e){{}}
      setTimeout(function(){{ if (!window.closed) markManual(); }}, 250);
    }}, 80);
  }}
  btn.addEventListener('click', function(event){{ event.preventDefault(); closeTab(); }});
  var timer=window.setTimeout(closeTab, 180);
  window.addEventListener('pagehide', function(){{ window.clearTimeout(timer); }});
  setTimeout(function(){{ if (!window.closed) markManual(); }}, 900);
}})();
</script></body></html>"#
    )
}

fn apply_launcher_session(app: &tauri::AppHandle, session: LauncherSession) {
    if session.remember {
        save_launcher_session(Some(&session));
    } else {
        save_launcher_session(None);
    }
    if let Some(state) = app.try_state::<LauncherState>() {
        *state.0.lock().unwrap() = Some(session);
    }
    if let Some(window) = app.get_webview_window("launcher") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
    let _ = app.emit("launcher-auth-finished", ());
}

#[tauri::command]
fn launcher_login(
    app: tauri::AppHandle,
    email: String,
    password: String,
    staff_code: Option<String>,
    remember: Option<bool>,
) -> Result<serde_json::Value, String> {
    let value = site_route::post_json_site(
        "/api/launcher/login",
        &serde_json::json!({
            "email": email,
            "password": password,
            "staffCode": staff_code.unwrap_or_default()
        }),
    )?;
    if let Some(error) = value.get("error").and_then(|item| item.as_str()) {
        return Err(error.to_string());
    }
    if value
        .get("mfa_required")
        .and_then(|item| item.as_bool())
        .unwrap_or(false)
    {
        return Ok(serde_json::json!({
            "status": "mfa",
            "ticket": value.get("ticket").cloned().unwrap_or_default(),
            "factors": value.get("factors").cloned().unwrap_or_default(),
            "email_hint": value.get("email_hint").cloned().unwrap_or_default()
        }));
    }
    let mut session: LauncherSession = serde_json::from_value(
        value
            .get("session")
            .cloned()
            .ok_or_else(|| "login_no_session".to_string())?,
    )
    .map_err(|_| "login_invalid_session".to_string())?;
    if let Some(remember) = remember {
        session.remember = remember;
    }
    apply_launcher_session(&app, session.clone());
    Ok(serde_json::json!({ "status": "ok", "session": session }))
}

/// Envía el código de la capa 2 (email o SMS) para el ticket de login.
#[tauri::command]
fn launcher_mfa_start(ticket: String, method: String) -> Result<serde_json::Value, String> {
    let path = match method.as_str() {
        "email" => "/api/launcher/mfa/email/start",
        "sms" => "/api/launcher/mfa/sms/login/start",
        _ => return Ok(serde_json::json!({ "status": "ready" })),
    };
    let value = site_route::post_json_site(path, &serde_json::json!({ "ticket": ticket }))?;
    if let Some(error) = value.get("error").and_then(|item| item.as_str()) {
        return Err(error.to_string());
    }
    Ok(serde_json::json!({
        "status": "sent",
        "challengeId": value.get("challengeId").cloned().unwrap_or_default(),
        "hint": value
            .get("emailHint")
            .or_else(|| value.get("phoneHint"))
            .cloned()
            .unwrap_or_default(),
        "expiresInMs": value.get("expiresInMs").cloned().unwrap_or_default()
    }))
}

/// Verifica la capa 2 y cierra la sesión del launcher (con guard de staff).
#[tauri::command]
fn launcher_mfa_verify(
    app: tauri::AppHandle,
    ticket: String,
    method: String,
    code: String,
    challenge_id: Option<String>,
    staff_code: Option<String>,
    remember: Option<bool>,
) -> Result<serde_json::Value, String> {
    let mut payload = serde_json::json!({
        "ticket": ticket,
        "type": method,
        "code": code
    });
    if let Some(challenge) = challenge_id {
        if !challenge.is_empty() {
            payload["challengeId"] = serde_json::json!(challenge);
        }
    }
    let value = site_route::post_json_site("/api/launcher/mfa", &payload)?;
    if value.get("success").and_then(|item| item.as_bool()) != Some(true) {
        return Err(value
            .get("error")
            .and_then(|item| item.as_str())
            .unwrap_or("mfa_invalid")
            .to_string());
    }
    let access_token = value
        .get("session")
        .and_then(|item| item.get("access_token"))
        .and_then(|item| item.as_str())
        .ok_or_else(|| "mfa_no_session".to_string())?
        .to_string();

    let complete = site_route::post_json_site(
        "/api/launcher/complete",
        &serde_json::json!({
            "accessToken": access_token,
            "staffCode": staff_code.unwrap_or_default()
        }),
    )?;
    if let Some(error) = complete.get("error").and_then(|item| item.as_str()) {
        if error == "staff_guard_required" || error == "invalid_staff_code" {
            return Ok(serde_json::json!({
                "status": "staff_guard_required",
                "accessToken": access_token,
                "error": error
            }));
        }
        return Err(error.to_string());
    }
    let mut session: LauncherSession = serde_json::from_value(
        complete
            .get("session")
            .cloned()
            .ok_or_else(|| "login_no_session".to_string())?,
    )
    .map_err(|_| "login_invalid_session".to_string())?;
    if let Some(remember) = remember {
        session.remember = remember;
    }
    apply_launcher_session(&app, session.clone());
    Ok(serde_json::json!({ "status": "ok", "session": session }))
}

/// Termina la sesión del launcher con la credencial staff (tras la capa 2).
#[tauri::command]
fn launcher_complete(
    app: tauri::AppHandle,
    access_token: String,
    staff_code: Option<String>,
    remember: Option<bool>,
) -> Result<serde_json::Value, String> {
    let complete = site_route::post_json_site(
        "/api/launcher/complete",
        &serde_json::json!({
            "accessToken": access_token,
            "staffCode": staff_code.unwrap_or_default()
        }),
    )?;
    if let Some(error) = complete.get("error").and_then(|item| item.as_str()) {
        if error == "staff_guard_required" || error == "invalid_staff_code" {
            return Ok(serde_json::json!({
                "status": "staff_guard_required",
                "accessToken": access_token,
                "error": error
            }));
        }
        return Err(error.to_string());
    }
    let mut session: LauncherSession = serde_json::from_value(
        complete
            .get("session")
            .cloned()
            .ok_or_else(|| "login_no_session".to_string())?,
    )
    .map_err(|_| "login_invalid_session".to_string())?;
    if let Some(remember) = remember {
        session.remember = remember;
    }
    apply_launcher_session(&app, session.clone());
    Ok(serde_json::json!({ "status": "ok", "session": session }))
}

/// POST JSON con curl (el webview no hace CORS contra Vercel).
fn post_launcher_json(url: &str, payload: &serde_json::Value) -> Result<serde_json::Value, String> {
    use std::io::Write;
    use std::process::Stdio;

    let mut child = hidden_command("curl")
        .args([
            "-sS",
            "-X",
            "POST",
            "-H",
            "Content-Type: application/json",
            "--data-binary",
            "@-",
            url,
        ])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(|error| format!("http_spawn: {error}"))?;
    if let Some(mut stdin) = child.stdin.take() {
        stdin
            .write_all(payload.to_string().as_bytes())
            .map_err(|error| format!("http_stdin: {error}"))?;
    }
    let output = child
        .wait_with_output()
        .map_err(|error| format!("http_wait: {error}"))?;
    if !output.status.success() {
        return Err(format!(
            "http: {}",
            String::from_utf8_lossy(&output.stderr).trim()
        ));
    }
    serde_json::from_slice(&output.stdout).map_err(|_| "http_invalid_json".to_string())
}

fn read_http_request(stream: &mut std::net::TcpStream) -> Option<(String, String, String)> {
    use std::io::Read;
    let mut data: Vec<u8> = Vec::new();
    let mut chunk = [0u8; 8192];
    loop {
        match stream.read(&mut chunk) {
            Ok(0) => break,
            Ok(read) => {
                data.extend_from_slice(&chunk[..read]);
                if let Some(head_end) = data.windows(4).position(|window| window == b"\r\n\r\n") {
                    let headers = String::from_utf8_lossy(&data[..head_end]);
                    let length = headers
                        .lines()
                        .find_map(|line| {
                            let (name, value) = line.split_once(':')?;
                            if name.eq_ignore_ascii_case("content-length") {
                                value.trim().parse::<usize>().ok()
                            } else {
                                None
                            }
                        })
                        .unwrap_or(0);
                    if data.len() >= head_end + 4 + length {
                        break;
                    }
                }
            }
            Err(_) => break,
        }
    }
    let text = String::from_utf8_lossy(&data);
    let (head, body) = text.split_once("\r\n\r\n").unwrap_or((text.as_ref(), ""));
    let mut parts = head.lines().next()?.split_whitespace();
    let method = parts.next()?.to_string();
    let target = parts.next()?.to_string();
    Some((method, target, body.to_string()))
}

#[tauri::command]
fn launcher_open_login(app: tauri::AppHandle, provider: Option<String>, remember: Option<bool>) -> Result<(), String> {
    // OAuth en el navegador del sistema, con vuelta por loopback. La ventana
    // web embebida quedaba en blanco en algunos equipos; este flujo no depende
    // de que el webview del launcher pueda cargar CISZU ID.
    let provider = match provider.as_deref() {
        Some("github") => "github",
        _ => "google",
    };
    let listener = std::net::TcpListener::bind(("127.0.0.1", 0))
        .map_err(|error| format!("callback_bind: {error}"))?;
    let port = listener
        .local_addr()
        .map_err(|error| format!("callback_addr: {error}"))?
        .port();
    let state = uuid::Uuid::new_v4().simple().to_string();
    let expected_state = state.clone();
    let auth_app = app.clone();

    std::thread::spawn(move || {
        use std::io::{Read, Write};
        let _ = listener.set_nonblocking(true);
        let deadline = std::time::Instant::now() + std::time::Duration::from_secs(600);
        while std::time::Instant::now() < deadline {
            match listener.accept() {
                Ok((mut stream, _)) => {
                    let _ = stream.set_nonblocking(false);
                    let _ = stream.set_read_timeout(Some(std::time::Duration::from_secs(5)));
                    let Some((method, target, request_body)) = read_http_request(&mut stream) else {
                        continue;
                    };
                    let (path, query) = target.split_once('?').unwrap_or((target.as_str(), ""));

                    // El navegador puede pedir /favicon.ico, /robots.txt u otra
                    // ruta antes del callback real. Antes cualquier request
                    // cerraba el listener y el callback terminaba en
                    // ERR_CONNECTION_REFUSED; ahora solo /auth completa el flujo.
                    if path != "/auth" {
                        let body = "<!doctype html><html><body><h1>Not found</h1></body></html>";
                        let response = format!(
                            "HTTP/1.1 404 Not Found\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                            body.len(),
                            body
                        );
                        let _ = stream.write_all(response.as_bytes());
                        continue;
                    }

                    // La web entrega la sesión por POST para no dejarla en la
                    // barra de direcciones. GET se mantiene por compatibilidad.
                    let payload = if method.eq_ignore_ascii_case("POST") {
                        request_body.as_str()
                    } else {
                        query
                    };

                    let mut session: Option<LauncherSession> = None;
                    let mut received_state = String::new();
                    for (key, value) in url::form_urlencoded::parse(payload.as_bytes()) {
                        match key.as_ref() {
                            "session" => {
                                session = serde_json::from_str::<LauncherSession>(&value).ok();
                            }
                            "state" => received_state = value.into_owned(),
                            _ => {}
                        }
                    }
                    let valid = received_state == expected_state && session.is_some();
                    if valid {
                        append_launcher_log("info", "oauth_callback_valid", "rust");
                        if let Some(session) = session {
                            apply_launcher_session(&auth_app, session);
                        }
                    } else {
                        append_launcher_log(
                            "warn",
                            &format!(
                                "oauth_callback_invalid path=/auth state_match={} session_parsed={}",
                                received_state == expected_state,
                                session.is_some()
                            ),
                            "rust",
                        );
                    }
                    let status = if valid { "200 OK" } else { "400 Bad Request" };
                    let body = oauth_callback_html(valid);
                    let response = format!(
                        "HTTP/1.1 {status}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                        body.len(),
                        body
                    );
                    let _ = stream.write_all(response.as_bytes());
                    // Un callback inválido no cierra el listener: el navegador
                    // puede reintentar la navegación con el state correcto.
                    if valid {
                        break;
                    }
                }
                Err(ref error) if error.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(std::time::Duration::from_millis(200));
                }
                Err(_) => break,
            }
        }
    });

    let callback = format!("http://127.0.0.1:{port}/auth");
    let encoded_callback = url::form_urlencoded::byte_serialize(callback.as_bytes()).collect::<String>();
    let remember_flag = if remember.unwrap_or(true) { "1" } else { "0" };
    let auth_base = site_route::site_url_for("muzicmania", "/login?launcher=1");
    let auth_url = format!(
        "{auth_base}&provider={provider}&launcher_callback={encoded_callback}&launcher_state={state}&launcher_remember={remember_flag}"
    );
    open_default_browser(&auth_url)?;
    Ok(())
}

#[tauri::command]
fn launcher_restart(app: tauri::AppHandle) {
    append_launcher_log("info", "launcher_closed_restart", "rust");
    if let Ok(executable) = std::env::current_exe() {
        let exe = executable.to_string_lossy().to_string();
        let _ = hidden_command(&exe).spawn();
    }
    LAUNCHER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    app.exit(0);
}

fn version_tuple(value: &str) -> Vec<u32> {
    let core = value
        .trim()
        .trim_start_matches('v')
        .split(|c| c == '-' || c == '+')
        .next()
        .unwrap_or("0");
    let mut parts: Vec<u32> = core
        .split('.')
        .map(|part| part.parse::<u32>().unwrap_or(0))
        .collect();
    while parts.len() < 3 {
        parts.push(0);
    }
    parts
}

fn version_is_newer(latest: &str, current: &str) -> bool {
    version_tuple(latest) > version_tuple(current)
}

fn version_is_older(candidate: &str, current: &str) -> bool {
    version_tuple(candidate) < version_tuple(current)
}

fn settings_channel(settings: &DesktopSettings) -> String {
    let channel = settings.update_channel.trim().to_lowercase();
    if channel == "beta" || channel == "release" {
        channel
    } else {
        BUILD_CHANNEL.to_string()
    }
}

fn check_policy(current: &str, preferred_channel: &str, allow_network: bool) -> policy::PolicyOutcome {
    let settings = load_settings_from_disk();
    let preferred = if preferred_channel.is_empty() {
        settings_channel(&settings)
    } else {
        preferred_channel.to_string()
    };
    policy::check(
        current,
        GAME_VERSION,
        BUILD_CHANNEL,
        &preferred,
        settings.auto_switch_release,
        &detect_package_format(),
        allow_network,
    )
}

#[tauri::command]
fn launcher_check_update(online: Option<bool>) -> policy::PolicyOutcome {
    let outcome = check_policy(LAUNCHER_VERSION, "", online.unwrap_or(true));
    POLICY_BLOCKED.store(outcome.mandatory, Ordering::SeqCst);
    outcome
}
#[tauri::command]
fn launcher_update_progress(state: tauri::State<UpdateState>) -> UpdateStatus {
    state.0.lock().unwrap().clone()
}

fn update_asset_file_name(url: &str, version: &str) -> String {
    let without_query = url.split(['?', '#']).next().unwrap_or(url);
    let raw = without_query.rsplit('/').next().unwrap_or("");
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_' | ' '))
        .collect();
    let trimmed = cleaned.trim_matches('.').trim();
    if !trimmed.is_empty()
        && trimmed.contains('.')
        && trimmed.len() <= 160
        && trimmed.to_ascii_lowercase().starts_with("muzicmania")
    {
        return trimmed.to_string();
    }
    let extension = without_query
        .rsplit('.')
        .next()
        .filter(|ext| !ext.is_empty() && ext.len() <= 8 && ext.chars().all(|c| c.is_ascii_alphanumeric()))
        .unwrap_or("bin");
    format!("MuzicMania_{version}.{extension}")
}

#[tauri::command]
fn launcher_start_update(
    app: tauri::AppHandle,
    url: String,
    size: u64,
    version: String,
    mirror_url: Option<String>,
) -> Result<(), String> {
    if !url.starts_with("https://github.com/Ciszu-Network/CiszuNetwork/releases/download/") {
        return Err("update_url_invalid".to_string());
    }
    if version_is_older(&version, LAUNCHER_VERSION) {
        return Err("update_version_not_newer".to_string());
    }
    let state = app.state::<UpdateState>();

    // 1) Si el paquete ya está descargado, se reutiliza (sin descargar otro).
    if let Some(cached) = find_cached_update(&version, size) {
        let length = std::fs::metadata(&cached).map(|m| m.len()).unwrap_or(0);
        let mut status = state.0.lock().unwrap();
        *status = UpdateStatus {
            state: "ready".to_string(),
            downloaded: length,
            total: if size > 0 { size } else { length },
            version,
            error: String::new(),
            path: cached.to_string_lossy().to_string(),
            cached: true,
        };
        return Ok(());
    }

    {
        let mut status = state.0.lock().unwrap();
        if status.state == "downloading" {
            return Ok(());
        }
        *status = UpdateStatus {
            state: "downloading".to_string(),
            downloaded: 0,
            total: size,
            version: version.clone(),
            error: String::new(),
            path: String::new(),
            cached: false,
        };
    }

    let update_app = app.clone();
    let mirror = mirror_url.filter(|value| !value.is_empty());
    std::thread::spawn(move || {
        let update_state = update_app.state::<UpdateState>();
        let update_dir = launcher_update_dir();
        let _ = std::fs::create_dir_all(&update_dir);
        let stamp = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|duration| duration.as_millis())
            .unwrap_or(0);
        // Nombre oficial del asset (sin el antiguo prefijo "MuzicMania-2.x").
        // Si ya existe un intento previo, se añade la marca solo en ese caso.
        let asset_name = update_asset_file_name(&url, &version);
        let mut setup_path = update_dir.join(&asset_name);
        if setup_path.exists() {
            let (stem, ext) = asset_name
                .rsplit_once('.')
                .map(|(s, e)| (s.to_string(), e.to_string()))
                .unwrap_or((asset_name.clone(), "bin".to_string()));
            setup_path = update_dir.join(format!("{stem}-{stamp}.{ext}"));
        }
        {
            let mut status = update_state.0.lock().unwrap();
            status.path = setup_path.to_string_lossy().to_string();
        }

        let mut active_url = url.clone();
        let mut child = match spawn_update_curl(&active_url, &setup_path) {
            Ok(child) => child,
            Err(error) => {
                let mut status = update_state.0.lock().unwrap();
                status.state = "error".to_string();
                status.error = error;
                return;
            }
        };
        let mut tried_mirror = false;

        loop {
            let downloaded = std::fs::metadata(&setup_path)
                .map(|metadata| metadata.len())
                .unwrap_or(0);
            {
                let mut status = update_state.0.lock().unwrap();
                status.downloaded = downloaded;
                if status.total == 0 {
                    status.total = downloaded;
                }
            }
            match child.try_wait() {
                Ok(Some(exit)) => {
                    let size_mismatch = exit.success() && downloaded > 0 && size > 0 && downloaded != size;
                    if size_mismatch {
                        // El archivo llegó completo pero no coincide con el manifiesto
                        // firmado (p. ej. asset re-subido). Probar el mirror antes de fallar.
                        if !tried_mirror {
                            if let Some(mirror_url) = mirror.as_ref() {
                                tried_mirror = true;
                                let _ = std::fs::remove_file(&setup_path);
                                match spawn_update_curl(mirror_url, &setup_path) {
                                    Ok(next) => {
                                        child = next;
                                        active_url = mirror_url.clone();
                                        continue;
                                    }
                                    Err(error) => {
                                        let mut status = update_state.0.lock().unwrap();
                                        status.state = "error".to_string();
                                        status.error = error;
                                        return;
                                    }
                                }
                            }
                        }
                        let _ = std::fs::remove_file(&setup_path);
                        let mut status = update_state.0.lock().unwrap();
                        status.state = "error".to_string();
                        status.error = format!("update_size_mismatch:{downloaded}:{size}");
                        return;
                    }
                    if exit.success() && downloaded > 0 {
                        let mut status = update_state.0.lock().unwrap();
                        status.state = "ready".to_string();
                        status.downloaded = downloaded;
                        status.cached = false;
                        if status.total < downloaded {
                            status.total = downloaded;
                        }
                        return;
                    }
                    if !tried_mirror {
                        if let Some(mirror_url) = mirror.as_ref() {
                            tried_mirror = true;
                            let _ = std::fs::remove_file(&setup_path);
                            match spawn_update_curl(mirror_url, &setup_path) {
                                Ok(next) => {
                                    child = next;
                                    active_url = mirror_url.clone();
                                    continue;
                                }
                                Err(error) => {
                                    let mut status = update_state.0.lock().unwrap();
                                    status.state = "error".to_string();
                                    status.error = error;
                                    return;
                                }
                            }
                        }
                    }
                    let mut status = update_state.0.lock().unwrap();
                    status.state = "error".to_string();
                    status.error = format!("download_exit:{exit}:{active_url}");
                    return;
                }
                Ok(None) => std::thread::sleep(Duration::from_millis(250)),
                Err(error) => {
                    let mut status = update_state.0.lock().unwrap();
                    status.state = "error".to_string();
                    status.error = format!("download_interrupted:{error}");
                    return;
                }
            }
        }
    });
    Ok(())
}

fn spawn_update_curl(url: &str, path: &std::path::Path) -> Result<std::process::Child, String> {
    hidden_command("curl")
        .args([
            "-L",
            "--fail",
            "--retry",
            "3",
            "--retry-delay",
            "2",
            "--silent",
            "--show-error",
            "--output",
            &path.to_string_lossy(),
            url,
        ])
        .spawn()
        .map_err(|error| format!("No se pudo iniciar la descarga: {error}"))
}

fn find_cached_update(version: &str, size: u64) -> Option<std::path::PathBuf> {
    let mut dirs = vec![launcher_update_dir()];
    #[cfg(target_os = "windows")]
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        dirs.push(
            std::path::PathBuf::from(local)
                .join("MuzicMania")
                .join("installer-cache"),
        );
    }
    let mut best: Option<(std::time::SystemTime, std::path::PathBuf)> = None;
    for dir in dirs {
        let entries = match std::fs::read_dir(&dir) {
            Ok(entries) => entries,
            Err(_) => continue,
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let name = path
                .file_name()
                .map(|value| value.to_string_lossy().to_string())
                .unwrap_or_default();
            let lower = name.to_lowercase();
            if !(lower.ends_with(".exe")
                || lower.ends_with(".appimage")
                || lower.ends_with(".deb")
                || lower.ends_with(".rpm"))
            {
                continue;
            }
            if !name.contains(version) {
                continue;
            }
            let metadata = match entry.metadata() {
                Ok(metadata) => metadata,
                Err(_) => continue,
            };
            if metadata.len() == 0 || (size > 0 && metadata.len() != size) {
                continue;
            }
            let modified = metadata.modified().unwrap_or(std::time::UNIX_EPOCH);
            if best
                .as_ref()
                .map(|(time, _)| modified > *time)
                .unwrap_or(true)
            {
                best = Some((modified, path));
            }
        }
    }
    best.map(|(_, path)| path)
}

fn launcher_update_dir() -> std::path::PathBuf {
    #[cfg(target_os = "windows")]
    {
        std::env::var("LOCALAPPDATA")
            .map(std::path::PathBuf::from)
            .unwrap_or_else(|_| std::env::temp_dir())
            .join("MuzicMania")
            .join("update")
    }
    #[cfg(not(target_os = "windows"))]
    {
        dirs::cache_dir()
            .unwrap_or_else(std::env::temp_dir)
            .join("MuzicMania")
            .join("update")
    }
}

fn find_downloaded_setup() -> Option<std::path::PathBuf> {
    let dir = launcher_update_dir();
    let mut best: Option<(std::time::SystemTime, std::path::PathBuf)> = None;
    for entry in std::fs::read_dir(dir).ok()?.flatten() {
        let path = entry.path();
        let name = path
            .file_name()
            .map(|name| name.to_string_lossy().to_lowercase())
            .unwrap_or_default();
        if !(name.ends_with(".exe") || name.ends_with(".appimage")) {
            continue;
        }
        let modified = entry
            .metadata()
            .ok()
            .and_then(|metadata| metadata.modified().ok())
            .unwrap_or(std::time::UNIX_EPOCH);
        if best.as_ref().map(|(time, _)| modified > *time).unwrap_or(true) {
            best = Some((modified, path));
        }
    }
    best.map(|(_, path)| path)
}

#[tauri::command]
fn launcher_apply_update(app: tauri::AppHandle) -> Result<(), String> {
    let state = app.state::<UpdateState>();
    let mut path = state.0.lock().unwrap().path.clone();
    if path.is_empty() || !std::path::Path::new(&path).exists() {
        path = find_downloaded_setup()
            .map(|found| found.to_string_lossy().to_string())
            .unwrap_or_default();
    }
    if path.is_empty() || !std::path::Path::new(&path).exists() {
        return Err("update_not_downloaded".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        // El instalador necesita reemplazar el .exe: se oculta el launcher y se
        // lanza el setup en un proceso separado (sin bloquear la UI). El script
        // espera a que termine y vuelve a abrir la app instalada.
        if let Some(window) = app.get_webview_window("launcher") {
            let _ = window.set_always_on_top(false);
            let _ = window.hide();
        }
        let ps = format!(
            "$ErrorActionPreference='Stop'; Start-Sleep -Milliseconds 900; try {{ Start-Process -FilePath '{}' -ArgumentList '--auto-update' -Verb RunAs -Wait }} catch {{}}",
            ps_quote(&path)
        );
        let spawned = hidden_command("powershell")
            .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &ps])
            .spawn();
        if let Err(error) = spawned {
            if let Some(window) = app.get_webview_window("launcher") {
                let _ = window.show();
                let _ = window.set_always_on_top(true);
            }
            return Err(format!("update_install_failed: {error}"));
        }
    }

    #[cfg(target_os = "linux")]
    {
        use std::os::unix::fs::PermissionsExt;
        if path.to_lowercase().ends_with(".appimage") {
            let _ = std::fs::set_permissions(&path, std::fs::Permissions::from_mode(0o755));
        }
        let _ = hidden_command("xdg-open").arg(&path).spawn();
    }

    #[cfg(target_os = "macos")]
    {
        let _ = hidden_command("open").arg(&path).spawn();
    }

    std::thread::spawn(move || {
        append_launcher_log("info", "launcher_closed_update", "rust");
        // Cierre forzado: el instalador ya está lanzado y no debe quedar una
        // ventana del launcher (ni blanca ni siempre encima) tapándolo.
        std::thread::sleep(Duration::from_millis(350));
        LAUNCHER_FORCE_CLOSE.store(true, Ordering::SeqCst);
        app.exit(0);
    });
    Ok(())
}

#[derive(serde::Serialize)]
struct DiskInfo {
    drive: String,
    free_bytes: u64,
    total_bytes: u64,
}

#[derive(serde::Serialize, Default, Clone)]
struct InstalledState {
    installed: bool,
    version: String,
    path: String,
}

#[derive(serde::Serialize)]
struct InstallerInfo {
    version: String,
    game_version: String,
    channel: String,
    build_date: String,
    changelog_url: String,
    os: String,
    arch: String,
    dir: String,
    install_path: String,
    installed: bool,
    installed_version: String,
    installed_path: String,
    webview2: String,
    auto_update: bool,
}

fn read_reg_value(key: &str, value: &str) -> Option<String> {
    for arch in ["/reg:64", "/reg:32"] {
        let output = hidden_command("reg")
            .args(["query", key, "/v", value, arch])
            .output()
            .ok()?;
        if !output.status.success() {
            continue;
        }
        let text = String::from_utf8_lossy(&output.stdout);
        for line in text.lines() {
            if let Some(index) = line.find("REG_SZ") {
                let v = line[index + 6..].trim().trim_matches('"').to_string();
                if !v.is_empty() {
                    return Some(v);
                }
            }
        }
    }
    None
}

fn detect_installed() -> InstalledState {
    let keys = [
        r"HKLM\Software\Microsoft\Windows\CurrentVersion\Uninstall\MuzicMania",
        r"HKLM\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\MuzicMania",
        r"HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\MuzicMania",
    ];
    for key in keys {
        let Some(path) = read_reg_value(key, "InstallLocation") else {
            continue;
        };
        let clean = path.trim().trim_matches('"').trim_end_matches(|c| c == '\\' || c == '/');
        if clean.is_empty() {
            continue;
        }
        let dir = std::path::PathBuf::from(clean);
        if dir.join("muzicmania.exe").exists() || dir.join("uninstall.exe").exists() {
            let version = read_reg_value(key, "DisplayVersion")
                .or_else(|| std::fs::read_to_string(dir.join("version.txt")).ok())
                .map(|v| v.trim().to_string())
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| "unknown".to_string());
            return InstalledState {
                installed: true,
                version,
                path: clean.to_string(),
            };
        }
    }

    let fallbacks = [
        default_install_path(),
        std::env::var("LOCALAPPDATA")
            .map(|p| format!("{}\\MuzicMania", p))
            .unwrap_or_default(),
    ];
    for path in fallbacks {
        if path.is_empty() {
            continue;
        }
        let dir = std::path::PathBuf::from(&path);
        if dir.join("muzicmania.exe").exists() || dir.join("uninstall.exe").exists() {
            let version = std::fs::read_to_string(dir.join("version.txt"))
                .ok()
                .map(|v| v.trim().to_string())
                .filter(|v| !v.is_empty())
                .unwrap_or_else(|| "unknown".to_string());
            return InstalledState {
                installed: true,
                version,
                path,
            };
        }
    }

    InstalledState::default()
}

fn default_install_path() -> String {
    let program_files = std::env::var("PROGRAMFILES")
        .or_else(|_| std::env::var("ProgramFiles"))
        .unwrap_or_else(|_| "C:\\Program Files".to_string());
    format!("{}\\MuzicMania", program_files)
}

fn installer_selected_language() -> u32 {
    std::fs::read_to_string(ipc_dir().join("lang.txt"))
        .ok()
        .and_then(|value| value.trim().parse::<u32>().ok())
        .unwrap_or(1033)
}

fn installer_toast_text(lang: u32) -> (&'static str, &'static str) {
    match lang {
        1034 => ("MuzicMania instalado", "Gracias por elegir Ciszu Network. Tu launcher está listo."),
        2052 => ("MuzicMania 已安装", "感谢选择 Ciszu Network。你的启动器已准备就绪。"),
        1028 => ("MuzicMania 已安裝", "感謝選擇 Ciszu Network。你的啟動器已準備就緒。"),
        1046 => ("MuzicMania instalado", "Obrigado por escolher a Ciszu Network. Seu launcher está pronto."),
        1051 => ("MuzicMania установлена", "Спасибо за выбор Ciszu Network. Лаунчер готов."),
        1041 => ("MuzicMania をインストールしました", "Ciszu Network をお選びいただきありがとうございます。ランチャーの準備ができました。"),
        1050 => ("MuzicMania 설치 완료", "Ciszu Network를 선택해 주셔서 감사합니다. 런처가 준비되었습니다."),
        1036 => ("MuzicMania est installé", "Merci d'avoir choisi Ciszu Network. Votre launcher est prêt."),
        1031 => ("MuzicMania wurde installiert", "Danke, dass du Ciszu Network gewählt hast. Dein Launcher ist bereit."),
        1040 => ("MuzicMania è installato", "Grazie per aver scelto Ciszu Network. Il launcher è pronto."),
        1043 => ("MuzicMania is geïnstalleerd", "Bedankt voor het kiezen van Ciszu Network. Je launcher is klaar."),
        1045 => ("MuzicMania został zainstalowany", "Dziękujemy za wybór Ciszu Network. Launcher jest gotowy."),
        1025 => ("تم تثبيت MuzicMania", "شكرًا لاختيار Ciszu Network. مشغّلك جاهز."),
        1055 => ("MuzicMania yüklendi", "Ciszu Network'ü seçtiğiniz için teşekkürler. Başlatıcınız hazır."),
        1029 => ("MuzicMania bylo nainstalováno", "Děkujeme, že jste si vybrali Ciszu Network. Launcher je připraven."),
        1038 => ("A MuzicMania telepítve lett", "Köszönjük, hogy a Ciszu Networköt választottad. A launcher készen áll."),
        1053 => ("MuzicMania har installerats", "Tack för att du valde Ciszu Network. Din launcher är redo."),
        _ => ("MuzicMania installed", "Thanks for choosing Ciszu Network. Your launcher is ready."),
    }
}

fn launch_installed_app(install_dir: &str, run: bool, taskbar: bool) {
    if !run && !taskbar {
        return;
    }
    let exe_path = format!("{}\\muzicmania.exe", install_dir);
    let mut command = std::process::Command::new(&exe_path);
    if taskbar {
        command.arg("--pin-taskbar");
        if !run {
            command.arg("--pin-only");
        }
    }
    let _ = command.spawn();
}

fn installer_default_path() -> String {
    std::fs::read_to_string(ipc_dir().join("default_dir.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(default_install_path)
}

fn current_install_path() -> String {
    std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_string_lossy().to_string()))
        .unwrap_or_else(default_install_path)
}

#[tauri::command]
fn window_minimize(window: tauri::Window) -> Result<(), String> {
    window.minimize().map_err(|error| format!("window_minimize: {error}"))
}

/// Cierra solo las instancias del launcher, nunca el hub del instalador.
/// El hub es el mismo `muzicmania.exe` con `--installer`; un taskkill
/// indiscriminado mataba ambos procesos y el hub desaparecía al instante.
fn close_running_launchers() {
    #[cfg(target_os = "windows")]
    {
        let current_pid = std::process::id();
        let script = format!(
            "$me={current_pid}; Get-CimInstance Win32_Process -Filter \"Name='muzicmania.exe'\" -ErrorAction SilentlyContinue | Where-Object {{ $_.ProcessId -ne $me -and $_.CommandLine -notmatch '(?i)--installer|--uninstaller' }} | ForEach-Object {{ Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }}"
        );
        let _ = hidden_command("powershell")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-Command",
                &script,
            ])
            .status();
    }
}

#[tauri::command]
fn installer_info() -> InstallerInfo {
    close_running_launchers();
    let installer_mode = std::env::args().any(|a| a == "--installer");
    let installed = detect_installed();
    let dir = if installer_mode {
        if installed.installed && !installed.path.is_empty() {
            installed.path.clone()
        } else {
            installer_default_path()
        }
    } else {
        current_install_path()
    };
    InstallerInfo {
        version: LAUNCHER_VERSION.to_string(),
        game_version: GAME_VERSION.to_string(),
        channel: BUILD_CHANNEL.to_string(),
        build_date: BUILD_DATE.to_string(),
        changelog_url: CHANGELOG_URL.to_string(),
        os: detect_os(),
        arch: detect_architecture(),
        dir: dir.clone(),
        install_path: dir,
        installed: installed.installed,
        installed_version: installed.version,
        installed_path: installed.path,
        webview2: read_reg_value(r"HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}", "pv").or_else(|| read_reg_value(r"HKCU\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}", "pv")).unwrap_or_default(),
        auto_update: std::env::args().any(|arg| arg == "--auto-update"),
    }
}

#[tauri::command]
fn installer_disk_info(path: String) -> DiskInfo {
    let drive = if path.len() >= 2 && path.as_bytes()[1] == b':' {
        path[..2].to_string()
    } else {
        "C:".to_string()
    };
    let ps = format!(
        "$d=[System.IO.DriveInfo]::new('{}'); Write-Output ($d.Name + '|' + $d.AvailableFreeSpace + '|' + $d.TotalSize)",
        ps_quote(&drive)
    );
    let output = hidden_command("powershell")
        .args(["-NoProfile", "-NonInteractive", "-Command", &ps])
        .output();
    if let Ok(output) = output {
        let text = String::from_utf8_lossy(&output.stdout);
        let parts: Vec<&str> = text.trim().split('|').collect();
        if parts.len() == 3 {
            return DiskInfo {
                drive: parts[0].to_string(),
                free_bytes: parts[1].parse().unwrap_or(0),
                total_bytes: parts[2].parse().unwrap_or(0),
            };
        }
    }
    DiskInfo {
        drive,
        free_bytes: 0,
        total_bytes: 0,
    }
}

#[tauri::command]
fn installer_set_lang(lang: u32) {
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("lang.txt"), lang.to_string());
}

#[tauri::command]
fn installer_set_dir(dir: String) {
    let dir_path = ipc_dir();
    let _ = std::fs::create_dir_all(&dir_path);
    let clean = dir
        .trim()
        .trim_end_matches(|c| c == '\\' || c == '/')
        .to_string();
    let value = if clean.is_empty() {
        default_install_path()
    } else {
        clean
    };
    let _ = std::fs::write(dir_path.join("dir.txt"), value);
}

#[tauri::command]
fn installer_start_install() {
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), "INSTALL");
}

#[tauri::command]
fn installer_read_progress() -> String {
    let path = ipc_dir().join("progress.txt");
    std::fs::read_to_string(&path)
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "0".to_string())
}

#[tauri::command]
fn installer_read_log() -> String {
    let path = ipc_dir().join("log.txt");
    std::fs::read_to_string(&path).unwrap_or_default()
}

#[tauri::command]
fn installer_pick_dir() -> String {
    let ps = r#"
Add-Type -AssemblyName System.Windows.Forms
$d = New-Object System.Windows.Forms.FolderBrowserDialog
$d.Description = "Select installation directory"
$d.ShowNewFolderButton = $true
$r = $d.ShowDialog()
if ($r -eq [System.Windows.Forms.DialogResult]::OK) { $d.SelectedPath }
"#;
    hidden_command("powershell")
        .args(["-NoProfile", "-NonInteractive", "-STA", "-Command", ps])
        .output()
        .ok()
        .and_then(|o| {
            let s = String::from_utf8(o.stdout).ok()?;
            let t = s.trim().to_string();
            if t.is_empty() { None } else { Some(t) }
        })
        .unwrap_or_default()
}

#[tauri::command]
fn installer_force_close(app: tauri::AppHandle) {
    installer_cancel(app);
}

#[tauri::command]
fn installer_cancel(app: tauri::AppHandle) {
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), "ABORT");
    INSTALLER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("installer") {
        let _ = win.close();
    }
}

fn ipc_dir() -> std::path::PathBuf {
    std::env::temp_dir().join("muzicmania-ipc")
}

fn ps_quote(value: &str) -> String {
    value.replace('\'', "''")
}

#[tauri::command]
fn installer_run_uninstaller(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let clean = path
        .trim()
        .trim_end_matches(|c| c == '\\' || c == '/')
        .to_string();
    if clean.is_empty() {
        return Err("invalid_install_path".to_string());
    }
    let uninstaller = std::path::PathBuf::from(&clean).join("uninstall.exe");
    if !uninstaller.exists() {
        return Err("uninstaller_not_found".to_string());
    }
    let installed_exe = std::path::PathBuf::from(&clean).join("muzicmania.exe");
    if let Ok(current) = std::env::current_exe() {
        if current != installed_exe && installed_exe.exists() {
            let _ = std::fs::copy(current, &installed_exe);
        }
    }

    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), "ABORT");
    cleanup_stale_uninstaller();

    let ps = format!(
        "$ErrorActionPreference = 'SilentlyContinue'; Start-Sleep -Milliseconds 1800; Start-Process -FilePath '{}' -WorkingDirectory '{}'",
        ps_quote(&uninstaller.to_string_lossy()),
        ps_quote(&clean)
    );
    hidden_command("powershell")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &ps])
        .spawn()
        .map_err(|e| e.to_string())?;

    INSTALLER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("installer") {
        let _ = win.close();
    }
    Ok(())
}

#[tauri::command]
fn installer_finish(app: tauri::AppHandle, run: bool, desktop: bool, taskbar: bool, changelog: bool) {
    let dir_path = ipc_dir();
    let install_dir = std::fs::read_to_string(dir_path.join("dir.txt"))
        .ok()
        .map(|s| s.trim().trim_end_matches(|c| c == '\\' || c == '/').to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(default_install_path);
    let exe_path = format!("{}\\muzicmania.exe", install_dir);
    let exe_quoted = ps_quote(&exe_path);
    let dir_quoted = ps_quote(&install_dir);

    if desktop {
        let ps = format!(
            "$WshShell = New-Object -comObject WScript.Shell; \
             $Shortcut = $WshShell.CreateShortcut(\"$([Environment]::GetFolderPath('Desktop'))\\MuzicMania.lnk\"); \
             $Shortcut.TargetPath = '{}'; \
             $Shortcut.WorkingDirectory = '{}'; \
             $Shortcut.IconLocation = '{}'; \
             $Shortcut.Save()",
            exe_quoted, dir_quoted, exe_quoted
        );
        let _ = hidden_command("powershell")
            .args(["-NoProfile", "-NonInteractive", "-Command", &ps])
            .output();
    }

    if changelog {
        let changelog_url = site_route::site_url("/changelog");
        let ps = format!(
            "$ErrorActionPreference = 'SilentlyContinue'; Start-Process '{}'",
            ps_quote(&changelog_url)
        );
        let _ = hidden_command("powershell")
            .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &ps])
            .output();
    }

    let cmd = match (run, taskbar) {
        (true, true) => "LAUNCH_PIN",
        (false, true) => "PIN_ONLY",
        (true, false) => "LAUNCH",
        (false, false) => "DONE",
    };
    let _ = std::fs::write(dir_path.join("cmd.txt"), cmd);
    #[cfg(target_os = "windows")]
    {
        let (toast_title, toast_body) = installer_toast_text(installer_selected_language());
        show_windows_toast(toast_title, toast_body);
    }
    launch_installed_app(&install_dir, run, taskbar);
    INSTALLER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("installer") {
        let _ = win.close();
    }
    let _ = std::fs::remove_dir_all(ipc_dir());
}

#[tauri::command]
fn installer_app_running() -> bool {
    #[cfg(target_os = "windows")]
    {
        let script = r#"$me=$PID; $p=Get-CimInstance Win32_Process -Filter "Name='muzicmania.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.ProcessId -ne $me -and $_.CommandLine -notmatch '(?i)--installer|--uninstaller' }; if (@($p).Count -gt 0) { '1' } else { '0' }"#;
        if let Ok(output) = hidden_command("powershell")
            .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script])
            .output()
        {
            return String::from_utf8_lossy(&output.stdout).trim() == "1";
        }
    }
    false
}

fn cleanup_stale_uninstaller() {
    #[cfg(target_os = "windows")]
    {
        let script = r#"Get-CimInstance Win32_Process -Filter "Name='muzicmania.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match '(?i)--uninstaller' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Get-CimInstance Win32_Process -Filter "Name='uninstall.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.ExecutablePath -like '*MuzicMania*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"#;
        let _ = hidden_command("powershell")
            .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script])
            .output();
    }
}

fn abort_installer(app: tauri::AppHandle) {
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), "ABORT");
    INSTALLER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("installer") {
        let _ = win.close();
    }
}

#[tauri::command]
fn installer_check_update() -> policy::PolicyOutcome {
    let detected = detect_installed();
    let current = if detected.installed && !detected.version.trim().is_empty() {
        detected.version.trim().to_string()
    } else {
        LAUNCHER_VERSION.to_string()
    };
    check_policy(&current, "", true)
}

#[tauri::command]
fn installer_start_update(
    app: tauri::AppHandle,
    url: String,
    size: u64,
    version: String,
    mirror_url: Option<String>,
) -> Result<(), String> {
    close_running_launchers();
    let detected = detect_installed();
    if detected.installed && version_is_older(&version, &detected.version) {
        return Err("update_version_not_newer".to_string());
    }
    // El hub del instalador también es `muzicmania.exe` (con `--installer`):
    // matar todos los procesos aquí cerraba el propio hub. La descarga no
    // necesita ese taskkill; el cierre del launcher lo hace `launcher_apply_update`.
    launcher_start_update(app, url, size, version, mirror_url)
}

#[tauri::command]
fn installer_update_progress(state: tauri::State<UpdateState>) -> UpdateStatus {
    state.0.lock().unwrap().clone()
}

#[tauri::command]
fn installer_apply_update(app: tauri::AppHandle) -> Result<(), String> {
    close_running_launchers();
    let state = app.state::<UpdateState>();
    let path = state.0.lock().unwrap().path.clone();
    if path.is_empty() || !std::path::Path::new(&path).exists() {
        return Err("update_not_downloaded".to_string());
    }
    let install_dir = detect_installed()
        .path
        .trim()
        .trim_end_matches(|c| c == '\\' || c == '/')
        .to_string();
    let target = if install_dir.is_empty() {
        default_install_path()
    } else {
        install_dir
    };
    let exe_path = format!("{}\\muzicmania.exe", target);
    // No matar `muzicmania.exe`: este hub es el proceso actual. `abort_installer`
    // lo cierra después de lanzar el setup silencioso.
    let ps = format!(
        "$ErrorActionPreference='SilentlyContinue'; Start-Sleep -Milliseconds 1200; Start-Process -FilePath '{}' -ArgumentList @('/S','/D={}') -Wait; Start-Process -FilePath '{}'",
        ps_quote(&path),
        ps_quote(&target),
        ps_quote(&exe_path)
    );
    hidden_command("powershell")
        .args(["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", &ps])
        .spawn()
        .map_err(|error| error.to_string())?;
    // Deja visible el estado "Instalando…" antes de cerrar esta ventana.
    std::thread::sleep(Duration::from_millis(900));
    abort_installer(app);
    Ok(())
}

#[derive(serde::Serialize, Clone, Default)]
struct ReinstallStatus {
    state: String,
    phase: u8,
    progress: u8,
    error: String,
}

static REINSTALL_STATE: Mutex<Option<ReinstallStatus>> = Mutex::new(None);

fn set_reinstall_status(state: &str, phase: u8, progress: u8, error: &str) {
    if let Ok(mut current) = REINSTALL_STATE.lock() {
        *current = Some(ReinstallStatus {
            state: state.to_string(),
            phase,
            progress,
            error: error.to_string(),
        });
    }
}

#[tauri::command]
fn installer_reinstall_progress() -> ReinstallStatus {
    REINSTALL_STATE
        .lock()
        .ok()
        .and_then(|value| value.clone())
        .unwrap_or_default()
}

#[tauri::command]
fn installer_open_app(app: tauri::AppHandle) -> Result<(), String> {
    let installed = detect_installed();
    if !installed.installed || installed.path.trim().is_empty() {
        return Err("not_installed".to_string());
    }
    launch_installed_app(&installed.path, true, false);
    INSTALLER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(window) = app.get_webview_window("installer") {
        let _ = window.close();
    }
    app.exit(0);
    Ok(())
}

fn reinstall_cache_path() -> Result<std::path::PathBuf, String> {
    let base = std::env::var("LOCALAPPDATA")
        .map(std::path::PathBuf::from)
        .unwrap_or_else(|_| std::env::temp_dir());
    let directory = base.join("MuzicMania").join("installer-cache");
    std::fs::create_dir_all(&directory).map_err(|error| error.to_string())?;
    Ok(directory.join("MuzicMania-Setup.exe"))
}

fn cache_reinstall_setup(source: &str) -> Result<String, String> {
    let destination = reinstall_cache_path()?;
    std::fs::copy(source, &destination).map_err(|error| error.to_string())?;
    Ok(destination.to_string_lossy().to_string())
}

fn download_reinstall_setup() -> Result<String, String> {
    let info = check_policy(LAUNCHER_VERSION, "", true);
    if info.url.is_empty() {
        return Err("installer_setup_missing".to_string());
    }
    let destination = reinstall_cache_path()?;
    let _ = std::fs::remove_file(&destination);
    let output = hidden_command("curl")
        .args([
            "-L",
            "--fail",
            "--retry",
            "3",
            "--retry-delay",
            "2",
            "--silent",
            "--show-error",
            "--output",
            &destination.to_string_lossy(),
            &info.url,
        ])
        .output()
        .map_err(|error| error.to_string())?;
    if !output.status.success() || destination.metadata().map(|m| m.len()).unwrap_or(0) == 0 {
        return Err("setup_download_failed".to_string());
    }
    Ok(destination.to_string_lossy().to_string())
}

#[tauri::command]
fn installer_reinstall_start() -> Result<(), String> {
    let installed = detect_installed();
    if !installed.installed || installed.path.trim().is_empty() {
        return Err("not_installed".to_string());
    }
    let initial_setup = INSTALLER_SETUP_PATH
        .get()
        .cloned()
        .filter(|path| std::path::Path::new(path).exists());
    let install_dir = installed
        .path
        .trim()
        .trim_end_matches(|c| c == '\\' || c == '/')
        .to_string();

    set_reinstall_status("running", 0, 5, "");
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), "ABORT");

    let target_dir = install_dir.clone();
    std::thread::spawn(move || {
        let setup_path = match initial_setup {
            Some(path) => cache_reinstall_setup(&path).unwrap_or(path),
            None => {
                set_reinstall_status("running", 0, 8, "");
                match download_reinstall_setup() {
                    Ok(path) => path,
                    Err(error) => {
                        set_reinstall_status("error", 0, 8, &error);
                        return;
                    }
                }
            }
        };
        if !std::path::Path::new(&setup_path).exists() {
            set_reinstall_status("error", 0, 10, "setup_missing");
            return;
        }

        // Instala ENCIMA de la versión actual: el setup NSIS reemplaza los
        // archivos y conserva la cuenta y los datos locales. No se desinstala
        // antes para no fallar si el uninstaller falta o está bloqueado.
        set_reinstall_status("running", 2, 55, "");
        let setup_status = hidden_command(&setup_path)
            .env("MUZICMANIA_REINSTALL", "1")
            .args(["/S", &format!("/D={}", target_dir)])
            .status();
        match setup_status {
            Ok(status) if status.success() => {}
            Ok(status) => {
                set_reinstall_status("error", 2, 55, &format!("install_exit:{}", status.code().unwrap_or(-1)));
                return;
            }
            Err(error) => {
                set_reinstall_status("error", 2, 55, &error.to_string());
                return;
            }
        }

        set_reinstall_status("done", 3, 100, "");
    });

    Ok(())
}

#[derive(serde::Serialize)]
struct UninstallerInfo {
    installed: bool,
    version: String,
    game_version: String,
    channel: String,
    build_date: String,
    install_path: String,
    data_path: String,
    webview_data_path: String,
    size_bytes: u64,
}

fn directory_size(path: &std::path::Path) -> u64 {
    let mut total = 0u64;
    let Ok(entries) = std::fs::read_dir(path) else {
        return 0;
    };
    for entry in entries.flatten() {
        let p = entry.path();
        if p.is_dir() {
            total += directory_size(&p);
        } else if let Ok(meta) = entry.metadata() {
            total += meta.len();
        }
    }
    total
}

#[tauri::command]
fn uninstaller_info() -> UninstallerInfo {
    let detected = detect_installed();
    let install_path = if detected.installed && !detected.path.trim().is_empty() {
        detected.path
    } else {
        installer_default_path()
    };
    let install_dir = std::path::Path::new(&install_path);
    let version = std::fs::read_to_string(install_dir.join("version.txt"))
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
        .unwrap_or_else(|| env!("CARGO_PKG_VERSION").to_string());
    let appdata = std::env::var("APPDATA")
        .map(|p| format!("{}\\MuzicMania", p))
        .unwrap_or_default();
    let webview_data = std::env::var("LOCALAPPDATA")
        .map(|p| format!("{}\\com.ciszunetwork.muzicmania", p))
        .unwrap_or_default();
    UninstallerInfo {
        installed: install_dir.join("uninstall.exe").exists() || install_dir.join("muzicmania.exe").exists(),
        version,
        game_version: GAME_VERSION.to_string(),
        channel: BUILD_CHANNEL.to_string(),
        build_date: BUILD_DATE.to_string(),
        install_path: install_path.clone(),
        data_path: appdata,
        webview_data_path: webview_data,
        size_bytes: directory_size(install_dir),
    }
}

#[tauri::command]
fn uninstaller_start(delete_data: bool, reason: String, feedback: String, rating: u8) {
    #[cfg(target_os = "windows")]
    {
        remove_user_start_menu_shortcut();
        let _ = hidden_command("reg")
            .args([
                "delete",
                r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run",
                "/v",
                "MuzicMania",
                "/f",
            ])
            .output();
    }
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("delete_data.txt"), if delete_data { "1" } else { "0" });
    let payload = format!(
        "rating={}\nreason={}\nfeedback={}\n",
        rating,
        reason.replace('\n', " "),
        feedback.replace('\r', " ").replace('\n', "\\n")
    );
    let _ = std::fs::write(dir.join("feedback.txt"), payload.clone());
    if let Ok(program_data) = std::env::var("PROGRAMDATA") {
        let log_dir = std::path::PathBuf::from(program_data).join("CiszuNetwork");
        let _ = std::fs::create_dir_all(&log_dir);
        if let Ok(mut file) = std::fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(log_dir.join("uninstall-feedback.log"))
        {
            use std::io::Write;
            let timestamp = std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_secs())
                .unwrap_or(0);
            let _ = writeln!(file, "{} {}", timestamp, payload.replace('\n', " | "));
        }
    }
    let _ = std::fs::write(dir.join("cmd.txt"), "UNINSTALL");
}

#[tauri::command]
fn uninstaller_cancel(app: tauri::AppHandle) {
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), "ABORT");
    UNINSTALLER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("uninstaller") {
        let _ = win.close();
    }
}

#[tauri::command]
fn uninstaller_finish(app: tauri::AppHandle) {
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), "CLOSE");
    UNINSTALLER_FORCE_CLOSE.store(true, Ordering::SeqCst);
    if let Some(win) = app.get_webview_window("uninstaller") {
        let _ = win.close();
    }
    let _ = std::fs::remove_dir_all(ipc_dir());
}
#[tauri::command]
fn installer_ipc_dir() -> String {
    ipc_dir().to_string_lossy().to_string()
}

#[tauri::command]
fn installer_write_cmd(cmd: String) {
    let dir = ipc_dir();
    let _ = std::fs::create_dir_all(&dir);
    let _ = std::fs::write(dir.join("cmd.txt"), &cmd);
}

#[tauri::command]
fn installer_read_status() -> String {
    let path = ipc_dir().join("status.txt");
    std::fs::read_to_string(&path)
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "READY".to_string())
}

#[cfg(target_os = "windows")]
fn detect_windows_version() -> String {
    let output = hidden_command("cmd")
        .args(["/c", "ver"])
        .output()
        .ok()
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .unwrap_or_default();
    let label = if let Some(ver_str) = output.split("Version").nth(1) {
        let ver_str = ver_str.trim().trim_end_matches(']').trim();
        let parts: Vec<&str> = ver_str.split('.').collect();
        if parts.len() >= 3 {
            let build: u32 = parts[2].parse().unwrap_or(0);
            if build >= 22000 {
                "Windows 11"
            } else {
                "Windows 10"
            }
        } else {
            "Windows"
        }
    } else {
        "Windows"
    };
    label.to_string()
}

/// Etiqueta legible del sistema para la UI (Windows, Linux, macOS).
fn detect_os() -> String {
    #[cfg(target_os = "windows")]
    let os = detect_windows_version();
    #[cfg(target_os = "linux")]
    let os = "Linux".to_string();
    #[cfg(target_os = "macos")]
    let os = "macOS".to_string();
    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "macos")))]
    let os = std::env::consts::OS.to_string();
    os
}

/// Clave de plataforma que usa el manifiesto de releases (windows10, windows11, linux, macos).
fn detect_os_key() -> String {
    #[cfg(target_os = "windows")]
    let key = if detect_windows_version().contains("11") {
        "windows11".to_string()
    } else {
        "windows10".to_string()
    };
    #[cfg(target_os = "linux")]
    let key = "linux".to_string();
    #[cfg(target_os = "macos")]
    let key = "macos".to_string();
    #[cfg(not(any(target_os = "windows", target_os = "linux", target_os = "macos")))]
    let key = std::env::consts::OS.to_string();
    key
}

/// Arquitectura legible (64 bits, ARM, 32 bits).
fn detect_architecture() -> String {
    #[cfg(target_os = "windows")]
    let label = {
        let arch = std::env::var("PROCESSOR_ARCHITECTURE").unwrap_or_default();
        if arch.contains("64") || arch == "AMD64" {
            "64 bits".to_string()
        } else if arch.contains("ARM") {
            "ARM".to_string()
        } else {
            "32 bits".to_string()
        }
    };
    #[cfg(not(target_os = "windows"))]
    let label = match std::env::consts::ARCH {
        "x86_64" => "64 bits".to_string(),
        "aarch64" => "ARM".to_string(),
        _ => "32 bits".to_string(),
    };
    label
}

/// Arquitectura que usa el manifiesto de releases (x64, arm64).
fn detect_arch_key() -> String {
    match std::env::consts::ARCH {
        "x86_64" => "x64".to_string(),
        "aarch64" => "arm64".to_string(),
        other => other.to_string(),
    }
}

#[cfg(target_os = "windows")]
fn disable_context_menu(window: &tauri::WebviewWindow) {
    let _ = window.with_webview(|pw| {
        let controller = pw.controller();
        unsafe {
            if let Ok(core) = controller.CoreWebView2() {
                if let Ok(settings) = core.Settings() {
                    let _ = settings.SetAreDefaultContextMenusEnabled(false);
                    let _ = settings.SetAreDevToolsEnabled(false);
                    let _ = settings.SetIsStatusBarEnabled(false);
                }
            }
        }
    });
}

#[tauri::command]
fn update_settings(app: tauri::AppHandle, state: tauri::State<SettingsState>, mut settings: DesktopSettings) {
    settings.master_volume = clamp_master_volume(settings.master_volume);
    *state.0.lock().unwrap() = settings.clone();
    save_settings_to_disk(&settings);
    apply_master_volume_to_game(&app, settings.master_volume);
}

#[tauri::command]
fn launcher_set_master_volume(app: tauri::AppHandle, state: tauri::State<SettingsState>, volume: u8) {
    let clamped = clamp_master_volume(volume);
    {
        let mut settings = state.0.lock().unwrap();
        if settings.master_volume != clamped {
            settings.master_volume = clamped;
            save_settings_to_disk(&settings);
        }
    }
    apply_master_volume_to_game(&app, clamped);
}

fn main() {
    #[cfg(target_os = "windows")]
    set_taskbar_identity();

    let previous_panic_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        append_launcher_log("error", &format!("panic: {info}"), "rust");
        previous_panic_hook(info);
    }));

    // Prueba de humo del boton Jugar online: abre la misma URL que usa el
    // hub y deja el resultado en launcher.log. Se ejecuta sin levantar la UI.
    if std::env::args().any(|arg| arg == "--test-play") {
        let url = site_route::site_url("/play?from=launcher-selftest");
        append_launcher_log("info", "test_play_start", "rust");
        match open_default_browser(&url) {
            Ok(()) => append_launcher_log("info", "test_play_ok", "rust"),
            Err(error) => {
                append_launcher_log("error", &format!("test_play_failed: {error}"), "rust")
            }
        }
        return;
    }

    tauri::Builder::default()
        .setup(|app| {
            let args: Vec<String> = std::env::args().collect();
            let is_installer = args.iter().any(|arg| arg == "--installer");
            let pin_taskbar = args.iter().any(|arg| arg == "--pin-taskbar");
            let pin_only = args.iter().any(|arg| arg == "--pin-only");

            // Precalienta el routing multi-PaaS en segundo plano (sin bloquear
            // la apertura del launcher).
            std::thread::spawn(|| {
                let _ = site_route::routes_snapshot();
            });

            std::thread::spawn(|| loop {
                std::thread::sleep(Duration::from_secs(15));
                let now = now_millis();
                if GAME_ONLINE_ACTIVE.load(Ordering::SeqCst) {
                    LAST_HEARTBEAT.store(now, Ordering::SeqCst);
                    continue;
                }
                let last = LAST_HEARTBEAT.load(Ordering::SeqCst);
                if last > 0 && now.saturating_sub(last) > 120_000 {
                    append_launcher_log(
                        "warn",
                        "hang_detected: el webview no respondió en 120 s",
                        "rust",
                    );
                    LAST_HEARTBEAT.store(now, Ordering::SeqCst);
                }
            });

            if args.iter().any(|arg| arg == "--platform-info") {
                match serde_json::to_string_pretty(&platform_info()) {
                    Ok(json) => println!("{json}"),
                    Err(error) => eprintln!("platform_info: {error}"),
                }
                std::process::exit(0);
                return Ok(());
            }
            if args.iter().any(|arg| arg == "--set-autostart") {
                if let Err(error) = set_launch_on_startup(true) {
                    eprintln!("set-autostart: {error}");
                    std::process::exit(1);
                } else {
                    std::process::exit(0);
                }
                return Ok(());
            }
            if args.iter().any(|arg| arg == "--unset-autostart") {
                if let Err(error) = set_launch_on_startup(false) {
                    eprintln!("unset-autostart: {error}");
                    std::process::exit(1);
                } else {
                    std::process::exit(0);
                }
                return Ok(());
            }

            if !is_installer {
                rotate_launcher_log();
                let unclean = previous_session_unclean();
                append_launcher_log("info", "launcher_started", "rust");
                if unclean {
                    append_launcher_log(
                        "warn",
                        "previous_session_unclean: la sesión anterior no se cerró correctamente",
                        "rust",
                    );
                }
                LAST_HEARTBEAT.store(now_millis(), Ordering::SeqCst);
            }

            if is_installer {
                if let Some(index) = args.iter().position(|arg| arg == "--installer") {
                    if let Some(path) = args.get(index + 1) {
                        if !path.trim().is_empty() {
                            let _ = INSTALLER_SETUP_PATH.set(path.clone());
                            let _ = cache_reinstall_setup(path);
                        }
                    }
                }
                app.manage(UpdateState(Mutex::new(UpdateStatus::default())));
                let installer = WebviewWindowBuilder::new(
                    app,
                    "installer",
                    WebviewUrl::App("installer.html".into()),
                )
                .inner_size(700.0, 760.0)
                .min_inner_size(520.0, 560.0)
                .center()
                .resizable(true)
                .maximizable(false)
                .title("MuzicMania — Instalación")
                .decorations(false)
                .data_directory(std::env::temp_dir().join("muzicmania-installer-webview"))
                .build()
                .expect("Failed to create installer window");
                center_window(&installer);

                let installer_handle = installer.clone();
                let _ = installer.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        if INSTALLER_FORCE_CLOSE.load(Ordering::SeqCst) {
                            INSTALLER_FORCE_CLOSE.store(false, Ordering::SeqCst);
                            return;
                        }
                        api.prevent_close();
                        let js = r#"(function(){try{window.showCloseModal()}catch(e){var m=document.getElementById('close-modal');if(m)m.classList.add('active')}})()"#;
                        if let Err(e) = installer_handle.eval(js) {
                            eprintln!("installer eval showCloseModal failed: {}", e);
                        }
                    }
                });

                #[cfg(target_os = "windows")]
                disable_context_menu(&installer);

                return Ok(());
            }

            let is_uninstaller = std::env::args().any(|a| a == "--uninstaller");

            if is_uninstaller {
                let uninstaller = WebviewWindowBuilder::new(
                    app,
                    "uninstaller",
                    WebviewUrl::App("uninstaller.html".into()),
                )
                .inner_size(700.0, 760.0)
                .min_inner_size(520.0, 560.0)
                .center()
                .resizable(true)
                .maximizable(false)
                .title("MuzicMania — Desinstalación")
                .decorations(false)
                .data_directory(std::env::temp_dir().join("muzicmania-uninstaller-webview"))
                .build()
                .expect("Failed to create uninstaller window");
                center_window(&uninstaller);

                let uninstaller_handle = uninstaller.clone();
                let _ = uninstaller.on_window_event(move |event| {
                    if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                        if UNINSTALLER_FORCE_CLOSE.load(Ordering::SeqCst) {
                            UNINSTALLER_FORCE_CLOSE.store(false, Ordering::SeqCst);
                            return;
                        }
                        api.prevent_close();
                        let js = r#"(function(){try{window.showUninstallerCloseModal()}catch(e){var m=document.getElementById('close-modal');if(m)m.classList.add('active')}})()"#;
                        if let Err(e) = uninstaller_handle.eval(js) {
                            eprintln!("uninstaller eval showCloseModal failed: {}", e);
                        }
                    }
                });

                #[cfg(target_os = "windows")]
                disable_context_menu(&uninstaller);

                return Ok(());
            }
            let settings = load_settings_from_disk();
            let tray_spanish = settings.language == "1034" || settings.language.starts_with("es");
            let session = load_launcher_session();
            app.manage(SettingsState(Mutex::new(settings)));
            app.manage(LauncherState(Mutex::new(session)));
            app.manage(UpdateState(Mutex::new(UpdateStatus::default())));

            let launcher = WebviewWindowBuilder::new(
                app,
                "launcher",
                WebviewUrl::App("index.html".into()),
            )
            .inner_size(520.0, 560.0)
            .center()
            .resizable(true)
            .maximizable(true)
            .always_on_top(false)
            .title("MuzicMania")
            .decorations(false)
            .initialization_script(r#"
(function () {
  function logError(message) {
    try {
      window.__TAURI_INTERNALS__.invoke('launcher_log', {
        level: 'error',
        message: String(message).slice(0, 900),
        source: 'webview',
      });
    } catch (e) {}
  }
  window.addEventListener('error', function (event) {
    logError('js_error: ' + (event.message || '') + ' @ ' + (event.filename || '') + ':' + (event.lineno || 0));
  });
  window.addEventListener('unhandledrejection', function (event) {
    var reason = event.reason && (event.reason.stack || event.reason.message) || event.reason;
    logError('js_rejection: ' + reason);
  });
  function addLauncherBack() {
    try {
      if (!/(^|\\.)ciszuko-antony\\.workers\\.dev$|(^|\\.)ciszu\\.(run\\.place|work\\.gd|linkpc\\.net|com)$/.test(location.hostname)) return;
      if (document.getElementById('cz-launcher-back')) return;
      var a = document.createElement('a');
      a.id = 'cz-launcher-back';
      a.href = '/launcher/exit';
      a.textContent = '\u2190 Launcher';
      a.setAttribute('aria-label', 'Volver al hub del launcher');
      a.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483647;display:inline-flex;align-items:center;gap:6px;padding:8px 12px;border-radius:9999px;border:1px solid rgba(255,255,255,0.18);background:rgba(0,0,0,0.72);color:rgba(255,255,255,0.75);font:800 9px/1 system-ui,sans-serif;letter-spacing:0.18em;text-transform:uppercase;text-decoration:none;backdrop-filter:blur(8px);';
      a.onmouseenter = function () { a.style.color = '#fff'; };
      a.onmouseleave = function () { a.style.color = 'rgba(255,255,255,0.75)'; };
      (document.documentElement || document.body).appendChild(a);
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addLauncherBack);
  else addLauncherBack();
  setInterval(addLauncherBack, 2000);
})();
"#)
            .on_navigation({
                let nav_app = app.handle().clone();
                move |url| {
                    if url.path() == "/launcher/profile" {
                        handle_launcher_profile(&nav_app, url);
                        return false;
                    }
                    if url.path() == "/launcher/exit" {
                        GAME_ONLINE_ACTIVE.store(false, Ordering::SeqCst);
                        if let Some(home) = LAUNCHER_HOME_URL.get() {
                            if let Ok(home_url) = tauri::Url::parse(home) {
                                if let Some(win) = nav_app.get_webview_window("launcher") {
                                    let _ = win.set_decorations(false);
                                    let _ = win.set_title("MuzicMania");
                                    let _ = win.set_size(tauri::LogicalSize::new(520.0, 560.0));
                                    let _ = win.center();
                                    let _ = win.navigate(home_url);
                                }
                            }
                        }
                        return false;
                    }
                    true
                }
            })
            .build()
            .expect("Failed to create launcher window");
            #[cfg(target_os = "linux")]
            linux_sync_webview_layout(&launcher);
            let _ = launcher.unminimize();
            let _ = launcher.show();
            let _ = launcher.set_focus();
            center_window(&launcher);

            let launcher_handle = launcher.clone();
            let _ = launcher.on_window_event(move |event| {
                if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                    if LAUNCHER_FORCE_CLOSE.load(Ordering::SeqCst) {
                        LAUNCHER_FORCE_CLOSE.store(false, Ordering::SeqCst);
                        return;
                    }
                    // Prevenir SIEMPRE antes de tocar el webview hijo. El cierre
                    // del hijo dentro del callback de cierre bloqueaba la UI y
                    // dejaba la ventana sin titlebar.
                    api.prevent_close();
                    let game = GAME_WEBVIEW.lock().unwrap().clone();
                    if let Some(webview) = game {
                        let _ = webview.hide();
                    }
                    let _ = launcher_handle.eval(
                        "window.showCloseDialog && window.showCloseDialog(true);",
                    );
                }
                if matches!(
                    event,
                    tauri::WindowEvent::Resized(_)
                        | tauri::WindowEvent::Moved(_)
                        | tauri::WindowEvent::ScaleFactorChanged { .. }
                ) {
                    sync_game_webview_bounds(&launcher_handle);
                    #[cfg(target_os = "linux")]
                    linux_sync_webview_layout(&launcher_handle);
                }
            });

            #[cfg(target_os = "windows")]
            disable_context_menu(&launcher);

            #[cfg(target_os = "windows")]
            if pin_taskbar {
                let pin_handle = app.handle().clone();
                std::thread::spawn(move || {
                    std::thread::sleep(Duration::from_millis(1400));
                    let ui_handle = pin_handle.clone();
                    let _ = pin_handle.run_on_main_thread(move || {
                        if let Some(window) = ui_handle.get_webview_window("launcher") {
                            let _ = window.set_focus();
                            if let Ok(hwnd) = window.hwnd() {
                                unsafe {
                                    use windows::Win32::UI::WindowsAndMessaging::{
                                        BringWindowToTop, SetForegroundWindow, ShowWindow, SW_RESTORE,
                                    };
                                    let _ = ShowWindow(hwnd, SW_RESTORE);
                                    let _ = BringWindowToTop(hwnd);
                                    let _ = SetForegroundWindow(hwnd);
                                }
                            }
                        }
                        std::thread::sleep(Duration::from_millis(250));
                        request_taskbar_pin();
                        if pin_only {
                            LAUNCHER_FORCE_CLOSE.store(true, Ordering::SeqCst);
                            if let Some(window) = ui_handle.get_webview_window("launcher") {
                                let _ = window.close();
                            }
                            ui_handle.exit(0);
                        }
                    });
                });
            }

            if let Some(icon) = app.default_window_icon().cloned() {
                let show_label = if tray_spanish { "Abrir MuzicMania" } else { "Open MuzicMania" };
                let info_label = if tray_spanish { "Información" } else { "Information" };
                let quit_label = if tray_spanish { "Salir completamente" } else { "Quit completely" };
                let show = MenuItem::with_id(app, "tray-show", show_label, true, None::<&str>)?;
                let info = MenuItem::with_id(app, "tray-info", info_label, true, None::<&str>)?;
                let quit = MenuItem::with_id(app, "tray-quit", quit_label, true, None::<&str>)?;
                let menu = Menu::with_items(app, &[&show, &info, &quit])?;
                let tray = TrayIconBuilder::new()
                    .icon(icon)
                    .tooltip("MuzicMania")
                    .menu(&menu)
                    .show_menu_on_left_click(false)
                    .on_menu_event(|app, event| match event.id.as_ref() {
                        "tray-show" => {
                            if let Some(window) = app.get_webview_window("launcher") {
                                let _ = window.show();
                                let _ = window.unminimize();
                                let _ = window.set_focus();
                            }
                        }
                        "tray-info" => {
                            launcher_show_info(app.clone());
                        }
                        "tray-quit" => {
                            append_launcher_log("info", "launcher_closed_tray", "rust");
                            LAUNCHER_FORCE_CLOSE.store(true, Ordering::SeqCst);
                            app.exit(0);
                        }
                        _ => {}
                    })
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            let app = tray.app_handle();
                            if let Some(window) = app.get_webview_window("launcher") {
                                let _ = window.show();
                                let _ = window.unminimize();
                                let _ = window.set_focus();
                            }
                        }
                    })
                    .build(app)?;
                let _ = tray;
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            close_window,
            cancel_close,
            server_status,
            open_url,
            launcher_ready,
            launcher_open_embed,
            launcher_embed_session,
            launcher_online_close,
            launcher_hide_game,
            launcher_show_game,
            launcher_set_presentation,
            launcher_set_presence,
            launcher_web_back,
            launcher_web_refresh,
            launcher_web_copy_url,
            launcher_web_open_external,
            launcher_web_url,
            launcher_site_routes,
            launcher_site_url,
            launcher_offline_game,
            offline_game_close,
            offline_back_to_hub,
            offline_start_game,
            launcher_close,
            launcher_hide,
            launcher_minimize,
            launcher_maximize,
            launcher_toggle_maximize,
            launcher_start_drag,
            launcher_cancel_close,
            set_launch_on_startup,
            get_settings,
            update_settings,
            launcher_set_master_volume,
            window_minimize,
            installer_info,
            installer_disk_info,
            installer_ipc_dir,
            installer_write_cmd,
            installer_read_status,
            installer_set_lang,
            installer_set_dir,
            installer_start_install,
            installer_read_progress,
            installer_read_log,
            installer_pick_dir,
            installer_force_close,
            installer_cancel,
            installer_run_uninstaller,
            installer_finish,
            installer_app_running,
            installer_check_update,
            installer_start_update,
            installer_update_progress,
            installer_apply_update,
            installer_reinstall_start,
            installer_reinstall_progress,
            installer_open_app,
            uninstaller_info,
            uninstaller_start,
            uninstaller_cancel,
            uninstaller_finish,
            is_first_run,
            mark_first_run_done,
            launcher_boot,
            launcher_session,
            launcher_log,
            launcher_logs_read,
            launcher_logs_clear,
            launcher_heartbeat,
            launcher_changelog,
            launcher_changelog_likes,
            launcher_changelog_like,
            launcher_update_profile,
            launcher_notifications,
            launcher_notifications_read,
            launcher_guest,
            launcher_logout,
            launcher_mark_tutorial_done,
            launcher_show_hub,
            launcher_show_small,
            launcher_show_info,
            launcher_pin_taskbar,
            launcher_login,
            launcher_mfa_start,
            launcher_mfa_verify,
            launcher_complete,
            launcher_open_login,
            launcher_restart,
            launcher_check_update,
            launcher_start_update,
            launcher_update_progress,
            launcher_apply_update,
        ])
        .run(tauri::generate_context!())
        .expect("Error al inicializar el ejecutable de MuzicMania");
}













#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn update_filename_uses_canonical_asset_name() {
        let url = "https://github.com/Ciszu-Network/CiszuNetwork/releases/download/launcher-v2.6.48-beta/MuzicMania_Game-v2.1.1_Launcher-v2.6.48_beta_linux_x64.rpm";
        assert_eq!(
            update_asset_file_name(url, "2.6.48"),
            "MuzicMania_Game-v2.1.1_Launcher-v2.6.48_beta_linux_x64.rpm"
        );
        assert!(!update_asset_file_name(url, "2.6.48").starts_with("MuzicMania-2."));
    }

    #[test]
    fn profile_patch_is_partial_and_preserves_frame() {
        let mut session = LauncherSession {
            profile_frame: "staff_owner".to_string(),
            equipped_title: "title_staff_owner".to_string(),
            label_skin: "rainbow".to_string(),
            ..LauncherSession::default()
        };
        apply_profile_patch(&mut session, &serde_json::json!({ "equipped_title": "title_rookie" }));
        assert_eq!(session.profile_frame, "staff_owner");
        assert_eq!(session.equipped_title, "title_rookie");
        assert_eq!(session.label_skin, "rainbow");
        apply_profile_patch(&mut session, &serde_json::json!({ "profile_frame": "royal" }));
        assert_eq!(session.profile_frame, "royal");
        assert_eq!(session.equipped_title, "title_rookie");
    }
}
