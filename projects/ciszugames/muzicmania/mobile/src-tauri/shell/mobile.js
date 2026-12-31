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
  const SUPPORTED_LANGS = ['es-latam', 'es-es', 'en-us', 'en-uk'];

  const DEFAULT_PREFS = {
    lang: 'es-latam',
    notifications: true,
    telemetry: true,
    haptics: true,
    permissionsDone: false,
    remember: true,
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
    copyright: '© 2024-2027 Ciszu Network — Ciszuko Antony. MIT License.',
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

  /* ── i18n ───────────────────────────────────────────────────────────── */
  function normalizeLang(value) {
    const raw = String(value || '').trim().toLowerCase();
    if (raw === 'es') return 'es-latam';
    if (raw === 'en') return 'en-us';
    return SUPPORTED_LANGS.includes(raw) ? raw : 'es-latam';
  }
  function langBase(value) { return normalizeLang(value).startsWith('en') ? 'en' : 'es'; }

  const STRINGS = {
    'boot.init': { es: 'INICIALIZANDO…', en: 'INITIALIZING…' },
    'boot.note': { es: 'Preparando MuzicMania Mobile y comprobando servicios del dispositivo.', en: 'Preparing MuzicMania Mobile and checking device services.' },
    'boot.startStatus': { es: 'Iniciando MuzicMania Mobile…', en: 'Starting MuzicMania Mobile…' },
    'boot.startNote': { es: 'Leyendo configuración local.', en: 'Reading local configuration.' },
    'boot.deviceStatus': { es: 'Cargando dispositivo…', en: 'Loading device…' },
    'boot.deviceNote': { es: 'Detectando modelo, pantalla y servicios del sistema.', en: 'Detecting model, display and system services.' },
    'boot.updateStatus': { es: 'Comprobando actualización…', en: 'Checking for updates…' },
    'boot.updateNote': { es: 'Buscando una versión más reciente de la app.', en: 'Looking for a newer version of the app.' },
    'boot.sessionStatus': { es: 'Preparando sesión…', en: 'Preparing session…' },
    'boot.sessionNote': { es: 'Revisando permisos y cuenta.', en: 'Checking permissions and account.' },
    'boot.readyStatus': { es: 'Listo', en: 'Ready' },
    'boot.readyNote': { es: 'MuzicMania Mobile preparado.', en: 'MuzicMania Mobile ready.' },

    'common.back': { es: 'Volver', en: 'Back' },
    'common.close': { es: 'Cerrar', en: 'Close' },
    'common.cancel': { es: 'Cancelar', en: 'Cancel' },
    'common.confirm': { es: 'Confirmar', en: 'Confirm' },
    'common.guest': { es: 'Invitado', en: 'Guest' },
    'common.active': { es: 'activo', en: 'active' },
    'common.pending': { es: 'pendiente', en: 'pending' },
    'common.ready': { es: 'listo', en: 'ready' },

    'update.badge': { es: 'ACTUALIZACIÓN', en: 'UPDATE' },
    'update.searchingTitle': { es: 'Buscando actualizaciones', en: 'Checking for updates' },
    'update.searchingDesc': { es: 'Comprobando la última versión de MuzicMania Mobile.', en: 'Checking the latest version of MuzicMania Mobile.' },
    'update.recommendTitle': { es: 'Disponible en la tienda oficial', en: 'Available on the official store' },
    'update.recommendDesc': { es: 'Estás usando una instalación manual. Te recomendamos cambiar a la tienda para recibir actualizaciones automáticas.', en: 'You are using a manual installation. We recommend switching to the store for automatic updates.' },
    'update.migrateStore': { es: 'Cambiar a tienda', en: 'Switch to store' },
    'update.keepApk': { es: 'Mantener APK', en: 'Keep APK' },
    'update.mandatory': { es: 'Esta actualización es obligatoria para continuar.', en: 'This update is required to continue.' },
    'update.install': { es: 'Instalar y reiniciar', en: 'Install and restart' },
    'update.store': { es: 'Actualizar desde tienda', en: 'Update from store' },
    'update.browser': { es: 'Descargar APK en el navegador', en: 'Download APK in browser' },
    'update.retry': { es: 'Reintentar', en: 'Retry' },
    'update.titleDefault': { es: 'Actualización obligatoria v{version}', en: 'Required update v{version}' },
    'update.descDefault': { es: 'MuzicMania Mobile v{version} es la última versión. Instálala para seguir usando la app.', en: 'MuzicMania Mobile v{version} is the latest version. Install it to keep using the app.' },
    'update.current': { es: 'Actual: v{version}', en: 'Current: v{version}' },
    'update.latest': { es: 'Nueva: v{version}', en: 'New: v{version}' },
    'update.notesDefault': { es: 'Nueva versión de MuzicMania Mobile disponible.', en: 'New version of MuzicMania Mobile available.' },
    'update.phasePermissionTitle': { es: 'Permiso para instalar apps', en: 'Permission to install apps' },
    'update.phasePermissionDesc': { es: 'Activa «Instalar apps desconocidas» para MuzicMania en Ajustes. Al volver, la descarga continuará automáticamente.', en: 'Enable "Install unknown apps" for MuzicMania in Settings. When you return, the download will continue automatically.' },
    'update.phaseDownloadingTitle': { es: 'Descargando actualización', en: 'Downloading update' },
    'update.phaseDownloadingDesc': { es: 'La descarga está en curso. El instalador del sistema se abrirá al terminar y el APK anterior se eliminará.', en: 'The download is in progress. The system installer will open when it finishes and the previous APK will be removed.' },
    'update.phaseInstallingTitle': { es: 'Instalando actualización', en: 'Installing update' },
    'update.phaseInstallingDesc': { es: 'Confirma la instalación en el diálogo del sistema. MuzicMania se reiniciará al terminar.', en: 'Confirm the installation in the system dialog. MuzicMania will restart when done.' },
    'update.pendingTitle': { es: 'Actualización pendiente', en: 'Update pending' },
    'update.pendingFallback': { es: 'No se pudo descargar o instalar la actualización.', en: 'Could not download or install the update.' },
    'update.downloadingTitle': { es: 'Descarga en curso', en: 'Download in progress' },
    'update.downloadingResumedDesc': { es: 'La descarga continúa en segundo plano. El instalador del sistema se abrirá al terminar.', en: 'The download continues in the background. The system installer will open when it finishes.' },
    'update.preparing': { es: 'Preparando…', en: 'Preparing…' },
    'update.downloading': { es: 'Descargando…', en: 'Downloading…' },
    'update.installing': { es: 'Instalando…', en: 'Installing…' },
    'update.permissionPending': { es: 'Permiso pendiente…', en: 'Permission pending…' },
    'update.retryInstall': { es: 'Reintentar instalación', en: 'Retry installation' },
    'update.failedTitle': { es: 'No se pudo iniciar la actualización', en: 'Could not start the update' },
    'update.failedDesc': { es: 'Revisa tu conexión e inténtalo de nuevo.', en: 'Check your connection and try again.' },
    'update.couldNotStart': { es: 'No se pudo iniciar la actualización.', en: 'Could not start the update.' },
    'update.storeSearching': { es: 'Buscando actualización en la tienda…', en: 'Looking for an update in the store…' },
    'update.storeUpdatingTitle': { es: 'Actualizando desde la tienda', en: 'Updating from the store' },
    'update.storeUpdatingDesc': { es: 'La tienda está instalando la última versión. La app se reiniciará al finalizar.', en: 'The store is installing the latest version. The app will restart when finished.' },
    'update.storeOpenTitle': { es: 'Actualiza desde la tienda', en: 'Update from the store' },
    'update.storeOpenDesc': { es: 'Se abrió la ficha de la tienda. Instala la actualización y vuelve a abrir MuzicMania.', en: 'The store page has opened. Install the update and reopen MuzicMania.' },
    'update.storeOpenBtn': { es: 'Abrir tienda', en: 'Open store' },
    'update.descFromStore': { es: 'Estás instalado desde la tienda oficial. La actualización se aplicará automáticamente.', en: 'You are installed from the official store. The update will be applied automatically.' },
    'update.noPackage': { es: 'No hay un paquete disponible para tu plataforma. Contacta a soporte.', en: 'No package is available for your platform. Contact support.' },

    'perm.badge': { es: 'PERMISOS DEL SISTEMA', en: 'SYSTEM PERMISSIONS' },
    'perm.title': { es: 'Permisos de MuzicMania', en: 'MuzicMania permissions' },
    'perm.desc': { es: 'Para sincronizar avisos, logros y notificaciones con tu teléfono necesitamos estos permisos. Puedes cambiarlos luego en Ajustes del sistema.', en: 'To sync alerts, achievements and notifications with your phone we need these permissions. You can change them later in system Settings.' },
    'perm.notifications': { es: 'Notificaciones', en: 'Notifications' },
    'perm.notificationsDesc': { es: 'Logros, amigos, pedidos y avisos importantes.', en: 'Achievements, friends, requests and important alerts.' },
    'perm.controls': { es: 'Controles táctiles', en: 'Touch controls' },
    'perm.controlsDesc': { es: 'El juego se abre en modo teléfono con botones táctiles y vibración.', en: 'The game opens in phone mode with touch buttons and vibration.' },
    'perm.achievements': { es: 'Logros del dispositivo', en: 'Device achievements' },
    'perm.achievementsDesc': { es: 'Google Play Games en Android y Game Center en iOS (cuando estén configurados).', en: 'Google Play Games on Android and Game Center on iOS (when configured).' },
    'perm.allow': { es: 'Permitir y continuar', en: 'Allow and continue' },
    'perm.skip': { es: 'Ahora no', en: 'Not now' },

    'login.badge': { es: 'CISZU ID · MÓVIL', en: 'CISZU ID · MOBILE' },
    'login.title': { es: 'Entra a MuzicMania', en: 'Sign in to MuzicMania' },
    'login.desc': { es: 'Usa tu cuenta de Google desde el selector del teléfono o entra con tu CISZU ID. También puedes jugar como invitado.', en: 'Use your Google account from the phone picker or sign in with your CISZU ID. You can also play as a guest.' },
    'login.google': { es: 'Continuar con Google', en: 'Continue with Google' },
    'login.github': { es: 'Continuar con GitHub', en: 'Continue with GitHub' },
    'login.apple': { es: 'Continuar con Apple', en: 'Continue with Apple' },
    'login.orCiszu': { es: 'o con CISZU ID', en: 'or with CISZU ID' },
    'login.email': { es: 'Correo electrónico', en: 'Email address' },
    'login.emailPlaceholder': { es: 'tu@correo.com', en: 'you@email.com' },
    'login.password': { es: 'Contraseña', en: 'Password' },
    'login.staffPlaceholder': { es: 'Código ELEV- (solo staff)', en: 'ELEV- code (staff only)' },
    'login.submit': { es: 'Iniciar sesión', en: 'Sign in' },
    'login.remember': { es: 'Recordarme en este dispositivo', en: 'Remember me on this device' },
    'login.mfaTitle': { es: 'Verificación en dos pasos', en: 'Two-step verification' },
    'login.mfaCodePlaceholder': { es: 'Código de verificación', en: 'Verification code' },
    'login.sendCode': { es: 'Enviar código', en: 'Send code' },
    'login.verify': { es: 'Verificar', en: 'Verify' },
    'login.back': { es: 'Volver', en: 'Back' },
    'login.webFallback': { es: 'Iniciar sesión en el navegador', en: 'Sign in via browser' },
    'login.guest': { es: 'Jugar como invitado', en: 'Play as guest' },
    'login.createAccount': { es: 'Crear cuenta / recuperar acceso', en: 'Create account / recover access' },
    'login.help': { es: 'Ayuda y privacidad', en: 'Help and privacy' },
    'login.googleNativeLabel': { es: 'Continuar con Google (cuenta del teléfono)', en: 'Continue with Google (phone account)' },
    'login.googleHintNative': { es: 'Se abrirá el selector de cuentas de Google del teléfono.', en: 'The phone Google account picker will open.' },
    'login.googleHintBrowser': { es: 'Google y GitHub se abren en el navegador y vuelven automáticamente a la app. También puedes usar tu CISZU ID.', en: 'Google and GitHub open in the browser and return to the app automatically. You can also use your CISZU ID.' },
    'login.openingBrowser': { es: 'Abriendo {provider} en el navegador…', en: 'Opening {provider} in the browser…' },
    'login.openingGoogle': { es: 'Abriendo selector de cuentas de Google…', en: 'Opening Google account picker…' },
    'login.verifyingCiszu': { es: 'Verificando cuenta con CISZU ID…', en: 'Verifying account with CISZU ID…' },
    'login.googleError': { es: 'No se pudo completar el inicio de sesión con Google.', en: 'Could not complete Google sign-in.' },
    'login.invalidSession': { es: 'El navegador no devolvió una sesión válida.', en: 'The browser did not return a valid session.' },
    'login.stateMismatch': { es: 'La verificación de seguridad no coincide. Inténtalo de nuevo.', en: 'Security verification does not match. Please try again.' },
    'login.sessionReadError': { es: 'No se pudo leer la sesión devuelta por el navegador.', en: 'Could not read the session returned by the browser.' },
    'login.oauthErrorDefault': { es: 'No se pudo iniciar sesión en el navegador.', en: 'Could not sign in via the browser.' },
    'login.inProgress': { es: 'Iniciando…', en: 'Signing in…' },
    'login.staffRequired': { es: 'Cuenta staff: escribe tu código ELEV- e inténtalo de nuevo.', en: 'Staff account: enter your ELEV- code and try again.' },
    'login.offline': { es: 'Sin conexión con el servidor. Puedes entrar como invitado.', en: 'No connection to the server. You can continue as a guest.' },
    'login.mfaHint': { es: 'Cuenta {email}. Elige cómo confirmar que eres tú.', en: 'Account {email}. Choose how to confirm it is you.' },
    'login.mfaHintDefault': { es: 'Elige cómo confirmar que eres tú.', en: 'Choose how to confirm it is you.' },
    'login.mfaTotp': { es: 'App autenticadora', en: 'Authenticator app' },
    'login.mfaEmail': { es: 'Código por email', en: 'Email code' },
    'login.mfaSms': { es: 'Código por SMS', en: 'SMS code' },
    'login.mfaRecovery': { es: 'Código de recuperación', en: 'Recovery code' },
    'login.mfaPasskey': { es: 'Passkey / llave de seguridad', en: 'Passkey / security key' },
    'login.mfaSending': { es: 'Enviando el código…', en: 'Sending code…' },
    'login.mfaSendError': { es: 'No se pudo enviar el código.', en: 'Could not send the code.' },
    'login.mfaSentTo': { es: 'Código enviado a {hint}.', en: 'Code sent to {hint}.' },
    'login.mfaSent': { es: 'Código enviado.', en: 'Code sent.' },
    'login.mfaCodeIncomplete': { es: 'Escribe el código completo.', en: 'Enter the complete code.' },
    'login.mfaVerifying': { es: 'Verificando…', en: 'Verifying…' },
    'login.mfaWrongCode': { es: 'Código incorrecto.', en: 'Incorrect code.' },
    'login.mfaTicketExpired': { es: 'El código caducó. Vuelve a iniciar sesión.', en: 'The code expired. Please sign in again.' },
    'login.mfaStaffInvalid': { es: 'Código staff inválido.', en: 'Invalid staff code.' },
    'login.mfaStaffRequired': { es: 'Cuenta staff: escribe tu código ELEV- y vuelve a verificar.', en: 'Staff account: enter your ELEV- code and verify again.' },
    'login.mfaCompleteFailed': { es: 'No se pudo completar la verificación.', en: 'Could not complete verification.' },
    'login.passkeyUnsupported': { es: 'Este dispositivo o WebView no permite passkeys. Usa «Iniciar sesión en el navegador».', en: 'This device or WebView does not support passkeys. Use "Sign in via browser".' },
    'login.passkeyPreparing': { es: 'Preparando verificación con passkey…', en: 'Preparing passkey verification…' },
    'login.passkeyPrompt': { es: 'Usa tu passkey o llave de seguridad…', en: 'Use your passkey or security key…' },
    'login.passkeyCancelled': { es: 'Verificación con passkey cancelada.', en: 'Passkey verification cancelled.' },
    'login.passkeyFailed': { es: 'No se pudo verificar la passkey. Inténtalo de nuevo o usa el navegador.', en: 'Could not verify the passkey. Try again or use the browser.' },
    'login.passkeyOptionsFailed': { es: 'No se pudieron obtener las opciones de passkey.', en: 'Could not get passkey options.' },
    'login.passkeyOpeningWeb': { es: 'Abriendo inicio de sesión en el navegador…', en: 'Opening sign-in in the browser…' },
    'login.staffCompleteBtn': { es: 'Completar con código staff', en: 'Complete with staff code' },
    'err.invalid_credentials': { es: 'Correo o contraseña incorrectos.', en: 'Incorrect email or password.' },
    'err.rate_limited': { es: 'Demasiados intentos. Espera un momento.', en: 'Too many attempts. Please wait a moment.' },
    'err.invalid_staff_code': { es: 'Código staff inválido.', en: 'Invalid staff code.' },
    'err.staff_guard_required': { es: 'Se requiere código staff ELEV-.', en: 'ELEV- staff code required.' },
    'err.oauth_not_configured': { es: 'El acceso con ese proveedor aún no está configurado en el servidor.', en: 'That provider sign-in is not configured on the server yet.' },
    'err.google_account_unavailable': { es: 'Google rechazó la creación de la cuenta. Intenta con otro método.', en: 'Google rejected account creation. Try another method.' },
    'err.google_token_invalid': { es: 'Google rechazó el token. Inténtalo de nuevo.', en: 'Google rejected the token. Please try again.' },
    'err.account_disabled': { es: 'Esta cuenta está desactivada.', en: 'This account is disabled.' },
    'err.generic': { es: 'No se pudo iniciar sesión ({code}).', en: 'Could not sign in ({code}).' },

    'hub.checking': { es: 'Comprobando', en: 'Checking' },
    'hub.online': { es: 'Online', en: 'Online' },
    'hub.offline': { es: 'Offline', en: 'Offline' },
    'hub.notifications': { es: 'Notificaciones', en: 'Notifications' },
    'hub.settings': { es: 'Ajustes', en: 'Settings' },
    'hub.loginChip': { es: 'Iniciar sesión', en: 'Sign in' },
    'hub.heroSub': { es: 'Elige cómo quieres jugar. Al entrar se activa la pantalla completa y los controles táctiles; vuelve con el botón Atrás.', en: 'Choose how you want to play. Entering enables fullscreen and touch controls; come back with the Back button.' },
    'hub.playOnline': { es: 'JUGAR ONLINE', en: 'PLAY ONLINE' },
    'hub.playOffline': { es: 'JUGAR OFFLINE', en: 'PLAY OFFLINE' },
    'hub.offlineLabel': { es: 'SIN INTERNET · SOLO OFFLINE', en: 'NO INTERNET · OFFLINE ONLY' },
    'hub.guestLogin': { es: 'Iniciar sesión con CISZU ID', en: 'Sign in with CISZU ID' },
    'hub.achievements': { es: 'Logros', en: 'Achievements' },
    'hub.profile': { es: 'Perfil', en: 'Profile' },
    'hub.controls': { es: 'Controles', en: 'Controls' },
    'hub.deviceLabel': { es: 'Dispositivo', en: 'Device' },
    'hub.osLabel': { es: 'Sistema', en: 'System' },
    'hub.appLabel': { es: 'App', en: 'App' },
    'hub.screenLabel': { es: 'Pantalla', en: 'Display' },
    'hub.servicesLabel': { es: 'Servicios', en: 'Services' },
    'hub.signedInKicker': { es: 'SESIÓN CISZU ID · MÓVIL', en: 'CISZU ID SESSION · MOBILE' },
    'hub.guestKicker': { es: 'MODO INVITADO · MÓVIL', en: 'GUEST MODE · MOBILE' },
    'hub.welcomeSigned': { es: 'Hola, {name}. Tu sesión móvil está activa.', en: 'Hi, {name}. Your mobile session is active.' },
    'hub.welcomeGuest': { es: 'Tu launcher móvil está listo.', en: 'Your mobile launcher is ready.' },
    'hub.noteSigned': { es: 'Al jugar se abrirá el juego directo en pantalla completa. Vuelve al launcher con el botón Atrás del teléfono.', en: 'Playing opens the game directly in fullscreen. Return to the launcher with the phone Back button.' },
    'hub.noteGuest': { es: 'Estás como invitado local. Al jugar se abrirá el juego táctil directo, sin barra de ventana ni modo web.', en: 'You are a local guest. Playing opens the touch game directly, with no window bar or web mode.' },
    'hub.cardAchievementsTitle': { es: 'Logros y Play Games', en: 'Achievements & Play Games' },
    'hub.cardAchievementsCta': { es: 'Ver logros', en: 'View achievements' },
    'hub.achievementsCta': { es: 'Ver logros', en: 'View achievements' },
    'hub.achievementsNotSigned': { es: 'Inicia sesión para logros', en: 'Sign in for achievements' },
    'hub.cardControlsTitle': { es: 'Modo teléfono', en: 'Phone mode' },
    'hub.cardControlsDesc': { es: 'Controles táctiles grandes, vibración y pantalla completa. La primera vez configuras tamaño y posición de los botones.', en: 'Large touch controls, vibration and fullscreen. The first time you set button size and position.' },
    'hub.cardControlsCta': { es: 'Configurar controles', en: 'Set up controls' },
    'hub.cardReviewTitle': { es: 'Valorar MuzicMania', en: 'Rate MuzicMania' },
    'hub.cardReviewDesc': { es: '¿Te gusta el juego? Deja tu reseña en la tienda de tu teléfono cuando esté disponible.', en: 'Enjoying the game? Leave a review in your phone store when available.' },
    'hub.cardReviewCta': { es: 'Valorar app', en: 'Rate app' },
    'hub.cardCommunityTitle': { es: 'Comunidad', en: 'Community' },
    'hub.cardCommunityDesc': { es: 'Tienda, pase de temporada, eventos, soporte y noticias abren dentro de la app sin salir del navegador del sistema.', en: 'Shop, season pass, events, support and news open inside the app using the system browser.' },
    'hub.cardShop': { es: 'Tienda', en: 'Shop' },
    'hub.cardSupport': { es: 'Soporte', en: 'Support' },
    'hub.achReadyIos': { es: 'Game Center está listo: tus logros de MuzicMania se sincronizan y se muestran en tu perfil.', en: 'Game Center is ready: your MuzicMania achievements sync and appear on your profile.' },
    'hub.achReadyAndroid': { es: 'Google Play Games listo: tus logros se desbloquean y se muestran en tu perfil público.', en: 'Google Play Games ready: your achievements unlock and appear on your public profile.' },
    'hub.achPending': { es: 'Google Play Games está preparado en el código; cuando configures el App ID en Play Console se activarán los logros.', en: 'Google Play Games is ready in code; once you configure the App ID in Play Console, achievements will activate.' },
    'hub.toastLoginOnline': { es: 'Inicia sesión para jugar online. Puedes jugar offline como invitado.', en: 'Sign in to play online. You can play offline as a guest.' },
    'hub.toastOfflineOnly': { es: 'Sin conexión: solo está disponible el modo offline.', en: 'No connection: only offline mode is available.' },
    'hub.toastProfileLogin': { es: 'Inicia sesión para abrir tu perfil.', en: 'Sign in to open your profile.' },
    'hub.invalidLink': { es: 'Enlace no válido.', en: 'Invalid link.' },
    'hub.desktop': { es: 'Escritorio', en: 'Desktop' },
    'hub.phoneFooter': { es: 'Teléfono', en: 'Phone' },
    'hub.gamesReady': { es: 'Play Games: {state} · Review Play', en: 'Play Games: {state} · Play Review' },
    'hub.gamesCenter': { es: 'Game Center: {state} · Review App Store', en: 'Game Center: {state} · App Store Review' },

    'achievements.badge': { es: 'LOGROS', en: 'ACHIEVEMENTS' },
    'achievements.title': { es: 'Logros de MuzicMania', en: 'MuzicMania achievements' },
    'achievements.loading': { es: 'Cargando logros…', en: 'Loading achievements…' },
    'achievements.loginRequired': { es: 'Inicia sesión con CISZU ID para ver y sincronizar tus logros de MuzicMania y del dispositivo.', en: 'Sign in with CISZU ID to view and sync your MuzicMania and device achievements.' },
    'achievements.guestEmpty': { es: 'Modo invitado: sin logros vinculados.', en: 'Guest mode: no linked achievements.' },
    'achievements.empty': { es: 'Aún no hay logros definidos para mostrar.', en: 'There are no achievements to show yet.' },
    'achievements.loadError': { es: 'No se pudieron cargar los logros. Revisa tu conexión.', en: 'Could not load achievements. Check your connection.' },
    'achievements.unlocked': { es: 'Desbloqueado', en: 'Unlocked' },
    'achievements.locked': { es: 'Bloqueado', en: 'Locked' },
    'achievements.openPlatform': { es: 'Abrir {platform}', en: 'Open {platform}' },
    'achievements.fallback': { es: 'Logro', en: 'Achievement' },
    'achievements.configNotice': { es: 'Google Play Games aún no tiene App ID configurado (Play Console). Los logros se guardan en MuzicMania y se sincronizarán cuando se configure.', en: 'Google Play Games does not have an App ID configured yet (Play Console). Achievements are saved in MuzicMania and will sync once configured.' },
    'achievements.openNotice': { es: 'Abre {platform} en tu dispositivo o inicia sesión en el servicio para ver esta pantalla.', en: 'Open {platform} on your device or sign in to the service to see this screen.' },
    'achievements.panelError': { es: 'No se pudo abrir el panel de logros del dispositivo.', en: 'Could not open the device achievements panel.' },

    'notifications.badge': { es: 'TIMBRE', en: 'BELL' },
    'notifications.title': { es: 'Notificaciones', en: 'Notifications' },
    'notifications.loading': { es: 'Cargando avisos…', en: 'Loading alerts…' },
    'notifications.empty': { es: 'Sin notificaciones por ahora.', en: 'No notifications right now.' },

    'settings.badge': { es: 'AJUSTES', en: 'SETTINGS' },
    'settings.title': { es: 'MuzicMania Mobile', en: 'MuzicMania Mobile' },
    'settings.app': { es: 'Aplicación', en: 'Application' },
    'settings.language': { es: 'Idioma', en: 'Language' },
    'settings.languageDesc': { es: 'Interfaz del launcher móvil', en: 'Mobile launcher interface' },
    'settings.notifications': { es: 'Notificaciones', en: 'Notifications' },
    'settings.notificationsDesc': { es: 'Sincronizar avisos con el sistema', en: 'Sync alerts with the system' },
    'settings.telemetry': { es: 'Telemetría', en: 'Telemetry' },
    'settings.telemetryDesc': { es: 'Ayuda a mejorar MuzicMania', en: 'Help improve MuzicMania' },
    'settings.haptics': { es: 'Vibración', en: 'Vibration' },
    'settings.hapticsDesc': { es: 'Respuesta háptica en el juego y hub', en: 'Haptic feedback in game and hub' },
    'settings.accountCard': { es: 'Cuenta y dispositivo', en: 'Account & device' },
    'settings.login': { es: 'Iniciar sesión', en: 'Sign in' },
    'settings.logout': { es: 'Cerrar sesión', en: 'Sign out' },
    'settings.accountGuest': { es: 'Invitado local · sin cuenta online', en: 'Local guest · no online account' },
    'settings.accountReal': { es: 'CISZU ID · @{username}', en: 'CISZU ID · @{username}' },
    'settings.device': { es: 'Dispositivo', en: 'Device' },
    'settings.version': { es: 'Versión móvil', en: 'Mobile version' },
    'settings.checkUpdate': { es: 'Buscar actualización', en: 'Check for update' },
    'settings.permissions': { es: 'Permisos', en: 'Permissions' },
    'settings.review': { es: 'Revisar', en: 'Review' },
    'settings.storageCard': { es: 'Datos y almacenamiento', en: 'Data & storage' },
    'settings.clearCache': { es: 'Borrar caché', en: 'Clear cache' },
    'settings.clearCacheDesc': { es: 'Limpia archivos temporales sin cerrar tu sesión', en: 'Clears temporary files without signing out' },
    'settings.clearCacheBtn': { es: 'Borrar caché', en: 'Clear cache' },
    'settings.clearData': { es: 'Borrar datos locales', en: 'Clear local data' },
    'settings.clearDataDesc': { es: 'Elimina sesión, preferencias, cookies y datos de la app', en: 'Deletes session, preferences, cookies and app data' },
    'settings.clearDataBtn': { es: 'Borrar datos', en: 'Clear data' },
    'settings.clearCacheTitle': { es: 'Borrar caché', en: 'Clear cache' },
    'settings.clearCacheConfirm': { es: 'Se eliminarán los archivos temporales y la caché de la app. Tu sesión y preferencias se mantendrán.', en: 'Temporary files and app cache will be deleted. Your session and preferences will be kept.' },
    'settings.clearDataTitle': { es: 'Borrar datos locales', en: 'Clear local data' },
    'settings.clearDataConfirm': { es: 'Se cerrará tu sesión y se borrarán preferencias, notificaciones vistas, cookies y datos locales de la app. Esta acción no se puede deshacer.', en: 'You will be signed out and preferences, seen notifications, cookies and local app data will be deleted. This action cannot be undone.' },
    'settings.cacheCleared': { es: 'Caché borrada.', en: 'Cache cleared.' },
    'settings.cacheFailed': { es: 'No se pudo borrar la caché.', en: 'Could not clear the cache.' },
    'settings.clearDataDone': { es: 'Datos locales borrados. Reiniciando…', en: 'Local data cleared. Restarting…' },
    'settings.clearDataFailed': { es: 'No se pudieron borrar los datos locales.', en: 'Could not clear local data.' },
    'settings.storeCard': { es: 'Tienda y ayuda', en: 'Store & help' },
    'settings.reviewApp': { es: 'Valorar MuzicMania', en: 'Rate MuzicMania' },
    'settings.reviewAppDesc': { es: 'Review nativa de la tienda', en: 'Native store review' },
    'settings.rate': { es: 'Valorar', en: 'Rate' },
    'settings.store': { es: 'Google Play / App Store', en: 'Google Play / App Store' },
    'settings.storeDesc': { es: 'Ficha oficial de la app', en: 'Official app listing' },
    'settings.openStore': { es: 'Abrir tienda', en: 'Open store' },
    'settings.support': { es: 'Soporte, privacidad y términos', en: 'Support, privacy and terms' },
    'settings.supportDesc': { es: 'Navegador dentro de la app', en: 'Browser inside the app' },
    'settings.open': { es: 'Abrir', en: 'Open' },
    'settings.share': { es: 'Compartir app', en: 'Share app' },
    'settings.shareDesc': { es: 'Compartir con el menú del teléfono', en: 'Share with the phone menu' },
    'settings.shareBtn': { es: 'Compartir', en: 'Share' },
    'settings.loggedOut': { es: 'Sesión cerrada.', en: 'Signed out.' },
    'settings.languageSaved': { es: 'Idioma guardado.', en: 'Language saved.' },
    'settings.checking': { es: 'Buscando actualización…', en: 'Checking for update…' },
    'settings.upToDate': { es: 'Estás al día: v{version}', en: 'You are up to date: v{version}' },
    'settings.permissionsUpdated': { es: 'Permisos actualizados.', en: 'Permissions updated.' },
    'settings.reviewThanks': { es: 'Gracias por valorar MuzicMania.', en: 'Thanks for rating MuzicMania.' },
    'settings.shareText': { es: 'MuzicMania Mobile — el juego de ritmo de Ciszu Network.', en: 'MuzicMania Mobile — the rhythm game by Ciszu Network.' },
    'settings.linkCopied': { es: 'Enlace copiado.', en: 'Link copied.' },
    'settings.shareFailed': { es: 'No se pudo compartir.', en: 'Could not share.' },
    'settings.notifOn': { es: 'Notificaciones activas', en: 'Notifications enabled' },
    'settings.notifOff': { es: 'Notificaciones desactivadas', en: 'Notifications disabled' },
    'settings.playReady': { es: 'Play Games listo', en: 'Play Games ready' },
    'settings.gameCenterReady': { es: 'Game Center listo', en: 'Game Center ready' },
    'settings.playPending': { es: 'Google Play Games pendiente', en: 'Google Play Games pending' },
  };

  function t(key, vars) {
    const lang = normalizeLang(state.prefs.lang);
    const base = langBase(lang);
    const entry = STRINGS[key];
    let text = entry ? (entry[base] || entry.es || key) : key;
    if (entry && entry[lang]) text = entry[lang];
    if (vars) {
      text = text.replace(/\{(\w+)\}/g, function (_, name) {
        return vars[name] == null ? '' : String(vars[name]);
      });
    }
    return text;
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
    mfaProvider: '',
    pendingStaffAccessToken: '',
    currentView: 'boot',
    booting: false,
    oauthProviders: { google: true, github: true, apple: false },
    oauthPending: null,
    oauthProvider: '',
    pendingGoogleAuth: null,
    pendingUpdate: null,
    updateBusy: false,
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
  function setButtonLabel(button, label) {
    if (!button) return;
    const span = button.querySelector('span');
    if (span) span.textContent = label == null ? '' : String(label);
    else button.textContent = label == null ? '' : String(label);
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
    state.prefs.lang = normalizeLang(state.prefs.lang);
    state.prefs.remember = state.prefs.remember !== false;
  }
  function savePrefs() { saveJson(STORAGE.prefs, state.prefs); }

  function applyI18n() {
    document.documentElement.lang = normalizeLang(state.prefs.lang);
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', t(key));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      if (key) el.setAttribute('aria-label', t(key));
    });
  }

  function refreshUiLanguage() {
    if (state.currentView === 'hub') {
      renderHub();
      updateConnectivityPill();
    } else if (state.currentView === 'login') {
      renderLogin();
      if (state.mfa) {
        if (state.mfa.email_hint) setText('mfa-hint', t('login.mfaHint', { email: state.mfa.email_hint }));
        else setText('mfa-hint', t('login.mfaHintDefault'));
        document.querySelectorAll('[data-mfa-method]').forEach((button) => {
          button.textContent = mfaMethodLabel(button.dataset.mfaMethod);
        });
      }
    } else if (state.currentView === 'settings') {
      renderSettings();
    } else if (state.currentView === 'achievements') {
      void loadAchievements();
    } else if (state.currentView === 'update') {
      if (state.pendingUpdate && !state.updateBusy) renderUpdate(state.pendingUpdate);
    }
    if (!$('notifications-panel')?.classList.contains('hidden')) renderNotificationList();
  }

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
    if (command === 'mobile_clear_cache') return { cleared: true };
    if (command === 'mobile_clear_data') return { cleared: true };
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
  function hasRealSession() {
    return Boolean(state.session && !state.session.guest && state.session.user_id);
  }
  async function setSession(session, options) {
    const persist = !(options && options.persist === false);
    state.session = session;
    if (!session) {
      saveJson(STORAGE.session, null);
      saveJson(STORAGE.guest, null);
      void secureTokenSave('');
      return;
    }
    if (session.guest) {
      // El nombre GuestXXXX se reutiliza en el botón de invitado, pero el
      // arranque siempre vuelve a pedir sesión (nunca auto-entra al hub).
      saveJson(STORAGE.guest, session);
      saveJson(STORAGE.session, null);
      void secureTokenSave('');
    } else if (persist) {
      saveJson(STORAGE.session, sessionMeta(session));
      saveJson(STORAGE.guest, null);
      void secureTokenSave(String(session.launcher_token || ''));
    } else {
      saveJson(STORAGE.session, null);
      saveJson(STORAGE.guest, null);
      void secureTokenSave('');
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
  function getOrCreateGuestSession() {
    if (state.session && state.session.guest && state.session.display_name) return state.session;
    const stored = loadJson(STORAGE.guest, null);
    if (stored && stored.guest && stored.display_name) {
      return {
        guest: true,
        display_name: stored.display_name,
        username: stored.username || String(stored.display_name).toLowerCase(),
        user_id: '',
        launcher_token: '',
        avatar_url: stored.avatar_url || '',
      };
    }
    return guestSession();
  }
  function sessionName() {
    const s = state.session;
    if (!s) {
      const storedGuest = loadJson(STORAGE.guest, null);
      if (storedGuest && storedGuest.guest && storedGuest.display_name) return storedGuest.display_name;
      return t('common.guest');
    }
    return s.display_name || s.username || (s.guest ? t('common.guest') : 'Jugador');
  }

  /* ── Boot / update ──────────────────────────────────────────────────── */
  function routeAfterGate() {
    if (hasRealSession()) {
      setView('hub');
      void checkConnectivity();
    } else {
      setView('login');
      renderLogin();
    }
  }

  async function boot() {
    if (state.booting) return;
    state.booting = true;
    loadPrefs();
    applyI18n();
    setView('boot');
    setProgress(8, t('boot.startStatus'), t('boot.startNote'));
    await sleep(120);

    try {
      const bootData = await invoke('mobile_boot');
      if (bootData && typeof bootData === 'object') state.boot = { ...state.boot, ...bootData };
    } catch (error) {
      console.warn('boot fallback', error);
    }
    setText('boot-version', `MOBILE v${state.boot.version || FALLBACK_CONFIG.version}`);
    setText('hub-channel', String(state.boot.channel || 'beta').toUpperCase());
    setProgress(30, t('boot.deviceStatus'), t('boot.deviceNote'));
    await loadDeviceInfo();
    await applySeasonBranding();
    await fetchOAuthProviders();
    setProgress(58, t('boot.updateStatus'), t('boot.updateNote'));
    const update = await checkUpdate();
    setProgress(84, t('boot.sessionStatus'), t('boot.sessionNote'));
    setText('boot-version', `MOBILE v${state.boot.version || FALLBACK_CONFIG.version}`);
    state.session = await loadStoredSession();
    setProgress(100, t('boot.readyStatus'), t('boot.readyNote'));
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
    // Invitados: siempre pedir sesión al abrir/reiniciar la app.
    routeAfterGate();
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

  function cachedUpdateValid(cached, currentVersion, currentCode) {
    if (!cached || !cached.available || !cached.version) return false;
    const newerVersion = compareVersions(cached.version, currentVersion) > 0;
    const newerCode = currentCode > 0 && Number(cached.latestCode || 0) > currentCode;
    return newerVersion || newerCode;
  }

  async function checkUpdate() {
    const platform = state.device?.platform || state.boot.platform || detectPlatformFromUa();
    const currentVersion = state.boot.version || FALLBACK_CONFIG.version;
    const currentCode = Number(state.boot.versionCode || state.device?.versionCode || FALLBACK_CONFIG.versionCode || 0);
    const cached = loadJson(STORAGE.update, null);
    try {
      const response = await apiRequest('GET', `/api/download/mobile?platform=${encodeURIComponent(platform)}&version=${encodeURIComponent(currentVersion)}&versionCode=${encodeURIComponent(currentCode)}&channel=${encodeURIComponent(state.boot.channel || 'beta')}`);
      if (!response.ok || !response.body) {
        if (cachedUpdateValid(cached, currentVersion, currentCode)) return { ...cached, fromCache: true };
        return { available: false };
      }
      const body = response.body;
      const latest = body && (body.latest || body.version || body.current) ? (body.latest || body) : null;
      const latestCode = Number(latest?.versionCode || 0);
      const newerVersion = Boolean(latest?.version) && compareVersions(latest.version, currentVersion) > 0;
      const newerCode = currentCode > 0 && latestCode > currentCode;
      const serverSaysUpdate = body && typeof body.updateAvailable === 'boolean' ? body.updateAvailable : true;
      if (latest && (newerVersion || newerCode) && (serverSaysUpdate || newerVersion || newerCode)) {
        const direct = latest.direct && typeof latest.direct === 'object' ? latest.direct : {};
        const artifact = latest.artifact || latest.download || null;
        const directCandidate = (direct.available && direct.url ? direct.url : '')
          || (artifact && artifact.type === 'apk' && artifact.url ? artifact.url : '')
          || (typeof latest.directUrl === 'string' ? latest.directUrl : '')
          || (typeof artifact?.url === 'string' && /\.apk(?:$|\?)/i.test(artifact.url) ? artifact.url : '');
        const directUrl = safeHttpUrl(directCandidate);
        const storeCandidate = latest.storeUrl
          || (latest.play && latest.play.available ? latest.play.url : '')
          || (latest.appStore && latest.appStore.available ? latest.appStore.url : '')
          || '';
        const storeUrl = safeHttpUrl(storeCandidate);
        const storeAvailable = Boolean((latest.storeAvailable || latest.play?.available) && storeUrl);
        const installer = state.device?.installer || '';
        const fromStore = platform === 'ios'
          ? state.device?.storeInstalled !== false
          : installer === 'com.android.vending';
        const sideloaded = !fromStore;
        const result = {
          available: true,
          version: String(latest.version || ''),
          current: currentVersion,
          currentCode,
          latestCode,
          notes: latest.notes || t('update.notesDefault'),
          url: directUrl,
          sha256: String(direct.sha256 || latest.sha256 || artifact?.sha256 || ''),
          size: Number(direct.size || latest.size || artifact?.size || 0),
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
      if (cachedUpdateValid(cached, currentVersion, currentCode)) return { ...cached, fromCache: true };
      return { available: false };
    }
  }
  function parseVersion(value) {
    const match = String(value || '').match(/(\d+)\.(\d+)\.(\d+)(?:-([a-z0-9.]+))?/i);
    if (!match) return [0, 0, 0, ''];
    return [Number(match[1]), Number(match[2]), Number(match[3]), (match[4] || '').toLowerCase()];
  }
  function compareVersions(a, b) {
    const pa = parseVersion(a);
    const pb = parseVersion(b);
    const an = String(a || '').toLowerCase();
    const bn = String(b || '').toLowerCase();
    if (pa[0] === 0 && pa[1] === 0 && pa[2] === 0 && !pa[3]) {
      if (!an && !bn) return 0;
    }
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
    if (label) setButtonLabel(install, label);
  }

  window.__muzicUpdateEvent = function (detail) {
    const event = detail && typeof detail === 'object' ? detail : {};
    const phase = String(event.state || '');
    if (phase === 'permission') {
      state.updateBusy = true;
      setText('update-title', t('update.phasePermissionTitle'));
      setText('update-desc', t('update.phasePermissionDesc'));
      setUpdateButtonLabel(t('update.permissionPending'), true);
      return;
    }
    if (phase === 'downloading') {
      state.updateBusy = true;
      setText('update-title', t('update.phaseDownloadingTitle'));
      setText('update-desc', t('update.phaseDownloadingDesc'));
      setUpdateButtonLabel(t('update.downloading'), true);
      if (state.pendingUpdate) void waitForVersionChange(state.pendingUpdate.current, 180000, state.pendingUpdate.currentCode);
      return;
    }
    if (phase === 'installing') {
      state.updateBusy = true;
      setText('update-title', t('update.phaseInstallingTitle'));
      setText('update-desc', t('update.phaseInstallingDesc'));
      setUpdateButtonLabel(t('update.installing'), true);
      return;
    }
    if (phase === 'error') {
      state.updateBusy = false;
      const message = String(event.message || t('update.pendingFallback'));
      showToast(message, 'error');
      setText('update-title', t('update.pendingTitle'));
      setText('update-desc', message);
      setUpdateButtonLabel(t('update.retryInstall'), false);
    }
  };

  async function startDirectUpdate(info) {
    const install = $('update-install');
    if (install) { install.disabled = true; setButtonLabel(install, t('update.preparing')); }
    state.updateBusy = true;
    try {
      const directUrl = safeHttpUrl(info.url || info.directUrl || '');
      if (directUrl) {
        const result = await invoke('mobile_install_update', { url: directUrl, sha256: info.sha256 || '' });
        if (result && result.needsPermission) {
          state.updateBusy = true;
          setText('update-title', t('update.phasePermissionTitle'));
          setText('update-desc', t('update.phasePermissionDesc'));
          if (install) { install.disabled = true; setButtonLabel(install, t('update.permissionPending')); }
          return;
        }
        if (result && result.started) {
          state.updateBusy = true;
          setText('update-title', result.resumed ? t('update.downloadingTitle') : t('update.phaseDownloadingTitle'));
          setText('update-desc', result.resumed ? t('update.downloadingResumedDesc') : t('update.phaseDownloadingDesc'));
          if (install) { install.disabled = true; setButtonLabel(install, t('update.downloading')); }
          void waitForVersionChange(info.current, 180000, info.currentCode);
          return;
        }
        if (result && result.installing) {
          state.updateBusy = true;
          setText('update-title', t('update.phaseInstallingTitle'));
          setText('update-desc', t('update.phaseInstallingDesc'));
          if (install) { install.disabled = true; setButtonLabel(install, t('update.installing')); }
          void waitForVersionChange(info.current, 180000, info.currentCode);
          return;
        }
        state.updateBusy = false;
        showToast(t('update.couldNotStart'), 'error');
        setUpdateButtonLabel(t('update.retryInstall'), false);
        return;
      }
      // Sin APK directo: usar tienda o navegador.
      if (info.storeUrl) {
        state.updateBusy = false;
        await openInAppBrowser(info.storeUrl);
        if (install) { install.disabled = false; setButtonLabel(install, t('update.storeOpenBtn')); }
      } else {
        state.updateBusy = false;
        showToast(t('update.couldNotStart'), 'error');
        if (install) { install.disabled = false; setButtonLabel(install, t('update.retry')); }
      }
    } catch (error) {
      state.updateBusy = false;
      const message = typeof error === 'string' ? error : (error && error.message ? String(error.message) : '');
      showToast(message || t('update.couldNotStart'), 'error');
      setText('update-title', t('update.failedTitle'));
      setText('update-desc', message || t('update.failedDesc'));
      if (install) { install.disabled = false; setButtonLabel(install, t('update.retryInstall')); }
    }
  }

  async function startStoreUpdate(info) {
    state.updateBusy = true;
    showToast(t('update.storeSearching'), 'info');
    try {
      const result = await invoke('mobile_store_update');
      if (result && result.started) {
        setText('update-title', t('update.storeUpdatingTitle'));
        setText('update-desc', t('update.storeUpdatingDesc'));
        void waitForVersionChange(info.current, 180000, info.currentCode);
      } else {
        state.updateBusy = false;
        setText('update-title', t('update.storeOpenTitle'));
        setText('update-desc', t('update.storeOpenDesc'));
        const store = $('update-store');
        if (store) { store.disabled = false; setButtonLabel(store, t('update.storeOpenBtn')); }
      }
    } catch (_) {
      state.updateBusy = false;
      if (info.storeUrl) await openInAppBrowser(info.storeUrl);
    }
  }

  function renderUpdate(info) {
    state.pendingUpdate = info;
    state.updateBusy = false;
    const current = info.current || state.boot.version || FALLBACK_CONFIG.version;
    setText('update-title', t('update.titleDefault', { version: info.version }));
    setText('update-desc', t('update.descDefault', { version: info.version }));
    $('update-card')?.classList.remove('hidden');
    $('update-actions')?.classList.add('hidden');
    setText('update-current', t('update.current', { version: current }));
    setText('update-latest', t('update.latest', { version: info.version }));
    setText('update-notes', info.notes || t('update.notesDefault'));
    const bar = $('update-bar');
    if (bar) bar.style.width = '100%';
    const install = $('update-install');
    const store = $('update-store');
    const browserBtn = $('update-browser');
    const recommend = $('update-recommend');
    const keep = $('update-keep-apk');
    const migrate = $('update-migrate-store');
    const canDirect = Boolean(safeHttpUrl(info.url));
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
      // En sideload (APK directo) el botón principal SIEMPRE queda visible y
      // funcional, incluso si también hay tienda disponible.
      const hideInstall = fromStore && Boolean(info.storeAvailable && info.storeUrl);
      install.classList.toggle('hidden', hideInstall);
      install.disabled = false;
      setButtonLabel(install, canDirect ? t('update.install') : t('update.storeOpenBtn'));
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
      setButtonLabel(store, fromStore ? t('update.store') : t('update.storeOpenBtn'));
      store.onclick = () => { haptic('medium'); if (fromStore) void startStoreUpdate(info); else void openInAppBrowser(info.storeUrl); };
      if (fromStore && useStore) {
        setText('update-desc', t('update.descFromStore'));
        setTimeout(() => { void startStoreUpdate(info); }, 700);
      }
    }
    if (browserBtn) {
      const browserUrl = canDirect ? safeHttpUrl(info.url) : safeHttpUrl(info.storeUrl || '');
      browserBtn.classList.toggle('hidden', !browserUrl);
      setButtonLabel(browserBtn, canDirect ? t('update.browser') : t('update.storeOpenBtn'));
    }
    if (!canDirect && !info.storeUrl) {
      setText('update-desc', t('update.noPackage'));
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
    const osName = platform === 'ios' ? 'iOS' : platform === 'android' ? 'Android' : t('hub.desktop');
    const os = `${osName}${info.osVersion ? ` ${info.osVersion}` : ''}`;
    const model = info.model || (platform === 'ios' ? 'iPhone' : 'Android');
    const screenLabel = info.screenWidthDp && info.screenHeightDp ? `${Math.max(info.screenWidthDp, info.screenHeightDp)}×${Math.min(info.screenWidthDp, info.screenHeightDp)} dp` : '—';
    const services = platform === 'ios'
      ? t('hub.gamesCenter', { state: info.gameCenterAvailable ? t('common.active') : t('common.pending') })
      : t('hub.gamesReady', { state: info.playGamesConfigured ? t('common.ready') : t('common.pending') });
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
    const notif = info.notificationPermissionGranted !== false ? t('settings.notifOn') : t('settings.notifOff');
    const games = info.playGamesConfigured
      ? t('settings.playReady')
      : (info.platform === 'ios' ? t('settings.gameCenterReady') : t('settings.playPending'));
    setText('settings-permissions-info', `${notif} · ${games}`);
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
    setButtonLabel($('login-google-label')?.parentElement || googleBtn, googleNative ? t('login.googleNativeLabel') : t('login.google'));
    if (hint) {
      hint.textContent = googleNative
        ? t('login.googleHintNative')
        : t('login.googleHintBrowser');
    }
    const remember = $('login-remember');
    if (remember) remember.checked = state.prefs.remember !== false;
    setText('boot-version', `MOBILE v${state.boot.version || FALLBACK_CONFIG.version}`);
    // Sin auto-disparo de OAuth: el login con Google solo inicia cuando el
    // usuario toca el botón (evita errores 28444/SHA-1 al mostrar el login).
  }

  function mobileCallbackUrl() {
    return 'muzicmania://oauth/callback';
  }

  async function openMobileWebLogin(customState) {
    haptic('medium');
    const base = (state.boot.webBase || FALLBACK_CONFIG.webBase).replace(/\/+$/, '');
    const stateToken = customState || `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    state.oauthPending = { state: stateToken };
    state.oauthProvider = 'web';
    const params = new URLSearchParams({
      mobile: '1',
      launcher: '1',
      mobile_callback: mobileCallbackUrl(),
      mobile_state: stateToken,
      launcher_remember: state.prefs.remember !== false ? '1' : '0',
    });
    const target = `${base}/login?${params.toString()}`;
    const hint = $('google-hint');
    if (hint) hint.textContent = t('login.passkeyOpeningWeb');
    const status = $('mfa-status');
    if (status) status.textContent = t('login.passkeyOpeningWeb');
    try {
      const result = await invoke('mobile_open_auth_browser', { url: target });
      if (!result || result.opened === false) window.location.href = target;
    } catch (_) {
      window.location.href = target;
    }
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
      launcher_remember: state.prefs.remember !== false ? '1' : '0',
    });
    if (platform === 'ios') params.set('platform', 'ios');
    const target = `${base}/login?${params.toString()}`;
    const providerLabel = provider === 'github' ? 'GitHub' : provider === 'apple' ? 'Apple' : 'Google';
    if (hint) hint.textContent = t('login.openingBrowser', { provider: providerLabel });
    try {
      const result = await invoke('mobile_open_auth_browser', { url: target });
      if (!result || result.opened === false) window.location.href = target;
    } catch (_) {
      window.location.href = target;
    }
  }

  async function retryGoogleWithStaffCode(staffCode) {
    const pending = state.pendingGoogleAuth;
    if (!pending || !pending.idToken) return;
    const hint = $('google-hint');
    if (hint) hint.textContent = t('login.verifyingCiszu');
    const body = {
      id_token: pending.idToken,
      platform: pending.platform,
      device_model: pending.device_model,
      app_version: pending.app_version,
    };
    if (staffCode) body.staffCode = staffCode;
    try {
      const response = await apiRequest('POST', '/api/launcher/oauth/google', { body });
      if (response.ok && response.body?.session) {
        state.pendingGoogleAuth = null;
        $('login-staff-code')?.classList.add('hidden');
        completeLogin(response.body.session, 'google');
        return;
      }
      const error = response.body?.error || 'google_login_failed';
      if (error === 'mfa_required' || response.status === 428 || response.body?.mfa_required) {
        state.pendingGoogleAuth = null;
        await handleBrowserOAuth('google');
        return;
      }
      if (error === 'staff_guard_required' || error === 'invalid_staff_code') {
        $('login-staff-code')?.classList.remove('hidden');
        if (hint) hint.textContent = mapLoginError(error);
        showToast(mapLoginError(error), 'error');
        $('login-staff-code')?.focus();
        return;
      }
      if (error === 'oauth_not_configured' || error === 'google_token_invalid') {
        state.pendingGoogleAuth = null;
        await handleBrowserOAuth('google');
        return;
      }
      if (hint) hint.textContent = mapLoginError(error);
    } catch (_) {
      if (hint) hint.textContent = t('login.googleError');
    }
  }

  async function handleGoogleLogin() {
    haptic('medium');
    const hint = $('google-hint');
    const googleBtn = $('login-google');
    const nativeAvailable = Boolean(state.device?.googleSignInConfigured);
    if (!nativeAvailable) {
      await handleBrowserOAuth('google');
      return;
    }
    state.pendingGoogleAuth = null;
    if (googleBtn) googleBtn.disabled = true;
    if (hint) hint.textContent = t('login.openingGoogle');
    try {
      // Flujo nativo: requiere cliente OAuth Android con package
      // com.ciszunetwork.muzicmania + SHA-1 de la build en Google Cloud
      // Console. Si falla (p. ej. 28444/DEVELOPER_ERROR) se abre Google en
      // el navegador automáticamente como fallback.
      const result = await invoke('mobile_google_sign_in');
      if (result && result.cancelled) {
        if (hint) hint.textContent = '';
        return;
      }
      if (!result || result.configured === false || result.error || !result.idToken) {
        await handleBrowserOAuth('google');
        return;
      }
      const pending = {
        idToken: result.idToken,
        platform: state.device?.platform || state.boot.platform,
        device_model: state.device?.model || '',
        app_version: state.boot.version,
      };
      state.pendingGoogleAuth = pending;
      if (hint) hint.textContent = t('login.verifyingCiszu');
      const response = await apiRequest('POST', '/api/launcher/oauth/google', {
        body: {
          id_token: pending.idToken,
          platform: pending.platform,
          device_model: pending.device_model,
          app_version: pending.app_version,
        },
      });
      if (!response.ok || !response.body?.session) {
        const error = response.body?.error || 'google_login_failed';
        if (error === 'mfa_required' || response.status === 428 || response.body?.mfa_required) {
          // La cuenta tiene segundo factor: completar en el login web con MFA.
          state.pendingGoogleAuth = null;
          await handleBrowserOAuth('google');
          return;
        }
        if (error === 'staff_guard_required' || error === 'invalid_staff_code') {
          // Cuenta staff: pedir código ELEV- y reintentar sin reabrir Google.
          $('login-staff-code')?.classList.remove('hidden');
          if (hint) hint.textContent = mapLoginError(error);
          showToast(mapLoginError(error), 'error');
          $('login-staff-code')?.focus();
          return;
        }
        if (error === 'oauth_not_configured' || error === 'google_token_invalid') {
          state.pendingGoogleAuth = null;
          await handleBrowserOAuth('google');
          return;
        }
        if (hint) hint.textContent = mapLoginError(error);
        return;
      }
      state.pendingGoogleAuth = null;
      $('login-staff-code')?.classList.add('hidden');
      completeLogin(response.body.session, 'google');
    } catch (_) {
      await handleBrowserOAuth('google');
    } finally {
      if (googleBtn) googleBtn.disabled = false;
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
        if (hint) hint.textContent = t('login.invalidSession');
        return false;
      }
      if (pending && receivedState && receivedState !== pending.state) {
        const hint = $('google-hint');
        if (hint) hint.textContent = t('login.stateMismatch');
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
      if (hint) hint.textContent = t('login.sessionReadError');
      return false;
    }
  }

  function handleOAuthError(message) {
    const hint = $('google-hint');
    if (hint) hint.textContent = String(message || t('login.oauthErrorDefault'));
    state.oauthPending = null;
    state.oauthProvider = '';
  }

  async function handleEmailLogin(event) {
    event.preventDefault();
    const email = $('login-email')?.value.trim();
    const password = $('login-password')?.value;
    const staffCode = $('login-staff-code')?.value.trim() || undefined;
    if (state.pendingGoogleAuth && staffCode && (!email || !password)) {
      await retryGoogleWithStaffCode(staffCode);
      return;
    }
    if (state.pendingGoogleAuth && email && password) {
      state.pendingGoogleAuth = null;
      $('login-staff-code')?.classList.add('hidden');
    }
    if (!email || !password) return;
    const submit = $('login-submit');
    if (submit) { submit.disabled = true; setButtonLabel(submit, t('login.inProgress')); }
    try {
      const response = await apiRequest('POST', '/api/launcher/login', {
        body: { email, password, ...(staffCode ? { staffCode } : {}) },
      });
      if (response.ok && response.body?.session) {
        completeLogin(response.body.session, 'password');
        return;
      }
      const error = response.body?.error || (response.body?.mfa_required ? 'mfa_required' : 'login_failed');
      if (error === 'mfa_required' || response.body?.mfa_required) {
        renderMfa(response.body);
      } else if (error === 'staff_guard_required') {
        $('login-staff-code')?.classList.remove('hidden');
        showToast(t('login.staffRequired'), 'error');
      } else {
        showToast(mapLoginError(error), 'error');
      }
    } catch (_) {
      showToast(t('login.offline'), 'error');
    } finally {
      if (submit) { submit.disabled = false; setButtonLabel(submit, t('login.submit')); }
    }
  }

  function mfaMethodLabel(type) {
    const map = {
      totp: 'login.mfaTotp',
      email: 'login.mfaEmail',
      sms: 'login.mfaSms',
      recovery: 'login.mfaRecovery',
      webauthn: 'login.mfaPasskey',
    };
    return t(map[type] || type);
  }

  function showWebLoginFallback(show) {
    const btn = $('mfa-web-login');
    if (btn) btn.classList.toggle('hidden', !show);
  }

  function setMfaButtonsDisabled(disabled) {
    document.querySelectorAll('[data-mfa-method]').forEach((button) => { button.disabled = Boolean(disabled); });
  }

  function renderMfa(payload) {
    state.mfa = payload || null;
    state.mfaMethod = null;
    state.mfaChallenge = '';
    state.pendingStaffAccessToken = '';
    state.mfaProvider = '';
    const box = $('login-mfa');
    const methods = $('mfa-methods');
    if (!box || !methods || !state.mfa) return;
    box.classList.remove('hidden');
    methods.innerHTML = '';
    setText('mfa-hint', state.mfa.email_hint ? t('login.mfaHint', { email: state.mfa.email_hint }) : t('login.mfaHintDefault'));
    setText('mfa-status', '');
    showWebLoginFallback(false);
    const verify = $('mfa-verify');
    if (verify) { verify.classList.remove('hidden'); verify.disabled = false; setButtonLabel(verify, t('login.verify')); }
    const factors = Array.isArray(state.mfa.factors) ? state.mfa.factors.slice() : [];
    if (!factors.some((f) => f.type === 'recovery')) factors.push({ type: 'recovery' });
    factors.forEach((factor) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn ghost small';
      button.dataset.mfaMethod = factor.type;
      button.textContent = mfaMethodLabel(factor.type);
      button.addEventListener('click', () => void selectMfa(factor.type));
      methods.appendChild(button);
    });
    const preferred = factors.find((f) => f.type !== 'webauthn') || factors[0];
    void selectMfa(preferred?.type || 'recovery');
  }

  async function selectMfa(method) {
    state.mfaMethod = method;
    state.mfaChallenge = '';
    state.pendingStaffAccessToken = '';
    document.querySelectorAll('[data-mfa-method]').forEach((button) => button.classList.toggle('active', button.dataset.mfaMethod === method));
    const send = $('mfa-send');
    const codeRow = $('mfa-code-row');
    const verify = $('mfa-verify');
    if (method === 'webauthn') {
      if (send) send.classList.add('hidden');
      if (codeRow) codeRow.classList.add('hidden');
      if (verify) verify.classList.add('hidden');
      showWebLoginFallback(false);
      setText('mfa-status', t('login.passkeyPreparing'));
      await startWebauthnMfa();
      return;
    }
    if (codeRow) codeRow.classList.remove('hidden');
    if (verify) { verify.classList.remove('hidden'); setButtonLabel(verify, t('login.verify')); }
    showWebLoginFallback(false);
    const needsSend = method === 'email' || method === 'sms';
    if (send) send.classList.toggle('hidden', !needsSend);
    if (!needsSend) {
      setText('mfa-status', '');
      return;
    }
    if (send) send.disabled = true;
    setText('mfa-status', t('login.mfaSending'));
    const endpoint = method === 'email' ? '/api/launcher/mfa/email/start' : '/api/launcher/mfa/sms/login/start';
    const response = await apiRequest('POST', endpoint, { body: { ticket: state.mfa?.ticket } });
    if (!response.ok || !response.body || response.body.error) {
      setText('mfa-status', String(response.body?.error || t('login.mfaSendError')));
    } else {
      state.mfaChallenge = response.body.challengeId || '';
      const hint = response.body.emailHint || response.body.phoneHint || '';
      setText('mfa-status', hint ? t('login.mfaSentTo', { hint }) : t('login.mfaSent'));
    }
    if (send) send.disabled = false;
  }

  function mapMfaError(message) {
    const raw = String(message || '');
    if (!raw) return t('login.mfaWrongCode');
    if (/incorrect|inválid|invalid|wrong/i.test(raw)) return t('login.mfaWrongCode');
    if (/caduc|expir/i.test(raw)) return t('login.mfaTicketExpired');
    return raw;
  }

  async function completeMfaLogin(accessToken, provider) {
    state.mfaProvider = provider || state.mfaProvider || 'password';
    const staffCode = $('login-staff-code')?.value.trim() || undefined;
    const verify = $('mfa-verify');
    const complete = await apiRequest('POST', '/api/launcher/complete', {
      body: { accessToken, ...(staffCode ? { staffCode } : {}) },
    });
    if (complete.ok && complete.body?.session) {
      state.mfa = null;
      state.pendingStaffAccessToken = '';
      state.mfaProvider = '';
      $('login-mfa')?.classList.add('hidden');
      $('login-staff-code')?.classList.add('hidden');
      if (verify) { setButtonLabel(verify, t('login.verify')); verify.classList.remove('hidden'); }
      showWebLoginFallback(false);
      completeLogin(complete.body.session, state.mfaProvider || provider || 'password');
      return true;
    }
    const error = complete.body?.error || 'mfa_failed';
    const status = $('mfa-status');
    if (error === 'staff_guard_required' || error === 'invalid_staff_code') {
      state.pendingStaffAccessToken = accessToken;
      $('login-staff-code')?.classList.remove('hidden');
      if (verify) {
        verify.classList.remove('hidden');
        verify.disabled = false;
        setButtonLabel(verify, t('login.staffCompleteBtn'));
      }
      if (status) {
        status.textContent = error === 'invalid_staff_code' ? t('login.mfaStaffInvalid') : t('login.mfaStaffRequired');
      }
    } else if (status) {
      status.textContent = mapLoginError(error);
    }
    return false;
  }

  async function verifyMfa() {
    const verify = $('mfa-verify');
    if (!state.mfa || !state.mfaMethod) return;
    if (state.pendingStaffAccessToken) {
      if (verify) verify.disabled = true;
      setText('mfa-status', t('login.mfaVerifying'));
      try {
        await completeMfaLogin(state.pendingStaffAccessToken, state.mfaProvider || 'password');
      } catch (_) {
        setText('mfa-status', t('login.mfaCompleteFailed'));
      } finally {
        if (verify) verify.disabled = false;
      }
      return;
    }
    if (state.mfaMethod === 'webauthn') {
      await startWebauthnMfa();
      return;
    }
    const code = $('mfa-code')?.value.trim() || '';
    if (code.length < 6) { setText('mfa-status', t('login.mfaCodeIncomplete')); return; }
    if (verify) verify.disabled = true;
    setText('mfa-status', t('login.mfaVerifying'));
    try {
      const payload = { ticket: state.mfa.ticket, type: state.mfaMethod, code };
      if (state.mfaChallenge) payload.challengeId = state.mfaChallenge;
      const response = await apiRequest('POST', '/api/launcher/mfa', { body: payload });
      if (!response.ok || !response.body?.success || !response.body?.session?.access_token) {
        setText('mfa-status', mapMfaError(response.body?.error));
        return;
      }
      const accessToken = response.body.session.access_token;
      await completeMfaLogin(accessToken, 'password');
    } catch (_) {
      setText('mfa-status', t('login.mfaCompleteFailed'));
    } finally {
      if (verify) verify.disabled = false;
    }
  }

  function base64urlToBuffer(value) {
    const normalized = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '==='.slice((normalized.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }
  function bufferToBase64url(buffer) {
    if (!buffer) return '';
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function webauthnRequestOptions(options) {
    const publicKey = {
      challenge: base64urlToBuffer(options.challenge),
      rpId: options.rpId || undefined,
      timeout: typeof options.timeout === 'number' ? options.timeout : undefined,
      userVerification: options.userVerification || 'preferred',
    };
    if (Array.isArray(options.allowCredentials) && options.allowCredentials.length) {
      publicKey.allowCredentials = options.allowCredentials.map((cred) => {
        const item = { id: base64urlToBuffer(cred.id), type: cred.type || 'public-key' };
        if (Array.isArray(cred.transports) && cred.transports.length) item.transports = cred.transports;
        return item;
      });
    }
    return publicKey;
  }

  async function startWebauthnMfa() {
    if (!state.mfa || !state.mfa.ticket) return;
    const status = $('mfa-status');
    const verify = $('mfa-verify');
    setMfaButtonsDisabled(true);
    if (verify) verify.disabled = true;
    showWebLoginFallback(false);
    if (!window.PublicKeyCredential || !navigator.credentials || typeof navigator.credentials.get !== 'function') {
      if (status) status.textContent = t('login.passkeyUnsupported');
      showWebLoginFallback(true);
      setMfaButtonsDisabled(false);
      return;
    }
    try {
      if (status) status.textContent = t('login.passkeyPreparing');
      const optionsResponse = await apiRequest('POST', '/api/launcher/mfa/webauthn/options', {
        body: { ticket: state.mfa.ticket },
      });
      if (!optionsResponse.ok || !optionsResponse.body?.success || !optionsResponse.body?.options) {
        if (status) status.textContent = String(optionsResponse.body?.error || t('login.passkeyOptionsFailed'));
        showWebLoginFallback(true);
        return;
      }
      const challengeId = optionsResponse.body.challengeId;
      const publicKey = webauthnRequestOptions(optionsResponse.body.options);
      if (status) status.textContent = t('login.passkeyPrompt');
      let credential;
      try {
        credential = await navigator.credentials.get({ publicKey, mediation: 'optional' });
      } catch (error) {
        const name = String(error && error.name || '');
        if (name === 'NotAllowedError' || /cancel/i.test(String(error?.message || ''))) {
          if (status) status.textContent = t('login.passkeyCancelled');
          return;
        }
        if (status) status.textContent = t('login.passkeyFailed');
        showWebLoginFallback(true);
        if (name === 'NotSupportedError' || name === 'SecurityError') {
          await openMobileWebLogin();
        }
        return;
      }
      if (!credential) {
        if (status) status.textContent = t('login.passkeyCancelled');
        return;
      }
      const assertion = credential.response || {};
      const response = {
        id: credential.id,
        rawId: bufferToBase64url(credential.rawId),
        type: credential.type || 'public-key',
        response: {
          clientDataJSON: bufferToBase64url(assertion.clientDataJSON),
          authenticatorData: bufferToBase64url(assertion.authenticatorData),
          signature: bufferToBase64url(assertion.signature),
        },
        clientExtensionResults: typeof credential.getClientExtensionResults === 'function' ? credential.getClientExtensionResults() : {},
      };
      if (assertion.userHandle) response.response.userHandle = bufferToBase64url(assertion.userHandle);
      if (status) status.textContent = t('login.mfaVerifying');
      const verifyResponse = await apiRequest('POST', '/api/launcher/mfa/webauthn/verify', {
        body: { ticket: state.mfa.ticket, challengeId, response },
      });
      if (!verifyResponse.ok || !verifyResponse.body?.success || !verifyResponse.body?.session?.access_token) {
        if (status) status.textContent = String(verifyResponse.body?.error || t('login.passkeyFailed'));
        showWebLoginFallback(true);
        return;
      }
      await completeMfaLogin(verifyResponse.body.session.access_token, 'passkey');
    } catch (_) {
      if (status) status.textContent = t('login.mfaCompleteFailed');
      showWebLoginFallback(true);
    } finally {
      setMfaButtonsDisabled(false);
      if (verify) verify.disabled = false;
    }
  }

  function mapLoginError(code) {
    const key = `err.${code}`;
    const translated = t(key);
    if (translated !== key) return translated;
    return t('err.generic', { code: code || 'unknown' });
  }

  function completeLogin(session, provider) {
    state.pendingGoogleAuth = null;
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
      logged_in_at: new Date().toISOString(),
    };
    const persist = state.prefs.remember !== false;
    void setSession(normalized, { persist });
    try { window.CiszuTelemetry?.track('login_success', { provider: provider || 'ciszu', remembered: persist }); } catch (_) { /* noop */ }
    haptic('heavy');
    setView('hub');
    void checkConnectivity();
  }

  function handleGuestLogin() {
    const guest = getOrCreateGuestSession();
    void setSession(guest);
    haptic('light');
    setView('hub');
    void checkConnectivity();
  }

  function openLoginView() {
    state.pendingGoogleAuth = null;
    $('login-staff-code')?.classList.add('hidden');
    setView('login');
    renderLogin();
  }

  /* ── Hub ────────────────────────────────────────────────────────────── */
  function updatePlayButtons() {
    const onlineBtn = $('hub-play-online');
    const offlineBtn = $('hub-play-offline');
    if (onlineBtn) {
      // En invitado el botón online NO se deshabilita: al pulsarlo lleva al
      // login para que el usuario siempre tenga forma de iniciar sesión.
      onlineBtn.disabled = false;
      onlineBtn.classList.toggle('is-off', !state.online);
      const label = $('hub-play-online-label') || onlineBtn.querySelector('span');
      if (label) label.textContent = !state.online ? t('hub.offlineLabel') : t('hub.playOnline');
    }
    if (offlineBtn) offlineBtn.classList.remove('hidden');
  }

  function renderHub() {
    const s = state.session;
    const real = hasRealSession();
    const name = sessionName();
    const accountBtn = $('hub-account');
    setText('hub-account-name', real ? name : t('hub.loginChip'));
    if (accountBtn) accountBtn.setAttribute('title', real ? name : name);
    setText('hub-welcome', real ? t('hub.welcomeSigned', { name }) : t('hub.welcomeGuest'));
    setText('hub-kicker', real ? t('hub.signedInKicker') : t('hub.guestKicker'));
    setText('hub-note', real ? t('hub.noteSigned') : t('hub.noteGuest'));
    $('hub-guest-login')?.classList.toggle('hidden', real);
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
        ? t('hub.achReadyIos')
        : configured
          ? t('hub.achReadyAndroid')
          : t('hub.achPending');
    }
    const ctaLabel = $('hub-achievements-cta-label');
    if (ctaLabel) ctaLabel.textContent = real ? t('hub.achievementsCta') : t('hub.achievementsNotSigned');
    renderDeviceInfo();
    renderNotificationBadge();
    updatePlayButtons();
    if (real) {
      void syncPlatformAchievements();
    }
  }

  function updateConnectivityPill() {
    const pill = $('hub-connectivity');
    if (!pill) return;
    pill.className = `status-pill ${state.online ? 'online' : 'offline'}`;
    pill.textContent = state.online ? t('hub.online') : t('hub.offline');
  }

  async function checkConnectivity() {
    const pill = $('hub-connectivity');
    if (pill) { pill.className = 'status-pill checking'; pill.textContent = t('hub.checking'); }
    setText('boot-status', t('boot.updateStatus'));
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
      pill.textContent = state.online ? t('hub.online') : t('hub.offline');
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
      showToast(t('hub.invalidLink'), 'error');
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
      showToast(t('hub.toastLoginOnline'), 'info');
      openLoginView();
      return;
    }
    if (!opts.offline && !state.online) {
      showToast(t('hub.toastOfflineOnly'), 'error');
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
      if (!s?.guest) params.set('guest', getOrCreateGuestSession().display_name);
    }
    let hash = '';
    if (!opts.offline && s && !s.guest && s.launcher_token) {
      hash = `#token=${encodeURIComponent(s.launcher_token)}&platform=${encodeURIComponent(platform)}&app_version=${version}&device=${device}`;
      if (opts.controls) hash += '&controls=1';
    } else if (!opts.offline) {
      params.set('guest', s?.display_name || getOrCreateGuestSession().display_name);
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
    const platform = state.device?.platform || state.boot.platform;
    const platformLabel = platform === 'ios' ? 'Game Center' : 'Google Play Games';
    setButtonLabel($('achievements-platform'), t('achievements.openPlatform', { platform: platformLabel }));
    if (!s || s.guest || !s.user_id) {
      if (notice) {
        notice.classList.remove('hidden');
        notice.textContent = t('achievements.loginRequired');
      }
      if (list) list.innerHTML = `<p class="loading-line">${escapeHtml(t('achievements.guestEmpty'))}</p>`;
      return;
    }
    if (notice) notice.classList.add('hidden');
    if (list) list.innerHTML = `<p class="loading-line">${escapeHtml(t('achievements.loading'))}</p>`;
    try {
      const response = await apiRequest('GET', `/api/mobile/achievements?userId=${encodeURIComponent(s.user_id)}&platform=${encodeURIComponent(state.device?.platform || state.boot.platform || 'android')}`);
      if (!response.ok || !response.body) throw new Error('achievements_load_failed');
      state.achievements = Array.isArray(response.body.achievements) ? response.body.achievements : [];
      state.achievementsMeta = response.body;
      if (state.achievements.length === 0) {
        if (list) list.innerHTML = `<p class="loading-line">${escapeHtml(t('achievements.empty'))}</p>`;
        return;
      }
      if (list) {
        list.innerHTML = state.achievements.map((item) => {
          const unlocked = Boolean(item.unlocked);
          return `<article class="achievement-card ${unlocked ? 'unlocked' : 'locked'}">
            <span class="achievement-icon"><svg class="icon"><use href="#i-trophy"></use></svg></span>
            <div>
              <strong>${escapeHtml(item.name || t('achievements.fallback'))}</strong>
              <small>${escapeHtml(item.description || '')}</small>
              <span class="achievement-meta">${unlocked ? t('achievements.unlocked') : t('achievements.locked')} · ${escapeHtml(platformLabel)}${item.platformId ? ` · ${escapeHtml(item.platformId)}` : ''}</span>
            </div>
          </article>`;
        }).join('');
      }
    } catch (_) {
      if (list) list.innerHTML = `<p class="loading-line">${escapeHtml(t('achievements.loadError'))}</p>`;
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
            ? t('achievements.configNotice')
            : t('achievements.openNotice', { platform: label });
        }
      }
    } catch (_) {
      showToast(t('achievements.panelError'), 'error');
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
      empty.textContent = t('notifications.empty');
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
    const real = hasRealSession();
    const accountName = state.session?.guest ? sessionName() : (real ? sessionName() : sessionName());
    setText('settings-account-name', accountName);
    setText('settings-account-type', real
      ? t('settings.accountReal', { username: state.session?.username || 'usuario' })
      : t('settings.accountGuest'));
    const loginBtn = $('settings-login');
    const logoutBtn = $('settings-logout');
    if (loginBtn) loginBtn.classList.toggle('hidden', real);
    if (logoutBtn) logoutBtn.classList.toggle('hidden', !real);
    const lang = $('set-language');
    if (lang) lang.value = normalizeLang(state.prefs.lang);
    ['notifications', 'telemetry', 'haptics'].forEach((key) => {
      const el = $(`set-${key}`);
      if (el) el.setAttribute('aria-pressed', state.prefs[key] !== false ? 'true' : 'false');
    });
    renderDeviceInfo();
    renderSettingsPermissions();
  }
  async function logout() {
    await syncPushToken(false);
    state.pendingGoogleAuth = null;
    void setSession(null);
    state.notifications = [];
    if (state.notificationsTimer) clearInterval(state.notificationsTimer);
    state.notificationsTimer = null;
    renderNotificationBadge();
    openLoginView();
    showToast(t('settings.loggedOut'), 'success');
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
        showToast(t('settings.reviewThanks'), 'success');
        try { window.CiszuTelemetry?.track('review_requested', {}); } catch (_) { /* noop */ }
        return;
      }
    } catch (_) { /* fallback */ }
    await openStoreListing();
  }
  async function shareApp() {
    const text = t('settings.shareText');
    const url = state.boot.webBase || FALLBACK_CONFIG.webBase;
    try {
      const result = await invoke('mobile_share', { title: 'MuzicMania', text, url });
      if (result && result.shared) return;
    } catch (_) { /* fallback */ }
    if (navigator.share) {
      try { await navigator.share({ title: 'MuzicMania', text, url }); return; } catch (_) { /* noop */ }
    }
    try { await navigator.clipboard.writeText(url); showToast(t('settings.linkCopied'), 'success'); } catch (_) { showToast(t('settings.shareFailed'), 'error'); }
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

  let confirmResolver = null;
  function showConfirm(options) {
    const opts = options || {};
    const modal = $('confirm-modal');
    if (!modal) return Promise.resolve(window.confirm(opts.message || ''));
    setText('confirm-title', opts.title || t('common.confirm'));
    setText('confirm-text', opts.message || '');
    const ok = $('confirm-ok');
    if (ok) {
      setButtonLabel(ok, opts.confirmLabel || t('common.confirm'));
      ok.classList.toggle('danger', opts.danger !== false);
    }
    modal.classList.remove('hidden');
    return new Promise((resolve) => { confirmResolver = resolve; });
  }
  function closeConfirm(result) {
    $('confirm-modal')?.classList.add('hidden');
    const resolve = confirmResolver;
    confirmResolver = null;
    if (resolve) resolve(Boolean(result));
  }

  async function clearCache() {
    try {
      try { await invoke('mobile_clear_cache'); } catch (_) { /* nativo no disponible */ }
      try {
        if (window.caches && typeof window.caches.keys === 'function') {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((key) => window.caches.delete(key)));
        }
      } catch (_) { /* caches no disponible */ }
      showToast(t('settings.cacheCleared'), 'success');
    } catch (_) {
      showToast(t('settings.cacheFailed'), 'error');
    }
  }

  async function clearLocalData() {
    const confirmed = await showConfirm({
      title: t('settings.clearDataTitle'),
      message: t('settings.clearDataConfirm'),
      confirmLabel: t('settings.clearDataBtn'),
      danger: true,
    });
    if (!confirmed) return;
    try {
      if (state.notificationsTimer) clearInterval(state.notificationsTimer);
      state.notificationsTimer = null;
      try { await syncPushToken(false); } catch (_) { /* noop */ }
      try { await invoke('mobile_secure_clear', { key: SECURE_TOKEN_KEY }); } catch (_) { /* noop */ }
      try {
        if (window.caches && typeof window.caches.keys === 'function') {
          const keys = await window.caches.keys();
          await Promise.all(keys.map((key) => window.caches.delete(key)));
        }
      } catch (_) { /* noop */ }
      try { localStorage.clear(); sessionStorage.clear(); } catch (_) { /* noop */ }
      try { await invoke('mobile_clear_data'); } catch (_) { /* noop */ }
      state.session = null;
      state.mfa = null;
      state.notifications = [];
      showToast(t('settings.clearDataDone'), 'success');
      setTimeout(() => { window.location.reload(); }, 350);
    } catch (_) {
      showToast(t('settings.clearDataFailed'), 'error');
    }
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
      routeAfterGate();
    });
    $('perm-skip')?.addEventListener('click', () => {
      state.prefs.permissionsDone = true;
      savePrefs();
      routeAfterGate();
    });
    $('update-continue')?.addEventListener('click', () => routeAfterGate());
    $('update-retry')?.addEventListener('click', () => { state.booting = false; void boot(); });
    $('update-skip')?.addEventListener('click', () => routeAfterGate());
    $('update-browser')?.addEventListener('click', () => {
      const info = state.pendingUpdate;
      if (!info) return;
      const target = safeHttpUrl(info.url) || safeHttpUrl(info.storeUrl || '');
      if (target) void openInAppBrowser(target);
    });

    $('login-google')?.addEventListener('click', () => void handleGoogleLogin());
    $('login-github')?.addEventListener('click', () => void handleBrowserOAuth('github'));
    $('login-apple')?.addEventListener('click', () => void handleBrowserOAuth('apple'));
    $('login-remember')?.addEventListener('change', (event) => {
      state.prefs.remember = Boolean(event.target.checked);
      savePrefs();
    });
    $('mfa-verify')?.addEventListener('click', () => void verifyMfa());
    $('mfa-send')?.addEventListener('click', () => void selectMfa(state.mfaMethod || 'email'));
    $('mfa-web-login')?.addEventListener('click', () => void openMobileWebLogin());
    $('mfa-back')?.addEventListener('click', () => {
      state.mfa = null;
      state.pendingStaffAccessToken = '';
      $('login-mfa')?.classList.add('hidden');
      $('login-staff-code')?.classList.add('hidden');
      showWebLoginFallback(false);
    });
    $('mfa-code')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); void verifyMfa(); } });
    $('login-staff-code')?.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      if (state.pendingStaffAccessToken) { event.preventDefault(); void verifyMfa(); return; }
      if (state.pendingGoogleAuth) {
        const code = $('login-staff-code')?.value.trim() || '';
        if (code) { event.preventDefault(); void retryGoogleWithStaffCode(code); }
      }
    });
    $('login-submit')?.addEventListener('click', (event) => {
      const code = $('login-staff-code')?.value.trim() || '';
      if (state.pendingGoogleAuth && code) {
        event.preventDefault();
        void retryGoogleWithStaffCode(code);
      }
    });
    $('ciszu-form')?.addEventListener('submit', (event) => void handleEmailLogin(event));
    $('login-guest')?.addEventListener('click', handleGuestLogin);
    $('login-open-web')?.addEventListener('click', () => void openInAppBrowser('/login'));
    $('login-in-app')?.addEventListener('click', () => void openInAppBrowser('/support'));

    $('hub-play-online')?.addEventListener('click', () => void enterGame());
    $('hub-play-offline')?.addEventListener('click', () => void enterGame({ offline: true }));
    $('hub-guest-login')?.addEventListener('click', () => openLoginView());
    $('hub-achievements')?.addEventListener('click', () => setView('achievements'));
    $('hub-achievements-cta')?.addEventListener('click', () => {
      if (!hasRealSession()) { openLoginView(); return; }
      setView('achievements');
    });
    $('hub-profile')?.addEventListener('click', () => {
      const s = state.session;
      if (s && !s.guest && s.username) void openInAppBrowser(`/profile/@${encodeURIComponent(s.username)}`);
      else { showToast(t('hub.toastProfileLogin'), 'info'); openLoginView(); }
    });
    $('hub-controls')?.addEventListener('click', () => void enterGame({ controls: true }));
    $('hub-controls-cta')?.addEventListener('click', () => void enterGame({ controls: true }));
    $('hub-review')?.addEventListener('click', () => void requestReview());
    $('hub-settings')?.addEventListener('click', () => setView('settings'));
    $('hub-account')?.addEventListener('click', () => {
      if (hasRealSession()) setView('settings');
      else openLoginView();
    });
    $('hub-notifications')?.addEventListener('click', openNotificationsPanel);
    $('hub-shop')?.addEventListener('click', () => void openInAppBrowser('/shop'));
    $('hub-support')?.addEventListener('click', () => void openInAppBrowser('/support'));
    document.querySelectorAll('[data-back]').forEach((button) => {
      button.addEventListener('click', () => setView(button.getAttribute('data-back') || 'hub'));
    });
    $('achievements-platform')?.addEventListener('click', () => void openPlatformAchievements());
    $('notif-close')?.addEventListener('click', () => $('notifications-panel')?.classList.add('hidden'));

    $('set-language')?.addEventListener('change', (event) => {
      state.prefs.lang = normalizeLang(event.target.value);
      savePrefs();
      applyI18n();
      refreshUiLanguage();
      showToast(t('settings.languageSaved'), 'success');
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
    $('settings-login')?.addEventListener('click', () => openLoginView());
    $('settings-logout')?.addEventListener('click', () => void logout());
    $('settings-clear-cache')?.addEventListener('click', async () => {
      const confirmed = await showConfirm({
        title: t('settings.clearCacheTitle'),
        message: t('settings.clearCacheConfirm'),
        confirmLabel: t('settings.clearCacheBtn'),
        danger: false,
      });
      if (confirmed) await clearCache();
    });
    $('settings-clear-data')?.addEventListener('click', () => void clearLocalData());
    $('settings-check-update')?.addEventListener('click', async () => {
      showToast(t('settings.checking'));
      const update = await checkUpdate();
      if (update.available) { renderUpdate(update); setView('update'); }
      else showToast(t('settings.upToDate', { version: state.boot.version }), 'success');
    });
    $('settings-permissions')?.addEventListener('click', async () => {
      try { await invoke('mobile_request_permissions', { notifications: true }); await sleep(450); } catch (_) { /* noop */ }
      try { const status = await invoke('mobile_permission_status'); if (state.device && status) state.device.notificationPermissionGranted = Boolean(status.notifications); } catch (_) { /* noop */ }
      renderSettings();
      showToast(t('settings.permissionsUpdated'), 'success');
    });
    $('settings-review')?.addEventListener('click', () => void requestReview());
    $('settings-store')?.addEventListener('click', () => void openStoreListing());
    $('settings-web')?.addEventListener('click', () => void openInAppBrowser('/support'));
    $('settings-share')?.addEventListener('click', () => void shareApp());

    $('confirm-ok')?.addEventListener('click', () => closeConfirm(true));
    $('confirm-cancel')?.addEventListener('click', () => closeConfirm(false));
    $('confirm-modal')?.addEventListener('click', (event) => {
      if (event.target === $('confirm-modal')) closeConfirm(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !$('confirm-modal')?.classList.contains('hidden')) closeConfirm(false);
    });

    window.addEventListener('online', () => {
      state.online = true;
      if (state.currentView === 'hub') void checkConnectivity();
      else updatePlayButtons();
    });
    window.addEventListener('offline', () => {
      state.online = false;
      if (state.currentView === 'hub') void checkConnectivity();
      else updatePlayButtons();
    });
  }

  function init() {
    loadPrefs();
    applyI18n();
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
    bindEvents();
    void boot();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
