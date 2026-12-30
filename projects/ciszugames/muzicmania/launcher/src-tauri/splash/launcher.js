const $ = (id) => document.getElementById(id);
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
  { code: '1033', label: 'English', flag: 'flags/gb.svg' },
  { code: '1034', label: 'Español', flag: 'flags/es.svg' },
  { code: '2052', label: '简体中文', flag: 'flags/cn.svg' },
  { code: '1028', label: '繁體中文', flag: 'flags/tw.svg' },
  { code: '1046', label: 'Português (Brasil)', flag: 'flags/pt.svg' },
  { code: '1051', label: 'Русский', flag: 'flags/ru.svg' },
  { code: '1041', label: '日本語', flag: 'flags/jp.svg' },
  { code: '1050', label: '한국어', flag: 'flags/kr.svg' },
  { code: '1036', label: 'Français', flag: 'flags/fr.svg' },
  { code: '1031', label: 'Deutsch', flag: 'flags/de.svg' },
  { code: '1040', label: 'Italiano', flag: 'flags/it.svg' },
  { code: '1043', label: 'Nederlands', flag: 'flags/nl.svg' },
  { code: '1045', label: 'Polski', flag: 'flags/pl.svg' },
  { code: '1025', label: 'العربية', flag: 'flags/sa.svg' },
  { code: '1055', label: 'Türkçe', flag: 'flags/tr.svg' },
  { code: '1029', label: 'Čeština', flag: 'flags/cz.svg' },
  { code: '1038', label: 'Magyar', flag: 'flags/hu.svg' },
  { code: '1053', label: 'Svenska', flag: 'flags/se.svg' },
];

const I18N = {
  es: {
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
    notifOldest: 'Antiguas',
    notifNewest: 'Recientes',
    notifOpen: 'Ver',
    notifView: 'Ver',
    notifMarkRead: 'Marcar como leído',
    notifReadDone: 'Leído',
    notifDetailTitle: 'Detalle de la notificación',
    notifClose: 'Cerrar',
    notifReadError: 'Error de red',
    updateContinueOffline: 'Continuar en modo offline',
    updateStay: 'Quedarme en esta versión',
    notifUpdateTitle: 'Actualización disponible',
    notifUpdateBody: 'La versión {version} está lista. Abre el actualizador para instalarla.',
    notifUpdateNow: 'Actualizar',
    notifUpdateAvailable: 'Actualización disponible',
    launcherSub: 'Idioma, inicio con el sistema, actualizaciones y comportamiento al cerrar.',
    openSettings: 'Abrir configuración',
    support: 'Soporte',
    changelog: 'Changelog',
    download: 'Descargar',
    ciszuNetwork: 'Ciszu Network',
    welcomeFirst: 'BIENVENIDO A MUZICMANIA',
    welcomeBack: 'BIENVENIDO DE VUELTA',
    welcomeFirstText: 'Parece que es tu primera vez. Este es tu hub: aquí actualizas, entras con CISZU ID y eliges online u offline.',
    welcomeBackText: 'Hola de nuevo, {name}. Elige cómo quieres entrar al juego.',
    guest: 'Invitado',
    sessionLocalOnline: 'Sesión local · inicia sesión cuando quieras',
    sessionLocalOffline: 'Sesión local offline',
    sessionCiszu: '@{username} · CISZU ID',
    disclaimerOnline: 'Conexión disponible. El modo online sincroniza tu cuenta; el offline usa las pistas locales.',
    disclaimerOffline: 'Sin conexión con el servicio. El modo offline está disponible y no requiere internet.',
    sessionNoteGuest: 'Invitado local. No hay cuenta online vinculada.',
    sessionNote: 'Sesión recordada: @{username}.',
    vipOn: 'VIP activo',
    vipAuto: 'automático',
    vipHint: 'Solo cuentas staff o VIP. Nunca en modo offline.',
    connectionChecked: 'La conexión se comprueba al iniciar.',
    madeBy: 'Hecho por',
    rights: 'MIT License',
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
    settingsEyebrow: 'CONFIGURACIÓN',
    settingsTitle: 'Opciones del launcher',
    settingsDesc: 'Las preferencias se guardan localmente. El idioma se aplica al reiniciar; el resto se aplica al instante.',
    hubInfo: 'Información',
    installInfo: 'Información de instalación',
    infoOS: 'Sistema', infoDistro: 'Distribución', infoArch: 'Arquitectura', infoFormat: 'Formato',
    infoSession: 'Sesión', infoKernel: 'Kernel', infoLauncher: 'Launcher', infoGame: 'Juego',
    infoChannel: 'Canal', infoBuild: 'Build', pinMenu: 'Añadir al menú de aplicaciones',
    languageLabel: 'Idioma',
    themeLabel: 'Tema',
    themeLight: 'Hymn Chant (light)',
    themeDark: 'Chanson Dirge (dark)',
    seasonalDecorations: 'Decoraciones de temporada',
    seasonalDecorationsHint: 'Muestra nieve, murciélagos, corazones y el isotipo y logotipo propios de cada temporada en el launcher. El logotipo cambia de color y degradado según la temporada.',
    startWithWindows: 'Iniciar con el sistema',
    closeBehavior: 'Al cerrar',
    closeAsk: 'Preguntar siempre',
    closeBackgroundOpt: 'Mantener en segundo plano',
    closeExitOpt: 'Cerrar completamente',
    autoUpdate: 'Actualizaciones automáticas',
    confirmLinks: 'Confirmar enlaces externos',
    actions: 'Acciones',
    checkUpdate: 'Buscar actualización',
    pinTaskbar: 'Anclar a taskbar',
    restartLauncher: 'Reiniciar launcher',
    help: 'Ayuda',
    save: 'Guardar',
    closeAction: 'Cerrar',
    startEnabled: 'Inicio con el sistema activado.',
    startDisabled: 'Inicio con el sistema desactivado.',
    languageRestartEyebrow: 'IDIOMA',
    languageRestartTitle: 'Reinicia el launcher',
    languageRestartDesc: 'El idioma se aplica al reiniciar. Puedes reiniciar ahora, cancelar el cambio o continuar con el idioma seleccionado; continuar sin reiniciar no es recomendable.',
    languageRestartNow: 'Reiniciar ahora',
    languageRestartContinue: 'Continuar sin reiniciar',
    languageRestartCancel: 'Cancelar cambio',
    languageRestartToast: 'Idioma aplicado sin reiniciar. Reinicia el launcher para completar la traducción.',
  },
  en: {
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
    notifications: 'Timbre',
    notifKicker: 'Account activity',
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
    notifOldest: 'Oldest',
    notifNewest: 'Newest',
    notifOpen: 'View',
    notifView: 'View',
    notifMarkRead: 'Mark as read',
    notifReadDone: 'Read',
    notifDetailTitle: 'Notification details',
    notifClose: 'Close',
    notifReadError: 'Network error',
    updateContinueOffline: 'Continue offline',
    updateStay: 'Stay on this version',
    notifUpdateTitle: 'Update available',
    notifUpdateBody: 'Version {version} is ready. Open the updater to install it.',
    notifUpdateNow: 'Update',
    notifUpdateAvailable: 'Update available',
    launcherSub: 'Language, start with system, updates and close behavior.',
    openSettings: 'Open settings',
    support: 'Support',
    changelog: 'Changelog',
    download: 'Download',
    ciszuNetwork: 'Ciszu Network',
    welcomeFirst: 'WELCOME TO MUZICMANIA',
    welcomeBack: 'WELCOME BACK',
    welcomeFirstText: 'Looks like your first time. This is your hub: updates, CISZU ID login and online/offline play.',
    welcomeBackText: 'Welcome back, {name}. Choose how you want to enter the game.',
    guest: 'Guest',
    sessionLocalOnline: 'Local session · sign in whenever you want',
    sessionLocalOffline: 'Offline local session',
    sessionCiszu: '@{username} · CISZU ID',
    disclaimerOnline: 'Connection available. Online mode syncs your account; offline uses local tracks.',
    disclaimerOffline: 'No connection to the service. Offline mode is available and does not require internet.',
    sessionNoteGuest: 'Local guest. No online account linked.',
    sessionNote: 'Remembered session: @{username}.',
    vipOn: 'VIP enabled',
    vipAuto: 'automatic',
    vipHint: 'Staff or VIP accounts only. Never in offline mode.',
    connectionChecked: 'Connection is checked on startup.',
    madeBy: 'Made by',
    rights: 'MIT License',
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
    settingsEyebrow: 'SETTINGS',
    settingsTitle: 'Launcher options',
    settingsDesc: 'Preferences are saved locally. The language is applied on restart; the rest apply immediately.',
    hubInfo: 'Information',
    installInfo: 'Installation information',
    infoOS: 'System', infoDistro: 'Distribution', infoArch: 'Architecture', infoFormat: 'Format',
    infoSession: 'Session', infoKernel: 'Kernel', infoLauncher: 'Launcher', infoGame: 'Game',
    infoChannel: 'Channel', infoBuild: 'Build', pinMenu: 'Add to applications menu',
    languageLabel: 'Language',
    themeLabel: 'Theme',
    themeLight: 'Hymn Chant (light)',
    themeDark: 'Chanson Dirge (dark)',
    seasonalDecorations: 'Seasonal decorations',
    seasonalDecorationsHint: "Shows snow, bats, hearts and each season's own isotipo and logotype in the launcher. The logotype changes color and gradient with the season.",
    startWithWindows: 'Start with system',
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
    help: 'Help',
    save: 'Save',
    closeAction: 'Close',
    startEnabled: 'Start with system enabled.',
    startDisabled: 'Start with system disabled.',
    languageRestartEyebrow: 'LANGUAGE',
    languageRestartTitle: 'Restart the launcher',
    languageRestartDesc: 'The language is applied on restart. You can restart now, cancel the change, or continue with the selected language; continuing without restarting is not recommended.',
    languageRestartNow: 'Restart now',
    languageRestartContinue: 'Continue without restarting',
    languageRestartCancel: 'Cancel change',
    languageRestartToast: 'Language applied without restarting. Restart the launcher to finish the translation.',
  },
};

function normalizeLanguage(value) {
  if (!value) return '1034';
  if (value === 'en') return '1033';
  if (value === 'es') return '1034';
  return LANGUAGES.some((item) => item.code === String(value)) ? String(value) : '1034';
}

I18N['1033'] = I18N.en;
I18N['1034'] = I18N.es;
const EN_BASE = I18N.en;
I18N['1036'] = Object.assign({}, EN_BASE, { settings: 'Paramètres', playOnline: 'Jouer en ligne', playOffline: 'Jouer hors ligne', refresh: 'Actualiser', online: 'En ligne', offline: 'Hors ligne', account: 'Compte', launcher: 'Launcher', community: 'Communauté', helpPages: 'Aide et pages', session: 'État de la session', openSettings: 'Ouvrir les paramètres', closeTitle: 'Fermer le launcher ?', closeCancel: 'Annuler', closeBackground: 'Garder en arrière-plan', closeExit: 'Fermer complètement', settingsTitle: 'Options du launcher', languageLabel: 'Langue', startWithWindows: 'Démarrer avec le système', closeBehavior: 'À la fermeture', autoUpdate: 'Mises à jour automatiques', confirmLinks: 'Confirmer les liens externes', actions: 'Actions', checkUpdate: 'Rechercher des mises à jour', save: 'Enregistrer', closeAction: 'Fermer' });
I18N['1031'] = Object.assign({}, EN_BASE, { settings: 'Einstellungen', playOnline: 'Online spielen', playOffline: 'Offline spielen', refresh: 'Aktualisieren', online: 'Online', offline: 'Offline', account: 'Konto', launcher: 'Launcher', community: 'Community', helpPages: 'Hilfe & Seiten', session: 'Sitzungsstatus', openSettings: 'Einstellungen öffnen', closeTitle: 'Launcher schließen?', closeCancel: 'Abbrechen', closeBackground: 'Im Hintergrund behalten', closeExit: 'Vollständig schließen', settingsTitle: 'Launcher-Optionen', languageLabel: 'Sprache', startWithWindows: 'Mit dem System starten', closeBehavior: 'Beim Schließen', autoUpdate: 'Automatische Updates', confirmLinks: 'Externe Links bestätigen', actions: 'Aktionen', checkUpdate: 'Nach Updates suchen', save: 'Speichern', closeAction: 'Schließen' });
I18N['1040'] = Object.assign({}, EN_BASE, { settings: 'Impostazioni', playOnline: 'Gioca online', playOffline: 'Gioca offline', refresh: 'Aggiorna', online: 'Online', offline: 'Offline', account: 'Account', launcher: 'Launcher', community: 'Community', helpPages: 'Aiuto e pagine', session: 'Stato sessione', openSettings: 'Apri impostazioni', closeTitle: 'Chiudere il launcher?', closeCancel: 'Annulla', closeBackground: 'Mantieni in background', closeExit: 'Chiudi completamente', settingsTitle: 'Opzioni launcher', languageLabel: 'Lingua', startWithWindows: 'Avvia con il sistema', closeBehavior: 'Alla chiusura', autoUpdate: 'Aggiornamenti automatici', confirmLinks: 'Conferma link esterni', actions: 'Azioni', checkUpdate: 'Controlla aggiornamenti', save: 'Salva', closeAction: 'Chiudi' });
I18N['1043'] = Object.assign({}, EN_BASE, { settings: 'Instellingen', playOnline: 'Online spelen', playOffline: 'Offline spelen', refresh: 'Vernieuwen', online: 'Online', offline: 'Offline', account: 'Account', launcher: 'Launcher', community: 'Community', helpPages: 'Hulp en pagina\'s', session: 'Sessiestatus', openSettings: 'Instellingen openen', closeTitle: 'Launcher sluiten?', closeCancel: 'Annuleren', closeBackground: 'Op achtergrond houden', closeExit: 'Volledig sluiten', settingsTitle: 'Launcher-opties', languageLabel: 'Taal', startWithWindows: 'Starten met het systeem', closeBehavior: 'Bij sluiten', autoUpdate: 'Automatische updates', confirmLinks: 'Externe links bevestigen', actions: 'Acties', checkUpdate: 'Controleren op updates', save: 'Opslaan', closeAction: 'Sluiten' });
I18N['1045'] = Object.assign({}, EN_BASE, { settings: 'Ustawienia', playOnline: 'Graj online', playOffline: 'Graj offline', refresh: 'Odśwież', online: 'Online', offline: 'Offline', account: 'Konto', launcher: 'Launcher', community: 'Społeczność', helpPages: 'Pomoc i strony', session: 'Stan sesji', openSettings: 'Otwórz ustawienia', closeTitle: 'Zamknąć launcher?', closeCancel: 'Anuluj', closeBackground: 'Zostaw w tle', closeExit: 'Zamknij całkowicie', settingsTitle: 'Opcje launchera', languageLabel: 'Język', startWithWindows: 'Uruchamiaj z systemem', closeBehavior: 'Przy zamykaniu', autoUpdate: 'Automatyczne aktualizacje', confirmLinks: 'Potwierdzaj linki zewnętrzne', actions: 'Działania', checkUpdate: 'Sprawdź aktualizacje', save: 'Zapisz', closeAction: 'Zamknij' });
I18N['1025'] = Object.assign({}, EN_BASE, { settings: 'الإعدادات', playOnline: 'العب عبر الإنترنت', playOffline: 'العب دون اتصال', refresh: 'تحديث', online: 'متصل', offline: 'غير متصل', account: 'الحساب', launcher: 'المشغّل', community: 'المجتمع', helpPages: 'المساعدة والصفحات', session: 'حالة الجلسة', openSettings: 'فتح الإعدادات', closeTitle: 'إغلاق المشغّل؟', closeCancel: 'إلغاء', closeBackground: 'إبقاء في الخلفية', closeExit: 'إغلاق بالكامل', settingsTitle: 'خيارات المشغّل', languageLabel: 'اللغة', startWithWindows: 'التشغيل مع النظام', closeBehavior: 'عند الإغلاق', autoUpdate: 'التحديثات التلقائية', confirmLinks: 'تأكيد الروابط الخارجية', actions: 'الإجراءات', checkUpdate: 'التحقق من التحديثات', save: 'حفظ', closeAction: 'إغلاق' });
I18N['1055'] = Object.assign({}, EN_BASE, { settings: 'Ayarlar', playOnline: 'Çevrimiçi oyna', playOffline: 'Çevrimdışı oyna', refresh: 'Yenile', online: 'Çevrimiçi', offline: 'Çevrimdışı', account: 'Hesap', launcher: 'Başlatıcı', community: 'Topluluk', helpPages: 'Yardım ve sayfalar', session: 'Oturum durumu', openSettings: 'Ayarları aç', closeTitle: 'Başlatıcı kapatılsın mı?', closeCancel: 'İptal', closeBackground: 'Arka planda tut', closeExit: 'Tamamen kapat', settingsTitle: 'Başlatıcı seçenekleri', languageLabel: 'Dil', startWithWindows: 'Sistem ile başlat', closeBehavior: 'Kapanışta', autoUpdate: 'Otomatik güncellemeler', confirmLinks: 'Harici bağlantıları onayla', actions: 'Eylemler', checkUpdate: 'Güncellemeleri denetle', save: 'Kaydet', closeAction: 'Kapat' });
I18N['1029'] = Object.assign({}, EN_BASE, { settings: 'Nastavení', playOnline: 'Hrát online', playOffline: 'Hrát offline', refresh: 'Obnovit', online: 'Online', offline: 'Offline', account: 'Účet', launcher: 'Launcher', community: 'Komunita', helpPages: 'Nápověda a stránky', session: 'Stav relace', openSettings: 'Otevřít nastavení', closeTitle: 'Zavřít launcher?', closeCancel: 'Zrušit', closeBackground: 'Ponechat na pozadí', closeExit: 'Zavřít úplně', settingsTitle: 'Možnosti launcheru', languageLabel: 'Jazyk', startWithWindows: 'Spouštět se systémem', closeBehavior: 'Při zavření', autoUpdate: 'Automatické aktualizace', confirmLinks: 'Potvrzovat externí odkazy', actions: 'Akce', checkUpdate: 'Zkontrolovat aktualizace', save: 'Uložit', closeAction: 'Zavřít' });
I18N['1038'] = Object.assign({}, EN_BASE, { settings: 'Beállítások', playOnline: 'Játék online', playOffline: 'Játék offline', refresh: 'Frissítés', online: 'Online', offline: 'Offline', account: 'Fiók', launcher: 'Launcher', community: 'Közösség', helpPages: 'Súgó és oldalak', session: 'Munkamenet állapota', openSettings: 'Beállítások megnyitása', closeTitle: 'Bezárja a launchcert?', closeCancel: 'Mégse', closeBackground: 'Háttérben tartás', closeExit: 'Teljes bezárás', settingsTitle: 'Launcher beállításai', languageLabel: 'Nyelv', startWithWindows: 'Indítás a rendszerrel', closeBehavior: 'Bezáráskor', autoUpdate: 'Automatikus frissítések', confirmLinks: 'Külső hivatkozások megerősítése', actions: 'Műveletek', checkUpdate: 'Frissítések keresése', save: 'Mentés', closeAction: 'Bezárás' });
I18N['1053'] = Object.assign({}, EN_BASE, { settings: 'Inställningar', playOnline: 'Spela online', playOffline: 'Spela offline', refresh: 'Uppdatera', online: 'Online', offline: 'Offline', account: 'Konto', launcher: 'Launcher', community: 'Gemenskap', helpPages: 'Hjälp och sidor', session: 'Sessionsstatus', openSettings: 'Öppna inställningar', closeTitle: 'Stäng launchern?', closeCancel: 'Avbryt', closeBackground: 'Behåll i bakgrunden', closeExit: 'Stäng helt', settingsTitle: 'Launcheralternativ', languageLabel: 'Språk', startWithWindows: 'Starta med systemet', closeBehavior: 'Vid stängning', autoUpdate: 'Automatiska uppdateringar', confirmLinks: 'Bekräfta externa länkar', actions: 'Åtgärder', checkUpdate: 'Sök efter uppdateringar', save: 'Spara', closeAction: 'Stäng' });
I18N['2052'] = Object.assign({}, EN_BASE, { settings: '设置', playOnline: '在线游玩', playOffline: '离线游玩', refresh: '刷新', online: '在线', offline: '离线', account: '账户', launcher: '启动器', community: '社区', helpPages: '帮助与页面', session: '会话状态', openSettings: '打开设置', closeTitle: '关闭启动器？', closeCancel: '取消', closeBackground: '保留在后台', closeExit: '完全关闭', settingsTitle: '启动器选项', languageLabel: '语言', startWithWindows: '随系统启动', closeBehavior: '关闭时', autoUpdate: '自动更新', confirmLinks: '确认外部链接', actions: '操作', checkUpdate: '检查更新', save: '保存', closeAction: '关闭' });
I18N['1028'] = Object.assign({}, EN_BASE, { settings: '設定', playOnline: '線上遊玩', playOffline: '離線遊玩', refresh: '重新整理', online: '線上', offline: '離線', account: '帳戶', launcher: '啟動器', community: '社群', helpPages: '說明與頁面', session: '工作階段狀態', openSettings: '開啟設定', closeTitle: '關閉啟動器？', closeCancel: '取消', closeBackground: '保留在背景', closeExit: '完全關閉', settingsTitle: '啟動器選項', languageLabel: '語言', startWithWindows: '隨系統啟動', closeBehavior: '關閉時', autoUpdate: '自動更新', confirmLinks: '確認外部連結', actions: '動作', checkUpdate: '檢查更新', save: '儲存', closeAction: '關閉' });
I18N['1046'] = Object.assign({}, EN_BASE, { settings: 'Configurações', playOnline: 'Jogar online', playOffline: 'Jogar offline', refresh: 'Atualizar', online: 'Online', offline: 'Offline', account: 'Conta', launcher: 'Launcher', community: 'Comunidade', helpPages: 'Ajuda e páginas', session: 'Status da sessão', openSettings: 'Abrir configurações', closeTitle: 'Fechar o launcher?', closeCancel: 'Cancelar', closeBackground: 'Manter em segundo plano', closeExit: 'Fechar completamente', settingsTitle: 'Opções do launcher', languageLabel: 'Idioma', startWithWindows: 'Iniciar com o sistema', closeBehavior: 'Ao fechar', autoUpdate: 'Atualizações automáticas', confirmLinks: 'Confirmar links externos', actions: 'Ações', checkUpdate: 'Verificar atualizações', save: 'Salvar', closeAction: 'Fechar' });
I18N['1051'] = Object.assign({}, EN_BASE, { settings: 'Настройки', playOnline: 'Играть онлайн', playOffline: 'Играть офлайн', refresh: 'Обновить', online: 'Онлайн', offline: 'Офлайн', account: 'Аккаунт', launcher: 'Лаунчер', community: 'Сообщество', helpPages: 'Помощь и страницы', session: 'Состояние сеанса', openSettings: 'Открыть настройки', closeTitle: 'Закрыть лаунчер?', closeCancel: 'Отмена', closeBackground: 'Оставить в фоне', closeExit: 'Закрыть полностью', settingsTitle: 'Параметры лаунчера', languageLabel: 'Язык', startWithWindows: 'Запускать с системой', closeBehavior: 'При закрытии', autoUpdate: 'Автообновления', confirmLinks: 'Подтверждать внешние ссылки', actions: 'Действия', checkUpdate: 'Проверить обновления', save: 'Сохранить', closeAction: 'Закрыть' });
I18N['1041'] = Object.assign({}, EN_BASE, { settings: '設定', playOnline: 'オンラインでプレイ', playOffline: 'オフラインでプレイ', refresh: '更新', online: 'オンライン', offline: 'オフライン', account: 'アカウント', launcher: 'ランチャー', community: 'コミュニティ', helpPages: 'ヘルプとページ', session: 'セッション状態', openSettings: '設定を開く', closeTitle: 'ランチャーを閉じますか？', closeCancel: 'キャンセル', closeBackground: 'バックグラウンドで保持', closeExit: '完全に閉じる', settingsTitle: 'ランチャー設定', languageLabel: '言語', startWithWindows: 'システムと同時に起動', closeBehavior: '閉じるとき', autoUpdate: '自動更新', confirmLinks: '外部リンクを確認', actions: '操作', checkUpdate: 'アップデートを確認', save: '保存', closeAction: '閉じる' });
I18N['1050'] = Object.assign({}, EN_BASE, { settings: '설정', playOnline: '온라인 플레이', playOffline: '오프라인 플레이', refresh: '새로 고침', online: '온라인', offline: '오프라인', account: '계정', launcher: '런처', community: '커뮤니티', helpPages: '도움말 및 페이지', session: '세션 상태', openSettings: '설정 열기', closeTitle: '런처를 닫으시겠습니까?', closeCancel: '취소', closeBackground: '백그라운드에 유지', closeExit: '완전히 닫기', settingsTitle: '런처 옵션', languageLabel: '언어', startWithWindows: '시스템 시작 시 실행', closeBehavior: '닫을 때', autoUpdate: '자동 업데이트', confirmLinks: '외부 링크 확인', actions: '작업', checkUpdate: '업데이트 확인', save: '저장', closeAction: '닫기' });

function htmlLanguage(code) {
  const normalized = normalizeLanguage(code);
  return normalized === '1034' ? 'es' : normalized === '1033' ? 'en' : normalized === '2052' ? 'zh-CN' : normalized === '1028' ? 'zh-TW' : normalized === '1046' ? 'pt-BR' : normalized === '1051' ? 'ru' : normalized === '1041' ? 'ja' : normalized === '1050' ? 'ko' : normalized === '1036' ? 'fr' : normalized === '1031' ? 'de' : normalized === '1040' ? 'it' : normalized === '1043' ? 'nl' : normalized === '1045' ? 'pl' : normalized === '1025' ? 'ar' : normalized === '1055' ? 'tr' : normalized === '1029' ? 'cs' : normalized === '1038' ? 'hu' : normalized === '1053' ? 'sv' : 'en';
}

function vipEnabledPref() {
  return localStorage.getItem('launcher_vip_enabled') !== '0';
}
function tr(key) {  const lang = normalizeLanguage(state.settings?.language);
  return I18N[lang]?.[key] || I18N['1033']?.[key] || key;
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
  updateLanguagePicker(state.settings?.language || '1034');
}

function applyLanguage(language) {
  const normalized = normalizeLanguage(language);
  state.settings = { ...(state.settings || {}), language: normalized };
  document.documentElement.lang = htmlLanguage(normalized);
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    const key = element.getAttribute('data-i18n');
    if (key) element.textContent = tr(key);
  });
  updateLanguagePicker(normalized);
  renderNotificationLabels();
  renderInstallInfo();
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
  state.pendingLanguage = normalized;
  updateLanguagePicker(normalized);
  $('language-restart-modal')?.classList.remove('hidden');
}

const TUTORIAL = [
  {
    icon: '✦',
    kicker: 'BIENVENIDO A MUZICMANIA',
    title: 'Tu nuevo punto de partida',
    text: 'Este launcher comprueba actualizaciones, valida tu cuenta y te deja elegir cómo entrar a MuzicMania. Todo empieza aquí.',
  },
  {
    icon: '◈',
    kicker: 'HUB PRE-GAME',
    title: 'Todo en un solo lugar',
    text: 'Desde el hub puedes jugar online, iniciar el modo offline, abrir tu cuenta, cambiar ajustes y acceder a soporte, comunidad y páginas oficiales.',
  },
  {
    icon: '◉',
    kicker: 'ONLINE / OFFLINE',
    title: 'Juega incluso sin conexión',
    text: 'Si no hay internet, el hub sigue disponible con una cuenta local de invitado y las pistas offline. Cuando vuelvas a conectarte podrás reiniciar el launcher para usar tu cuenta CISZU ID.',
  },
  {
    icon: '◇',
    kicker: 'CISZU ID',
    title: 'Una cuenta, todo tu progreso',
    text: 'Inicia sesión con CISZU ID para guardar tu progreso y ajustes. Si ya tienes sesión, el launcher la recordará la próxima vez.',
  },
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
  toast('No se pudo abrir el juego online. Revisa tu conexión e inténtalo de nuevo.', 'error');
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
    toast('URL copiada', 'success');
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
  show('view-offline-game');
}

function setBar(id, value) {
  const bar = $(id);
  if (bar) bar.style.width = `${Math.max(0, Math.min(100, value))}%`;
}

function setText(id, value) {
  const element = $(id);
  if (element) element.textContent = value;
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
  setText('splash-status', 'LEYENDO CONFIGURACIÓN...');
  setBar('splash-bar', 14);
  setPct('splash-pct', 14);

  try {
    state.boot = await invoke('launcher_boot');
    state.settings = await invoke('get_settings');
    state.session = state.boot?.session || null;
    applyTheme(state.settings?.theme || 'dark');
    applySeasonalDecorations();
    if (!state.settings?.language) {
      state.settings = { ...(state.settings || {}), language: navigator.language.startsWith('es') ? '1034' : '1033' };
    }
    applyLanguage(state.settings.language);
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
      if (!state.session || !state.session.guest) {
        state.session = await invoke('launcher_guest').catch(() => null);
      }
      await showHub();
      return;
    }
  } catch (error) {
    setText('splash-status', 'ERROR DE INICIALIZACIÓN');
    setText('splash-note', 'No se pudo leer la configuración local. Revisa la instalación.');
    setBar('splash-bar', 100);
    setPct('splash-pct', 100);
    toast(`Launcher: ${error}`, 'error');
    return;
  }

  // Los servidores de actualizaciones son independientes del servicio de
  // juego: comprobar actualizaciones ANTES de decidir si el hub va offline.
  setText('splash-status', 'VERIFICANDO ACTUALIZACIONES...');
  setBar('splash-bar', 28);
  setPct('splash-pct', 28);

  const shouldContinue = await runUpdateFlow(true);
  if (!shouldContinue) return;

  setText('splash-status', 'PREPARANDO EL HUB...');
  setBar('splash-bar', 76);
  setPct('splash-pct', 76);
  await afterInitialization();
}

function resetUpdateUi() {
  state.updateFailed = false;
  setText('update-skip', tr('updateStay') || 'Quedarme en esta versión');
  ['update-policy', 'update-version-list', 'update-block-reason', 'update-stay', 'update-switch-release',
    'update-nearest', 'update-latest', 'update-choose', 'update-install', 'update-retry', 'update-skip']
    .forEach((id) => $(id)?.classList.add('hidden'));
  setText('update-title', 'Buscando actualizaciones');
  setText('update-desc', 'MuzicMania comprueba la política de versiones antes de abrir el hub.');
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
  if (reason === 'security') return 'Bloqueo de seguridad: esta versión tiene una vulnerabilidad conocida.';
  if (reason === 'integrity') return 'Bloqueo de integridad: esta build no coincide con la versión oficial.';
  return 'Bloqueo de soporte: esta versión ya no recibe mantenimiento.';
}

function renderPolicyPanel(info, options = []) {
  const panel = $('update-policy');
  if (!panel) return;
  panel.classList.remove('hidden');
  setText('update-channel-badge', String(info.channel || 'beta').toUpperCase());
  setText('update-policy-source', `Política ${info.policyVersion || '?'} · ${info.policySource || 'local'}${info.stale ? ' · caché' : ''}`);
  const range = options.length
    ? `${options[0].version} → ${options[options.length - 1].version} · ${options.length} versión${options.length === 1 ? '' : 'es'}`
    : (info.releaseAvailable ? `Release ${info.releaseVersion} disponible` : 'Sin versiones compatibles');
  setText('update-range', range);

  const reason = $('update-block-reason');
  if (reason) {
    const text = info.mandatory
      ? `${policyReasonText(info)} ${info.message || ''}`.trim()
      : (info.error ? `No se pudo verificar la política online: ${info.error}. Se usó ${info.policySource || 'la copia local'}.` : '');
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
    stay.textContent = info.releaseAvailable ? 'Seguir en beta' : 'Quedarme en esta versión';
  }
  if (switchButton) switchButton.classList.toggle('hidden', !(info.releaseAvailable && !info.autoSwitchRelease));
  const duplicateVersion = Boolean(nearest && latest && nearest.version === latest.version);
  if (nearestButton) {
    nearestButton.classList.toggle('hidden', !nearest || Boolean(info.releaseAvailable && !info.autoSwitchRelease));
    nearestButton.classList.toggle('primary', !latest || duplicateVersion);
    if (nearest) nearestButton.textContent = `Actualizar a ${nearest.version}`;
  }
  if (latestButton) {
    latestButton.classList.toggle('hidden', !latest || duplicateVersion || Boolean(info.releaseAvailable && !info.autoSwitchRelease));
    latestButton.classList.toggle('primary', Boolean(latest && !duplicateVersion));
    if (latest) latestButton.textContent = `Actualizar a ${latest.version}`;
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
    const label = document.createElement('span');
    label.className = 'update-version-label';
    label.textContent = `${option.version} · ${String(option.channel).toUpperCase()} · ${option.gameVersion || ''}`;
    const action = document.createElement('span');
    action.className = 'update-version-action';
    action.textContent = 'Elegir';
    button.append(label, action);
    list.appendChild(button);
  });
}

function showUpdateError(info) {
  state.updateFailed = true;
  const blocked = Boolean(info?.mandatory);
  setText('update-title', blocked ? 'Actualización obligatoria' : 'No se pudo comprobar la actualización');
  setText('update-desc', blocked
    ? 'Esta instalación no puede abrir el hub ni jugar hasta actualizarse.'
    : 'Puedes reintentar, abrir la página oficial de descargas o continuar sin comprobar.');
  setText('update-note', info?.message || info?.error || 'Error de red');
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
  setText('update-title', `Actualización ${option.version}`);
  setText('update-desc', `Preparando ${bytes(option.size)} desde ${info.current}.`);
  setText('update-note', info.mandatory
    ? 'La actualización es obligatoria; al terminar, el launcher se reiniciará.'
    : 'La descarga se reanudará automáticamente si falla la red.');
  $('update-spinner')?.classList.remove('hidden');
  $('update-notes')?.classList.remove('hidden');
  setText('update-notes', option.changelogUrl || 'Notas de la versión disponibles en GitHub.');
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
    setText('update-title', 'Error al descargar');
    setText('update-desc', 'La descarga no pudo iniciarse. Reintenta o continúa en modo offline.');
    setText('update-note', String(error));
    $('update-retry')?.classList.remove('hidden');
    $('update-skip')?.classList.toggle('hidden', Boolean(info.mandatory));
    if (!info.mandatory) setUpdateSkipLabel(tr('updateContinueOffline') || 'Continuar en modo offline');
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
  const skip = $('update-skip');
  if (skip) skip.textContent = label;
}

async function continueAfterUpdateCheck() {
  if (state.updateFromBoot) {
    if (!state.onlineResolved) {
      setText('splash-status', 'VERIFICANDO CONEXIÓN...');
      setBar('splash-bar', 62);
      setPct('splash-pct', 62);
      state.online = await checkOnline();
      state.onlineResolved = true;
    }
    await afterInitialization();
  } else {
    showHub();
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
    setText('update-desc', 'No se pudo comprobar la actualización. Reintentando…');
    setText('update-note', `Intento ${attempt + 1} de 3`);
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
    setText('update-title', 'Instalador incompatible');
    setText('update-desc', info.platformError);
    setText('update-note', 'Descarga el setup oficial para tu sistema o contacta a soporte.');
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
    setText('update-title', 'Actualización obligatoria');
    setText('update-desc', 'No puedes abrir el hub ni jugar hasta instalar una versión segura y compatible.');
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
    setText('update-title', 'Hay una versión release');
    setText('update-desc', `Estás en beta ${info.current}; existe release ${info.releaseVersion}.`);
    setText('update-note', 'Puedes seguir en beta o cambiar a release. La elección se recuerda.');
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
    setText('update-title', 'Sin comprobar actualizaciones');
    setText('update-desc', 'No se pudo consultar el servidor de actualizaciones. Continuando en modo offline con la versión instalada.');
    setText('update-note', info.error || 'Error de red');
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
    setText('update-title', info.error ? 'Actualizado (política local)' : 'MuzicMania está actualizado');
    setText('update-desc', `Versión instalada: ${info.current}. No hay actualizaciones pendientes.`);
    setText('update-note', info.error || '');
    setBar('update-bar', 100);
    setPct('update-pct', 100);
    $('update-spinner')?.classList.add('hidden');
    await sleep(700);
    await continueAfterUpdateCheck();
    return false;
  }

  setText('update-title', 'Actualización disponible');
  setText('update-desc', `Versión instalada ${info.current}. Hay ${info.rangeTotal} versión${info.rangeTotal === 1 ? '' : 'es'} compatible${info.rangeTotal === 1 ? '' : 's'}.`);
  setText('update-note', 'Elige quedarte o actualizar. Nada se instala hasta que lo confirmes.');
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
    setText('update-desc', `Descargando actualización… ${bytes(downloaded)}${total ? ` / ${bytes(total)}` : ''}`);
    if (status.state === 'ready') {
      setBar('update-bar', 100);
      setPct('update-pct', 100);
      setText('update-title', 'Actualización lista');
      setText('update-desc', 'Cierra el launcher y aplica la actualización. El sistema puede pedir permisos de administrador.');
      setText(
        'update-note',
        status.cached
          ? 'El paquete ya estaba descargado; se reutiliza sin volver a bajarlo.'
          : 'Se descargó de forma segura desde el CDN oficial o GitHub Releases.',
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
          setText('update-title', 'Error al instalar');
          setText('update-desc', 'No se pudo abrir el instalador. Usa la descarga oficial.');
          setText('update-note', String(error));
          $('update-retry')?.classList.remove('hidden');
        });
      }
      return;
    }
    if (status.state === 'error') {
      state.updateFailed = true;
      setText('update-title', 'Error al descargar');
      setText('update-desc', 'La descarga se interrumpió. Reintenta o continúa en modo offline; no se entrará en online sin actualizar.');
      setText('update-note', status.error || 'Error de red');
      setBar('update-bar', 100);
      setPct('update-pct', 100);
      $('update-spinner')?.classList.add('hidden');
      $('update-skip')?.classList.remove('hidden');
      setUpdateSkipLabel(tr('updateContinueOffline') || 'Continuar en modo offline');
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
  if (!state.online || state.forcedOffline) {
    if (!state.session) {
      state.session = await invoke('launcher_guest').catch(() => null);
    }
    showHub();
    return;
  }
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
  setText('tutorial-kicker', step.kicker);
  setText('tutorial-title', step.title);
  setText('tutorial-text', step.text);
  const dots = $('tutorial-dots');
  if (dots) {
    dots.innerHTML = '';
    TUTORIAL.forEach((_, index) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = index === state.tutorialIndex ? 'active' : '';
      dot.setAttribute('aria-label', `Paso ${index + 1}`);
      dot.addEventListener('click', () => {
        state.tutorialIndex = index;
        renderTutorial();
      });
      dots.appendChild(dot);
    });
  }
  $('tutorial-back')?.classList.toggle('hidden', state.tutorialIndex === 0);
  $('tutorial-next').textContent = state.tutorialIndex === TUTORIAL.length - 1 ? 'Entrar al hub' : 'Continuar';
}

async function finishTutorial() {
  await invoke('launcher_mark_tutorial_done').catch(() => {});
  if (state.boot) state.boot.tutorial_done = true;
  await afterTutorial();
}

function showLogin() {
  invoke('launcher_show_small').catch(() => {});
  stopLoginPoll();
  show('view-login');
  const chip = $('login-online-chip');
  if (chip) {
    chip.textContent = state.online ? 'Servicio disponible' : 'Sin conexión';
    chip.className = `login-chip ${state.online ? 'online' : 'offline'}`;
  }
  setText('login-status', state.online
    ? 'Escribe tu correo y contraseña de CISZU ID. Si el servicio falla, el aviso se pondrá en rojo.'
    : 'No hay conexión. Puedes continuar como invitado local o reintentar desde el hub.');
  $('login-open')?.toggleAttribute('disabled', !state.online);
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
      setText('login-status', 'No se pudo completar el login. Cierra la ventana de CISZU ID e inténtalo de nuevo, o continúa como invitado.');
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
    : tr('sessionCiszu').replace('{username}', session?.username || (state.settings?.language === 'en' ? 'user' : 'usuario')));
  setAvatar(session);

  $('account-login')?.classList.toggle('hidden', !isGuest || !online);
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

function closeSettings() {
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
  try {
    await invoke('update_settings', { settings: state.settings });
  } catch (error) {
    toast(`No se pudieron guardar los ajustes: ${error}`, 'error');
  }
}

async function logout() {
  await invoke('launcher_logout').catch(() => {});
  state.session = null;
  if (!state.online || state.forcedOffline) {
    state.session = await invoke('launcher_guest').catch(() => null);
    showHub();
    return;
  }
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
    setText('titlebar-mode-label', launcherMode === 'web' ? 'JUEGO' : 'WEB');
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
      invoke('launcher_toggle_maximize').catch(() => {});
      break;
    case 'notifications':
      if (state.notifOpen) closeNotifications();
      else openNotifications();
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
  { version: '2.6.44', date: '27 dic 2026', title: 'Modal de perfil y páginas embebidas', description: 'El modal de perfil y las páginas embebidas se abren dentro del hub sin salir del juego, con cabecera, botón de cierre, fondo atenuado y tecla Escape.', types: ['ui', 'fix'] },
  { version: '2.6.43', date: '27 dic 2026', title: 'Logo de temporada, login y juego online en Linux', description: 'El logotipo cambia color y degradado según la temporada, la página de retorno muestra el isotipo real y se corrige la doble ventana del juego online en Linux.', types: ['fix', 'ui'] },
  { version: '2.6.42', date: '27 dic 2026', title: 'Isotipos de temporada y paquetes Linux', description: 'Isotipos de temporada en el launcher, changelog 2.6.42 y paquetes nativos RPM/DEB para Linux.', types: ['add', 'ui', 'build'] },
  { version: '2.6.14', date: '11 dic 2026', title: 'Acceso externo y botones de marca', description: 'Google y GitHub separados, OAuth en el navegador del sistema con vuelta automática, ojo de contraseña y botones visibles.', types: ['fix', 'ui', 'sec'] },
  { version: '2.6.13', date: '11 dic 2026', title: 'Instalador estable y reintento del updater', description: 'El hub del instalador ya no se cierra solo y el reintento del updater funciona sin errores.', types: ['fix'] },
  { version: '2.6.12', date: '11 dic 2026', title: 'Updater más claro y acceso staff', description: 'Botón principal en la versión más nueva, opciones como botones, cierre en rojo y diagnóstico staff sin repetir el step-up.', types: ['fix', 'ux'] },
  { version: '2.6.11', date: '9 dic 2026', title: 'Acceso con Google y GitHub', description: 'Login OAuth desde el launcher con vuelta automática de la sesión al hub.', types: ['add', 'sec'] },
  { version: '2.6.10', date: '9 dic 2026', title: 'VIP automático y sesión real en el juego', description: 'VIP de staff/VIP al iniciar sesión online, identidad real en el juego y desactivación desde el hub.', types: ['add', 'fix', 'sec'] },
  { version: '2.6.3', date: '7 dic 2026', title: 'Login directo y actualizador con reapertura', description: 'CISZU ID sin webview, instalador con progreso y reapertura, logs copiables.', types: ['fix', 'sec'] },
  { version: '2.6.2', date: '7 dic 2026', title: 'Instalador oscuro y login corregido', description: 'Tema oscuro por defecto con botón, modo claro legible y login sin zoom heredado.', types: ['fix', 'ui'] },
  { version: '2.6.1', date: '7 dic 2026', title: 'Actualizador y acceso online', description: 'Un solo botón de update, instalación silenciosa con recuperación y login obligatorio para online.', types: ['fix', 'ux'] },
  { version: '2.6.0', date: '6 dic 2026', title: 'Mantenimiento, seguridad y paridad total', description: 'Dependencias auditadas, Windows y Linux en 2.6.0, manifiesto firmado y changelog al día.', types: ['sec', 'fix', 'build'] },
  { version: '2.5.2', date: '28 nov 2026', title: 'Changelog real, configuración y editor', description: 'Changelog conectado a la web, configuración por pestañas, nombres locales y editor con flechas.', types: ['add', 'ui', 'fix'] },
  { version: '2.5.1', date: '27 nov 2026', title: 'Splash animado, hub centrado y paridad offline', description: 'Isotipo y logotipo animados, hub centrado, changelog real y motor local alineado con /play.', types: ['ui', 'add', 'fix'] },
  { version: '2.5.0', date: '27 nov 2026', title: 'Cuenta, tema claro y notificaciones', description: 'Invitados persistentes, menú de cuenta, tema claro y bandeja de notificaciones con logs.', types: ['add', 'ui', 'sec'] },
  { version: '2.4.2', date: '26 nov 2026', title: 'Modo offline, editor y 1v1 local', description: 'Shell offline con niveles locales, editor y duelo 1 vs 1 en el mismo equipo.', types: ['add', 'ui'] },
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
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.015);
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

function renderChangelogItems(host, items, limit) {
  host.innerHTML = '';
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
    title.textContent = entry.title || 'Actualización';
    const version = document.createElement('small');
    version.textContent = `${entry.version || ''} · ${entry.date || ''}`.trim();
    top.append(title, version);
    const description = document.createElement('span');
    description.className = 'changelog-desc';
    description.textContent = entry.description || '';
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
  const spanish = normalizeLanguage(state.settings?.language) === '1034';
  if (diff < 60000) return spanish ? 'ahora' : 'now';
  if (diff < 3600000) {
    const minutes = Math.floor(diff / 60000);
    return spanish ? `hace ${minutes} min` : `${minutes} min ago`;
  }
  if (diff < 86400000) {
    const hours = Math.floor(diff / 3600000);
    return spanish ? `hace ${hours} h` : `${hours} h ago`;
  }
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
    social: 'Social',
    friend: 'Amistad',
    support: 'Soporte',
    commerce: 'Compras',
    security: 'Seguridad',
    system: 'Sistema',
    achievement: 'Logros',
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
  if (!window.confirm('Se borrarán todos los mensajes para siempre. ¿Continuar?')) return;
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
    setText('notif-detail-time', date.toLocaleString(normalizeLanguage(state.settings?.language) === '1034' ? 'es' : 'en', { dateStyle: 'medium', timeStyle: 'short' }));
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
      social: 'Social',
      friend: 'Amistad',
      support: 'Soporte',
      commerce: 'Compras',
      security: 'Seguridad',
      system: 'Sistema',
      achievement: 'Logros',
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

  const MFA_LABELS = {
    webauthn: 'Passkey / llave USB',
    totp: 'App autenticadora',
    email: 'Código por email',
    sms: 'Código por SMS',
    recovery: 'Código de recuperación',
  };

  function renderMfa(result) {
    state.mfa = result;
    state.mfaMethod = null;
    state.mfaChallenge = '';
    $('login-fields').style.display = 'none';
    $('login-mfa').style.display = 'block';
    setText(
      'login-mfa-hint',
      result.email_hint ? `Cuenta ${result.email_hint}. Elige un método.` : 'Elige cómo confirmar que eres tú.',
    );
    const box = $('login-mfa-methods');
    box.innerHTML = '';
    const factors = Array.isArray(result.factors) ? result.factors : [];
    for (const factor of factors) {
      if (factor.type === 'webauthn') continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost wide';
      btn.textContent = MFA_LABELS[factor.type] || factor.type;
      btn.addEventListener('click', () => selectMfa(factor.type));
      box.appendChild(btn);
    }
    const recovery = document.createElement('button');
    recovery.type = 'button';
    recovery.className = 'btn ghost wide';
    recovery.textContent = MFA_LABELS.recovery;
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
      setText('login-mfa-status', 'Enviando el código…');
      try {
        const sent = await invoke('launcher_mfa_start', { ticket: state.mfa.ticket, method });
        state.mfaChallenge = sent?.challengeId || '';
        setText('login-mfa-status', sent?.hint ? `Código enviado a ${sent.hint}.` : 'Código enviado.');
        send.disabled = false;
      } catch (error) {
        setText('login-mfa-status', String(error || 'No se pudo enviar el código.'));
      }
    }
    $('login-mfa-code').focus();
  }

  async function verifyMfa() {
    const code = $('login-mfa-code')?.value.trim() || '';
    if (!state.mfa || !state.mfaMethod) return;
    if (code.replace(/\D/g, '').length < 6) {
      setText('login-mfa-status', 'Escribe el código completo.');
      return;
    }
    setText('login-mfa-status', 'Verificando…');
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
        openStaffModal(result.error === 'invalid_staff_code' ? 'La clave no es válida, ya se usó o caducó.' : '');
        $('login-mfa-verify').disabled = false;
        return;
      }
      state.session = result.session;
      state.mfa = null;
      setText('login-status', 'Sesión iniciada. Abriendo el hub…');
      showHub();
    } catch (error) {
      const raw = String(error || '');
      if (raw.includes('staff_guard_required') || raw.includes('invalid_staff_code')) {
        openStaffModal(raw.includes('invalid_staff_code') ? 'La clave no es válida, ya se usó o caducó.' : '');
      } else {
        setText('login-mfa-status', raw.replace(/^Error:\s*/, '') || 'Código incorrecto.');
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
      state.pendingAccessToken
        ? 'La verificación en dos pasos se completó. Falta la credencial staff para terminar.'
        : 'Esta cuenta es staff. Introduce la clave ELEV- de un solo uso que te entregó otro miembro del staff.',
    );
  }

  function closeStaffModal() {
    const modal = $('login-staff-modal');
    if (modal) modal.style.display = 'none';
  }

  async function submitStaffModal() {
    const code = $('login-staff-modal-input')?.value.trim() || '';
    if (!code) {
      setText('login-staff-modal-status', 'Escribe la credencial.');
      return;
    }
    const confirm = $('login-staff-modal-confirm');
    if (confirm) confirm.disabled = true;
    setText('login-staff-modal-status', 'Validando…');
    try {
      if (state.pendingAccessToken) {
        const result = await invoke('launcher_complete', {
          accessToken: state.pendingAccessToken,
          staffCode: code,
          remember: $('login-remember')?.checked !== false,
        });
        if (result?.status === 'staff_guard_required') {
          setText('login-staff-modal-status', 'La clave no es válida, ya se usó o caducó.');
          if (confirm) confirm.disabled = false;
          return;
        }
        state.session = result.session;
        state.pendingAccessToken = null;
        closeStaffModal();
        setText('login-status', 'Sesión iniciada. Abriendo el hub…');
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
        setText('login-status', 'Verificación en dos pasos pendiente.');
        return;
      }
      state.session = result.session;
      closeStaffModal();
      setText('login-status', 'Sesión iniciada. Abriendo el hub…');
      showHub();
    } catch (error) {
      const raw = String(error || '');
      setText(
        'login-staff-modal-status',
        raw.includes('invalid_staff_code')
          ? 'La clave no es válida, ya se usó o caducó.'
          : raw.replace(/^Error:\s*/, '') || 'No se pudo validar la credencial.',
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
    setText('login-status', 'Operación cancelada. Puedes intentarlo de nuevo o entrar como invitado.');
    $('login-open').disabled = false;
  });

  $('login-open')?.addEventListener('click', async () => {
    if (!state.online) {
      toast('Sin conexión: inicia el launcher en modo online para usar CISZU ID.', 'error');
      return;
    }
    const email = $('login-email')?.value.trim() || '';
    const password = $('login-password')?.value || '';
    const staffCode = '';
    state.loginCredentials = { email, password };
    if (!email || !password) {
      setText('login-status', 'Escribe tu correo y contraseña de CISZU ID.');
      return;
    }
    setText('login-status', 'Conectando con CISZU ID…');
    $('login-open').disabled = true;
    $('login-online-chip').className = 'login-chip';
    try {
      const result = await invoke('launcher_login', { email, password, staffCode, remember: $('login-remember')?.checked !== false });
      if (result?.status === 'mfa') {
        renderMfa(result);
        setText('login-status', 'Verificación en dos pasos pendiente.');
        $('login-open').disabled = false;
        return;
      }
      state.session = result.session;
      setText('login-status', 'Sesión iniciada. Abriendo el hub…');
      showHub();
    } catch (error) {
      const raw = String(error || '');
      const chip = $('login-online-chip');
      if (raw.includes('staff_guard_required')) {
        if (chip) {
          chip.textContent = 'Credencial staff requerida';
          chip.className = 'login-chip offline';
        }
        openStaffModal();
      } else if (raw.includes('invalid_staff_code')) {
        if (chip) {
          chip.textContent = 'Clave staff inválida';
          chip.className = 'login-chip offline';
        }
        openStaffModal('La clave no es válida, ya se usó o caducó. Pide otra al staff.');
      } else if (raw.includes('invalid_credentials') || raw.includes('invalid_login') || raw.includes('unauthorized')) {
        if (chip) {
          chip.textContent = 'Credenciales incorrectas';
          chip.className = 'login-chip offline';
        }
        setText('login-status', 'Correo o contraseña incorrectos. Revisa tus datos, usa «Olvidé mi contraseña» o explora como invitado.');
      } else if (raw.includes('rate_limited')) {
        if (chip) {
          chip.textContent = 'Demasiados intentos';
          chip.className = 'login-chip offline';
        }
        setText('login-status', 'Demasiados intentos seguidos. Espera un minuto antes de volver a probar.');
      } else {
        if (chip) {
          chip.textContent = 'No se pudo iniciar sesión';
          chip.className = 'login-chip offline';
        }
        setText('login-status', 'No pudimos validar la sesión. Revisa tu correo y contraseña; si están bien, el servicio puede estar caído. También puedes usar Google/GitHub o entrar como invitado.');
      }
      $('login-open').disabled = false;
    }
  });

  $('login-forgot')?.addEventListener('click', () => {
    toast('Te abriremos la web para restablecer tu contraseña.', 'info');
    openExternal(`${API_BASE}/reset-password`);
  });

  async function startOAuth(provider) {
    if (!state.online) {
      toast('Sin conexión: inicia el launcher en modo online para usar CISZU ID.', 'error');
      return;
    }
    try {
      const remember = $('login-remember')?.checked !== false;
      await invoke('launcher_open_login', { provider, remember });
    } catch (error) {
      toast(String(error), 'error');
      return;
    }
    setText('login-status', 'Completa el acceso en tu navegador. Al terminar, el launcher se conectará solo.');
    const timer = setInterval(async () => {
      const session = await invoke('launcher_session').catch(() => null);
      if (session && !session.guest) {
        clearInterval(timer);
        state.session = session;
        setText('login-status', 'Sesión iniciada. Abriendo el hub…');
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
    toggle.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
    toggle.setAttribute('title', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
    toggle.querySelector('use')?.setAttribute('href', show ? '#i-eye-off' : '#i-eye');
  });

  $('login-register')?.addEventListener('click', () => {
    toast('Te abriremos la web para crear tu cuenta CISZU ID.', 'info');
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
      toast('Sesión iniciada. Abriendo el hub…', 'success');
      showHub();
    }
  }, 2500);

  $('settings-open')?.addEventListener('click', openSettings);
  $('settings-open-card')?.addEventListener('click', openSettings);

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
    $('account-menu-login')?.classList.toggle('hidden', !(online && isGuest));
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
    openHubEmbed('/settings', 'Mi cuenta');
  });
  $('account-menu-logout')?.addEventListener('click', () => { closeAccountMenu(); logout(); });
  document.querySelectorAll('#account-presence button').forEach((button) => {
    button.addEventListener('click', async (event) => {
      event.stopPropagation();
      const status = button.dataset.presence || 'active';
      try {
        await invoke('launcher_set_presence', { status });
        window.setPresenceStatus(status);
        toast(status === 'active' ? 'Estado: activo' : status === 'dnd' ? 'Estado: no molestar' : 'Estado: desconectado', 'success');
      } catch (error) {
        toast(`No se pudo cambiar el estado: ${String(error)}`, 'error');
      }
    });
  });

  $('hub-play-online')?.addEventListener('click', () => {
    window.CiszuTelemetry?.setActivity('online');
    window.CiszuTelemetry?.track('play_online', { mode: 'online' });
    invoke('launcher_log', { level: 'info', message: 'play_online_click', source: 'webview' }).catch(() => {});
    if (state.policy?.mandatory) return;
    if (!state.session || state.session.guest) {
      toast('Inicia sesión con CISZU ID para jugar online.', 'info');
      showLogin();
      return;
    }
    showOnlineLoading();
    invoke('launcher_ready', { vipEnabled: vipEnabledPref() }).catch((error) => {
      hideOnlineLoading();
      invoke('launcher_log', { level: 'error', message: `play_online_ui_error: ${String(error)}`, source: 'webview' }).catch(() => {});
      toast(`No se pudo abrir el juego: ${String(error)}`, 'error');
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
      .then(() => toast(state.boot?.platform?.os === 'windows'
        ? 'Acceso creado. Busca MuzicMania en el menú de aplicaciones.'
        : 'Acceso creado en el menú de aplicaciones.'))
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
        toast(state.settings?.language === 'en'
          ? 'No connection available. Offline mode remains active.'
          : 'No hay conexión disponible. El modo offline sigue activo.', 'error');
        return;
      }
      const session = await invoke('launcher_session').catch(() => null);
      if (session && !session.guest) {
        state.session = session;
        renderHub();
        toast(state.settings?.language === 'en'
          ? 'Connection restored. Session is active.'
          : 'Conexión restaurada. La sesión está activa.');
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
    openHubEmbed(username ? `/profile/@${encodeURIComponent(username)}` : '/login', 'Mi cuenta');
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
    state.pendingLanguage = null;
    updateLanguagePicker(state.settings?.language);
    $('language-restart-modal')?.classList.add('hidden');
  });
  $('language-restart-continue')?.addEventListener('click', async () => {
    const language = state.pendingLanguage || normalizeLanguage(state.settings?.language);
    state.pendingLanguage = null;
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
      toast(enabled
        ? (state.settings?.language === 'en' ? 'Start with system enabled.' : 'Inicio con el sistema activado.')
        : (state.settings?.language === 'en' ? 'Start with system disabled.' : 'Inicio con el sistema desactivado.'));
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
      toast('Sigue sin haber conexión. Prueba la web externa o reintenta más tarde.', 'error');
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
    const altMap = { F1: 'minimize', F2: 'hub', F3: 'maximize', F4: 'close', F5: 'notifications', F6: 'refresh', F7: 'profile', F8: 'downloads', F9: 'theme' };
    const ctrlMap = { H: 'hub', Q: 'close', N: 'notifications', M: 'minimize', X: 'maximize' };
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
    await persistSettings({
      auto_update: $('modal-auto-update')?.checked !== false,
      update_channel: $('modal-update-channel')?.value || 'beta',
      auto_switch_release: Boolean($('modal-auto-release')?.checked),
      close_confirm: closeAction !== 'background',
      close_action: closeAction,
      link_confirm: $('modal-link-confirm')?.checked !== false,
      telemetry_enabled: $('modal-telemetry')?.checked !== false,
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

























