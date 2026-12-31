const $ = (id) => document.getElementById(id);
function svgIcon(name, className = 'icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.appendChild(use);
  return svg;
}
let siteOrigins = {
  ciszubot: 'https://ciszubot.ciszuko-antony.workers.dev',
  ciszunetwork: 'https://ciszunetwork.ciszuko-antony.workers.dev',
  ciszukoantony: 'https://ciszukoantony.ciszuko-antony.workers.dev',
  muzicmania: 'https://muzicmania.ciszuko-antony.workers.dev',
};
const SITE_ALIASES = {
  ciszubot: [
    'https://ciszubot.ciszuko-antony.workers.dev',
    'https://ciszubot.vercel.app',
    'https://bot.ciszu.run.place',
    'https://bot.ciszu.work.gd',
    'https://bot.ciszu.linkpc.net',
    'https://bot.ciszu.com',
  ],
  ciszunetwork: [
    'https://ciszunetwork.ciszuko-antony.workers.dev',
    'https://ciszunetwork.vercel.app',
    'https://www.ciszu.run.place',
    'https://www.ciszu.work.gd',
    'https://www.ciszu.linkpc.net',
    'https://ciszu.run.place',
    'https://ciszu.work.gd',
    'https://ciszu.linkpc.net',
    'https://www.ciszu.com',
    'https://ciszu.com',
  ],
  ciszukoantony: [
    'https://ciszukoantony.ciszuko-antony.workers.dev',
    'https://ciszukoantony.vercel.app',
    'https://antony.ciszu.run.place',
    'https://antony.ciszu.work.gd',
    'https://antony.ciszu.linkpc.net',
    'https://antony.ciszu.com',
  ],
  muzicmania: [
    'https://muzicmania.ciszuko-antony.workers.dev',
    'https://muzicmania.vercel.app',
    'https://muzicmania.ciszu.run.place',
    'https://muzicmania.ciszu.work.gd',
    'https://muzicmania.ciszu.linkpc.net',
    'https://muzicmania.ciszu.com',
  ],
};
let API_BASE = siteOrigins.muzicmania;
const BUILD = window.MUZIC_BUILD || { launcherVersion: '2.3.2', gameVersion: '2.1.1', channel: 'beta', buildDate: 'unknown', changelogUrl: '' };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const state = {
  boot: null,
  settings: null,
  session: null,
  online: false,
  onlineResolved: false,
  forcedOffline: false,
  update: null,
  policy: null,
  updateFromBoot: false,
  loginPoll: null,
  tutorialIndex: 0,
  pendingLink: '',
  updating: false,
  autoApplying: false,
  pendingLanguage: null,
  notifications: [],
  serverNotifications: [],
  logs: [],
  notifOpen: false,
  notifSearch: '',
  notifFilter: 'all',
  notifSort: 'newest',
  lastNotifiedUpdate: '',
  presenceStatus: 'active',
  availableUpdate: null,
  watchersStarted: false,
  notifSyncWarned: false,
  serverUnread: 0,
  readServerIds: new Set(),
  notificationPrefs: null,
  splashSupportTimer: null,
  changelogItems: [],
  changelogFetchedAt: 0,
  changelogLoading: false,
};

const LANGUAGES = [
  { code: 'es-latam', label: 'Español (Latam)', flag: 'flags/mx.svg' },
  { code: 'es-es', label: 'Español (España)', flag: 'flags/es.svg' },
  { code: 'en-us', label: 'English (US)', flag: 'flags/us.svg' },
  { code: 'en-uk', label: 'English (UK)', flag: 'flags/gb.svg' },
];

const ES_BASE = {
  settings: 'Configuración',
  playOnline: 'Jugar online',
  playOffline: 'Jugar offline',
  retry: 'Reintentar conexión',
  refresh: 'Actualizar estado',
  onlineUnavailable: 'Online no disponible',
  online: 'Online',
  offline: 'Offline',
  checking: 'Comprobando',
  account: 'Cuenta',
  launcher: 'Launcher',
  community: 'Comunidad',
  helpPages: 'Ayuda y páginas',
  session: 'Estado de la sesión',
  accountLogin: 'Iniciar sesión',
  accountProfile: 'Mi cuenta',
  accountLogout: 'Cerrar sesión',
  launcherSettings: 'Configuración del launcher',
  updateConnection: 'Actualizar conexión',
  accountSettings: 'Configuración de cuenta',
  notifications: 'Timbre',
  notifKicker: 'Actividad de la cuenta',
  navBack: 'Atrás',
  navRefresh: 'Refrescar',
  navUrlTitle: 'URL actual',
  navCopyUrl: 'Copiar URL',
  navOpenBrowser: 'Abrir en el navegador',
  toggleGameWeb: 'Cambiar entre juego y web',
  backToHub: 'Volver al hub',
  updateAvailable: 'Actualización disponible',
  minimize: 'Minimizar',
  maximize: 'Maximizar',
  close: 'Cerrar',
  cancel: 'Cancelar',
  save: 'Guardar',
  closeAction: 'Cerrar',
  help: 'Ayuda',
  support: 'Soporte',
  changelog: 'Changelog',
  download: 'Descargar',
  ciszuNetwork: 'Ciszu Network',
  madeBy: 'Hecho por',
  rights: 'Todos los derechos reservados',
  guest: 'Invitado',
  userFallback: 'usuario',
  accountPresence: 'Estado de la cuenta',
  presenceActive: 'Activo',
  presenceDnd: 'No molestar',
  presenceOffline: 'Desconectado',
  modeGame: 'JUEGO',
  modeWeb: 'WEB',
  urlCopied: 'URL copiada',

  notifErrorTitle: 'Error del launcher',
  notifWarnTitle: 'Aviso del launcher',
  notifFriendTitle: 'Solicitud de amistad',
  notifFriendBody: 'quiere añadirte como amigo',
  notifEmpty: 'No hay notificaciones con este filtro.',
  notifCleared: 'Notificaciones borradas.',
  notifLogsCleared: 'Logs locales borrados.',
  notifReadAll: 'Marcar todo leído',
  notifClear: 'Borrar',
  notifClearLogs: 'Borrar logs',
  notifSearch: 'Buscar...',
  notifAll: 'Todas',
  notifUnread: 'No leídas',
  notifUpdates: 'Actualizaciones',
  notifErrors: 'Errores',
  notifLogs: 'Logs',
  notifAccount: 'Cuenta',
  notifSocial: 'Social',
  notifFriend: 'Amistad',
  notifSupport: 'Soporte',
  notifCommerce: 'Compras',
  notifSecurity: 'Seguridad',
  notifSystem: 'Sistema',
  notifAchievement: 'Logros',
  notifOldest: 'Antiguas',
  notifNewest: 'Recientes',
  notifOpen: 'Ver',
  notifView: 'Ver',
  notifMarkRead: 'Marcar como leído',
  notifReadDone: 'Leído',
  notifDetailTitle: 'Detalle de la notificación',
  notifClose: 'Cerrar',
  notifReadError: 'Error de red',
  notifKind: 'Notificación',
  notifClearConfirm: 'Se borrarán todos los mensajes para siempre. ¿Continuar?',
  notifNow: 'ahora',
  notifMinAgo: 'hace {n} min',
  notifHAgo: 'hace {n} h',
  notifUpdateTitle: 'Actualización disponible',
  notifUpdateBody: 'La versión {version} está lista. Abre el actualizador para instalarla.',
  notifUpdateNow: 'Actualizar',
  notifUpdateAvailable: 'Actualización disponible',

  updateContinueOffline: 'Continuar en modo offline',
  updateStay: 'Quedarme en esta versión',
  updateEyebrow: 'ACTUALIZACIÓN',
  updateSearching: 'Buscando actualizaciones',
  updateDescInitial: 'MuzicMania comprueba la última versión antes de abrir el hub.',
  updateDescChecking: 'MuzicMania comprueba la política de versiones antes de abrir el hub.',
  updateSwitchRelease: 'Cambiar a release',
  updateLatest: 'Actualizar a la más nueva',
  updateNearest: 'Actualizar a la más cercana',
  updateChoose: 'Elegir versión',
  updateDownloads: 'Descargar manualmente',
  updateSupport: 'Soporte',
  updateClose: 'Cerrar',
  updateInstall: 'Instalar y reiniciar',
  updateRetry: 'Reintentar',
  updateSkip: 'Quedarme en esta versión',
  updateCheckErrorTitle: 'No se pudo comprobar la actualización',
  updateMandatoryTitle: 'Actualización obligatoria',
  updateMandatoryDesc: 'Esta instalación no puede abrir el hub ni jugar hasta actualizarse.',
  updateCheckErrorDesc: 'Puedes reintentar, abrir la página oficial de descargas o continuar sin comprobar.',
  updateNetworkError: 'Error de red',
  updateStartingTitle: 'Actualización {version}',
  updatePreparingDesc: 'Preparando {size} desde {current}.',
  updateMandatoryRestartNote: 'La actualización es obligatoria; al terminar, el launcher se reiniciará.',
  updateResumeNote: 'La descarga se reanudará automáticamente si falla la red.',
  updateNotesFallback: 'Notas de la versión disponibles en GitHub.',
  updateDownloadErrorTitle: 'Error al descargar',
  updateDownloadErrorDesc: 'La descarga no pudo iniciarse. Reintenta o continúa en modo offline.',
  updateRetryDesc: 'No se pudo comprobar la actualización. Reintentando…',
  updateAttemptNote: 'Intento {n} de 3',
  updateIncompatibleTitle: 'Instalador incompatible',
  updateIncompatibleNote: 'Descarga el setup oficial para tu sistema o contacta a soporte.',
  updateMandatoryDescRun: 'No puedes abrir el hub ni jugar hasta instalar una versión segura y compatible.',
  updateReleaseTitle: 'Hay una versión release',
  updateReleaseDesc: 'Estás en beta {current}; existe release {release}.',
  updateReleaseNote: 'Puedes seguir en beta o cambiar a release. La elección se recuerda.',
  updateNoCheckTitle: 'Sin comprobar actualizaciones',
  updateNoCheckDesc: 'No se pudo consultar el servidor de actualizaciones. Continuando en modo offline con la versión instalada.',
  updateUpToDateTitle: 'MuzicMania está actualizado',
  updateUpToDateLocalTitle: 'Actualizado (política local)',
  updateUpToDateDesc: 'Versión instalada: {version}. No hay actualizaciones pendientes.',
  updateAvailableTitle: 'Actualización disponible',
  updateAvailableDesc: 'Versión instalada {current}.',
  updateAvailableOne: 'Hay {count} versión compatible.',
  updateAvailableMany: 'Hay {count} versiones compatibles.',
  updateAvailableNote: 'Elige quedarte o actualizar. Nada se instala hasta que lo confirmes.',
  updateDownloadingDesc: 'Descargando actualización… {downloaded}{total}',
  updateReadyTitle: 'Actualización lista',
  updateReadyDesc: 'Cierra el launcher y aplica la actualización. El sistema puede pedir permisos de administrador.',
  updateReadyCachedNote: 'El paquete ya estaba descargado; se reutiliza sin volver a bajarlo.',
  updateReadyDownloadedNote: 'Se descargó de forma segura desde el CDN oficial o GitHub Releases.',
  updateInstallErrorTitle: 'Error al instalar',
  updateInstallErrorDesc: 'No se pudo abrir el instalador. Usa la descarga oficial.',
  updateDownloadInterruptedDesc: 'La descarga se interrumpió. Reintenta o continúa en modo offline; no se entrará en online sin actualizar.',
  updateSizeMismatch: 'El archivo descargado no coincide con el manifiesto firmado. Reintenta la descarga o usa la descarga oficial.',
  updatePolicyFailed: 'No se pudo verificar la política online: {error}. Se usó {source}.',
  updateLocalCopy: 'la copia local',
  updatePolicyMeta: 'Política {version} · {source}{cache}',
  updateCacheSuffix: ' · caché',
  updateRangeMany: '{first} → {last} · {count} versiones',
  updateRangeOne: '{first} → {last} · {count} versión',
  updateReleaseAvailable: 'Release {version} disponible',
  updateNoCompatible: 'Sin versiones compatibles',
  updateStayBeta: 'Seguir en beta',
  updateGoTo: 'Actualizar a {version}',
  updateChooseAction: 'Elegir',
  updateBlockedSecurity: 'Bloqueo de seguridad: esta versión tiene una vulnerabilidad conocida.',
  updateBlockedIntegrity: 'Bloqueo de integridad: esta build no coincide con la versión oficial.',
  updateBlockedSupport: 'Bloqueo de soporte: esta versión ya no recibe mantenimiento.',

  splashInitializing: 'INICIALIZANDO...',
  splashReadingSettings: 'LEYENDO CONFIGURACIÓN...',
  splashNote: 'Preparando el launcher y comprobando el estado del servicio.',
  splashSupport: 'Soporte por tardanza',
  splashOpenSupport: 'Abrir soporte',
  splashCheckingUpdates: 'VERIFICANDO ACTUALIZACIONES...',
  splashPreparingHub: 'PREPARANDO EL HUB...',
  splashCheckingConnection: 'VERIFICANDO CONEXIÓN...',
  splashInitError: 'ERROR DE INICIALIZACIÓN',
  splashInitErrorNote: 'No se pudo leer la configuración local. Revisa la instalación.',

  welcomeBadge: 'PRIMERA VEZ · CISZU ID',
  welcomeTitle: 'Bienvenido a MuzicMania',
  welcomeDesc: 'Tu launcher está listo. En unos segundos te muestro cómo actualizar, entrar con tu cuenta y jugar online u offline.',
  welcomeStart: 'Empezar tutorial',
  welcomeSkip: 'Saltar por ahora',
  tutorialStep1Kicker: 'BIENVENIDO A MUZICMANIA',
  tutorialStep1Title: 'Tu nuevo punto de partida',
  tutorialStep1Text: 'Este launcher comprueba actualizaciones, valida tu cuenta y te deja elegir cómo entrar a MuzicMania. Todo empieza aquí.',
  tutorialStep2Kicker: 'HUB PRE-GAME',
  tutorialStep2Title: 'Todo en un solo lugar',
  tutorialStep2Text: 'Desde el hub puedes jugar online, iniciar el modo offline, abrir tu cuenta, cambiar ajustes y acceder a soporte, comunidad y páginas oficiales.',
  tutorialStep3Kicker: 'ONLINE / OFFLINE',
  tutorialStep3Title: 'Juega incluso sin conexión',
  tutorialStep3Text: 'Si no hay internet, el hub sigue disponible con una cuenta local de invitado y las pistas offline. Cuando vuelvas a conectarte podrás reiniciar el launcher para usar tu cuenta CISZU ID.',
  tutorialStep4Kicker: 'CISZU ID',
  tutorialStep4Title: 'Una cuenta, todo tu progreso',
  tutorialStep4Text: 'Inicia sesión con CISZU ID para guardar tu progreso y ajustes. Si ya tienes sesión, el launcher la recordará la próxima vez.',
  tutorialBack: 'Atrás',
  tutorialSkip: 'Saltar tutorial',
  continue: 'Continuar',
  tutorialEnterHub: 'Entrar al hub',
  tutorialStepLabel: 'Paso {n}',

  loginEyebrow: 'CISZU ID · ACCESO',
  loginTitle: 'Conecta tu cuenta',
  loginDesc: 'Usa tu cuenta CISZU ID para guardar progreso y reputación. Desde el launcher no se crean cuentas.',
  loginChipChecking: 'Comprobando…',
  loginServiceAvailable: 'Servicio disponible',
  loginNoConnection: 'Sin conexión',
  loginEmailPlaceholder: 'Correo de CISZU ID',
  loginPasswordPlaceholder: 'Contraseña',
  loginShowPassword: 'Mostrar contraseña',
  loginHidePassword: 'Ocultar contraseña',
  loginGuest: 'Explorar como invitado',
  loginForgot: 'Olvidé mi contraseña',
  loginRegister: 'Crear cuenta',
  loginRemember: 'Recordarme en este equipo durante 30 días',
  loginStatusInit: 'Inicia sesión con tu cuenta CISZU ID.',
  loginStatusHintOnline: 'Escribe tu correo y contraseña de CISZU ID. Si el servicio falla, el aviso se pondrá en rojo.',
  loginStatusOffline: 'No hay conexión. Puedes continuar como invitado local o reintentar desde el hub.',
  loginStatusLoggingIn: 'Conectando con CISZU ID…',
  loginStatusLoggedIn: 'Sesión iniciada. Abriendo el hub…',
  loginStatusInvalid: 'Correo o contraseña incorrectos. Revisa tus datos, usa «Olvidé mi contraseña» o explora como invitado.',
  loginStatusRateLimited: 'Demasiados intentos seguidos. Espera un minuto antes de volver a probar.',
  loginStatusGenericError: 'No pudimos validar la sesión. Revisa tu correo y contraseña; si están bien, el servicio puede estar caído. También puedes usar Google/GitHub o entrar como invitado.',
  loginStatusMissing: 'Escribe tu correo y contraseña de CISZU ID.',
  loginChipStaffRequired: 'Credencial staff requerida',
  loginChipStaffInvalid: 'Clave staff inválida',
  loginChipInvalidCreds: 'Credenciales incorrectas',
  loginChipRateLimited: 'Demasiados intentos',
  loginChipLoginFailed: 'No se pudo iniciar sesión',
  loginToastOffline: 'Sin conexión: inicia el launcher en modo online para usar CISZU ID.',
  loginForgotToast: 'Te abriremos la web para restablecer tu contraseña.',
  loginRegisterToast: 'Te abriremos la web para crear tu cuenta CISZU ID.',
  loginPollTimeout: 'No se pudo completar el login. Cierra la ventana de CISZU ID e inténtalo de nuevo, o continúa como invitado.',
  loginOAuthWait: 'Completa el acceso en tu navegador. Al terminar, el launcher se conectará solo.',
  loginStatusCancelled: 'Operación cancelada. Puedes intentarlo de nuevo o entrar como invitado.',
  loginMfaPending: 'Verificación en dos pasos pendiente.',
  mfaEyebrow: 'VERIFICACIÓN EN DOS PASOS',
  mfaHint: 'Elige cómo confirmar que eres tú.',
  mfaHintAccount: 'Cuenta {hint}. Elige un método.',
  mfaCodePlaceholder: 'Código',
  mfaSend: 'Enviar código',
  mfaVerify: 'Verificar',
  mfaBack: 'Volver',
  mfaMethodPasskey: 'Passkey / llave USB',
  mfaMethodTotp: 'App autenticadora',
  mfaMethodEmail: 'Código por email',
  mfaMethodSms: 'Código por SMS',
  mfaMethodRecovery: 'Código de recuperación',
  mfaSending: 'Enviando el código…',
  mfaSentTo: 'Código enviado a {hint}.',
  mfaSent: 'Código enviado.',
  mfaSendFailed: 'No se pudo enviar el código.',
  mfaCodeIncomplete: 'Escribe el código completo.',
  mfaVerifying: 'Verificando…',
  mfaWrongCode: 'Código incorrecto.',
  mfaStaffInvalidLong: 'La clave no es válida, ya se usó o caducó. Pide otra al staff.',
  staffEyebrow: 'SEGURIDAD STAFF',
  staffTitle: 'Credencial secreta',
  staffDesc: 'Esta cuenta es staff. Introduce la clave ELEV- de un solo uso que te entregó otro miembro del staff.',
  staffDescCompleted: 'La verificación en dos pasos se completó. Falta la credencial staff para terminar.',
  staffConfirm: 'Validar credencial',
  staffStatusEmpty: 'Escribe la credencial.',
  staffStatusValidating: 'Validando…',
  staffStatusInvalid: 'La clave no es válida, ya se usó o caducó.',
  staffStatusGeneric: 'No se pudo validar la credencial.',

  welcomeFirst: 'BIENVENIDO A MUZICMANIA',
  welcomeBack: 'BIENVENIDO DE VUELTA',
  welcomeFirstText: 'Parece que es tu primera vez. Este es tu hub: aquí actualizas, entras con CISZU ID y eliges online u offline.',
  welcomeBackText: 'Hola de nuevo, {name}. Elige cómo quieres entrar al juego.',
  hubWelcomeInit: 'Tu launcher está listo. Elige cómo quieres entrar al juego.',
  sessionLocalOnline: 'Sesión local · inicia sesión cuando quieras',
  sessionLocalOffline: 'Sesión local offline',
  sessionLocalShort: 'Sesión local',
  sessionCiszu: '@{username} · CISZU ID',
  disclaimerOnline: 'Conexión disponible. El modo online sincroniza tu cuenta; el offline usa las pistas locales.',
  disclaimerOffline: 'Sin conexión con el servicio. El modo offline está disponible y no requiere internet.',
  sessionNoteGuest: 'Invitado local. No hay cuenta online vinculada.',
  sessionNote: 'Sesión recordada: @{username}.',
  vipOn: 'VIP activo',
  vipAuto: 'automático',
  vipHint: 'Solo cuentas staff o VIP. Nunca en modo offline.',
  connectionChecked: 'La conexión se comprueba al iniciar.',
  hubDisclaimerInit: 'El modo offline usa las pistas locales y no requiere conexión.',
  latestChanges: 'Últimos cambios',
  viewFullChangelog: 'Ver changelog completo',
  muzicPages: 'Páginas de MuzicMania',
  pageHome: 'Inicio',
  pageLibrary: 'Biblioteca',
  pageLeaderboard: 'Leaderboard',
  pageStats: 'Estadísticas',
  pageTwangies: 'Twangies',
  pageProfile: 'Perfil',
  pageSettings: 'Ajustes',
  pageCredits: 'Créditos',
  pageAbout: 'Acerca de',
  pagePremium: 'Premium',
  pageReviews: 'Reseñas',
  pageFaq: 'FAQ',
  pageInfo: 'Información',
  pageTeam: 'Equipo',
  pageContact: 'Contacto',
  pageSocial: 'Social',
  pageForum: 'Foro',
  pageGlossary: 'Glosario',
  pageRules: 'Reglas',
  pageGuidelines: 'Directrices',
  pageTerms: 'Términos',
  pagePolicy: 'Política',
  pageLicense: 'Licencia',
  pageDonate: 'Donar',
  pageFeedback: 'Feedback',
  pageAppeal: 'Apelación',
  offlineKicker: 'MODO OFFLINE · BETA',
  offlineTitle: 'Estás ejecutando MuzicMania sin conexión',
  offlineDesc: 'Podrás jugar tus pistas y niveles descargados localmente. El modo online, leaderboard, tienda y salas quedan desactivados.',
  offlineBack: 'Volver al menú',
  offlineNote: 'Sesión local de invitado · Los niveles offline están en fase beta.',
  offlineEmbedEyebrow: 'SIN CONEXIÓN',
  offlineEmbedTitle: 'Esta página necesita internet',
  offlineEmbedDesc: 'El hub puede abrir las páginas de MuzicMania dentro del launcher, pero ahora mismo no hay conexión. Reintenta o ábrela en tu navegador externo.',
  offlineEmbedRetry: 'Reintentar conexión',
  offlineEmbedExternal: 'Abrir web externa',
  offlineEmbedNoConnectionToast: 'Sigue sin haber conexión. Prueba la web externa o reintenta más tarde.',
  menuTitle: '¿Qué quieres hacer?',
  menuDesc: 'ESC pausa en partida; Shift+ESC abre este menú. En Modo Web la barra superior permite copiar la URL, refrescar y volver atrás.',
  menuSwitchWeb: 'Cambiar a Modo Web',
  menuExit: 'Salir de MuzicMania',
  hubRefreshOfflineToast: 'No hay conexión disponible. El modo offline sigue activo.',
  hubRefreshOnlineToast: 'Conexión restaurada. La sesión está activa.',
  playOnlineNeedLogin: 'Inicia sesión con CISZU ID para jugar online.',
  playOnlineOpenError: 'No se pudo abrir el juego online. Revisa tu conexión e inténtalo de nuevo.',
  playOnlineError: 'No se pudo abrir el juego: {error}',
  presenceToastActive: 'Estado: activo',
  presenceToastDnd: 'Estado: no molestar',
  presenceToastOffline: 'Estado: desconectado',
  presenceError: 'No se pudo cambiar el estado: {error}',
  pinWindowsToast: 'Acceso creado. Busca MuzicMania en el menú de aplicaciones.',
  pinOtherToast: 'Acceso creado en el menú de aplicaciones.',
  changelogUpdateFallback: 'Actualización',

  settingsEyebrow: 'CONFIGURACIÓN',
  settingsTitle: 'Opciones del launcher',
  settingsDesc: 'Las preferencias se guardan localmente y se aplican al instante.',
  hubInfo: 'Información',
  installInfo: 'Información de instalación',
  infoOS: 'Sistema', infoDistro: 'Distribución', infoArch: 'Arquitectura', infoFormat: 'Formato',
  infoSession: 'Sesión', infoKernel: 'Kernel', infoLauncher: 'Launcher', infoGame: 'Juego',
  infoChannel: 'Canal', infoBuild: 'Build', pinMenu: 'Añadir al menú de aplicaciones',
  languageLabel: 'Idioma',
  themeLabel: 'Tema',
  themeLight: 'Hymn Chant (light)',
  themeDark: 'Chanson Dirge (dark)',
  masterVolume: 'Volumen maestro',
  masterVolumeAria: 'Volumen maestro del launcher y del juego',
  volumeSection: 'Volumen',
  masterVolumeHint: 'Afecta música, efectos y sonidos del launcher y del juego.',
  muteVolume: 'Silenciar volumen',
  unmuteVolume: 'Restaurar volumen',
  startWithWindows: 'Iniciar con el sistema',
  seasonalDecorations: 'Decoraciones de temporada',
  seasonalDecorationsHint: 'Muestra nieve, murciélagos, corazones y el isotipo y logotipo propios de cada temporada en el launcher. El logotipo cambia de color y degradado según la temporada.',
  closeBehavior: 'Al cerrar',
  closeAsk: 'Preguntar siempre',
  closeBackgroundOpt: 'Mantener en segundo plano',
  closeExitOpt: 'Cerrar completamente',
  autoUpdate: 'Actualizaciones automáticas',
  confirmLinks: 'Confirmar enlaces externos',
  actions: 'Acciones',
  checkUpdate: 'Buscar actualización',
  pinTaskbar: 'Anclar a la barra de tareas',
  restartLauncher: 'Reiniciar launcher',
  startEnabled: 'Inicio con el sistema activado.',
  startDisabled: 'Inicio con el sistema desactivado.',
  notifDnd: 'No molestar',
  notifSound: 'Sonidos de notificación',
  notifEmail: 'Avisos por correo',
  notifAutoRemove: 'Autoeliminar leídas',
  never: 'Nunca',
  minutes15: '15 minutos',
  hour1: '1 hora',
  hours24: '24 horas',
  days7: '7 días',
  notifCapture: 'Capturar',
  notifSyncNote: 'Se guarda en este equipo y se aplicará a la cuenta cuando el servicio lo permita.',
  localPlayers: 'Jugadores locales',
  localPlayer1: 'Nombre J1',
  localPlayer2: 'Nombre J2',
  guestJ2: 'Invitado J2',
  localControlsJ1: 'Controles J1',
  localControlsJ2: 'Controles J2',
  localPlayersNote: 'Se guardan en este equipo. Los nombres también se usan en el modo offline y en el 1 vs 1 local.',
  shortcutsLabel: 'Atajos',
  shortcutsNote: 'Alt+F1 minimizar · Alt+F2 HUB · Alt+F3 maximizar · Alt+F4 cerrar · Alt+F6 actualizar · Alt+F7 perfil · Alt+F8 descargas · Alt+F9 tema. También Ctrl+Shift+H (HUB), Q (cerrar), M (minimizar) y X (maximizar).',
  updateChannelLabel: 'Canal de actualizaciones',
  autoSwitchRelease: 'Cambiar a release automáticamente',
  telemetryLabel: 'Telemetría del launcher',
  settingsSaveError: 'No se pudieron guardar los ajustes: {error}',
  languageRestartEyebrow: 'IDIOMA',
  languageRestartTitle: 'Reinicia el launcher',
  languageRestartDesc: 'El idioma se aplica al instante. Puedes reiniciar ahora para recargar por completo, continuar sin reiniciar o cancelar el cambio.',
  languageRestartNow: 'Reiniciar ahora',
  languageRestartContinue: 'Continuar sin reiniciar',
  languageRestartCancel: 'Cancelar cambio',
  languageRestartToast: 'Idioma aplicado sin reiniciar. Reinicia el launcher para completar la traducción.',

  closeEyebrow: 'CERRAR MUZICMANIA',
  closeTitle: '¿Cerrar el launcher?',
  closeDesc: 'MuzicMania puede seguir en segundo plano desde la bandeja del sistema, lista para abrir el juego. Si eliges cerrar completamente, se detendrán la sesión y las comprobaciones.',
  closeRemember: 'Recordar mi elección',
  closeCancel: 'Cancelar',
  closeBackground: 'Mantener en segundo plano',
  closeExit: 'Cerrar completamente',
  closeNote: 'La bandeja permite abrir MuzicMania, ver información o salir definitivamente.',
  linkEyebrow: 'ENLACE EXTERNO',
  linkTitle: 'Salir de MuzicMania',
  linkDesc: 'Se abrirá un enlace externo en tu navegador.',
  openLink: 'Abrir enlace',

  gamePausedTitle: 'Web en pausa',
  gamePausedNote: 'El juego sigue abierto en segundo plano. Estás usando una opción del launcher; al cerrar este panel volverás a la partida.',
  gamePausedResume: 'Volver al juego',
  onlineLoadingTitle: 'Conectando con MuzicMania...',
  onlineLoadingNote: 'Preparando tu sesión y cargando el juego.',
  hubEmbedFrameTitle: 'Página de MuzicMania',
};

const EN_BASE = {
  settings: 'Settings',
  playOnline: 'Play online',
  playOffline: 'Play offline',
  retry: 'Retry connection',
  refresh: 'Refresh status',
  onlineUnavailable: 'Online unavailable',
  online: 'Online',
  offline: 'Offline',
  checking: 'Checking',
  account: 'Account',
  launcher: 'Launcher',
  community: 'Community',
  helpPages: 'Help & pages',
  session: 'Session status',
  accountLogin: 'Sign in',
  accountProfile: 'My account',
  accountLogout: 'Sign out',
  launcherSettings: 'Launcher settings',
  updateConnection: 'Refresh connection',
  accountSettings: 'Account settings',
  notifications: 'Notifications',
  notifKicker: 'Account activity',
  navBack: 'Back',
  navRefresh: 'Refresh',
  navUrlTitle: 'Current URL',
  navCopyUrl: 'Copy URL',
  navOpenBrowser: 'Open in browser',
  toggleGameWeb: 'Switch between game and web',
  backToHub: 'Back to hub',
  updateAvailable: 'Update available',
  minimize: 'Minimize',
  maximize: 'Maximize',
  close: 'Close',
  cancel: 'Cancel',
  save: 'Save',
  closeAction: 'Close',
  help: 'Help',
  support: 'Support',
  changelog: 'Changelog',
  download: 'Download',
  ciszuNetwork: 'Ciszu Network',
  madeBy: 'Made by',
  rights: 'All rights reserved',
  guest: 'Guest',
  userFallback: 'user',
  accountPresence: 'Account status',
  presenceActive: 'Active',
  presenceDnd: 'Do not disturb',
  presenceOffline: 'Offline',
  modeGame: 'GAME',
  modeWeb: 'WEB',
  urlCopied: 'URL copied',

  notifErrorTitle: 'Launcher error',
  notifWarnTitle: 'Launcher warning',
  notifFriendTitle: 'Friend request',
  notifFriendBody: 'wants to add you as a friend',
  notifEmpty: 'No notifications match this filter.',
  notifCleared: 'Notifications cleared.',
  notifLogsCleared: 'Local logs cleared.',
  notifReadAll: 'Mark all read',
  notifClear: 'Clear',
  notifClearLogs: 'Clear logs',
  notifSearch: 'Search...',
  notifAll: 'All',
  notifUnread: 'Unread',
  notifUpdates: 'Updates',
  notifErrors: 'Errors',
  notifLogs: 'Logs',
  notifAccount: 'Account',
  notifSocial: 'Social',
  notifFriend: 'Friends',
  notifSupport: 'Support',
  notifCommerce: 'Purchases',
  notifSecurity: 'Security',
  notifSystem: 'System',
  notifAchievement: 'Achievements',
  notifOldest: 'Oldest',
  notifNewest: 'Newest',
  notifOpen: 'View',
  notifView: 'View',
  notifMarkRead: 'Mark as read',
  notifReadDone: 'Read',
  notifDetailTitle: 'Notification details',
  notifClose: 'Close',
  notifReadError: 'Network error',
  notifKind: 'Notification',
  notifClearConfirm: 'All messages will be permanently deleted. Continue?',
  notifNow: 'now',
  notifMinAgo: '{n} min ago',
  notifHAgo: '{n} h ago',
  notifUpdateTitle: 'Update available',
  notifUpdateBody: 'Version {version} is ready. Open the updater to install it.',
  notifUpdateNow: 'Update',
  notifUpdateAvailable: 'Update available',

  updateContinueOffline: 'Continue offline',
  updateStay: 'Stay on this version',
  updateEyebrow: 'UPDATE',
  updateSearching: 'Checking for updates',
  updateDescInitial: 'MuzicMania checks the latest version before opening the hub.',
  updateDescChecking: 'MuzicMania checks the version policy before opening the hub.',
  updateSwitchRelease: 'Switch to release',
  updateLatest: 'Update to latest',
  updateNearest: 'Update to nearest',
  updateChoose: 'Choose version',
  updateDownloads: 'Download manually',
  updateSupport: 'Support',
  updateClose: 'Close',
  updateInstall: 'Install and restart',
  updateRetry: 'Retry',
  updateSkip: 'Stay on this version',
  updateCheckErrorTitle: 'Could not check for updates',
  updateMandatoryTitle: 'Mandatory update',
  updateMandatoryDesc: 'This installation cannot open the hub or play until it is updated.',
  updateCheckErrorDesc: 'You can retry, open the official download page or continue without checking.',
  updateNetworkError: 'Network error',
  updateStartingTitle: 'Update {version}',
  updatePreparingDesc: 'Preparing {size} from {current}.',
  updateMandatoryRestartNote: 'This update is mandatory; the launcher will restart when it finishes.',
  updateResumeNote: 'The download will resume automatically if the network fails.',
  updateNotesFallback: 'Release notes available on GitHub.',
  updateDownloadErrorTitle: 'Download error',
  updateDownloadErrorDesc: 'The download could not start. Retry or continue offline.',
  updateRetryDesc: 'Could not check for updates. Retrying…',
  updateAttemptNote: 'Attempt {n} of 3',
  updateIncompatibleTitle: 'Incompatible installer',
  updateIncompatibleNote: 'Download the official setup for your system or contact support.',
  updateMandatoryDescRun: 'You cannot open the hub or play until you install a safe, compatible version.',
  updateReleaseTitle: 'A release version is available',
  updateReleaseDesc: 'You are on beta {current}; release {release} exists.',
  updateReleaseNote: 'You can stay on beta or switch to release. Your choice is remembered.',
  updateNoCheckTitle: 'Update check unavailable',
  updateNoCheckDesc: 'Could not query the update server. Continuing offline with the installed version.',
  updateUpToDateTitle: 'MuzicMania is up to date',
  updateUpToDateLocalTitle: 'Up to date (local policy)',
  updateUpToDateDesc: 'Installed version: {version}. There are no pending updates.',
  updateAvailableTitle: 'Update available',
  updateAvailableDesc: 'Installed version {current}.',
  updateAvailableOne: '{count} compatible version available.',
  updateAvailableMany: '{count} compatible versions available.',
  updateAvailableNote: 'Choose to stay or update. Nothing is installed until you confirm.',
  updateDownloadingDesc: 'Downloading update… {downloaded}{total}',
  updateReadyTitle: 'Update ready',
  updateReadyDesc: 'Close the launcher and apply the update. The system may ask for administrator permissions.',
  updateReadyCachedNote: 'The package was already downloaded; it is reused without downloading again.',
  updateReadyDownloadedNote: 'Downloaded securely from the official CDN or GitHub Releases.',
  updateInstallErrorTitle: 'Installation error',
  updateInstallErrorDesc: 'Could not open the installer. Use the official download.',
  updateDownloadInterruptedDesc: 'The download was interrupted. Retry or continue offline; online will not start without updating.',
  updateSizeMismatch: 'The downloaded file does not match the signed manifest. Retry the download or use the official download.',
  updatePolicyFailed: 'Could not verify the online policy: {error}. Used {source}.',
  updateLocalCopy: 'the local copy',
  updatePolicyMeta: 'Policy {version} · {source}{cache}',
  updateCacheSuffix: ' · cache',
  updateRangeMany: '{first} → {last} · {count} versions',
  updateRangeOne: '{first} → {last} · {count} version',
  updateReleaseAvailable: 'Release {version} available',
  updateNoCompatible: 'No compatible versions',
  updateStayBeta: 'Stay on beta',
  updateGoTo: 'Update to {version}',
  updateChooseAction: 'Choose',
  updateBlockedSecurity: 'Security block: this version has a known vulnerability.',
  updateBlockedIntegrity: 'Integrity block: this build does not match the official version.',
  updateBlockedSupport: 'Support block: this version is no longer maintained.',

  splashInitializing: 'INITIALIZING...',
  splashReadingSettings: 'READING SETTINGS...',
  splashNote: 'Preparing the launcher and checking service status.',
  splashSupport: 'Support for delays',
  splashOpenSupport: 'Open support',
  splashCheckingUpdates: 'CHECKING FOR UPDATES...',
  splashPreparingHub: 'PREPARING HUB...',
  splashCheckingConnection: 'CHECKING CONNECTION...',
  splashInitError: 'INITIALIZATION ERROR',
  splashInitErrorNote: 'Could not read local settings. Check the installation.',

  welcomeBadge: 'FIRST TIME · CISZU ID',
  welcomeTitle: 'Welcome to MuzicMania',
  welcomeDesc: 'Your launcher is ready. In a few seconds I will show you how to update, sign in and play online or offline.',
  welcomeStart: 'Start tutorial',
  welcomeSkip: 'Skip for now',
  tutorialStep1Kicker: 'WELCOME TO MUZICMANIA',
  tutorialStep1Title: 'Your new starting point',
  tutorialStep1Text: 'This launcher checks for updates, verifies your account and lets you choose how to enter MuzicMania. It all starts here.',
  tutorialStep2Kicker: 'PRE-GAME HUB',
  tutorialStep2Title: 'Everything in one place',
  tutorialStep2Text: 'From the hub you can play online, start offline mode, open your account, change settings and access support, community and official pages.',
  tutorialStep3Kicker: 'ONLINE / OFFLINE',
  tutorialStep3Title: 'Play even without a connection',
  tutorialStep3Text: 'If there is no internet, the hub remains available with a local guest account and offline tracks. When you reconnect you can restart the launcher to use your CISZU ID account.',
  tutorialStep4Kicker: 'CISZU ID',
  tutorialStep4Title: 'One account, all your progress',
  tutorialStep4Text: 'Sign in with CISZU ID to save your progress and settings. If you already have a session, the launcher will remember it next time.',
  tutorialBack: 'Back',
  tutorialSkip: 'Skip tutorial',
  continue: 'Continue',
  tutorialEnterHub: 'Enter hub',
  tutorialStepLabel: 'Step {n}',

  loginEyebrow: 'CISZU ID · SIGN IN',
  loginTitle: 'Connect your account',
  loginDesc: 'Use your CISZU ID account to save progress and reputation. Accounts cannot be created from the launcher.',
  loginChipChecking: 'Checking…',
  loginServiceAvailable: 'Service available',
  loginNoConnection: 'No connection',
  loginEmailPlaceholder: 'CISZU ID email',
  loginPasswordPlaceholder: 'Password',
  loginShowPassword: 'Show password',
  loginHidePassword: 'Hide password',
  loginGuest: 'Browse as guest',
  loginForgot: 'Forgot my password',
  loginRegister: 'Create account',
  loginRemember: 'Remember me on this device for 30 days',
  loginStatusInit: 'Sign in with your CISZU ID account.',
  loginStatusHintOnline: 'Enter your CISZU ID email and password. If the service fails, the notice will turn red.',
  loginStatusOffline: 'No connection. You can continue as a local guest or retry from the hub.',
  loginStatusLoggingIn: 'Connecting to CISZU ID…',
  loginStatusLoggedIn: 'Signed in. Opening the hub…',
  loginStatusInvalid: 'Incorrect email or password. Check your details, use “Forgot my password” or browse as guest.',
  loginStatusRateLimited: 'Too many attempts in a row. Wait a minute before trying again.',
  loginStatusGenericError: 'We could not validate the session. Check your email and password; if they are correct, the service may be down. You can also use Google/GitHub or continue as guest.',
  loginStatusMissing: 'Enter your CISZU ID email and password.',
  loginChipStaffRequired: 'Staff credential required',
  loginChipStaffInvalid: 'Invalid staff key',
  loginChipInvalidCreds: 'Incorrect credentials',
  loginChipRateLimited: 'Too many attempts',
  loginChipLoginFailed: 'Could not sign in',
  loginToastOffline: 'No connection: start the launcher in online mode to use CISZU ID.',
  loginForgotToast: 'We will open the website to reset your password.',
  loginRegisterToast: 'We will open the website to create your CISZU ID account.',
  loginPollTimeout: 'Could not complete sign in. Close the CISZU ID window and try again, or continue as guest.',
  loginOAuthWait: 'Complete sign in in your browser. When finished, the launcher will connect automatically.',
  loginStatusCancelled: 'Operation cancelled. You can try again or continue as guest.',
  loginMfaPending: 'Two-step verification pending.',
  mfaEyebrow: 'TWO-STEP VERIFICATION',
  mfaHint: 'Choose how to confirm it is you.',
  mfaHintAccount: 'Account {hint}. Choose a method.',
  mfaCodePlaceholder: 'Code',
  mfaSend: 'Send code',
  mfaVerify: 'Verify',
  mfaBack: 'Back',
  mfaMethodPasskey: 'Passkey / USB key',
  mfaMethodTotp: 'Authenticator app',
  mfaMethodEmail: 'Email code',
  mfaMethodSms: 'SMS code',
  mfaMethodRecovery: 'Recovery code',
  mfaSending: 'Sending code…',
  mfaSentTo: 'Code sent to {hint}.',
  mfaSent: 'Code sent.',
  mfaSendFailed: 'Could not send the code.',
  mfaCodeIncomplete: 'Enter the complete code.',
  mfaVerifying: 'Verifying…',
  mfaWrongCode: 'Incorrect code.',
  mfaStaffInvalidLong: 'The key is invalid, already used or expired. Ask staff for another one.',
  staffEyebrow: 'STAFF SECURITY',
  staffTitle: 'Secret credential',
  staffDesc: 'This is a staff account. Enter the single-use ELEV- key given to you by another staff member.',
  staffDescCompleted: 'Two-step verification is complete. The staff credential is still required to finish.',
  staffConfirm: 'Validate credential',
  staffStatusEmpty: 'Enter the credential.',
  staffStatusValidating: 'Validating…',
  staffStatusInvalid: 'The key is invalid, already used or expired.',
  staffStatusGeneric: 'Could not validate the credential.',

  welcomeFirst: 'WELCOME TO MUZICMANIA',
  welcomeBack: 'WELCOME BACK',
  welcomeFirstText: 'Looks like your first time. This is your hub: update, sign in with CISZU ID and choose online or offline.',
  welcomeBackText: 'Welcome back, {name}. Choose how you want to enter the game.',
  hubWelcomeInit: 'Your launcher is ready. Choose how you want to enter the game.',
  sessionLocalOnline: 'Local session · sign in whenever you want',
  sessionLocalOffline: 'Offline local session',
  sessionLocalShort: 'Local session',
  sessionCiszu: '@{username} · CISZU ID',
  disclaimerOnline: 'Connection available. Online mode syncs your account; offline uses local tracks.',
  disclaimerOffline: 'No connection to the service. Offline mode is available and does not require internet.',
  sessionNoteGuest: 'Local guest. No online account linked.',
  sessionNote: 'Remembered session: @{username}.',
  vipOn: 'VIP enabled',
  vipAuto: 'automatic',
  vipHint: 'Staff or VIP accounts only. Never in offline mode.',
  connectionChecked: 'Connection is checked on startup.',
  hubDisclaimerInit: 'Offline mode uses local tracks and does not require a connection.',
  latestChanges: 'Latest changes',
  viewFullChangelog: 'View full changelog',
  muzicPages: 'MuzicMania pages',
  pageHome: 'Home',
  pageLibrary: 'Library',
  pageLeaderboard: 'Leaderboard',
  pageStats: 'Stats',
  pageTwangies: 'Twangies',
  pageProfile: 'Profile',
  pageSettings: 'Settings',
  pageCredits: 'Credits',
  pageAbout: 'About',
  pagePremium: 'Premium',
  pageReviews: 'Reviews',
  pageFaq: 'FAQ',
  pageInfo: 'Information',
  pageTeam: 'Team',
  pageContact: 'Contact',
  pageSocial: 'Social',
  pageForum: 'Forum',
  pageGlossary: 'Glossary',
  pageRules: 'Rules',
  pageGuidelines: 'Guidelines',
  pageTerms: 'Terms',
  pagePolicy: 'Policy',
  pageLicense: 'License',
  pageDonate: 'Donate',
  pageFeedback: 'Feedback',
  pageAppeal: 'Appeal',
  offlineKicker: 'OFFLINE MODE · BETA',
  offlineTitle: 'You are running MuzicMania without a connection',
  offlineDesc: 'You can play your locally downloaded tracks and levels. Online mode, leaderboard, shop and rooms are disabled.',
  offlineBack: 'Back to menu',
  offlineNote: 'Local guest session · Offline levels are in beta.',
  offlineEmbedEyebrow: 'NO CONNECTION',
  offlineEmbedTitle: 'This page needs internet',
  offlineEmbedDesc: 'The hub can open MuzicMania pages inside the launcher, but there is no connection right now. Retry or open it in your external browser.',
  offlineEmbedRetry: 'Retry connection',
  offlineEmbedExternal: 'Open external web',
  offlineEmbedNoConnectionToast: 'Still no connection. Try the external web or retry later.',
  menuTitle: 'What do you want to do?',
  menuDesc: 'ESC pauses in game; Shift+ESC opens this menu. In Web Mode the top bar lets you copy the URL, refresh and go back.',
  menuSwitchWeb: 'Switch to Web Mode',
  menuExit: 'Exit MuzicMania',
  hubRefreshOfflineToast: 'No connection available. Offline mode remains active.',
  hubRefreshOnlineToast: 'Connection restored. Session is active.',
  playOnlineNeedLogin: 'Sign in with CISZU ID to play online.',
  playOnlineOpenError: 'Could not open the online game. Check your connection and try again.',
  playOnlineError: 'Could not open the game: {error}',
  presenceToastActive: 'Status: active',
  presenceToastDnd: 'Status: do not disturb',
  presenceToastOffline: 'Status: offline',
  presenceError: 'Could not change status: {error}',
  pinWindowsToast: 'Shortcut created. Find MuzicMania in the applications menu.',
  pinOtherToast: 'Shortcut created in the applications menu.',
  changelogUpdateFallback: 'Update',

  settingsEyebrow: 'SETTINGS',
  settingsTitle: 'Launcher options',
  settingsDesc: 'Preferences are stored locally and applied instantly.',
  hubInfo: 'Information',
  installInfo: 'Installation information',
  infoOS: 'System', infoDistro: 'Distribution', infoArch: 'Architecture', infoFormat: 'Format',
  infoSession: 'Session', infoKernel: 'Kernel', infoLauncher: 'Launcher', infoGame: 'Game',
  infoChannel: 'Channel', infoBuild: 'Build', pinMenu: 'Add to applications menu',
  languageLabel: 'Language',
  themeLabel: 'Theme',
  themeLight: 'Hymn Chant (light)',
  themeDark: 'Chanson Dirge (dark)',
  masterVolume: 'Master volume',
  masterVolumeAria: 'Launcher and game master volume',
  volumeSection: 'Volume',
  masterVolumeHint: 'Applies to music, effects and sounds in the launcher and game.',
  muteVolume: 'Mute volume',
  unmuteVolume: 'Restore volume',
  startWithWindows: 'Start with system',
  seasonalDecorations: 'Seasonal decorations',
  seasonalDecorationsHint: "Shows snow, bats, hearts and each season's own isotipo and logotype in the launcher. The logotype changes color and gradient with the season.",
  closeBehavior: 'When closing',
  closeAsk: 'Always ask',
  closeBackgroundOpt: 'Keep in background',
  closeExitOpt: 'Close completely',
  autoUpdate: 'Automatic updates',
  confirmLinks: 'Confirm external links',
  actions: 'Actions',
  checkUpdate: 'Check for updates',
  pinTaskbar: 'Pin to taskbar',
  restartLauncher: 'Restart launcher',
  startEnabled: 'Start with system enabled.',
  startDisabled: 'Start with system disabled.',
  notifDnd: 'Do not disturb',
  notifSound: 'Notification sounds',
  notifEmail: 'Email alerts',
  notifAutoRemove: 'Auto-remove read',
  never: 'Never',
  minutes15: '15 minutes',
  hour1: '1 hour',
  hours24: '24 hours',
  days7: '7 days',
  notifCapture: 'Capture',
  notifSyncNote: 'Stored on this device and applied to your account when the service allows it.',
  localPlayers: 'Local players',
  localPlayer1: 'Player 1 name',
  localPlayer2: 'Player 2 name',
  guestJ2: 'Guest P2',
  localControlsJ1: 'Player 1 controls',
  localControlsJ2: 'Player 2 controls',
  localPlayersNote: 'Stored on this device. Names are also used in offline mode and local 1v1.',
  shortcutsLabel: 'Shortcuts',
  shortcutsNote: 'Alt+F1 minimize · Alt+F2 HUB · Alt+F3 maximize · Alt+F4 close · Alt+F6 refresh · Alt+F7 profile · Alt+F8 downloads · Alt+F9 theme. Also Ctrl+Shift+H (HUB), Q (close), M (minimize) and X (maximize).',
  updateChannelLabel: 'Update channel',
  autoSwitchRelease: 'Switch to release automatically',
  telemetryLabel: 'Launcher telemetry',
  settingsSaveError: 'Could not save settings: {error}',
  languageRestartEyebrow: 'LANGUAGE',
  languageRestartTitle: 'Restart the launcher',
  languageRestartDesc: 'The language is applied instantly. You can restart now for a full reload, continue without restarting or cancel the change.',
  languageRestartNow: 'Restart now',
  languageRestartContinue: 'Continue without restarting',
  languageRestartCancel: 'Cancel change',
  languageRestartToast: 'Language applied without restarting. Restart the launcher to finish the translation.',

  closeEyebrow: 'CLOSE MUZICMANIA',
  closeTitle: 'Close the launcher?',
  closeDesc: 'MuzicMania can keep running in the background from the system tray, ready to open the game. If you choose to close completely, the session and checks will stop.',
  closeRemember: 'Remember my choice',
  closeCancel: 'Cancel',
  closeBackground: 'Keep in background',
  closeExit: 'Close completely',
  closeNote: 'The tray lets you open MuzicMania, view information or exit completely.',
  linkEyebrow: 'EXTERNAL LINK',
  linkTitle: 'Leaving MuzicMania',
  linkDesc: 'An external link will open in your browser.',
  openLink: 'Open link',

  gamePausedTitle: 'Web paused',
  gamePausedNote: 'The game remains open in the background. You are using a launcher option; closing this panel will return you to the game.',
  gamePausedResume: 'Return to game',
  onlineLoadingTitle: 'Connecting to MuzicMania...',
  onlineLoadingNote: 'Preparing your session and loading the game.',
  hubEmbedFrameTitle: 'MuzicMania page',
};

const ES_ES = Object.assign({}, ES_BASE, {
  settingsDesc: 'Las preferencias se guardan en este equipo y se aplican al instante.',
  loginForgot: 'He olvidado mi contraseña',
  loginStatusInvalid: 'Correo o contraseña incorrectos. Revisa tus datos, usa «He olvidado mi contraseña» o explora como invitado.',
  startWithWindows: 'Iniciar con el sistema',
  pinTaskbar: 'Anclar a la barra de tareas',
  localPlayersNote: 'Se guardan en este equipo. Los nombres también se usan en el modo offline y en el 1 vs 1 local.',
});

const EN_UK = Object.assign({}, EN_BASE, {
  startWithWindows: 'Start with the system',
  loginStatusInvalid: 'Incorrect email or password. Check your details, use “Forgot my password” or browse as guest.',
  localPlayersNote: 'Stored on this computer. Names are also used in offline mode and local 1v1.',
  settingsDesc: 'Preferences are stored on this computer and applied instantly.',
});

const I18N = {
  'es-latam': ES_BASE,
  'es-es': ES_ES,
  'en-us': EN_BASE,
  'en-uk': EN_UK,
};

const HTML_LANGS = { 'es-latam': 'es-419', 'es-es': 'es-ES', 'en-us': 'en-US', 'en-uk': 'en-GB' };

function normalizeLanguage(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'es-latam';
  if (Object.prototype.hasOwnProperty.call(I18N, raw)) return raw;
  if (raw === '1034') return 'es-latam';
  if (raw === '1033') return 'en-us';
  const lower = raw.toLowerCase();
  if (lower === 'es' || lower.startsWith('es')) return 'es-latam';
  if (lower === 'en' || lower.startsWith('en')) return 'en-us';
  return 'en-us';
}

function isSpanishLanguage(language = state.settings?.language) {
  const normalized = normalizeLanguage(language);
  return normalized === 'es-latam' || normalized === 'es-es';
}

function htmlLanguage(code) {
  return HTML_LANGS[normalizeLanguage(code)] || 'es-419';
}

function vipEnabledPref() {
  return localStorage.getItem('launcher_vip_enabled') !== '0';
}
function tr(key, vars) {
  const lang = normalizeLanguage(state.settings?.language);
  const dict = I18N[lang] || I18N['es-latam'];
  let text = dict[key] ?? I18N['es-latam'][key] ?? key;
  if (vars && typeof vars === 'object') {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replace(new RegExp(`\\{${name}\\}`, 'g'), String(value));
    }
  }
  return text;
}

function renderInstallInfo() {
  const platform = state.boot?.platform || {};
  const distro = [platform.distro, platform.distro_version].filter(Boolean).join(' ');
  const isLinux = platform.os === 'linux';
  setText('info-os', platform.os_label || platform.os || '—');
  setText('info-distro', distro || platform.distro_id || '—');
  setText('info-arch', platform.arch || '—');
  setText('info-format', platform.package_format ? String(platform.package_format).toUpperCase() : '—');
  setText('info-session', [platform.session_type, platform.desktop].filter(Boolean).join(' · ') || '—');
  setText('info-kernel', platform.kernel || '—');
  setText('info-launcher', `v${state.boot?.version || BUILD.launcherVersion}`);
  setText('info-game', `v${state.boot?.game_version || BUILD.gameVersion}`);
  setText('info-channel', String(state.boot?.channel || BUILD.channel || 'beta').toUpperCase());
  setText('info-build', state.boot?.build_date || BUILD.buildDate || '—');
  setText('info-path', platform.install_path || '—');
  setText('hub-top-channel', String(state.boot?.channel || BUILD.channel || 'beta').toUpperCase());
  ['info-distro-row', 'info-session-row', 'info-kernel-row'].forEach((id) => {
    $(id)?.classList.toggle('hidden', !isLinux);
  });
  const startupLine = $('startup-line');
  if (startupLine) startupLine.classList.toggle('hidden', platform.startup_supported === false);
  const pinButton = $('settings-pin');
  if (pinButton) {
    const label = pinButton.querySelector('span');
    if (label) label.textContent = platform.os === 'windows' ? tr('pinTaskbar') : tr('pinMenu');
  }
}

window.showInstallInfo = function showInstallInfo() {
  renderInstallInfo();
  $('settings-modal')?.classList.remove('hidden');
  window.setTimeout(() => {
    $('settings-info-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, 80);
};

function applyTheme(theme) {
  const value = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = value;
  document.body.dataset.theme = value;
  try { localStorage.setItem('muzic_launcher_theme', value); } catch {}
  $('offline-game-frame')?.contentWindow?.postMessage({ type: 'muzic-theme', theme: value }, '*');
}

const MASTER_VOLUME_KEY = 'muzic_launcher_master_volume';
let masterVolumeNotifyTimer = null;
let lastNonZeroMasterVolume = 100;
let lastPersistedMasterVolume = null;

function normalizeMasterVolume(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 100;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function currentMasterVolume() {
  return normalizeMasterVolume(state.settings?.master_volume ?? 100);
}

function masterVolumeFactor() {
  return currentMasterVolume() / 100;
}

function postMasterVolumeToFrames(volume) {
  const message = { type: 'muzic-volume', volume };
  try { $('offline-game-frame')?.contentWindow?.postMessage(message, '*'); } catch { /* noop */ }
  try { $('hub-embed-frame')?.contentWindow?.postMessage(message, '*'); } catch { /* noop */ }
}

function updateMasterVolumeMuteButton(volume) {
  const button = $('modal-master-volume-mute');
  if (!button) return;
  const muted = Number(volume) <= 0;
  const use = button.querySelector('use');
  if (use) use.setAttribute('href', muted ? '#i-volume-x' : '#i-volume');
  const label = tr(muted ? 'unmuteVolume' : 'muteVolume');
  button.setAttribute('title', label);
  button.setAttribute('aria-label', label);
  button.classList.toggle('muted', muted);
  button.setAttribute('aria-pressed', muted ? 'true' : 'false');
}

function applyMasterVolume(value, options = {}) {
  const volume = normalizeMasterVolume(value);
  if (state.settings) state.settings = { ...state.settings, master_volume: volume };
  const range = $('modal-master-volume');
  if (range) range.value = String(volume);
  const output = $('modal-master-volume-value');
  if (output) output.textContent = `${volume}%`;
  if (volume > 0) lastNonZeroMasterVolume = volume;
  updateMasterVolumeMuteButton(volume);
  try { localStorage.setItem(MASTER_VOLUME_KEY, String(volume)); } catch { /* noop */ }
  postMasterVolumeToFrames(volume);
  if (options.persist) {
    void persistSettings({ master_volume: volume });
  } else if (options.notify !== false) {
    clearTimeout(masterVolumeNotifyTimer);
    masterVolumeNotifyTimer = setTimeout(() => {
      invoke('launcher_set_master_volume', { volume }).catch(() => {});
    }, 60);
  }
  return volume;
}

function syncMasterVolumeFromSettings() {
  const volume = normalizeMasterVolume(state.settings?.master_volume ?? 100);
  if (state.settings) state.settings.master_volume = volume;
  applyMasterVolume(volume, { notify: false });
}

const LAUNCHER_SEASONS = [
  { month: 1, kind: 'new_year', color: '#facc15', glyph: '🎉', extra: '✦', symbols: ['✦', '✧', '🎆', '⋆'] },
  { month: 2, kind: 'valentine', color: '#fb7185', glyph: '💗', extra: '🌸', symbols: ['♥', '♡', '💕', '✦'] },
  { month: 3, kind: 'spring', color: '#86efac', glyph: '🌸', extra: '🍃', symbols: ['✿', '❀', '🌿', '✦'] },
  { month: 4, kind: 'easter', color: '#fde68a', glyph: '🐰', extra: '🥚', symbols: ['🥚', '🐣', '✿', '✦'] },
  { month: 5, kind: 'flowers', color: '#f472b6', glyph: '🌷', extra: '🌹', symbols: ['🌷', '🌹', '🌼', '✦'] },
  { month: 6, kind: 'summer', color: '#38bdf8', glyph: '☀️', extra: '🌊', symbols: ['☀', '🌊', '🐚', '✦'] },
  { month: 7, kind: 'beach', color: '#22d3ee', glyph: '🐚', extra: '⭐', symbols: ['🐚', '⭐', '🌊', '✦'] },
  { month: 8, kind: 'festival', color: '#c084fc', glyph: '🎉', extra: '🎆', symbols: ['🎉', '🎊', '✨', '🎆'] },
  { month: 9, kind: 'school', color: '#f59e0b', glyph: '✏️', extra: '📚', symbols: ['📚', '✏️', '🎒', '🍂'] },
  { month: 10, kind: 'halloween', color: '#fb923c', glyph: '🎃', extra: '🦇', symbols: ['🦇', '🎃', '🕷️', '🕸️'] },
  { month: 11, kind: 'autumn', color: '#d97706', glyph: '🍁', extra: '🍂', symbols: ['🍂', '🍁', '🌰', '✦'] },
  { month: 12, kind: 'christmas', color: '#ef4444', glyph: '🎅', extra: '❄️', symbols: ['❄', '❅', '❆', '🎄', '🎁'] },
];

function activeLauncherSeason(date = new Date()) {
  return LAUNCHER_SEASONS[(date.getUTCMonth() + 12) % 12];
}

function cleanupSeasonalLogos() {
  document.querySelectorAll('.launcher-season-accessory').forEach((node) => node.remove());
  document.querySelectorAll('img[data-season-base-src]').forEach((img) => {
    const base = img.dataset.seasonBaseSrc;
    if (base) img.setAttribute('src', base);
    delete img.dataset.seasonBaseSrc;
  });
  document.querySelectorAll('.launcher-season-logo-wrap').forEach((wrapper) => {
    const img = wrapper.querySelector('img');
    if (img) wrapper.replaceWith(img);
    else wrapper.remove();
  });
  document.getElementById('launcher-season-layer')?.remove();
}

function applySeasonalDecorations() {
  const enabled = state.settings?.seasonal_decorations !== false;
  const root = document.documentElement;
  root.classList.toggle('season-decor-on', enabled);
  if (!enabled) {
    delete root.dataset.seasonKind;
    cleanupSeasonalLogos();
    return;
  }
  const season = activeLauncherSeason();
  root.dataset.seasonKind = season.kind;
  root.style.setProperty('--season-primary', season.color);

  let layer = document.getElementById('launcher-season-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'launcher-season-layer';
    layer.className = 'launcher-season-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  if (!layer.dataset.ready) {
    layer.dataset.ready = '1';
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 14; i += 1) {
      const span = document.createElement('span');
      span.className = 'launcher-season-symbol';
      span.textContent = season.symbols[i % season.symbols.length];
      span.style.left = `${(i * 7.1 + 3) % 98}%`;
      span.style.fontSize = `${12 + (i % 5) * 4}px`;
      span.style.color = i % 2 === 0 ? season.color : '#ffffff';
      span.style.animationDelay = `-${(i * 1.7) % 14}s`;
      span.style.animationDuration = `${14 + (i % 4) * 3}s`;
      frag.appendChild(span);
    }
    layer.appendChild(frag);
  }

  // Recambio real del isotipo y del logotipo por temporada (carpeta
  // splash/season/<slug>/): ambos cambian de color/degradado según la temporada.
  document.querySelectorAll('img').forEach((img) => {
    const current = img.getAttribute('src') || '';
    const base = img.dataset.seasonBaseSrc || (
      current.endsWith('/isotipo.svg') || current === 'isotipo.svg' || current === './isotipo.svg'
        ? 'isotipo.svg'
        : current.endsWith('/logo.svg') || current === 'logo.svg' || current === './logo.svg'
          ? 'logo.svg'
          : ''
    );
    if (!base) return;
    img.dataset.seasonBaseSrc = base;
    img.src = `season/${season.kind}/${base}`;
  });
}

function updateLanguagePicker(code) {
  const normalized = normalizeLanguage(code);
  const info = LANGUAGES.find((item) => item.code === normalized) || LANGUAGES[1];
  const flag = $('launcher-language-flag');
  const label = $('launcher-language-label');
  if (flag) flag.src = info.flag;
  if (label) label.textContent = info.label;
  document.querySelectorAll('#launcher-language-menu .language-option').forEach((option) => {
    option.classList.toggle('selected', option.getAttribute('data-lang') === normalized);
  });
}

function renderLanguageMenu() {
  const menu = $('launcher-language-menu');
  if (!menu) return;
  menu.innerHTML = '';
  LANGUAGES.forEach((item) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'language-option';
    button.setAttribute('data-lang', item.code);
    button.setAttribute('role', 'option');
    const image = document.createElement('img');
    image.src = item.flag;
    image.alt = '';
    const label = document.createElement('span');
    label.textContent = item.label;
    button.appendChild(image);
    button.appendChild(label);
    button.addEventListener('click', () => requestLanguageChange(item.code));
    menu.appendChild(button);
  });
  updateLanguagePicker(state.settings?.language || 'es-latam');
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const key = element.getAttribute('data-i18n');
    if (key) setElementLabel(element, tr(key));
  });
  [['data-i18n-placeholder', 'placeholder'], ['data-i18n-title', 'title'],
    ['data-i18n-aria-label', 'aria-label'], ['data-i18n-embed-title', 'data-embed-title']].forEach(([attr, target]) => {
    document.querySelectorAll(`[${attr}]`).forEach((element) => {
      const key = element.getAttribute(attr);
      if (key) element.setAttribute(target, tr(key));
    });
  });
}

function applyLanguage(language) {
  const normalized = normalizeLanguage(language);
  state.settings = { ...(state.settings || {}), language: normalized };
  document.documentElement.lang = htmlLanguage(normalized);
  applyTranslations();
  updateLanguagePicker(normalized);
  renderNotificationLabels();
  renderInstallInfo();
  window.renderAccountMenu?.();
  if ($('view-tutorial')?.classList.contains('active')) renderTutorial();
  if ($('view-login')?.classList.contains('active')) refreshLoginTexts();
  if (state.notifOpen) renderNotifications();
  if ($('view-hub')?.classList.contains('active')) renderHub();
  if ($('settings-modal') && !$('settings-modal').classList.contains('hidden')) syncSettingsForm();
  window.setLauncherMode?.(launcherMode);
  const settingsButton = $('settings-open');
  if (settingsButton) {
    settingsButton.title = tr('settings');
    settingsButton.setAttribute('aria-label', tr('settings'));
  }
}

function openLanguagePicker() {
  $('launcher-language-picker')?.classList.add('open');
  $('launcher-language-trigger')?.setAttribute('aria-expanded', 'true');
}

function closeLanguagePicker() {
  $('launcher-language-picker')?.classList.remove('open');
  $('launcher-language-trigger')?.setAttribute('aria-expanded', 'false');
}

function requestLanguageChange(code) {
  closeLanguagePicker();
  const normalized = normalizeLanguage(code);
  const current = normalizeLanguage(state.settings?.language);
  if (normalized === current) return;
  state.previousLanguage = current;
  state.pendingLanguage = normalized;
  applyLanguage(normalized);
  $('language-restart-modal')?.classList.remove('hidden');
}

const TUTORIAL = [
  { icon: '✦', kickerKey: 'tutorialStep1Kicker', titleKey: 'tutorialStep1Title', textKey: 'tutorialStep1Text' },
  { icon: '◈', kickerKey: 'tutorialStep2Kicker', titleKey: 'tutorialStep2Title', textKey: 'tutorialStep2Text' },
  { icon: '◉', kickerKey: 'tutorialStep3Kicker', titleKey: 'tutorialStep3Title', textKey: 'tutorialStep3Text' },
  { icon: '◇', kickerKey: 'tutorialStep4Kicker', titleKey: 'tutorialStep4Title', textKey: 'tutorialStep4Text' },
];

function invoke(command, args = {}) {
  const internals = window.__TAURI_INTERNALS__;
  if (!internals || typeof internals.invoke !== 'function') {
    return Promise.reject(new Error('tauri_unavailable'));
  }
  return internals.invoke(command, args);
}

function apiHostLabel() {
  try {
    return new URL(API_BASE).host;
  } catch {
    return 'muzicmania.ciszuko-antony.workers.dev';
  }
}

function resolveSiteUrl(url) {
  if (!url) return url;
  try {
    const parsed = new URL(url, API_BASE);
    for (const site of Object.keys(siteOrigins)) {
      const current = String(siteOrigins[site] || '').replace(/\/+$/, '');
      if (current && parsed.origin === current) return parsed.toString();
      if ((SITE_ALIASES[site] || []).includes(parsed.origin)) {
        return current + parsed.pathname + parsed.search + parsed.hash;
      }
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

function updateSiteLinks() {
  document.querySelectorAll('[data-url][href], [data-external]').forEach((element) => {
    const attr = element.hasAttribute('data-external') && !element.hasAttribute('data-url') ? 'data-external' : 'href';
    const value = element.getAttribute(attr);
    if (!value || !/^https?:\/\//i.test(value)) return;
    const resolved = resolveSiteUrl(value);
    if (resolved && resolved !== value) element.setAttribute(attr, resolved);
  });
}

let siteRoutingRefresh = null;
function refreshSiteRouting() {
  if (!window.__TAURI_INTERNALS__ || typeof window.__TAURI_INTERNALS__.invoke !== 'function') {
    return Promise.resolve();
  }
  if (siteRoutingRefresh) return siteRoutingRefresh;
  siteRoutingRefresh = invoke('launcher_site_routes')
    .then((data) => {
      if (!data || typeof data !== 'object') return;
      if (data.origins && typeof data.origins === 'object') {
        for (const site of Object.keys(siteOrigins)) {
          if (typeof data.origins[site] === 'string' && data.origins[site]) {
            siteOrigins[site] = data.origins[site].replace(/\/+$/, '');
          }
        }
      }
      API_BASE = (data.apiBase || siteOrigins.muzicmania || API_BASE).replace(/\/+$/, '');
      window.__MUZIC_SITE_ORIGINS__ = siteOrigins;
      window.__MUZIC_API_BASE__ = API_BASE;
      updateSiteLinks();
      const current = $('titlebar-url');
      if (current && (!current.textContent || current.textContent.includes('vercel.app') || current.textContent.includes('workers.dev'))) {
        setText('titlebar-url', apiHostLabel());
      }
    })
    .catch(() => undefined)
    .finally(() => {
      siteRoutingRefresh = null;
    });
  return siteRoutingRefresh;
}
window.muzicResolveSiteUrl = resolveSiteUrl;
window.muzicApiBase = () => API_BASE;

function show(id) {
  document.querySelectorAll('.view').forEach((view) => view.classList.remove('active'));
  const target = $(id);
  if (target) target.classList.add('active');
  document.body.classList.toggle('onboarding', ['view-welcome', 'view-tutorial', 'view-login'].includes(id));
  document.documentElement.dataset.launcherView = ['view-hub', 'view-welcome', 'view-tutorial', 'view-login'].includes(id) ? 'hub' : 'game';
  if (id !== 'view-splash') {
    clearTimeout(state.splashSupportTimer);
    $('splash-support')?.classList.add('hidden');
  }
  updateTitlebarState();
}

function updateTitlebarState() {
  const active = document.querySelector('.view.active');
  const id = active ? active.id : '';
  const hub = $('titlebar-hub');
  if (hub) hub.disabled = onlineGameActive ? false : (id === 'view-hub' || ['view-welcome', 'view-tutorial', 'view-login'].includes(id) || Boolean(state.policy?.mandatory));
}

let onlineGameActive = false;

function showGamePausedScreen() {
  const el = $('game-paused');
  if (el) el.classList.remove('hidden');
  const loading = $('online-loading');
  if (loading) loading.classList.add('hidden');
}

function hideGamePausedScreen() {
  const el = $('game-paused');
  if (el) el.classList.add('hidden');
}

function showOnlineLoading() {
  onlineGameActive = true;
  gameHiddenForOverlay = false;
  hideGamePausedScreen();
  window.setLauncherMode('game');
  const el = $('online-loading');
  if (el) el.classList.remove('hidden');
  updateTitlebarState();
}

function hideOnlineLoading() {
  const el = $('online-loading');
  if (el) el.classList.add('hidden');
  updateTitlebarState();
}

function showOnlineError() {
  onlineGameActive = false;
  gameHiddenForOverlay = false;
  hideGamePausedScreen();
  hideOnlineLoading();
  toast(tr('playOnlineOpenError'), 'error');
}

window.showOnlineLoading = showOnlineLoading;
window.hideOnlineLoading = hideOnlineLoading;
window.showOnlineError = showOnlineError;

async function showHub() {
  closeHubEmbed();
  invoke('launcher_online_close').catch(() => {});
  onlineGameActive = false;
  gameHiddenForOverlay = false;
  hideGamePausedScreen();
  window.setLauncherMode('game');
  hideOnlineLoading();
  window.CiszuTelemetry?.setActivity('hub');
  void refreshSiteRouting();
  if (state.policy?.mandatory) return;
  if (!state.boot?.tutorial_done) return;
  if (state.online && !state.forcedOffline && !state.session) return;
  stopLoginPoll();
  stopOfflineGame();
  await invoke('launcher_show_hub').catch(() => {});
  show('view-hub');
  renderHub();
  syncOnlineNotifications();
  checkForUpdatesQuietly();
}
window.showHub = showHub;

let hubEmbedOpen = false;
let hubEmbedPath = '';
let pendingEmbedPath = '';
let pendingEmbedTitle = '';
let hubEmbedSessionPromise = null;

function requestEmbedSession() {
  if (!hubEmbedSessionPromise) {
    hubEmbedSessionPromise = invoke('launcher_embed_session').catch(() => null);
  }
  return hubEmbedSessionPromise;
}

function openHubEmbed(path, title = 'MuzicMania') {
  if (!state.online || state.forcedOffline) {
    pendingEmbedPath = path;
    pendingEmbedTitle = title;
    $('offline-embed-dialog')?.classList.remove('hidden');
    return;
  }
  const url = `${API_BASE}${path}${path.includes('?') ? '&' : '?'}embed=1&launcher=1`;
  try { window.hideLauncherMenu?.(); } catch { /* noop */ }
  try { closeNotifications(); } catch { /* noop */ }
  try { $('account-menu')?.classList.add('hidden'); } catch { /* noop */ }
  try { $('settings-modal')?.classList.add('hidden'); } catch { /* noop */ }
  hubEmbedPath = path;
  hubEmbedOpen = true;
  state.hubEmbedUrl = url;
  hubEmbedSessionPromise = null;
  void requestEmbedSession();
  const frame = $('hub-embed-frame');
  if (frame) frame.src = url;
  const titleElement = $('hub-embed-title');
  if (titleElement) titleElement.textContent = title;
  // Si el juego online está abierto, la webview hija queda oculta mientras el
  // modal esté encima; al cerrar con la X vuelve a mostrarse.
  hideGameForOverlay();
  $('hub-embed')?.classList.remove('hidden');
  document.documentElement.dataset.launcherEmbed = '1';
  $('hub-embed-close')?.focus();
}

function closeHubEmbed() {
  if (!hubEmbedOpen) return;
  hubEmbedOpen = false;
  hubEmbedPath = '';
  hubEmbedSessionPromise = null;
  const frame = $('hub-embed-frame');
  if (frame) frame.src = 'about:blank';
  $('hub-embed')?.classList.add('hidden');
  delete document.documentElement.dataset.launcherEmbed;
  restoreGameAfterOverlay();
}

function activeHubEmbedUrl() {
  try {
    const frame = $('hub-embed-frame');
    const href = frame?.contentWindow?.location?.href;
    if (href && href !== 'about:blank') return href;
  } catch {
    /* cross-origin: usar la última URL conocida */
  }
  return state.hubEmbedUrl || '';
}

function webBack() {
  if (hubEmbedOpen) {
    try { $('hub-embed-frame')?.contentWindow?.history.back(); } catch { /* noop */ }
    return;
  }
  invoke('launcher_web_back').catch(() => {});
}

function webRefresh() {
  if (hubEmbedOpen) {
    try { $('hub-embed-frame')?.contentWindow?.location.reload(); } catch { /* noop */ }
    return;
  }
  invoke('launcher_web_refresh').catch(() => {});
}

function webCopy() {
  if (hubEmbedOpen) {
    const url = activeHubEmbedUrl();
    navigator.clipboard?.writeText(url).catch(() => {});
    toast(tr('urlCopied'), 'success');
    return;
  }
  invoke('launcher_web_copy_url').catch(() => {});
}

function webOpenExternal() {
  if (hubEmbedOpen) {
    const url = activeHubEmbedUrl();
    if (url) openExternal(url);
    return;
  }
  invoke('launcher_web_open_external').catch(() => {});
}

let gameHiddenForOverlay = false;

function hasOpenLauncherOverlay() {
  return [
    'notifications-menu',
    'settings-modal',
    'account-menu',
    'launcher-menu',
    'close-dialog',
    'link-dialog',
    'offline-embed-dialog',
    'hub-embed',
  ].some((id) => {
    const el = $(id);
    return Boolean(el && !el.classList.contains('hidden'));
  });
}

/** La webview del juego queda encima del HTML del launcher; al abrir un panel
 *  de la titlebar hay que ocultarla para que el panel reciba el foco y los
 *  clics. Mientras está oculta se muestra la pantalla "Web en pausa", nunca el
 *  login ni el estado de carga de la web. */
function hideGameForOverlay() {
  if (!onlineGameActive) return;
  showGamePausedScreen();
  if (gameHiddenForOverlay) return;
  gameHiddenForOverlay = true;
  invoke('launcher_hide_game').catch(() => {});
}

function restoreGameAfterOverlay() {
  if (!gameHiddenForOverlay) return;
  if (hasOpenLauncherOverlay()) return;
  gameHiddenForOverlay = false;
  hideGamePausedScreen();
  if (onlineGameActive) invoke('launcher_show_game').catch(() => {});
}

function resumeOnlineGameFromPaused() {
  ['notifications-menu', 'account-menu', 'launcher-menu', 'settings-modal', 'link-dialog', 'offline-embed-dialog'].forEach((id) => {
    $(id)?.classList.add('hidden');
  });
  if (typeof state !== 'undefined' && state) state.notifOpen = false;
  restoreGameAfterOverlay();
}

function stopOfflineGame() {
  const frame = $('offline-game-frame');
  if (frame) frame.src = 'about:blank';
}

function openOfflineScreen() {
  window.CiszuTelemetry?.setActivity('offline');
  window.CiszuTelemetry?.track('play_offline', { mode: 'offline' });
  if (state.policy?.mandatory) return;
  invoke('launcher_offline_game').catch(() => {});
  startOfflineGame();
}

function startOfflineGame() {
  if (state.policy?.mandatory) return;
  const frame = $('offline-game-frame');
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  const params = new URLSearchParams({ theme });
  if (state.session?.guest && state.session?.display_name) {
    params.set('guest', state.session.display_name);
  } else if (state.session?.display_name) {
    params.set('name', state.session.display_name);
    if (state.session.avatar_url) params.set('avatar', state.session.avatar_url);
  }
  if (frame) frame.src = `local/index.html?${params.toString()}`;
  applyMasterVolume(currentMasterVolume(), { notify: false });
  show('view-offline-game');
}

function setBar(id, value) {
  const bar = $(id);
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, value))}%`;
}

function setElementLabel(element, value) {
  if (!element) return;
  const icon = Array.from(element.children).find((child) => child.tagName.toLowerCase() === 'svg' && child.classList.contains('icon'));
  if (!icon) {
    element.textContent = value;
    return;
  }
  Array.from(element.childNodes).forEach((node) => {
    if (node !== icon) element.removeChild(node);
  });
  const text = String(value == null ? '' : value);
  if (text) element.appendChild(document.createTextNode(` ${text}`));
}

function setText(id, value) {
  const element = $(id);
  if (element) setElementLabel(element, value);
}

function setPct(id, value) {
  setText(id, `${Math.round(Math.max(0, Math.min(100, value)))}%`);
}

function toast(message, type = '') {
  const element = $('toast');
  if (!element) return;
  element.textContent = message;
  element.className = type;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 4200);
}

function versionParts(value) {
  const match = String(value || '').match(/(\\d+)\\.(\\d+)\\.(\\d+)/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : [0, 0, 0];
}

function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
  }
  return 0;
}

function bytes(value) {
  if (!value) return '0 MB';
  return `${(value / 1024 / 1024).toFixed(1)} MB`;
}

function avatarLetter(session) {
  const source = session?.display_name || session?.username || '?';
  return source.trim().charAt(0).toUpperCase() || '?';
}

const FRAME_GRADIENTS = {
  default: 'linear-gradient(135deg,#ffffff,#e5e7eb,#ffffff)',
  muzicmania: 'linear-gradient(135deg,#00f0ff,#7c3aed,#ff33cc)',
  aurora: 'linear-gradient(135deg,#6ee7b7,#22d3ee,#8b5cf6)',
  sunset: 'linear-gradient(135deg,#fcd34d,#f97316,#f43f5e)',
  ocean: 'linear-gradient(135deg,#7dd3fc,#3b82f6,#2dd4bf)',
  ember: 'linear-gradient(135deg,#fde047,#f97316,#dc2626)',
  prism: 'linear-gradient(135deg,#e879f9,#67e8f9,#bef264)',
  monochrome: 'linear-gradient(135deg,#ffffff,#a1a1aa,#3f3f46)',
  royal: 'linear-gradient(135deg,#fcd34d,#a855f7,#d946ef)',
  staff_staff: 'linear-gradient(135deg,#a7f3d0,#10b981,#0e7490)',
  staff_mod: 'linear-gradient(135deg,#fef3c7,#fb923c,#dc2626)',
  staff_admin: 'conic-gradient(from 120deg,#f0abfc,#a855f7,#22d3ee,#f0abfc)',
  staff_owner: 'conic-gradient(from 0deg,#ff0040,#ff8c00,#ffe600,#22d3ee,#7c3aed,#ff33cc,#ff0040)',
};

const TITLE_STYLES = {
  title_staff_staff: { colors: ['#6ee7b7', '#10b981', '#22d3ee'], style: 'neon' },
  title_staff_mod: { colors: ['#fde68a', '#fb923c', '#ef4444'], style: 'gradient' },
  title_staff_admin: { colors: ['#f0abfc', '#a855f7', '#22d3ee'], style: 'gradient', animated: true },
  title_staff_owner: { colors: ['#ff0040', '#ff8c00', '#ffe600', '#22d3ee', '#7c3aed', '#ff33cc'], style: 'rainbow', animated: true },
  title_streak_1: { colors: ['#fde047', '#facc15'], style: 'solid' },
  title_streak_10: { colors: ['#ff5a5a', '#ef4444'], style: 'solid' },
  title_streak_25: { colors: ['#fb923c', '#f97316'], style: 'solid' },
  title_streak_50: { colors: ['#f472b6', '#ec4899'], style: 'solid' },
  title_streak_100: { colors: ['#4ade80', '#22c55e'], style: 'solid' },
  title_streak_200: { colors: ['#22d3ee', '#06b6d4'], style: 'solid' },
  title_streak_350: { colors: ['#60a5fa', '#3b82f6', '#22d3ee'], style: 'gradient', animated: true },
  title_streak_600: { colors: ['#818cf8', '#6366f1', '#a855f7'], style: 'gradient', animated: true },
  title_streak_1000: { colors: ['#c084fc', '#a855f7', '#7c3aed'], style: 'gradient', animated: true },
};

function renderPresenceButtons() {
  document.querySelectorAll('#account-presence button').forEach((button) => {
    button.classList.toggle('active', button.dataset.presence === state.presenceStatus);
  });
}

window.setPresenceStatus = function (status) {
  state.presenceStatus = ['active', 'dnd', 'offline'].includes(status) ? status : 'active';
  renderPresenceButtons();
};

window.applyLauncherProfile = function (patch = {}) {
  if (!state.session) return;
  state.session = {
    ...state.session,
    label_skin: patch.label_skin ?? state.session.label_skin ?? '',
    label_skin_animated: patch.label_skin_animated ?? state.session.label_skin_animated ?? false,
    profile_frame: patch.profile_frame ?? state.session.profile_frame ?? 'default',
    equipped_title: patch.equipped_title ?? state.session.equipped_title ?? '',
  };
  setAvatar(state.session);
  applyLabelSkin('hub-account-name', state.session);
  applyLabelSkin('account-menu-name', state.session);
  if (typeof window.renderAccountMenu === 'function') window.renderAccountMenu();
};

function setAvatar(session) {
  ['hub-avatar', 'account-avatar'].forEach((id) => {
    const element = $(id);
    if (!element) return;
    element.style.backgroundImage = FRAME_GRADIENTS[session?.profile_frame] || FRAME_GRADIENTS.default;
    element.style.padding = '2px';
    element.style.boxSizing = 'border-box';
    if (session?.avatar_url) {
      element.innerHTML = '';
      const image = document.createElement('img');
      image.src = session.avatar_url;
      image.alt = '';
      element.appendChild(image);
    } else {
      element.textContent = avatarLetter(session);
    }
  });
  if (session?.user_id) {
    fetch(`${API_BASE}/api/presence?user=${encodeURIComponent(session.user_id)}&website=muzicmania&client=launcher`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        const status = data?.presence?.status || 'offline';
        state.presenceStatus = status;
        renderPresenceButtons();
        ['hub-avatar', 'account-avatar'].forEach((id) => {
          const element = $(id);
          if (!element) return;
          element.querySelector('.avatar-presence')?.remove();
          const dot = document.createElement('span');
          dot.className = 'avatar-presence';
          dot.dataset.status = status;
          element.appendChild(dot);
        });
      })
      .catch(() => undefined);
  }
}

function applyLabelSkin(id, session) {
  const element = $(id);
  if (!element) return;
  element.classList.remove('label-rainbow');
  element.style.color = '';
  element.style.backgroundImage = '';
  element.style.webkitBackgroundClip = '';
  element.style.backgroundClip = '';
  element.style.animation = '';
  element.style.textShadow = '';
  const titleId = session?.equipped_title || '';
  const title = TITLE_STYLES[titleId];
  const rainbowGradient = 'linear-gradient(90deg,#ff0040,#ff8c00,#ffe600,#22d3ee,#7c3aed,#ff33cc,#ff0040)';
  if (title) {
    const [c1, c2 = c1, c3 = c1] = title.colors || [];
    if (title.style === 'rainbow') {
      element.style.backgroundImage = rainbowGradient;
      element.style.backgroundSize = '200% auto';
      element.style.webkitBackgroundClip = 'text';
      element.style.backgroundClip = 'text';
      element.style.color = 'transparent';
      if (title.animated) element.style.animation = 'launcher-label-rainbow 6s linear infinite';
    } else if (title.style === 'solid') {
      element.style.color = c1 || '#ffffff';
    } else if (title.style === 'neon') {
      element.style.color = '#ffffff';
      element.style.textShadow = `0 0 6px ${c1}, 0 0 14px ${c2}`;
    } else {
      element.style.backgroundImage = `linear-gradient(110deg,${c1},${c2},${c3},${c1})`;
      element.style.backgroundSize = '200% auto';
      element.style.webkitBackgroundClip = 'text';
      element.style.backgroundClip = 'text';
      element.style.color = 'transparent';
      if (title.animated) element.style.animation = 'launcher-label-rainbow 6s linear infinite';
    }
    return;
  }
  const skin = session?.label_skin;
  if (skin === 'rainbow') {
    element.classList.add('label-rainbow');
  } else if (typeof skin === 'string' && /^#[0-9a-fA-F]{6}$/.test(skin)) {
    element.style.color = skin;
  }
}

async function checkOnline() {
  const bases = [];
  for (const candidate of [
    API_BASE,
    'https://muzicmania.ciszu.run.place',
    'https://muzicmania.ciszuko-antony.workers.dev',
  ]) {
    const clean = String(candidate || '').replace(/\/+$/, '');
    if (clean && !bases.includes(clean)) bases.push(clean);
  }
  for (const base of bases) {
    try {
      const code = Number(await invoke('server_status', { url: base })) || 0;
      // Cualquier respuesta HTTP significa que hay ruta al servidor. Un 404/405
      // en HEAD no es "sin internet"; solo el 0 (sin respuesta) lo es.
      if (code > 0) return true;
    } catch {}
  }
  for (const base of bases) {
    try {
      await fetch(`${base}/favicon.ico?ping=${Date.now()}`, { mode: 'no-cors', cache: 'no-store' });
      return true;
    } catch {}
  }
  return false;
}

async function boot() {
  state.notificationPrefs = loadNotificationPrefs();
  state.notifications = loadLocalNotifications();
  try {
    const savedRead = JSON.parse(localStorage.getItem(NOTIF_SERVER_READ_KEY) || '[]');
    state.readServerIds = new Set(Array.isArray(savedRead) ? savedRead : []);
  } catch {
    state.readServerIds = new Set();
  }
  try {
    const savedRemoved = JSON.parse(localStorage.getItem('muzic_launcher_notif_removed_v1') || '[]');
    state.removedServerIds = new Set(Array.isArray(savedRemoved) ? savedRemoved : []);
  } catch {
    state.removedServerIds = new Set();
  }
  renderNotificationBadge();
  show('view-splash');
  $('splash-support')?.classList.add('hidden');
  clearTimeout(state.splashSupportTimer);
  state.splashSupportTimer = setTimeout(() => {
    if ($('view-splash')?.classList.contains('active')) $('splash-support')?.classList.remove('hidden');
  }, 15000);
  setBar('splash-bar', 4);
  setPct('splash-pct', 4);
  await sleep(220);
  setText('splash-status', tr('splashReadingSettings'));
  setBar('splash-bar', 14);
  setPct('splash-pct', 14);

  try {
    state.boot = await invoke('launcher_boot');
    state.settings = await invoke('get_settings');
    state.session = state.boot?.session || null;
    applyTheme(state.settings?.theme || 'dark');
    applySeasonalDecorations();
    if (!state.settings?.language) {
      state.settings = { ...(state.settings || {}), language: navigator.language.startsWith('es') ? 'es-latam' : 'en-us' };
    }
    state.settings = {
      ...(state.settings || {}),
      language: normalizeLanguage(state.settings?.language),
      master_volume: normalizeMasterVolume(state.settings?.master_volume ?? localStorage.getItem(MASTER_VOLUME_KEY) ?? 100),
    };
    applyLanguage(state.settings.language);
    syncMasterVolumeFromSettings();
    lastPersistedMasterVolume = normalizeMasterVolume(state.settings.master_volume ?? 100);
    startBackgroundWatchers();
    launcherLog('info', `launcher_boot v${state.boot?.version || BUILD.launcherVersion}`, 'webview');
    window.CiszuTelemetry?.configure({
      app: 'muzicmania',
      source: 'launcher',
      version: state.boot?.version || BUILD.launcherVersion,
      channel: state.boot?.channel || BUILD.channel,
    });
    window.CiszuTelemetry?.start({
      activity: 'booting',
      enabled: () => state.settings?.telemetry_enabled !== false,
      userId: () => (state.session && !state.session.guest ? state.session.user_id : null),
    });
    setText('splash-version', `V${state.boot?.version || '2.1.1'}`);
    setText('hub-version', state.boot?.version || '2.1.1');
    renderInstallInfo();
    const offlineLaunch = new URLSearchParams(window.location.search).get('offline') === '1' || window.location.hash === '#offline';
    if (offlineLaunch) {
      state.online = false;
      state.forcedOffline = true;
      state.session = await invoke('launcher_session').catch(() => null);
      if (!state.session) {
        state.session = await invoke('launcher_guest').catch(() => null);
      }
      if (!state.session || state.session.guest) {
        showLogin();
      } else {
        await showHub();
      }
      return;
    }
  } catch (error) {
    setText('splash-status', tr('splashInitError'));
    setText('splash-note', tr('splashInitErrorNote'));
    setBar('splash-bar', 100);
    setPct('splash-pct', 100);
    toast(`Launcher: ${error}`, 'error');
    return;
  }

  // Los servidores de actualizaciones son independientes del servicio de
  // juego: comprobar actualizaciones ANTES de decidir si el hub va offline.
  setText('splash-status', tr('splashCheckingUpdates'));
  setBar('splash-bar', 28);
  setPct('splash-pct', 28);

  const shouldContinue = await runUpdateFlow(true);
  if (!shouldContinue) return;

  setText('splash-status', tr('splashPreparingHub'));
  setBar('splash-bar', 76);
  setPct('splash-pct', 76);
  await afterInitialization();
}

function resetUpdateUi() {
  state.updateFailed = false;
  setText('update-skip', tr('updateStay'));
  ['update-policy', 'update-version-list', 'update-block-reason', 'update-stay', 'update-switch-release',
    'update-nearest', 'update-latest', 'update-choose', 'update-install', 'update-retry', 'update-skip']
    .forEach((id) => $(id)?.classList.add('hidden'));
  setText('update-title', tr('updateSearching'));
  setText('update-desc', tr('updateDescChecking'));
  setText('update-note', '');
  setText('update-range', '');
  setText('update-policy-source', '');
  setText('update-channel-badge', 'BETA');
  setText('update-block-reason', '');
  setBar('update-bar', 6);
  setPct('update-pct', 6);
  $('update-notes')?.classList.add('hidden');
  $('update-spinner')?.classList.remove('hidden');
}

function policyReasonText(info) {
  if (!info?.mandatory) return '';
  const reason = String(info.reason || 'support');
  if (reason === 'security') return tr('updateBlockedSecurity');
  if (reason === 'integrity') return tr('updateBlockedIntegrity');
  return tr('updateBlockedSupport');
}

function renderPolicyPanel(info, options = []) {
  const panel = $('update-policy');
  if (!panel) return;
  panel.classList.remove('hidden');
  setText('update-channel-badge', String(info.channel || 'beta').toUpperCase());
  setText('update-policy-source', tr('updatePolicyMeta', {
    version: info.policyVersion || '?',
    source: info.policySource || 'local',
    cache: info.stale ? tr('updateCacheSuffix') : '',
  }));
  const range = options.length
    ? (options.length === 1
      ? tr('updateRangeOne', { first: options[0].version, last: options[options.length - 1].version, count: options.length })
      : tr('updateRangeMany', { first: options[0].version, last: options[options.length - 1].version, count: options.length }))
    : (info.releaseAvailable ? tr('updateReleaseAvailable', { version: info.releaseVersion }) : tr('updateNoCompatible'));
  setText('update-range', range);

  const reason = $('update-block-reason');
  if (reason) {
    const text = info.mandatory
      ? `${policyReasonText(info)} ${info.message || ''}`.trim()
      : (info.error ? tr('updatePolicyFailed', { error: info.error, source: info.policySource || tr('updateLocalCopy') }) : '');
    reason.textContent = text;
    reason.classList.toggle('hidden', !text);
  }

  const nearest = info.nearest;
  const latest = info.latestSafe;
  const stay = $('update-stay');
  const nearestButton = $('update-nearest');
  const latestButton = $('update-latest');
  const chooseButton = $('update-choose');
  const switchButton = $('update-switch-release');

  if (stay) {
    stay.classList.toggle('hidden', Boolean(info.mandatory));
    setElementLabel(stay, info.releaseAvailable ? tr('updateStayBeta') : tr('updateStay'));
  }
  if (switchButton) switchButton.classList.toggle('hidden', !(info.releaseAvailable && !info.autoSwitchRelease));
  const duplicateVersion = Boolean(nearest && latest && nearest.version === latest.version);
  if (nearestButton) {
    nearestButton.classList.toggle('hidden', !nearest || Boolean(info.releaseAvailable && !info.autoSwitchRelease));
    nearestButton.classList.toggle('primary', !latest || duplicateVersion);
    if (nearest) setElementLabel(nearestButton, tr('updateGoTo', { version: nearest.version }));
  }
  if (latestButton) {
    latestButton.classList.toggle('hidden', !latest || duplicateVersion || Boolean(info.releaseAvailable && !info.autoSwitchRelease));
    latestButton.classList.toggle('primary', Boolean(latest && !duplicateVersion));
    if (latest) setElementLabel(latestButton, tr('updateGoTo', { version: latest.version }));
  }
  if (chooseButton) chooseButton.classList.toggle('hidden', options.length < 2 || Boolean(info.releaseAvailable && !info.autoSwitchRelease));
  renderVersionList(options, info);
}

function renderVersionList(options, info) {
  const list = $('update-version-list');
  if (!list) return;
  list.innerHTML = '';
  options.forEach((option) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'update-version-item';
    button.addEventListener('click', () => startUpdateOption(option, info));
    const icon = svgIcon('download', 'icon update-version-icon');
    const label = document.createElement('span');
    label.className = 'update-version-label';
    label.textContent = `${option.version} · ${String(option.channel).toUpperCase()} · ${option.gameVersion || ''}`;
    const action = document.createElement('span');
    action.className = 'update-version-action';
    action.textContent = tr('updateChooseAction');
    button.append(icon, label, action);
    list.appendChild(button);
  });
}

function showUpdateError(info) {
  state.updateFailed = true;
  const blocked = Boolean(info?.mandatory);
  setText('update-title', blocked ? tr('updateMandatoryTitle') : tr('updateCheckErrorTitle'));
  setText('update-desc', blocked ? tr('updateMandatoryDesc') : tr('updateCheckErrorDesc'));
  setText('update-note', info?.message || info?.error || tr('updateNetworkError'));
  setBar('update-bar', 100);
  setPct('update-pct', 100);
  $('update-spinner')?.classList.add('hidden');
  $('update-retry')?.classList.remove('hidden');
  $('update-skip')?.classList.toggle('hidden', blocked);
  if (blocked) renderPolicyPanel(info, info?.options || []);
  else $('update-policy')?.classList.remove('hidden');
}

async function startUpdateOption(option, info) {
  if (!option?.url) {
    showUpdateError(info);
    return;
  }
  $('titlebar-update')?.classList.add('hidden');
  state.update = option;
  state.policy = info;
  state.updateFailed = false;
  state.forcedOffline = false;
  $('update-policy')?.classList.add('hidden');
  $('update-version-list')?.classList.add('hidden');
  $('update-install')?.classList.add('hidden');
  $('update-retry')?.classList.add('hidden');
  $('update-skip')?.classList.add('hidden');
  setText('update-title', tr('updateStartingTitle', { version: option.version }));
  setText('update-desc', tr('updatePreparingDesc', { size: bytes(option.size), current: info.current }));
  setText('update-note', info.mandatory ? tr('updateMandatoryRestartNote') : tr('updateResumeNote'));
  $('update-spinner')?.classList.remove('hidden');
  $('update-notes')?.classList.remove('hidden');
  setText('update-notes', option.changelogUrl || tr('updateNotesFallback'));
  setBar('update-bar', 16);
  setPct('update-pct', 16);
  try {
    await invoke('launcher_start_update', {
      url: option.url,
      size: option.size,
      version: option.version,
      mirrorUrl: option.mirrorUrl || null,
    });
    await waitForDownload();
  } catch (error) {
    state.updateFailed = true;
    setText('update-title', tr('updateDownloadErrorTitle'));
    setText('update-desc', tr('updateDownloadErrorDesc'));
    setText('update-note', String(error));
    $('update-retry')?.classList.remove('hidden');
    $('update-skip')?.classList.toggle('hidden', Boolean(info.mandatory));
    if (!info.mandatory) setUpdateSkipLabel(tr('updateContinueOffline'));
    $('update-spinner')?.classList.add('hidden');
  }
}

function forceOfflineAfterUpdateError() {
  state.forcedOffline = true;
  state.online = false;
  state.onlineResolved = true;
  state.updateFailed = true;
}

function setUpdateSkipLabel(label) {
  setElementLabel($('update-skip'), label);
}

async function continueAfterUpdateCheck() {
  if (state.updateFromBoot) {
    if (!state.onlineResolved) {
      setText('splash-status', tr('splashCheckingConnection'));
      setBar('splash-bar', 62);
      setPct('splash-pct', 62);
      state.online = await checkOnline();
      state.onlineResolved = true;
    }
    await afterInitialization();
  } else if (!state.session || state.session.guest) {
    showLogin();
  } else {
    await showHub();
  }
}

async function runUpdateFlow(fromBoot) {
  window.CiszuTelemetry?.setActivity('updating');
  window.CiszuTelemetry?.track('update_check', { from_boot: Boolean(fromBoot) });
  state.updateFromBoot = Boolean(fromBoot);
  await invoke('launcher_show_small');
  show('view-update');
  resetUpdateUi();

  let info = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      // La política de versiones se consulta siempre por red (con fallback a
      // caché/firmada incrustada dentro de Rust). No depende de state.online.
      info = await invoke('launcher_check_update', { online: true });
    } catch (error) {
      info = { error: String(error) };
    }
    if (!info?.error || info?.mandatory) break;
    setText('update-desc', tr('updateRetryDesc'));
    setText('update-note', tr('updateAttemptNote', { n: attempt + 1 }));
    setBar('update-bar', 12 + attempt * 12);
    setPct('update-pct', 12 + attempt * 12);
    await sleep(1100);
  }

  if (!info || typeof info !== 'object') {
    showUpdateError(null);
    return false;
  }
  state.policy = info;
  updateTitlebarState();

  if (info.platformError) {
    setText('update-title', tr('updateIncompatibleTitle'));
    setText('update-desc', info.platformError);
    setText('update-note', tr('updateIncompatibleNote'));
    setBar('update-bar', 100);
    setPct('update-pct', 100);
    $('update-spinner')?.classList.add('hidden');
    $('update-policy')?.classList.remove('hidden');
    $('update-retry')?.classList.remove('hidden');
    $('update-downloads')?.classList.remove('hidden');
    $('update-support')?.classList.remove('hidden');
    $('update-skip')?.classList.add('hidden');
    return false;
  }

  if (info.mandatory) {
    setText('update-title', tr('updateMandatoryTitle'));
    setText('update-desc', tr('updateMandatoryDescRun'));
    setText('update-note', info.message || policyReasonText(info));
    setBar('update-bar', 100);
    setPct('update-pct', 100);
    $('update-spinner')?.classList.add('hidden');
    renderPolicyPanel(info, info.options || []);
    if (!info.options?.length) {
      $('update-nearest')?.classList.add('hidden');
      $('update-latest')?.classList.add('hidden');
      $('update-choose')?.classList.add('hidden');
    }
    return false;
  }

  if (info.releaseAvailable && !info.autoSwitchRelease && state.boot?.release_prompted_version !== info.releaseVersion) {
    setText('update-title', tr('updateReleaseTitle'));
    setText('update-desc', tr('updateReleaseDesc', { current: info.current, release: info.releaseVersion }));
    setText('update-note', tr('updateReleaseNote'));
    setBar('update-bar', 100);
    setPct('update-pct', 100);
    $('update-spinner')?.classList.add('hidden');
    renderPolicyPanel(info, []);
    return false;
  }

  if (info.error && !info.available) {
    // Si la comprobación de actualización falla, nunca se entra en online:
    // se continúa en modo offline con la versión instalada.
    forceOfflineAfterUpdateError();
    setText('update-title', tr('updateNoCheckTitle'));
    setText('update-desc', tr('updateNoCheckDesc'));
    setText('update-note', info.error || tr('updateNetworkError'));
    setBar('update-bar', 100);
    setPct('update-pct', 100);
    $('update-spinner')?.classList.add('hidden');
    await sleep(700);
    await continueAfterUpdateCheck();
    return false;
  }

  if (!info.available || !info.options?.length) {
    state.availableUpdate = null;
    state.notifications = state.notifications.filter((item) => item.kind !== 'update');
    saveLocalNotifications();
    renderNotificationBadge();
    setText('update-title', info.error ? tr('updateUpToDateLocalTitle') : tr('updateUpToDateTitle'));
    setText('update-desc', tr('updateUpToDateDesc', { version: info.current }));
    setText('update-note', info.error || '');
    setBar('update-bar', 100);
    setPct('update-pct', 100);
    $('update-spinner')?.classList.add('hidden');
    await sleep(700);
    await continueAfterUpdateCheck();
    return false;
  }

  setText('update-title', tr('updateAvailableTitle'));
  setText('update-desc', [
    tr('updateAvailableDesc', { current: info.current }),
    tr(info.rangeTotal === 1 ? 'updateAvailableOne' : 'updateAvailableMany', { count: info.rangeTotal }),
  ].join(' '));
  setText('update-note', tr('updateAvailableNote'));
  setBar('update-bar', 100);
  setPct('update-pct', 100);
  $('update-spinner')?.classList.add('hidden');
  renderPolicyPanel(info, info.options || []);
  return false;
}
async function waitForDownload() {
  while (true) {
    const status = await invoke('launcher_update_progress');
    const total = Number(status.total) || 0;
    const downloaded = Number(status.downloaded) || 0;
    const percent = total > 0 ? (downloaded / total) * 100 : 20;
    setBar('update-bar', Math.max(16, Math.min(96, percent)));
    setPct('update-pct', Math.max(16, Math.min(99, percent)));
    setText('update-desc', tr('updateDownloadingDesc', {
      downloaded: bytes(downloaded),
      total: total ? ` / ${bytes(total)}` : '',
    }));
    if (status.state === 'ready') {
      setBar('update-bar', 100);
      setPct('update-pct', 100);
      setText('update-title', tr('updateReadyTitle'));
      setText('update-desc', tr('updateReadyDesc'));
      setText(
        'update-note',
        status.cached ? tr('updateReadyCachedNote') : tr('updateReadyDownloadedNote'),
      );
      $('update-spinner')?.classList.add('hidden');
      $('update-install')?.classList.remove('hidden');
      $('update-retry')?.classList.add('hidden');
      $('update-skip')?.classList.add('hidden');
      // Actualización obligatoria: aplicar directamente, sin un segundo clic.
      if (state.policy?.mandatory && !state.autoApplying) {
        state.autoApplying = true;
        await sleep(600);
        invoke('launcher_apply_update').catch((error) => {
          state.autoApplying = false;
          setText('update-title', tr('updateInstallErrorTitle'));
          setText('update-desc', tr('updateInstallErrorDesc'));
          setText('update-note', String(error));
          $('update-retry')?.classList.remove('hidden');
        });
      }
      return;
    }
    if (status.state === 'error') {
      state.updateFailed = true;
      const rawError = String(status.error || '');
      const friendlyError = rawError.startsWith('update_size_mismatch:')
        ? tr('updateSizeMismatch')
        : (rawError || tr('updateNetworkError'));
      setText('update-title', tr('updateDownloadErrorTitle'));
      setText('update-desc', tr('updateDownloadInterruptedDesc'));
      setText('update-note', friendlyError);
      setBar('update-bar', 100);
      setPct('update-pct', 100);
      $('update-spinner')?.classList.add('hidden');
      $('update-skip')?.classList.remove('hidden');
      setUpdateSkipLabel(tr('updateContinueOffline'));
      $('update-retry')?.classList.remove('hidden');
      return;
    }
    await sleep(350);
  }
}

async function skipUpdate() {
  if (state.policy?.mandatory) return;
  if (state.updateFailed) {
    state.forcedOffline = true;
    state.online = false;
    state.onlineResolved = true;
  }
  if (state.policy?.releaseAvailable) {
    await persistSettings({ release_prompted_version: state.policy.releaseVersion || '' });
  }
  await continueAfterUpdateCheck();
}

async function afterInitialization() {
  setBar('splash-bar', 90);
  setPct('splash-pct', 90);
  if (state.boot?.first_run && !state.boot?.tutorial_done) {
    showWelcome();
    return;
  }
  await afterTutorial();
}

async function afterTutorial() {
  state.session = await invoke('launcher_session').catch(() => state.session);
  if (!state.session || state.session.guest) {
    showLogin();
    return;
  }
  showHub();
}

function showWelcome() {
  invoke('launcher_show_small').catch(() => {});
  show('view-welcome');
}

async function finishWelcome(skipTutorial = false) {
  if (skipTutorial) {
    await invoke('launcher_mark_tutorial_done').catch(() => {});
    if (state.boot) state.boot.tutorial_done = true;
    await afterTutorial();
    return;
  }
  showTutorial();
}

function showTutorial() {
  invoke('launcher_show_small').catch(() => {});
  state.tutorialIndex = 0;
  renderTutorial();
  show('view-tutorial');
}

function renderTutorial() {
  const step = TUTORIAL[state.tutorialIndex];
  if (!step) return;
  setText('tutorial-icon', step.icon);
  setText('tutorial-kicker', tr(step.kickerKey));
  setText('tutorial-title', tr(step.titleKey));
  setText('tutorial-text', tr(step.textKey));
  const dots = $('tutorial-dots');
  if (dots) {
    dots.innerHTML = '';
    TUTORIAL.forEach((_, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = index === state.tutorialIndex ? 'active' : '';
      dot.setAttribute('aria-label', tr('tutorialStepLabel', { n: index + 1 }));
      dot.addEventListener('click', () => {
        state.tutorialIndex = index;
        renderTutorial();
      });
      dots.appendChild(dot);
    });
  }
  $('tutorial-back')?.classList.toggle('hidden', state.tutorialIndex === 0);
  setElementLabel($('tutorial-next'), state.tutorialIndex === TUTORIAL.length - 1 ? tr('tutorialEnterHub') : tr('continue'));
}

async function finishTutorial() {
  await invoke('launcher_mark_tutorial_done').catch(() => {});
  if (state.boot) state.boot.tutorial_done = true;
  await afterTutorial();
}

function refreshLoginTexts() {
  const chip = $('login-online-chip');
  if (chip) {
    chip.textContent = state.online ? tr('loginServiceAvailable') : tr('loginNoConnection');
    chip.className = `login-chip ${state.online ? 'online' : 'offline'}`;
  }
  setText('login-status', state.online ? tr('loginStatusHintOnline') : tr('loginStatusOffline'));
  $('login-open')?.toggleAttribute('disabled', !state.online);
}

function showLogin() {
  invoke('launcher_show_small').catch(() => {});
  stopLoginPoll();
  show('view-login');
  refreshLoginTexts();
}

function startLoginPoll() {
  stopLoginPoll();
  const startedAt = Date.now();
  state.loginPoll = setInterval(async () => {
    try {
      const session = await invoke('launcher_session');
      if (session && !session.guest) {
        state.session = session;
        stopLoginPoll();
        showHub();
        return;
      }
    } catch {}
    if (Date.now() - startedAt > 20000) {
      stopLoginPoll();
      setText('login-status', tr('loginPollTimeout'));
      $('login-open')?.removeAttribute('disabled');
    }
  }, 1000);
}

function stopLoginPoll() {
  if (state.loginPoll) {
    clearInterval(state.loginPoll);
    state.loginPoll = null;
  }
}

function renderHub() {
  const online = state.online && !state.forcedOffline;
  const session = state.session;
  const status = $('hub-status');
  if (status) {
    status.textContent = online ? tr('online') : tr('offline');
    status.className = `status-pill ${online ? 'online' : 'offline'}`;
  }
  const firstTime = Boolean(state.boot?.first_run);
  setText('hub-kicker', firstTime ? tr('welcomeFirst') : tr('welcomeBack'));
  $('hub-kicker')?.classList.toggle('first-time', firstTime);
  document.querySelector('.hero')?.classList.toggle('first-time', firstTime);
  const isGuest = !session || session.guest;
  const guestName = session?.display_name && /^Guest\d{6}$/.test(session.display_name)
    ? session.display_name
    : tr('guest');
  const name = isGuest ? guestName : (session?.display_name || session?.username || tr('guest'));
  setText('hub-welcome', state.boot?.first_run
    ? tr('welcomeFirstText')
    : tr('welcomeBackText').replace('{name}', name));
  setText('hub-account-name', name);
  applyLabelSkin('hub-account-name', session);
  setText('account-who', name);
  window.renderAccountMenu?.();
  setText('account-sub', isGuest
    ? (online ? tr('sessionLocalOnline') : tr('sessionLocalOffline'))
    : tr('sessionCiszu').replace('{username}', session?.username || tr('userFallback')));
  setAvatar(session);

  $('account-login')?.classList.toggle('hidden', !isGuest);
  $('account-profile')?.classList.toggle('hidden', isGuest);
  $('account-logout')?.classList.toggle('hidden', isGuest);

  const playOnline = $('hub-play-online');
  if (playOnline) {
    // Nunca bloquear el boton por el ping: si hay sesion, el navegador del
    // sistema es quien abre la web y decide si la conexion es real.
    playOnline.disabled = false;
    setText('hub-play-online-label', tr('playOnline'));
  }
  $('hub-restart-online')?.classList.toggle('hidden', online);
  $('hub-refresh')?.classList.toggle('hidden', online);
  setText('hub-disclaimer', online ? tr('disclaimerOnline') : tr('disclaimerOffline'));
  setText('hub-session-note', isGuest
    ? tr('sessionNoteGuest')
    : tr('sessionNote').replace('{username}', session?.username || name));
  const vipRow = $('hub-vip-row');
  if (vipRow) {
    const showVip = Boolean(session && !session.guest && session.vip);
    vipRow.classList.toggle('hidden', !showVip);
    vipRow.title = tr('vipHint');
    const toggle = $('vip-toggle');
    if (toggle) toggle.checked = vipEnabledPref();
  }
  setText('hub-version', state.boot?.version || BUILD.launcherVersion);
  setText('hub-game-version', state.boot?.game_version || BUILD.gameVersion);
  setText('hub-channel', String(state.boot?.channel || BUILD.channel || 'beta').toUpperCase());

  syncSettingsForm();
  renderHubChangelog();
}

const LOCAL_STORE_KEY = 'muzicmania.local.v1';
const LOCAL_KEY_MAP = { '←': 'arrowleft', '↓': 'arrowdown', '↑': 'arrowup', '→': 'arrowright' };

function readLocalStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCAL_STORE_KEY) || 'null');
    return parsed && typeof parsed === 'object'
      ? { levels: Array.isArray(parsed.levels) ? parsed.levels : [], settings: parsed.settings || {}, createdAt: parsed.createdAt || Date.now() }
      : { levels: [], settings: {}, createdAt: Date.now() };
  } catch {
    return { levels: [], settings: {}, createdAt: Date.now() };
  }
}

function writeLocalSettings(patch) {
  const store = readLocalStore();
  store.settings = { ...store.settings, ...patch };
  try { localStorage.setItem(LOCAL_STORE_KEY, JSON.stringify(store)); } catch {}
}

function decodeLocalKey(value) {
  const raw = String(value || '').trim().toLowerCase();
  return LOCAL_KEY_MAP[raw] || raw;
}

function encodeLocalKey(value) {
  const key = String(value || '').toLowerCase();
  return { arrowleft: '←', arrowdown: '↓', arrowup: '↑', arrowright: '→' }[key] || key.toUpperCase();
}

function renderLocalPlayerSettings() {
  const settings = readLocalStore().settings;
  const set = (id, value) => { const el = $(id); if (el) el.value = value || ''; };
  set('modal-player1', settings.player1 || '');
  set('modal-player2', settings.player2 || '');
  const j1 = Array.isArray(settings.j1Keys) && settings.j1Keys.length === 4 ? settings.j1Keys : ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'];
  const j2 = Array.isArray(settings.j2Keys) && settings.j2Keys.length === 4 ? settings.j2Keys : ['d', 'f', 'j', 'k'];
  for (let i = 0; i < 4; i += 1) {
    set(`modal-j1-key-${i}`, encodeLocalKey(j1[i]));
    set(`modal-j2-key-${i}`, encodeLocalKey(j2[i]));
  }
}

function saveLocalPlayerSettings() {
  const j1 = [];
  const j2 = [];
  for (let i = 0; i < 4; i += 1) {
    j1.push(decodeLocalKey($(`modal-j1-key-${i}`)?.value) || ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'][i]);
    j2.push(decodeLocalKey($(`modal-j2-key-${i}`)?.value) || ['d', 'f', 'j', 'k'][i]);
  }
  writeLocalSettings({
    player1: String($('modal-player1')?.value || '').trim().slice(0, 24),
    player2: String($('modal-player2')?.value || '').trim().slice(0, 24),
    j1Keys: j1,
    j2Keys: j2,
  });
}

function syncSettingsForm() {
  if (!state.settings) return;
  renderLocalPlayerSettings();
  const auto = $('modal-auto-update');
  if (auto) auto.checked = state.settings.auto_update !== false;
  const link = $('modal-link-confirm');
  if (link) link.checked = state.settings.link_confirm !== false;
  const telemetry = $('modal-telemetry');
  if (telemetry) telemetry.checked = state.settings.telemetry_enabled !== false;
  const startup = $('modal-startup');
  if (startup) startup.checked = typeof state.boot?.platform?.startup_enabled === 'boolean'
    ? state.boot.platform.startup_enabled
    : Boolean(state.settings.launch_on_startup);
  const theme = $('modal-theme');
  if (theme) theme.value = state.settings.theme === 'dark' ? 'dark' : 'light';
  const seasonalToggle = $('modal-seasonal-decorations');
  if (seasonalToggle) seasonalToggle.checked = state.settings.seasonal_decorations !== false;
  const masterVolume = normalizeMasterVolume(state.settings.master_volume ?? 100);
  const masterRange = $('modal-master-volume');
  if (masterRange) masterRange.value = String(masterVolume);
  const masterOutput = $('modal-master-volume-value');
  if (masterOutput) masterOutput.textContent = `${masterVolume}%`;
  if (masterVolume > 0) lastNonZeroMasterVolume = masterVolume;
  updateMasterVolumeMuteButton(masterVolume);
  applySeasonalDecorations();
  const prefs = state.notificationPrefs || loadNotificationPrefs();
  const setToggle = (id, value) => { const el = $(id); if (el) el.checked = value !== false; };
  setToggle('modal-notif-dnd', prefs.dnd);
  setToggle('modal-notif-sound', prefs.sound);
  setToggle('modal-notif-email', prefs.email);
  const autoRemove = $('modal-notif-auto-remove');
  if (autoRemove) autoRemove.value = String(prefs.autoRemove || 0);
  const capture = prefs.capture || DEFAULT_NOTIF_PREFS.capture;
  ['update', 'account', 'error', 'log', 'social'].forEach((key) => {
    const el = $(`modal-notif-capture-${key}`);
    if (el) el.checked = capture[key] !== false;
  });
  const updateChannel = $('modal-update-channel');
  if (updateChannel) updateChannel.value = state.settings.update_channel || state.boot?.update_channel || BUILD.channel || 'beta';
  const autoRelease = $('modal-auto-release');
  if (autoRelease) autoRelease.checked = Boolean(state.settings.auto_switch_release);
  const action = $('modal-close-action');
  if (action) action.value = state.settings.close_action || 'ask';
  updateLanguagePicker(state.settings.language);
}

async function openSettings() {
  hideGameForOverlay();
  syncSettingsForm();
  renderInstallInfo();
  $('settings-modal')?.classList.remove('hidden');
}

function commitMasterVolumeFromForm() {
  const range = $('modal-master-volume');
  if (!range || !state.settings) return;
  const volume = applyMasterVolume(range.value, { notify: false });
  const previous = lastPersistedMasterVolume == null
    ? normalizeMasterVolume(state.settings.master_volume ?? 100)
    : normalizeMasterVolume(lastPersistedMasterVolume);
  if (volume !== previous) {
    void persistSettings({ master_volume: volume });
  }
}

function closeSettings() {
  if ($('settings-modal') && !$('settings-modal').classList.contains('hidden')) {
    commitMasterVolumeFromForm();
  }
  $('settings-modal')?.classList.add('hidden');
  restoreGameAfterOverlay();
}

function scrollToInstallInfo() {
  renderInstallInfo();
  $('settings-info-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}


async function persistSettings(patch = {}) {
  state.settings = { ...(state.settings || {}), ...patch };
  if (Object.prototype.hasOwnProperty.call(patch, 'seasonal_decorations')) applySeasonalDecorations();
  if (Object.prototype.hasOwnProperty.call(patch, 'master_volume')) {
    state.settings.master_volume = normalizeMasterVolume(patch.master_volume);
    lastPersistedMasterVolume = state.settings.master_volume;
  }
  try {
    await invoke('update_settings', { settings: state.settings });
  } catch (error) {
    toast(tr('settingsSaveError', { error }), 'error');
  }
}

async function logout() {
  await invoke('launcher_logout').catch(() => {});
  state.session = null;
  showLogin();
}

function openExternal(url) {
  url = resolveSiteUrl(url);
  if (state.settings?.link_confirm === false) {
    invoke('open_url', { url }).catch(() => {});
    return;
  }
  hideGameForOverlay();
  state.pendingLink = url;
  setText('link-dialog-url', url);
  $('link-dialog')?.classList.remove('hidden');
}

async function restartLauncher() {
  await invoke('launcher_restart').catch(() => {});
}

window.showCloseDialog = function (forceAsk = false) {
  if (forceAsk) {
    // Alt+F4 / cierre del sistema: ocultar el juego para que el diálogo de la
    // webview primaria no quede tapado y mostrar SIEMPRE la advertencia.
    hideGameForOverlay();
    const remember = $('close-remember');
    if (remember) remember.checked = false;
    $('close-dialog')?.classList.remove('hidden');
    return;
  }
  const action = state.settings?.close_action || 'ask';
  if (action === 'background') {
    invoke('launcher_hide').catch(() => {});
    return;
  }
  if (action === 'exit') {
    invoke('launcher_close').catch(() => {});
    return;
  }
  const remember = $('close-remember');
  if (remember) remember.checked = false;
  hideGameForOverlay();
  $('close-dialog')?.classList.remove('hidden');
};

let launcherMode = 'game';

window.setLauncherMode = function (mode) {
  launcherMode = mode === 'web' ? 'web' : 'game';
  document.documentElement.dataset.launcherMode = launcherMode;
  document.documentElement.dataset.launcherView = onlineGameActive || launcherMode === 'web' ? 'game' : 'hub';
  $('titlebar-browser')?.classList.toggle('hidden', launcherMode !== 'web');
  const modeButton = $('titlebar-mode');
  if (modeButton) {
    modeButton.classList.toggle('hidden', !onlineGameActive);
    setText('titlebar-mode-label', launcherMode === 'web' ? tr('modeGame') : tr('modeWeb'));
  }
};

window.setLauncherUrl = function (url) {
  const clean = String(url || '').replace(/#.*$/, '');
  const fallback = apiHostLabel();
  setText('titlebar-url', clean || fallback);
  const element = $('titlebar-url');
  if (element) element.title = clean || fallback;
};

window.launcherToast = toast;

window.showLauncherMenu = function () {
  if ($('launcher-menu')?.classList.contains('hidden') === false) return;
  hideGameForOverlay();
  $('launcher-menu')?.classList.remove('hidden');
};

window.hideLauncherMenu = function () {
  $('launcher-menu')?.classList.add('hidden');
  restoreGameAfterOverlay();
};

window.launcherShortcut = function (action) {
  switch (action) {
    case 'hub':
      void showHub();
      break;
    case 'web':
      invoke('launcher_set_presentation', { mode: 'web' }).catch(() => {});
      window.setLauncherMode('web');
      break;
    case 'game':
      invoke('launcher_set_presentation', { mode: 'game' }).catch(() => {});
      window.setLauncherMode('game');
      break;
    case 'menu':
      window.showLauncherMenu();
      break;
    case 'close':
      window.showCloseDialog(true);
      break;
    case 'minimize':
      invoke('launcher_minimize').catch(() => {});
      break;
    case 'maximize':
      invoke('launcher_maximize').catch(() => {});
      break;
    case 'refresh':
      $('hub-refresh')?.click();
      break;
    case 'profile':
      openExternal(`${API_BASE}/profile`);
      break;
    case 'downloads':
      openExternal(`${API_BASE}/download`);
      break;
    case 'theme':
      applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
      break;
    default:
      break;
  }
};

const NOTIF_PREFS_KEY = 'muzic_launcher_notif_prefs_v1';
const DEFAULT_NOTIF_PREFS = {
  dnd: false,
  sound: true,
  email: false,
  autoRemove: 0,
  capture: { update: true, account: true, error: true, log: true, social: true },
};

const LAUNCHER_CHANGELOG = [
  { version: '2.6.44', date: '27 dic 2026', title: 'Modal de perfil y páginas embebidas', titleEn: 'Profile modal and embedded pages', description: 'El modal de perfil y las páginas embebidas se abren dentro del hub sin salir del juego, con cabecera, botón de cierre, fondo atenuado y tecla Escape.', descriptionEn: 'The profile modal and embedded pages open inside the hub without leaving the game, with a header, close button, dimmed background and Escape key.', types: ['ui', 'fix'] },
  { version: '2.6.43', date: '27 dic 2026', title: 'Logo de temporada, login y juego online en Linux', titleEn: 'Seasonal logo, sign in and online game on Linux', description: 'El logotipo cambia color y degradado según la temporada, la página de retorno muestra el isotipo real y se corrige la doble ventana del juego online en Linux.', descriptionEn: 'The logotype changes color and gradient with the season, the return page shows the real isotipo and the double window of the online game on Linux is fixed.', types: ['fix', 'ui'] },
  { version: '2.6.42', date: '27 dic 2026', title: 'Isotipos de temporada y paquetes Linux', titleEn: 'Seasonal isotipos and Linux packages', description: 'Isotipos de temporada en el launcher, changelog 2.6.42 y paquetes nativos RPM/DEB para Linux.', descriptionEn: 'Seasonal isotipos in the launcher, changelog 2.6.42 and native RPM/DEB packages for Linux.', types: ['add', 'ui', 'build'] },
  { version: '2.6.14', date: '11 dic 2026', title: 'Acceso externo y botones de marca', titleEn: 'External sign in and brand buttons', description: 'Google y GitHub separados, OAuth en el navegador del sistema con vuelta automática, ojo de contraseña y botones visibles.', descriptionEn: 'Google and GitHub separated, OAuth in the system browser with automatic return, password eye toggle and visible buttons.', types: ['fix', 'ui', 'sec'] },
  { version: '2.6.13', date: '11 dic 2026', title: 'Instalador estable y reintento del updater', titleEn: 'Stable installer and updater retry', description: 'El hub del instalador ya no se cierra solo y el reintento del updater funciona sin errores.', descriptionEn: 'The installer hub no longer closes by itself and updater retry works without errors.', types: ['fix'] },
  { version: '2.6.12', date: '11 dic 2026', title: 'Updater más claro y acceso staff', titleEn: 'Clearer updater and staff access', description: 'Botón principal en la versión más nueva, opciones como botones, cierre en rojo y diagnóstico staff sin repetir el step-up.', descriptionEn: 'Primary button on the latest version, options as buttons, red close button and staff diagnostics without repeating the step-up.', types: ['fix', 'ux'] },
  { version: '2.6.11', date: '9 dic 2026', title: 'Acceso con Google y GitHub', titleEn: 'Google and GitHub sign in', description: 'Login OAuth desde el launcher con vuelta automática de la sesión al hub.', descriptionEn: 'OAuth login from the launcher with automatic session return to the hub.', types: ['add', 'sec'] },
  { version: '2.6.10', date: '9 dic 2026', title: 'VIP automático y sesión real en el juego', titleEn: 'Automatic VIP and real session in the game', description: 'VIP de staff/VIP al iniciar sesión online, identidad real en el juego y desactivación desde el hub.', descriptionEn: 'Staff/VIP VIP on online sign in, real identity in the game and toggling from the hub.', types: ['add', 'fix', 'sec'] },
  { version: '2.6.3', date: '7 dic 2026', title: 'Login directo y actualizador con reapertura', titleEn: 'Direct sign in and updater with reopen', description: 'CISZU ID sin webview, instalador con progreso y reapertura, logs copiables.', descriptionEn: 'CISZU ID without webview, installer with progress and reopen, copyable logs.', types: ['fix', 'sec'] },
  { version: '2.6.2', date: '7 dic 2026', title: 'Instalador oscuro y login corregido', titleEn: 'Dark installer and fixed sign in', description: 'Tema oscuro por defecto con botón, modo claro legible y login sin zoom heredado.', descriptionEn: 'Dark theme by default with toggle, readable light mode and sign in without inherited zoom.', types: ['fix', 'ui'] },
  { version: '2.6.1', date: '7 dic 2026', title: 'Actualizador y acceso online', titleEn: 'Updater and online access', description: 'Un solo botón de update, instalación silenciosa con recuperación y login obligatorio para online.', descriptionEn: 'Single update button, silent installation with recovery and mandatory sign in for online.', types: ['fix', 'ux'] },
  { version: '2.6.0', date: '6 dic 2026', title: 'Mantenimiento, seguridad y paridad total', titleEn: 'Maintenance, security and full parity', description: 'Dependencias auditadas, Windows y Linux en 2.6.0, manifiesto firmado y changelog al día.', descriptionEn: 'Audited dependencies, Windows and Linux on 2.6.0, signed manifest and up-to-date changelog.', types: ['sec', 'fix', 'build'] },
  { version: '2.5.2', date: '28 nov 2026', title: 'Changelog real, configuración y editor', titleEn: 'Real changelog, settings and editor', description: 'Changelog conectado a la web, configuración por pestañas, nombres locales y editor con flechas.', descriptionEn: 'Changelog connected to the website, tabbed settings, local names and arrow editor.', types: ['add', 'ui', 'fix'] },
  { version: '2.5.1', date: '27 nov 2026', title: 'Splash animado, hub centrado y paridad offline', titleEn: 'Animated splash, centered hub and offline parity', description: 'Isotipo y logotipo animados, hub centrado, changelog real y motor local alineado con /play.', descriptionEn: 'Animated isotipo and logotype, centered hub, real changelog and local engine aligned with /play.', types: ['ui', 'add', 'fix'] },
  { version: '2.5.0', date: '27 nov 2026', title: 'Cuenta, tema claro y notificaciones', titleEn: 'Account, light theme and notifications', description: 'Invitados persistentes, menú de cuenta, tema claro y bandeja de notificaciones con logs.', descriptionEn: 'Persistent guests, account menu, light theme and notification tray with logs.', types: ['add', 'ui', 'sec'] },
  { version: '2.4.2', date: '26 nov 2026', title: 'Modo offline, editor y 1v1 local', titleEn: 'Offline mode, editor and local 1v1', description: 'Shell offline con niveles locales, editor y duelo 1 vs 1 en el mismo equipo.', descriptionEn: 'Offline shell with local levels, editor and local 1v1 duel.', types: ['add', 'ui'] },
];

function loadNotificationPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(NOTIF_PREFS_KEY) || '{}');
    return {
      ...DEFAULT_NOTIF_PREFS,
      ...saved,
      capture: { ...DEFAULT_NOTIF_PREFS.capture, ...(saved.capture || {}) },
    };
  } catch {
    return { ...DEFAULT_NOTIF_PREFS, capture: { ...DEFAULT_NOTIF_PREFS.capture } };
  }
}

function saveNotificationPrefs() {
  try {
    localStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(state.notificationPrefs));
  } catch {}
}

function notifKindEnabled(kind) {
  const capture = state.notificationPrefs?.capture || DEFAULT_NOTIF_PREFS.capture;
  if (kind === 'update') return capture.update !== false;
  if (kind === 'error') return capture.error !== false;
  if (kind === 'log') return capture.log !== false;
  if (kind === 'account') return capture.account !== false;
  return capture.social !== false;
}

function playNotificationSound() {
  if (!state.notificationPrefs?.sound || state.notificationPrefs?.dnd) return;
  const factor = masterVolumeFactor();
  if (factor <= 0) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, ctx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.08 * factor), ctx.currentTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.22);
    oscillator.connect(gain).connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.24);
    oscillator.onended = () => ctx.close().catch(() => {});
  } catch {}
}

function pruneReadNotifications() {
  const minutes = Number(state.notificationPrefs?.autoRemove) || 0;
  if (minutes <= 0) return;
  const cutoff = Date.now() - minutes * 60 * 1000;
  const before = state.notifications.length;
  state.notifications = state.notifications.filter((item) => !item.read || item.time > cutoff);
  if (state.notifications.length !== before) {
    saveLocalNotifications();
    renderNotificationBadge();
    if (state.notifOpen) renderNotifications();
  }
}

function changelogIcon(type) {
  if (['sec', 'security'].includes(type)) return 'i-shield';
  if (['bugfix', 'fix', 'hotfix'].includes(type)) return 'i-info';
  if (['perf', 'build', 'ci'].includes(type)) return 'i-refresh';
  if (['ui', 'style', 'ux'].includes(type)) return 'i-monitor';
  if (['docs', 'test'].includes(type)) return 'i-file';
  if (['delete', 'revert'].includes(type)) return 'i-power';
  return 'i-download';
}

async function fetchLauncherChangelog(limit = 3) {
  const data = await invoke('launcher_changelog', { limit });
  return Array.isArray(data?.items) ? data.items : [];
}
window.loadLauncherChangelog = fetchLauncherChangelog;

function localizeChangelogDate(value) {
  if (isSpanishLanguage()) return value || '';
  const months = {
    ene: 'Jan', feb: 'Feb', mar: 'Mar', abr: 'Apr', may: 'May', jun: 'Jun',
    jul: 'Jul', ago: 'Aug', sept: 'Sep', sep: 'Sep', oct: 'Oct', nov: 'Nov', dic: 'Dec',
  };
  return String(value || '').replace(/\b(ene|feb|mar|abr|may|jun|jul|ago|sept|sep|oct|nov|dic)\b/gi, (match) => months[match.toLowerCase()] || match);
}

function renderChangelogItems(host, items, limit) {
  host.innerHTML = '';
  const spanish = isSpanishLanguage();
  items.slice(0, limit).forEach((entry) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'changelog-item';
    const icon = document.createElement('span');
    icon.className = 'changelog-icon';
    const type = Array.isArray(entry.types) && entry.types.length ? entry.types[0] : 'add';
    icon.innerHTML = `<svg class="icon"><use href="#${changelogIcon(type)}"></use></svg>`;
    const body = document.createElement('span');
    body.className = 'changelog-body';
    const top = document.createElement('span');
    top.className = 'changelog-top';
    const title = document.createElement('strong');
    title.textContent = (!spanish && entry.titleEn ? entry.titleEn : entry.title) || tr('changelogUpdateFallback');
    const version = document.createElement('small');
    version.textContent = `${entry.version || ''} · ${localizeChangelogDate(entry.date)}`.trim();
    top.append(title, version);
    const description = document.createElement('span');
    description.className = 'changelog-desc';
    description.textContent = (!spanish && entry.descriptionEn ? entry.descriptionEn : entry.description) || '';
    const tags = document.createElement('span');
    tags.className = 'changelog-tags';
    (entry.types || []).slice(0, 4).forEach((tag) => {
      const chip = document.createElement('em');
      chip.textContent = String(tag).toUpperCase();
      tags.appendChild(chip);
    });
    body.append(top, description, tags);
    button.append(icon, body);
    button.addEventListener('click', () => {
      if (entry.href) openExternal(entry.href.startsWith('http') ? entry.href : `${API_BASE}${entry.href}`);
    });
    host.appendChild(button);
  });
}

function renderHubChangelog() {
  const host = $('hub-changelog-list');
  if (!host) return;
  if (state.changelogItems.length) {
    renderChangelogItems(host, state.changelogItems, 3);
    return;
  }
  renderChangelogItems(host, LAUNCHER_CHANGELOG, 3);
  if (state.changelogLoading) return;
  state.changelogLoading = true;
  fetchLauncherChangelog(3)
    .then((items) => {
      if (!items.length) return;
      state.changelogItems = items;
      state.changelogFetchedAt = Date.now();
      renderChangelogItems(host, items, 3);
    })
    .catch(() => {})
    .finally(() => { state.changelogLoading = false; });
}

const NOTIF_KEY = 'muzic_launcher_notifications_v1';
const NOTIF_SERVER_READ_KEY = 'muzic_launcher_notif_read_v1';

function loadLocalNotifications() {
  try {
    const parsed = JSON.parse(localStorage.getItem(NOTIF_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((entry) => entry && entry.id) : [];
  } catch {
    return [];
  }
}

function saveLocalNotifications() {
  try {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(state.notifications.slice(0, 120)));
  } catch {}
}

function saveServerReadIds() {
  try {
    localStorage.setItem(NOTIF_SERVER_READ_KEY, JSON.stringify(Array.from(state.readServerIds).slice(-300)));
  } catch {}
}

function pushNotification(entry) {
  const item = {
    id: entry.id || `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: entry.kind || 'info',
    title: entry.title || tr('notifications'),
    message: entry.message || '',
    time: Number(entry.time) || Date.now(),
    read: Boolean(entry.read),
    href: entry.href || '',
    action: entry.action || '',
    source: entry.source || 'launcher',
    fromLog: Boolean(entry.fromLog),
  };
  if (!notifKindEnabled(item.kind)) return null;
  if (state.notifications.some((existing) => existing.id === item.id)) return null;
  const duplicate = state.notifications.find((existing) => existing.kind === item.kind
    && existing.message === item.message
    && Math.abs(existing.time - item.time) < 15000);
  if (duplicate) return null;
  state.notifications.unshift(item);
  state.notifications = state.notifications.slice(0, 120);
  saveLocalNotifications();
  playNotificationSound();
  pruneReadNotifications();
  renderNotificationBadge();
  if (state.notifOpen) renderNotifications();
  return item;
}

function launcherLog(level, message, source = 'webview') {
  const text = String(message || '').replace(/\s+/g, ' ').slice(0, 900);
  if (!text) return;
  invoke('launcher_log', { level, message: text, source })
    .then(() => syncLogs())
    .catch(() => {});
}

let syncingLogs = false;
async function syncLogs(importErrors = true) {
  if (syncingLogs) return;
  syncingLogs = true;
  try {
    const entries = await invoke('launcher_logs_read', { limit: 250 });
    state.logs = (entries || []).map((entry, index) => ({
      id: `raw-${entry.time}-${index}`,
      time: Number(entry.time) || 0,
      level: entry.level || 'info',
      message: String(entry.message || ''),
      source: entry.source || 'rust',
    })).filter((entry) => entry.time > 0);
    if (importErrors) {
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      for (const entry of state.logs) {
        if (entry.time < cutoff) continue;
        const importantWarn = entry.level === 'warn'
          && /^(previous_session_unclean|hang_detected)/.test(entry.message);
        if (entry.level !== 'error' && !importantWarn) continue;
        pushNotification({
          id: `log-${entry.time}-${entry.level}`,
          kind: entry.level === 'error' ? 'error' : 'log',
          title: entry.level === 'error' ? tr('notifErrorTitle') : tr('notifWarnTitle'),
          message: entry.message,
          time: entry.time,
          read: false,
          source: entry.source,
          fromLog: true,
        });
      }
    }
    if (state.notifOpen) renderNotifications();
  } catch {}
  syncingLogs = false;
}

let syncingServer = false;
async function syncOnlineNotifications() {
  if (syncingServer) return;
  const session = state.session;
  if (!state.online || state.forcedOffline || !session || session.guest || !session.launcher_token) {
    state.serverNotifications = [];
    state.serverUnread = 0;
    renderNotificationBadge();
    return;
  }
  syncingServer = true;
  try {
    const data = await invoke('launcher_notifications');
    if (!data || data.unauthorized) {
      if (session) session.launcher_token = '';
      state.serverNotifications = [];
      return;
    }
    state.notifSyncWarned = false;
    state.serverUnread = Number(data.unread) || 0;
    state.serverNotifications = (data.notifications || []).map((row) => {
      const parsed = Date.parse(row.created_at);
      return {
        id: `server-${row.id}`,
        serverId: row.id,
        kind: row.kind || 'system',
        title: row.title || tr('notifications'),
        message: row.body || '',
        time: Number.isFinite(parsed) ? parsed : Date.now(),
        read: Boolean(row.read_at),
        href: row.href || '',
        source: 'online',
      };
    }).filter((item) => !state.removedServerIds.has(item.serverId) && !state.removedServerIds.has(item.id));
    for (const request of data.friendRequests || []) {
      if (state.removedServerIds.has(`friend-${request.id}`)) continue;
      const sender = request.sender || {};
      state.serverNotifications.unshift({
        id: `friend-${request.id}`,
        kind: 'friend',
        title: tr('notifFriendTitle'),
        message: `${sender.display_name || sender.username || tr('notifications')} · ${tr('notifFriendBody')}`,
        time: Date.parse(request.created_at) || Date.now(),
        read: state.readServerIds.has(`friend-${request.id}`),
        href: '/friends',
        source: 'online',
      });
    }
    state.serverNotifications = state.serverNotifications.filter((item) => notifKindEnabled(item.kind));
  } catch (error) {
    const text = String(error || '');
    if (text.includes('401') || text.includes('unauthorized')) {
      if (session) session.launcher_token = '';
      state.serverNotifications = [];
      state.serverUnread = 0;
    } else if (!state.notifSyncWarned) {
      state.notifSyncWarned = true;
      launcherLog('warn', `notifications_sync_failed: ${text}`, 'webview');
    }
  } finally {
    syncingServer = false;
    renderNotificationBadge();
    if (state.notifOpen) renderNotifications();
  }
}

function renderNotificationBadge() {
  const localUnread = state.notifications.filter((item) => !item.read).length;
  const mappedServerUnread = state.serverNotifications.filter((item) => !item.read).length;
  const unread = state.notificationPrefs?.dnd ? 0 : localUnread + Math.max(state.serverUnread || 0, mappedServerUnread);
  const badge = $('notif-badge');
  if (badge) {
    badge.textContent = unread > 99 ? '99+' : String(unread);
    badge.classList.toggle('hidden', unread === 0);
  }
  $('titlebar-notifications')?.classList.toggle('has-unread', unread > 0);
  setText('notif-count', unread > 99 ? '99+' : String(unread));
}

function formatNotifTime(ts) {
  const diff = Math.max(0, Date.now() - ts);
  const spanish = isSpanishLanguage();
  if (diff < 60000) return tr('notifNow');
  if (diff < 3600000) return tr('notifMinAgo', { n: Math.floor(diff / 60000) });
  if (diff < 86400000) return tr('notifHAgo', { n: Math.floor(diff / 3600000) });
  return new Date(ts).toLocaleDateString(spanish ? 'es' : 'en', { day: '2-digit', month: 'short' });
}

function notificationIcon(kind) {
  if (kind === 'update') return 'i-download';
  if (kind === 'account' || kind === 'friend') return 'i-user';
  if (kind === 'social') return 'i-globe';
  if (kind === 'achievement') return 'i-star';
  if (kind === 'commerce') return 'i-shop';
  if (kind === 'support') return 'i-help';
  if (kind === 'security' || kind === 'error') return 'i-shield';
  if (kind === 'log') return 'i-monitor';
  if (kind === 'system') return 'i-bell';
  return 'i-info';
}

function notificationKindLabel(kind) {
  const labels = {
    update: tr('notifUpdates'),
    error: tr('notifErrors'),
    log: tr('notifLogs'),
    account: tr('notifAccount'),
    social: tr('notifSocial'),
    friend: tr('notifFriend'),
    support: tr('notifSupport'),
    commerce: tr('notifCommerce'),
    security: tr('notifSecurity'),
    system: tr('notifSystem'),
    achievement: tr('notifAchievement'),
  };
  return labels[kind] || String(kind || 'system');
}

function markNotificationRead(item) {
  if (!item || item.read) return;
  item.read = true;
  if (item.serverId) {
    const stored = state.serverNotifications.find((entry) => entry.id === item.id);
    if (stored) stored.read = true;
    state.serverUnread = Math.max(0, (state.serverUnread || 0) - 1);
    invoke('launcher_notifications_read', { ids: [item.serverId], all: false }).catch(() => {});
  } else if (item.source === 'online') {
    const stored = state.serverNotifications.find((entry) => entry.id === item.id);
    if (stored) stored.read = true;
    state.readServerIds.add(item.id);
    saveServerReadIds();
  } else {
    const local = state.notifications.find((entry) => entry.id === item.id);
    if (local) {
      local.read = true;
      saveLocalNotifications();
    }
  }
  renderNotificationBadge();
  renderNotifications();
}

async function markAllNotificationsRead() {
  state.notifications.forEach((item) => { item.read = true; });
  saveLocalNotifications();
  const pendingServer = state.serverNotifications.some((item) => !item.read) || (state.serverUnread || 0) > 0;
  state.serverUnread = 0;
  state.serverNotifications.forEach((item) => {
    if (!item.read && !item.serverId && item.source === 'online') state.readServerIds.add(item.id);
    item.read = true;
  });
  saveServerReadIds();
  renderNotificationBadge();
  renderNotifications();
  if (pendingServer) {
    await invoke('launcher_notifications_read', { ids: [], all: true }).catch(() => {});
  }
}

async function clearNotifications() {
  if (!window.confirm(tr('notifClearConfirm'))) return;
  state.serverNotifications.forEach((item) => {
    state.removedServerIds.add(item.serverId || item.id);
  });
  try {
    localStorage.setItem('muzic_launcher_notif_removed_v1', JSON.stringify(Array.from(state.removedServerIds).slice(-500)));
  } catch {}
  if (state.serverNotifications.some((item) => !item.read)) {
    await invoke('launcher_notifications_read', { ids: [], all: true }).catch(() => {});
  }
  state.notifications = [];
  state.serverNotifications.forEach((item) => {
    if (!item.serverId && item.source === 'online') state.readServerIds.add(item.id);
  });
  state.serverNotifications = [];
  state.serverUnread = 0;
  saveLocalNotifications();
  saveServerReadIds();
  renderNotificationBadge();
  renderNotifications();
  toast(tr('notifCleared'));
}

async function clearLauncherLogs() {
  await invoke('launcher_logs_clear').catch(() => {});
  state.logs = [];
  state.notifications = state.notifications.filter((item) => !item.fromLog);
  saveLocalNotifications();
  renderNotificationBadge();
  renderNotifications();
  toast(tr('notifLogsCleared'));
}

function renderNotifications() {
  const list = $('notif-list');
  if (!list) return;
  const query = state.notifSearch.trim().toLowerCase();
  let items;
  if (state.notifFilter === 'logs') {
    items = state.logs.map((entry) => ({
      id: entry.id,
      kind: entry.level === 'error' ? 'error' : 'log',
      title: `${String(entry.level).toUpperCase()} · ${entry.source}`,
      message: entry.message,
      time: entry.time,
      read: true,
      fromLog: true,
    }));
  } else {
    items = [
      ...state.notifications.map((item) => ({ ...item })),
      ...state.serverNotifications.map((item) => ({ ...item })),
    ];
    if (state.notifFilter === 'unread') items = items.filter((item) => !item.read);
    else if (state.notifFilter !== 'all') items = items.filter((item) => item.kind === state.notifFilter);
  }
  if (query) items = items.filter((item) => `${item.title} ${item.message}`.toLowerCase().includes(query));
  items.sort((a, b) => (state.notifSort === 'oldest' ? a.time - b.time : b.time - a.time));
  list.innerHTML = '';
  if (!items.length) {
    const empty = document.createElement('div');
    empty.className = 'notif-empty';
    empty.textContent = tr('notifEmpty');
    list.appendChild(empty);
    return;
  }
  for (const item of items) {
    const row = document.createElement('article');
    row.className = `notif-item${item.read ? '' : ' unread'}`;
    row.dataset.kind = item.kind || 'system';
    const icon = document.createElement('span');
    icon.className = 'notif-icon';
    icon.innerHTML = `<svg class="icon"><use href="#${notificationIcon(item.kind)}"></use></svg>`;
    const body = document.createElement('div');
    body.className = 'notif-body';
    const head = document.createElement('div');
    head.className = 'notif-item-head';
    const title = document.createElement('strong');
    title.textContent = item.title;
    const time = document.createElement('time');
    time.textContent = formatNotifTime(item.time);
    head.append(title, time);
    const kicker = document.createElement('p');
    kicker.className = 'notif-kind';
    kicker.textContent = notificationKindLabel(item.kind);
    const message = document.createElement('p');
    message.className = 'notif-message';
    message.textContent = item.message;
    const actions = document.createElement('div');
    actions.className = 'notif-item-actions';
    const view = document.createElement('button');
    view.type = 'button';
    view.className = 'notif-btn primary';
    view.innerHTML = `<svg class="icon"><use href="#i-eye"></use></svg><span>${tr('notifView')}</span>`;
    view.addEventListener('click', (event) => {
      event.stopPropagation();
      openNotificationDetail(item);
    });
    actions.appendChild(view);
    const read = document.createElement('button');
    read.type = 'button';
    read.className = 'notif-btn';
    if (item.read) {
      read.disabled = true;
      read.innerHTML = `<svg class="icon"><use href="#i-check"></use></svg><span>${tr('notifReadDone')}</span>`;
    } else {
      read.innerHTML = `<svg class="icon"><use href="#i-check"></use></svg><span>${tr('notifMarkRead')}</span>`;
      read.addEventListener('click', (event) => {
        event.stopPropagation();
        markNotificationRead(item);
      });
    }
    actions.appendChild(read);
    body.append(kicker, head, message, actions);
    row.append(icon, body);
    row.addEventListener('click', (event) => {
      if (event.target.closest('button')) return;
      openNotificationDetail(item);
    });
    list.appendChild(row);
  }
}

let activeNotificationDetail = null;

function renderNotificationDetail(item) {
  activeNotificationDetail = item;
  const modal = $('notif-detail-modal');
  const icon = $('notif-detail-icon');
  const kind = $('notif-detail-kind');
  const title = $('notif-detail-title');
  const time = $('notif-detail-time');
  const body = $('notif-detail-body');
  const read = $('notif-detail-read');
  if (!modal || !item) return;
  modal.querySelector('.notif-detail-card')?.setAttribute('data-kind', item.kind || 'system');
  if (icon) {
    icon.className = 'notif-icon';
    icon.innerHTML = `<svg class="icon"><use href="#${notificationIcon(item.kind)}"></use></svg>`;
  }
  if (kind) setText('notif-detail-kind', notificationKindLabel(item.kind));
  if (title) setText('notif-detail-title', item.title || '');
  if (time) {
    const date = new Date(item.time || Date.now());
    setText('notif-detail-time', date.toLocaleString(isSpanishLanguage() ? 'es' : 'en', { dateStyle: 'medium', timeStyle: 'short' }));
  }
  if (body) setText('notif-detail-body', item.message || '');
  const extra = $('notif-detail-extra');
  if (extra) {
    if (item.action === 'update') {
      extra.classList.remove('hidden');
      setText('notif-detail-extra', tr('notifUpdateNow'));
      extra.onclick = () => {
        closeNotificationDetail();
        closeNotifications();
        runUpdateFlow(false);
      };
    } else {
      extra.classList.add('hidden');
      extra.onclick = null;
    }
  }
  if (read) {
    read.disabled = Boolean(item.read);
    read.innerHTML = `<svg class="icon"><use href="#i-check"></use></svg><span>${item.read ? tr('notifReadDone') : tr('notifMarkRead')}</span>`;
    read.onclick = () => {
      if (!item.read) {
        markNotificationRead(item);
        renderNotificationDetail(item);
      }
    };
  }
}

function openNotificationDetail(item) {
  renderNotificationDetail(item);
  const modal = $('notif-detail-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  hideGameForOverlay();
}

function closeNotificationDetail() {
  activeNotificationDetail = null;
  $('notif-detail-modal')?.classList.add('hidden');
  if (!state.notifOpen) restoreGameAfterOverlay();
}

function openNotifications() {
  hideGameForOverlay();
  state.notifOpen = true;
  renderNotificationLabels();
  $('notifications-menu')?.classList.remove('hidden');
  renderNotificationBadge();
  renderNotifications();
  syncLogs();
  syncOnlineNotifications();
}

function closeNotifications() {
  state.notifOpen = false;
  $('notif-detail-modal')?.classList.add('hidden');
  activeNotificationDetail = null;
  restoreGameAfterOverlay();
  $('notifications-menu')?.classList.add('hidden');
}

function renderNotificationLabels() {
  setText('notif-title', tr('notifications'));
  setText('notif-kicker', tr('notifKicker'));
  setText('notif-read-all-label', tr('notifReadAll'));
  setText('notif-clear', tr('notifClear'));
  setText('notif-clear-logs', tr('notifClearLogs'));
  setText('notif-detail-close-label', tr('notifClose'));
  const search = $('notif-search');
  if (search) search.placeholder = tr('notifSearch');
  const filter = $('notif-filter');
  if (filter) {
    const labels = {
      all: tr('notifAll'),
      unread: tr('notifUnread'),
      update: tr('notifUpdates'),
      error: tr('notifErrors'),
      logs: tr('notifLogs'),
      account: tr('notifAccount'),
      social: tr('notifSocial'),
      friend: tr('notifFriend'),
      support: tr('notifSupport'),
      commerce: tr('notifCommerce'),
      security: tr('notifSecurity'),
      system: tr('notifSystem'),
      achievement: tr('notifAchievement'),
    };
    Array.from(filter.options).forEach((option) => {
      option.textContent = labels[option.value] || option.textContent;
    });
  }
  const sort = $('notif-sort');
  if (sort) {
    Array.from(sort.options).forEach((option) => {
      option.textContent = option.value === 'oldest' ? tr('notifOldest') : tr('notifNewest');
    });
  }
}

async function checkForUpdatesQuietly() {
  if (!navigator.onLine) return;
  if (state.policy?.mandatory || state.updating || state.autoApplying) return;
  try {
    const info = await invoke('launcher_check_update', { online: true });
    if (!info || info.error || !info.available) {
      $('titlebar-update')?.classList.add('hidden');
      return;
    }
    const version = info.latestSafe?.version
      || info.latest
      || info.options?.[info.options.length - 1]?.version
      || '';
    state.availableUpdate = info;
    const button = $('titlebar-update');
    if (button) {
      button.classList.remove('hidden');
      button.title = `${tr('notifUpdateTitle')} ${version}`.trim();
    }
    if (version && state.lastNotifiedUpdate !== version) {
      state.lastNotifiedUpdate = version;
      pushNotification({
        id: `update-${version}`,
        kind: 'update',
        title: tr('notifUpdateTitle'),
        message: tr('notifUpdateBody').replace('{version}', version),
        action: 'update',
      });
      if (!state.notificationPrefs?.dnd) toast(tr('notifUpdateTitle'));
    }
  } catch {}
}

function startBackgroundWatchers() {
  if (state.watchersStarted) return;
  state.watchersStarted = true;
  setInterval(() => invoke('launcher_heartbeat').catch(() => {}), 10000);
  setInterval(pruneReadNotifications, 60000);
  setInterval(() => {
    syncOnlineNotifications();
    checkForUpdatesQuietly();
  }, 60000);
  setTimeout(() => {
    syncOnlineNotifications();
    checkForUpdatesQuietly();
  }, 12000);
  window.addEventListener('online', () => {
    launcherLog('info', 'network_online', 'webview');
    syncOnlineNotifications();
    checkForUpdatesQuietly();
  });
  window.addEventListener('offline', () => launcherLog('warn', 'network_offline', 'webview'));
  window.addEventListener('error', (event) => {
    launcherLog('error', `${event.message || 'error'} (${event.filename || 'inline'}:${event.lineno || 0})`, 'webview');
  });
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason?.message || event.reason || 'unknown';
    launcherLog('error', `unhandledrejection: ${reason}`, 'webview');
  });
  window.addEventListener('beforeunload', () => {
    invoke('launcher_log', { level: 'info', message: 'webview_unload', source: 'webview' }).catch(() => {});
  });
}

function bind() {
  renderLanguageMenu();
  $('update-retry')?.addEventListener('click', () => {
    runUpdateFlow(state.updateFromBoot);
  });
  $('update-skip')?.addEventListener('click', skipUpdate);
  $('update-stay')?.addEventListener('click', skipUpdate);
  $('update-switch-release')?.addEventListener('click', async () => {
    await persistSettings({ update_channel: 'release' });
    runUpdateFlow(state.updateFromBoot);
  });
  $('update-nearest')?.addEventListener('click', () => {
    if (state.policy?.nearest) startUpdateOption(state.policy.nearest, state.policy);
  });
  $('update-latest')?.addEventListener('click', () => {
    if (state.policy?.latestSafe) startUpdateOption(state.policy.latestSafe, state.policy);
  });
  $('update-choose')?.addEventListener('click', () => {
    $('update-version-list')?.classList.toggle('hidden');
  });
  $('update-downloads')?.addEventListener('click', () => {
    const downloadsUrl = state.policy?.support?.downloadsUrl || `${API_BASE}/download`;
    openExternal(downloadsUrl.includes('?') ? `${downloadsUrl}&launcher=1` : `${downloadsUrl}?launcher=1`);
  });
  $('update-support')?.addEventListener('click', () => {
    openExternal(state.policy?.support?.supportUrl || `${API_BASE}/support`);
  });
  $('update-close')?.addEventListener('click', () => {
    invoke('launcher_close').catch(() => {});
  });
  $('update-install')?.addEventListener('click', () => {
    if (state.autoApplying) return;
    state.autoApplying = true;
    invoke('launcher_apply_update').then(() => {
      state.availableUpdate = null;
      state.notifications = state.notifications.filter((item) => item.kind !== 'update');
      saveLocalNotifications();
      renderNotificationBadge();
    }).catch((error) => {
      state.autoApplying = false;
      toast(String(error), 'error');
    });
  });

  $('welcome-start')?.addEventListener('click', () => finishWelcome(false));
  $('welcome-skip')?.addEventListener('click', () => finishWelcome(true));
  $('tutorial-back')?.addEventListener('click', () => {
    if (state.tutorialIndex > 0) {
      state.tutorialIndex -= 1;
      renderTutorial();
    }
  });
  $('tutorial-next')?.addEventListener('click', async () => {
    if (state.tutorialIndex < TUTORIAL.length - 1) {
      state.tutorialIndex += 1;
      renderTutorial();
      return;
    }
    await finishTutorial();
  });
  $('tutorial-skip')?.addEventListener('click', finishTutorial);

  const MFA_LABEL_KEYS = {
    webauthn: 'mfaMethodPasskey',
    totp: 'mfaMethodTotp',
    email: 'mfaMethodEmail',
    sms: 'mfaMethodSms',
    recovery: 'mfaMethodRecovery',
  };
  const mfaMethodLabel = (type) => (MFA_LABEL_KEYS[type] ? tr(MFA_LABEL_KEYS[type]) : String(type || ''));

  function renderMfa(result) {
    state.mfa = result;
    state.mfaMethod = null;
    state.mfaChallenge = '';
    $('login-fields').style.display = 'none';
    $('login-mfa').style.display = 'block';
    setText(
      'login-mfa-hint',
      result.email_hint ? tr('mfaHintAccount', { hint: result.email_hint }) : tr('mfaHint'),
    );
    const box = $('login-mfa-methods');
    box.innerHTML = '';
    const factors = Array.isArray(result.factors) ? result.factors : [];
    for (const factor of factors) {
      if (factor.type === 'webauthn') continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost wide';
      btn.appendChild(svgIcon(factor.type === 'email' ? 'mail' : factor.type === 'totp' ? 'shield' : 'key'));
      btn.appendChild(document.createTextNode(` ${mfaMethodLabel(factor.type)}`));
      btn.addEventListener('click', () => selectMfa(factor.type));
      box.appendChild(btn);
    }
    const recovery = document.createElement('button');
    recovery.type = 'button';
    recovery.className = 'btn ghost wide';
    recovery.appendChild(svgIcon('key'));
    recovery.appendChild(document.createTextNode(` ${mfaMethodLabel('recovery')}`));
    recovery.addEventListener('click', () => selectMfa('recovery'));
    box.appendChild(recovery);
    const first = factors.find((factor) => factor.type !== 'webauthn');
    selectMfa(first?.type || 'recovery');
  }

  async function selectMfa(method) {
    state.mfaMethod = method;
    state.mfaChallenge = '';
    setText('login-mfa-status', '');
    const send = $('login-mfa-send');
    const needsSend = method === 'email' || method === 'sms';
    send.style.display = needsSend ? 'inline-flex' : 'none';
    if (needsSend) {
      send.disabled = true;
      setText('login-mfa-status', tr('mfaSending'));
      try {
        const sent = await invoke('launcher_mfa_start', { ticket: state.mfa.ticket, method });
        state.mfaChallenge = sent?.challengeId || '';
        setText('login-mfa-status', sent?.hint ? tr('mfaSentTo', { hint: sent.hint }) : tr('mfaSent'));
        send.disabled = false;
      } catch (error) {
        setText('login-mfa-status', String(error || tr('mfaSendFailed')));
      }
    }
    $('login-mfa-code').focus();
  }

  async function verifyMfa() {
    const code = $('login-mfa-code')?.value.trim() || '';
    if (!state.mfa || !state.mfaMethod) return;
    if (code.replace(/\D/g, '').length < 6) {
      setText('login-mfa-status', tr('mfaCodeIncomplete'));
      return;
    }
    setText('login-mfa-status', tr('mfaVerifying'));
    $('login-mfa-verify').disabled = true;
    try {
      const result = await invoke('launcher_mfa_verify', {
        ticket: state.mfa.ticket,
        method: state.mfaMethod,
        code,
        challengeId: state.mfaChallenge || null,
        staffCode: null,
        remember: $('login-remember')?.checked !== false,
      });
      if (result?.status === 'staff_guard_required') {
        state.pendingAccessToken = result.accessToken || null;
        state.mfa = null;
        $('login-mfa').style.display = 'none';
        $('login-fields').style.display = 'grid';
        openStaffModal(result.error === 'invalid_staff_code' ? tr('staffStatusInvalid') : '');
        $('login-mfa-verify').disabled = false;
        return;
      }
      state.session = result.session;
      state.mfa = null;
      setText('login-status', tr('loginStatusLoggedIn'));
      showHub();
    } catch (error) {
      const raw = String(error || '');
      if (raw.includes('staff_guard_required') || raw.includes('invalid_staff_code')) {
        openStaffModal(raw.includes('invalid_staff_code') ? tr('staffStatusInvalid') : '');
      } else {
        setText('login-mfa-status', raw.replace(/^Error:\s*/, '') || tr('mfaWrongCode'));
      }
      $('login-mfa-verify').disabled = false;
    }
  }

  $('login-mfa-verify')?.addEventListener('click', verifyMfa);
  $('login-mfa-code')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      verifyMfa();
    }
  });
  $('login-mfa-send')?.addEventListener('click', () => selectMfa(state.mfaMethod));
  $('login-mfa-back')?.addEventListener('click', () => {
    state.mfa = null;
    $('login-mfa').style.display = 'none';
    $('login-fields').style.display = 'grid';
    $('login-open').disabled = false;
  });

  function openStaffModal(message) {
    const modal = $('login-staff-modal');
    if (!modal) return;
    modal.style.display = 'flex';
    const input = $('login-staff-modal-input');
    const confirm = $('login-staff-modal-confirm');
    if (confirm) confirm.disabled = false;
    if (input) {
      input.value = '';
      input.focus();
    }
    setText('login-staff-modal-status', message || '');
    setText(
      'login-staff-modal-desc',
      state.pendingAccessToken ? tr('staffDescCompleted') : tr('staffDesc'),
    );
  }

  function closeStaffModal() {
    const modal = $('login-staff-modal');
    if (modal) modal.style.display = 'none';
  }

  async function submitStaffModal() {
    const code = $('login-staff-modal-input')?.value.trim() || '';
    if (!code) {
      setText('login-staff-modal-status', tr('staffStatusEmpty'));
      return;
    }
    const confirm = $('login-staff-modal-confirm');
    if (confirm) confirm.disabled = true;
    setText('login-staff-modal-status', tr('staffStatusValidating'));
    try {
      if (state.pendingAccessToken) {
        const result = await invoke('launcher_complete', {
          accessToken: state.pendingAccessToken,
          staffCode: code,
          remember: $('login-remember')?.checked !== false,
        });
        if (result?.status === 'staff_guard_required') {
          setText('login-staff-modal-status', tr('staffStatusInvalid'));
          if (confirm) confirm.disabled = false;
          return;
        }
        state.session = result.session;
        state.pendingAccessToken = null;
        closeStaffModal();
        setText('login-status', tr('loginStatusLoggedIn'));
        showHub();
        return;
      }
      const credentials = state.loginCredentials || {};
      const result = await invoke('launcher_login', {
        email: credentials.email || '',
        password: credentials.password || '',
        staffCode: code,
        remember: $('login-remember')?.checked !== false,
      });
      if (result?.status === 'mfa') {
        closeStaffModal();
        renderMfa(result);
        setText('login-status', tr('loginMfaPending'));
        return;
      }
      state.session = result.session;
      closeStaffModal();
      setText('login-status', tr('loginStatusLoggedIn'));
      showHub();
    } catch (error) {
      const raw = String(error || '');
      setText(
        'login-staff-modal-status',
        raw.includes('invalid_staff_code')
          ? tr('staffStatusInvalid')
          : raw.replace(/^Error:\s*/, '') || tr('staffStatusGeneric'),
      );
      if (confirm) confirm.disabled = false;
    }
  }

  $('login-staff-modal-confirm')?.addEventListener('click', submitStaffModal);
  $('login-staff-modal-input')?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitStaffModal();
    }
  });
  $('login-staff-modal-cancel')?.addEventListener('click', () => {
    closeStaffModal();
    state.pendingAccessToken = null;
    setText('login-status', tr('loginStatusCancelled'));
    $('login-open').disabled = false;
  });

  $('login-open')?.addEventListener('click', async () => {
    if (!state.online) {
      toast(tr('loginToastOffline'), 'error');
      return;
    }
    const email = $('login-email')?.value.trim() || '';
    const password = $('login-password')?.value || '';
    const staffCode = '';
    state.loginCredentials = { email, password };
    if (!email || !password) {
      setText('login-status', tr('loginStatusMissing'));
      return;
    }
    setText('login-status', tr('loginStatusLoggingIn'));
    $('login-open').disabled = true;
    $('login-online-chip').className = 'login-chip';
    try {
      const result = await invoke('launcher_login', { email, password, staffCode, remember: $('login-remember')?.checked !== false });
      if (result?.status === 'mfa') {
        renderMfa(result);
        setText('login-status', tr('loginMfaPending'));
        $('login-open').disabled = false;
        return;
      }
      state.session = result.session;
      setText('login-status', tr('loginStatusLoggedIn'));
      showHub();
    } catch (error) {
      const raw = String(error || '');
      const chip = $('login-online-chip');
      if (raw.includes('staff_guard_required')) {
        if (chip) {
          chip.textContent = tr('loginChipStaffRequired');
          chip.className = 'login-chip offline';
        }
        openStaffModal();
      } else if (raw.includes('invalid_staff_code')) {
        if (chip) {
          chip.textContent = tr('loginChipStaffInvalid');
          chip.className = 'login-chip offline';
        }
        openStaffModal(tr('mfaStaffInvalidLong'));
      } else if (raw.includes('invalid_credentials') || raw.includes('invalid_login') || raw.includes('unauthorized')) {
        if (chip) {
          chip.textContent = tr('loginChipInvalidCreds');
          chip.className = 'login-chip offline';
        }
        setText('login-status', tr('loginStatusInvalid'));
      } else if (raw.includes('rate_limited')) {
        if (chip) {
          chip.textContent = tr('loginChipRateLimited');
          chip.className = 'login-chip offline';
        }
        setText('login-status', tr('loginStatusRateLimited'));
      } else {
        if (chip) {
          chip.textContent = tr('loginChipLoginFailed');
          chip.className = 'login-chip offline';
        }
        setText('login-status', tr('loginStatusGenericError'));
      }
      $('login-open').disabled = false;
    }
  });

  $('login-forgot')?.addEventListener('click', () => {
    toast(tr('loginForgotToast'), 'info');
    openExternal(`${API_BASE}/reset-password`);
  });

  async function startOAuth(provider) {
    if (!state.online) {
      toast(tr('loginToastOffline'), 'error');
      return;
    }
    try {
      const remember = $('login-remember')?.checked !== false;
      await invoke('launcher_open_login', { provider, remember });
    } catch (error) {
      toast(String(error), 'error');
      return;
    }
    setText('login-status', tr('loginOAuthWait'));
    const timer = setInterval(async () => {
      const session = await invoke('launcher_session').catch(() => null);
      if (session && !session.guest) {
        clearInterval(timer);
        state.session = session;
        setText('login-status', tr('loginStatusLoggedIn'));
        showHub();
      }
    }, 2000);
    setTimeout(() => clearInterval(timer), 300000);
  }
  $('login-google')?.addEventListener('click', () => startOAuth('google'));
  $('login-github')?.addEventListener('click', () => startOAuth('github'));

  $('login-password-toggle')?.addEventListener('click', () => {
    const input = $('login-password');
    const toggle = $('login-password-toggle');
    if (!input || !toggle) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-label', show ? tr('loginHidePassword') : tr('loginShowPassword'));
    toggle.setAttribute('title', show ? tr('loginHidePassword') : tr('loginShowPassword'));
    toggle.querySelector('use')?.setAttribute('href', show ? '#i-eye-off' : '#i-eye');
  });

  $('login-register')?.addEventListener('click', () => {
    toast(tr('loginRegisterToast'), 'info');
    openExternal(`${API_BASE}/register`);
  });

  try {
    const remember = localStorage.getItem('muzic_launcher_remember');
    if (remember === '0' && $('login-remember')) $('login-remember').checked = false;
  } catch {}
  $('login-remember')?.addEventListener('change', (event) => {
    try { localStorage.setItem('muzic_launcher_remember', event.target.checked ? '1' : '0'); } catch {}
  });
  $('login-guest')?.addEventListener('click', async () => {
    state.session = await invoke('launcher_guest').catch(() => null);
    showHub();
  });

  // Vuelta del OAuth desde el navegador: si el loopback guarda la sesión
  // mientras estamos en el login, abrimos el hub y avisamos.
  setInterval(async () => {
    if (!state.online || state.forcedOffline) return;
    const loginView = $('view-login');
    if (!loginView?.classList.contains('active')) return;
    const session = await invoke('launcher_session').catch(() => null);
    if (session && !session.guest) {
      state.session = session;
      toast(tr('loginStatusLoggedIn'), 'success');
      showHub();
    }
  }, 2500);

  $('settings-open')?.addEventListener('click', openSettings);
  $('settings-open-card')?.addEventListener('click', openSettings);
  $('offline-game-frame')?.addEventListener('load', () => {
    try {
      $('offline-game-frame')?.contentWindow?.postMessage({ type: 'muzic-volume', volume: currentMasterVolume() }, '*');
      const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
      $('offline-game-frame')?.contentWindow?.postMessage({ type: 'muzic-theme', theme }, '*');
    } catch { /* noop */ }
  });

  const closeAccountMenu = () => {
    $('account-menu')?.classList.add('hidden');
    restoreGameAfterOverlay();
  };
  const renderAccountMenu = () => {
    const session = state.session;
    const isGuest = !session || session.guest;
    const online = state.online && !state.forcedOffline;
    const guestLabel = session?.display_name && /^Guest\d{6}$/.test(session.display_name)
      ? session.display_name
      : tr('guest');
    const name = isGuest ? guestLabel : (session?.display_name || session?.username || tr('guest'));
    setText('account-menu-name', name);
    applyLabelSkin('account-menu-name', state.session);
    setText('account-menu-status', isGuest
      ? (online ? tr('sessionLocalOnline') : tr('sessionLocalOffline'))
      : tr('sessionCiszu').replace('{username}', session?.username || ''));
    $('account-menu-connection')?.classList.toggle('hidden', online);
    $('account-menu-login')?.classList.toggle('hidden', !isGuest);
    $('account-menu-profile')?.classList.toggle('hidden', !(online && !isGuest));
    $('account-menu-logout')?.classList.toggle('hidden', !(online && !isGuest));
    renderPresenceButtons();
  };
  window.renderAccountMenu = renderAccountMenu;
  $('hub-account-chip')?.addEventListener('click', (event) => {
    event.stopPropagation();
    hideGameForOverlay();
    renderAccountMenu();
    $('account-menu')?.classList.toggle('hidden');
  });
  document.addEventListener('click', (event) => {
    const menu = $('account-menu');
    if (!menu || menu.classList.contains('hidden')) return;
    if (!$('hub-account-chip')?.contains(event.target) && !menu.contains(event.target)) closeAccountMenu();
  });
  $('account-menu-settings')?.addEventListener('click', () => { closeAccountMenu(); openSettings(); });
  $('account-menu-connection')?.addEventListener('click', () => { closeAccountMenu(); $('hub-refresh')?.click(); });
  $('account-menu-login')?.addEventListener('click', () => { closeAccountMenu(); showLogin(); });
  $('account-menu-profile')?.addEventListener('click', () => {
    closeAccountMenu();
    openHubEmbed('/settings', tr('accountProfile'));
  });
  $('account-menu-logout')?.addEventListener('click', () => { closeAccountMenu(); logout(); });
  document.querySelectorAll('#account-presence button').forEach((button) => {
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      const status = button.dataset.presence || 'active';
      try {
        await invoke('launcher_set_presence', { status });
        window.setPresenceStatus(status);
        toast(status === 'active'
          ? tr('presenceToastActive')
          : status === 'dnd' ? tr('presenceToastDnd') : tr('presenceToastOffline'), 'success');
      } catch (error) {
        toast(tr('presenceError', { error: String(error) }), 'error');
      }
    });
  });

  $('hub-play-online')?.addEventListener('click', () => {
    window.CiszuTelemetry?.setActivity('online');
    window.CiszuTelemetry?.track('play_online', { mode: 'online' });
    invoke('launcher_log', { level: 'info', message: 'play_online_click', source: 'webview' }).catch(() => {});
    if (state.policy?.mandatory) return;
    if (!state.session || state.session.guest) {
      toast(tr('playOnlineNeedLogin'), 'info');
      showLogin();
      return;
    }
    showOnlineLoading();
    invoke('launcher_ready', { vipEnabled: vipEnabledPref() }).catch((error) => {
      hideOnlineLoading();
      invoke('launcher_log', { level: 'error', message: `play_online_ui_error: ${String(error)}`, source: 'webview' }).catch(() => {});
      toast(tr('playOnlineError', { error: String(error) }), 'error');
    });
  });
  $('hub-play-offline')?.addEventListener('click', openOfflineScreen);
  $('offline-back')?.addEventListener('click', showHub);
  $('offline-play')?.addEventListener('click', startOfflineGame);
  $('titlebar-hub')?.addEventListener('click', showHub);
  $('titlebar-update')?.addEventListener('click', () => {
    closeNotifications();
    runUpdateFlow(false);
  });
  $('titlebar-notifications')?.addEventListener('click', (event) => {
    event.stopPropagation();
    if (state.notifOpen) closeNotifications();
    else openNotifications();
  });
  $('notif-close')?.addEventListener('click', closeNotifications);
  $('notif-search')?.addEventListener('input', (event) => {
    state.notifSearch = event.target.value || '';
    renderNotifications();
  });
  $('notif-filter')?.addEventListener('change', (event) => {
    state.notifFilter = event.target.value || 'all';
    renderNotifications();
  });
  $('notif-sort')?.addEventListener('change', (event) => {
    state.notifSort = event.target.value === 'oldest' ? 'oldest' : 'newest';
    renderNotifications();
  });
  $('notif-read-all')?.addEventListener('click', () => { markAllNotificationsRead(); });
  $('notif-clear')?.addEventListener('click', () => { clearNotifications(); });
  $('notif-clear-logs')?.addEventListener('click', () => { clearLauncherLogs(); });
  $('notif-detail-close')?.addEventListener('click', closeNotificationDetail);
  $('notif-detail-close-2')?.addEventListener('click', closeNotificationDetail);
  $('notif-detail-modal')?.addEventListener('click', (event) => {
    if (event.target === $('notif-detail-modal')) closeNotificationDetail();
  });
  document.addEventListener('click', (event) => {
    if (!state.notifOpen) return;
    if ($('notifications-menu')?.contains(event.target) || $('titlebar-notifications')?.contains(event.target)) return;
    if ($('notif-detail-modal')?.contains(event.target)) return;
    closeNotifications();
  });
  $('titlebar-settings')?.addEventListener('click', openSettings);
  $('titlebar-minimize')?.addEventListener('click', () => invoke('launcher_minimize').catch(() => {}));
  $('titlebar-maximize')?.addEventListener('click', () => invoke('launcher_toggle_maximize').catch(() => {}));
  $('titlebar-close')?.addEventListener('click', () => window.showCloseDialog());
  $('titlebar-mode')?.addEventListener('click', () => {
    if (hubEmbedOpen) {
      closeHubEmbed();
      return;
    }
    invoke('launcher_set_presentation', { mode: launcherMode === 'web' ? 'game' : 'web' }).catch(() => {});
    window.setLauncherMode(launcherMode === 'web' ? 'game' : 'web');
  });
  $('titlebar-web-back')?.addEventListener('click', webBack);
  $('titlebar-web-refresh')?.addEventListener('click', webRefresh);
  $('titlebar-web-copy')?.addEventListener('click', webCopy);
  $('titlebar-web-open')?.addEventListener('click', webOpenExternal);
  $('launcher-menu-web')?.addEventListener('click', () => {
    window.hideLauncherMenu();
    restoreGameAfterOverlay();
    invoke('launcher_set_presentation', { mode: 'web' }).catch(() => {});
    window.setLauncherMode('web');
  });
  $('launcher-menu-exit')?.addEventListener('click', () => {
    window.hideLauncherMenu();
    window.showCloseDialog(true);
  });
  $('launcher-menu-cancel')?.addEventListener('click', () => window.hideLauncherMenu());
  $('window-titlebar')?.addEventListener('dblclick', (event) => {
    if (event.target.closest('button')) return;
    invoke('launcher_toggle_maximize').catch(() => {});
  });
  $('hub-restart-online')?.addEventListener('click', restartLauncher);
  $('settings-restart')?.addEventListener('click', restartLauncher);
  $('settings-pin')?.addEventListener('click', () => {
    invoke('launcher_pin_taskbar')
      .then(() => toast(state.boot?.platform?.os === 'windows' ? tr('pinWindowsToast') : tr('pinOtherToast')))
      .catch((error) => toast(String(error), 'error'));
  });
  $('hub-refresh')?.addEventListener('click', async () => {
    const button = $('hub-refresh');
    if (!button || button.disabled) return;
    button.disabled = true;
    setText('hub-refresh-label', tr('checking'));
    try {
      state.forcedOffline = false;
      state.online = await checkOnline();
      if (!state.online) {
        state.forcedOffline = true;
        renderHub();
        toast(tr('hubRefreshOfflineToast'), 'error');
        return;
      }
      const session = await invoke('launcher_session').catch(() => null);
      if (session && !session.guest) {
        state.session = session;
        renderHub();
        toast(tr('hubRefreshOnlineToast'));
      } else {
        state.session = null;
        showLogin();
      }
    } catch (error) {
      state.online = false;
      state.forcedOffline = true;
      renderHub();
      toast(String(error), 'error');
    } finally {
      button.disabled = false;
      setText('hub-refresh-label', tr('refresh'));
    }
  });

  $('account-login')?.addEventListener('click', showLogin);
  $('account-profile')?.addEventListener('click', () => {
    const username = state.session?.username;
    openHubEmbed(username ? `/profile/@${encodeURIComponent(username)}` : '/login', tr('accountProfile'));
  });
  $('account-logout')?.addEventListener('click', logout);
  $('vip-toggle')?.addEventListener('change', (event) => {
    const input = event.target;
    if (input) localStorage.setItem('launcher_vip_enabled', input.checked ? '1' : '0');
    toast(tr('vipHint'), 'info');
  });

  $('launcher-language-trigger')?.addEventListener('click', (event) => {
    event.stopPropagation();
    if ($('launcher-language-picker')?.classList.contains('open')) closeLanguagePicker();
    else openLanguagePicker();
  });
  document.addEventListener('click', () => closeLanguagePicker());
  $('language-restart-now')?.addEventListener('click', async () => {
    const language = state.pendingLanguage || normalizeLanguage(state.settings?.language);
    await persistSettings({ language });
    await invoke('launcher_restart').catch(() => {});
  });
  $('language-restart-cancel')?.addEventListener('click', () => {
    const previous = state.previousLanguage || normalizeLanguage(state.settings?.language);
    state.pendingLanguage = null;
    state.previousLanguage = null;
    applyLanguage(previous);
    $('language-restart-modal')?.classList.add('hidden');
  });
  $('language-restart-continue')?.addEventListener('click', async () => {
    const language = state.pendingLanguage || normalizeLanguage(state.settings?.language);
    state.pendingLanguage = null;
    state.previousLanguage = null;
    applyLanguage(language);
    await persistSettings({ language });
    $('language-restart-modal')?.classList.add('hidden');
    toast(tr('languageRestartToast'));
  });
  const saveNotifPrefsFromForm = () => {
    state.notificationPrefs = {
      ...(state.notificationPrefs || DEFAULT_NOTIF_PREFS),
      dnd: Boolean($('modal-notif-dnd')?.checked),
      sound: Boolean($('modal-notif-sound')?.checked),
      email: Boolean($('modal-notif-email')?.checked),
      autoRemove: Number($('modal-notif-auto-remove')?.value) || 0,
      capture: {
        update: Boolean($('modal-notif-capture-update')?.checked),
        account: Boolean($('modal-notif-capture-account')?.checked),
        error: Boolean($('modal-notif-capture-error')?.checked),
        log: Boolean($('modal-notif-capture-log')?.checked),
        social: Boolean($('modal-notif-capture-social')?.checked),
      },
    };
    saveNotificationPrefs();
    pruneReadNotifications();
    renderNotificationBadge();
    if (state.notifOpen) renderNotifications();
  };
  ['modal-notif-dnd', 'modal-notif-sound', 'modal-notif-email', 'modal-notif-auto-remove',
    'modal-notif-capture-update', 'modal-notif-capture-account', 'modal-notif-capture-error',
    'modal-notif-capture-log', 'modal-notif-capture-social'].forEach((id) => {
    $(id)?.addEventListener('change', saveNotifPrefsFromForm);
  });
  ['modal-player1', 'modal-player2', 'modal-j1-key-0', 'modal-j1-key-1', 'modal-j1-key-2', 'modal-j1-key-3',
    'modal-j2-key-0', 'modal-j2-key-1', 'modal-j2-key-2', 'modal-j2-key-3'].forEach((id) => {
    $(id)?.addEventListener('change', saveLocalPlayerSettings);
  });
  $('modal-theme')?.addEventListener('change', async (event) => {
    const theme = event.target.value === 'dark' ? 'dark' : 'light';
    applyTheme(theme);
    await persistSettings({ theme });
  });
  $('modal-master-volume')?.addEventListener('input', (event) => {
    applyMasterVolume(event.target.value);
  });
  $('modal-master-volume')?.addEventListener('change', async (event) => {
    const volume = applyMasterVolume(event.target.value, { notify: false });
    await persistSettings({ master_volume: volume });
  });
  $('modal-master-volume-mute')?.addEventListener('click', async () => {
    const current = currentMasterVolume();
    const next = current > 0 ? 0 : (lastNonZeroMasterVolume > 0 ? lastNonZeroMasterVolume : 100);
    const volume = applyMasterVolume(next, { notify: false });
    await persistSettings({ master_volume: volume });
  });
  $('modal-seasonal-decorations')?.addEventListener('change', async (event) => {
    const enabled = Boolean(event.target.checked);
    await persistSettings({ seasonal_decorations: enabled });
    applySeasonalDecorations();
  });
  $('modal-startup')?.addEventListener('change', async (event) => {
    const enabled = Boolean(event.target.checked);
    try {
      await invoke('set_launch_on_startup', { enabled });
      if (state.boot?.platform) state.boot.platform.startup_enabled = enabled;
      await persistSettings({ launch_on_startup: enabled });
      toast(enabled ? tr('startEnabled') : tr('startDisabled'));
    } catch (error) {
      event.target.checked = !enabled;
      toast(String(error), 'error');
    }
  });
  $('settings-check-update')?.addEventListener('click', async () => {
    $('settings-modal')?.classList.add('hidden');
    const result = await runUpdateFlow(false);
    if (result) showHub();
  });

  document.querySelectorAll('[data-url]').forEach((element) => {
    element.addEventListener('click', (event) => {
      event.preventDefault();
      openExternal(element.getAttribute('href') || '');
    });
  });

  document.querySelectorAll('[data-embed]').forEach((element) => {
    element.addEventListener('click', (event) => {
      event.preventDefault();
      openHubEmbed(element.dataset.embed || '/', element.dataset.embedTitle || 'MuzicMania');
    });
  });

  $('hub-embed-close')?.addEventListener('click', closeHubEmbed);
  $('hub-embed-backdrop')?.addEventListener('click', closeHubEmbed);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && hubEmbedOpen) {
      event.preventDefault();
      closeHubEmbed();
    }
  });

  $('offline-embed-cancel')?.addEventListener('click', () => {
    pendingEmbedPath = '';
    $('offline-embed-dialog')?.classList.add('hidden');
  });
  $('offline-embed-external')?.addEventListener('click', () => {
    const path = pendingEmbedPath || '/';
    pendingEmbedPath = '';
    $('offline-embed-dialog')?.classList.add('hidden');
    openExternal(`${API_BASE}${path}`);
  });
  $('offline-embed-retry')?.addEventListener('click', async () => {
    const online = await checkOnline();
    if (!online) {
      toast(tr('offlineEmbedNoConnectionToast'), 'error');
      return;
    }
    state.online = true;
    $('offline-embed-dialog')?.classList.add('hidden');
    openHubEmbed(pendingEmbedPath || '/', pendingEmbedTitle || 'MuzicMania');
  });

  $('hub-embed-frame')?.addEventListener('load', () => {
    if (!hubEmbedOpen) return;
    const frame = $('hub-embed-frame');
    let href = '';
    try {
      href = frame?.contentWindow?.location?.href || '';
    } catch {
      return;
    }
    if (!href || href === 'about:blank') return;
    state.hubEmbedUrl = href;
    window.setLauncherUrl(href);
    try {
      const doc = frame.contentDocument;
      if (doc && !doc.dataset.muzicEmbedBound) {
        doc.dataset.muzicEmbedBound = '1';
        doc.addEventListener('click', (event) => {
          const anchor = event.target instanceof Element ? event.target.closest('a') : null;
          if (!anchor) return;
          const target = anchor.href || '';
          if (!target || isInternalLauncherUrl(target)) return;
          event.preventDefault();
          openExternal(target);
        }, true);
      }
    } catch {
      /* la página salió del origen permitido; el iframe no se controla */
    }
  });

  // Puente de sesión/guard para los paneles embebidos: el iframe avisa que su
  // documento está listo y el launcher responde con la sesión del usuario y el
  // estado de verificación Cloudflare de esta sesión del launcher.
  window.addEventListener('message', (event) => {
    if (!hubEmbedOpen) return;
    const frame = $('hub-embed-frame');
    if (!frame || event.source !== frame.contentWindow) return;
    let expectedOrigin = '';
    try { expectedOrigin = new URL(API_BASE).origin; } catch { return; }
    if (!expectedOrigin || event.origin !== expectedOrigin) return;
    const data = event.data && typeof event.data === 'object' ? event.data : null;
    if (!data) return;
    if (data.type === 'muzic-launcher-embed-ready') {
      const source = event.source;
      const sessionPromise = hubEmbedSessionPromise || Promise.resolve(null);
      sessionPromise.then((rawSession) => {
        if (!hubEmbedOpen) return;
        const currentFrame = $('hub-embed-frame');
        if (!currentFrame || currentFrame.contentWindow !== source) return;
        const session = rawSession && rawSession.access_token ? rawSession : null;
        // Con sesión del launcher el usuario ya pasó el login/CAPTCHA: no se le
        // vuelve a pedir Turnstile en cada panel. Sin sesión (invitado) el guard
        // se muestra una vez por ejecución y se recuerda en sessionStorage.
        let verified = Boolean(session);
        if (!verified) {
          try { verified = sessionStorage.getItem('muzic_launcher_guard_verified') === '1'; } catch { /* noop */ }
        }
        try {
          source.postMessage({ type: 'muzic-launcher-session', session, verified }, expectedOrigin);
        } catch { /* noop */ }
      });
      return;
    }
    if (data.type === 'muzic-launcher-guard-verified') {
      try { sessionStorage.setItem('muzic_launcher_guard_verified', '1'); } catch { /* noop */ }
    }
  });

  $('link-cancel')?.addEventListener('click', () => {
    state.pendingLink = '';
    $('link-dialog')?.classList.add('hidden');
    restoreGameAfterOverlay();
  });
  $('link-confirm')?.addEventListener('click', () => {
    const url = state.pendingLink;
    state.pendingLink = '';
    $('link-dialog')?.classList.add('hidden');
    restoreGameAfterOverlay();
    if (url) invoke('open_url', { url }).catch(() => {});
  });

  $('game-paused-resume')?.addEventListener('click', resumeOnlineGameFromPaused);
  $('close-cancel')?.addEventListener('click', () => {
    $('close-dialog')?.classList.add('hidden');
    invoke('launcher_cancel_close').catch(() => {});
    restoreGameAfterOverlay();
  });
  $('close-background')?.addEventListener('click', async () => {
    if ($('close-remember')?.checked) {
      await persistSettings({ close_action: 'background', close_confirm: false });
    }
    $('close-dialog')?.classList.add('hidden');
    restoreGameAfterOverlay();
    invoke('launcher_hide').catch(() => {});
  });
  $('close-confirm')?.addEventListener('click', async () => {
    if ($('close-remember')?.checked) {
      await persistSettings({ close_action: 'exit', close_confirm: true });
    }
    $('close-dialog')?.classList.add('hidden');
    invoke('launcher_close').catch(() => {});
  });

  $('settings-close')?.addEventListener('click', closeSettings);
  $('settings-x')?.addEventListener('click', closeSettings);
  $('settings-info')?.addEventListener('click', scrollToInstallInfo);
  $('settings-modal')?.addEventListener('click', (event) => {
    if (event.target === $('settings-modal')) closeSettings();
  });
  document.addEventListener('keydown', (event) => {
    // Otro handler (p. ej. el cierre del modal embebido con Escape) ya atendió
    // la tecla: no disparar además el menú/atajo global.
    if (event.defaultPrevented) return;
    const altMap = { F1: 'minimize', F2: 'hub', F3: 'maximize', F4: 'close', F6: 'refresh', F7: 'profile', F8: 'downloads', F9: 'theme' };
    const ctrlMap = { H: 'hub', Q: 'close', M: 'minimize', X: 'maximize' };
    if (event.altKey && altMap[event.key]) {
      event.preventDefault();
      window.launcherShortcut(altMap[event.key]);
      return;
    }
    if (event.ctrlKey && event.shiftKey && ctrlMap[event.key.toUpperCase()]) {
      event.preventDefault();
      window.launcherShortcut(ctrlMap[event.key.toUpperCase()]);
      return;
    }
    if (event.key !== 'Escape') return;
    if (event.shiftKey || event.altKey) {
      event.preventDefault();
      window.showLauncherMenu();
      return;
    }
    if (!$('launcher-menu')?.classList.contains('hidden')) {
      window.hideLauncherMenu();
      return;
    }
    if ($('notif-detail-modal') && !$('notif-detail-modal').classList.contains('hidden')) {
      closeNotificationDetail();
      return;
    }
    if (state.notifOpen) closeNotifications();
    if (!$('account-menu')?.classList.contains('hidden')) closeAccountMenu();
    if (!$('settings-modal')?.classList.contains('hidden')) closeSettings();
    if (
      !onlineGameActive &&
      $('close-dialog')?.classList.contains('hidden') &&
      $('settings-modal')?.classList.contains('hidden')
    ) {
      window.showLauncherMenu();
    }
  });
  $('settings-save')?.addEventListener('click', async () => {
    const closeAction = $('modal-close-action')?.value || 'ask';
    const masterVolume = applyMasterVolume($('modal-master-volume')?.value ?? currentMasterVolume(), { notify: false });
    await persistSettings({
      auto_update: $('modal-auto-update')?.checked !== false,
      update_channel: $('modal-update-channel')?.value || 'beta',
      auto_switch_release: Boolean($('modal-auto-release')?.checked),
      close_confirm: closeAction !== 'background',
      close_action: closeAction,
      link_confirm: $('modal-link-confirm')?.checked !== false,
      telemetry_enabled: $('modal-telemetry')?.checked !== false,
      master_volume: masterVolume,
    });
    $('settings-modal')?.classList.add('hidden');
    restoreGameAfterOverlay();
    renderHub();
  });
}

bind();
void refreshSiteRouting();
setInterval(() => { void refreshSiteRouting(); }, 60000);
window.addEventListener('focus', () => { void refreshSiteRouting(); });
boot();

























