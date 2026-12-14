import { ReactNode } from 'react';

export type ChangelogType = 
  | 'hotfix' | 'add' | 'ui' | 'bugfix' | 'perf' | 'ux' 
  | 'sec' | 'refactor' | 'build' | 'test' | 'docs' | 'chore' 
  | 'feat' | 'style' | 'rework' | 'sync' | 'node'
  | 'delete' | 'ci' | 'revert' | 'fix' | 'bump';

export interface ChangelogDetail {
  text: string;
  type: ChangelogType;
}

export interface ChangelogItem {
  id: string;
  version: string;
  code: string;
  title: string;
  description: string;
  date: string;
  types: ChangelogType[];
  author: string;
  likes: number;
  details: ChangelogDetail[];
}

export const CHANGELOG_DATA: ChangelogItem[] = [
  {
    id: 'launcher-v2.6.34-beta',
    version: 'LAUNCHER V2.6.34 BETA',
    code: 'L-2634-BETA',
    title: 'Modo Web, visores y navegación híbrida',
    description: 'El juego alterna entre Modo Juego y Modo Web sin recargar ni perder estado, abre páginas internas en un visor iframe y usa ESC para el menú del launcher. La titlebar muestra URL, atrás, refrescar, copiar y abrir en el navegador.',
    date: '2026-12-13',
    author: 'CiszukoAntony',
    types: ['add', 'ux'],
    likes: 0,
    details: [
      { text: 'Modo Juego (focus) y Modo Web conmutable en /play sin recargar; el chrome global se oculta en focus y vuelve en web.', type: 'add' },
      { text: 'Visor iframe para perfil, soporte, créditos y páginas internas, con cierre y aviso de cambios sin guardar.', type: 'add' },
      { text: 'ESC abre el menú del launcher (Modo Web, Salir, Cancelar); Shift+ESC durante la partida sin romper la pausa.', type: 'ux' },
      { text: 'La titlebar del launcher cambia a barra de navegación en Modo Web: URL de solo lectura, atrás, refrescar, copiar y abrir en navegador.', type: 'add' },
      { text: 'Enlaces externos e internos respetan el contexto: los externos van al navegador y los internos se quedan en el visor o en Modo Web.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.33-beta',
    version: 'LAUNCHER V2.6.33 BETA',
    code: 'L-2633-BETA',
    title: 'Cierre seguro y atajos del launcher',
    description: 'Cerrar durante el juego ya no congela MuzicMania: el diálogo aparece siempre, el webview del juego se oculta y se cierra fuera del hilo de la UI. Alt+F4 muestra la advertencia y Alt+F2 vuelve al HUB; se añaden atajos Alt+F1–F9 y Ctrl+Shift.',
    date: '2026-12-13',
    author: 'CiszukoAntony',
    types: ['fix', 'ux'],
    likes: 0,
    details: [
      { text: 'El cierre del launcher previene la ventana antes de tocar el webview y ya no bloquea el hilo principal; si el juego aún se estaba creando, se cancela sin dejar un webview huérfano.', type: 'fix' },
      { text: 'El diálogo de cierre se muestra por encima del hub, sin tapar la titlebar, y el juego se restaura al cancelar.', type: 'fix' },
      { text: 'Alt+F4 muestra siempre la advertencia; Alt+F2 vuelve al HUB también desde el juego.', type: 'fix' },
      { text: 'Nuevos atajos: Alt+F1 minimizar, Alt+F3 maximizar, Alt+F5 notificaciones, Alt+F6 actualizar, Alt+F7 perfil, Alt+F8 descargas y Alt+F9 tema.', type: 'ux' },
      { text: 'Ctrl+Shift+H/Q/N/M/X para HUB, cerrar, notificaciones, minimizar y maximizar.', type: 'ux' },
    ],
  },
  {
    id: 'launcher-v2.6.31-beta',
    version: 'LAUNCHER V2.6.31 BETA',
    code: 'L-2631-BETA',
    title: 'Jugar desde el launcher sin anuncios',
    description: 'El juego abre con la marca de entrada del launcher: la web desactiva los anuncios en todas las rutas y la página de descargas muestra los beneficios de la app. Se mantiene el webview hijo con titlebar, la sesión CISZU ID automática y la pantalla de carga.',
    date: '2026-12-13',
    author: 'CiszukoAntony',
    types: ['fix', 'ux'],
    likes: 0,
    details: [
      { text: 'La web detecta ?launcher=1 y desactiva los anuncios (esquina, inferiores y tras-partida).', type: 'fix' },
      { text: 'La marca de entrada se conserva en sessionStorage para las rutas internas.', type: 'fix' },
      { text: 'La página de descargas muestra los beneficios del launcher, incluido "sin anuncios".', type: 'ux' },
      { text: 'El enlace de descargas del launcher abre la página con la marca de entrada.', type: 'ux' },
      { text: 'Se mantiene el juego dentro de la ventana con titlebar, HUB y sesión automática.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.30-beta',
    version: 'LAUNCHER V2.6.30 BETA',
    code: 'L-2630-BETA',
    title: 'Jugar online dentro del launcher con titlebar y sesión',
    description: 'El juego se abre como webview hijo de la misma ventana: el titlebar del launcher sigue visible, la sesión CISZU ID se inyecta antes de cargar la web y el botón HUB vuelve al hub. Sin navegador externo ni segunda ventana WebView2.',
    date: '2026-12-13',
    author: 'CiszukoAntony',
    types: ['fix', 'ux'],
    likes: 0,
    details: [
      { text: 'Webview hijo dentro de la ventana del launcher: titlebar, HUB, minimizar, maximizar y cerrar siempre visibles.', type: 'fix' },
      { text: 'Puente de sesión web: el juego arranca con la cuenta CISZU ID, sin volver a pedir login.', type: 'fix' },
      { text: 'Pantalla de carga mientras se prepara la sesión y se carga MuzicMania.', type: 'ux' },
      { text: 'El botón HUB cierra el juego y devuelve al hub; el cierre de ventana sigue funcionando.', type: 'ux' },
      { text: 'Sin navegador externo ni segunda ventana WebView2 que bloquee el hilo.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.21-beta',
    version: 'LAUNCHER V2.6.21 BETA',
    code: 'L-2621-BETA',
    title: 'Jugar online con registro completo',
    description: 'El boton Jugar online ya no depende del ping ni de WebView2: abre MuzicMania en el navegador, registra cada intento en el log y prueba cmd, rundll32 y ShellExecute si el navegador predeterminado falla.',
    date: '2026-12-13',
    author: 'CiszukoAntony',
    types: ['fix', 'ux'],
    likes: 0,
    details: [
      { text: 'Jugar online abre la web aunque el ping inicial falle.', type: 'fix' },
      { text: 'Se registran play_online_requested, browser_open_ok y play_online_failed.', type: 'fix' },
      { text: 'Si el navegador predeterminado falla, se prueban fallbacks de Windows.', type: 'fix' },
      { text: 'Prueba de humo con --test-play sin abrir la interfaz.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.20-beta',
    version: 'LAUNCHER V2.6.20 BETA',
    code: 'L-2620-BETA',
    title: 'Jugar online abre en el navegador',
    description: 'El botón Jugar online abre MuzicMania en el navegador del sistema. Se elimina la ventana WebView2 que se quedaba en blanco o bloqueaba la creación en algunos equipos.',
    date: '2026-12-13',
    author: 'CiszukoAntony',
    types: ['fix', 'ux'],
    likes: 0,
    details: [
      { text: 'Jugar online abre la web en el navegador predeterminado.', type: 'fix' },
      { text: 'El launcher pasa usuario, avatar y VIP en la URL.', type: 'fix' },
      { text: 'Sin ventanas blancas ni bloqueos de WebView2.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.19-beta',
    version: 'LAUNCHER V2.6.19 BETA',
    code: 'L-2619-BETA',
    title: 'Ventana del juego aislada y fallback rápido',
    description: 'La ventana del juego usa un perfil WebView2 propio y, si no pinta en 15 segundos, abre MuzicMania en el navegador. Se acabaron las ventanas blancas.',
    date: '2026-12-12',
    author: 'CiszukoAntony',
    types: ['fix', 'perf'],
    likes: 0,
    details: [
      { text: 'Perfil WebView2 independiente para el juego (sin caché compartida con el launcher).', type: 'fix' },
      { text: 'Fallback al navegador en 15 s en vez de 30 s.', type: 'perf' },
      { text: 'Log main_window_created para diagnosticar aperturas.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.18-beta',
    version: 'LAUNCHER V2.6.18 BETA',
    code: 'L-2618-BETA',
    title: 'Fin de las ventanas blancas y aviso de conexión',
    description: 'El juego se abre con una pantalla de carga propia y, si WebView2 no pinta la web en 30 segundos, se abre en el navegador. Reconectar ya no lanza una ventana blanca y el callback OAuth muestra cuenta atrás y cierra la pestaña.',
    date: '2026-12-12',
    author: 'CiszukoAntony',
    types: ['fix', 'ux', 'sec'],
    likes: 0,
    details: [
      { text: 'Game loader local: la ventana del juego nunca arranca en blanco.', type: 'fix' },
      { text: 'Fallback automático al navegador si WebView2 no carga la web en 30 s.', type: 'fix' },
      { text: '“Reintentar conexión” y “Actualizar estado” solo actualizan la sesión; no abren el juego.', type: 'fix' },
      { text: 'Los botones de comprobar conexión se ocultan cuando ya estás online.', type: 'ux' },
      { text: 'Callback OAuth con cuenta atrás de 6 s y cierre real de la pestaña.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.17-beta',
    version: 'LAUNCHER V2.6.17 BETA',
    code: 'L-2617-BETA',
    title: 'OAuth estable y retorno al launcher',
    description: 'El callback local del OAuth deja de cerrarse ante favicon o peticiones previas; el navegador puede completar la vuelta al launcher sin ERR_CONNECTION_REFUSED.',
    date: '2026-12-12',
    author: 'CiszukoAntony',
    types: ['fix', 'sec'],
    likes: 0,
    details: [
      { text: 'El listener de 127.0.0.1 ignora favicon/robots y sigue escuchando hasta el callback real.', type: 'fix' },
      { text: 'Un callback inválido ya no desmonta el servidor local: permite reintentar y registra el motivo.', type: 'fix' },
      { text: 'Buffer de lectura ampliado para sesiones con avatar y token de launcher.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.6.11-beta',
    version: 'LAUNCHER V2.6.11 BETA',
    code: 'L-2611-BETA',
    title: 'Acceso con Google y GitHub desde el launcher',
    description: 'El launcher abre la ventana de CISZU ID con los botones de Google y GitHub; la sesión vuelve sola al hub y Google usa el callback propio de la web.',
    date: '2026-12-09',
    author: 'CiszukoAntony',
    types: ['add', 'ui', 'sec'],
    likes: 0,
    details: [
      { text: 'Botón «Entrar con Google o GitHub» en el login del splash.', type: 'add' },
      { text: 'La ventana web de CISZU ID devuelve la sesión al hub automáticamente al completar el acceso.', type: 'add' },
      { text: 'Google usa el callback propio de la web (sin el dominio de Supabase en el consentimiento).', type: 'sec' },
      { text: 'GitHub disponible como proveedor alternativo en las 4 webs y en el launcher.', type: 'add' },
    ],
  },
  {
    id: 'launcher-v2.6.10-beta',
    version: 'LAUNCHER V2.6.10 BETA',
    code: 'L-2610-BETA',
    title: 'VIP automático y sesión real en el juego',
    description: 'El launcher activa el VIP de las cuentas staff/VIP al iniciar sesión online y pasa tu identidad real al juego; se puede desactivar desde el hub y nunca funciona en modo invitado u offline.',
    date: '2026-12-09',
    author: 'CiszukoAntony',
    types: ['add', 'fix', 'sec', 'ux'],
    likes: 0,
    details: [
      { text: 'El payload de sesión incluye VIP calculado en el servidor (rol vip o staff).', type: 'add' },
      { text: 'El juego recibe nombre, usuario y avatar de la sesión online del launcher en la tarjeta del jugador.', type: 'fix' },
      { text: 'Insignia VIP junto al jugador y publicidad premium desactivada dentro del juego.', type: 'add' },
      { text: 'Interruptor “VIP activo · automático” en la cuenta del hub para que el staff pueda desactivarlo.', type: 'ux' },
      { text: 'El parámetro VIP solo se honra dentro del webview del launcher; nunca en invitado local ni offline.', type: 'sec' },
    ],
  },
  {
    id: 'launcher-v2.6.3-beta',
    version: 'LAUNCHER V2.6.3 BETA',
    code: 'L-263-BETA',
    title: 'Login Directo y Actualizador con Reapertura',
    description: 'CISZU ID se inicia dentro del launcher sin webview, el instalador vuelve a mostrar su progreso y relanza la app al terminar; los logs ya se pueden seleccionar y copiar.',
    date: '2026-12-07',
    author: 'CiszukoAntony',
    types: ['fix', 'sec', 'ui', 'ux'],
    likes: 0,
    details: [
      { text: 'Formulario directo de correo y contraseña contra /api/launcher/login; se elimina el webview que quedaba en blanco.', type: 'fix' },
      { text: 'Servicio disponible cambia a rojo y bloquea el inicio si el auth falla; botón de invitado renombrado a “Explorar como invitado”.', type: 'ux' },
      { text: 'El instalador se ejecuta con su interfaz, espera a terminar y relanza MuzicMania automáticamente.', type: 'fix' },
      { text: 'Logs y mensajes de error se pueden seleccionar y copiar.', type: 'ui' },
      { text: 'Actualización obligatoria: las versiones anteriores a 2.6.3 quedan bloqueadas por el arreglo crítico de login.', type: 'sec' },
    ],
  },
  {
    id: 'launcher-v2.6.2-beta',
    version: 'LAUNCHER V2.6.2 BETA',
    code: 'L-262-BETA',
    title: 'Instalador Oscuro y Login Corregido',
    description: 'El instalador arranca en oscuro, estrena botón de tema y un modo claro legible; la ventana de CISZU ID ya no hereda zoom ni tema y el launcher exige sesión para online.',
    date: '2026-12-07',
    author: 'CiszukoAntony',
    types: ['fix', 'ui', 'ux'],
    likes: 0,
    details: [
      { text: 'Instalador con tema oscuro por defecto y botón de tema en la barra de título.', type: 'ui' },
      { text: 'Modo claro del instalador corregido: paneles, barra, consola y textos legibles.', type: 'fix' },
      { text: 'Ventana de login más grande; fuerza tema oscuro y zoom 100 % para evitar la pantalla en blanco.', type: 'fix' },
      { text: 'Instalación silenciosa, recuperación del setup y limpieza de la notificación de update.', type: 'fix' },
      { text: 'Jugar online exige sesión CISZU ID; el login tiene timeout y salida a invitado.', type: 'ux' },
      { text: 'Actualización obligatoria: las versiones anteriores a 2.6.2 quedan bloqueadas por el arreglo crítico de inicio de sesión.', type: 'sec' },
    ],
  },
  {
    id: 'launcher-v2.6.1-beta',
    version: 'LAUNCHER V2.6.1 BETA',
    code: 'L-261-BETA',
    title: 'Actualizador y Acceso Online',
    description: 'Corrige el flujo de actualización (botones duplicados, instalación silenciosa y recuperación tras reiniciar) y exige sesión CISZU ID para jugar online.',
    date: '2026-12-07',
    author: 'CiszukoAntony',
    types: ['fix', 'ux', 'sec'],
    likes: 0,
    details: [
      { text: 'Un solo botón de actualización cuando la versión más cercana y la última coinciden.', type: 'fix' },
      { text: 'Instalador NSIS en modo silencioso y elevado; si se cancela el UAC, el launcher sigue abierto con el error.', type: 'fix' },
      { text: 'Recupera el setup descargado tras reiniciar y limpia la notificación de actualización al instalar.', type: 'fix' },
      { text: 'Jugar online exige sesión CISZU ID; sin sesión se abre el login en lugar de una pantalla en blanco.', type: 'ux' },
      { text: 'Login con timeout de 20 s, mensaje claro y opción de continuar como invitado.', type: 'ux' },
    ],
  },
  {
    id: 'launcher-v2.6.0-beta',
    version: 'LAUNCHER V2.6.0 BETA',
    code: 'L-260-BETA',
    title: 'Mantenimiento, Seguridad y Paridad Total',
    description: 'Mantenimiento de diciembre: dependencias al día, auditoría sin vulnerabilidades, Linux y Windows en la misma versión y descargas verificadas.',
    date: '2026-12-06',
    author: 'CiszukoAntony',
    types: ['sec', 'fix', 'build', 'docs'],
    likes: 0,
    details: [
      { text: 'Dependencias actualizadas y auditadas: cross-spawn, glob, minimatch, tar, ws, terser y cookie sin avisos de seguridad.', type: 'sec' },
      { text: 'Windows y Linux comparten la misma versión 2.6.0 con instaladores firmados y manifiesto verificado.', type: 'build' },
      { text: 'Changelog interno del launcher al día, con fallback local actualizado y enlace directo a la web.', type: 'fix' },
      { text: 'Documentación legal y páginas de documentación revisadas en las cuatro webs.', type: 'docs' },
    ],
  },
  {
    id: 'launcher-v2.5.2-beta',
    version: 'LAUNCHER V2.5.2 BETA',
    code: 'L-252-BETA',
    title: 'Changelog Real, Configuración y Editor',
    description: 'Changelog conectado a la web, configuración con pestañas y sliders, nombres locales, controles personalizados y editor con flechas y varios niveles.',
    date: '2026-11-28',
    author: 'CiszukoAntony',
    types: ['add', 'ui', 'ux', 'fix', 'sec'],
    likes: 0,
    details: [
      { text: 'El hub carga los últimos cambios reales desde la web y mantiene un fallback local.', type: 'add' },
      { text: 'Configuración con General, Audio, Controles, Visuales, Offset, Accesibilidad y Debug.', type: 'ui' },
      { text: 'Nombres de J1/J2 editables y guardados solo en el equipo.', type: 'add' },
      { text: 'Controles personalizados y editor con pestañas Crear/Editar/Información.', type: 'add' },
      { text: 'Editor con flechas por carril, holds, minas, nuevos niveles y carga automática en Modo solo.', type: 'fix' },
      { text: 'Cierre de avisos CodeQL: validación de URLs de avatares y enlaces externos, y renderizado seguro del perfil local.', type: 'sec' },
    ],
  },
  {
    id: 'launcher-v2.5.1-beta',
    version: 'LAUNCHER V2.5.1 BETA',
    code: 'L-251-BETA',
    title: 'Splash Animado, Hub Centrado y Paridad Offline',
    description: 'El launcher estrena splash con isotipo y logotipo animados, hub centrado con changelog real, preferencias de notificaciones y un modo offline alineado con /play.',
    date: '2026-11-27',
    author: 'CiszukoAntony',
    types: ['ui', 'add', 'ux', 'fix'],
    likes: 0,
    details: [
      { text: 'Splash con isotipo, logotipo, parpadeo de carga y aviso de soporte por tardanza.', type: 'ui' },
      { text: 'Hub centrado, acciones apiladas, marco de avatar, fondo animado y tarjeta de últimos cambios conectada a la web.', type: 'ux' },
      { text: 'Preferencias de notificaciones: no molestar, sonidos, correo, autoeliminación y tipos capturados.', type: 'add' },
      { text: 'Shell offline con tipografías oficiales, sidebar y preview de /play, quickdocks de tema/idioma y editor con pestañas.', type: 'ui' },
      { text: 'Motor local con charts, holds, minas, vida, KPS, auto-pausa y cuenta atrás al reanudar.', type: 'fix' },
    ],
  },
  {
    id: 'launcher-v2.5.0-beta',
    version: 'LAUNCHER V2.5.0 BETA',
    code: 'L-250-BETA',
    title: 'Cuenta, Tema Claro y Notificaciones',
    description: 'Invitados persistentes, menú de cuenta, tema claro por defecto, notificaciones con logs y actualizaciones silenciosas cada minuto.',
    date: '2026-11-27',
    author: 'CiszukoAntony',
    types: ['add', 'ui', 'sec', 'ux'],
    likes: 0,
    details: [
      { text: 'Invitado GuestXXXXXX persistente compartido entre launcher, web y shell offline.', type: 'add' },
      { text: 'Menú de cuenta con configuración, conexión, cuenta y logout según el estado de sesión.', type: 'ux' },
      { text: 'Tema claro por defecto y selector claro/oscuro en Opciones.', type: 'ui' },
      { text: 'Bandeja de notificaciones con búsqueda, filtros, orden, leídas, borrado y logs locales.', type: 'add' },
      { text: 'Chequeo silencioso de actualizaciones cada 60 s e icono en la barra de ventana.', type: 'add' },
    ],
  },
  {
    id: 'launcher-v2.4.2-beta',
    version: 'LAUNCHER V2.4.2 BETA',
    code: 'L-242-BETA',
    title: 'Telemetría del Ecosistema',
    description: 'Launcher, instaladores, webs y bot envían eventos técnicos verificables para analítica, seguridad y soporte, con opt-out en launcher y web.',
    date: '2026-11-18',
    author: 'CiszukoAntony',
    types: ['add', 'build', 'sec', 'ux'],
    likes: 0,
    details: [
      { text: 'Endpoint central de telemetría con validación, rate limit, IP/país y almacenamiento server-only.', type: 'build' },
      { text: 'Launcher con heartbeat, online/offline, sesión y cola de eventos; se puede desactivar en ajustes.', type: 'add' },
      { text: 'Setup y desinstalador registran instalación, actualización y motivo de desinstalación sin opt-out.', type: 'sec' },
      { text: 'Webs y bot envían uso, dispositivo, versión y comandos; la web permite desactivar telemetría en cuenta.', type: 'add' },
      { text: 'Parser de versiones e IP sin regex polinómicas para cerrar la alerta CodeQL de acceso.', type: 'sec' },
    ],
  },
  {
    id: 'launcher-v2.4.1-beta',
    version: 'LAUNCHER V2.4.1 BETA',
    code: 'L-241-BETA',
    title: 'Bienvenida, Tutorial y Login CISZU ID',
    description: 'El primer arranque estrena bienvenida exclusiva, tutorial guiado y acceso CISZU ID con sesión recordada; el hub distingue primera vez.',
    date: '2026-11-18',
    author: 'CiszukoAntony',
    types: ['ui', 'ux', 'add'],
    likes: 0,
    details: [
      { text: 'Pantalla de bienvenida exclusiva antes del tutorial en el primer inicio.', type: 'ui' },
      { text: 'El login aparece después del tutorial, antes del hub; solo inicio de sesión, sin registro local.', type: 'add' },
      { text: 'CISZU ID conserva OAuth, recuperación, 2FA, CAPTCHA, soporte y opción Recordarme.', type: 'add' },
      { text: 'El hub muestra un mensaje especial de primera vez y vuelve a “bienvenido de vuelta” en sesiones posteriores.', type: 'ux' },
      { text: 'La sesión se guarda si Recordarme está activo; si no, se mantiene solo durante la sesión actual.', type: 'add' },
    ],
  },
  {
    id: 'launcher-v2.4.0-beta',
    version: 'LAUNCHER V2.4.0 BETA',
    code: 'L-240-BETA',
    title: 'Política de Versiones y Bloqueos de Seguridad',
    description: 'El launcher incorpora manifiesto firmado, canales, rangos de actualización, bloqueos obligatorios y avisos con elección del usuario.',
    date: '2026-11-18',
    author: 'CiszukoAntony',
    types: ['sec', 'build', 'add', 'ui', 'ux'],
    likes: 0,
    details: [
      { text: 'Manifiesto firmado Ed25519 con caché local y política embebida para funcionar sin conexión.', type: 'sec' },
      { text: 'Actualizaciones opcionales con opción de quedarse, ir a la más nueva, a la más cercana o elegir del rango.', type: 'ux' },
      { text: 'Bloqueos obligatorios por soporte o seguridad: hub, online y offline quedan desactivados hasta actualizar.', type: 'sec' },
      { text: 'Canales beta/release con aviso de cambio, elección recordada y opción automática configurable.', type: 'add' },
      { text: 'Validación de OS/arquitectura, checksum de descargas, error con reintento, descarga manual y soporte.', type: 'build' },
    ],
  },
  {
    id: 'launcher-v2.3.2-beta',
    version: 'LAUNCHER V2.3.2 BETA',
    code: 'L-232-BETA',
    title: 'Launcher Beta con Versiones y Hub Inteligente',
    description: 'El launcher estrena registro de versiones por canal, comparación de builds en el hub y una interfaz más limpia con isotipo y barra propia.',
    date: '2026-11-18',
    author: 'CiszukoAntony',
    types: ['build', 'add', 'ui', 'ux'],
    likes: 0,
    details: [
      { text: 'Cada build se archiva por versión de launcher, canal y sistema operativo, con metadatos, SHA256 y changelog.', type: 'build' },
      { text: 'La web de descargas muestra el historial con búsqueda, filtros por canal y orden por fecha o versión.', type: 'add' },
      { text: 'El hub compara la versión instalada con la del instalador y bloquea reinstalaciones que degraden la app.', type: 'ux' },
      { text: 'El launcher y los setups usan el isotipo y una barra de ventana personalizada; se eliminaron logos y textos duplicados.', type: 'ui' },
      { text: 'El updater distingue entre conexión fallida, versión del repositorio más nueva y versión local más reciente, sin degradar.', type: 'add' },
    ],
  },
  {
    id: 'patch-v2.7.0',
    version: 'PATCH V2.7.0',
    code: 'P-270-LB',
    title: 'Icono de Biblioteca con Identidad Propia',
    description: 'La Biblioteca deja la nota musical genérica y usa el isotipo de MuzicMania en gris.',
    date: '2026-09-28',
    author: 'CiszukoAntony',
    types: ['ui', 'ux'],
    likes: 0,
    details: [
      { text: 'El enlace Biblioteca del navbar y del footer usa el isotipo de MuzicMania en gris en lugar de la nota musical.', type: 'ui' },
      { text: 'El icono se resuelve por el CDN del ecosistema, con la misma estrategia que el resto de assets.', type: 'ux' },
    ],
  },
  {
    id: 'patch-v2.6.0',
    version: 'PATCH V2.6.0',
    code: 'P-260-MX',
    title: 'Registro Compartido y Changelogs en Vivo',
    description: 'El registro del ecosistema adopta la lógica compartida (@ciszunetwork/utils/changelog) y acepta entradas publicadas en vivo desde el devcon.',
    date: '2026-09-16',
    author: 'CiszukoAntony',
    types: ['refactor', 'add', 'build'],
    likes: 0,
    details: [
      { text: 'La búsqueda, el filtrado, el orden y la paginación pasan al paquete compartido, con tests unitarios.', type: 'refactor' },
      { text: 'Las entradas publicadas desde el devcon se fusionan con las declaradas en el código.', type: 'add' },
      { text: 'Icono propio por entrada (32 SVG disponibles) con el catálogo extendido de la web.', type: 'add' },
      { text: 'Modo local de previsualización leído por /api/changelogs/debug.', type: 'build' },
    ],
  },
  {
    id: 'patch-v2.5.0',
    version: 'PATCH V2.5.0',
    code: 'P-250-MX',
    title: 'Internacionalización, Tema Claro y Rutas en Inglés',
    description: 'La web se vuelve bilingüe, estrena tema claro y unifica sus rutas en inglés con redirecciones permanentes.',
    date: '2026-09-10',
    author: 'CiszukoAntony',
    types: ['add', 'ux', 'refactor'],
    likes: 0,
    details: [
      { text: 'Sistema i18n completo con persistencia del idioma elegido.', type: 'add' },
      { text: 'Tema claro terminado con contrastes revisados en toda la interfaz.', type: 'ux' },
      { text: 'Rutas unificadas en inglés con redirects permanentes desde las antiguas.', type: 'refactor' },
      { text: 'Navbar con dropdown Information al final y etiquetas al pasar el cursor.', type: 'ux' },
    ],
  },
  {
    id: 'patch-v2.4.6',
    version: 'PATCH V2.4.6',
    code: 'P-246-MX',
    title: 'Sección del Ecosistema y Marca Ciszu Network',
    description: 'Se estandariza la sección Project provided by CiszuNetwork en las cuatro webs y se refuerza la identidad visual del reproductor.',
    date: '2026-09-12',
    author: 'CiszukoAntony',
    types: ['ui', 'style', 'feat'],
    likes: 0,
    details: [
      { text: 'Componente EcosystemSection compartido y desplegado en todas las webs.', type: 'ui' },
      { text: 'Isotipos, botones degradados y modales con el nuevo estilo de marca.', type: 'style' },
      { text: 'Home con secciones de novedades y accesos directos renovados.', type: 'feat' },
    ],
  },
  {
    id: 'patch-v2.4.5',
    version: 'PATCH V2.4.5',
    code: 'P-245-MX',
    title: 'Estadísticas y Contacto Sin Maps',
    description: 'Las páginas de estadísticas y contacto se reescriben: gráficos reparados y formulario de contacto propio como referencia del ecosistema.',
    date: '2026-09-11',
    author: 'CiszukoAntony',
    types: ['rework', 'perf', 'fix'],
    likes: 0,
    details: [
      { text: 'El formulario de contacto se convierte en la referencia replicada por las demás webs.', type: 'rework' },
      { text: 'Retirada la dependencia de Google Maps y reducido el peso de la página.', type: 'perf' },
      { text: 'Iconos de estadísticas reparados (chart-bar) y gráficos sin desbordes.', type: 'fix' },
    ],
  },
  {
    id: 'patch-v2.4.0',
    version: 'PATCH V2.4.0',
    code: 'P-240-CD',
    title: 'CDN Unificado y Seguridad de Base de Datos',
    description: 'Integración del sistema híbrido CDN/local en todos los websites, corrección de advertencias de seguridad en Supabase, protección contra XSS y SQL injection, y sistema de backup de base de datos.',
    date: '2026-07-29',
    author: 'CiszukoAntony',
    types: ['build', 'sec', 'refactor'],
    likes: 0,
    details: [
      { text: 'Nuevo paquete @ciszunetwork/cdn con resolveIcon() y AssetResolver para resolución híbrida CDN/local.', type: 'build' },
      { text: 'Integración CDN en los 4 websites: ciszunetwork, ciszukoantony, muzicmania y ciszubot.', type: 'build' },
      { text: 'Corrección de 27 advertencias Security Advisor en Supabase (funciones SECURITY INVOKER, permisos anon).', type: 'sec' },
      { text: 'Protección XSS implementada en formularios de búsqueda y autenticación (escapeHtml).', type: 'sec' },
      { text: 'Validación de seguridad contra SQL injection en scripts de migración y herramientas de desarrollo.', type: 'sec' },
      { text: 'Sistema de backup de base de datos vía Management API + pg_dump.', type: 'refactor' },
      { text: 'Upload inteligente al CDN con diff-check (solo archivos nuevos o modificados).', type: 'refactor' },
      { text: 'Migraciones 08-10: initplan wrapping, policies mergeadas, duplicate policies eliminadas.', type: 'sec' },
    ]
  },
  {
    id: 'patch-v2.3.0',
    version: 'PATCH V2.3.0',
    code: 'P-230-DL',
    title: 'Sincronización de Descargas',
    description: 'Corrección de arquitectura de descargas multiplataforma, regeneración de documentación y ajustes en la lógica de caché de instaladores.',
    date: '2026-06-10',
    author: 'CiszukoAntony',
    types: ['hotfix', 'build', 'docs'],
    likes: 0,
    details: [
      { text: 'Eliminación de arquitectura x86 del selector de descargas.', type: 'hotfix' },
      { text: 'Sincronización de instaladores Tauri compilados con la página de descargas.', type: 'build' },
      { text: 'Actualización de licencias con marca Ciszu Network.', type: 'docs' },
      { text: 'Generación masiva de documentación (txt, md, pdf, docx) con branding oficial.', type: 'docs' }
    ]
  },
  {
    id: 'patch-v2.3.1',
    version: 'PATCH V2.3.1',
    code: 'P-231-BR',
    title: 'Consistencia de Contenido Legal',
    description: 'Sincronización profunda de documentos legales entre todas las páginas web y formatos descargables, corrección de fechas y regeneración de paquetes comprimidos.',
    date: '2026-06-10',
    author: 'CiszukoAntony',
    types: ['docs', 'bugfix', 'build'],
    likes: 0,
    details: [
      { text: 'Sincronización de Términos, Licencia y Reglas entre web (14/9/17 artículos) y todos los formatos descargables.', type: 'docs' },
      { text: 'Corrección de fecha desactualizada en la página de Reglas (2026-04-18 → 2026-06-10).', type: 'bugfix' },
      { text: 'Regeneración completa de PDF, DOCX, ZIP, RAR y 7z con contenido consistente.', type: 'build' },
      { text: 'Mejora en el parseo de documentos para preservar estructura de artículos numerados.', type: 'docs' }
    ]
  },
  {
    id: 'patch-v2.2.8',
    version: 'PATCH V2.2.8',
    code: 'P-228-FX',
    title: 'Estabilización de Producción',
    description: 'Resolución de bloqueos de despliegue en Vercel, corrección del motor de audio y ajuste de interfaces para diversas resoluciones.',
    date: '2026-05-04',
    author: 'CiszukoAntony',
    types: ['hotfix', 'bugfix', 'ui'],
    likes: 0,
    details: [
      { text: 'Eliminación de la cabecera X-Frame-Options para restaurar la vista previa en Vercel.', type: 'hotfix' },
      { text: 'Implementación de audioContext.resume() en Zustand para saltar la política de Autoplay.', type: 'bugfix' },
      { text: 'Redimensionamiento fluido del imagotipo en la página de información.', type: 'ui' }
    ]
  },
  {
    id: 'beta-v2.0.4',
    version: 'BETA V2.0.4',
    code: 'B-204-NX',
    title: 'Sincronización del Nexo',
    description: 'Optimización crítica de protocolos de comunicación y refinamiento de la interfaz de usuario para el lanzamiento público.',
    date: '2024-04-25',
    author: 'CiszukoAntony',
    types: ['hotfix', 'perf', 'ui'],
    likes: 0,
    details: [
      { text: 'Implementación de compresión de datos Gzip para respuestas del servidor.', type: 'perf' },
      { text: 'Corrección de desbordamiento visual en el panel de navegación móvil.', type: 'hotfix' },
      { text: 'Nuevos efectos de cristalografía en botones de acción principal.', type: 'ui' },
      { text: 'Sincronización de estados de carga con Supabase.', type: 'node' }
    ]
  },
  {
    id: 'beta-v2.0.3',
    version: 'BETA V2.0.3',
    code: 'B-203-DB',
    title: 'Arquitectura de Datos',
    description: 'Migración completa a Supabase y fortalecimiento de esquemas de seguridad.',
    date: '2024-04-20',
    author: 'CiszukoAntony',
    types: ['sec', 'refactor', 'build'],
    likes: 0,
    details: [
      { text: 'Refactorización de controladores de autenticación.', type: 'refactor' },
      { text: 'Implementación de RLS (Row Level Security) en todas las tablas.', type: 'sec' },
      { text: 'Optimización de scripts de despliegue en Vercel.', type: 'build' },
      { text: 'Nueva validación de integridad de archivos en subida.', type: 'sec' }
    ]
  },
  {
    id: 'beta-v2.0.2',
    version: 'BETA V2.0.2',
    code: 'B-202-FE',
    title: 'Interacción Sonora',
    description: 'Mejoras profundas en la experiencia del usuario y sistema de audio-reactividad.',
    date: '2024-04-15',
    author: 'CiszukoAntony',
    types: ['feat', 'ux', 'style'],
    likes: 0,
    details: [
      { text: 'Nuevo motor de partículas reactivas al ritmo de la música.', type: 'feat' },
      { text: 'Mejora en la latencia de respuesta táctil en dispositivos móviles.', type: 'ux' },
      { text: 'Paleta de colores neón expandida con soporte para temas personalizados.', type: 'style' },
      { text: 'Integración de pre-escucha de tracks sin recarga de página.', type: 'ux' }
    ]
  },
  {
    id: 'beta-v2.0.1',
    version: 'BETA V2.0.1',
    code: 'B-201-UX',
    title: 'Protocolos de Experiencia',
    description: 'Ajustes de flujo y corrección de comportamientos anómalos en el sistema de búsqueda.',
    date: '2024-04-10',
    author: 'CiszukoAntony',
    types: ['bugfix', 'ux', 'docs'],
    likes: 0,
    details: [
      { text: 'Corrección de bucle infinito en resultados de búsqueda vacíos.', type: 'bugfix' },
      { text: 'Añadida documentación técnica inicial para contribuyentes.', type: 'docs' },
      { text: 'Mejorado el contraste de texto en áreas de baja visibilidad.', type: 'ux' },
      { text: 'Soporte para navegación por teclado en la galería de tracks.', type: 'ux' }
    ]
  },
  {
    id: 'v1.9.9',
    version: 'LEGACY V1.9.9',
    code: 'L-199-SY',
    title: 'Cierre del Sistema Alpha',
    description: 'Preparación para la gran transición a la arquitectura Beta V2.0.',
    date: '2024-03-30',
    author: 'CiszukoAntony',
    types: ['chore', 'sync', 'node'],
    likes: 0,
    details: [
      { text: 'Limpieza de dependencias obsoletas del motor Alpha.', type: 'chore' },
      { text: 'Sincronización final de bases de datos heredadas.', type: 'sync' },
      { text: 'Ajuste de límites de memoria en nodos de procesamiento.', type: 'node' },
      { text: 'Backup integral del historial de transacciones.', type: 'chore' }
    ]
  },
  {
    id: 'perf-ref-001',
    version: 'CORE UPDATE',
    code: 'C-001-PF',
    title: 'Motores de Alto Rendimiento',
    description: 'Actualización masiva de rendimiento enfocada en la carga de activos pesados.',
    date: '2024-04-26',
    author: 'CiszukoAntony',
    types: ['perf', 'refactor', 'test'],
    likes: 0,
    details: [
      { text: 'Reducción del 40% en el tiempo de carga inicial de la aplicación.', type: 'perf' },
      { text: 'Migración de lógica pesada a Web Workers para evitar bloqueos del hilo principal.', type: 'refactor' },
      { text: 'Suite de tests automatizados para validar estabilidad de carga.', type: 'test' }
    ]
  }
];














