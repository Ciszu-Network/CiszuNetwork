mod mobile_plugin;

use mobile_plugin::MobilePluginHandle;
use serde::de::DeserializeOwned;
use serde_json::{json, Value};
use std::collections::HashMap;
use tauri::{AppHandle, Manager};
use url::Url;

const MOBILE_VERSION: &str = env!("MUZIC_MOBILE_VERSION");
fn mobile_version_code() -> u32 {
    env!("MUZIC_MOBILE_VERSION_CODE").parse().unwrap_or(10002)
}
const MOBILE_CHANNEL: &str = env!("MUZIC_MOBILE_CHANNEL");
const MOBILE_BUILD_DATE: &str = env!("MUZIC_MOBILE_BUILD_DATE");
const MOBILE_WEB_BASE: &str = env!("MUZIC_MOBILE_WEB_BASE");
const MOBILE_APP_ID: &str = env!("MUZIC_MOBILE_APP_ID");
const MOBILE_RELEASE_TAG: &str = env!("MUZIC_MOBILE_RELEASE_TAG");

fn platform_name() -> &'static str {
    if cfg!(target_os = "android") {
        "android"
    } else if cfg!(target_os = "ios") {
        "ios"
    } else if cfg!(target_os = "windows") {
        "windows"
    } else if cfg!(target_os = "macos") {
        "macos"
    } else {
        "linux"
    }
}

fn allowed_http_host(host: &str) -> bool {
    matches!(
        host,
        "muzicmania.ciszu.run.place"
            | "muzicmania.ciszu.work.gd"
            | "muzicmania.ciszu.linkpc.net"
            | "muzicmania.ciszu.com"
            | "muzicmania.vercel.app"
            | "muzicmania.ciszuko-antony.workers.dev"
            | "ciszunetwork.ciszuko-antony.workers.dev"
            | "obwzzmbvkrcscqwptlqo.supabase.co"
    )
}

fn plugin_call<T: DeserializeOwned>(
    app: &AppHandle,
    command: &str,
    payload: Value,
) -> Result<T, String> {
    #[cfg(mobile)]
    {
        let handle = app.state::<MobilePluginHandle<tauri::Wry>>().0.clone();
        handle
            .run_mobile_plugin::<T>(command, payload)
            .map_err(|error| error.to_string())
    }
    #[cfg(not(mobile))]
    {
        let _ = (app, command, payload);
        Err("mobile_plugin_unavailable".to_string())
    }
}

#[tauri::command]
fn mobile_boot() -> Value {
    json!({
        "version": MOBILE_VERSION,
        "versionCode": mobile_version_code(),
        "channel": MOBILE_CHANNEL,
        "buildDate": MOBILE_BUILD_DATE,
        "releaseTag": MOBILE_RELEASE_TAG,
        "appId": MOBILE_APP_ID,
        "webBase": MOBILE_WEB_BASE,
        "platform": platform_name(),
        "owner": "Ciszuko Antony · Ciszu Network",
        "copyright": "© 2024-2027 Ciszu Network — Ciszuko Antony. MIT License.",
    })
}

#[tauri::command]
fn mobile_platform() -> Value {
    json!({
        "platform": platform_name(),
        "mobile": cfg!(mobile),
        "version": MOBILE_VERSION,
        "versionCode": mobile_version_code(),
    })
}

#[tauri::command]
fn mobile_http_request(
    method: Option<String>,
    url: String,
    headers: Option<HashMap<String, String>>,
    body: Option<Value>,
) -> Result<Value, String> {
    let parsed = Url::parse(&url).map_err(|_| "invalid_url".to_string())?;
    if parsed.scheme() != "https" {
        return Err("https_required".to_string());
    }
    let host = parsed.host_str().ok_or_else(|| "invalid_host".to_string())?;
    if !allowed_http_host(host) {
        return Err("host_not_allowed".to_string());
    }
    let verb = method
        .unwrap_or_else(|| "GET".to_string())
        .to_uppercase();
    let client = reqwest::blocking::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .user_agent(format!("MuzicManiaMobile/{} ({})", MOBILE_VERSION, platform_name()))
        .build()
        .map_err(|_| "client_error".to_string())?;
    let mut request = match verb.as_str() {
        "GET" => client.get(&url),
        "POST" => client.post(&url),
        "PUT" => client.put(&url),
        "PATCH" => client.patch(&url),
        "DELETE" => client.delete(&url),
        _ => return Err("method_not_allowed".to_string()),
    };
    if let Some(extra) = headers {
        for (key, value) in extra {
            request = request.header(&key, &value);
        }
    }
    if let Some(payload) = body {
        request = request.json(&payload);
    }
    let response = request.send().map_err(|error| error.to_string())?;
    let status = response.status().as_u16();
    let text = response.text().unwrap_or_default();
    let parsed_body = serde_json::from_str::<Value>(&text).unwrap_or(Value::String(text));
    Ok(json!({
        "status": status,
        "ok": (200..300).contains(&status),
        "body": parsed_body,
    }))
}

#[tauri::command]
fn mobile_device_info(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "deviceInfo", json!({}))
}

#[tauri::command]
fn mobile_permission_status(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "permissionStatus", json!({}))
}

#[tauri::command]
fn mobile_request_permissions(app: AppHandle, notifications: Option<bool>) -> Result<Value, String> {
    plugin_call(
        &app,
        "requestAppPermissions",
        json!({ "notifications": notifications.unwrap_or(true) }),
    )
}

#[tauri::command]
fn mobile_google_sign_in(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "googleSignIn", json!({}))
}

#[tauri::command]
fn mobile_play_games_sign_in(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "playGamesSignIn", json!({}))
}

#[tauri::command]
fn mobile_unlock_achievement(app: AppHandle, achievement_id: String) -> Result<Value, String> {
    plugin_call(
        &app,
        "unlockAchievement",
        json!({ "achievementId": achievement_id }),
    )
}

#[tauri::command]
fn mobile_submit_score(
    app: AppHandle,
    leaderboard_id: String,
    score: i64,
) -> Result<Value, String> {
    plugin_call(
        &app,
        "submitScore",
        json!({ "leaderboardId": leaderboard_id, "score": score }),
    )
}

#[tauri::command]
fn mobile_show_achievements(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "showAchievements", json!({}))
}

#[tauri::command]
fn mobile_share(
    app: AppHandle,
    title: Option<String>,
    text: String,
    url: Option<String>,
) -> Result<Value, String> {
    plugin_call(
        &app,
        "share",
        json!({ "title": title.unwrap_or_default(), "text": text, "url": url.unwrap_or_default() }),
    )
}

#[tauri::command]
fn mobile_open_in_app_browser(app: AppHandle, url: String) -> Result<Value, String> {
    let parsed = Url::parse(&url).map_err(|_| "invalid_url".to_string())?;
    if !matches!(parsed.scheme(), "https" | "http") {
        return Err("invalid_url".to_string());
    }
    plugin_call(&app, "openInAppBrowser", json!({ "url": url }))
}

#[tauri::command]
fn mobile_request_review(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "requestReview", json!({}))
}

#[tauri::command]
fn mobile_open_store(app: AppHandle, target: Option<String>) -> Result<Value, String> {
    plugin_call(
        &app,
        "openStoreListing",
        json!({ "target": target.unwrap_or_default() }),
    )
}

#[tauri::command]
fn mobile_fcm_token(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "fcmToken", json!({}))
}

#[tauri::command]
fn mobile_sync_notifications(app: AppHandle, items: Vec<Value>) -> Result<Value, String> {
    plugin_call(&app, "syncNotifications", json!({ "items": items }))
}

#[tauri::command]
fn mobile_haptic(app: AppHandle, kind: Option<String>) -> Result<Value, String> {
    plugin_call(
        &app,
        "haptic",
        json!({ "kind": kind.unwrap_or_else(|| "light".to_string()) }),
    )
}


#[tauri::command]
fn mobile_set_season_icon(app: AppHandle, slug: String) -> Result<Value, String> {
    plugin_call(&app, "setSeasonIcon", json!({ "slug": slug }))
}

#[tauri::command]
fn mobile_open_auth_browser(app: AppHandle, url: String) -> Result<Value, String> {
    plugin_call(&app, "openAuthBrowser", json!({ "url": url }))
}

#[tauri::command]
fn mobile_store_update(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "storeUpdate", json!({}))
}

#[tauri::command]
fn mobile_install_update(
    app: AppHandle,
    url: String,
    sha256: Option<String>,
) -> Result<Value, String> {
    plugin_call(
        &app,
        "installUpdate",
        json!({ "url": url, "sha256": sha256.unwrap_or_default() }),
    )
}

#[tauri::command]
fn mobile_secure_store(app: AppHandle, key: String, value: String) -> Result<Value, String> {
    plugin_call(&app, "secureStore", json!({ "key": key, "value": value }))
}

#[tauri::command]
fn mobile_secure_load(app: AppHandle, key: String) -> Result<Value, String> {
    plugin_call(&app, "secureLoad", json!({ "key": key }))
}

#[tauri::command]
fn mobile_secure_clear(app: AppHandle, key: String) -> Result<Value, String> {
    plugin_call(&app, "secureClear", json!({ "key": key }))
}

#[tauri::command]
fn mobile_restart_app(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "restartApp", json!({}))
}

#[tauri::command]
fn mobile_clear_cache(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "clearCache", json!({}))
}

#[tauri::command]
fn mobile_clear_data(app: AppHandle) -> Result<Value, String> {
    plugin_call(&app, "clearData", json!({}))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(mobile_plugin::init())
        .invoke_handler(tauri::generate_handler![
            mobile_boot,
            mobile_platform,
            mobile_http_request,
            mobile_device_info,
            mobile_permission_status,
            mobile_request_permissions,
            mobile_google_sign_in,
            mobile_play_games_sign_in,
            mobile_unlock_achievement,
            mobile_submit_score,
            mobile_show_achievements,
            mobile_share,
            mobile_open_in_app_browser,
            mobile_request_review,
            mobile_open_store,
            mobile_fcm_token,
            mobile_sync_notifications,
            mobile_haptic,
            mobile_set_season_icon,
            mobile_open_auth_browser,
            mobile_store_update,
            mobile_install_update,
            mobile_secure_store,
            mobile_secure_load,
            mobile_secure_clear,
            mobile_restart_app,
            mobile_clear_cache,
            mobile_clear_data,
        ])
        .run(tauri::generate_context!())
        .expect("error while running MuzicMania Mobile");
}
