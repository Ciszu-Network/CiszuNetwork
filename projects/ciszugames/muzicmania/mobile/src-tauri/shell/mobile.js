(function () {
  'use strict';

  const STORAGE = {
    session: 'muzic_mobile_session_v1',
    guest: 'muzic_mobile_guest_v1',
    prefs: 'muzic_mobile_prefs_v1',
    update: 'muzic_mobile_update_v1',
    seenNotifications: 'muzic_mobile_seen_notifications_v1',
  };
  const SECURE_TOKEN_KEY = 'launcher_token';

  const DEFAULT_PREFS = {
    lang: 'es',
    notifications: true,
    telemetry: true,
    haptics: true,
    permissionsDone: false,
  };

  const FALLBACK_CONFIG = {
    version: '1.0.2-beta',
    versionCode: 10002,
    channel: 'beta',
    buildDate: '2026-12-29',
    appId: 'com.ciszunetwork.muzicmania',
    webBase: 'https://muzicmania.ciszu.run.place',
    platform: 'android',
    owner: 'Ciszuko Antony · Ciszu Network',
    copyright: '© 2026 Ciszu Network — Ciszuko Antony. MIT License.',
  };

  const SEASONS_BY_MONTH = [
    'new_year', 'valentine', 'spring', 'easter', 'flowers', 'summer',
    'beach', 'festival', 'school', 'halloween', 'autumn', 'christmas',
  ];
  const SEASON_THEMES = {
    new_year: ['#facc15', '#38bdf8'], valentine: ['#fb7185', '#f472b6'], spring: ['#86efac', '#f9a8d4'],
    easter: ['#fde68a', '#c4b5fd'], flowers: ['#f472b6', '#fb923c'], summer: ['#38bdf8', '#fde047'],
    beach: ['#22d3ee', '#f9a8d4'], festival: ['#c084fc', '#fb923c'], school: ['#f59e0b', '#22d3ee'],
    halloween: ['#fb923c', '#a855f7'], autumn: ['#d97706', '#f59e0b'], christmas: ['#ef4444', '#22c55e'],
  };

  function seasonSlugNow() {
    const month = new Date().getUTCMonth();
    return SEASONS_BY_MONTH[Math.max(0, Math.min(11, month))] || 'christmas';
  }

  const state = {
    boot: { ...FALLBACK_CONFIG },
    device: null,
    prefs: { ...DEFAULT_PREFS },
    session: null,
    online: true,
    update: null,
    notifications: [],
    notificationsTimer: null,
    achievements: [],
    achievementsMeta: null,
    mfa: null,
    mfaMethod: null,
    mfaChallenge: '',
    pendingStaffAccessToken: '',
    currentView: 'boot',
    booting: false,
    oauthProviders: { google: true, github: true, apple: false },
    oauthPending: null,
    oauthProvider: '',
    autoOAuthTried: false,
    pendingUpdate: null,
    updateRecommendationDismissed: false,
  };

  function $(id) { return document.getElementById(id); }
  function showToast(message, type) {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = String(message || '');
    toast.className = `toast ${type || ''}`;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => toast.classList.add('hidden'), 3200);
  }
  function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = value == null ? '' : String(value);
  }
  function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }
  function saveJson(key, value) {
    try {
      if (value === null || typeof value === 'undefined') localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (_) { /* storage no disponible */ }
  }
  function loadPrefs() {
    state.prefs = { ...DEFAULT_PREFS, ...loadJson(STORAGE.prefs, {}) };
  }
  function savePrefs() { saveJson(STORAGE.prefs, state.prefs); }

  function getTauriInvoke() {
    try {
      if (window.__TAURI__ && window.__TAURI__.core && typeof window.__TAURI__.core.invoke === 'function') {
        return window.__TAURI__.core.invoke.bind(window.__TAURI__.core);
      }
      if (window.__TAURI_INTERNALS__ && typeof window.__TAURI_INTERNALS__.invoke === 'function') {
        return window.__TAURI_INTERNALS__.invoke.bind(window.__TAURI_INTERNALS__);
      }
    } catch (_) { /* no tauri */ }
    return null;
  }
  function isTauriRuntime() { return Boolean(getTauriInvoke()); }

  async function invoke(command, args) {
    const invokeFn = getTauriInvoke();
    if (invokeFn) return invokeFn(command, args || {});
    return mockInvoke(command, args || {});
  }

  async function mockInvoke(command, args) {
    if (command === 'mobile_boot') return { ...FALLBACK_CONFIG, platform: detectPlatformFromUa() };
    if (command === 'mobile_platform') return { platform: detectPlatformFromUa(), mobile: false, version: FALLBACK_CONFIG.version };
    if (command === 'mobile_device_info') {
      const ua = navigator.userAgent || '';
      const isTablet = /iPad|Tablet/i.test(ua);
      return {
        platform: detectPlatformFromUa(),
        osVersion: navigator.userAgentData?.platform || navigator.platform || 'Web',
        model: isTablet ? 'Tablet Preview' : 'Phone Preview',
        manufacturer: 'Browser preview',
        isTablet,
        screenWidthPx: Math.round(screen.width * (devicePixelRatio || 1)),
        screenHeightPx: Math.round(screen.height * (devicePixelRatio || 1)),
        screenWidthDp: window.innerWidth,
        screenHeightDp: window.innerHeight,
        density: devicePixelRatio || 1,
        versionName: FALLBACK_CONFIG.version,
        installer: 'preview',
        storeInstalled: false,
        playGamesConfigured: false,
        googleSignInConfigured: false,
        notificationsEnabled: true,
        notificationPermissionGranted: true,
      };
    }
    if (command === 'mobile_permission_status') return { notifications: true, channel: 'muzicmania' };
    if (command === 'mobile_request_permissions') return { notifications: true, requested: true };
    if (command === 'mobile_http_request') {
      const method = (args.method || 'GET').toUpperCase();
      const headers = args.headers || {};
      const init = { method, headers };
      if (args.body !== undefined && args.body !== null) {
        init.headers = { ...headers, 'Content-Type': 'application/json' };
        init.body = JSON.stringify(args.body);
      }
      try {
        const response = await fetch(args.url, init);
        const text = await response.text();
        let body;
        try { body = JSON.parse(text); } catch (_) { body = text; }
        return { status: response.status, ok: response.ok, body };
      } catch (error) {
        return { status: 0, ok: false, body: { error: String(error) } };
      }
    }
    if (command === 'mobile_google_sign_in') return { configured: false, cancelled: false, idToken: '' };
    if (command === 'mobile_set_season_icon') return { supported: false, applied: false, slug: args.slug || '' };
    if (command === 'mobile_open_auth_browser') return { opened: false };
    if (command === 'mobile_store_update') return { started: false, via: 'store' };
    if (command === 'mobile_install_update') return { started: false, via: 'apk' };
    if (command === 'mobile_secure_store') return { stored: true };
    if (command === 'mobile_secure_load') return { value: '' };
    if (command === 'mobile_secure_clear') return { cleared: true };
    if (command === 'mobile_restart_app') { window.location.reload(); return { restarting: true }; }
    if (command === 'mobile_play_games_sign_in') return { configured: false, authenticated: false };
    if (command === 'mobile_unlock_achievement') return { ok: false, configured: false };
    if (command === 'mobile_submit_score') return { ok: false, configured: false };
    if (command === 'mobile_show_achievements') return { shown: false, configured: false };
    if (command === 'mobile_request_review') return { requested: false };
    if (command === 'mobile_open_store') return { opened: false };
    if (command === 'mobile_fcm_token') return { configured: false, token: '', platform: detectPlatformFromUa() };
    if (command === 'mobile_sync_notifications') return { posted: 0, enabled: true };
    if (command === 'mobile_share') {
      if (navigator.share) {
        try { await navigator.share({ title: args.title, text: args.text, url: args.url || undefined }); return { shared: true }; } catch (_) { return { shared: false }; }
      }
      return { shared: false };
    }
    if (command === 'mobile_open_in_app_browser') {
      const target = safeHttpUrl(args.url);
      if (!target) return { opened: false };
      try { window.open(target, '_blank', 'noopener,noreferrer'); return { opened: true }; } catch (_) { return { opened: false }; }
    }
    if (command === 'mobile_haptic') return null;
    return null;
  }

  function detectPlatformFromUa() {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    return 'preview';
  }

  async function apiRequest(method, path, options) {
    const opts = options || {};
    const base = (state.boot.webBase || FALLBACK_CONFIG.webBase).replace(/\/+$/, '');
    const url = /^https?:\/\//.test(path) ? path : `${base}${path.startsWith('/') ? path : '/' + path}`;
    const headers = { ...(opts.headers || {}) };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    const result = await invoke('mobile_http_request', {
      method,
      url,
      headers,
      body: typeof opts.body !== 'undefined' ? opts.body : null,
    });
    return result || { status: 0, ok: false, body: null };
  }

  function setView(name) {
    state.currentView = name;
    document.querySelectorAll('.view').forEach((view) => view.classList.toggle('active', view.id === `view-${name}`));
    try { window.CiszuTelemetry?.setActivity(name); } catch (_) { /* noop */ }
    if (name === 'hub') renderHub();
    if (name === 'achievements') void loadAchievements();
    if (name === 'settings') renderSettings();
  }

  async function haptic(kind) {
    if (!state.prefs.haptics) return;
    try { await invoke('mobile_haptic', { kind: kind || 'light' }); } catch (_) { /* noop */ }
  }

  /* ── Sesión ─────────────────────────────────────────────────────────── */
  function sessionMeta(session) {
    if (!session || typeof session !== 'object') return session;
    const { launcher_token, ...meta } = session;
    return meta;
  }
  async function secureTokenSave(token) {
    try {
      if (token) await invoke('mobile_secure_store', { key: SECURE_TOKEN_KEY, value: token });
      else await invoke('mobile_secure_clear', { key: SECURE_TOKEN_KEY });
    } catch (_) { /* sin almacén seguro: el token queda solo en memoria */ }
  }
  async function secureTokenLoad() {
    try {
      const result = await invoke('mobile_secure_load', { key: SECURE_TOKEN_KEY });
      return String(result?.value || '');
    } catch (_) {
      return '';
    }
  }
  async function loadStoredSession() {
    const stored = loadJson(STORAGE.session, null);
    if (stored && !stored.guest && stored.user_id) {
      const legacyToken = String(stored.launcher_token || '');
      if (legacyToken) {
        await secureTokenSave(legacyToken);
        saveJson(STORAGE.session, sessionMeta(stored));
      }
      const token = legacyToken || await secureTokenLoad();
      return { ...sessionMeta(stored), launcher_token: token };
    }
    const guest = loadJson(STORAGE.guest, null);
    if (guest && guest.guest) return guest;
    return null;
  }
  function setSession(session) {
    state.session = session;
    if (!session) {
      saveJson(STORAGE.session, null);
      saveJson(STORAGE.guest, null);
      void secureTokenSave('');
      return;
    }
    if (session.guest) {
      saveJson(STORAGE.guest, session);
      saveJson(STORAGE.session, null);
      void secureTokenSave('');
    } else {
      saveJson(STORAGE.session, sessionMeta(session));
      saveJson(STORAGE.guest, null);
      void secureTokenSave(String(session.launcher_token || ''));
    }
    try {
      window.CiszuTelemetry?.configure({ userId: () => (state.session && !state.session.guest ? state.session.user_id : null) });
    } catch (_) { /* noop */ }
    startNotifications();
  }
  function secureGuestNumber() {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return 100000 + Math.floor((values[0] / 4294967296) * 900000);
  }
  function guestSession() {
    const name = `Guest${secureGuestNumber()}`;
    return { guest: true, display_name: name, username: name.toLowerCase(), user_id: '', launcher_token: '', avatar_url: '' };
  }
  function sessionName() {
    const s = state.session;
    if (!s) return 'Invitado';
    return s.display_name || s.username || (s.guest ? 'Invitado' : 'Jugador');
  }

  /* ── Boot / update ──────────────────────────────────────────────────── */
  async function boot() {
    if (state.booting) return;
    state.booting = true;
    loadPrefs();
    setView('boot');
    setProgress(8, 'Iniciando MuzicMania Mobile…', 'Leyendo configuración local.');
    await sleep(120);

    try {
      const bootData = await invoke('mobile_boot');
      if (bootData && typeof bootData === 'object') state.boot = { ...state.boot, ...bootData };
    } catch (error) {
      console.warn('boot fallback', error);
    }
    setText('boot-version', `MOBILE v${state.boot.version || FALLBACK_CONFIG.version}`);
    setText('hub-channel', String(state.boot.channel || 'beta').toUpperCase());
    setProgress(30, 'Cargando dispositivo…', 'Detectando modelo, pantalla y servicios del sistema.');
    await loadDeviceInfo();
    await applySeasonBranding();
    await fetchOAuthProviders();
    setProgress(58, 'Comprobando actualización…', 'Buscando una versión más reciente de la app.');
    const update = await checkUpdate();
    setProgress(84, 'Preparando sesión…', 'Revisando permisos y cuenta.');
    setText('boot-version', `MOBILE v${state.boot.version || FALLBACK_CONFIG.version}`);
    state.session = await loadStoredSession();
    setProgress(100, 'Listo', 'MuzicMania Mobile preparado.');
    await sleep(260);
    setupTelemetry();
    if (update && update.available) {
      renderUpdate(update);
      setView('update');
      return;
    }
    if (!state.prefs.permissionsDone) {
      setView('permissions');
      return;
    }
    if (state.session) {
      setView('hub');
      void checkConnectivity();
    } else {
      setView('login');
      renderLogin();
    }
  }
  function setProgress(pct, status, note) {
    const bar = $('boot-bar');
    if (bar) bar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
    setText('boot-pct', `${pct}%`);
    if (status) setText('boot-status', status.toUpperCase());
    if (note) setText('boot-note', note);
  }

  async function loadDeviceInfo() {
    try {
      const info = await invoke('mobile_device_info');
      state.device = info && typeof info === 'object' ? info : null;
    } catch (_) {
      state.device = null;
    }
    if (state.device) {
      window.__MUZIC_DEVICE__ = state.device;
      window.__MUZIC_MOBILE__ = { ...state.boot, device: state.device };
    }
    renderDeviceInfo();
  }

  async function fetchOAuthProviders() {
    try {
      const response = await apiRequest('GET', '/api/launcher/oauth/providers');
      if (response.ok && response.body && typeof response.body === 'object') {
        const body = response.body;
        state.oauthProviders = {
          google: body.google !== false,
          github: body.github !== false,
          apple: Boolean(body.apple),
        };
      }
    } catch (_) { /* por defecto Google/GitHub visibles */ }
  }

  async function applySeasonBranding() {
    const slug = seasonSlugNow();
    const theme = SEASON_THEMES[slug] || SEASON_THEMES.christmas;
    document.documentElement.style.setProperty('--season-primary', theme[0]);
    document.documentElement.style.setProperty('--season-secondary', theme[1]);
    document.documentElement.dataset.season = slug;
    const isotipo = `assets/season/${slug}/isotipo.svg`;
    const logo = `assets/season/${slug}/logo.svg`;
    document.querySelectorAll('img[src="assets/isotipo.svg"], img[src="assets/logo.svg"], .hero-isotipo, .hero-logotype, .brand-isotipo, .brand-logotype, .hub-isotipo, .hub-logotype, .stage-isotipo, .stage-logotype').forEach((img) => {
      const isLogo = img.classList.contains('hero-logotype') || img.classList.contains('brand-logotype') || img.classList.contains('hub-logotype') || img.classList.contains('stage-logotype') || /logo\.svg/.test(img.getAttribute('src') || '');
      img.src = isLogo ? logo : isotipo;
    });
    try {
      const result = await invoke('mobile_set_season_icon', { slug });
      state.device = state.device || {};
      state.device.seasonIcon = Boolean(result && result.applied);
    } catch (_) { /* icono estático si no está soportado */ }
  }

  async function checkUpdate() {
    try {
      const platform = state.device?.platform || state.boot.platform || detectPlatformFromUa();
      const currentVersion = state.boot.version || FALLBACK_CONFIG.version;
      const currentCode = Number(state.boot.versionCode || state.device?.versionCode || FALLBACK_CONFIG.versionCode || 0);
      const response = await apiRequest('GET', `/api/download/mobile?platform=${encodeURIComponent(platform)}&version=${encodeURIComponent(currentVersion)}&versionCode=${encodeURIComponent(currentCode)}&channel=${encodeURIComponent(state.boot.channel || 'beta')}`);
      const body = response.ok ? response.body : null;
      const latest = body && (body.latest || body.version || body.current) ? (body.latest || body) : null;
      const latestCode = Number(latest?.versionCode || 0);
      const newerVersion = Boolean(latest?.version) && compareVersions(latest.version, currentVersion) > 0;
      const newerCode = currentCode > 0 && latestCode > currentCode;
      if (latest && (newerVersion || newerCode)) {
        const artifact = latest.artifact || latest.download || null;
        const directUrl = (latest.direct && latest.direct.available ? latest.direct.url : '') || (artifact?.type === 'apk' ? artifact?.url : '') || (String(artifact?.url || '').match(/\.apk(?:$|\?)/i) ? artifact.url : '');
        const storeUrl = latest.storeUrl || (latest.play && latest.play.available ? latest.play.url : '') || (latest.appStore && latest.appStore.available ? latest.appStore.url : '') || '';
        const storeAvailable = Boolean(latest.storeAvailable && storeUrl);
        const installer = state.device?.installer || '';
        const fromStore = platform === 'ios'
          ? state.device?.storeInstalled !== false
          : installer === 'com.android.vending';
        const sideloaded = !fromStore;
        const result = {
          available: true,
          version: latest.version,
          current: state.boot.version,
          currentCode,
          latestCode,
          notes: latest.notes || 'Nueva versión de MuzicMania Mobile disponible.',
          url: directUrl || (artifact?.type !== 'appstore' ? artifact?.url || '' : '') || '',
          sha256: String(latest.direct?.sha256 || ''),
          size: Number(latest.direct?.size || 0),
          storeUrl,
          storeAvailable,
          fromStore,
          sideloaded,
          migrateRecommended: storeAvailable && sideloaded,
          mandatory: true,
          platform,
        };
        saveJson(STORAGE.update, result);
        return result;
      }
      saveJson(STORAGE.update, null);
      return { available: false };
    } catch (_) {
      return { available: false };
    }
  }
  function parseVersion(value) {
    const match = String(value || '').match(/(\d+)\.(\d+)\.(\d+)(?:-([a-z0-9.]+))?/i);
    if (!match) return [0, 0, 0, ''];
    return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] || ''];
  }
  function compareVersions(a, b) {
    const pa = parseVersion(a);
    const pb = parseVersion(b);
    for (let i = 0; i < 3; i += 1) {
      if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
    }
    if (pa[3] === pb[3]) return 0;
    if (!pa[3]) return 1;
    if (!pb[3]) return -1;
    return pa[3].localeCompare(pb[3]);
  }

  async function waitForVersionChange(previousVersion, timeoutMs, previousCode) {
    const started = Date.now();
    while (Date.now() - started < (timeoutMs || 90000)) {
      await sleep(1500);
      try {
        const info = await invoke('mobile_device_info');
        const newerVersion = Boolean(info && info.versionName) && compareVersions(info.versionName, previousVersion) > 0;
        const newerCode = Number(previousCode || 0) > 0 && Boolean(info) && Number(info.versionCode || 0) > Number(previousCode || 0);
        if (newerVersion || newerCode) {
          await invoke('mobile_restart_app').catch(() => {});
          return;
        }
      } catch (_) { /* sigue esperando */ }
    }
  }

  function setUpdateButtonLabel(label, disabled) {
    const install = $('update-install');
    if (!install) return;
    install.disabled = Boolean(disabled);
    if (label) install.textContent = label;
  }

  window.__muzicUpdateEvent = function (detail) {
    const event = detail && typeof detail === 'object' ? detail : {};
    const phase = String(event.state || '');
    if (phase === 'permission') {
      setText('update-title', 'Permiso para instalar apps');
      setText('update-desc', 'Activa «Instalar apps desconocidas» para MuzicMania en Ajustes. Al volver, la descarga continuará automáticamente.');
      setUpdateButtonLabel('Permiso pendiente…', true);
      return;
    }
    if (phase === 'downloading') {
      setText('update-title', 'Descargando actualización');
      setText('update-desc', 'La descarga está en curso. El instalador del sistema se abrirá al terminar y el APK anterior se eliminará.');
      setUpdateButtonLabel('Descargando…', true);
      if (state.pendingUpdate) void waitForVersionChange(state.pendingUpdate.current, 180000, state.pendingUpdate.currentCode);
      return;
    }
    if (phase === 'installing') {
      setText('update-title', 'Instalando actualización');
      setText('update-desc', 'Confirma la instalación en el diálogo del sistema. MuzicMania se reiniciará al terminar.');
      setUpdateButtonLabel('Instalando…', true);
      return;
    }
    if (phase === 'error') {
      const message = String(event.message || 'No se pudo descargar o instalar la actualización.');
      showToast(message, 'error');
      setText('update-title', 'Actualización pendiente');
      setText('update-desc', message);
      setUpdateButtonLabel('Reintentar instalación', false);
    }
  };

  async function startDirectUpdate(info) {
    const install = $('update-install');
    if (install) { install.disabled = true; install.textContent = 'Preparando…'; }
    try {
      const directUrl = info.url || info.directUrl || '';
      if (directUrl) {
        const result = await invoke('mobile_install_update', { url: directUrl, sha256: info.sha256 || '' });
        if (result && result.needsPermission) {
          setText('update-title', 'Permiso para instalar apps');
          setText('update-desc', 'Activa «Instalar apps desconocidas» para MuzicMania. Al volver a la app, la descarga continuará automáticamente.');
          if (install) { install.disabled = true; install.textContent = 'Permiso pendiente…'; }
          return;
        }
        if (result && result.started) {
          setText('update-title', result.resumed ? 'Descarga en curso' : 'Descargando actualización');
          setText('update-desc', 'La descarga está en curso. El instalador del sistema se abrirá al terminar. Después de instalar, el APK anterior se eliminará.');
          if (install) { install.disabled = true; install.textContent = 'Descargando…'; }
          void waitForVersionChange(info.current, 180000, info.currentCode);
          return;
        }
        if (result && result.installing) {
          setText('update-title', 'Instalando actualización');
          setText('update-desc', 'Confirma la instalación en el diálogo del sistema. MuzicMania se reiniciará al terminar.');
          if (install) { install.disabled = true; install.textContent = 'Instalando…'; }
          void waitForVersionChange(info.current, 180000, info.currentCode);
          return;
        }
      }
      // Sin APK directo: usar tienda o navegador.
      if (info.storeUrl) await openInAppBrowser(info.storeUrl);
      else showToast('No se pudo iniciar la actualización.', 'error');
    } catch (error) {
      const message = typeof error === 'string' ? error : (error && error.message ? String(error.message) : '');
      showToast(message || 'No se pudo iniciar la actualización.', 'error');
      setText('update-title', 'No se pudo iniciar la actualización');
      setText('update-desc', message || 'Revisa tu conexión e inténtalo de nuevo.');
      if (install) { install.disabled = false; install.textContent = 'Reintentar instalación'; }
    }
  }

  async function startStoreUpdate(info) {
    showToast('Buscando actualización en la tienda…', 'info');
    try {
      const result = await invoke('mobile_store_update');
      if (result && result.started) {
        setText('update-title', 'Actualizando desde la tienda');
        setText('update-desc', 'La tienda está instalando la última versión. La app se reiniciará al finalizar.');
        void waitForVersionChange(info.current, 180000);
      } else {
        setText('update-title', 'Actualiza desde la tienda');
        setText('update-desc', 'Se abrió la ficha de la tienda. Instala la actualización y vuelve a abrir MuzicMania.');
        const store = $('update-store');
        if (store) { store.disabled = false; store.textContent = 'Abrir tienda'; }
      }
    } catch (_) {
      if (info.storeUrl) await openInAppBrowser(info.storeUrl);
    }
  }

  function renderUpdate(info) {
    state.pendingUpdate = info;
    setText('update-title', `Actualización obligatoria v${info.version}`);
    setText('update-desc', `MuzicMania Mobile v${info.version} es la última versión. Instálala para seguir usando la app.`);
    $('update-card')?.classList.remove('hidden');
    $('update-actions')?.classList.add('hidden');
    setText('update-current', `Actual: v${info.current}`);
    setText('update-latest', `Nueva: v${info.version}`);
    setText('update-notes', info.notes || '');
    const bar = $('update-bar');
    if (bar) bar.style.width = '100%';
    const install = $('update-install');
    const store = $('update-store');
    const recommend = $('update-recommend');
    const keep = $('update-keep-apk');
    const migrate = $('update-migrate-store');
    const canDirect = Boolean(info.url);
    const fromStore = Boolean(info.fromStore);
    const showRecommendation = Boolean(info.migrateRecommended && !state.updateRecommendationDismissed);
    if (recommend) recommend.classList.toggle('hidden', !showRecommendation);
    if (migrate) migrate.onclick = async () => { await openStoreListing(); };
    if (keep) keep.onclick = () => {
      state.updateRecommendationDismissed = true;
      if (recommend) recommend.classList.add('hidden');
      if (install && canDirect) install.classList.remove('hidden');
      if (store) store.classList.add('hidden');
    };
    if (install) {
      install.classList.toggle('hidden', fromStore && Boolean(info.storeAvailable) || (showRecommendation && Boolean(info.storeAvailable)));
      install.disabled = false;
      install.textContent = canDirect ? 'Instalar y reiniciar' : 'Abrir tienda';
      install.onclick = () => {
        haptic('medium');
        if (canDirect) void startDirectUpdate(info);
        else if (info.storeUrl) void openInAppBrowser(info.storeUrl);
      };
    }
    if (store) {
      const useStore = Boolean(info.storeAvailable && info.storeUrl) && (fromStore || showRecommendation || !canDirect);
      store.classList.toggle('hidden', !useStore);
      store.disabled = false;
      store.textContent = fromStore ? 'Actualizar desde tienda' : 'Abrir tienda';
      store.onclick = () => { haptic('medium'); if (fromStore) void startStoreUpdate(info); else void openInAppBrowser(info.storeUrl); };
      if (fromStore && useStore) {
        setText('update-desc', 'Estás instalado desde la tienda oficial. La actualización se aplicará automáticamente.');
        setTimeout(() => { void startStoreUpdate(info); }, 700);
      }
    }
    if (!canDirect && !info.storeUrl) {
      setText('update-desc', 'No hay un paquete disponible para tu plataforma. Contacta a soporte.');
    }
  }

  function setupTelemetry() {
    try {
      if (!window.CiszuTelemetry) return;
      window.__MUZIC_API_BASE__ = (state.boot.webBase || FALLBACK_CONFIG.webBase).replace(/\/+$/, '');
      window.__MUZIC_MOBILE_META__ = {
        platform: state.device?.platform || state.boot.platform,
        version: state.boot.version,
        channel: state.boot.channel,
        device: state.device,
      };
      window.CiszuTelemetry.configure({
        app: 'muzicmania',
        source: 'mobile',
        version: state.boot.version || FALLBACK_CONFIG.version,
        channel: state.boot.channel || 'beta',
      });
      window.CiszuTelemetry.start({
        activity: 'booting',
        enabled: () => state.prefs.telemetry !== false,
        userId: () => (state.session && !state.session.guest ? state.session.user_id : null),
      });
      window.CiszuTelemetry.track('app_boot', {
        platform: state.device?.platform || state.boot.platform,
        model: state.device?.model || '',
        os_version: state.device?.osVersion || '',
        app_version: state.boot.version,
        installer: state.device?.installer || '',
      });
    } catch (_) { /* telemetry opcional */ }
  }

  /* ── Device info UI ─────────────────────────────────────────────────── */
  function renderDeviceInfo() {
    const info = state.device || {};
    const platform = String(info.platform || state.boot.platform || 'android');
    const osName = platform === 'ios' ? 'iOS' : platform === 'android' ? 'Android' : 'Escritorio';
    const os = `${osName}${info.osVersion ? ` ${info.osVersion}` : ''}`;
    const model = info.model || (platform === 'ios' ? 'iPhone' : 'Android');
    const screenLabel = info.screenWidthDp && info.screenHeightDp ? `${Math.max(info.screenWidthDp, info.screenHeightDp)}×${Math.min(info.screenWidthDp, info.screenHeightDp)} dp` : '—';
    const services = platform === 'ios'
      ? `Game Center: ${info.gameCenterAvailable ? 'activo' : 'pendiente'} · Review App Store`
      : `Play Games: ${info.playGamesConfigured ? 'listo' : 'pendiente'} · Review Play`;
    setText('device-model', model);
    setText('device-os', os);
    setText('device-version', `v${state.boot.version || FALLBACK_CONFIG.version}`);
    setText('device-screen', `${info.isTablet ? 'Tablet · ' : ''}${screenLabel}`);
    setText('device-services', services);
    setText('hub-version', state.boot.version || FALLBACK_CONFIG.version);
    setText('hub-device-footer', `${model} · ${os}`);
    setText('settings-device-info', `${model} · ${os} · ${info.manufacturer || platform}`);
    setText('settings-version-info', `v${state.boot.version || FALLBACK_CONFIG.version} · build ${state.boot.buildDate || ''}`);
    renderSettingsPermissions();
  }
  function renderSettingsPermissions() {
    const info = state.device || {};
    const notif = info.notificationPermissionGranted !== false ? 'Notificaciones activas' : 'Notificaciones desactivadas';
    setText('settings-permissions-info', `${notif} · ${info.playGamesConfigured ? 'Play Games listo' : (info.platform === 'ios' ? 'Game Center listo' : 'Google Play Games pendiente')}`);
  }

  /* ── Login ──────────────────────────────────────────────────────────── */
  function renderLogin() {
    const hint = $('google-hint');
    const platform = state.device?.platform || state.boot.platform || detectPlatformFromUa();
    const googleNative = Boolean(state.device?.googleSignInConfigured);
    const providers = state.oauthProviders || { google: true, github: true, apple: false };
    const googleBtn = $('login-google');
    const githubBtn = $('login-github');
    const appleBtn = $('login-apple');
    if (googleBtn) googleBtn.classList.toggle('hidden', !providers.google && !googleNative);
    if (githubBtn) githubBtn.classList.toggle('hidden', !providers.github);
    if (appleBtn) appleBtn.classList.toggle('hidden', !(providers.apple || platform === 'ios'));
    setText('login-google-label', googleNative ? 'Continuar con Google (cuenta del teléfono)' : 'Continuar con Google');
    if (hint) {
      hint.textContent = googleNative
        ? 'Se abrirá el selector de cuentas de Google del teléfono.'
        : 'Google y GitHub se abren en el navegador y vuelven automáticamente a la app. También puedes usar tu CISZU ID.';
    }
    setText('boot-version', `MOBILE v${state.boot.version || FALLBACK_CONFIG.version}`);
    if (!state.autoOAuthTried && state.currentView === 'login') {
      if (googleNative) {
        state.autoOAuthTried = true;
        setTimeout(() => { void handleGoogleLogin(); }, 450);
      } else if (providers.apple && platform === 'ios') {
        state.autoOAuthTried = true;
        setTimeout(() => { void handleBrowserOAuth('apple'); }, 450);
      }
    }
  }

  function mobileCallbackUrl() {
    return 'muzicmania://oauth/callback';
  }

  async function handleBrowserOAuth(provider) {
    haptic('medium');
    const hint = $('google-hint');
    const base = (state.boot.webBase || FALLBACK_CONFIG.webBase).replace(/\/+$/, '');
    const platform = state.device?.platform || state.boot.platform || detectPlatformFromUa();
    const stateToken = `${provider}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    state.oauthPending = { state: stateToken };
    state.oauthProvider = provider;
    const params = new URLSearchParams({
      launcher: '1',
      mobile: '1',
      provider,
      mobile_callback: mobileCallbackUrl(),
      mobile_state: stateToken,
      launcher_remember: '1',
    });
    if (platform === 'ios') params.set('platform', 'ios');
    const target = `${base}/login?${params.toString()}`;
    if (hint) hint.textContent = `Abriendo ${provider === 'github' ? 'GitHub' : provider === 'apple' ? 'Apple' : 'Google'} en el navegador…`;
    try {
      const result = await invoke('mobile_open_auth_browser', { url: target });
      if (!result || result.opened === false) window.location.href = target;
    } catch (_) {
      window.location.href = target;
    }
  }

  async function handleGoogleLogin() {
    haptic('medium');
    const hint = $('google-hint');
    const nativeAvailable = Boolean(state.device?.googleSignInConfigured);
    if (!nativeAvailable) {
      await handleBrowserOAuth('google');
      return;
    }
    if (hint) hint.textContent = 'Abriendo selector de cuentas de Google…';
    try {
      const result = await invoke('mobile_google_sign_in');
      if (!result || result.configured === false) {
        await handleBrowserOAuth('google');
        return;
      }
      if (result.cancelled) {
        if (hint) hint.textContent = '';
        return;
      }
      if (!result.idToken) {
        if (hint) hint.textContent = result.error || 'No se recibió el token de Google.';
        return;
      }
      if (hint) hint.textContent = 'Verificando cuenta con CISZU ID…';
      const response = await apiRequest('POST', '/api/launcher/oauth/google', {
        body: {
          id_token: result.idToken,
          platform: state.device?.platform || state.boot.platform,
          device_model: state.device?.model || '',
          app_version: state.boot.version,
        },
      });
      if (!response.ok || !response.body?.session) {
        const error = response.body?.error || 'google_login_failed';
        if (error === 'oauth_not_configured') {
          await handleBrowserOAuth('google');
          return;
        }
        if (hint) hint.textContent = mapLoginError(error);
        return;
      }
      completeLogin(response.body.session, 'google');
    } catch (error) {
      if (hint) hint.textContent = 'No se pudo completar el inicio de sesión con Google.';
    }
  }

  function handleOAuthCallback(rawUrl) {
    try {
      const parsed = new URL(String(rawUrl || ''));
      if (parsed.protocol !== 'muzicmania:' || parsed.hostname !== 'oauth') return false;
      const rawSession = parsed.searchParams.get('session') || '';
      const receivedState = parsed.searchParams.get('state') || '';
      const pending = state.oauthPending;
      if (!rawSession) {
        const hint = $('google-hint');
        if (hint) hint.textContent = 'El navegador no devolvió una sesión válida.';
        return false;
      }
      if (pending && receivedState && receivedState !== pending.state) {
        const hint = $('google-hint');
        if (hint) hint.textContent = 'La verificación de seguridad no coincide. Inténtalo de nuevo.';
        return false;
      }
      const session = JSON.parse(rawSession);
      const provider = state.oauthProvider || 'oauth';
      state.oauthPending = null;
      state.oauthProvider = '';
      completeLogin(session, provider);
      return true;
    } catch (_) {
      const hint = $('google-hint');
      if (hint) hint.textContent = 'No se pudo leer la sesión devuelta por el navegador.';
      return false;
    }
  }

  function handleOAuthError(message) {
    const hint = $('google-hint');
    if (hint) hint.textContent = String(message || 'No se pudo iniciar sesión en el navegador.');
    state.oauthPending = null;
    state.oauthProvider = '';
  }

  async function handleEmailLogin(event) {
    event.preventDefault();
    const email = $('login-email')?.value.trim();
    const password = $('login-password')?.value;
    const staffCode = $('login-staff-code')?.value.trim() || undefined;
    if (!email || !password) return;
    const submit = $('login-submit');
    if (submit) { submit.disabled = true; submit.textContent = 'Iniciando…'; }
    try {
      const response = await apiRequest('POST', '/api/launcher/login', {
        body: { email, password, ...(staffCode ? { staffCode } : {}) },
      });
      if (response.ok && response.body?.session) {
        completeLogin(response.body.session, 'password');
        return;
      }
      const error = response.body?.error || 'login_failed';
      if (error === 'mfa_required') {
        renderMfa(response.body);
      } else if (error === 'staff_guard_required') {
        $('login-staff-code')?.classList.remove('hidden');
        showToast('Cuenta staff: escribe tu código ELEV- e inténtalo de nuevo.', 'error');
      } else {
        showToast(mapLoginError(error), 'error');
      }
    } catch (_) {
      showToast('Sin conexión con el servidor. Puedes entrar como invitado.', 'error');
    } finally {
      if (submit) { submit.disabled = false; submit.textContent = 'Iniciar sesión'; }
    }
  }

  function renderMfa(payload) {
    state.mfa = payload || null;
    state.mfaMethod = null;
    state.mfaChallenge = '';
    const box = $('login-mfa');
    const methods = $('mfa-methods');
    if (!box || !methods || !state.mfa) return;
    box.classList.remove('hidden');
    methods.innerHTML = '';
    setText('mfa-hint', state.mfa.email_hint ? `Cuenta ${state.mfa.email_hint}. Elige cómo confirmar que eres tú.` : 'Elige cómo confirmar que eres tú.');
    setText('mfa-status', '');
    const labels = { totp: 'App autenticadora', email: 'Código por email', sms: 'Código por SMS', recovery: 'Código de recuperación' };
    const factors = Array.isArray(state.mfa.factors) ? state.mfa.factors.filter((f) => f.type !== 'webauthn') : [];
    factors.push({ type: 'recovery', label: labels.recovery });
    factors.forEach((factor) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn ghost small';
      button.dataset.mfaMethod = factor.type;
      button.textContent = labels[factor.type] || factor.type;
      button.addEventListener('click', () => void selectMfa(factor.type));
      methods.appendChild(button);
    });
    void selectMfa(factors[0]?.type || 'recovery');
  }
  async function selectMfa(method) {
    state.mfaMethod = method;
    state.mfaChallenge = '';
    document.querySelectorAll('[data-mfa-method]').forEach((button) => button.classList.toggle('active', button.dataset.mfaMethod === method));
    const send = $('mfa-send');
    const needsSend = method === 'email' || method === 'sms';
    if (send) send.classList.toggle('hidden', !needsSend);
    if (!needsSend) return;
    if (send) send.disabled = true;
    setText('mfa-status', 'Enviando el código…');
    const endpoint = method === 'email' ? '/api/launcher/mfa/email/start' : '/api/launcher/mfa/sms/login/start';
    const response = await apiRequest('POST', endpoint, { body: { ticket: state.mfa.ticket } });
    if (!response.ok || !response.body || response.body.error) {
      setText('mfa-status', String(response.body?.error || 'No se pudo enviar el código.'));
    } else {
      state.mfaChallenge = response.body.challengeId || '';
      const hint = response.body.emailHint || response.body.phoneHint || '';
      setText('mfa-status', hint ? `Código enviado a ${hint}.` : 'Código enviado.');
    }
    if (send) send.disabled = false;
  }
  async function verifyMfa() {
    const code = $('mfa-code')?.value.trim() || '';
    if (!state.mfa || !state.mfaMethod) return;
    if (code.length < 6) { setText('mfa-status', 'Escribe el código completo.'); return; }
    const verify = $('mfa-verify');
    if (verify) verify.disabled = true;
    setText('mfa-status', 'Verificando…');
    try {
      const payload = { ticket: state.mfa.ticket, type: state.mfaMethod, code };
      if (state.mfaChallenge) payload.challengeId = state.mfaChallenge;
      const response = await apiRequest('POST', '/api/launcher/mfa', { body: payload });
      if (!response.ok || !response.body?.success || !response.body?.session?.access_token) {
        setText('mfa-status', String(response.body?.error || 'Código incorrecto.'));
        return;
      }
      const accessToken = response.body.session.access_token;
      const staffCode = $('login-staff-code')?.value.trim() || undefined;
      const complete = await apiRequest('POST', '/api/launcher/complete', { body: { accessToken, ...(staffCode ? { staffCode } : {}) } });
      if (complete.ok && complete.body?.session) {
        state.mfa = null;
        $('login-mfa')?.classList.add('hidden');
        completeLogin(complete.body.session, 'password');
        return;
      }
      const error = complete.body?.error || 'mfa_failed';
      if (error === 'staff_guard_required' || error === 'invalid_staff_code') {
        state.pendingStaffAccessToken = accessToken;
        $('login-staff-code')?.classList.remove('hidden');
        setText('mfa-status', error === 'invalid_staff_code' ? 'Código staff inválido.' : 'Cuenta staff: escribe tu código ELEV- y vuelve a verificar.');
      } else {
        setText('mfa-status', mapLoginError(error));
      }
    } catch (_) {
      setText('mfa-status', 'No se pudo completar la verificación.');
    } finally {
      if (verify) verify.disabled = false;
    }
  }

  function mapLoginError(code) {
    const map = {
      invalid_credentials: 'Correo o contraseña incorrectos.',
      rate_limited: 'Demasiados intentos. Espera un momento.',
      invalid_staff_code: 'Código staff inválido.',
      staff_guard_required: 'Se requiere código staff ELEV-.',
      oauth_not_configured: 'El acceso con ese proveedor aún no está configurado en el servidor.',
      google_account_unavailable: 'Google rechazó la creación de la cuenta. Intenta con otro método.',
      google_token_invalid: 'Google rechazó el token. Inténtalo de nuevo.',
      account_disabled: 'Esta cuenta está desactivada.',
    };
    return map[code] || `No se pudo iniciar sesión (${code}).`;
  }

  function completeLogin(session, provider) {
    const normalized = {
      guest: false,
      user_id: session.user_id || session.userId || '',
      username: session.username || '',
      display_name: session.display_name || session.displayName || session.username || 'Jugador',
      avatar_url: session.avatar_url || '',
      role: session.role || 'user',
      vip: Boolean(session.vip),
      launcher_token: session.launcher_token || session.launcherToken || '',
      label_skin: session.label_skin || '',
      label_skin_animated: Boolean(session.label_skin_animated),
      profile_frame: session.profile_frame || 'muzicmania',
      provider: provider || 'ciszu',
      logged_in_at: new Date().toISOString(),
    };
    setSession(normalized);
    try { window.CiszuTelemetry?.track('login_success', { provider: normalized.provider }); } catch (_) { /* noop */ }
    haptic('heavy');
    setView('hub');
    void checkConnectivity();
  }

  function handleGuestLogin() {
    setSession(guestSession());
    haptic('light');
    setView('hub');
    void checkConnectivity();
  }

  /* ── Hub ────────────────────────────────────────────────────────────── */
  function updatePlayButtons() {
    const onlineBtn = $('hub-play-online');
    const offlineBtn = $('hub-play-offline');
    const registered = Boolean(state.session && !state.session.guest);
    if (onlineBtn) {
      const canOnline = state.online && registered;
      onlineBtn.disabled = !canOnline;
      onlineBtn.classList.toggle('is-off', !state.online);
      const label = onlineBtn.querySelector('span');
      if (label) label.textContent = !state.online ? 'SIN INTERNET · SOLO OFFLINE' : registered ? 'JUGAR ONLINE' : 'INICIAR SESIÓN PARA JUGAR ONLINE';
    }
    if (offlineBtn) offlineBtn.classList.remove('hidden');
  }

  function renderHub() {
    const s = state.session;
    const name = sessionName();
    setText('hub-account-name', name);
    setText('hub-welcome', s && !s.guest ? `Hola, ${name}. Tu sesión móvil está activa.` : 'Tu launcher móvil está listo.');
    setText('hub-kicker', s && !s.guest ? 'SESIÓN CISZU ID · MÓVIL' : 'MODO INVITADO · MÓVIL');
    setText('hub-note', s && !s.guest
      ? 'Al jugar se abrirá el juego directo en pantalla completa. Vuelve al launcher con el botón Atrás del teléfono.'
      : 'Estás como invitado local. Al jugar se abrirá el juego táctil directo, sin barra de ventana ni modo web.');
    const avatar = $('hub-avatar');
    if (avatar) {
      if (s?.avatar_url) {
        avatar.innerHTML = '';
        const img = document.createElement('img');
        img.src = s.avatar_url;
        img.alt = '';
        avatar.appendChild(img);
      } else {
        avatar.textContent = (name || '?').charAt(0).toUpperCase();
      }
    }
    const summary = $('hub-achievements-summary');
    if (summary) {
      const configured = state.device?.playGamesConfigured || state.device?.platform === 'ios';
      summary.textContent = state.device?.platform === 'ios'
        ? 'Game Center está listo: tus logros de MuzicMania se sincronizan y se muestran en tu perfil.'
        : configured
          ? 'Google Play Games listo: tus logros se desbloquean y se muestran en tu perfil público.'
          : 'Google Play Games está preparado en el código; cuando configures el App ID en Play Console se activarán los logros.';
    }
    setText('hub-achievements-cta', s && !s.guest ? 'Ver logros' : 'Inicia sesión para logros');
    renderDeviceInfo();
    renderNotificationBadge();
    updatePlayButtons();
    if (s && !s.guest) {
      void syncPlatformAchievements();
    }
  }

  async function checkConnectivity() {
    const pill = $('hub-connectivity');
    if (pill) { pill.className = 'status-pill checking'; pill.textContent = 'Comprobando'; }
    setText('boot-status', 'Comprobando conexión…');
    try {
      if (navigator.onLine === false) {
        state.online = false;
      } else {
        const response = await apiRequest('GET', '/api/site-routing?site=muzicmania');
        state.online = Boolean(response.status >= 200 && response.status < 500);
      }
    } catch (_) {
      state.online = Boolean(navigator.onLine);
    }
    if (pill) {
      pill.className = `status-pill ${state.online ? 'online' : 'offline'}`;
      pill.textContent = state.online ? 'Online' : 'Offline';
    }
    updatePlayButtons();
  }

  function safeHttpUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (!/^https?:\/\//i.test(raw)) return '';
    try {
      const parsed = new URL(raw);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : '';
    } catch (_) {
      return '';
    }
  }

  function resolveInAppUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw)) return safeHttpUrl(raw);
    if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
    return '';
  }

  async function openInAppBrowser(url) {
    const safe = resolveInAppUrl(url);
    if (!safe) {
      showToast('Enlace no válido.', 'error');
      return;
    }
    const target = /^https?:\/\//i.test(safe)
      ? safe
      : `${(state.boot.webBase || FALLBACK_CONFIG.webBase).replace(/\/+$/, '')}${safe}`;
    haptic('light');
    try {
      const result = await invoke('mobile_open_in_app_browser', { url: target });
      if (result && result.opened === false) window.open(target, '_blank', 'noopener,noreferrer');
    } catch (_) {
      window.open(target, '_blank', 'noopener,noreferrer');
    }
  }

  async function enterGame(options) {
    const opts = options || {};
    haptic('medium');
    const s = state.session;
    if (!opts.offline && (!s || s.guest)) {
      showToast('Inicia sesión para jugar online. Puedes jugar offline como invitado.', 'info');
      setView('login');
      renderLogin();
      return;
    }
    if (!opts.offline && !state.online) {
      showToast('Sin conexión: solo está disponible el modo offline.', 'error');
      updatePlayButtons();
      return;
    }
    const webBase = (state.boot.webBase || FALLBACK_CONFIG.webBase).replace(/\/+$/, '');
    const platform = state.device?.platform || state.boot.platform || 'android';
    const device = encodeURIComponent(state.device?.model || '');
    const version = encodeURIComponent(state.boot.version || '');
    const params = new URLSearchParams();
    params.set('platform', platform);
    params.set('app_version', state.boot.version || '');
    params.set('mobile', '1');
    if (opts.controls) params.set('controls', '1');
    if (opts.offline) {
      params.set('offline', '1');
      if (!s?.guest) params.set('guest', guestSession().display_name);
    }
    let hash = '';
    if (!opts.offline && s && !s.guest && s.launcher_token) {
      hash = `#token=${encodeURIComponent(s.launcher_token)}&platform=${encodeURIComponent(platform)}&app_version=${version}&device=${device}`;
      if (opts.controls) hash += '&controls=1';
    } else if (!opts.offline) {
      params.set('guest', s?.display_name || guestSession().display_name);
      hash = `#platform=${encodeURIComponent(platform)}&app_version=${version}&device=${device}${opts.controls ? '&controls=1' : ''}`;
    } else {
      hash = `#platform=${encodeURIComponent(platform)}&app_version=${version}&device=${device}&controls=1`;
    }
    try { window.CiszuTelemetry?.track('game_launch', { platform, controls: Boolean(opts.controls), mobile_app: true }); } catch (_) { /* noop */ }
    window.location.href = `${webBase}/mobile-bootstrap?${params.toString()}${hash}`;
  }

  /* ── Achievements ───────────────────────────────────────────────────── */
  async function loadAchievements() {
    const list = $('achievements-list');
    const notice = $('achievements-notice');
    const s = state.session;
    if (!s || s.guest || !s.user_id) {
      if (notice) {
        notice.classList.remove('hidden');
        notice.textContent = 'Inicia sesión con CISZU ID para ver y sincronizar tus logros de MuzicMania y del dispositivo.';
      }
      if (list) list.innerHTML = '<p class="loading-line">Modo invitado: sin logros vinculados.</p>';
      return;
    }
    if (notice) notice.classList.add('hidden');
    if (list) list.innerHTML = '<p class="loading-line">Cargando logros…</p>';
    try {
      const response = await apiRequest('GET', `/api/mobile/achievements?userId=${encodeURIComponent(s.user_id)}&platform=${encodeURIComponent(state.device?.platform || state.boot.platform || 'android')}`);
      if (!response.ok || !response.body) throw new Error('achievements_load_failed');
      state.achievements = Array.isArray(response.body.achievements) ? response.body.achievements : [];
      state.achievementsMeta = response.body;
      if (state.achievements.length === 0) {
        if (list) list.innerHTML = '<p class="loading-line">Aún no hay logros definidos para mostrar.</p>';
        return;
      }
      const platform = state.device?.platform || state.boot.platform;
      const platformLabel = platform === 'ios' ? 'Game Center' : 'Google Play Games';
      if (list) {
        list.innerHTML = state.achievements.map((item) => {
          const unlocked = Boolean(item.unlocked);
          return `<article class="achievement-card ${unlocked ? 'unlocked' : 'locked'}">
            <span class="achievement-icon"><svg class="icon"><use href="#i-trophy"></use></svg></span>
            <div>
              <strong>${escapeHtml(item.name || 'Logro')}</strong>
              <small>${escapeHtml(item.description || '')}</small>
              <span class="achievement-meta">${unlocked ? 'Desbloqueado' : 'Bloqueado'} · ${escapeHtml(platformLabel)}${item.platformId ? ` · ${escapeHtml(item.platformId)}` : ''}</span>
            </div>
          </article>`;
        }).join('');
      }
      const platformButton = $('achievements-platform');
      if (platformButton) platformButton.textContent = `Abrir ${platformLabel}`;
    } catch (_) {
      if (list) list.innerHTML = '<p class="loading-line">No se pudieron cargar los logros. Revisa tu conexión.</p>';
    }
  }
  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }

  async function syncPlatformAchievements() {
    if (!state.session || state.session.guest) return;
    try {
      const platform = state.device?.platform || state.boot.platform;
      if (platform === 'android' && !state.device?.playGamesConfigured) return;
      const signIn = await invoke('mobile_play_games_sign_in');
      if (!signIn || signIn.authenticated !== true) return;
      const response = await apiRequest('GET', `/api/mobile/achievements?userId=${encodeURIComponent(state.session.user_id)}&platform=${encodeURIComponent(platform)}`);
      if (!response.ok || !response.body) return;
      const list = Array.isArray(response.body.achievements) ? response.body.achievements : [];
      state.achievements = list;
      const reportedKey = `muzic_mobile_reported_${state.session.user_id}_${platform}`;
      const reported = new Set(loadJson(reportedKey, []));
      let changed = false;
      for (const item of list) {
        if (!item.unlocked || !item.platformId || reported.has(item.id)) continue;
        try {
          const result = await invoke('mobile_unlock_achievement', { achievementId: item.platformId });
          if (result && result.ok) {
            reported.add(item.id);
            changed = true;
          }
        } catch (_) { /* follows */ }
      }
      if (changed) saveJson(reportedKey, Array.from(reported));
    } catch (_) { /* silencioso */ }
  }

  async function openPlatformAchievements() {
    haptic('light');
    try {
      const result = await invoke('mobile_show_achievements');
      if (!result || !result.shown) {
        const platform = state.device?.platform || state.boot.platform;
        const label = platform === 'ios' ? 'Game Center' : 'Google Play Games';
        const notice = $('achievements-notice');
        if (notice) {
          notice.classList.remove('hidden');
          notice.textContent = platform === 'android' && !state.device?.playGamesConfigured
            ? 'Google Play Games aún no tiene App ID configurado (Play Console). Los logros se guardan en MuzicMania y se sincronizarán cuando se configure.'
            : `Abre ${label} en tu dispositivo o inicia sesión en el servicio para ver esta pantalla.`;
        }
      }
    } catch (_) {
      showToast('No se pudo abrir el panel de logros del dispositivo.', 'error');
    }
  }

  /* ── Notifications ──────────────────────────────────────────────────── */
  function renderNotificationBadge() {
    const badge = $('notif-badge');
    const unread = state.notifications.filter((item) => !item.read).length;
    if (!badge) return;
    if (unread > 0) { badge.classList.remove('hidden'); badge.textContent = unread > 99 ? '99+' : String(unread); }
    else badge.classList.add('hidden');
  }
  async function syncPushToken(register) {
    const s = state.session;
    if (!s || s.guest || !s.launcher_token) return;
    try {
      const result = await invoke('mobile_fcm_token');
      const token = String(result?.token || '').trim();
      if (!token) return;
      if (register === false || state.prefs.notifications === false) {
        await apiRequest('DELETE', '/api/launcher/push-token', { token: s.launcher_token, body: { token } });
        return;
      }
      await apiRequest('POST', '/api/launcher/push-token', {
        token: s.launcher_token,
        body: {
          token,
          platform: state.device?.platform || state.boot.platform || 'android',
          app_version: state.boot.version || '',
        },
      });
    } catch (_) { /* FCM opcional */ }
  }
  function startNotifications() {
    if (state.notificationsTimer) clearInterval(state.notificationsTimer);
    state.notificationsTimer = null;
    if (!state.session || state.session.guest || !state.session.launcher_token) return;
    void syncPushToken(true);
    void pollNotifications();
    state.notificationsTimer = setInterval(() => {
      if (document.visibilityState === 'visible') void pollNotifications();
    }, 60000);
  }
  async function pollNotifications() {
    const s = state.session;
    if (!s || s.guest || !s.launcher_token || state.prefs.notifications === false) return;
    try {
      const response = await apiRequest('GET', '/api/launcher/notifications?limit=20', { token: s.launcher_token });
      if (!response.ok || !response.body) return;
      const items = Array.isArray(response.body.notifications) ? response.body.notifications : [];
      const seen = new Set(loadJson(STORAGE.seenNotifications, []));
      const local = state.notifications || [];
      const byId = new Map(local.map((item) => [String(item.id), item]));
      const fresh = [];
      for (const item of items) {
        const id = String(item.id || item.created_at || crypto.randomUUID());
        const existing = byId.get(id) || { ...item, id, read: seen.has(id) };
        byId.set(id, existing);
        if (!seen.has(id)) fresh.push(existing);
      }
      state.notifications = Array.from(byId.values()).slice(0, 30);
      renderNotificationBadge();
      renderNotificationList();
      if (fresh.length > 0 && state.prefs.notifications !== false) {
        try {
          await invoke('mobile_sync_notifications', {
            items: fresh.slice(0, 8).map((item) => ({
              id: String(item.id),
              title: item.title || 'MuzicMania',
              body: item.body || '',
              kind: item.kind || 'system',
              href: item.href || '',
            })),
          });
        } catch (_) { /* notificaciones locales opcionales */ }
      }
      try { window.CiszuTelemetry?.track('notifications_polled', { count: items.length, fresh: fresh.length }); } catch (_) { /* noop */ }
    } catch (_) { /* sin red */ }
  }
  function renderNotificationList() {
    const list = $('notif-list');
    if (!list) return;
    list.textContent = '';
    if (!state.notifications.length) {
      const empty = document.createElement('p');
      empty.className = 'loading-line';
      empty.textContent = 'Sin notificaciones por ahora.';
      list.appendChild(empty);
      return;
    }
    state.notifications.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `notif-item ${item.read ? '' : 'unread'}`;
      const title = document.createElement('strong');
      title.textContent = String(item.title || 'MuzicMania');
      const body = document.createElement('p');
      body.textContent = String(item.body || '');
      const time = document.createElement('time');
      time.textContent = String(item.created_at || '').slice(0, 16).replace('T', ' ');
      button.append(title, body, time);
      const id = String(item.id || '');
      const href = String(item.href || '');
      button.addEventListener('click', () => {
        markNotificationRead(id);
        $('notifications-panel')?.classList.add('hidden');
        if (href) void openInAppBrowser(href);
      });
      list.appendChild(button);
    });
  }
  function markNotificationRead(id) {
    if (!id) return;
    const seen = new Set(loadJson(STORAGE.seenNotifications, []));
    seen.add(String(id));
    saveJson(STORAGE.seenNotifications, Array.from(seen).slice(-200));
    state.notifications = state.notifications.map((item) => (String(item.id) === String(id) ? { ...item, read: true } : item));
    renderNotificationBadge();
  }
  function openNotificationsPanel() {
    $('notifications-panel')?.classList.remove('hidden');
    renderNotificationList();
    void pollNotifications();
    haptic('light');
  }

  /* ── Settings ───────────────────────────────────────────────────────── */
  function renderSettings() {
    const s = state.session;
    setText('settings-account-name', sessionName());
    setText('settings-account-type', s && !s.guest ? `CISZU ID · @${s.username || 'usuario'}` : 'Invitado local · sin cuenta online');
    const lang = $('set-language');
    if (lang) lang.value = state.prefs.lang || 'es';
    ['notifications', 'telemetry', 'haptics'].forEach((key) => {
      const el = $(`set-${key}`);
      if (el) el.setAttribute('aria-pressed', state.prefs[key] !== false ? 'true' : 'false');
    });
    renderDeviceInfo();
    renderSettingsPermissions();
  }
  async function logout() {
    await syncPushToken(false);
    setSession(null);
    state.notifications = [];
    if (state.notificationsTimer) clearInterval(state.notificationsTimer);
    state.notificationsTimer = null;
    renderNotificationBadge();
    setView('login');
    renderLogin();
    showToast('Sesión cerrada.', 'success');
  }
  async function openStoreListing() {
    const platform = state.device?.platform || state.boot.platform;
    const fallback = platform === 'ios'
      ? 'https://apps.apple.com/'
      : `https://play.google.com/store/apps/details?id=${encodeURIComponent(state.boot.appId || FALLBACK_CONFIG.appId)}`;
    try {
      const result = await invoke('mobile_open_store', { target: platform });
      if (result && result.opened) return;
    } catch (_) { /* fallback */ }
    await openInAppBrowser(fallback);
  }
  async function requestReview() {
    haptic('medium');
    try {
      const result = await invoke('mobile_request_review');
      if (result && result.requested) {
        showToast('Gracias por valorar MuzicMania.', 'success');
        try { window.CiszuTelemetry?.track('review_requested', {}); } catch (_) { /* noop */ }
        return;
      }
    } catch (_) { /* fallback */ }
    await openStoreListing();
  }
  async function shareApp() {
    const text = 'MuzicMania Mobile — el juego de ritmo de Ciszu Network.';
    const url = state.boot.webBase || FALLBACK_CONFIG.webBase;
    try {
      const result = await invoke('mobile_share', { title: 'MuzicMania', text, url });
      if (result && result.shared) return;
    } catch (_) { /* fallback */ }
    if (navigator.share) {
      try { await navigator.share({ title: 'MuzicMania', text, url }); return; } catch (_) { /* noop */ }
    }
    try { await navigator.clipboard.writeText(url); showToast('Enlace copiado.', 'success'); } catch (_) { showToast('No se pudo compartir.', 'error'); }
  }
  async function toggleNotificationPreference() {
    const next = state.prefs.notifications === false;
    state.prefs.notifications = next;
    savePrefs();
    if (next) {
      try {
        await invoke('mobile_request_permissions', { notifications: true });
        await sleep(500);
        const status = await invoke('mobile_permission_status');
        if (state.device && status) state.device.notificationPermissionGranted = Boolean(status.notifications);
      } catch (_) { /* noop */ }
    }
    renderSettings();
    void syncPushToken(next);
    if (next) void pollNotifications();
  }

  /* ── Event listeners ───────────────────────────────────────────────── */
  function bindEvents() {
    $('perm-allow')?.addEventListener('click', async () => {
      haptic('medium');
      try { await invoke('mobile_request_permissions', { notifications: true }); await sleep(450); } catch (_) { /* noop */ }
      try {
        const status = await invoke('mobile_permission_status');
        if (state.device && status) state.device.notificationPermissionGranted = Boolean(status.notifications);
      } catch (_) { /* noop */ }
      state.prefs.permissionsDone = true;
      savePrefs();
      if (state.session) { setView('hub'); void checkConnectivity(); } else { setView('login'); renderLogin(); }
    });
    $('perm-skip')?.addEventListener('click', () => {
      state.prefs.permissionsDone = true;
      savePrefs();
      if (state.session) { setView('hub'); void checkConnectivity(); } else { setView('login'); renderLogin(); }
    });
    $('update-continue')?.addEventListener('click', () => {
      if (!state.prefs.permissionsDone) setView('permissions');
      else if (state.session) { setView('hub'); void checkConnectivity(); }
      else { setView('login'); renderLogin(); }
    });
    $('update-retry')?.addEventListener('click', () => { state.booting = false; void boot(); });
    $('update-skip')?.addEventListener('click', () => {
      if (!state.prefs.permissionsDone) setView('permissions');
      else if (state.session) { setView('hub'); void checkConnectivity(); }
      else { setView('login'); renderLogin(); }
    });

    $('login-google')?.addEventListener('click', () => void handleGoogleLogin());
    $('login-github')?.addEventListener('click', () => void handleBrowserOAuth('github'));
    $('login-apple')?.addEventListener('click', () => void handleBrowserOAuth('apple'));
    $('mfa-verify')?.addEventListener('click', () => void verifyMfa());
    $('mfa-send')?.addEventListener('click', () => void selectMfa(state.mfaMethod || 'email'));
    $('mfa-back')?.addEventListener('click', () => {
      state.mfa = null;
      $('login-mfa')?.classList.add('hidden');
      $('login-staff-code')?.classList.add('hidden');
    });
    $('mfa-code')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); void verifyMfa(); } });
    $('ciszu-form')?.addEventListener('submit', (event) => void handleEmailLogin(event));
    $('login-guest')?.addEventListener('click', handleGuestLogin);
    $('login-open-web')?.addEventListener('click', () => void openInAppBrowser('/login'));
    $('login-in-app')?.addEventListener('click', () => void openInAppBrowser('/support'));

    $('hub-play-online')?.addEventListener('click', () => void enterGame());
    $('hub-play-offline')?.addEventListener('click', () => void enterGame({ offline: true }));
    $('hub-achievements')?.addEventListener('click', () => setView('achievements'));
    $('hub-achievements-cta')?.addEventListener('click', () => setView('achievements'));
    $('hub-profile')?.addEventListener('click', () => {
      const s = state.session;
      if (s && !s.guest && s.username) void openInAppBrowser(`/profile/@${encodeURIComponent(s.username)}`);
      else showToast('Inicia sesión para abrir tu perfil.', 'error');
    });
    $('hub-controls')?.addEventListener('click', () => void enterGame({ controls: true }));
    $('hub-controls-cta')?.addEventListener('click', () => void enterGame({ controls: true }));
    $('hub-review')?.addEventListener('click', () => void requestReview());
    $('hub-settings')?.addEventListener('click', () => setView('settings'));
    $('hub-account')?.addEventListener('click', () => setView('settings'));
    $('hub-notifications')?.addEventListener('click', openNotificationsPanel);
    $('hub-shop')?.addEventListener('click', () => void openInAppBrowser('/shop'));
    $('hub-support')?.addEventListener('click', () => void openInAppBrowser('/support'));
    document.querySelectorAll('[data-back]').forEach((button) => {
      button.addEventListener('click', () => setView(button.getAttribute('data-back') || 'hub'));
    });
    $('achievements-platform')?.addEventListener('click', () => void openPlatformAchievements());
    $('notif-close')?.addEventListener('click', () => $('notifications-panel')?.classList.add('hidden'));

    $('set-language')?.addEventListener('change', (event) => {
      state.prefs.lang = event.target.value === 'en' ? 'en' : 'es';
      savePrefs();
      document.documentElement.lang = state.prefs.lang;
      showToast(state.prefs.lang === 'en' ? 'Language saved.' : 'Idioma guardado.', 'success');
    });
    $('set-notifications')?.addEventListener('click', () => void toggleNotificationPreference());
    $('set-telemetry')?.addEventListener('click', () => {
      state.prefs.telemetry = state.prefs.telemetry === false;
      savePrefs();
      renderSettings();
    });
    $('set-haptics')?.addEventListener('click', () => {
      state.prefs.haptics = state.prefs.haptics === false;
      savePrefs();
      renderSettings();
      if (state.prefs.haptics) void haptic('light');
    });
    $('settings-logout')?.addEventListener('click', () => void logout());
    $('settings-check-update')?.addEventListener('click', async () => {
      showToast('Buscando actualización…');
      const update = await checkUpdate();
      if (update.available) { renderUpdate(update); setView('update'); }
      else showToast(`Estás al día: v${state.boot.version}`, 'success');
    });
    $('settings-permissions')?.addEventListener('click', async () => {
      try { await invoke('mobile_request_permissions', { notifications: true }); await sleep(450); } catch (_) { /* noop */ }
      try { const status = await invoke('mobile_permission_status'); if (state.device && status) state.device.notificationPermissionGranted = Boolean(status.notifications); } catch (_) { /* noop */ }
      renderSettings();
      showToast('Permisos actualizados.', 'success');
    });
    $('settings-review')?.addEventListener('click', () => void requestReview());
    $('settings-store')?.addEventListener('click', () => void openStoreListing());
    $('settings-web')?.addEventListener('click', () => void openInAppBrowser('/support'));
    $('settings-share')?.addEventListener('click', () => void shareApp());

    window.addEventListener('online', () => {
      state.online = true;
      if (state.currentView === 'hub') void checkConnectivity();
    });
    window.addEventListener('offline', () => {
      state.online = false;
      if (state.currentView === 'hub') void checkConnectivity();
    });
  }

  function init() {
    loadPrefs();
    document.documentElement.lang = state.prefs.lang || 'es';
    window.__muzicOAuthCallback = handleOAuthCallback;
    window.__muzicOAuthError = handleOAuthError;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.pendingUpdate) {
        void invoke('mobile_device_info').then((info) => {
          if (info && info.versionName && compareVersions(info.versionName, state.pendingUpdate.current) > 0) {
            return invoke('mobile_restart_app');
          }
          return null;
        }).catch(() => {});
      }
      if (document.visibilityState === 'visible' && state.currentView === 'hub') void checkConnectivity();
    });
    window.addEventListener('online', () => { state.online = true; updatePlayButtons(); });
    window.addEventListener('offline', () => { state.online = false; updatePlayButtons(); });
    bindEvents();
    void boot();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
