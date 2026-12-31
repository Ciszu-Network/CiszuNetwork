/* MuzicMania Offline · shell local.
 * Hub, Modo Solo, Versus 1v1 local, ajustes, idiomas reales (4 variantes),
 * niveles importados/exportados y almacenamiento persistente.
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

  /* ── Idiomas reales de MuzicMania (4 variantes) ─────────── */
  var LOCAL_LANGUAGES = [
    { code: 'es-latam', label: 'Español (Latinoamérica)', short: 'ES', flag: 'mx.svg', base: 'es' },
    { code: 'es-es', label: 'Español (España)', short: 'ES', flag: 'es.svg', base: 'es' },
    { code: 'en-us', label: 'English (US)', short: 'EN', flag: 'us.svg', base: 'en' },
    { code: 'en-uk', label: 'English (UK)', short: 'EN', flag: 'gb.svg', base: 'en' }
  ];

  var I18N = {
    es: {
      'top.net': 'LOCAL · SIN RED',
      'top.reconnect': 'Intentar reconectar',
      'top.closeTitle': 'Cerrar',
      'modal.close': 'Cerrar',
      'footer.left': '© 2024-2027 Ciszu Network · MuzicMania Offline',
      'footer.right': 'Datos locales · Sin conexión',

      'welcome.kicker': 'SESIÓN LOCAL · MODO OFFLINE',
      'welcome.title': 'Juega sin conexión.',
      'welcome.titleSpan': 'Todo queda en tu equipo.',
      'welcome.sub': 'Pistas oficiales, tus niveles importados y 1 vs 1 local. Sin cuenta y sin enviar datos a ningún servidor.',
      'welcome.start': 'Empezar',
      'welcome.guestSmall': 'Sesión local permanente en este equipo',
      'welcome.copyright': '© 2024-2027 CISZU NETWORK · MUZICMANIA · HECHO POR CISZUKO ANTONY',

      'setup.back': '← Inicio',
      'setup.kicker': 'PREPARACIÓN LOCAL',
      'setup.title': 'Configura tu sesión',
      'setup.guestKicker': 'INVITADO',
      'setup.guestTitle': 'Jugador local',
      'setup.guestSub': 'No hay cuenta ni inicio de sesión. En este modo eres un invitado y todos los datos quedan en este equipo.',
      'setup.player1': 'Jugador 1',
      'setup.player1Ph': 'Invitado',
      'setup.player2': 'Jugador 2 · 1v1',
      'setup.player2Ph': 'Invitado J2',
      'setup.namesHint': 'Estos nombres se guardan solo en este equipo y se usan en el hub y en el 1 vs 1 local.',
      'setup.keyboardKicker': 'TECLADO',
      'setup.controlsTitle': 'Controles',
      'setup.controlsSub': 'Elige cómo quieres jugar. Puedes cambiarlo después desde Configuración.',
      'setup.custom': 'Personalizado',
      'setup.lane1': 'Carril 1',
      'setup.lane2': 'Carril 2',
      'setup.lane3': 'Carril 3',
      'setup.lane4': 'Carril 4',
      'setup.noteStrong': 'Modo offline:',
      'setup.noteText': 'sin internet y sin funciones online. Los récords locales son distintos de los online. Si borras los datos locales, se pierden.',
      'setup.continue': 'Entrar al hub local',

      'hub.modesTitle': 'MODOS',
      'hub.local': 'LOCAL',
      'hub.modeHistoria': 'HISTORIA',
      'hub.modeHistoriaSub': 'Próximamente',
      'hub.badgeSoon': 'PRONTO',
      'hub.modeSolo': 'MODO SOLO',
      'hub.modeSoloSub': 'Partidas individuales',
      'hub.modeMulti': 'MULTIJUGADOR',
      'hub.modeMultiSub': '1 vs 1 local',
      'hub.modeMultiBadge': 'LOCAL',
      'hub.explore': 'EXPLORAR',
      'hub.optAyuda': 'AYUDA',
      'hub.optInfo': 'INFO',
      'hub.optCreditos': 'CRÉDITOS',
      'hub.optLeaderboard': 'LEADERBOARD',
      'hub.optForum': 'FORUM',
      'hub.optRedes': 'REDES',
      'hub.optCambios': 'CAMBIOS',
      'hub.optConfig': 'CONFIG',
      'hub.sideFootTitle': 'Modo offline',
      'hub.sideFootSub': 'Datos guardados solo en este equipo',
      'hub.profileTag': 'LOCAL',
      'hub.statLevels': 'Niveles',
      'hub.statSongs': 'Canciones',
      'hub.statTracks': 'Pistas',
      'hub.prompt': 'Selecciona un modo',
      'hub.guestNote': 'Sesión local · sin cuenta online',
      'hub.nowPlaying': 'AHORA SONANDO',
      'hub.nowPlayingSub': 'MuzicMania · local',
      'hub.copyHtml': '© 2024-2027 <strong>CISZU NETWORK</strong> Y MUZICMANIA · HECHO POR <strong>CISZUKO ANTONY</strong>',
      'hub.quickstatsAria': 'Datos locales',
      'hub.easter': 'EASTER EGG',
      'hub.catMode': 'MODO GATO',
      'hub.catOn': '😺 ACTIVADO',
      'hub.catDone': '✨ COMPLETADO',
      'hub.historySoon': 'Historia estará disponible próximamente.',
      'hub.themeButtonTitle': 'Tema',
      'hub.langButtonTitle': 'Idioma',

      'solo.back': '← Hub',
      'solo.kicker': 'MODO SOLO · 1 JUGADOR',
      'solo.title': 'Elige una pista',
      'solo.sub': 'Pistas oficiales de MuzicMania y tus niveles importados. Los récords son locales y no se envían a ningún servidor.',
      'solo.difficulty': 'DIFICULTAD',
      'solo.searchPh': 'Buscar pistas…',
      'solo.filterDiff': 'Dificultad',
      'solo.filterComplexity': 'Complejidad',
      'solo.filterOrigin': 'Origen',
      'solo.filterAll': 'Todas',
      'solo.originAll': 'Todos',
      'solo.originOfficial': 'Oficiales',
      'solo.originLocal': 'Locales',
      'solo.sortLabel': 'Ordenar por',
      'solo.sortDefault': 'Por defecto',
      'solo.sortName': 'Nombre',
      'solo.sortBpm': 'BPM',
      'solo.sortDuration': 'Duración',
      'solo.sortBest': 'Mejor puntaje',
      'solo.sortDifficulty': 'Dificultad',
      'solo.import': 'Importar nivel',
      'solo.export': 'Exportar nivel',
      'solo.play': 'Jugar',
      'solo.empty': 'No hay pistas que coincidan con tu búsqueda.',
      'solo.best': 'Mejor local',
      'solo.official': 'OFICIAL',
      'solo.local': 'LOCAL',
      'solo.noAudio': 'Sin audio',
      'solo.controlsHint': 'Controles: {keys} · Esc pausa',

      'diff.easy': 'Fácil',
      'diff.normal': 'Normal',
      'diff.hard': 'Difícil',
      'diff.expert': 'Experto',
      'complexity.easy': 'Fácil',
      'complexity.normal': 'Normal',
      'complexity.hard': 'Difícil',

      'versus.back': '← Hub',
      'versus.kicker': 'MODO LOCAL · VERSUS 1v1',
      'versus.title': 'Duelo local',
      'versus.sub': 'Dos jugadores en el mismo equipo. J1 y J2 comparten teclado y pantalla. Sin salas, sin internet y sin rankings online.',
      'versus.tab1v1': '1 vs 1',
      'versus.tabOnline': 'Online',
      'versus.j1Role': 'Jugador 1',
      'versus.j2Role': 'Jugador 2',
      'versus.difficulty': 'DIFICULTAD',
      'versus.import': 'Importar nivel',
      'versus.start': 'Empezar 1 vs 1',
      'versus.controlsHint': 'J1: {j1} · J2: {j2} · Esc pausa',
      'versus.empty': 'No hay pistas locales disponibles.',
      'versus.onlineSoon': 'El multijugador online se abre desde la web oficial.',
      'versus.statusImported': 'Nivel importado. Ya está disponible en Versus.',

      'vs.score': 'Partitura',
      'vs.combo': 'Combo',
      'vs.accuracy': 'Precisión',
      'vs.maxCombo': 'Max combo',
      'vs.misses': 'Fallos',
      'vs.pause': 'Pausa',
      'vs.exit': 'Salir',
      'vs.restart': 'Reiniciar',
      'vs.rematch': 'Revancha',
      'vs.chooseTrack': 'Elegir pista',
      'vs.hub': 'Hub',
      'vs.pausedHint': 'La música y el chart están detenidos. Pulsa Escape o Reanudar para continuar.',
      'vs.winner': '¡Gana {name}!',
      'vs.draw': '¡Empate!',
      'vs.winnerGeneric': 'Ganador',
      'vs.resultsTitle': 'Resultado',
      'vs.notes': 'Notas',
      'vs.life': 'Vida',
      'vs.starting': 'Preparando duelo…',
      'vs.audioError': 'No se pudo reproducir el audio de la pista.',
      'vs.imported': 'Nivel importado: {title}',

      'hud.score': 'PARTITURA',
      'hud.combo': 'COMBO',
      'hud.maxCombo': 'MAX COMBO',
      'hud.kps': 'KPS',
      'hud.misses': 'FALLOS',
      'hud.accuracy': 'PRECISIÓN',
      'hud.nowPlaying': 'AHORA SONANDO',
      'hud.tempo': 'Tempo',
      'hud.pauseAria': 'Pausa',

      'game.kicker': 'PARTIDA EN PAUSA',
      'game.paused': 'PAUSA',
      'game.pausedHint': 'La música y el chart están detenidos. Pulsa Escape o Reanudar para continuar.',
      'game.resume': 'REANUDAR',
      'game.restart': 'REINTENTAR',
      'game.configure': 'CONFIGURAR',
      'game.abort': 'ABORTAR',
      'game.resumeHint': 'Cuenta atrás de 3 segundos al reanudar',
      'game.go': '¡YA!',
      'game.score': 'Partitura',
      'game.accuracy': 'Precisión',
      'game.combo': 'Combo',
      'game.misses': 'Fallos',
      'game.life': 'Vida',
      'game.configTitle': 'Ajustes rápidos',
      'game.musicVolume': 'Volumen de música',
      'game.scrollSpeed': 'Velocidad de scroll',
      'game.audioOffset': 'Offset de audio',

      'results.newBest': '¡Nuevo récord local!',
      'results.grade': 'Rango',
      'results.score': 'Partitura',
      'results.accuracy': 'Precisión',
      'results.maxCombo': 'Max combo',
      'results.misses': 'Fallos',
      'results.kps': 'KPS',
      'results.notes': 'Notas',
      'results.retry': 'Repetir',
      'results.back': 'Lista de pistas',

      'grade.s': 'SOBRESALIENTE',
      'grade.a': 'EXCELENTE',
      'grade.b': 'BUENA',
      'grade.c': 'ACEPTABLE',
      'grade.d': 'MEJORABLE',

      'settings.back': '← Hub',
      'settings.kicker': 'CONFIGURACIÓN',
      'settings.title': 'Opciones de MuzicMania',
      'settings.tabs.general': 'General',
      'settings.tabs.audio': 'Audio',
      'settings.tabs.controls': 'Controles',
      'settings.tabs.visuals': 'Visuales',
      'settings.tabs.offset': 'Offset',
      'settings.tabs.accessibility': 'Accesibilidad',
      'settings.tabs.debug': 'Debug',
      'settings.general.sub': 'Datos de la sesión local y preferencias base.',
      'settings.storage': 'Almacenamiento',
      'settings.storageValue': 'Local (este equipo)',
      'settings.localLevels': 'Niveles locales',
      'settings.localSongs': 'Canciones locales',
      'settings.network': 'Red',
      'settings.networkValue': 'No requerida',
      'settings.account': 'Cuenta',
      'settings.accountValue': 'Invitado local',
      'settings.player1': 'Jugador 1',
      'settings.player2': 'Jugador 2 · 1v1',
      'settings.controls': 'Controles',
      'settings.theme': 'Tema',
      'settings.themeLight': 'Hymn Chant (claro)',
      'settings.themeDark': 'Chanson Dirge (oscuro)',
      'settings.language': 'Idioma',
      'settings.controlsTutorial': 'Tutorial de controles',
      'settings.audio.sub': 'Volumen, sonidos y compensación de latencia local.',
      'settings.audio.volume': 'Volumen general',
      'settings.audio.musicVolume': 'Volumen de música',
      'settings.audio.hitsound': 'Sonidos de acierto',
      'settings.audio.muteFocus': 'Silenciar al perder foco',
      'settings.controls.sub': 'Los mismos modos de la web, incluido personalizado.',
      'settings.controls.j1': 'Controles J1 · 1 vs 1',
      'settings.controls.j2': 'Controles J2 · 1 vs 1',
      'settings.controls.openTutorial': 'Abrir tutorial de controles',
      'settings.visuals.sub': 'Ajustes de lectura del chart y efectos.',
      'settings.visuals.hitZones': 'Mostrar zonas de golpe',
      'settings.visuals.earlyLate': 'Mostrar EARLY / LATE',
      'settings.visuals.ms': 'Precisión en milisegundos',
      'settings.visuals.scroll': 'Velocidad de scroll',
      'settings.visuals.colorblind': 'Colores para daltonismo',
      'settings.colorblind.none': 'Normal',
      'settings.offset.sub': 'Compensa el retraso de audio/vídeo del equipo.',
      'settings.offset.audio': 'Offset de audio',
      'settings.offset.reset': 'Restablecer a 0',
      'settings.accessibility.sub': 'Opciones para reducir movimiento y mejorar la lectura.',
      'settings.accessibility.reduceMotion': 'Reducir movimiento',
      'settings.accessibility.largeText': 'Texto grande',
      'settings.accessibility.highContrast': 'Alto contraste de carriles',
      'settings.debug.sub': 'Información local del motor. No requiere internet.',
      'debug.motor': 'MOTOR',
      'debug.motorValue': 'Canvas 2D local',
      'debug.notes': 'NOTAS',
      'debug.storage': 'ALMACENAMIENTO',
      'debug.version': 'VERSIÓN',
      'debug.export': 'Exportar datos locales',
      'debug.clearRecords': 'Borrar récords locales',
      'debug.clearLocal': 'Borrar todos los datos locales',

      'input.labelCustom': 'PERSONALIZADO · {keys}',
      'input.labelArrows': '{mode} · flechas',
      'input.labelWasd': '{mode} · WASD',
      'input.labelDfjk': '{mode} · configuración clásica',

      'status.saveFail': 'No se pudieron guardar los datos locales. Revisa el espacio del equipo.',
      'status.levelImported': 'Nivel local cargado: {title}',
      'status.levelImportError': 'No se pudo cargar el nivel: {message}',
      'status.exported': 'Nivel exportado. El archivo se guardó en tu equipo.',
      'status.recordsCleared': 'Récords locales borrados.',
      'status.dataExported': 'Datos locales exportados.',
      'status.clearConfirm': '¿Borrar todos los niveles, canciones y récords locales? No se puede deshacer.',
      'status.localDataCleared': 'Datos locales borrados.',
      'status.localReady': 'Modo local listo. Puedes importar un nivel JSON desde Modo Solo o Versus.',
      'status.reconnectUnavailable': 'El servicio online no está disponible ahora mismo ({status}). Sigue en modo local.',
      'status.reconnectNoService': 'Sin conexión con el servicio online.',
      'status.reconnectFailed': 'No se pudo comprobar la conexión. Sigue en modo local.',
      'status.reconnectFailedShort': 'No se pudo comprobar la conexión.',
      'status.openingOnline': 'Abriendo el servicio online en el navegador...',
      'status.levelTooBig': 'El nivel supera el límite de {max} notas.',

      'help.kicker': 'AYUDA LOCAL',
      'help.title': 'Cómo jugar sin conexión',
      'help.controlsH': 'Controles',
      'help.controls1': 'Usa <code>D F J K</code> o <code>← ↓ ↑ →</code> para las notas.',
      'help.controls2': '<code>Esc</code> pausa o sale de la partida.',
      'help.controls3': 'En 1 vs 1: J1 usa sus controles (por defecto flechas) y J2 los suyos (por defecto D F J K).',
      'help.levelsH': 'Niveles y canciones',
      'help.levelsP': 'Desde <strong>Modo solo</strong> o <strong>Versus 1v1</strong> puedes importar un nivel JSON (<code>.melodevyl.json</code>, <code>.chart.json</code> o formato local). También puedes exportar la pista seleccionada. Todo queda en este equipo, dentro de IndexedDB y localStorage.',
      'help.offlineH': 'Sin conexión',
      'help.offlineP': 'El ranking online, el foro y las salas online no están disponibles. Los récords locales son independientes de los online.',

      'info.kicker': 'ACERCA DE',
      'info.title': 'MuzicMania Local',
      'info.p1': 'Shell offline de MuzicMania para jugar sin internet. Reutiliza el motor de la web y guarda niveles, canciones, récords y ajustes en el equipo.',
      'info.privacyH': 'Privacidad',
      'info.privacyP': 'No se envía nada a ningún servidor mientras juegas en local. La telemetría del launcher se controla desde sus Opciones y puede desactivarse.',
      'info.versionH': 'Versión',
      'info.versionP': 'Launcher y motor local comparten la versión instalada de MuzicMania.',

      'credits.kicker': 'CRÉDITOS',
      'credits.title': 'Hecho por Ciszu Network',
      'credits.p1': 'Dirección, diseño y desarrollo: <strong>Ciszuko Antony</strong>.',
      'credits.p2': 'MuzicMania forma parte del ecosistema Ciszu Network. Motor rítmico y modo 1 vs 1 pensados para funcionar incluso sin conexión.',
      'credits.thanksH': 'Agradecimientos',
      'credits.thanksP': 'A la comunidad de MuzicMania y a todos los que prueban los niveles locales.',

      'social.kicker': 'COMUNIDAD',
      'social.title': 'Redes oficiales',
      'social.p': 'Estos enlaces necesitan conexión y se abren fuera del modo local.',
      'social.discordSub': 'Comunidad',
      'social.youtubeSub': 'Vídeos',
      'social.xSub': 'Noticias',
      'social.whatsappSub': 'Soporte',
      'social.githubSub': 'Código',

      'changelog.kicker': 'CAMBIOS',
      'changelog.title': 'Novedades del modo local',
      'changelog.li1': 'Hub simplificado: Modo Solo y Versus 1v1 local, sin secciones que requieran online.',
      'changelog.li2': 'Importación de niveles .melodevyl.json, .chart.json y formato local en Solo y Versus.',
      'changelog.li3': 'Las 16 pistas oficiales con sus charts reales por complejidad.',
      'changelog.li4': 'Cuatro variantes de idioma (español LATAM/España e inglés EE. UU./Reino Unido) aplicadas al instante.',
      'changelog.li5': 'Pausa con cuenta atrás, volumen maestro del launcher y HUD renovado.',
      'changelog.webNote': 'El historial completo está en la web oficial.',
      'changelog.open': 'Abrir changelog',
      'changelog.web': 'Web',
      'changelog.loading': 'Cargando el changelog oficial…',
      'changelog.empty': 'No se pudo cargar el changelog ahora mismo. Puedes abrir el historial completo en la web.',
      'changelog.openFull': 'Abrir changelog completo en la web',
      'changelog.view': 'Ver entrada completa',
      'changelog.defaultTitle': 'Actualización',

      'leaderboard.kicker': 'RANKING',
      'leaderboard.title': 'Ranking online',
      'leaderboard.p': 'El ranking global requiere conexión y una cuenta CISZU ID. En modo local solo existen récords guardados en este equipo.',
      'leaderboard.open': 'Abrir ranking online',
      'leaderboard.requiresNet': 'Requiere red',

      'forum.kicker': 'FORO',
      'forum.title': 'Foro de la comunidad',
      'forum.p': 'El foro es una función online. Puedes abrirlo en la web cuando tengas conexión.',
      'forum.open': 'Abrir foro',
      'forum.requiresNet': 'Requiere red',

      'profile.kicker': 'PERFIL LOCAL',
      'profile.guestKind': 'Invitado local con numeración persistente.',
      'profile.accountKind': 'Sesión de cuenta en este equipo.',
      'profile.settings': 'Configuración',
      'profile.reconnect': 'Intentar reconectar',

      'language.kicker': 'IDIOMA',
      'language.title': 'Elige tu idioma',
      'language.desc': 'MuzicMania admite cuatro variantes: español (Latinoamérica y España) e inglés (EE. UU. y Reino Unido). El cambio se aplica al instante.',
      'language.panelTitle': 'Idioma del shell local',
      'language.panelP': 'Puedes cambiar el idioma en cualquier momento desde el botón de idioma del hub o desde Configuración > General.',

      'preview.historia.desc': 'Sumérgete en la historia de MuzicMania. Descubre secretos, desbloquea canciones y avanza por capítulos.',
      'preview.chapters': 'CAPÍTULOS',
      'preview.tbd': 'Sin definir',
      'preview.secrets': 'SECRETOS',
      'preview.toDiscover': 'Por descubrir',
      'preview.canon': 'CANON',
      'preview.mainStory': 'Historia principal',
      'preview.solo.desc': 'Demuestra tu habilidad rítmica en partidas individuales. Elige entre 4 dificultades y completa cada canción al ritmo perfecto.',
      'preview.estilo': 'ESTILO',
      'preview.individual': 'Individual',
      'preview.tracks': 'PISTAS',
      'preview.tracksValue': '16 oficiales + locales',
      'preview.difficulties': 'DIFICULTADES',
      'preview.difficultiesValue': 'Acoustics · Tuning · Chorus · Symphony',
      'preview.multi.desc': 'Compite en el mismo equipo contra otro jugador. 1 vs 1 local con J1 y J2, sin salas ni internet.',
      'preview.competitive': 'Competitivo',
      'preview.modes': 'MODOS',
      'preview.modesLocal': '1v1 local',
      'preview.status': 'ESTADO',
      'preview.local': 'LOCAL',
      'preview.optAyuda.desc': 'Guía de controles, puntuación y mecánicas del juego.',
      'preview.optInfo.desc': 'Información general sobre MuzicMania.',
      'preview.optCreditos.desc': 'Conoce al equipo detrás de MuzicMania.',
      'preview.optLeaderboard.desc': 'Clasificación global de los mejores jugadores.',
      'preview.optForum.desc': 'Comunidad, discusiones y contenido del equipo.',
      'preview.optRedes.desc': 'Síguenos en todas las plataformas.',
      'preview.optCambios.desc': 'Últimas actualizaciones y cambios del juego.',
      'preview.optConfig.title': 'CONFIGURACIÓN',
      'preview.optConfig.desc': 'Ajusta la configuración del juego, audio, controles y apariencia.'
    },
    en: {
      'top.net': 'LOCAL · NO NETWORK',
      'top.reconnect': 'Try to reconnect',
      'top.closeTitle': 'Close',
      'modal.close': 'Close',
      'footer.left': '© 2024-2027 Ciszu Network · MuzicMania Offline',
      'footer.right': 'Local data · Offline',

      'welcome.kicker': 'LOCAL SESSION · OFFLINE MODE',
      'welcome.title': 'Play offline.',
      'welcome.titleSpan': 'Everything stays on your device.',
      'welcome.sub': 'Official tracks, your imported levels and local 1v1. No account and no data sent to any server.',
      'welcome.start': 'Start',
      'welcome.guestSmall': 'Permanent local session on this device',
      'welcome.copyright': '© 2024-2027 CISZU NETWORK · MUZICMANIA · MADE BY CISZUKO ANTONY',

      'setup.back': '← Home',
      'setup.kicker': 'LOCAL SETUP',
      'setup.title': 'Set up your session',
      'setup.guestKicker': 'GUEST',
      'setup.guestTitle': 'Local player',
      'setup.guestSub': 'No account or sign-in. In this mode you are a guest and all data stays on this device.',
      'setup.player1': 'Player 1',
      'setup.player1Ph': 'Guest',
      'setup.player2': 'Player 2 · 1v1',
      'setup.player2Ph': 'Guest P2',
      'setup.namesHint': 'These names are saved only on this device and used in the hub and local 1v1.',
      'setup.keyboardKicker': 'KEYBOARD',
      'setup.controlsTitle': 'Controls',
      'setup.controlsSub': 'Choose how you want to play. You can change it later in Settings.',
      'setup.custom': 'Custom',
      'setup.lane1': 'Lane 1',
      'setup.lane2': 'Lane 2',
      'setup.lane3': 'Lane 3',
      'setup.lane4': 'Lane 4',
      'setup.noteStrong': 'Offline mode:',
      'setup.noteText': 'no internet and no online features. Local records are separate from online ones. If you clear local data, they are lost.',
      'setup.continue': 'Enter local hub',

      'hub.modesTitle': 'MODES',
      'hub.local': 'LOCAL',
      'hub.modeHistoria': 'STORY',
      'hub.modeHistoriaSub': 'Coming soon',
      'hub.badgeSoon': 'SOON',
      'hub.modeSolo': 'SOLO MODE',
      'hub.modeSoloSub': 'Single-player runs',
      'hub.modeMulti': 'MULTIPLAYER',
      'hub.modeMultiSub': 'Local 1v1',
      'hub.modeMultiBadge': 'LOCAL',
      'hub.explore': 'EXPLORE',
      'hub.optAyuda': 'HELP',
      'hub.optInfo': 'INFO',
      'hub.optCreditos': 'CREDITS',
      'hub.optLeaderboard': 'LEADERBOARD',
      'hub.optForum': 'FORUM',
      'hub.optRedes': 'SOCIAL',
      'hub.optCambios': 'CHANGELOG',
      'hub.optConfig': 'CONFIG',
      'hub.sideFootTitle': 'Offline mode',
      'hub.sideFootSub': 'Data saved only on this device',
      'hub.profileTag': 'LOCAL',
      'hub.statLevels': 'Levels',
      'hub.statSongs': 'Songs',
      'hub.statTracks': 'Tracks',
      'hub.prompt': 'Select a mode',
      'hub.guestNote': 'Local session · no online account',
      'hub.nowPlaying': 'NOW PLAYING',
      'hub.nowPlayingSub': 'MuzicMania · local',
      'hub.copyHtml': '© 2024-2027 <strong>CISZU NETWORK</strong> AND MUZICMANIA · MADE BY <strong>CISZUKO ANTONY</strong>',
      'hub.quickstatsAria': 'Local data',
      'hub.easter': 'EASTER EGG',
      'hub.catMode': 'CAT MODE',
      'hub.catOn': '😺 ON',
      'hub.catDone': '✨ COMPLETE',
      'hub.historySoon': 'Story mode is coming soon.',
      'hub.themeButtonTitle': 'Theme',
      'hub.langButtonTitle': 'Language',

      'solo.back': '← Hub',
      'solo.kicker': 'SOLO MODE · 1 PLAYER',
      'solo.title': 'Choose a track',
      'solo.sub': 'Official MuzicMania tracks and your imported levels. Records are local and never sent to any server.',
      'solo.difficulty': 'DIFFICULTY',
      'solo.searchPh': 'Search tracks…',
      'solo.filterDiff': 'Difficulty',
      'solo.filterComplexity': 'Complexity',
      'solo.filterOrigin': 'Origin',
      'solo.filterAll': 'All',
      'solo.originAll': 'All',
      'solo.originOfficial': 'Official',
      'solo.originLocal': 'Local',
      'solo.sortLabel': 'Sort by',
      'solo.sortDefault': 'Default',
      'solo.sortName': 'Name',
      'solo.sortBpm': 'BPM',
      'solo.sortDuration': 'Duration',
      'solo.sortBest': 'Best score',
      'solo.sortDifficulty': 'Difficulty',
      'solo.import': 'Import level',
      'solo.export': 'Export level',
      'solo.play': 'Play',
      'solo.empty': 'No tracks match your search.',
      'solo.best': 'Local best',
      'solo.official': 'OFFICIAL',
      'solo.local': 'LOCAL',
      'solo.noAudio': 'No audio',
      'solo.controlsHint': 'Controls: {keys} · Esc pause',

      'diff.easy': 'Easy',
      'diff.normal': 'Normal',
      'diff.hard': 'Hard',
      'diff.expert': 'Expert',
      'complexity.easy': 'Easy',
      'complexity.normal': 'Normal',
      'complexity.hard': 'Hard',

      'versus.back': '← Hub',
      'versus.kicker': 'LOCAL MODE · VERSUS 1v1',
      'versus.title': 'Local duel',
      'versus.sub': 'Two players on the same device. J1 and J2 share keyboard and screen. No rooms, no internet and no online rankings.',
      'versus.tab1v1': '1 vs 1',
      'versus.tabOnline': 'Online',
      'versus.j1Role': 'Player 1',
      'versus.j2Role': 'Player 2',
      'versus.difficulty': 'DIFFICULTY',
      'versus.import': 'Import level',
      'versus.start': 'Start 1v1',
      'versus.controlsHint': 'J1: {j1} · J2: {j2} · Esc pause',
      'versus.empty': 'No local tracks available.',
      'versus.onlineSoon': 'Online multiplayer opens from the official website.',
      'versus.statusImported': 'Level imported. It is now available in Versus.',

      'vs.score': 'Score',
      'vs.combo': 'Combo',
      'vs.accuracy': 'Accuracy',
      'vs.maxCombo': 'Max combo',
      'vs.misses': 'Misses',
      'vs.pause': 'Pause',
      'vs.exit': 'Exit',
      'vs.restart': 'Restart',
      'vs.rematch': 'Rematch',
      'vs.chooseTrack': 'Choose track',
      'vs.hub': 'Hub',
      'vs.pausedHint': 'Music and chart are paused. Press Escape or Resume to continue.',
      'vs.winner': '{name} wins!',
      'vs.draw': 'Draw!',
      'vs.winnerGeneric': 'Winner',
      'vs.resultsTitle': 'Results',
      'vs.notes': 'Notes',
      'vs.life': 'Life',
      'vs.starting': 'Preparing duel…',
      'vs.audioError': 'Could not play the track audio.',
      'vs.imported': 'Level imported: {title}',

      'hud.score': 'SCORE',
      'hud.combo': 'COMBO',
      'hud.maxCombo': 'MAX COMBO',
      'hud.kps': 'KPS',
      'hud.misses': 'MISSES',
      'hud.accuracy': 'ACCURACY',
      'hud.nowPlaying': 'NOW PLAYING',
      'hud.tempo': 'Tempo',
      'hud.pauseAria': 'Pause',

      'game.kicker': 'GAME PAUSED',
      'game.paused': 'PAUSED',
      'game.pausedHint': 'Music and chart are paused. Press Escape or Resume to continue.',
      'game.resume': 'RESUME',
      'game.restart': 'RETRY',
      'game.configure': 'CONFIGURE',
      'game.abort': 'ABORT',
      'game.resumeHint': '3-second countdown on resume',
      'game.go': 'GO!',
      'game.score': 'Score',
      'game.accuracy': 'Accuracy',
      'game.combo': 'Combo',
      'game.misses': 'Misses',
      'game.life': 'Life',
      'game.configTitle': 'Quick settings',
      'game.musicVolume': 'Music volume',
      'game.scrollSpeed': 'Scroll speed',
      'game.audioOffset': 'Audio offset',

      'results.newBest': 'New local best!',
      'results.grade': 'Grade',
      'results.score': 'Score',
      'results.accuracy': 'Accuracy',
      'results.maxCombo': 'Max combo',
      'results.misses': 'Misses',
      'results.kps': 'KPS',
      'results.notes': 'Notes',
      'results.retry': 'Retry',
      'results.back': 'Track list',

      'grade.s': 'OUTSTANDING',
      'grade.a': 'EXCELLENT',
      'grade.b': 'GOOD',
      'grade.c': 'ACCEPTABLE',
      'grade.d': 'NEEDS WORK',

      'settings.back': '← Hub',
      'settings.kicker': 'SETTINGS',
      'settings.title': 'MuzicMania options',
      'settings.tabs.general': 'General',
      'settings.tabs.audio': 'Audio',
      'settings.tabs.controls': 'Controls',
      'settings.tabs.visuals': 'Visuals',
      'settings.tabs.offset': 'Offset',
      'settings.tabs.accessibility': 'Accessibility',
      'settings.tabs.debug': 'Debug',
      'settings.general.sub': 'Local session data and base preferences.',
      'settings.storage': 'Storage',
      'settings.storageValue': 'Local (this device)',
      'settings.localLevels': 'Local levels',
      'settings.localSongs': 'Local songs',
      'settings.network': 'Network',
      'settings.networkValue': 'Not required',
      'settings.account': 'Account',
      'settings.accountValue': 'Local guest',
      'settings.player1': 'Player 1',
      'settings.player2': 'Player 2 · 1v1',
      'settings.controls': 'Controls',
      'settings.theme': 'Theme',
      'settings.themeLight': 'Hymn Chant (light)',
      'settings.themeDark': 'Chanson Dirge (dark)',
      'settings.language': 'Language',
      'settings.controlsTutorial': 'Controls tutorial',
      'settings.audio.sub': 'Volume, sounds and local latency compensation.',
      'settings.audio.volume': 'Master volume',
      'settings.audio.musicVolume': 'Music volume',
      'settings.audio.hitsound': 'Hit sounds',
      'settings.audio.muteFocus': 'Mute when losing focus',
      'settings.controls.sub': 'Same modes as the web, including custom.',
      'settings.controls.j1': 'J1 controls · 1v1',
      'settings.controls.j2': 'J2 controls · 1v1',
      'settings.controls.openTutorial': 'Open controls tutorial',
      'settings.visuals.sub': 'Chart readability and effects settings.',
      'settings.visuals.hitZones': 'Show hit zones',
      'settings.visuals.earlyLate': 'Show EARLY / LATE',
      'settings.visuals.ms': 'Millisecond precision',
      'settings.visuals.scroll': 'Scroll speed',
      'settings.visuals.colorblind': 'Colorblind colors',
      'settings.colorblind.none': 'Normal',
      'settings.offset.sub': 'Compensate device audio/video delay.',
      'settings.offset.audio': 'Audio offset',
      'settings.offset.reset': 'Reset to 0',
      'settings.accessibility.sub': 'Options to reduce motion and improve readability.',
      'settings.accessibility.reduceMotion': 'Reduce motion',
      'settings.accessibility.largeText': 'Large text',
      'settings.accessibility.highContrast': 'High-contrast lanes',
      'settings.debug.sub': 'Local engine info. No internet required.',
      'debug.motor': 'ENGINE',
      'debug.motorValue': 'Local Canvas 2D',
      'debug.notes': 'NOTES',
      'debug.storage': 'STORAGE',
      'debug.version': 'VERSION',
      'debug.export': 'Export local data',
      'debug.clearRecords': 'Clear local records',
      'debug.clearLocal': 'Clear all local data',

      'input.labelCustom': 'CUSTOM · {keys}',
      'input.labelArrows': '{mode} · arrows',
      'input.labelWasd': '{mode} · WASD',
      'input.labelDfjk': '{mode} · classic layout',

      'status.saveFail': 'Could not save local data. Check your device storage space.',
      'status.levelImported': 'Local level loaded: {title}',
      'status.levelImportError': 'Could not load level: {message}',
      'status.exported': 'Level exported. The file was saved on your device.',
      'status.recordsCleared': 'Local records cleared.',
      'status.dataExported': 'Local data exported.',
      'status.clearConfirm': 'Delete all local levels, songs and records? This cannot be undone.',
      'status.localDataCleared': 'Local data cleared.',
      'status.localReady': 'Local mode ready. You can import a JSON level from Solo Mode or Versus.',
      'status.reconnectUnavailable': 'The online service is unavailable right now ({status}). Continuing in local mode.',
      'status.reconnectNoService': 'No connection to the online service.',
      'status.reconnectFailed': 'Could not check the connection. Continuing in local mode.',
      'status.reconnectFailedShort': 'Could not check the connection.',
      'status.openingOnline': 'Opening the online service in the browser...',
      'status.levelTooBig': 'The level exceeds the {max} note limit.',

      'help.kicker': 'LOCAL HELP',
      'help.title': 'How to play offline',
      'help.controlsH': 'Controls',
      'help.controls1': 'Use <code>D F J K</code> or <code>← ↓ ↑ →</code> for notes.',
      'help.controls2': '<code>Esc</code> pauses or leaves the run.',
      'help.controls3': 'In 1v1: J1 uses their controls (arrows by default) and J2 theirs (D F J K by default).',
      'help.levelsH': 'Levels and songs',
      'help.levelsP': 'From <strong>Solo mode</strong> or <strong>Versus 1v1</strong> you can import a JSON level (<code>.melodevyl.json</code>, <code>.chart.json</code> or local format). You can also export the selected track. Everything stays on this device, inside IndexedDB and localStorage.',
      'help.offlineH': 'Offline',
      'help.offlineP': 'Online leaderboard, forum and online rooms are unavailable. Local records are independent from online ones.',

      'info.kicker': 'ABOUT',
      'info.title': 'MuzicMania Local',
      'info.p1': 'Offline MuzicMania shell to play without internet. It reuses the web engine and stores levels, songs, records and settings on your device.',
      'info.privacyH': 'Privacy',
      'info.privacyP': 'Nothing is sent to any server while playing locally. Launcher telemetry is controlled from its Options and can be disabled.',
      'info.versionH': 'Version',
      'info.versionP': 'Launcher and local engine share the installed MuzicMania version.',

      'credits.kicker': 'CREDITS',
      'credits.title': 'Made by Ciszu Network',
      'credits.p1': 'Direction, design and development: <strong>Ciszuko Antony</strong>.',
      'credits.p2': 'MuzicMania is part of the Ciszu Network ecosystem. Rhythm engine and 1v1 mode designed to work even offline.',
      'credits.thanksH': 'Thanks',
      'credits.thanksP': 'To the MuzicMania community and everyone testing local levels.',

      'social.kicker': 'COMMUNITY',
      'social.title': 'Official social',
      'social.p': 'These links need connection and open outside local mode.',
      'social.discordSub': 'Community',
      'social.youtubeSub': 'Videos',
      'social.xSub': 'News',
      'social.whatsappSub': 'Support',
      'social.githubSub': 'Code',

      'changelog.kicker': 'CHANGELOG',
      'changelog.title': 'Local mode updates',
      'changelog.li1': 'Simplified hub: Solo Mode and local 1v1 Versus, without online-only sections.',
      'changelog.li2': 'Import .melodevyl.json, .chart.json and local format levels in Solo and Versus.',
      'changelog.li3': 'All 16 official tracks with real charts per complexity.',
      'changelog.li4': 'Four language variants (Spanish LATAM/Spain and English US/UK) applied instantly.',
      'changelog.li5': 'Pause with countdown, launcher master volume and refreshed HUD.',
      'changelog.webNote': 'Full history is on the official website.',
      'changelog.open': 'Open changelog',
      'changelog.web': 'Web',
      'changelog.loading': 'Loading official changelog…',
      'changelog.empty': 'Could not load the changelog right now. You can open the full history on the web.',
      'changelog.openFull': 'Open full changelog on the web',
      'changelog.view': 'View full entry',
      'changelog.defaultTitle': 'Update',

      'leaderboard.kicker': 'LEADERBOARD',
      'leaderboard.title': 'Online leaderboard',
      'leaderboard.p': 'The global leaderboard requires connection and a CISZU ID account. In local mode only records saved on this device exist.',
      'leaderboard.open': 'Open online leaderboard',
      'leaderboard.requiresNet': 'Requires network',

      'forum.kicker': 'FORUM',
      'forum.title': 'Community forum',
      'forum.p': 'The forum is an online feature. You can open it on the web when connected.',
      'forum.open': 'Open forum',
      'forum.requiresNet': 'Requires network',

      'profile.kicker': 'LOCAL PROFILE',
      'profile.guestKind': 'Local guest with persistent numbering.',
      'profile.accountKind': 'Account session on this device.',
      'profile.settings': 'Settings',
      'profile.reconnect': 'Try to reconnect',

      'language.kicker': 'LANGUAGE',
      'language.title': 'Choose your language',
      'language.desc': 'MuzicMania supports four variants: Spanish (Latin America and Spain) and English (US and UK). Changes apply instantly.',
      'language.panelTitle': 'Local shell language',
      'language.panelP': 'You can change the language at any time from the hub language button or Settings > General.',

      'preview.historia.desc': 'Dive into MuzicMania history. Discover secrets, unlock songs and advance through chapters.',
      'preview.chapters': 'CHAPTERS',
      'preview.tbd': 'TBD',
      'preview.secrets': 'SECRETS',
      'preview.toDiscover': 'To discover',
      'preview.canon': 'CANON',
      'preview.mainStory': 'Main story',
      'preview.solo.desc': 'Show off your rhythm skills in single-player runs. Choose among 4 difficulties and complete every song on beat.',
      'preview.estilo': 'STYLE',
      'preview.individual': 'Individual',
      'preview.tracks': 'TRACKS',
      'preview.tracksValue': '16 official + local',
      'preview.difficulties': 'DIFFICULTIES',
      'preview.difficultiesValue': 'Acoustics · Tuning · Chorus · Symphony',
      'preview.multi.desc': 'Compete on the same device against another player. Local 1v1 with J1 and J2, no rooms or internet.',
      'preview.competitive': 'Competitive',
      'preview.modes': 'MODES',
      'preview.modesLocal': 'Local 1v1',
      'preview.status': 'STATUS',
      'preview.local': 'LOCAL',
      'preview.optAyuda.desc': 'Guide to controls, scoring and game mechanics.',
      'preview.optInfo.desc': 'General information about MuzicMania.',
      'preview.optCreditos.desc': 'Meet the team behind MuzicMania.',
      'preview.optLeaderboard.desc': 'Global ranking of the best players.',
      'preview.optForum.desc': 'Community, discussions and team content.',
      'preview.optRedes.desc': 'Follow us on every platform.',
      'preview.optCambios.desc': 'Latest game updates and changes.',
      'preview.optConfig.title': 'SETTINGS',
      'preview.optConfig.desc': 'Adjust game, audio, controls and appearance settings.'
    }
  };
  var REGIONAL_OVERRIDES = {
    'es-es': { 'settings.storageValue': 'Local (este ordenador)' },
    'en-uk': { 'solo.sortBest': 'Best score', 'settings.storageValue': 'Local (this computer)' }
  };

  function normalizeLanguageCode(code) {
    var raw = String(code == null ? '' : code).trim();
    var legacy = { '1034': 'es-latam', '1033': 'en-us', '3082': 'es-es', '2058': 'es-es', '2057': 'en-uk', 'es': 'es-latam', 'en': 'en-us' };
    if (legacy[raw]) return legacy[raw];
    var lower = raw.toLowerCase().replace('_', '-');
    if (lower === 'es-es' || lower === 'es-es-') return 'es-es';
    if (lower.indexOf('es-') === 0) return lower.indexOf('es-es') === 0 ? 'es-es' : 'es-latam';
    if (lower === 'en-gb' || lower === 'en-uk' || lower.indexOf('en-gb') === 0 || lower.indexOf('en-uk') === 0) return 'en-uk';
    if (lower.indexOf('en') === 0) return 'en-us';
    var match = LOCAL_LANGUAGES.filter(function (item) { return item.code === lower; })[0];
    return match ? match.code : 'es-latam';
  }
  function languageInfo(code) {
    var normalized = normalizeLanguageCode(code);
    return LOCAL_LANGUAGES.filter(function (item) { return item.code === normalized; })[0] || LOCAL_LANGUAGES[0];
  }
  function readInitialLanguage() {
    try {
      var parsed = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (parsed && parsed.settings && parsed.settings.language) return normalizeLanguageCode(parsed.settings.language);
    } catch (e) {}
    return 'es-latam';
  }
  var currentLanguageCode = readInitialLanguage();
  function currentDict() {
    var language = languageInfo(currentLanguageCode);
    var base = I18N[language.base] || I18N.es;
    var overrides = REGIONAL_OVERRIDES[language.code] || {};
    return { base: base, overrides: overrides };
  }
  function t(key, vars) {
    var dict = currentDict();
    var value = dict.overrides[key] != null ? dict.overrides[key] : dict.base[key];
    if (value == null) value = I18N.es[key] != null ? I18N.es[key] : key;
    if (vars) {
      value = String(value).replace(/\{(\w+)\}/g, function (match, name) {
        return vars[name] != null ? String(vars[name]) : match;
      });
    }
    return value;
  }
  window.MuzicLocalI18n = {
    t: t,
    get language() { return currentLanguageCode; },
    get base() { return languageInfo(currentLanguageCode).base; },
    normalizeCode: normalizeLanguageCode,
    languages: LOCAL_LANGUAGES
  };
  window.muzicLocalT = t;
  window.muzicLocalLanguages = LOCAL_LANGUAGES;

  function safeParse(value, fallback) {
    try { return JSON.parse(value); } catch (e) { return fallback; }
  }
  var store = { levels: [], settings: {}, createdAt: Date.now() };
  var statusTimer = null;
  var fileTarget = 'solo';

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
      setStatus(t('status.saveFail'), true);
      return false;
    }
  }
  function setStatus(text, error) {
    var elements = [$('local-status'), $('versus-status')];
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
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  // Los audios oficiales viven en ../offline/music desde local/.
  var OFFICIAL_TRACKS = TRACKS.map(function (track) {
    return Object.assign({}, track, { audio: track.audio ? '../' + track.audio : '', kind: 'official' });
  });
  function officialById(id) {
    if (!id) return null;
    return OFFICIAL_TRACKS.filter(function (track) { return track.id === id; })[0] || null;
  }

  function complexityFromDifficultySafe(difficulty) {
    if (typeof complexityFromDifficulty === 'function') return complexityFromDifficulty(difficulty);
    var d = String(difficulty || '').toLowerCase();
    if (d === 'easy') return 'easy';
    if (d === 'normal') return 'normal';
    return 'hard';
  }

  /* ── Importación de niveles ──────────────────────────────── */
  function normalizeNotes(raw) {
    if (!Array.isArray(raw) || raw.length === 0) throw new Error(t('status.levelImportError', { message: 'notes[]' }));
    if (raw.length > MAX_NOTES) throw new Error(t('status.levelTooBig', { max: MAX_NOTES }));
    var maxTime = 0;
    raw.forEach(function (note) {
      var value = note && (note.time != null ? note.time : note.t);
      var time = Number(value);
      if (!isFinite(time) || time < 0) throw new Error('invalid note time');
      maxTime = Math.max(maxTime, time);
    });
    var factor = maxTime > 1000 ? 0.001 : 1;
    var notes = raw.map(function (note) {
      var timeValue = note && (note.time != null ? note.time : note.t);
      var laneValue = note && (note.lane != null ? note.lane : note.column);
      var lane = Number(laneValue);
      if (!isFinite(lane) || lane < 0 || lane > 3) throw new Error('invalid note lane');
      var type = note && (note.type === 'hold' || note.type === 'mine') ? note.type : 'tap';
      var out = {
        time: Math.round(Number(timeValue) * factor * 1000) / 1000,
        lane: Math.round(lane),
        type: type
      };
      if (type === 'hold') {
        var endRaw = note && (note.endTime != null ? note.endTime : (note.end_time != null ? note.end_time : null));
        if (endRaw == null && note && note.duration != null) endRaw = Number(timeValue) + Number(note.duration);
        var endTime = endRaw == null ? out.time + 0.5 : Number(endRaw) * factor;
        out.endTime = Math.round(Math.max(out.time + 0.05, isFinite(endTime) ? endTime : out.time + 0.5) * 1000) / 1000;
      }
      return out;
    }).sort(function (a, b) { return a.time - b.time || a.lane - b.lane; });
    return notes;
  }

  function pickNotesSource(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var wrappers = [raw];
    if (raw.project && typeof raw.project === 'object') wrappers.push(raw.project);
    if (raw.data && typeof raw.data === 'object') wrappers.push(raw.data);
    for (var i = 0; i < wrappers.length; i += 1) {
      var item = wrappers[i];
      if (item.chart && typeof item.chart === 'object' && !Array.isArray(item.chart) && Array.isArray(item.chart.notes)) return item.chart.notes;
      if (Array.isArray(item.chart)) return item.chart;
      if (Array.isArray(item.notes)) return item.notes;
      if (item.chart && typeof item.chart === 'object' && item.chart.data && Array.isArray(item.chart.data.notes)) return item.chart.data.notes;
    }
    return null;
  }

  function normalizeLevel(raw, fallbackTrack) {
    if (!raw || typeof raw !== 'object') throw new Error('invalid level file');
    var source = raw.project && typeof raw.project === 'object' ? raw.project : raw;
    var chartObj = raw.chart && typeof raw.chart === 'object' && !Array.isArray(raw.chart) ? raw.chart : (source.chart && typeof source.chart === 'object' && !Array.isArray(source.chart) ? source.chart : null);
    var rawNotes = pickNotesSource(raw);
    if (!rawNotes) throw new Error('missing notes[]');
    var notes = normalizeNotes(rawNotes);

    var trackCandidates = [
      raw.track_id, source.track_id, raw.trackId, source.trackId,
      raw.chart && raw.chart.trackId, chartObj && chartObj.trackId,
      raw.track && raw.track.id, source.track && source.track.id
    ];
    var trackCandidate = '';
    for (var c = 0; c < trackCandidates.length; c += 1) {
      if (typeof trackCandidates[c] === 'string' && trackCandidates[c].trim()) { trackCandidate = trackCandidates[c].trim(); break; }
    }
    var base = null;
    var trackId = null;
    if (trackCandidate) {
      base = officialById(trackCandidate);
      if (base) trackId = base.id;
    } else if (fallbackTrack) {
      base = fallbackTrack;
      trackId = fallbackTrack.id || null;
    }

    var titleRaw = raw.title != null ? raw.title : (source.title != null ? source.title : (raw.name != null ? raw.name : (base ? base.name : '')));
    var title = String(titleRaw || 'Nivel local').trim().slice(0, 80) || 'Nivel local';
    var artistRaw = raw.artist != null ? raw.artist : (source.artist != null ? source.artist : (base ? base.artist : 'Local'));
    var artist = String(artistRaw || 'Local').trim().slice(0, 80) || 'Local';
    var bpmRaw = raw.bpm != null ? raw.bpm : (source.bpm != null ? source.bpm : (chartObj && chartObj.bpm != null ? chartObj.bpm : (base ? base.bpm : 120)));
    var bpm = Number(bpmRaw);
    if (!isFinite(bpm) || bpm < 40 || bpm > 320) bpm = base ? base.bpm : 120;
    var durationRaw = [
      raw.duration_sec, source.duration_sec, raw.durationSec, source.durationSec,
      raw.duration, source.duration, chartObj && chartObj.durationSec, base ? base.duration : null
    ].filter(function (value) { return value != null && isFinite(Number(value)) && Number(value) > 0; })[0];
    var duration = Number(durationRaw);
    if (!isFinite(duration) || duration <= 0) duration = notes.length ? notes[notes.length - 1].time + 2 : 180;

    var diffRaw = String(raw.difficulty != null ? raw.difficulty : (source.difficulty != null ? source.difficulty : (chartObj && chartObj.difficulty != null ? chartObj.difficulty : (base ? base.difficulty : 'Normal')))).toLowerCase();
    var difficulty = 'Normal';
    if (diffRaw === 'easy') difficulty = 'Easy';
    else if (diffRaw === 'normal') difficulty = 'Normal';
    else if (diffRaw === 'hard') difficulty = 'Hard';
    else if (diffRaw === 'expert') difficulty = 'Expert';
    else if (['Easy', 'Normal', 'Hard', 'Expert'].indexOf(String(raw.difficulty)) >= 0) difficulty = String(raw.difficulty);

    var complexityCandidate = raw.complexity;
    if (complexityCandidate == null) complexityCandidate = source.complexity;
    if (complexityCandidate == null && raw.meta && raw.meta.complexity != null) complexityCandidate = raw.meta.complexity;
    if (complexityCandidate == null && chartObj && chartObj.meta && chartObj.meta.complexity != null) complexityCandidate = chartObj.meta.complexity;
    if (complexityCandidate == null && chartObj && chartObj.complexity != null) complexityCandidate = chartObj.complexity;
    var complexityRaw = String(complexityCandidate == null ? '' : complexityCandidate).toLowerCase();
    var complexity = 'easy';
    if (complexityRaw === 'normal') complexity = 'normal';
    else if (complexityRaw === 'hard' || complexityRaw === 'expert') complexity = 'hard';
    else if (complexityRaw === 'easy') complexity = 'easy';
    else complexity = complexityFromDifficultySafe(difficulty);

    var offsetRaw = raw.chart_offset != null ? raw.chart_offset : (source.chart_offset != null ? source.chart_offset : (chartObj && chartObj.offset != null ? chartObj.offset : (raw.offset != null ? raw.offset : 0)));
    var offset = Number(offsetRaw);
    if (!isFinite(offset)) offset = 0;
    offset = Math.max(-30, Math.min(30, offset));

    var level = {
      id: uid(),
      title: title,
      artist: artist,
      trackId: trackId,
      difficulty: difficulty,
      complexity: complexity,
      bpm: bpm,
      duration: Math.max(5, Math.min(900, duration)),
      offset: offset,
      chart: { formatVersion: '1.0', offset: offset, notes: notes },
      createdAt: Date.now()
    };
    if (raw.audioId) level.audioId = raw.audioId;
    return level;
  }

  async function trackFromLevel(level) {
    var base = level.trackId ? officialById(level.trackId) : null;
    var audioUrl = base ? base.audio : '';
    if (level.audioId) {
      try {
        var blob = await getAudio(level.audioId);
        if (blob) audioUrl = URL.createObjectURL(blob);
      } catch (e) {}
    }
    var complexity = level.complexity || complexityFromDifficultySafe(level.difficulty);
    return {
      id: level.id,
      name: level.title,
      artist: level.artist,
      duration: level.duration,
      bpm: level.bpm,
      color: base ? base.color : '#68cfff',
      audio: audioUrl || '',
      cover: base ? base.cover : '',
      chart: level.chart,
      offset: Number(level.offset != null ? level.offset : (level.chart && level.chart.offset) || 0) || 0,
      complexity: complexity,
      difficulty: level.difficulty || 'Normal',
      trackId: level.trackId || null,
      kind: 'local',
      local: true
    };
  }

  async function rebuildTracks() {
    var previousId = selectedTrack ? selectedTrack.id : null;
    TRACKS.length = 0;
    OFFICIAL_TRACKS.forEach(function (track) { TRACKS.push(Object.assign({}, track)); });
    for (var i = 0; i < store.levels.length; i += 1) {
      var track = await trackFromLevel(store.levels[i]);
      if (track) TRACKS.push(track);
    }
    var found = null;
    if (previousId) found = TRACKS.filter(function (item) { return item.id === previousId; })[0] || null;
    selectedTrack = found || TRACKS[0] || null;
    if (typeof renderTracks === 'function') renderTracks();
    updateStats();
    if (window.MuzicVersus && typeof window.MuzicVersus.refreshLobby === 'function') window.MuzicVersus.refreshLobby();
  }

  function updateStats() {
    var songs = store.levels.filter(function (level) { return level.audioId; }).length;
    if ($('stat-levels')) $('stat-levels').textContent = String(store.levels.length);
    if ($('stat-songs')) $('stat-songs').textContent = String(songs);
    if ($('hub-stat-levels')) $('hub-stat-levels').textContent = String(store.levels.length);
    if ($('hub-stat-songs')) $('hub-stat-songs').textContent = String(songs);
    if ($('hub-stat-official')) $('hub-stat-official').textContent = String(OFFICIAL_TRACKS.length);
    if ($('debug-storage')) $('debug-storage').textContent = (((localStorage.getItem(STORE_KEY) || '').length) / 1024).toFixed(1) + ' KB';
    if ($('debug-chart')) $('debug-chart').textContent = selectedTrack ? selectedTrack.id : '—';
    if ($('debug-notes')) $('debug-notes').textContent = String((store.levels || []).reduce(function (sum, level) { return sum + ((level.chart && level.chart.notes) ? level.chart.notes.length : 0); }, 0));
  }

  /* ── Identidad local ─────────────────────────────────────── */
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
    } catch (e) { return ''; }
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
      if (display) { identity.guest = false; identity.name = display; }
    }
    var avatar = params.get('avatar');
    if (avatar) identity.avatar = safeHttpsUrl(avatar, true);
    if (!display && store.settings && store.settings.player1) identity.name = String(store.settings.player1).slice(0, 24);
    identity.p2 = (store.settings && store.settings.player2)
      ? String(store.settings.player2).slice(0, 24)
      : (identity.name + ' J2');
  }

  function applyIdentity() {
    var name = identity.name || 'Invitado';
    var names = {
      'hub-guest-name': name, 'setup-guest-name': name, 'welcome-guest-name': name,
      'vs-p1-name': name, 'vs-p2-name': identity.p2 || (name + ' J2')
    };
    Object.keys(names).forEach(function (id) { if ($(id)) $(id).textContent = names[id]; });
    if ($('hub-guest-id')) $('hub-guest-id').textContent = '@' + String(identity.name || 'invitado').toLowerCase();
    if ($('setup-player1')) $('setup-player1').value = identity.name === 'Invitado' ? '' : identity.name;
    if ($('setup-player2')) $('setup-player2').value = identity.p2 && identity.p2 !== (name + ' J2') ? identity.p2 : '';
    if ($('settings-player1')) $('settings-player1').value = identity.name === 'Invitado' ? '' : identity.name;
    if ($('settings-player2')) $('settings-player2').value = identity.p2 && identity.p2 !== (name + ' J2') ? identity.p2 : '';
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

  /* ── Utilidades UI ───────────────────────────────────────── */
  // Construye texto enriquecido sin innerHTML: solo reconoce <strong>…</strong>
  // (etiquetas estáticas del diccionario local) y el resto va como nodo de texto.
  function renderTrustedRichText(el, value) {
    var text = String(value == null ? '' : value);
    el.replaceChildren();
    var parts = text.split(/(<strong>[\s\S]*?<\/strong>)/g);
    parts.forEach(function (part) {
      if (!part) return;
      var match = /^<strong>([\s\S]*?)<\/strong>$/.exec(part);
      if (match) {
        var strong = document.createElement('strong');
        strong.textContent = match[1];
        el.appendChild(strong);
      } else {
        el.appendChild(document.createTextNode(part));
      }
    });
  }

  function applyI18n(root) {
    var scope = root || document;
    scope.querySelectorAll('[data-i18n]').forEach(function (el) {
      var key = el.getAttribute('data-i18n');
      el.textContent = t(key);
    });
    scope.querySelectorAll('[data-i18n-html]').forEach(function (el) {
      renderTrustedRichText(el, t(el.getAttribute('data-i18n-html')));
    });
    scope.querySelectorAll('[data-i18n-placeholder]').forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    scope.querySelectorAll('[data-i18n-title]').forEach(function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    scope.querySelectorAll('[data-i18n-aria-label]').forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
    });
  }

  function updateThemeButtonLabel() {
    var theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    var name = theme === 'dark' ? 'Chanson Dirge' : 'Hymn Chant';
    var label = $('hub-theme-label');
    if (label) label.textContent = name;
    var button = $('hub-theme-bottom');
    if (button) button.setAttribute('title', t('hub.themeButtonTitle') + ': ' + name);
    var select = $('settings-theme');
    if (select) select.value = theme;
  }

  function updateLanguageButton() {
    var language = languageInfo(currentLanguageCode);
    if ($('hub-lang-flag')) $('hub-lang-flag').src = '../flags/' + language.flag;
    if ($('hub-lang-label')) $('hub-lang-label').textContent = language.short;
    if ($('settings-language-flag')) $('settings-language-flag').src = '../flags/' + language.flag;
    if ($('settings-language-label')) $('settings-language-label').textContent = language.label;
    var langBtn = $('hub-lang-bottom');
    if (langBtn) langBtn.setAttribute('title', t('hub.langButtonTitle') + ': ' + language.label);
  }

  function inputLabelsForMode(mode) {
    if (mode === 'custom') return customKeys.map(function (key) { return String(key || '').toUpperCase(); });
    if (mode === 'arrows') return ['←', '↓', '↑', '→'];
    if (mode === 'wasd') return ['A', 'S', 'W', 'D'];
    return ['D', 'F', 'J', 'K'];
  }
  function updateInputLabels() {
    var selected = ['arrows', 'wasd', 'dfjk', 'custom'].indexOf(inputMode) >= 0 ? inputMode : 'dfjk';
    var labels = inputLabelsForMode(selected);
    var hint = $('control-hint');
    if (hint) hint.textContent = t('solo.controlsHint', { keys: labels.join(' ') });
    var label = $('setup-input-label');
    if (label) {
      if (selected === 'custom') label.textContent = t('input.labelCustom', { keys: labels.join(' ') });
      else if (selected === 'arrows') label.textContent = t('input.labelArrows', { mode: selected.toUpperCase() });
      else if (selected === 'wasd') label.textContent = t('input.labelWasd', { mode: selected.toUpperCase() });
      else label.textContent = t('input.labelDfjk', { mode: selected.toUpperCase() });
    }
    var settingsLabel = $('settings-controls-label');
    if (settingsLabel) settingsLabel.textContent = selected === 'custom' ? labels.join(' ') : selected.toUpperCase();
    if (window.MuzicVersus && typeof window.MuzicVersus.refreshControls === 'function') window.MuzicVersus.refreshControls();
  }

  function applyLocalLanguage(code) {
    currentLanguageCode = normalizeLanguageCode(code);
    var language = languageInfo(currentLanguageCode);
    document.documentElement.lang = language.base === 'es' ? (language.code === 'es-es' ? 'es-ES' : 'es-419') : (language.code === 'en-uk' ? 'en-GB' : 'en-US');
    document.documentElement.dataset.language = language.code;
    applyI18n(document);
    var closeBtn = $('local-modal-close');
    if (closeBtn) closeBtn.setAttribute('aria-label', t('modal.close'));
    updateLanguageButton();
    updateThemeButtonLabel();
    updateInputLabels();
    setStatus('');
    if (window.refreshLocalGameLanguage) window.refreshLocalGameLanguage();
    if (window.MuzicVersus && typeof window.MuzicVersus.refreshLanguage === 'function') window.MuzicVersus.refreshLanguage();
  }

  function setLocalLanguage(code) {
    var normalized = normalizeLanguageCode(code);
    store.settings = store.settings || {};
    store.settings.language = normalized;
    saveStore();
    applyLocalLanguage(normalized);
  }

  function openLanguageModal() {
    var modal = $('local-modal');
    var body = $('local-modal-body');
    if (!modal || !body) return;
    var current = normalizeLanguageCode((store.settings && store.settings.language) || currentLanguageCode);
    body.innerHTML = '<div class="kicker">' + escapeHtml(t('language.kicker')) + '</div><h2>' + escapeHtml(t('language.title')) + '</h2><p>' + escapeHtml(t('language.desc')) + '</p>';
    var grid = document.createElement('div');
    grid.className = 'language-grid';
    LOCAL_LANGUAGES.forEach(function (language) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'language-option' + (language.code === current ? ' active' : '');
      var flag = document.createElement('img');
      flag.src = '../flags/' + language.flag;
      flag.alt = '';
      var copy = document.createElement('span');
      var label = document.createElement('strong');
      label.textContent = language.label;
      var code = document.createElement('small');
      code.textContent = language.code;
      copy.append(label, code);
      button.append(flag, copy);
      button.addEventListener('click', function () {
        setLocalLanguage(language.code);
        closeLocalModal();
      });
      grid.appendChild(button);
    });
    body.appendChild(grid);
    modal.classList.remove('hidden');
  }

  /* ── Tema / notificaciones / enlaces ─────────────────────── */
  function setLocalTheme(theme) {
    var next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('muzic_launcher_theme', next); } catch (e) {}
    updateThemeButtonLabel();
    store.settings = store.settings || {};
    store.settings.theme = next;
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {}
    if (typeof applyLocalSettings === 'function') applyLocalSettings();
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

  /* ── Modales de información ──────────────────────────────── */
  function panelHtml(panel) {
    if (panel === 'ayuda') {
      return '<div class="kicker">' + escapeHtml(t('help.kicker')) + '</div><h2>' + escapeHtml(t('help.title')) + '</h2>'
        + '<h3>' + escapeHtml(t('help.controlsH')) + '</h3><ul><li>' + t('help.controls1') + '</li>'
        + '<li>' + t('help.controls2') + '</li><li>' + t('help.controls3') + '</li></ul>'
        + '<h3>' + escapeHtml(t('help.levelsH')) + '</h3><p>' + t('help.levelsP') + '</p>'
        + '<h3>' + escapeHtml(t('help.offlineH')) + '</h3><p>' + escapeHtml(t('help.offlineP')) + '</p>';
    }
    if (panel === 'info') {
      return '<div class="kicker">' + escapeHtml(t('info.kicker')) + '</div><h2>' + escapeHtml(t('info.title')) + '</h2>'
        + '<p>' + escapeHtml(t('info.p1')) + '</p>'
        + '<h3>' + escapeHtml(t('info.privacyH')) + '</h3><p>' + escapeHtml(t('info.privacyP')) + '</p>'
        + '<h3>' + escapeHtml(t('info.versionH')) + '</h3><p>' + escapeHtml(t('info.versionP')) + '</p>';
    }
    if (panel === 'creditos') {
      return '<div class="kicker">' + escapeHtml(t('credits.kicker')) + '</div><h2>' + escapeHtml(t('credits.title')) + '</h2>'
        + '<p>' + t('credits.p1') + '</p>'
        + '<p>' + escapeHtml(t('credits.p2')) + '</p>'
        + '<h3>' + escapeHtml(t('credits.thanksH')) + '</h3><p>' + escapeHtml(t('credits.thanksP')) + '</p>';
    }
    if (panel === 'redes') {
      return '<div class="kicker">' + escapeHtml(t('social.kicker')) + '</div><h2>' + escapeHtml(t('social.title')) + '</h2>'
        + '<p>' + escapeHtml(t('social.p')) + '</p>'
        + '<button class="modal-link" data-external="https://discord.gg/W3kMtMMj6E">Discord <span>' + escapeHtml(t('social.discordSub')) + '</span></button>'
        + '<button class="modal-link" data-external="https://www.youtube.com/@CiszuNetwork">YouTube <span>' + escapeHtml(t('social.youtubeSub')) + '</span></button>'
        + '<button class="modal-link" data-external="https://x.com/CiszukoAntony">X <span>' + escapeHtml(t('social.xSub')) + '</span></button>'
        + '<button class="modal-link" data-external="https://wa.me/584126858111">WhatsApp <span>' + escapeHtml(t('social.whatsappSub')) + '</span></button>'
        + '<button class="modal-link" data-external="https://github.com/Ciszu-Network">GitHub <span>' + escapeHtml(t('social.githubSub')) + '</span></button>';
    }
    if (panel === 'cambios') {
      return '<div class="kicker">' + escapeHtml(t('changelog.kicker')) + '</div><h2>' + escapeHtml(t('changelog.title')) + '</h2>'
        + '<ul><li>' + escapeHtml(t('changelog.li1')) + '</li><li>' + escapeHtml(t('changelog.li2')) + '</li>'
        + '<li>' + escapeHtml(t('changelog.li3')) + '</li><li>' + escapeHtml(t('changelog.li4')) + '</li>'
        + '<li>' + escapeHtml(t('changelog.li5')) + '</li></ul>'
        + '<p>' + escapeHtml(t('changelog.webNote')) + '</p>'
        + '<button class="modal-link" data-external="https://muzicmania.ciszuko-antony.workers.dev/changelog">' + escapeHtml(t('changelog.open')) + ' <span>' + escapeHtml(t('changelog.web')) + '</span></button>';
    }
    if (panel === 'leaderboard') {
      return '<div class="kicker">' + escapeHtml(t('leaderboard.kicker')) + '</div><h2>' + escapeHtml(t('leaderboard.title')) + '</h2>'
        + '<p>' + escapeHtml(t('leaderboard.p')) + '</p>'
        + '<button class="modal-link" data-external="https://muzicmania.ciszuko-antony.workers.dev/leaderboard">' + escapeHtml(t('leaderboard.open')) + ' <span>' + escapeHtml(t('leaderboard.requiresNet')) + '</span></button>';
    }
    if (panel === 'forum') {
      return '<div class="kicker">' + escapeHtml(t('forum.kicker')) + '</div><h2>' + escapeHtml(t('forum.title')) + '</h2>'
        + '<p>' + escapeHtml(t('forum.p')) + '</p>'
        + '<button class="modal-link" data-external="https://muzicmania.ciszuko-antony.workers.dev/forum">' + escapeHtml(t('forum.open')) + ' <span>' + escapeHtml(t('forum.requiresNet')) + '</span></button>';
    }
    if (panel === 'otros') {
      return '<div class="kicker">OTROS</div><h2>' + escapeHtml(t('settings.title')) + '</h2>'
        + '<div class="modal-theme-row"><span>' + escapeHtml(t('settings.theme')) + '</span><button class="secondary" data-theme-toggle type="button">'
        + escapeHtml(document.documentElement.dataset.theme === 'dark' ? t('settings.themeLight') : t('settings.themeDark')) + '</button></div>'
        + '<div class="modal-actions"><button class="secondary" data-panel-action="settings" type="button">' + escapeHtml(t('profile.settings')) + '</button></div>';
    }
    if (panel === 'perfil') {
      return '<div class="kicker">' + escapeHtml(t('profile.kicker')) + '</div><h2 data-bind="identity-name"></h2>'
        + '<p data-bind="identity-kind"></p>'
        + '<p><code data-bind="identity-id"></code></p>'
        + '<div class="modal-actions"><button class="secondary" data-panel-action="settings" type="button">' + escapeHtml(t('profile.settings')) + '</button>'
        + '<button class="secondary" data-panel-action="reconnect" type="button">' + escapeHtml(t('profile.reconnect')) + '</button></div>';
    }
    if (panel === 'idioma') {
      return '<div class="kicker">' + escapeHtml(t('language.kicker')) + '</div><h2>' + escapeHtml(t('language.panelTitle')) + '</h2>'
        + '<p>' + escapeHtml(t('language.panelP')) + '</p>'
        + '<div class="modal-actions"><button class="secondary" data-panel-action="reconnect" type="button">' + escapeHtml(t('profile.reconnect')) + '</button></div>';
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
      el.textContent = identity.guest ? t('profile.guestKind') : t('profile.accountKind');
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
    body.innerHTML = '<div class="kicker">' + escapeHtml(t('changelog.kicker')) + '</div><h2>' + escapeHtml(t('changelog.title')) + '</h2><p>' + escapeHtml(t('changelog.loading')) + '</p>';
    var items = [];
    try {
      var data = await window.__TAURI_INTERNALS__.invoke('launcher_changelog', { limit: 12 });
      items = Array.isArray(data && data.items) ? data.items : [];
    } catch (e) {}
    body.innerHTML = '';
    var kicker = document.createElement('div');
    kicker.className = 'kicker';
    kicker.textContent = t('changelog.kicker');
    var title = document.createElement('h2');
    title.textContent = t('changelog.title');
    body.append(kicker, title);
    if (!items.length) {
      var empty = document.createElement('p');
      empty.textContent = t('changelog.empty');
      var link = document.createElement('button');
      link.type = 'button';
      link.className = 'modal-link';
      link.textContent = t('changelog.openFull');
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
      name.textContent = item.title || t('changelog.defaultTitle');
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
        open.textContent = t('changelog.view');
        open.addEventListener('click', function () { openExternalUrl('https://muzicmania.ciszuko-antony.workers.dev' + item.href); });
        article.appendChild(open);
      }
      body.appendChild(article);
    });
  }

  function openHubPanel(panel) {
    if (panel === 'inventario' || panel === 'crear' || panel === 'eventos' || panel === 'tienda') return;
    if (panel === 'cambios') { openChangelogModal(); return; }
    if (panel === 'idioma') { openLanguageModal(); return; }
    if (panel === 'historia') { hubNotice(t('hub.historySoon')); return; }
    openLocalModal(panel);
  }

  /* ── Easter egg y hub ────────────────────────────────────── */
  function renderEaster() {
    var indicator = $('hub-easter');
    if (!indicator) return;
    var visible = easter.clicks > 0 || easter.cat;
    indicator.classList.toggle('hidden', !visible);
    if ($('hub-easter-label')) $('hub-easter-label').textContent = easter.cat ? t('hub.catMode') : t('hub.easter');
    document.querySelectorAll('#easter-dots i').forEach(function (dot, index) { dot.classList.toggle('on', index < easter.clicks || easter.cat); });
    if ($('hub-easter-state')) $('hub-easter-state').textContent = easter.cat ? t('hub.catOn') : (easter.clicks >= 3 ? t('hub.catDone') : '');
    if ($('hub-isotipo')) $('hub-isotipo').title = easter.cat ? 'MuzicMania · ' + t('hub.catMode') : 'MuzicMania';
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
    if (easter.clicks >= 3) { easter.cat = !easter.cat; easter.clicks = 0; }
    try {
      localStorage.setItem('muzic_local_logo_clicks', String(easter.clicks));
      localStorage.setItem('muzic_local_cat_mode', easter.cat ? '1' : '0');
    } catch (e) {}
    renderEaster();
  }

  function hubPreviewData(kind, key) {
    if (kind === 'mode') {
      if (key === 'historia') {
        return { icon: 'i-book', title: t('hub.modeHistoria'), color: '#9ca3af', desc: t('preview.historia.desc'), stats: [[t('preview.chapters'), t('preview.tbd')], [t('preview.secrets'), t('preview.toDiscover')], [t('preview.canon'), t('preview.mainStory')]] };
      }
      if (key === 'solo') {
        return { icon: 'i-music', title: t('hub.modeSolo'), color: '#68cfff', desc: t('preview.solo.desc'), stats: [[t('preview.estilo'), t('preview.individual')], [t('preview.tracks'), t('preview.tracksValue')], [t('preview.difficulties'), t('preview.difficultiesValue')]] };
      }
      if (key === 'multijugador') {
        return { icon: 'i-radio', title: t('hub.modeMulti'), color: '#ff33cc', desc: t('preview.multi.desc'), stats: [[t('preview.estilo'), t('preview.competitive')], [t('preview.modes'), t('preview.modesLocal')], [t('preview.status'), t('preview.local')]] };
      }
      return null;
    }
    var options = {
      ayuda: { icon: 'i-help', title: t('hub.optAyuda'), color: '#68cfff', desc: t('preview.optAyuda.desc') },
      info: { icon: 'i-about', title: t('hub.optInfo'), color: '#59b4ff', desc: t('preview.optInfo.desc') },
      creditos: { icon: 'i-star', title: t('hub.optCreditos'), color: '#ff33cc', desc: t('preview.optCreditos.desc') },
      leaderboard: { icon: 'i-trophy', title: t('hub.optLeaderboard'), color: '#ffd900', desc: t('preview.optLeaderboard.desc') },
      forum: { icon: 'i-forum', title: t('hub.optForum'), color: '#68cfff', desc: t('preview.optForum.desc') },
      redes: { icon: 'i-discord', title: t('hub.optRedes'), color: '#00ff88', desc: t('preview.optRedes.desc') },
      cambios: { icon: 'i-clock', title: t('hub.optCambios'), color: '#ff6600', desc: t('preview.optCambios.desc') },
      config: { icon: 'i-settings', title: t('preview.optConfig.title'), color: '#a855f7', desc: t('preview.optConfig.desc') }
    };
    return options[key] || null;
  }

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
    var data = hubPreviewData(kind, key);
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
    if ($('hub-preview-title')) {
      var title = $('hub-preview-title');
      title.textContent = data.title;
      title.style.background = 'none';
      title.style.color = data.color;
      title.style.webkitTextFillColor = data.color;
    }
    if ($('hub-preview-desc')) $('hub-preview-desc').textContent = data.desc;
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
    if (mode === 'historia') {
      hubNotice(t('hub.historySoon'));
      return;
    }
    if (mode !== 'solo' && mode !== 'local' && mode !== 'multijugador') return;
    document.querySelectorAll('.hub-mode').forEach(function (button) {
      button.classList.toggle('active', button.getAttribute('data-hub-mode') === mode);
    });
    if (mode === 'solo' || mode === 'local') showView('solo');
    else if (mode === 'multijugador') showView('versus');
  }

  function updateNowPlaying() {
    var element = $('hub-nowplaying');
    if (!element) return;
    var track = selectedTrack || (typeof OFFICIAL_TRACKS !== 'undefined' ? OFFICIAL_TRACKS[0] : null);
    element.textContent = track ? track.name : '—';
  }

  /* ── Exportar / importar niveles ─────────────────────────── */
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
    var notes;
    if (selectedTrack.chart && Array.isArray(selectedTrack.chart.notes)) {
      notes = selectedTrack.chart.notes;
    } else if (window.MuzicGameHelpers && typeof window.MuzicGameHelpers.getChartForTrack === 'function') {
      notes = window.MuzicGameHelpers.getChartForTrack(selectedTrack, window.selectedDifficulty || 'Normal');
    } else {
      notes = [];
    }
    var offset = Number(selectedTrack.offset != null ? selectedTrack.offset : (selectedTrack.chart && selectedTrack.chart.offset) || 0) || 0;
    var complexity = (selectedTrack.complexity || (window.MuzicGameHelpers ? window.MuzicGameHelpers.complexityFromDifficulty(window.selectedDifficulty || 'Normal') : 'normal'));
    downloadJson({
      schemaVersion: 1,
      title: selectedTrack.name,
      artist: selectedTrack.artist,
      track_id: selectedTrack.kind === 'official' ? selectedTrack.id : (selectedTrack.trackId || null),
      trackId: selectedTrack.kind === 'official' ? selectedTrack.id : (selectedTrack.trackId || null),
      difficulty: selectedTrack.local ? (selectedTrack.difficulty || window.selectedDifficulty || 'Normal') : (window.selectedDifficulty || 'Normal'),
      complexity: complexity,
      bpm: selectedTrack.bpm,
      duration_sec: selectedTrack.duration,
      chart_offset: offset,
      chart: { formatVersion: '1.0', offset: offset, notes: notes }
    }, 'muzicmania-' + slug(selectedTrack.name) + '.json');
    setStatus(t('status.exported'));
  }

  async function importLevelFile(file, fallbackTrack, target) {
    if (!file) return;
    try {
      var text = await file.text();
      var raw = JSON.parse(text);
      var level = normalizeLevel(raw, fallbackTrack || null);
      store.levels.push(level);
      if (!saveStore()) { store.levels.pop(); return; }
      await rebuildTracks();
      var imported = TRACKS.filter(function (item) { return item.id === level.id; })[0] || null;
      if (target === 'versus') {
        if (window.MuzicVersus && typeof window.MuzicVersus.selectTrack === 'function' && imported) window.MuzicVersus.selectTrack(imported);
        setStatus(t('vs.imported', { title: level.title }));
      } else {
        if (imported) {
          selectedTrack = imported;
          if (level.difficulty && ['Easy', 'Normal', 'Hard', 'Expert'].indexOf(level.difficulty) >= 0) {
            window.selectedDifficulty = level.difficulty;
          }
          if (typeof renderTracks === 'function') renderTracks();
        }
        setStatus(t('status.levelImported', { title: level.title }));
      }
    } catch (error) {
      var message = error && error.message ? error.message : String(error);
      if (message === 'missing notes[]') message = 'notes[]';
      else if (message === 'invalid note time') message = 'time';
      else if (message === 'invalid note lane') message = 'lane';
      setStatus(t('status.levelImportError', { message: message }), true);
    } finally {
      if ($('level-file')) $('level-file').value = '';
    }
  }

  /* ── Vistas ──────────────────────────────────────────────── */
  function stopLocalGame() {
    if (window.MuzicGame && typeof window.MuzicGame.stop === 'function') window.MuzicGame.stop();
    else if (typeof stopGame === 'function') stopGame();
    window.isRunning = false;
    window.isPaused = false;
    if ($('results')) $('results').classList.remove('active');
    if ($('game')) $('game').classList.remove('active');
    if ($('menu')) $('menu').style.display = 'flex';
  }

  var currentView = 'welcome';
  function showView(name) {
    currentView = name;
    if (name !== 'solo' && name !== 'game') stopLocalGame();
    if (name !== 'versus' && window.MuzicVersus && typeof window.MuzicVersus.stop === 'function') {
      try { window.MuzicVersus.stop(); } catch (e) {}
    }
    if (name === 'solo' && window.MuzicVersus && typeof window.MuzicVersus.stop === 'function') {
      try { window.MuzicVersus.stop(); } catch (e) {}
    }
    document.querySelectorAll('.view').forEach(function (view) { view.classList.remove('active'); });
    var target = $('view-' + name);
    if (target) target.classList.add('active');
    if (name === 'solo') {
      if ($('menu')) $('menu').style.display = 'flex';
      var diff = window.selectedDifficulty || 'Normal';
      if (['Easy', 'Normal', 'Hard', 'Expert'].indexOf(diff) === -1) window.selectedDifficulty = 'Normal';
      if (!TRACKS.length) {
        rebuildTracks().then(function () { if (typeof renderTracks === 'function') renderTracks(); updateStats(); });
      } else {
        if (typeof renderTracks === 'function') renderTracks();
        updateStats();
      }
    }
    if (name === 'hub') {
      setHubPreview(null, null);
      updateNowPlaying();
      updateStats();
    }
    if (name === 'versus') {
      if (window.MuzicVersus && typeof window.MuzicVersus.refreshLobby === 'function') window.MuzicVersus.refreshLobby();
    }
    if (name === 'settings') applyLocalSettings();
  }

  function backToHub() {
    stopLocalGame();
    if ($('menu')) $('menu').style.display = 'flex';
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
            hubNotice(t('status.reconnectUnavailable', { status: status }));
            setStatus(t('status.reconnectNoService'), true);
          }
        }).catch(function () {
          hubNotice(t('status.reconnectFailed'));
          setStatus(t('status.reconnectFailedShort'), true);
        });
        return;
      }
    } catch (e) {}
    hubNotice(t('status.openingOnline'));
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

  /* ── Ajustes / controles ─────────────────────────────────── */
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
    var labels = inputLabelsForMode(selected);
    document.querySelectorAll('.input-choice[data-input]').forEach(function (button) {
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
    updateInputLabels();
    document.querySelectorAll('[data-setting-input]').forEach(function (button) {
      button.classList.toggle('active', button.getAttribute('data-setting-input') === selected);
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
    updateThemeButtonLabel();
    if ($('settings-colorblind')) $('settings-colorblind').value = colorblind;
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
    updateInputLabels();
    if (window.applyGameAudioVolume) window.applyGameAudioVolume();
    if (window.MuzicVersus && typeof window.MuzicVersus.refreshAudio === 'function') window.MuzicVersus.refreshAudio();
  }

  function saveSetting(patch) {
    store.settings = Object.assign({}, store.settings || {}, patch);
    saveStore();
    applyLocalSettings();
  }

  /* ── Bind ────────────────────────────────────────────────── */
  function bind() {
    $('welcome-enter')?.addEventListener('click', function () { showView('setup'); });
    $('setup-back')?.addEventListener('click', function () { showView('welcome'); });
    $('setup-continue')?.addEventListener('click', function () {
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
    $('settings-controls')?.addEventListener('click', function () { showView('setup'); });
    $('settings-open-tutorial')?.addEventListener('click', function () { showView('setup'); });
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
    $('hub-settings')?.addEventListener('click', function () { showView('settings'); });
    document.querySelectorAll('.config-tab').forEach(function (button) {
      button.addEventListener('click', function () {
        var tab = button.getAttribute('data-config-tab');
        document.querySelectorAll('.config-tab').forEach(function (item) { item.classList.toggle('active', item === button); });
        document.querySelectorAll('.config-pane').forEach(function (pane) { pane.classList.toggle('active', pane.getAttribute('data-config-pane') === tab); });
        if (tab === 'debug') {
          updateStats();
          if (window.MuzicGame && window.MuzicGame.state && window.MuzicGame.state()) {
            var g = window.MuzicGame.state();
            if ($('debug-notes')) $('debug-notes').textContent = String(g.notes ? g.notes.length : 0);
            if ($('debug-chart')) $('debug-chart').textContent = selectedTrack ? selectedTrack.id : '—';
          }
        }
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
      button.addEventListener('click', function () {
        applyInputMode(button.getAttribute('data-setting-input'));
        saveSetting({ inputMode: inputMode, customKeys: customKeys.slice() });
      });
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
        $(id)?.addEventListener('change', function () {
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
    $('settings-export-data')?.addEventListener('click', function () {
      downloadJson({ settings: store.settings, levels: store.levels }, 'muzicmania-local-data.json');
      setStatus(t('status.dataExported'));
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
    $('solo-back')?.addEventListener('click', backToHub);
    $('versus-back')?.addEventListener('click', function () { showView('hub'); });
    $('settings-back')?.addEventListener('click', function () { showView('hub'); });
    $('back-launcher')?.addEventListener('click', reconnectFromLocal);
    $('import-level')?.addEventListener('click', function () { fileTarget = 'solo'; $('level-file')?.click(); });
    $('versus-import')?.addEventListener('click', function () { fileTarget = 'versus'; $('level-file')?.click(); });
    $('export-level')?.addEventListener('click', exportSelectedLevel);
    $('level-file')?.addEventListener('change', function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) return;
      if (fileTarget === 'versus') {
        importLevelFile(file, null, 'versus');
      } else {
        var fallback = selectedTrack && selectedTrack.kind === 'official' ? officialById(selectedTrack.id) : null;
        importLevelFile(file, fallback, 'solo');
      }
    });
    $('clear-records')?.addEventListener('click', function () {
      Object.keys(localStorage).filter(function (key) { return key.indexOf('muzicmania.offline.best.') === 0; }).forEach(function (key) { localStorage.removeItem(key); });
      if (typeof renderTracks === 'function') renderTracks();
      setStatus(t('status.recordsCleared'));
    });
    $('clear-local')?.addEventListener('click', async function () {
      if (!window.confirm(t('status.clearConfirm'))) return;
      localStorage.removeItem(STORE_KEY);
      try { await clearAudio(); } catch (e) {}
      store = { levels: [], settings: {}, createdAt: Date.now() };
      await rebuildTracks();
      setStatus(t('status.localDataCleared'));
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !$('local-modal')?.classList.contains('hidden')) closeLocalModal();
    });
  }

  /* ── API pública ─────────────────────────────────────────── */
  window.MuzicLocalShell = {
    get currentView() { return currentView; },
    set currentView(value) { currentView = String(value || ''); },
    showView: showView,
    stopLocalGame: stopLocalGame,
    getTracks: function () { return TRACKS; },
    getPlayerNames: function () { return { p1: identity.name, p2: identity.p2 }; },
    getControls: function () {
      var settings = store.settings || {};
      return {
        j1: Array.isArray(settings.j1Keys) && settings.j1Keys.length === 4 ? settings.j1Keys.slice() : ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'],
        j2: Array.isArray(settings.j2Keys) && settings.j2Keys.length === 4 ? settings.j2Keys.slice() : ['d', 'f', 'j', 'k']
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
    get selectedDifficulty() { return window.selectedDifficulty; },
    set selectedDifficulty(value) { window.selectedDifficulty = value; },
    refreshTracks: rebuildTracks,
    setStatus: setStatus,
    setSetting: function (key, value) {
      var patch = {};
      patch[key] = value;
      saveSetting(patch);
    },
    getSettings: function () { return Object.assign({}, store.settings || {}); },
    getLanguage: function () { return currentLanguageCode; },
    getLanguageBase: function () { return languageInfo(currentLanguageCode).base; },
    setLanguage: setLocalLanguage,
    openLanguageModal: openLanguageModal,
    importLevelFile: importLevelFile,
    t: t
  };

  async function boot() {
    loadStore();
    currentLanguageCode = normalizeLanguageCode((store.settings && store.settings.language) || currentLanguageCode);
    if (store.settings) store.settings.language = currentLanguageCode;
    applyI18n(document);
    applyLocalLanguage(currentLanguageCode);
    const embedded = window.self !== window.top;
    document.documentElement.dataset.embedded = embedded ? 'true' : 'false';
    document.body.classList.toggle('embedded', embedded);
    const queryTheme = new URLSearchParams(location.search).get('theme');
    const storedTheme = (() => { try { return localStorage.getItem('muzic_launcher_theme'); } catch { return null; } })();
    const theme = queryTheme === 'dark' || queryTheme === 'light' ? queryTheme : (storedTheme === 'dark' ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('muzic_launcher_theme', theme); } catch {}
    updateThemeButtonLabel();
    window.addEventListener('message', (event) => {
      if (!event || !event.data || typeof event.data !== 'object') return;
      if (event.data.type === 'muzic-theme') {
        const next = event.data.theme === 'dark' ? 'dark' : 'light';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem('muzic_launcher_theme', next); } catch {}
        updateThemeButtonLabel();
        var select = $('settings-theme');
        if (select) select.value = next;
        store.settings = store.settings || {};
        store.settings.theme = next;
        try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch {}
      }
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
    if (!store.levels.length) setStatus(t('status.localReady'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
