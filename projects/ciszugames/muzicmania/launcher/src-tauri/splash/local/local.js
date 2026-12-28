/* MuzicMania Offline · shell local.
 * Reutiliza el motor de offline-game.js y añade hub, niveles locales,
 * canciones locales, inventario y almacenamiento persistente.
 */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var STORE_KEY = 'muzicmania.local.v1';
  var AUDIO_DB = 'muzicmania-local-audio';
  var AUDIO_STORE = 'audio';
  var MAX_NOTES = 10000;
  var MAX_AUDIO_BYTES = 50 * 1024 * 1024;
  var SITE_ORIGINS = {
    ciszubot: 'https://ciszubot.ciszuko-antony.workers.dev',
    ciszunetwork: 'https://ciszunetwork.ciszuko-antony.workers.dev',
    ciszukoantony: 'https://ciszukoantony.ciszuko-antony.workers.dev',
    muzicmania: 'https://muzicmania.ciszuko-antony.workers.dev'
  };
  var SITE_ALIASES = {
    ciszubot: ['https://ciszubot.ciszuko-antony.workers.dev', 'https://ciszubot.vercel.app', 'https://bot.ciszu.run.place', 'https://bot.ciszu.work.gd', 'https://bot.ciszu.linkpc.net', 'https://bot.ciszu.com'],
    ciszunetwork: ['https://ciszunetwork.ciszuko-antony.workers.dev', 'https://ciszunetwork.vercel.app', 'https://www.ciszu.run.place', 'https://www.ciszu.work.gd', 'https://www.ciszu.linkpc.net', 'https://ciszu.run.place', 'https://ciszu.work.gd', 'https://ciszu.linkpc.net', 'https://www.ciszu.com', 'https://ciszu.com'],
    ciszukoantony: ['https://ciszukoantony.ciszuko-antony.workers.dev', 'https://ciszukoantony.vercel.app', 'https://antony.ciszu.run.place', 'https://antony.ciszu.work.gd', 'https://antony.ciszu.linkpc.net', 'https://antony.ciszu.com'],
    muzicmania: ['https://muzicmania.ciszuko-antony.workers.dev', 'https://muzicmania.vercel.app', 'https://muzicmania.ciszu.run.place', 'https://muzicmania.ciszu.work.gd', 'https://muzicmania.ciszu.linkpc.net', 'https://muzicmania.ciszu.com']
  };
  function resolveSiteUrl(url) {
    if (!url) return url;
    try {
      var parsed = new URL(url, SITE_ORIGINS.muzicmania);
      var sites = Object.keys(SITE_ORIGINS);
      for (var i = 0; i < sites.length; i++) {
        var site = sites[i];
        var current = String(SITE_ORIGINS[site] || '').replace(/\/+$/, '');
        if (current && parsed.origin === current) return parsed.toString();
        if ((SITE_ALIASES[site] || []).indexOf(parsed.origin) !== -1) {
          return current + parsed.pathname + parsed.search + parsed.hash;
        }
      }
      return parsed.toString();
    } catch (e) { return url; }
  }
  function siteUrl(path) {
    if (/^https?:\/\//i.test(String(path || ''))) return resolveSiteUrl(path);
    var base = String(SITE_ORIGINS.muzicmania || '').replace(/\/+$/, '');
    if (!path) return base;
    return base + (String(path).charAt(0) === '/' ? path : '/' + path);
  }
  window.muzicSiteUrl = siteUrl;
  function refreshLocalSiteOrigins() {
    try {
      var internals = window.__TAURI_INTERNALS__;
      if (!internals || !internals.invoke) return;
      internals.invoke('launcher_site_routes').then(function (data) {
        if (!data || typeof data !== 'object') return;
        if (data.origins && typeof data.origins === 'object') {
          Object.keys(SITE_ORIGINS).forEach(function (site) {
            if (typeof data.origins[site] === 'string' && data.origins[site]) {
              SITE_ORIGINS[site] = data.origins[site].replace(/\/+$/, '');
            }
          });
        }
        window.__MUZIC_SITE_ORIGINS__ = SITE_ORIGINS;
        window.__MUZIC_API_BASE__ = data.apiBase || SITE_ORIGINS.muzicmania;
      }).catch(function () {});
    } catch (e) {}
  }
  refreshLocalSiteOrigins();

  var LOCAL_LANGUAGES = [
    { code: '1034', label: 'Español', short: 'ES', flag: 'es.svg' },
    { code: '1033', label: 'English', short: 'EN', flag: 'gb.svg' },
    { code: '1046', label: 'Português', short: 'PT', flag: 'br.svg' },
    { code: '1036', label: 'Français', short: 'FR', flag: 'fr.svg' },
    { code: '1031', label: 'Deutsch', short: 'DE', flag: 'de.svg' },
    { code: '1040', label: 'Italiano', short: 'IT', flag: 'it.svg' },
    { code: '1041', label: '日本語', short: 'JP', flag: 'jp.svg' },
    { code: '1050', label: '한국어', short: 'KR', flag: 'kr.svg' },
    { code: '2052', label: '简体中文', short: 'ZH', flag: 'cn.svg' },
    { code: '1028', label: '繁體中文', short: 'TW', flag: 'tw.svg' },
    { code: '1051', label: 'Русский', short: 'RU', flag: 'ru.svg' },
    { code: '1043', label: 'Nederlands', short: 'NL', flag: 'nl.svg' },
    { code: '1045', label: 'Polski', short: 'PL', flag: 'pl.svg' },
    { code: '1025', label: 'العربية', short: 'AR', flag: 'sa.svg' },
    { code: '1055', label: 'Türkçe', short: 'TR', flag: 'tr.svg' },
    { code: '1029', label: 'Čeština', short: 'CZ', flag: 'cz.svg' },
    { code: '1038', label: 'Magyar', short: 'HU', flag: 'hu.svg' },
    { code: '1053', label: 'Svenska', short: 'SE', flag: 'se.svg' }
  ];
  var LOCAL_TEXTS = {
    es: {
      modes: { historia: 'HISTORIA', solo: 'MODO SOLO', multijugador: 'MULTIJUGADOR', crear: 'CREAR', eventos: 'EVENTOS', tienda: 'TIENDA' },
      options: { inventario: 'INVENTARIO', ayuda: 'AYUDA', info: 'INFO', creditos: 'CRÉDITOS', leaderboard: 'LEADERBOARD', forum: 'FORUM', redes: 'REDES', cambios: 'CAMBIOS', config: 'CONFIG' },
      tabs: { general: 'General', audio: 'Audio', controls: 'Controles', visuals: 'Visuales', offset: 'Offset', accessibility: 'Accesibilidad', debug: 'Debug' },
      prompt: 'SELECCIONA UN MODO', guest: 'SESIÓN LOCAL · SIN CUENTA ONLINE', profile: 'LOCAL', config: 'Opciones de MuzicMania'
    },
    en: {
      modes: { historia: 'STORY', solo: 'SOLO MODE', multijugador: 'MULTIPLAYER', crear: 'CREATE', eventos: 'EVENTS', tienda: 'STORE' },
      options: { inventario: 'INVENTORY', ayuda: 'HELP', info: 'INFO', creditos: 'CREDITS', leaderboard: 'LEADERBOARD', forum: 'FORUM', redes: 'SOCIAL', cambios: 'CHANGELOG', config: 'CONFIG' },
      tabs: { general: 'General', audio: 'Audio', controls: 'Controls', visuals: 'Visuals', offset: 'Offset', accessibility: 'Accessibility', debug: 'Debug' },
      prompt: 'SELECT A MODE', guest: 'LOCAL SESSION · NO ONLINE ACCOUNT', profile: 'LOCAL', config: 'MuzicMania options'
    }
  };

  function localLanguage(code) {
    return LOCAL_LANGUAGES.filter(function (item) { return item.code === String(code); })[0] || LOCAL_LANGUAGES[0];
  }

  function applyLocalLanguage(code) {
    var language = localLanguage(code);
    var texts = LOCAL_TEXTS[language.code === '1034' ? 'es' : 'en'];
    document.documentElement.lang = language.code === '1034' ? 'es' : 'en';
    document.querySelectorAll('.hub-mode').forEach(function (button) {
      var key = button.getAttribute('data-hub-mode');
      var label = button.querySelector('strong');
      if (label && texts.modes[key]) label.textContent = texts.modes[key];
    });
    document.querySelectorAll('[data-hub-panel]').forEach(function (button) {
      var key = button.getAttribute('data-hub-panel');
      var label = button.querySelector('span');
      if (label && texts.options[key]) label.textContent = texts.options[key];
    });
    var configLabel = document.querySelector('#hub-settings span');
    if (configLabel) configLabel.textContent = texts.options.config;
    document.querySelectorAll('[data-config-tab]').forEach(function (button) {
      var key = button.getAttribute('data-config-tab');
      var label = button.querySelector('span');
      if (label && texts.tabs[key]) label.textContent = texts.tabs[key];
    });
    var prompt = $('hub-prompt');
    if (prompt) prompt.textContent = texts.prompt;
    var guest = $('hub-guest-note');
    if (guest) guest.textContent = texts.guest;
    var tag = document.querySelector('.hub-profile-tag');
    if (tag) tag.textContent = texts.profile;
    var pageTitle = document.querySelector('#view-settings .page-head h1');
    if (pageTitle) pageTitle.textContent = texts.config;
    var flag = $('hub-lang-flag');
    if (flag) flag.src = '../flags/' + language.flag;
    var short = $('hub-lang-label');
    if (short) short.textContent = language.short;
    var settingsFlag = $('settings-language-flag');
    if (settingsFlag) settingsFlag.src = '../flags/' + language.flag;
    var settingsLabel = $('settings-language-label');
    if (settingsLabel) settingsLabel.textContent = language.label;
  }

  function setLocalLanguage(code) {
    store.settings = store.settings || {};
    store.settings.language = String(code);
    saveStore();
    applyLocalLanguage(code);
  }

  function openLanguageModal() {
    var modal = $('local-modal');
    var body = $('local-modal-body');
    if (!modal || !body) return;
    var current = (store.settings && store.settings.language) || '1034';
    body.innerHTML = '<div class="kicker">IDIOMA</div><h2>Elige tu idioma</h2><p>La lista usa las banderas oficiales. El shell local aplica español o inglés; el resto usa inglés como respaldo.</p>';
    var grid = document.createElement('div');
    grid.className = 'language-grid';
    LOCAL_LANGUAGES.forEach(function (language) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'language-option' + (language.code === current ? ' active' : '');
      var flag = document.createElement('img');
      flag.src = '../flags/' + language.flag;
      flag.alt = '';
      var label = document.createElement('span');
      label.textContent = language.label;
      button.append(flag, label);
      button.addEventListener('click', function () {
        setLocalLanguage(language.code);
        closeLocalModal();
      });
      grid.appendChild(button);
    });
    body.appendChild(grid);
    modal.classList.remove('hidden');
  }

  var store = { levels: [], settings: {}, createdAt: Date.now() };
  var statusTimer = null;

  function safeParse(value, fallback) {
    try { return JSON.parse(value); } catch (e) { return fallback; }
  }

  function loadStore() {
    var parsed = safeParse(localStorage.getItem(STORE_KEY) || 'null', null);
    if (parsed && Array.isArray(parsed.levels)) {
      store = { levels: parsed.levels, settings: parsed.settings || {}, createdAt: parsed.createdAt || Date.now() };
    }
  }

  function saveStore() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
      return true;
    } catch (e) {
      setStatus('No se pudieron guardar los datos locales. Revisa el espacio del equipo.', true);
      return false;
    }
  }

  function setStatus(text, error) {
    var elements = [$('local-status'), $('editor-status')];
    elements.forEach(function (el) {
      if (!el) return;
      el.textContent = text || '';
      el.style.color = error ? '#ff6b7a' : '';
    });
    clearTimeout(statusTimer);
    if (text) statusTimer = setTimeout(function () {
      elements.forEach(function (el) { if (el) el.textContent = ''; });
    }, 6000);
  }

  function openAudioDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) return reject(new Error('IndexedDB no disponible'));
      var req = indexedDB.open(AUDIO_DB, 1);
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(AUDIO_STORE)) req.result.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error('No se pudo abrir IndexedDB')); };
    });
  }

  async function putAudio(id, blob) {
    var db = await openAudioDb();
    await new Promise(function (resolve, reject) {
      var tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).put({ id: id, blob: blob });
      tx.oncomplete = resolve;
      tx.onerror = function () { reject(tx.error || new Error('No se pudo guardar el audio')); };
    });
    db.close();
  }

  async function getAudio(id) {
    var db = await openAudioDb();
    var value = await new Promise(function (resolve, reject) {
      var tx = db.transaction(AUDIO_STORE, 'readonly');
      var req = tx.objectStore(AUDIO_STORE).get(id);
      req.onsuccess = function () { resolve(req.result ? req.result.blob : null); };
      req.onerror = function () { reject(req.error); };
    });
    db.close();
    return value;
  }

  async function clearAudio() {
    var db = await openAudioDb();
    await new Promise(function (resolve, reject) {
      var tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).clear();
      tx.oncomplete = resolve;
      tx.onerror = function () { reject(tx.error); };
    });
    db.close();
  }

  function slug(value) {
    return String(value || 'local').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'local';
  }

  function uid() {
    return Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  // Los audios oficiales viven en ../offline/music desde local/.
  var OFFICIAL_TRACKS = TRACKS.map(function (track) {
    return Object.assign({}, track, { audio: '../' + track.audio, kind: 'official' });
  });

  function officialById(id) {
    return OFFICIAL_TRACKS.filter(function (track) { return track.id === id; })[0] || null;
  }

  function normalizeNotes(raw) {
    if (!Array.isArray(raw) || raw.length === 0) throw new Error('El nivel no contiene notas.');
    if (raw.length > MAX_NOTES) throw new Error('El nivel supera el límite de ' + MAX_NOTES + ' notas.');
    var maxTime = 0;
    raw.forEach(function (note) {
      var t = Number(note && note.time);
      if (!isFinite(t) || t < 0) throw new Error('Hay una nota con tiempo inválido.');
      maxTime = Math.max(maxTime, t);
    });
    var factor = maxTime > 1000 ? 0.001 : 1;
    return raw.map(function (note) {
      var lane = Number(note.lane);
      if (!isFinite(lane) || lane < 0 || lane > 3) throw new Error('Hay una nota con carril inválido.');
      var type = note.type === 'hold' || note.type === 'mine' ? note.type : 'tap';
      var out = {
        time: Math.round(Number(note.time) * factor * 1000) / 1000,
        lane: Math.round(lane),
        type: type
      };
      if (type === 'hold' && note.endTime != null) out.endTime = Math.round(Number(note.endTime) * factor * 1000) / 1000;
      return out;
    }).sort(function (a, b) { return a.time - b.time; });
  }

  function normalizeLevel(raw, fallbackTrack) {
    if (!raw || typeof raw !== 'object') throw new Error('El archivo no es un nivel válido.');
    var notes = normalizeNotes(raw.chart && raw.chart.notes ? raw.chart.notes : raw.notes);
    var trackId = typeof raw.trackId === 'string' ? raw.trackId : (fallbackTrack ? fallbackTrack.id : null);
    var base = trackId ? officialById(trackId) : fallbackTrack || null;
    var title = String(raw.title || raw.name || 'Nivel local').trim().slice(0, 80) || 'Nivel local';
    var artist = String(raw.artist || (base ? base.artist : 'Local')).trim().slice(0, 80) || 'Local';
    var bpm = Number(raw.bpm || (base ? base.bpm : 120));
    if (!isFinite(bpm) || bpm < 40 || bpm > 320) bpm = 120;
    var duration = Number(raw.duration || (base ? base.duration : 0));
    if (!isFinite(duration) || duration <= 0) {
      duration = notes[notes.length - 1].time + 2;
    }
    var difficulty = ['Easy', 'Normal', 'Hard', 'Expert'].indexOf(raw.difficulty) >= 0 ? raw.difficulty : selectedDifficulty;
    return {
      id: uid(),
      title: title,
      artist: artist,
      trackId: trackId,
      difficulty: difficulty,
      bpm: bpm,
      duration: Math.max(5, Math.min(900, duration)),
      chart: { formatVersion: '1.0', offset: 0, notes: notes },
      createdAt: Date.now()
    };
  }

  async function trackFromLevel(level) {
    var base = level.trackId ? officialById(level.trackId) : null;
    var audio = base ? base.audio : '';
    if (level.audioId) {
      try {
        var blob = await getAudio(level.audioId);
        if (blob) audio = URL.createObjectURL(blob);
      } catch (e) {
        audio = '';
      }
    }
    if (!audio) return null;
    return {
      id: level.id,
      name: level.title,
      artist: level.artist,
      duration: level.duration,
      bpm: level.bpm,
      color: base ? base.color : '#0f9eff',
      audio: audio,
      chart: level.chart,
      kind: 'local',
      local: true
    };
  }

  async function rebuildTracks() {
    TRACKS.length = 0;
    OFFICIAL_TRACKS.forEach(function (track) { TRACKS.push(Object.assign({}, track)); });
    for (var i = 0; i < store.levels.length; i += 1) {
      var track = await trackFromLevel(store.levels[i]);
      if (track) TRACKS.push(track);
    }
    if (!selectedTrack || TRACKS.indexOf(selectedTrack) === -1) selectedTrack = TRACKS[0] || null;
    renderTracks();
    updateStats();
  }

  function updateStats() {
    var songs = store.levels.filter(function (level) { return level.audioId; }).length;
    if ($('stat-levels')) $('stat-levels').textContent = String(store.levels.length);
    if ($('stat-songs')) $('stat-songs').textContent = String(songs);
    if ($('hub-stat-levels')) $('hub-stat-levels').textContent = String(store.levels.length);
    if ($('hub-stat-songs')) $('hub-stat-songs').textContent = String(songs);
    if ($('hub-stat-official')) $('hub-stat-official').textContent = String(typeof OFFICIAL_TRACKS !== 'undefined' ? OFFICIAL_TRACKS.length : 0);
    if ($('debug-storage')) $('debug-storage').textContent = (((localStorage.getItem(STORE_KEY) || '').length) / 1024).toFixed(1) + ' KB';
    if ($('debug-chart')) $('debug-chart').textContent = selectedTrack ? selectedTrack.id : '—';
    if ($('debug-notes')) $('debug-notes').textContent = String((store.levels || []).reduce(function (sum, level) { return sum + ((level.chart && level.chart.notes) ? level.chart.notes.length : 0); }, 0));
  }

  var identity = { name: 'Invitado', p2: 'Invitado J2', guest: true, avatar: '' };
  var hubNoticeTimer = null;
  var easter = {
    clicks: Number(localStorage.getItem('muzic_local_logo_clicks') || 0) || 0,
    cat: localStorage.getItem('muzic_local_cat_mode') === '1'
  };

  function safeHttpsUrl(value, requireImage) {
    if (typeof value !== 'string' || value.length > 2048) return '';
    try {
      var url = new URL(value, location.origin);
      if (url.protocol !== 'https:') return '';
      if (url.username || url.password) return '';
      if (requireImage && !/\.(png|jpe?g|webp|gif|avif)$/i.test(url.pathname)) return '';
      return url.href;
    } catch (e) {
      return '';
    }
  }

  function readIdentity() {
    var params = new URLSearchParams(location.search);
    var queryGuest = params.get('guest');
    var storedGuest = localStorage.getItem('muzic_launcher_guest');
    if (queryGuest && /^Guest\d{6}$/.test(queryGuest)) {
      identity.guest = true;
      identity.name = queryGuest;
      try { localStorage.setItem('muzic_launcher_guest', queryGuest); } catch (e) {}
    } else if (storedGuest && /^Guest\d{6}$/.test(storedGuest)) {
      identity.guest = true;
      identity.name = storedGuest;
    } else if (!params.get('name')) {
      identity.guest = true;
      identity.name = 'Guest' + String(Math.floor(100000 + Math.random() * 900000));
      try { localStorage.setItem('muzic_launcher_guest', identity.name); } catch (e) {}
    }
    var display = params.get('name');
    if (display) {
      display = String(display).replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 48);
      if (display) {
        identity.guest = false;
        identity.name = display;
      }
    }
    var avatar = params.get('avatar');
    if (avatar) identity.avatar = safeHttpsUrl(avatar, true);
    if (!display && store.settings && store.settings.player1) {
      identity.name = String(store.settings.player1).slice(0, 24);
    }
    identity.p2 = (store.settings && store.settings.player2)
      ? String(store.settings.player2).slice(0, 24)
      : (identity.name + ' J2');
  }

  function applyIdentity() {
    var name = identity.name || 'Invitado';
    var hubName = $('hub-guest-name');
    if (hubName) hubName.textContent = name;
    var setupName = $('setup-guest-name');
    if (setupName) setupName.textContent = name;
    var welcomeName = $('welcome-guest-name');
    if (welcomeName) welcomeName.textContent = name;
    var guestId = $('hub-guest-id');
    if (guestId) guestId.textContent = identity.guest ? '@' + name.toLowerCase() : '@' + (identity.name || '').toLowerCase();
    var p1 = $('vs-p1-name');
    if (p1) p1.textContent = name;
    var p2 = $('vs-p2-name');
    if (p2) p2.textContent = identity.p2 || (name + ' J2');
    var setup1 = $('setup-player1');
    if (setup1) setup1.value = identity.name === 'Invitado' ? '' : identity.name;
    var setup2 = $('setup-player2');
    if (setup2) setup2.value = identity.p2 && identity.p2 !== (name + ' J2') ? identity.p2 : '';
    var settings1 = $('settings-player1');
    if (settings1) settings1.value = identity.name === 'Invitado' ? '' : identity.name;
    var settings2 = $('settings-player2');
    if (settings2) settings2.value = identity.p2 && identity.p2 !== (name + ' J2') ? identity.p2 : '';
    ['hub-avatar', 'setup-guest-avatar', 'welcome-guest-avatar'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      var avatarUrl = safeHttpsUrl(identity.avatar, true);
      if (avatarUrl) {
        el.replaceChildren();
        var image = document.createElement('img');
        image.setAttribute('src', avatarUrl);
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        el.appendChild(image);
      } else {
        el.textContent = name.trim().charAt(0).toUpperCase() || 'G';
      }
    });
  }

  function hubNotice(text) {
    var el = $('hub-notice');
    if (!el) return;
    clearTimeout(hubNoticeTimer);
    if (!text) { el.classList.add('hidden'); return; }
    el.textContent = text;
    el.classList.remove('hidden');
    hubNoticeTimer = setTimeout(function () { el.classList.add('hidden'); }, 6500);
  }

  function openExternalUrl(url) {
    var safe = safeHttpsUrl(resolveSiteUrl(url), false);
    if (!safe) return;
    try {
      if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) {
        window.__TAURI_INTERNALS__.invoke('open_url', { url: safe });
        return;
      }
    } catch (e) {}
    window.open(safe, '_blank', 'noopener,noreferrer');
  }

  function setLocalTheme(theme) {
    var next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('muzic_launcher_theme', next); } catch (e) {}
    if (typeof applyLocalSettings === 'function') applyLocalSettings();
  }

  function panelHtml(panel) {
    if (panel === 'ayuda') {
      return '<div class="kicker">AYUDA LOCAL</div><h2>Cómo jugar sin conexión</h2>'
        + '<h3>Controles</h3><ul><li><code>D F J K</code> o <code>← ↓ ↑ →</code> para las notas.</li>'
        + '<li><code>Esc</code> pausa o sale de la partida.</li><li>En 1 vs 1: J1 usa flechas y J2 usa D F J K.</li></ul>'
        + '<h3>Niveles y canciones</h3><p>Desde <strong>Modo solo</strong> puedes cargar un nivel JSON o una canción local. '
        + 'Todo queda en este equipo, dentro de IndexedDB y localStorage.</p>'
        + '<h3>Sin conexión</h3><p>La tienda, el ranking online, el foro y las salas online no están disponibles. '
        + 'Los récords locales son independientes de los online.</p>';
    }
    if (panel === 'info') {
      return '<div class="kicker">ACERCA DE</div><h2>MuzicMania Local</h2>'
        + '<p>Shell offline de MuzicMania para jugar sin internet. Reutiliza el motor de la web y guarda niveles, '
        + 'canciones, récords y ajustes en el equipo.</p>'
        + '<h3>Privacidad</h3><p>No se envía nada a ningún servidor mientras juegas en local. La telemetría del launcher '
        + 'se controla desde sus Opciones y puede desactivarse.</p>'
        + '<h3>Versión</h3><p>Launcher y motor local comparten la versión instalada de MuzicMania.</p>';
    }
    if (panel === 'creditos') {
      return '<div class="kicker">CRÉDITOS</div><h2>Hecho por Ciszu Network</h2>'
        + '<p>Dirección, diseño y desarrollo: <strong>Ciszuko Antony</strong>.</p>'
        + '<p>MuzicMania forma parte del ecosistema Ciszu Network. Motor rítmico, editor local y modo 1 vs 1 '
        + 'pensados para funcionar incluso sin conexión.</p>'
        + '<h3>Agradecimientos</h3><p>A la comunidad de MuzicMania y a todos los que prueban los niveles locales.</p>';
    }
    if (panel === 'redes') {
      return '<div class="kicker">COMUNIDAD</div><h2>Redes oficiales</h2>'
        + '<p>Estos enlaces necesitan conexión y se abren fuera del modo local.</p>'
        + '<button class="modal-link" data-external="https://discord.gg/W3kMtMMj6E">Discord <span>Comunidad</span></button>'
        + '<button class="modal-link" data-external="https://www.youtube.com/@CiszuNetwork">YouTube <span>Vídeos</span></button>'
        + '<button class="modal-link" data-external="https://x.com/CiszukoAntony">X <span>Noticias</span></button>'
        + '<button class="modal-link" data-external="https://wa.me/584126858111">WhatsApp <span>Soporte</span></button>'
        + '<button class="modal-link" data-external="https://github.com/Ciszu-Network">GitHub <span>Código</span></button>';
    }
    if (panel === 'cambios') {
      return '<div class="kicker">CAMBIOS</div><h2>Novedades del modo local</h2>'
        + '<ul><li>Hub con la misma estructura de <code>/play</code>: modos, opciones y cuenta.</li>'
        + '<li>Editor TAP/HOLD/MINE, canciones locales y 1 vs 1 en el mismo equipo.</li>'
        + '<li>Tema claro por defecto y tema oscuro desde Opciones.</li>'
        + '<li>Notificaciones y logs del launcher con búsqueda, filtros y actualizaciones.</li></ul>'
        + '<p>El historial completo está en la web oficial.</p>'
        + '<button class="modal-link" data-external="https://muzicmania.ciszuko-antony.workers.dev/changelog">Abrir changelog <span>Web</span></button>';
    }
    if (panel === 'leaderboard') {
      return '<div class="kicker">RANKING</div><h2>Ranking online</h2>'
        + '<p>El ranking global requiere conexión y una cuenta CISZU ID. En modo local solo existen récords guardados en este equipo.</p>'
        + '<button class="modal-link" data-external="https://muzicmania.ciszuko-antony.workers.dev/leaderboard">Abrir ranking online <span>Requiere red</span></button>';
    }
    if (panel === 'forum') {
      return '<div class="kicker">FORO</div><h2>Foro de la comunidad</h2>'
        + '<p>El foro es una función online. Puedes abrirlo en la web cuando tengas conexión.</p>'
        + '<button class="modal-link" data-external="https://muzicmania.ciszuko-antony.workers.dev/forum">Abrir foro <span>Requiere red</span></button>';
    }
    if (panel === 'otros') {
      return '<div class="kicker">OTROS</div><h2>Ajustes rápidos</h2>'
        + '<div class="modal-theme-row"><span>Tema del shell local</span><button class="secondary" data-theme-toggle type="button">'
        + (document.documentElement.dataset.theme === 'dark' ? 'Cambiar a claro' : 'Cambiar a oscuro') + '</button></div>'
        + '<p style="margin-top:12px">El tema también se configura en las Opciones del launcher y se aplica al abrir el modo local.</p>'
        + '<div class="modal-actions"><button class="secondary" data-panel-action="settings" type="button">Abrir configuración</button>'
        + '<button class="secondary" data-panel-action="inventory" type="button">Abrir inventario</button></div>';
    }
    if (panel === 'perfil') {
      return '<div class="kicker">PERFIL LOCAL</div><h2 data-bind="identity-name"></h2>'
        + '<p data-bind="identity-kind"></p>'
        + '<p><code data-bind="identity-id"></code></p>'
        + '<div class="modal-actions"><button class="secondary" data-panel-action="settings" type="button">Configuración</button>'
        + '<button class="secondary" data-panel-action="reconnect" type="button">Intentar reconectar</button></div>';
    }
    if (panel === 'idioma') {
      return '<div class="kicker">IDIOMA</div><h2>Idioma del shell local</h2>'
        + '<p>El shell local hereda el idioma configurado en las Opciones del launcher. Cambia el idioma allí y vuelve a abrir el modo local.</p>'
        + '<div class="modal-actions"><button class="secondary" data-panel-action="reconnect" type="button">Intentar reconectar</button></div>';
    }
    return '<h2>—</h2>';
  }

  function closeLocalModal() {
    $('local-modal')?.classList.add('hidden');
  }

  var PANEL_KEYS = ['ayuda', 'info', 'creditos', 'redes', 'cambios', 'leaderboard', 'forum', 'otros', 'perfil', 'idioma'];

  function openLocalModal(panel) {
    var modal = $('local-modal');
    var body = $('local-modal-body');
    if (!modal || !body) return;
    if (PANEL_KEYS.indexOf(panel) < 0) return;
    body.innerHTML = panelHtml(panel);
    body.querySelectorAll('[data-bind="identity-name"]').forEach(function (el) { el.textContent = identity.name; });
    body.querySelectorAll('[data-bind="identity-kind"]').forEach(function (el) {
      el.textContent = identity.guest ? 'Invitado local con numeración persistente.' : 'Sesión de cuenta en este equipo.';
    });
    body.querySelectorAll('[data-bind="identity-id"]').forEach(function (el) { el.textContent = '@' + identity.name.toLowerCase(); });
    modal.classList.remove('hidden');
    body.querySelectorAll('[data-external]').forEach(function (button) {
      button.addEventListener('click', function () { openExternalUrl(button.getAttribute('data-external')); });
    });
    body.querySelectorAll('[data-theme-toggle]').forEach(function (button) {
      button.addEventListener('click', function () {
        setLocalTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
        closeLocalModal();
      });
    });
    body.querySelectorAll('[data-panel-action]').forEach(function (button) {
      button.addEventListener('click', function () {
        closeLocalModal();
        var action = button.getAttribute('data-panel-action');
        if (action === 'settings') showView('settings');
        if (action === 'inventory') showView('inventory');
        if (action === 'reconnect') reconnectFromLocal();
      });
    });
  }

  function changelogIcon(type) {
    if (type === 'sec') return 'i-lock';
    if (type === 'bugfix' || type === 'fix' || type === 'hotfix') return 'i-about';
    if (type === 'ui' || type === 'ux' || type === 'style') return 'i-monitor';
    if (type === 'perf' || type === 'build') return 'i-refresh';
    return 'i-star';
  }

  async function openChangelogModal() {
    var modal = $('local-modal');
    var body = $('local-modal-body');
    if (!modal || !body) return;
    modal.classList.remove('hidden');
    body.innerHTML = '<div class="kicker">CAMBIOS</div><h2>Últimas novedades</h2><p>Cargando el changelog oficial…</p>';
    var items = [];
    try {
      var data = await window.__TAURI_INTERNALS__.invoke('launcher_changelog', { limit: 12 });
      items = Array.isArray(data && data.items) ? data.items : [];
    } catch (e) {}
    body.innerHTML = '';
    var kicker = document.createElement('div');
    kicker.className = 'kicker';
    kicker.textContent = 'CAMBIOS';
    var title = document.createElement('h2');
    title.textContent = 'Últimas novedades';
    body.append(kicker, title);
    if (!items.length) {
      var empty = document.createElement('p');
      empty.textContent = 'No se pudo cargar el changelog ahora mismo. Puedes abrir el historial completo en la web.';
      var link = document.createElement('button');
      link.type = 'button';
      link.className = 'modal-link';
      link.textContent = 'Abrir changelog completo en la web';
      link.addEventListener('click', function () { openExternalUrl('https://muzicmania.ciszuko-antony.workers.dev/changelog'); });
      body.append(empty, link);
      return;
    }
    items.forEach(function (item) {
      var article = document.createElement('article');
      article.className = 'changelog-entry';
      var head = document.createElement('div');
      head.className = 'changelog-entry-head';
      var icon = document.createElement('span');
      icon.className = 'changelog-entry-icon';
      var type = item.types && item.types.length ? item.types[0] : 'add';
      icon.innerHTML = '<svg class="icon"><use href="#' + changelogIcon(type) + '"></use></svg>';
      var copy = document.createElement('div');
      var version = document.createElement('small');
      version.textContent = (item.version || '') + ' · ' + (item.date || '');
      var name = document.createElement('strong');
      name.textContent = item.title || 'Actualización';
      copy.append(version, name);
      head.append(icon, copy);
      var description = document.createElement('p');
      description.textContent = item.description || '';
      var tags = document.createElement('div');
      tags.className = 'changelog-entry-tags';
      (item.types || []).forEach(function (tag) {
        var chip = document.createElement('span');
        chip.textContent = String(tag).toUpperCase();
        tags.appendChild(chip);
      });
      article.append(head, description, tags);
      if (Array.isArray(item.details) && item.details.length) {
        var list = document.createElement('ul');
        item.details.slice(0, 4).forEach(function (detail) {
          var li = document.createElement('li');
          li.textContent = detail.text || '';
          list.appendChild(li);
        });
        article.appendChild(list);
      }
      if (item.href) {
        var open = document.createElement('button');
        open.type = 'button';
        open.className = 'modal-link';
        open.textContent = 'Ver entrada completa';
        open.addEventListener('click', function () { openExternalUrl('https://muzicmania.ciszuko-antony.workers.dev' + item.href); });
        article.appendChild(open);
      }
      body.appendChild(article);
    });
  }

  function openHubPanel(panel) {
    if (panel === 'inventario') { showView('inventory'); return; }
    if (panel === 'cambios') { openChangelogModal(); return; }
    if (panel === 'idioma') { openLanguageModal(); return; }
    if (panel === 'historia') { hubNotice('Historia estará disponible próximamente.'); return; }
    if (panel === 'eventos') { hubNotice('Los eventos requieren conexión y estarán disponibles próximamente.'); return; }
    if (panel === 'tienda') { hubNotice('La tienda requiere conexión. En local no hay compras.'); return; }
    openLocalModal(panel);
  }

  function renderEaster() {
    var indicator = $('hub-easter');
    if (!indicator) return;
    var visible = easter.clicks > 0 || easter.cat;
    indicator.classList.toggle('hidden', !visible);
    var label = $('hub-easter-label');
    if (label) label.textContent = easter.cat ? 'MODO GATO' : 'EASTER EGG';
    var dots = document.querySelectorAll('#easter-dots i');
    dots.forEach(function (dot, index) { dot.classList.toggle('on', index < easter.clicks || easter.cat); });
    var state = $('hub-easter-state');
    if (state) state.textContent = easter.cat ? '😺 ACTIVADO' : (easter.clicks >= 3 ? '✨ COMPLETADO' : '');
    var brand = $('hub-isotipo');
    if (brand) brand.title = easter.cat ? 'MuzicMania · modo gato' : 'MuzicMania';
    renderHubNotes();
  }

  function renderHubNotes() {
    var host = $('hub-notes');
    if (!host) return;
    host.innerHTML = '';
    var symbols = easter.cat ? ['🐱', '😺', '🐈', '🐾'] : ['♪', '♫', '♬', '◆', '●', '✦'];
    for (var i = 0; i < 16; i += 1) {
      var note = document.createElement('span');
      note.className = 'hub-note' + (easter.cat ? ' cat' : '');
      note.textContent = symbols[i % symbols.length];
      note.style.left = (4 + Math.random() * 92) + '%';
      note.style.top = (8 + Math.random() * 84) + '%';
      note.style.animationDuration = (5 + Math.random() * 6).toFixed(1) + 's';
      note.style.animationDelay = (-Math.random() * 6).toFixed(1) + 's';
      host.appendChild(note);
    }
  }

  function registerEasterClick() {
    easter.clicks += 1;
    if (easter.clicks >= 3) {
      easter.cat = !easter.cat;
      easter.clicks = 0;
    }
    try {
      localStorage.setItem('muzic_local_logo_clicks', String(easter.clicks));
      localStorage.setItem('muzic_local_cat_mode', easter.cat ? '1' : '0');
    } catch (e) {}
    renderEaster();
  }

  var HUB_MODE_PREVIEWS = {
    historia: { icon: 'i-book', title: 'HISTORIA', color: '#9ca3af', desc: 'Sumérgete en la historia de MuzicMania. Descubre secretos, desbloquea canciones y avanza por capítulos.', stats: [['CAPÍTULOS', 'Sin definir'], ['SECRETOS', 'Por descubrir'], ['CANON', 'Historia principal']] },
    solo: { icon: 'i-music', title: 'MODO SOLO', color: '#68cfff', desc: 'Demuestra tu habilidad rítmica en partidas individuales. Elige entre 4 dificultades y completa cada canción al ritmo perfecto.', stats: [['ESTILO', 'Individual'], ['PRECISIÓN', 'Descripción'], ['SUPERVIVENCIA', 'Descripción']] },
    local: { icon: 'i-monitor', title: 'MODO LOCAL', color: '#68cfff', desc: 'Juega con tus niveles y configuración guardados en este equipo. Sin restricciones online; es un modo más del hub.', stats: [['ESTILO', 'Individual'], ['DATOS', 'Equipo'], ['ESTADO', 'Sin restricciones']] },
    multijugador: { icon: 'i-radio', title: 'MULTIJUGADOR', color: '#ff33cc', desc: 'Compite en el mismo equipo contra otro jugador. 1 vs 1 local con J1 y J2, sin salas ni internet.', stats: [['ESTILO', 'Competitivo'], ['MODOS', '1v1 local'], ['ESTADO', 'LOCAL']] },
    crear: { icon: 'i-customize', title: 'CREAR', color: '#10b981', desc: 'Diseña tus propios niveles con el editor integrado. Guarda, exporta y juega tus creaciones sin conexión.', stats: [['EDITOR', 'TAP · HOLD · MINE'], ['GUARDADO', 'Local'], ['SELECTORES', 'Tus niveles']] },
    eventos: { icon: 'i-trophy', title: 'EVENTOS', color: '#ff6600', desc: 'Participa en eventos por tiempo limitado. Consigue recompensas exclusivas y compite por el podio.', stats: [['RECOMPENSAS', 'Por definir'], ['DURACIÓN', 'Tiempo limitado'], ['PODIO', 'Próximamente']] },
    tienda: { icon: 'i-store', title: 'TIENDA', color: '#ffd900', desc: 'Consigue nuevos ítems y skins exclusivos. Personaliza tu experiencia al máximo.', stats: [['SKINS', 'Próximamente'], ['CANCIONES', 'Próximamente'], ['OFERTAS', 'Próximamente']] }
  };
  var HUB_OPTION_PREVIEWS = {
    inventario: { icon: 'i-backpack', title: 'INVENTARIO', color: '#ffd900', desc: 'Gestiona tus skins, efectos y objetos coleccionables.' },
    ayuda: { icon: 'i-help', title: 'AYUDA', color: '#68cfff', desc: 'Guía de controles, puntuación y mecánicas del juego.' },
    info: { icon: 'i-about', title: 'INFORMACIÓN', color: '#59b4ff', desc: 'Información general sobre MuzicMania.' },
    creditos: { icon: 'i-star', title: 'CRÉDITOS', color: '#ff33cc', desc: 'Conoce al equipo detrás de MuzicMania.' },
    leaderboard: { icon: 'i-trophy', title: 'LEADERBOARD', color: '#ffd900', desc: 'Clasificación global de los mejores jugadores.' },
    forum: { icon: 'i-forum', title: 'FORUM', color: '#68cfff', desc: 'Comunidad, discusiones y contenido del equipo.' },
    redes: { icon: 'i-discord', title: 'REDES', color: '#00ff88', desc: 'Síguenos en todas las plataformas.' },
    cambios: { icon: 'i-clock', title: 'CHANGELOG', color: '#ff6600', desc: 'Últimas actualizaciones y cambios del juego.' },
    otros: { icon: 'i-sliders', title: 'OTROS', color: '#b400ff', desc: 'Enlaces rápidos a otras secciones de la plataforma.' },
    config: { icon: 'i-settings', title: 'CONFIGURACIÓN', color: '#a855f7', desc: 'Ajusta la configuración del juego, audio, controles y apariencia.' }
  };

  function setHubPreview(kind, key) {
    var lockup = $('hub-lockup');
    var preview = $('hub-preview');
    var prompt = $('hub-prompt');
    var guest = $('hub-guest-note');
    if (!preview || !lockup) return;
    if (!key) {
      lockup.classList.remove('dimmed');
      preview.classList.add('hidden');
      prompt?.classList.remove('hidden');
      guest?.classList.remove('hidden');
      return;
    }
    var data = (kind === 'mode' ? HUB_MODE_PREVIEWS : HUB_OPTION_PREVIEWS)[key];
    if (!data) return;
    lockup.classList.add('dimmed');
    prompt?.classList.add('hidden');
    guest?.classList.add('hidden');
    preview.classList.remove('hidden');
    var icon = $('hub-preview-icon');
    if (icon) {
      icon.innerHTML = '<svg class="icon"><use href="#' + data.icon + '"></use></svg>';
      icon.style.color = data.color;
      icon.style.borderColor = data.color + '44';
      icon.style.background = data.color + '18';
    }
    var title = $('hub-preview-title');
    if (title) {
      title.textContent = data.title;
      title.style.background = 'none';
      title.style.color = data.color;
      title.style.webkitTextFillColor = data.color;
    }
    var desc = $('hub-preview-desc');
    if (desc) desc.textContent = data.desc;
    var stats = $('hub-preview-stats');
    if (stats) {
      stats.innerHTML = '';
      (data.stats || []).forEach(function (pair) {
        var item = document.createElement('div');
        var label = document.createElement('small');
        label.textContent = pair[0];
        var value = document.createElement('strong');
        value.textContent = pair[1];
        item.append(label, value);
        stats.appendChild(item);
      });
    }
  }

  function selectHubMode(mode) {
    var target = document.querySelector('.hub-mode[data-hub-mode="' + mode + '"]');
    if (target && target.classList.contains('locked')) {
      if (mode === 'historia') hubNotice('Historia estará disponible próximamente.');
      else if (mode === 'eventos') hubNotice('Los eventos requieren conexión y estarán disponibles próximamente.');
      else if (mode === 'tienda') hubNotice('La tienda requiere conexión. En local no hay compras.');
      return;
    }
    document.querySelectorAll('.hub-mode').forEach(function (button) {
      button.classList.toggle('active', button.getAttribute('data-hub-mode') === mode);
    });
    if (mode === 'solo' || mode === 'local') {
      showView('solo');
    } else if (mode === 'multijugador') {
      showView('versus');
    } else if (mode === 'crear') {
      openEditor();
    } else if (mode === 'historia') {
      hubNotice('Historia estará disponible próximamente.');
    } else if (mode === 'eventos') {
      hubNotice('Los eventos requieren conexión y estarán disponibles próximamente.');
    } else if (mode === 'tienda') {
      hubNotice('La tienda requiere conexión. En local no hay compras.');
    }
  }

  function updateNowPlaying() {
    var element = $('hub-nowplaying');
    if (!element) return;
    var track = selectedTrack || (typeof OFFICIAL_TRACKS !== 'undefined' ? OFFICIAL_TRACKS[0] : null);
    element.textContent = track ? track.name : 'Sin pista';
  }

  function downloadJson(payload, name) {
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function exportSelectedLevel() {
    if (!selectedTrack) return;
    var notes = selectedTrack.chart && Array.isArray(selectedTrack.chart.notes)
      ? selectedTrack.chart.notes
      : generateChart(selectedTrack.id, selectedTrack.duration, selectedTrack.bpm, selectedDifficulty).map(function (note) {
          return { time: note.time / 1000, lane: note.lane, type: 'tap' };
        });
    downloadJson({
      schemaVersion: 1,
      title: selectedTrack.name,
      artist: selectedTrack.artist,
      trackId: selectedTrack.kind === 'official' ? selectedTrack.id : null,
      difficulty: selectedDifficulty,
      bpm: selectedTrack.bpm,
      duration: selectedTrack.duration,
      chart: { formatVersion: '1.0', offset: 0, notes: notes }
    }, 'muzicmania-' + slug(selectedTrack.name) + '.json');
    setStatus('Nivel exportado. El archivo se guardó en tu equipo.');
  }

  async function importLevelFile(file) {
    if (!file) return;
    try {
      var text = await file.text();
      var raw = JSON.parse(text);
      var level = normalizeLevel(raw, selectedTrack && selectedTrack.kind === 'official' ? selectedTrack : null);
      store.levels.push(level);
      if (!saveStore()) { store.levels.pop(); return; }
      await rebuildTracks();
      setStatus('Nivel local cargado: ' + level.title);
    } catch (error) {
      setStatus('No se pudo cargar el nivel: ' + (error && error.message ? error.message : error), true);
    } finally {
      $('level-file').value = '';
    }
  }

  function readAudioDuration(url) {
    return new Promise(function (resolve) {
      var audio = new Audio();
      audio.preload = 'metadata';
      audio.onloadedmetadata = function () {
        var duration = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
        audio.src = '';
        resolve(duration);
      };
      audio.onerror = function () { resolve(0); };
      audio.src = url;
    });
  }

  async function importSongFile(file) {
    if (!file) return;
    if (!file.type || file.type.indexOf('audio/') !== 0) {
      setStatus('El archivo no es un audio válido.', true);
      $('song-file').value = '';
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setStatus('La canción supera el límite de 50 MB para el modo local.', true);
      $('song-file').value = '';
      return;
    }
    try {
      var audioId = uid();
      await putAudio(audioId, file);
      var url = URL.createObjectURL(file);
      var duration = await readAudioDuration(url);
      URL.revokeObjectURL(url);
      if (!duration) duration = 180;
      editor.audioId = audioId;
      editor.songDuration = Math.max(5, Math.min(900, duration));
      var el = editorElements();
      if (el.title && (!el.title.value || el.title.value === 'Mi nivel')) {
        el.title.value = file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'Canción local';
      }
      if (editor.editingId) {
        var level = store.levels.filter(function (item) { return item.id === editor.editingId; })[0];
        if (level) {
          level.audioId = audioId;
          level.duration = editor.songDuration;
          if (!level.title || level.title === 'Mi nivel') level.title = el.title.value;
          saveStore();
          await rebuildTracks();
        }
      }
      renderEditorInfo();
      setStatus('Canción cargada en el editor. Guarda el nivel para conservarla.');
    } catch (error) {
      setStatus('No se pudo cargar la canción: ' + (error && error.message ? error.message : error), true);
    } finally {
      $('song-file').value = '';
    }
  }

  function stopLocalGame() {
    if (typeof stopGame === 'function') stopGame();
    isRunning = false;
    isPaused = false;
    cancelAnimationFrame(raf);
    if (audio) { audio.pause(); audio = null; }
    $('results').classList.remove('active');
    $('game').classList.remove('active');
    $('menu').style.display = 'flex';
  }

  function showView(name) {
    if (name !== 'solo' && name !== 'game') stopLocalGame();
    document.querySelectorAll('.view').forEach(function (view) { view.classList.remove('active'); });
    var target = $('view-' + name);
    if (target) target.classList.add('active');
    if (name === 'solo') {
      $('menu').style.display = 'flex';
      if (['Easy', 'Normal', 'Hard', 'Expert'].indexOf(selectedDifficulty) === -1) selectedDifficulty = 'Normal';
      if (!TRACKS.length) {
        rebuildTracks().then(function () { renderTracks(); updateStats(); });
      } else {
        renderTracks();
        updateStats();
      }
    }
    if (name === 'hub') {
      setHubPreview(null, null);
      updateNowPlaying();
      updateStats();
    }
  }

  function backToHub() {
    stopLocalGame();
    $('menu').style.display = 'flex';
    showView('hub');
  }

  function reconnectFromLocal() {
    var api = siteUrl('');
    try {
      var internals = window.__TAURI_INTERNALS__;
      if (internals && internals.invoke) {
        internals.invoke('server_status', { url: api }).then(function (code) {
          var status = Number(code) || 0;
          if (status >= 200 && status < 400) {
            internals.invoke('launcher_ready').catch(function (error) { setStatus(String(error), true); });
          } else {
            hubNotice('El servicio online no está disponible ahora mismo (' + status + '). Sigue en modo local.');
            setStatus('Sin conexión con el servicio online.', true);
          }
        }).catch(function () {
          hubNotice('No se pudo comprobar la conexión. Sigue en modo local.');
          setStatus('No se pudo comprobar la conexión.', true);
        });
        return;
      }
    } catch (e) {}
    hubNotice('Abriendo el servicio online en el navegador...');
    window.open(api + '/play', '_blank');
  }

  function leaveToLauncher() {
    try {
      if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) {
        window.__TAURI_INTERNALS__.invoke('offline_back_to_hub');
        return;
      }
    } catch (e) {}
    window.location.href = '../index.html?offline=1';
  }

  var editor = { notes: [], trackId: '', type: 'tap', editingId: null, audioId: null, songDuration: 0 };
  var fileTarget = 'solo';

  function editorElements() {
    return {
      title: $('editor-title'),
      artist: $('editor-artist'),
      track: $('editor-track'),
      difficulty: $('editor-difficulty'),
      bpm: $('editor-bpm'),
      existing: $('editor-existing'),
      grid: $('editor-grid'),
      status: $('editor-status')
    };
  }

  function editorBpm() {
    var value = Number(editorElements().bpm.value);
    return isFinite(value) && value >= 40 && value <= 320 ? value : 120;
  }

  function editorStepSec() {
    return 60 / editorBpm() / 2;
  }

  function renderEditorTrackOptions() {
    var el = editorElements().track;
    if (!el) return;
    el.innerHTML = '';
    OFFICIAL_TRACKS.forEach(function (track) {
      var option = document.createElement('option');
      option.value = track.id;
      option.textContent = track.name + ' · ' + track.bpm + ' BPM';
      el.appendChild(option);
    });
    if (!editor.trackId) editor.trackId = OFFICIAL_TRACKS[0] ? OFFICIAL_TRACKS[0].id : '';
    el.value = editor.trackId;
  }

  function renderEditorExisting() {
    var el = editorElements().existing;
    if (!el) return;
    el.innerHTML = '<option value="">Nuevo nivel</option>';
    store.levels.filter(function (level) { return Boolean(level.trackId); }).forEach(function (level) {
      var option = document.createElement('option');
      option.value = level.id;
      option.textContent = level.title;
      el.appendChild(option);
    });
    if (editor.editingId) el.value = editor.editingId;
  }

  function renderEditorGrid() {
    var grid = editorElements().grid;
    if (!grid) return;
    var base = officialById(editor.trackId) || OFFICIAL_TRACKS[0];
    var stepSec = editorStepSec();
    var duration = base ? base.duration : 180;
    var steps = Math.max(1, Math.min(1200, Math.floor(duration / stepSec) + 1));
    grid.innerHTML = '';
    var fragment = document.createDocumentFragment();
    var noteMap = new Map();
    editor.notes.forEach(function (note) {
      noteMap.set(Math.round(note.time / stepSec) + ':' + note.lane, note);
    });
    for (let step = 0; step < steps; step += 1) {
      var row = document.createElement('div');
      row.className = 'editor-row';
      var time = document.createElement('span');
      time.className = 'editor-time';
      time.textContent = Math.floor(step * stepSec / 60) + ':' + String(Math.floor(step * stepSec % 60)).padStart(2, '0');
      row.appendChild(time);
      for (let lane = 0; lane < 4; lane += 1) {
        var cell = document.createElement('button');
        cell.type = 'button';
        cell.className = 'editor-cell lane-' + lane;
        cell.dataset.step = String(step);
        cell.dataset.lane = String(lane);
        cell.innerHTML = '<svg class="editor-arrow" viewBox="0 0 24 24"><use href="#i-arrow"></use></svg>';
        var note = noteMap.get(step + ':' + lane);
        if (note) {
          cell.classList.add('active');
          if (note.type && note.type !== 'tap') cell.classList.add(note.type);
        }
        cell.addEventListener('click', function () { toggleEditorNote(step, lane); });
        row.appendChild(cell);
      }
      fragment.appendChild(row);
    }
    grid.appendChild(fragment);
  }

  function toggleEditorNote(step, lane) {
    var stepSec = editorStepSec();
    var time = Math.round(step * stepSec * 1000) / 1000;
    var index = -1;
    for (var i = 0; i < editor.notes.length; i += 1) {
      var note = editor.notes[i];
      if (note.lane === lane && Math.abs(note.time - time) < 0.001) { index = i; break; }
    }
    if (index >= 0) {
      editor.notes.splice(index, 1);
    } else {
      if (editor.notes.length >= MAX_NOTES) {
        setStatus('El nivel alcanzó el límite de notas.', true);
        return;
      }
      var entry = { time: time, lane: lane, type: editor.type };
      if (editor.type === 'hold') entry.endTime = Math.round((time + stepSec * 2) * 1000) / 1000;
      editor.notes.push(entry);
      editor.notes.sort(function (a, b) { return a.time - b.time; });
    }
    renderEditorGrid();
  }

  function editorPayload() {
    var el = editorElements();
    var base = officialById(editor.trackId) || OFFICIAL_TRACKS[0];
    return {
      schemaVersion: 1,
      title: (el.title.value || 'Mi nivel').trim().slice(0, 80),
      artist: (el.artist.value || 'Invitado').trim().slice(0, 80),
      trackId: editor.trackId,
      difficulty: el.difficulty.value || 'Normal',
      bpm: editorBpm(),
      duration: editor.songDuration || (base ? base.duration : 180),
      audioId: editor.audioId || undefined,
      chart: { formatVersion: '1.0', offset: 0, notes: editor.notes }
    };
  }

  function loadEditorLevel(level) {
    if (!level) return;
    var el = editorElements();
    editor.editingId = level.id || null;
    editor.trackId = level.trackId || editor.trackId || (OFFICIAL_TRACKS[0] && OFFICIAL_TRACKS[0].id);
    editor.notes = Array.isArray(level.chart && level.chart.notes) ? level.chart.notes.slice() : [];
    editor.audioId = level.audioId || null;
    editor.songDuration = Number(level.duration) || 0;
    el.title.value = level.title || 'Mi nivel';
    el.artist.value = level.artist || 'Invitado';
    el.difficulty.value = level.difficulty || 'Normal';
    el.bpm.value = String(level.bpm || 120);
    el.track.value = editor.trackId;
    renderEditorExisting();
    renderEditorGrid();
    renderEditorInfo();
    setEditorTab('edit');
  }

  async function saveEditorLevel() {
    var el = editorElements();
    if (!editor.notes.length) {
      setStatus('Añade al menos una nota antes de guardar.', true);
      return null;
    }
    if (!editor.trackId) {
      setStatus('Elige una pista oficial.', true);
      return null;
    }
    var payload = editorPayload();
    var level;
    if (editor.editingId) {
      level = store.levels.filter(function (item) { return item.id === editor.editingId; })[0];
      if (!level) return null;
      Object.assign(level, payload, { updatedAt: Date.now() });
    } else {
      level = Object.assign({ id: uid(), createdAt: Date.now() }, payload);
      store.levels.push(level);
      editor.editingId = level.id;
    }
    if (!saveStore()) return null;
    await rebuildTracks();
    renderEditorExisting();
    renderEditorInfo();
    var savedTrack = TRACKS.filter(function (item) { return item.id === level.id; })[0];
    if (savedTrack) selectedTrack = savedTrack;
    setStatus('Nivel guardado: ' + level.title + '. Ya aparece en Modo solo.');
    return level;
  }

  function exportEditorLevel() {
    var payload = editorPayload();
    if (!payload.chart.notes.length) {
      setStatus('Añade notas antes de exportar.', true);
      return;
    }
    downloadJson(payload, 'muzicmania-' + slug(payload.title) + '.json');
    setStatus('Nivel exportado.');
  }

  async function loadEditorFile(file) {
    if (!file) return;
    try {
      var raw = JSON.parse(await file.text());
      var fallback = officialById(editor.trackId) || OFFICIAL_TRACKS[0];
      var level = normalizeLevel(raw, fallback);
      level.id = null;
      loadEditorLevel(level);
      setStatus('Nivel cargado en el editor: ' + level.title);
    } catch (error) {
      setStatus('No se pudo cargar en el editor: ' + (error && error.message ? error.message : error), true);
    } finally {
      $('level-file').value = '';
    }
  }

  function renderEditorInfo() {
    var el = editorElements();
    var base = officialById(editor.trackId) || OFFICIAL_TRACKS[0];
    var set = function (id, value) { if ($(id)) $(id).textContent = value; };
    set('editor-info-title', el.title.value || 'Mi nivel');
    set('editor-info-artist', el.artist.value || 'Invitado');
    set('editor-info-track', base ? base.name : '—');
    set('editor-info-difficulty', el.difficulty.value || 'Normal');
    set('editor-info-bpm', String(editorBpm()));
    set('editor-info-notes', String(editor.notes.length));
    set('editor-info-duration', base ? formatTime(base.duration) : '—');
    set('editor-info-status', editor.editingId ? 'Guardado' : 'Nuevo');
  }

  function setEditorTab(tab) {
    document.querySelectorAll('.editor-tab').forEach(function (button) {
      button.classList.toggle('active', button.getAttribute('data-editor-tab') === tab);
    });
    var body = $('editor-body');
    var info = $('editor-info');
    if (body) body.classList.toggle('hidden', tab === 'info');
    if (info) info.classList.toggle('hidden', tab !== 'info');
    var pageTitle = $('editor-page-title');
    if (pageTitle) pageTitle.textContent = tab === 'info' ? 'Información del nivel' : tab === 'edit' ? 'Edita un nivel' : 'Crea un nivel';
    if (tab === 'info') renderEditorInfo();
  }

  function newEditorLevel() {
    var el = editorElements();
    editor.editingId = null;
    editor.notes = [];
    editor.audioId = null;
    editor.songDuration = 0;
    el.title.value = 'Mi nivel';
    el.artist.value = identity.name || 'Invitado';
    el.difficulty.value = selectedDifficulty || 'Normal';
    var base = officialById(editor.trackId) || OFFICIAL_TRACKS[0];
    el.bpm.value = String(base ? base.bpm : 120);
    renderEditorExisting();
    renderEditorTrackOptions();
    renderEditorGrid();
    renderEditorInfo();
    setEditorTab('create');
    setStatus('Nuevo nivel. Pulsa las flechas para colocar notas.');
  }

  function openEditor() {
    editor.trackId = editor.trackId || (OFFICIAL_TRACKS[0] && OFFICIAL_TRACKS[0].id);
    renderEditorTrackOptions();
    renderEditorExisting();
    var el = editorElements();
    if (!el.title.value) el.title.value = 'Mi nivel';
    if (!el.artist.value) el.artist.value = identity.name || 'Invitado';
    renderEditorGrid();
    renderEditorInfo();
    setEditorTab(editor.editingId ? 'edit' : 'create');
    showView('editor');
  }

  function applyInputMode(mode) {
    var allowed = { arrows: true, wasd: true, dfjk: true, custom: true };
    var selected = allowed[mode] ? mode : 'dfjk';
    inputMode = selected;
    if (selected === 'custom') {
      var keys = [];
      for (var i = 0; i < 4; i += 1) {
        var input = $('custom-key-' + i);
        var value = input ? String(input.value || '').trim().toLowerCase().slice(0, 1) : '';
        keys.push(value || ['d', 'f', 'j', 'k'][i]);
        if (input) input.value = keys[i].toUpperCase();
      }
      customKeys = keys;
    }
    store.settings = store.settings || {};
    store.settings.inputMode = selected;
    if (selected === 'custom') store.settings.customKeys = customKeys.slice();
    saveStore();
    var labels = selected === 'custom'
      ? customKeys.map(function (key) { return key.toUpperCase(); })
      : { arrows: ['←', '↓', '↑', '→'], wasd: ['A', 'S', 'W', 'D'], dfjk: ['D', 'F', 'J', 'K'] }[selected];
    document.querySelectorAll('.input-choice').forEach(function (button) {
      button.classList.toggle('active', button.getAttribute('data-input') === selected);
    });
    $('setup-custom-keys')?.classList.toggle('hidden', selected !== 'custom');
    $('settings-custom-keys')?.classList.toggle('hidden', selected !== 'custom');
    for (var keyIndex = 0; keyIndex < 4; keyIndex += 1) {
      var settingKey = $('settings-key-' + keyIndex);
      if (settingKey) settingKey.value = (customKeys[keyIndex] || ['d', 'f', 'j', 'k'][keyIndex]).toUpperCase();
      var setupKey = $('custom-key-' + keyIndex);
      if (setupKey) setupKey.value = (customKeys[keyIndex] || ['d', 'f', 'j', 'k'][keyIndex]).toUpperCase();
    }
    var hint = $('control-hint');
    if (hint) hint.textContent = 'Controles: ' + labels.join(' ') + ' · Esc pausa';
    var label = $('setup-input-label');
    if (label) label.textContent = selected === 'custom' ? 'PERSONALIZADO · ' + labels.join(' ') : selected.toUpperCase() + ' · ' + (selected === 'arrows' ? 'flechas' : selected === 'wasd' ? 'WASD' : 'configuración clásica');
    var settingsLabel = $('settings-controls-label');
    if (settingsLabel) settingsLabel.textContent = selected === 'custom' ? labels.join(' ') : selected.toUpperCase();
    document.querySelectorAll('.keys .key').forEach(function (element, index) {
      if (labels[index]) element.textContent = labels[index];
    });
  }

  function applyLocalSettings() {
    var settings = store.settings || {};
    audioVolume = typeof settings.audioVolume === 'number' ? settings.audioVolume : 0.8;
    musicVolume = typeof settings.musicVolume === 'number' ? settings.musicVolume : 0.8;
    audioOffset = Number(settings.audioOffset) || 0;
    scrollSpeed = Number(settings.scrollSpeed) || 480;
    showHitZones = settings.showHitZones !== false;
    showEarlyLate = settings.showEarlyLate !== false;
    msPrecision = settings.msPrecision === true;
    reduceMotion = settings.reduceMotion === true;
    colorblind = settings.colorblind || 'none';
    hitsound = settings.hitsound !== false;
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
    document.documentElement.classList.toggle('large-text', settings.largeText === true);
    document.documentElement.classList.toggle('high-contrast', settings.highContrast === true);
    var setRange = function (id, value, suffix) {
      var input = $(id);
      if (input) input.value = String(value);
      var output = $(id + '-value');
      if (output) output.textContent = suffix ? value + suffix : String(value);
    };
    setRange('settings-volume', Math.round(audioVolume * 100), '%');
    setRange('settings-music-volume', Math.round(musicVolume * 100), '%');
    setRange('settings-scroll-speed', scrollSpeed, '');
    setRange('settings-audio-offset', audioOffset, ' ms');
    var setCheck = function (id, value) { var el = $(id); if (el) el.checked = value === true; };
    setCheck('settings-hitsound', hitsound);
    setCheck('settings-show-hit-zones', showHitZones);
    setCheck('settings-show-early-late', showEarlyLate);
    setCheck('settings-ms-precision', msPrecision);
    setCheck('settings-reduce-motion', reduceMotion);
    setCheck('settings-large-text', settings.largeText === true);
    setCheck('settings-high-contrast', settings.highContrast === true);
    setCheck('settings-mute-focus', settings.muteOnFocus !== false);
    var theme = $('settings-theme');
    if (theme) theme.value = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    var color = $('settings-colorblind');
    if (color) color.value = colorblind;
    for (var i = 0; i < 4; i += 1) {
      var keyInput = $('settings-key-' + i);
      if (keyInput) keyInput.value = (customKeys[i] || ['d', 'f', 'j', 'k'][i]).toUpperCase();
      var j1Input = $('settings-j1-key-' + i);
      if (j1Input) {
        var j1Value = (store.settings.j1Keys && store.settings.j1Keys[i]) || ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'][i];
        j1Input.value = { arrowleft: '←', arrowdown: '↓', arrowup: '↑', arrowright: '→' }[j1Value] || String(j1Value).toUpperCase();
      }
      var j2Input = $('settings-j2-key-' + i);
      if (j2Input) j2Input.value = ((store.settings.j2Keys && store.settings.j2Keys[i]) || ['d', 'f', 'j', 'k'][i]).toUpperCase();
    }
    var controlsLabel = $('settings-controls-label');
    if (controlsLabel) controlsLabel.textContent = inputMode === 'custom' ? customKeys.map(function (key) { return key.toUpperCase(); }).join(' ') : inputMode.toUpperCase();
    document.querySelectorAll('[data-setting-input]').forEach(function (button) {
      button.classList.toggle('active', button.getAttribute('data-setting-input') === inputMode);
    });
    $('settings-custom-keys')?.classList.toggle('hidden', inputMode !== 'custom');
  }

  function saveSetting(patch) {
    store.settings = Object.assign({}, store.settings || {}, patch);
    saveStore();
    applyLocalSettings();
  }

  function bind() {
    $('welcome-enter').addEventListener('click', function () { showView('setup'); });
    $('setup-back').addEventListener('click', function () { showView('welcome'); });
    $('setup-continue').addEventListener('click', function () {
      var p1 = ($('setup-player1')?.value || '').trim().slice(0, 24);
      var p2 = ($('setup-player2')?.value || '').trim().slice(0, 24);
      store.settings = store.settings || {};
      store.settings.player1 = p1;
      store.settings.player2 = p2;
      store.settings.setupDone = true;
      if (p1) { identity.name = p1; identity.guest = true; }
      identity.p2 = p2 || ((identity.name || 'Invitado') + ' J2');
      saveStore();
      applyIdentity();
      updateNowPlaying();
      showView('hub');
    });
    $('settings-controls').addEventListener('click', function () { showView('setup'); });
    $('settings-player1')?.addEventListener('change', function (event) {
      var value = String(event.target.value || '').trim().slice(0, 24);
      store.settings = store.settings || {};
      store.settings.player1 = value;
      identity.name = value || 'Invitado';
      saveStore();
      applyIdentity();
    });
    $('settings-player2')?.addEventListener('change', function (event) {
      var value = String(event.target.value || '').trim().slice(0, 24);
      store.settings = store.settings || {};
      store.settings.player2 = value;
      identity.p2 = value || ((identity.name || 'Invitado') + ' J2');
      saveStore();
      applyIdentity();
    });
    document.querySelectorAll('#input-choices .input-choice').forEach(function (button) {
      button.addEventListener('click', function () { applyInputMode(button.getAttribute('data-input')); });
    });
    for (var customIndex = 0; customIndex < 4; customIndex += 1) {
      $('custom-key-' + customIndex)?.addEventListener('change', function () { applyInputMode('custom'); });
    }
    document.querySelectorAll('#editor-note-tools .input-choice').forEach(function (button) {
      button.addEventListener('click', function () {
        editor.type = button.getAttribute('data-note') || 'tap';
        document.querySelectorAll('#editor-note-tools .input-choice').forEach(function (item) { item.classList.toggle('active', item === button); });
      });
    });
    $('hub-settings')?.addEventListener('click', function () { showView('settings'); });
    document.querySelectorAll('.config-tab').forEach(function (button) {
      button.addEventListener('click', function () {
        var tab = button.getAttribute('data-config-tab');
        document.querySelectorAll('.config-tab').forEach(function (item) { item.classList.toggle('active', item === button); });
        document.querySelectorAll('.config-pane').forEach(function (pane) { pane.classList.toggle('active', pane.getAttribute('data-config-pane') === tab); });
        if (tab === 'debug') { updateStats(); if (game && game.notes) { $('debug-notes').textContent = String(game.notes.length); $('debug-chart').textContent = selectedTrack ? selectedTrack.id : '—'; } }
      });
    });
    $('settings-theme')?.addEventListener('change', function (event) { setLocalTheme(event.target.value); saveSetting({ theme: event.target.value }); });
    $('settings-language-button')?.addEventListener('click', openLanguageModal);
    $('settings-volume')?.addEventListener('input', function (event) { saveSetting({ audioVolume: Number(event.target.value) / 100 }); });
    $('settings-music-volume')?.addEventListener('input', function (event) { saveSetting({ musicVolume: Number(event.target.value) / 100 }); });
    $('settings-scroll-speed')?.addEventListener('input', function (event) { saveSetting({ scrollSpeed: Number(event.target.value) }); });
    $('settings-audio-offset')?.addEventListener('input', function (event) { saveSetting({ audioOffset: Number(event.target.value) }); });
    $('settings-hitsound')?.addEventListener('change', function (event) { saveSetting({ hitsound: event.target.checked }); });
    $('settings-mute-focus')?.addEventListener('change', function (event) { saveSetting({ muteOnFocus: event.target.checked }); });
    $('settings-show-hit-zones')?.addEventListener('change', function (event) { saveSetting({ showHitZones: event.target.checked }); });
    $('settings-show-early-late')?.addEventListener('change', function (event) { saveSetting({ showEarlyLate: event.target.checked }); });
    $('settings-ms-precision')?.addEventListener('change', function (event) { saveSetting({ msPrecision: event.target.checked }); });
    $('settings-reduce-motion')?.addEventListener('change', function (event) { saveSetting({ reduceMotion: event.target.checked }); });
    $('settings-large-text')?.addEventListener('change', function (event) { saveSetting({ largeText: event.target.checked }); });
    $('settings-high-contrast')?.addEventListener('change', function (event) { saveSetting({ highContrast: event.target.checked }); });
    $('settings-colorblind')?.addEventListener('change', function (event) { saveSetting({ colorblind: event.target.value }); });
    $('settings-offset-reset')?.addEventListener('click', function () { saveSetting({ audioOffset: 0 }); });
    document.querySelectorAll('[data-setting-input]').forEach(function (button) {
      button.addEventListener('click', function () { applyInputMode(button.getAttribute('data-setting-input')); saveSetting({ inputMode: inputMode, customKeys: customKeys.slice() }); });
    });
    ['settings-key-0', 'settings-key-1', 'settings-key-2', 'settings-key-3'].forEach(function (id, index) {
      $(id)?.addEventListener('change', function (event) {
        var setupInput = $('custom-key-' + index);
        if (setupInput) setupInput.value = event.target.value;
        applyInputMode('custom');
        saveSetting({ inputMode: 'custom', customKeys: customKeys.slice() });
      });
    });
    ['j1', 'j2'].forEach(function (player) {
      ['0', '1', '2', '3'].forEach(function (index) {
        var id = 'settings-' + player + '-key-' + index;
        $(id)?.addEventListener('change', function (event) {
          var values = [];
          for (var k = 0; k < 4; k += 1) {
            var raw = String($('settings-' + player + '-key-' + k)?.value || '').trim().toLowerCase();
            var map = { '←': 'arrowleft', '↓': 'arrowdown', '↑': 'arrowup', '→': 'arrowright' };
            values.push(map[raw] || raw || (player === 'j1' ? ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'][k] : ['d', 'f', 'j', 'k'][k]));
          }
          var patch = {};
          patch[player === 'j1' ? 'j1Keys' : 'j2Keys'] = values;
          saveSetting(patch);
        });
      });
    });
    $('settings-open-tutorial')?.addEventListener('click', function () { showView('setup'); });
    $('settings-export-data')?.addEventListener('click', function () {
      downloadJson({ settings: store.settings, levels: store.levels }, 'muzicmania-local-data.json');
      setStatus('Datos locales exportados.');
    });
    $('hub-isotipo')?.addEventListener('click', registerEasterClick);
    $('hub-profile-card')?.addEventListener('click', function () { openHubPanel('perfil'); });
    $('hub-latest')?.addEventListener('click', function () { openHubPanel('cambios'); });
    $('hub-theme-bottom')?.addEventListener('click', function () {
      setLocalTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
    });
    $('hub-lang-bottom')?.addEventListener('click', function () { openHubPanel('idioma'); });
    document.querySelectorAll('.hub-mode').forEach(function (button) {
      var mode = button.getAttribute('data-hub-mode');
      button.addEventListener('mouseenter', function () { setHubPreview('mode', mode); });
      button.addEventListener('mouseleave', function () { setHubPreview(null, null); });
      button.addEventListener('focus', function () { setHubPreview('mode', mode); });
      button.addEventListener('blur', function () { setHubPreview(null, null); });
      button.addEventListener('click', function () { selectHubMode(mode); });
    });
    document.querySelectorAll('[data-hub-panel]').forEach(function (button) {
      var panel = button.getAttribute('data-hub-panel');
      button.addEventListener('mouseenter', function () { setHubPreview('option', panel); });
      button.addEventListener('mouseleave', function () { setHubPreview(null, null); });
      button.addEventListener('focus', function () { setHubPreview('option', panel); });
      button.addEventListener('blur', function () { setHubPreview(null, null); });
      button.addEventListener('click', function () { openHubPanel(panel); });
    });
    document.querySelectorAll('[data-external]').forEach(function (button) {
      button.addEventListener('click', function () { openExternalUrl(button.getAttribute('data-external')); });
    });
    $('local-modal-close')?.addEventListener('click', closeLocalModal);
    $('local-modal')?.addEventListener('click', function (event) {
      if (event.target === $('local-modal')) closeLocalModal();
    });
    $('solo-back').addEventListener('click', backToHub);
    $('inventory-back').addEventListener('click', function () { showView('hub'); });
    $('settings-back').addEventListener('click', function () { showView('hub'); });
    $('editor-back').addEventListener('click', function () { showView('hub'); });
    $('back-launcher')?.addEventListener('click', reconnectFromLocal);
    $('import-level').addEventListener('click', function () { fileTarget = 'solo'; $('level-file').click(); });
    $('editor-import').addEventListener('click', function () { fileTarget = 'editor'; $('level-file').click(); });
    $('editor-song')?.addEventListener('click', function () { $('song-file').click(); });
    $('export-level').addEventListener('click', exportSelectedLevel);
    $('level-file').addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (fileTarget === 'editor') loadEditorFile(file);
      else importLevelFile(file);
    });
    $('song-file').addEventListener('change', function (event) { importSongFile(event.target.files && event.target.files[0]); });
    $('editor-track').addEventListener('change', function () { editor.trackId = $('editor-track').value; renderEditorGrid(); });
    $('editor-bpm').addEventListener('change', renderEditorGrid);
    $('editor-existing').addEventListener('change', function () {
      var id = $('editor-existing').value;
      if (!id) {
        newEditorLevel();
        return;
      }
      var level = store.levels.filter(function (item) { return item.id === id; })[0];
      if (level) loadEditorLevel(level);
    });
    document.querySelectorAll('.editor-tab').forEach(function (button) {
      button.addEventListener('click', function () { setEditorTab(button.getAttribute('data-editor-tab')); });
    });
    $('editor-new')?.addEventListener('click', newEditorLevel);
    $('editor-info-edit')?.addEventListener('click', function () { setEditorTab('edit'); });
    $('editor-info-export')?.addEventListener('click', exportEditorLevel);
    $('editor-clear').addEventListener('click', function () { editor.notes = []; renderEditorGrid(); setStatus('Editor limpio.'); });
    $('editor-save').addEventListener('click', function () { saveEditorLevel(); });
    $('editor-export').addEventListener('click', exportEditorLevel);
    $('editor-play').addEventListener('click', async function () {
      var level = await saveEditorLevel();
      if (!level) return;
      await rebuildTracks();
      var track = TRACKS.filter(function (item) { return item.id === level.id; })[0];
      if (!track) { setStatus('No se pudo preparar el nivel para jugar.', true); return; }
      selectedTrack = track;
      selectedDifficulty = level.difficulty || 'Normal';
      showView('solo');
      startGame();
    });
    $('editor-track').value = (OFFICIAL_TRACKS[0] && OFFICIAL_TRACKS[0].id) || '';
    $('editor-track').dispatchEvent(new Event('change'));
    $('clear-records').addEventListener('click', function () {
      Object.keys(localStorage).filter(function (key) { return key.indexOf('muzicmania.offline.best.') === 0; }).forEach(function (key) { localStorage.removeItem(key); });
      renderTracks();
      setStatus('Récords locales borrados.');
    });
    $('clear-local').addEventListener('click', async function () {
      if (!window.confirm('¿Borrar todos los niveles, canciones y récords locales? No se puede deshacer.')) return;
      localStorage.removeItem(STORE_KEY);
      try { await clearAudio(); } catch (e) {}
      store = { levels: [], settings: {}, createdAt: Date.now() };
      await rebuildTracks();
      setStatus('Datos locales borrados.');
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !$('local-modal')?.classList.contains('hidden')) closeLocalModal();
    });
    $('net-badge').textContent = 'LOCAL · SIN RED';
  }

  window.MuzicLocalShell = {
    showView: showView,
    stopLocalGame: stopLocalGame,
    getTracks: function () { return TRACKS; },
    getPlayerNames: function () { return { p1: identity.name, p2: identity.p2 }; },
    getControls: function () {
      var settings = store.settings || {};
      return {
        j1: Array.isArray(settings.j1Keys) && settings.j1Keys.length === 4 ? settings.j1Keys.slice() : ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'],
        j2: Array.isArray(settings.j2Keys) && settings.j2Keys.length === 4 ? settings.j2Keys.slice() : ['d', 'f', 'j', 'k'],
      };
    },
    setPlayerNames: function (p1, p2) {
      var first = String(p1 || '').trim().slice(0, 24);
      var second = String(p2 || '').trim().slice(0, 24);
      store.settings = store.settings || {};
      store.settings.player1 = first;
      store.settings.player2 = second;
      identity.name = first || 'Invitado';
      identity.p2 = second || ((identity.name || 'Invitado') + ' J2');
      saveStore();
      applyIdentity();
    },
    get selectedDifficulty() { return selectedDifficulty; },
    set selectedDifficulty(value) { selectedDifficulty = value; },
    refreshTracks: rebuildTracks,
    setStatus: setStatus
  };

  async function boot() {
    loadStore();
    applyLocalLanguage((store.settings && store.settings.language) || '1034');
    const embedded = window.self !== window.top;
    document.documentElement.dataset.embedded = embedded ? 'true' : 'false';
    document.body.classList.toggle('embedded', embedded);
    const queryTheme = new URLSearchParams(location.search).get('theme');
    const storedTheme = (() => { try { return localStorage.getItem('muzic_launcher_theme'); } catch { return null; } })();
    const theme = queryTheme === 'dark' || queryTheme === 'light' ? queryTheme : (storedTheme === 'dark' ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('muzic_launcher_theme', theme); } catch {}
    window.addEventListener('message', (event) => {
      if (event.data?.type !== 'muzic-theme') return;
      const next = event.data.theme === 'dark' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('muzic_launcher_theme', next); } catch {}
    });
    readIdentity();
    if (store.settings && Array.isArray(store.settings.customKeys) && store.settings.customKeys.length === 4) {
      customKeys = store.settings.customKeys.slice();
      for (var storedKey = 0; storedKey < 4; storedKey += 1) {
        if ($('custom-key-' + storedKey)) $('custom-key-' + storedKey).value = customKeys[storedKey].toUpperCase();
        if ($('settings-key-' + storedKey)) $('settings-key-' + storedKey).value = customKeys[storedKey].toUpperCase();
      }
    }
    applyIdentity();
    bind();
    renderEaster();
    applyInputMode((store.settings && store.settings.inputMode) || 'dfjk');
    applyLocalSettings();
    await rebuildTracks();
    updateNowPlaying();
    if (store.settings && store.settings.setupDone) showView('hub');
    else showView('welcome');
    if (!store.levels.length) setStatus('Modo local listo. Puedes cargar un nivel JSON o una canción desde “Modo local”.');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
