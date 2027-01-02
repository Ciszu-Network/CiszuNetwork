'use client';

import React from 'react';
import Link from 'next/link';
import { Icon } from '../Icon';

export type InfoEcosystemSite = 'ciszunetwork' | 'ciszubot' | 'ciszukoantony' | 'muzicmania';

interface Props {
  site: InfoEcosystemSite;
  /** Código de idioma de la web activa (es-*, en-*). */
  lang?: string;
  className?: string;
}

type Accent = 'blue' | 'cyan' | 'pink' | 'purple' | 'green' | 'yellow';

const ACCENT: Record<Accent, { text: string; bg: string; border: string; dot: string }> = {
  blue: { text: 'text-neon-blue', bg: 'bg-neon-blue/10', border: 'border-neon-blue/30', dot: 'bg-neon-blue' },
  cyan: { text: 'text-neon-cyan', bg: 'bg-neon-cyan/10', border: 'border-neon-cyan/30', dot: 'bg-neon-cyan' },
  pink: { text: 'text-neon-pink', bg: 'bg-neon-pink/10', border: 'border-neon-pink/30', dot: 'bg-neon-pink' },
  purple: { text: 'text-neon-purple', bg: 'bg-neon-purple/10', border: 'border-neon-purple/30', dot: 'bg-neon-purple' },
  green: { text: 'text-neon-green', bg: 'bg-neon-green/10', border: 'border-neon-green/30', dot: 'bg-neon-green' },
  yellow: { text: 'text-neon-yellow', bg: 'bg-neon-yellow/10', border: 'border-neon-yellow/30', dot: 'bg-neon-yellow' },
};

interface Card {
  icon: string;
  accent: Accent;
  tag: string;
  title: string;
  body: string;
  bullets: string[];
}

interface Stat {
  value: string;
  label: string;
  sub: string;
}

const SITE_NAMES: Record<InfoEcosystemSite, { es: string; en: string }> = {
  ciszunetwork: { es: 'Ciszu Network', en: 'Ciszu Network' },
  ciszubot: { es: 'CiszuBot', en: 'CiszuBot' },
  ciszukoantony: { es: 'Ciszuko Antony', en: 'Ciszuko Antony' },
  muzicmania: { es: 'MuzicMania', en: 'MuzicMania' },
};

const SITE_STATS: Record<InfoEcosystemSite, { es: Stat[]; en: Stat[] }> = {
  ciszunetwork: {
    es: [
      { value: '4', label: 'Webs activas', sub: 'Cloudflare Workers + fachada FreeDomain' },
      { value: '125', label: 'Docs técnicos', sub: 'Fuente de verdad del ecosistema' },
      { value: 'CISZU ID', label: 'Cuenta única', sub: '2FA, passkeys, API tokens y recuperación' },
      { value: '15 días', label: 'Ciclo de eliminación', sub: 'Suspensión, anonimización y recuperación' },
    ],
    en: [
      { value: '4', label: 'Live websites', sub: 'Cloudflare Workers + FreeDomain facade' },
      { value: '125', label: 'Technical docs', sub: 'Ecosystem source of truth' },
      { value: 'CISZU ID', label: 'Single account', sub: '2FA, passkeys, API tokens and recovery' },
      { value: '15 days', label: 'Deletion lifecycle', sub: 'Suspension, anonymisation and recovery' },
    ],
  },
  ciszubot: {
    es: [
      { value: 'v3.20.4', label: 'Versión del bot', sub: 'Bot-Hosting 24/7 con heartbeat cada 60 s' },
      { value: '179', label: 'Comandos registrados', sub: '100 slash activos en Discord · 13 categorías' },
      { value: '4', label: 'Variantes de idioma', sub: 'es-Latam, es-ES, en-US y en-UK' },
      { value: '100%', label: 'Gratis', sub: 'Sin pay-to-win ni funciones bloqueadas' },
    ],
    en: [
      { value: 'v3.20.4', label: 'Bot version', sub: '24/7 on Bot-Hosting with 60s heartbeat' },
      { value: '179', label: 'Registered commands', sub: '100 active slash commands · 13 categories' },
      { value: '4', label: 'Language variants', sub: 'es-Latam, es-ES, en-US and en-UK' },
      { value: '100%', label: 'Free', sub: 'No pay-to-win or locked features' },
    ],
  },
  ciszukoantony: {
    es: [
      { value: '2027', label: 'Portfolio al día', sub: 'Cloudflare Workers + fachada FreeDomain' },
      { value: '2FA', label: 'CISZU ID seguro', sub: 'Passkeys, OTP y códigos de recuperación' },
      { value: 'PDWA', label: 'App instalable', sub: 'Instalación desde el navegador' },
      { value: '100%', label: 'Autoría propia', sub: 'Código, diseño, música y arte' },
    ],
    en: [
      { value: '2027', label: 'Up-to-date portfolio', sub: 'Cloudflare Workers + FreeDomain facade' },
      { value: '2FA', label: 'Secure CISZU ID', sub: 'Passkeys, OTP and recovery codes' },
      { value: 'PDWA', label: 'Installable app', sub: 'Install straight from the browser' },
      { value: '100%', label: 'Original work', sub: 'Code, design, music and art' },
    ],
  },
  muzicmania: {
    es: [
      { value: '100', label: 'Niveles CC BY 4.0', sub: '55 álbumes reales con portada, disco y fondos' },
      { value: '2.6.49', label: 'Launcher beta', sub: 'Windows, Linux, macOS, Flatpak, Snap y Arch' },
      { value: 'Ranked 1v1', label: 'Multijugador competitivo', sub: 'Divisiones, ELO, temporadas y anti-cheat' },
      { value: 'Álbum', label: 'Modo gauntlet', sub: 'Paciencia, sanidad, ciclos y desbloqueos' },
    ],
    en: [
      { value: '100', label: 'CC BY 4.0 levels', sub: '55 real albums with covers, discs and backgrounds' },
      { value: '2.6.49', label: 'Beta launcher', sub: 'Windows, Linux, macOS, Flatpak, Snap and Arch' },
      { value: 'Ranked 1v1', label: 'Competitive multiplayer', sub: 'Divisions, ELO, seasons and anti-cheat' },
      { value: 'Album', label: 'Gauntlet mode', sub: 'Patience, sanity, cycles and unlocks' },
    ],
  },
};

const SITE_CARDS: Record<InfoEcosystemSite, { es: Card[]; en: Card[] }> = {
  ciszunetwork: {
    es: [
      {
        icon: 'server',
        accent: 'blue',
        tag: 'Sede',
        title: 'Un ecosistema, cuatro webs activas y un juego de ritmo',
        body: 'Ciszu Network coordina CiszuNetwork, CiszukoAntony, CiszuBot y MuzicMania desde un monorepo pnpm con paquetes compartidos (@ciszu/ui, db, utils, cdn, email, payments) y Supabase Postgres con RLS.',
        bullets: ['Cloudflare Workers (vinext) como hosting primario, fachada FreeDomain y Vercel pausado como respaldo', 'CI/CD en GitHub Actions con lint, tests, SAST/DAST, CodeQL y UptimeRobot/ntfy', 'Documentación como fuente de verdad: 125 documentos técnicos'],
      },
      {
        icon: 'shield',
        accent: 'pink',
        tag: 'Cuenta',
        title: 'Ciclo de cuenta CISZU ID 2027',
        body: 'Un solo CISZU ID en todas las webs con autenticación por capas (contraseña + MFA opcional: email OTP, TOTP, SMS, passkeys/llaves de seguridad y códigos de recuperación), API tokens por web y preferencias sincronizadas.',
        bullets: ['Eliminación = suspensión 15 días, anonimización pública Deleted Account y recuperación dentro de la ventana', 'Tras recuperar hay bloqueo de 30 días sin borrar; al finalizar se invalidan credenciales y UUID/correo quedan vinculados', 'Baneos y mutes sobreviven a eliminación y re-registro por UUID/IP; cierre remoto de sesiones por rango'],
      },
      {
        icon: 'lock',
        accent: 'purple',
        tag: 'Privacidad',
        title: 'Perfil restringido y control de datos',
        body: 'El perfil @ciszukoantony está protegido por una contraseña CZP- validada en servidor y almacenada en el vault (cookie HMAC). La privacidad controla la visibilidad; la eliminación respalda todos los perfiles por schema y los restaura al recuperar.',
        bullets: ['Cookie HttpOnly firmada, rate limit y redirección al fallar la contraseña', 'Anonimización pública de bio, avatar, redes, likes y banners', 'Respaldos de eliminación por schema en account_deletions'],
      },
      {
        icon: 'support',
        accent: 'cyan',
        tag: 'Soporte',
        title: 'Soporte, contacto y feedback reales',
        body: 'Las 4 webs montan la experiencia compartida de soporte: tickets con hilo en base de datos, aviso por correo y referencia de seguimiento; contacto y feedback con validación, país/dispositivo y referencia; inbox de staff con selects e iconos estilizados.',
        bullets: ['Límite de 3 tickets activos, rate limits y fallback de correo', 'Apelaciones de sanciones y denuncias desde MuzicMania', 'Inbox unificado y acciones de moderación con jerarquía de rango'],
      },
      {
        icon: 'users',
        accent: 'green',
        tag: 'Operación',
        title: 'Moderación, testing y documentación',
        body: 'Las herramientas de staff incluyen moderación por rangos, step-up, registros de auditoría, testing accounts creadas como usuarios reales de auth limitadas a webs seleccionadas y paridad web/devcon para cierre de sesiones y sanciones.',
        bullets: ['Modal de ban/mute con motivo, fecha, actor y vigencia (público + anticheat)', 'Testing accounts con auth user, perfiles solo en webs elegidas y credenciales PBKDF2', 'Documentación de proyectos, docs públicos y formatos docx/pdf/txt/md refrescados a 2027'],
      },
    ],
    en: [
      {
        icon: 'server',
        accent: 'blue',
        tag: 'Headquarters',
        title: 'One ecosystem, four live webs and a rhythm game',
        body: 'Ciszu Network coordinates CiszuNetwork, CiszukoAntony, CiszuBot and MuzicMania from a pnpm monorepo with shared packages (@ciszu/ui, db, utils, cdn, email, payments) and Supabase Postgres with RLS.',
        bullets: ['Cloudflare Workers (vinext) as primary hosting, FreeDomain facade and Vercel paused fallback', 'GitHub Actions CI/CD with lint, tests, SAST/DAST, CodeQL and UptimeRobot/ntfy', 'Documentation as source of truth: 125 technical docs'],
      },
      {
        icon: 'shield',
        accent: 'pink',
        tag: 'Account',
        title: 'CISZU ID 2027 lifecycle',
        body: 'One CISZU ID across every website with layered authentication (password + optional MFA: email OTP, TOTP, SMS, passkeys/security keys and recovery codes), API tokens per website and synchronized preferences.',
        bullets: ['Deletion = 15-day suspension, public Deleted Account anonymisation and recovery within the window', 'After recovery a 30-day no-delete lock; after 15 days credentials are invalidated and UUID/email stay linked', 'Bans and mutes survive deletion and re-registration by UUID/IP; remote session revocation by rank'],
      },
      {
        icon: 'lock',
        accent: 'purple',
        tag: 'Privacy',
        title: 'Restricted profile and data controls',
        body: 'The @ciszukoantony profile is protected by a server-validated CZP- password stored in the vault (HMAC cookie). Privacy settings control visibility; account deletion backs up all profiles across schemas and restores them on recovery.',
        bullets: ['HttpOnly signed cookie, rate limit and redirect out on wrong password', 'Public anonymisation of bio, avatar, socials, likes and banners', 'Deletion backups per schema in account_deletions'],
      },
      {
        icon: 'support',
        accent: 'cyan',
        tag: 'Support',
        title: 'Real support, contact and feedback',
        body: 'Every website mounts the shared support experience: tickets with database thread, email notification and tracking reference; contact and feedback forms with validation, country/device fields and reference; staff inbox with styled selects and filters.',
        bullets: ['3 active tickets limit, rate limits and fallback email delivery', 'Appeals for sanctions and reports from MuzicMania', 'Unified inbox and moderation actions with rank hierarchy'],
      },
      {
        icon: 'users',
        accent: 'green',
        tag: 'Operations',
        title: 'Moderation, testing and documentation',
        body: 'Staff tools include ranked moderation, step-up elevation, audit logs, testing accounts provisioned as real auth users limited to selected websites, and prod/devcon parity for session revocation and sanctions.',
        bullets: ['Ban/mute modal with reason, date, actor and expiry (public + anticheat)', 'Testing accounts with auth user, profiles only on chosen websites and PBKDF2 credentials', 'All project docs, public docs and docx/pdf/txt/md refreshed to 2027'],
      },
    ],
  },
  ciszubot: {
    es: [
      {
        icon: 'gamepad',
        accent: 'blue',
        tag: 'Bot',
        title: 'CiszuBot v3.20.4 · 179 comandos',
        body: 'El bot corre 24/7 en Bot-Hosting con heartbeat cada 60 segundos. Tiene 13 categorías: configuración, diversión, economía, información, moderación, música, niveles, social, utilidad, presentación, secreto, general y +18, con prefijo cz! y slash commands.',
        bullets: ['100 slash commands registrados (límite de la API de Discord)', 'Módulos de economía, niveles, música, sorteos, encuestas, tickets, Automod y alianzas', 'Contenido NSFW protegido con tres candados'],
      },
      {
        icon: 'chart-bar',
        accent: 'cyan',
        tag: 'Dashboard',
        title: 'Panel con acciones reales',
        body: 'El dashboard web administra cada módulo por servidor: canales, Automod, tickets, redes sociales, NSFW, roles, Premium y estadísticas. Usa la cola real de acciones del bot y muestra un estado auditable.',
        bullets: ['Canales contador: al crear se autoguarda y el bot crea/renombra el canal', 'Modal reutilizable «Requiere permisos» con enlace de re-invitación', 'Compositor reutilizable de Markdown de Discord con preview de canales, menciones y emojis'],
      },
      {
        icon: 'globe',
        accent: 'purple',
        tag: 'Idioma',
        title: 'Idioma instantáneo y estado en vivo',
        body: 'El idioma del servidor se guarda por guild y se aplica al instante: setlang responde en el idioma nuevo y comandos como hello, help y menús lo siguen. La web cambia entre es-Latam, es-ES, en-US y en-UK al momento.',
        bullets: ['Polling de heartbeat cada 60 s, refresco en foco/visibilidad/online', 'Tolerancia de 5 minutos y compensación de reloj del servidor', 'Sin falsos avisos de offline por estado local obsoleto'],
      },
      {
        icon: 'id-card',
        accent: 'pink',
        tag: 'CISZU ID',
        title: 'Cuenta segura y acceso testing',
        body: 'CISZU ID aporta 2FA, passkeys, API tokens y ciclo de cuenta al dashboard. Las testing accounts son usuarios reales de auth restringidos a las webs elegidas, con expiración, estado y sincronización de edición/eliminación.',
        bullets: ['Eliminación de cuenta: suspensión 15 días, recuperación y bloqueo de 30 días', 'Soporte con tickets, contacto y feedback con envío real de correo', 'Modal de ban/mute con motivo, fecha, actor y vigencia'],
      },
      {
        icon: 'shield',
        accent: 'green',
        tag: 'Estabilidad',
        title: 'Correcciones de estabilidad en producción',
        body: 'El rebuild incluye el arreglo del comando de casamiento (user_preferences), escrituras estrictas de configuración sin silenciar errores, recuperación de sincronización de contadores y preview Markdown que resuelve emojis custom y menciones.',
        bullets: ['Bundle de Bot-Hosting reconstruido con bindings nativos de Linux', 'Caché de configuración invalidada al fallar la escritura', 'Moderación y revocación de sesiones protegidas por jerarquía de rango'],
      },
    ],
    en: [
      {
        icon: 'gamepad',
        accent: 'blue',
        tag: 'Bot',
        title: 'CiszuBot v3.20.4 · 179 commands',
        body: 'The bot runs 24/7 on Bot-Hosting with a 60-second heartbeat. It ships 13 categories: configuration, fun, economy, information, moderation, music, levels, social, utility, presentation, secret, general and +18, with the cz! prefix and slash commands.',
        bullets: ['100 slash commands registered (Discord API limit)', 'Economy, levels, music, giveaways, polls, tickets, automod and alliance modules', 'NSFW gated behind three locks'],
      },
      {
        icon: 'chart-bar',
        accent: 'cyan',
        tag: 'Dashboard',
        title: 'Dashboard with real actions',
        body: 'The web dashboard manages every module per server: channels, automod, tickets, social feeds, NSFW, roles, premium and stats. It uses the real bot action queue and shows audit-friendly status.',
        bullets: ['Counter channels: create channel with autosave, the bot creates/renames it', 'Reusable "Permissions required" modal with re-invite link', 'Reusable Discord markdown composer with preview for channels, mentions and emojis'],
      },
      {
        icon: 'globe',
        accent: 'purple',
        tag: 'Language',
        title: 'Instant language and live status',
        body: 'Server language is stored per guild and applied immediately: setlang replies in the new language and commands like hello, help and menus follow it. The site switches between es-Latam, es-ES, en-US and en-UK instantly.',
        bullets: ['Heartbeat polling every 60s, refresh on focus/visibility/online', '5-minute tolerance and server clock offset compensation', 'No false offline alerts from stale local state'],
      },
      {
        icon: 'id-card',
        accent: 'pink',
        tag: 'CISZU ID',
        title: 'Secure account and testing access',
        body: 'CISZU ID brings 2FA, passkeys, API tokens and account lifecycle to the dashboard. Testing accounts are real auth users restricted to the selected websites, with expiry, status and sync for edits/deletion.',
        bullets: ['Account deletion: 15-day suspension, recovery and 30-day lockout', 'Support tickets, contact and feedback with real email delivery', 'Ban/mute modal with reason, date, actor and expiry'],
      },
      {
        icon: 'shield',
        accent: 'green',
        tag: 'Reliability',
        title: 'Stability fixes in production',
        body: 'The rebuild includes the marriage command fix (user_preferences), strict config writes without silently swallowing errors, counter sync recovery and markdown preview that resolves custom emojis and mentions.',
        bullets: ['Bot-Hosting bundle rebuilt with Linux native bindings', 'Config cache invalidated on write failure', 'Moderation/session revocation guarded by rank hierarchy'],
      },
    ],
  },
  ciszukoantony: {
    es: [
      {
        icon: 'user',
        accent: 'blue',
        tag: 'Portfolio',
        title: 'Marca personal y showcase 2027',
        body: 'El portfolio reúne el trabajo de Ciszuko Antony como desarrollador, CEO de Ciszu Network y creador: proyectos, certificados, música, redes, comisiones y documentación bajo una sola identidad.',
        bullets: ['Catálogo de certificados con enlaces de verificación', 'Musicboard y descargas (instalación PDWA)', 'Proyectos, servicios y canales de contacto'],
      },
      {
        icon: 'id-card',
        accent: 'purple',
        tag: 'CISZU ID',
        title: 'Cuenta compartida y soporte real',
        body: 'El portfolio usa el mismo CISZU ID que el resto del ecosistema, con 2FA, passkeys y API tokens. El soporte con tickets, contacto y feedback comparte el pipeline con referencia, aviso por correo e hilo en inbox.',
        bullets: ['Tickets con hilo privado y referencia de seguimiento', 'Formularios de contacto/feedback con país y dispositivo', 'Ciclo de eliminación y recuperación de cuenta compartido con el ecosistema'],
      },
      {
        icon: 'cloudflare',
        accent: 'cyan',
        tag: 'Infraestructura',
        title: 'Edge en Cloudflare y PWA',
        body: 'Servido desde Cloudflare Workers (vinext) con fachada FreeDomain y Vercel pausado como respaldo. Instalable como PDWA desde el navegador con soporte offline donde esté disponible.',
        bullets: ['Cloudflare Workers primario + fachada ciszu-facade', 'Supabase RLS, Storage CDN y @ciszu/ui compartido', 'CI en GitHub Actions y deploys verificados'],
      },
      {
        icon: 'certificates',
        accent: 'green',
        tag: 'Contenido',
        title: 'Documentación y medios al día',
        body: 'La documentación técnica, páginas legales, ayuda y FAQ se actualizan en formatos en español y se sincronizan a public/docs. La documentación regenerada cubre el estado 2027 de cada proyecto.',
        bullets: ['Documentación en md/txt/docx/pdf', 'Mirrors de public/docs sincronizados', 'Contenido histórico 2026 preservado y metadatos 2027 añadidos'],
      },
      {
        icon: 'palette',
        accent: 'yellow',
        tag: 'Identidad',
        title: 'Identidad visual y secciones',
        body: 'Página /information con Actualidad 2027, Deco Tempo, Colorología, formatos de marca, misión, visión, objetivos, ideología, filosofía, librería de iconos, tecnologías y orígenes.',
        bullets: ['Hero animado con isotipo y logotipo', 'ScrollSpy accesible con sección Actualidad 2027', 'Theming claro/oscuro y preferencias locales ES/EN'],
      },
    ],
    en: [
      {
        icon: 'user',
        accent: 'blue',
        tag: 'Portfolio',
        title: 'Personal brand and showcase 2027',
        body: 'The portfolio brings together Ciszuko Antony work as developer, CEO of Ciszu Network and creator: projects, certificates, music, social links, commissions and documentation in one identity.',
        bullets: ['Certificates catalogue with verification links', 'Musicboard and downloads (PDWA install)', 'Projects, services and contact channels'],
      },
      {
        icon: 'id-card',
        accent: 'purple',
        tag: 'CISZU ID',
        title: 'Shared account, real support',
        body: 'The portfolio uses the same CISZU ID as all ecosystem sites, with 2FA, passkeys and API tokens. Support tickets, contact and feedback use the shared pipeline with reference, email notices and inbox thread.',
        bullets: ['Tickets with private thread and tracking reference', 'Contact/feedback forms with country and device fields', 'Account deletion and recovery lifecycle shared with the ecosystem'],
      },
      {
        icon: 'cloudflare',
        accent: 'cyan',
        tag: 'Infrastructure',
        title: 'Cloudflare edge and PWA',
        body: 'Served from Cloudflare Workers (vinext) with FreeDomain facade and Vercel kept as paused fallback. Installable as a PDWA from the browser with offline support where available.',
        bullets: ['Cloudflare Workers primary + ciszu-facade', 'Supabase RLS, Storage CDN and shared @ciszu/ui', 'GitHub Actions CI and verified deploys'],
      },
      {
        icon: 'certificates',
        accent: 'green',
        tag: 'Content',
        title: 'Live documentation and media',
        body: 'Technical documentation, legal pages, help and FAQ are updated in Spanish formats and synced to public/docs. Regenerated documentation now covers the 2027 state of every project.',
        bullets: ['Documentation in md/txt/docx/pdf formats', 'Public docs mirrors kept in sync', '2026 historical content preserved, 2027 metadata added'],
      },
      {
        icon: 'palette',
        accent: 'yellow',
        tag: 'Identity',
        title: 'Visual identity and sections',
        body: '/information page with 2027 Current Affairs, Deco Tempo, Colorology, brand formats, mission, vision, goals, ideology, philosophy, icon library, technologies and origins.',
        bullets: ['Animated hero with isotipo and logotipo', 'Accessible ScrollSpy with 2027 Current Affairs section', 'Light/dark theming and ES/EN local preferences'],
      },
    ],
  },
  muzicmania: {
    es: [
      {
        icon: 'music',
        accent: 'cyan',
        tag: 'Juego',
        title: 'Modo álbum y gauntlet',
        body: 'Los álbumes agrupan tracks con portada, orden, bloqueos y progreso compartido. El gauntlet encadena niveles con paciencia y sanidad como recursos: las rachas escalan recompensas y los ciclos desbloquean contenido adicional.',
        bullets: ['Selector de álbumes con filtros, búsqueda, likes y detalle con top 5', 'Quickplay doble, configuración de paciencia y complejidad por track', 'Multi-álbum en salas cuando todos los jugadores aceptan'],
      },
      {
        icon: 'gamepad',
        accent: 'pink',
        tag: 'Competitivo',
        title: 'Ranked multijugador y anti-cheat',
        body: 'Salas 1v1 en tiempo real con ELO, divisiones con 3 tiers, recompensas XP/Beatz, modos PvP/Team/FFA y auto-match. El anti-cheat registra sanciones con motivo, fecha y vigencia y compensa el ELO cuando una sala se invalida.',
        bullets: ['Temporadas, roadmap y modal de recompensa de división', 'Desconexión 10 s / 20 s, team split y cambio de equipo', 'Leaderboard Ranked/Casual con filtros multiselección'],
      },
      {
        icon: 'chart-bar',
        accent: 'green',
        tag: 'Contenido',
        title: 'Catálogo legal y editor Rhythmor',
        body: '100 niveles originales de Kevin MacLeod (CC BY 4.0) distribuidos en 55 álbumes reales, con portadas, discos PNG y fondos propios. El editor soporta 5 dificultades oficiales, 3 slots de complejidad con variantes, eventos, keyframes de velocidad y herramientas vectoriales.',
        bullets: ['Selección múltiple, lazo/marquee, copiar/pegar/clonar y HOLD', 'Validación de complejidades crecientes y detección automática', 'Mini reproductor con cola, descarga y acceso al editor'],
      },
      {
        icon: 'id-card',
        accent: 'purple',
        tag: 'Perfil',
        title: 'Privacidad granular, menciones y logros',
        body: 'El perfil público respeta la visibilidad general y los interruptores por dato. Las menciones de artista se aceptan, ignoran o revocan y solo las menciones aceptadas de publicadores verificados alimentan logros e insignias.',
        bullets: ['Visibilidad de ranked, niveles publicados/artista, favoritos y conexión', 'Logros ranked y badge de artista verificados', 'Compartir perfil, track, álbum e ítem con hoja del sistema y QR'],
      },
      {
        icon: 'support',
        accent: 'blue',
        tag: 'Soporte',
        title: 'Denuncias, 3 puntos y tickets reales',
        body: 'Los menús de 3 puntos incluyen compartir, seguir, bloquear, editar y denunciar con motivos ampliados (copyright, contenido robado, trampas, acoso...). Los tickets de soporte guardan hilo, referencia y aviso por email.',
        bullets: ['Denuncias con explicación y evidencia opcional', 'Reportes recibidos/enviados y apelaciones', 'Contacto y feedback con el pipeline compartido del ecosistema'],
      },
      {
        icon: 'cloudflare',
        accent: 'yellow',
        tag: 'Apps',
        title: 'Launcher 2.6.49 y app móvil',
        body: 'Launcher publicado para Windows x64/x86/ARM64, macOS Intel/ARM, Linux x64/ARM64 (DEB/RPM/AppImage), Flatpak, Snap y Arch; app Android multi-ABI (arm64-v8a, armeabi-v7a, x86_64, x86) en 1.0.2-beta con actualizador y modo offline.',
        bullets: ['Manifiesto Ed25519 y registros de descarga sincronizados', 'Modo embebido seguro dentro del launcher', 'Temporadas mensuales, pase, agenda, tienda Beatz e inventario'],
      },
    ],
    en: [
      {
        icon: 'music',
        accent: 'cyan',
        tag: 'Game',
        title: 'Album and gauntlet mode',
        body: 'Albums group tracks with cover, order, unlock rules and shared progress. Gauntlet chains levels with patience and sanity as resources: streaks scale rewards and cycles unlock extra content.',
        bullets: ['Album selector with filters, search, likes and detail top 5', 'Dual quickplay, patience settings and per-track complexity', 'Multi-album rooms when every player agrees'],
      },
      {
        icon: 'gamepad',
        accent: 'pink',
        tag: 'Competitive',
        title: 'Ranked multiplayer and anti-cheat',
        body: 'Real-time 1v1 rooms with ELO, divisions with 3 tiers, XP/Beatz rewards, PvP/Team/FFA modes and auto-match. Anti-cheat records sanctions with reason, date and expiry and compensates ELO when a room is invalidated.',
        bullets: ['Seasons, roadmap and division reward modal', '10s / 20s disconnect handling, team split and team swap', 'Ranked/Casual leaderboard with multi-select filters'],
      },
      {
        icon: 'chart-bar',
        accent: 'green',
        tag: 'Content',
        title: 'Legal catalogue and Rhythmor editor',
        body: '100 original Kevin MacLeod levels (CC BY 4.0) across 55 real albums with covers, PNG discs and custom backgrounds. The editor supports 5 official difficulties, 3 complexity slots with variants, events, speed keyframes and vector tools.',
        bullets: ['Multi-select, lasso/marquee, copy/paste/clone and HOLD', 'Increasing complexity validation and automatic detection', 'Mini player with queue, download and editor shortcut'],
      },
      {
        icon: 'id-card',
        accent: 'purple',
        tag: 'Profile',
        title: 'Granular privacy, mentions and achievements',
        body: 'The public profile respects overall visibility and per-field switches. Artist mentions can be accepted, ignored or revoked and only accepted mentions from verified publishers feed achievements and badges.',
        bullets: ['Visibility for ranked, published/artist levels, favourites and presence', 'Ranked achievements and verified artist badge', 'Share profile, track, album and item with system sheet and QR'],
      },
      {
        icon: 'support',
        accent: 'blue',
        tag: 'Support',
        title: 'Reports, 3-dot menus and real tickets',
        body: 'Three-dot menus include share, follow, block, edit and report with expanded reasons (copyright, stolen content, cheating, harassment...). Support tickets keep thread, reference and email notifications.',
        bullets: ['Reports with explanation and optional evidence', 'Sent/received reports and appeals', 'Contact and feedback through the shared ecosystem pipeline'],
      },
      {
        icon: 'cloudflare',
        accent: 'yellow',
        tag: 'Apps',
        title: 'Launcher 2.6.49 and mobile app',
        body: 'Launcher published for Windows x64/x86/ARM64, macOS Intel/ARM, Linux x64/ARM64 (DEB/RPM/AppImage), Flatpak, Snap and Arch; Android multi-ABI app (arm64-v8a, armeabi-v7a, x86_64, x86) on 1.0.2-beta with updater and offline mode.',
        bullets: ['Ed25519 manifest and download registry in sync', 'Secure embedded mode inside the launcher', 'Monthly seasons, pass, agenda, Beatz store and inventory'],
      },
    ],
  },
};

function siteCards(site: InfoEcosystemSite, isEn: boolean): Card[] {
  return SITE_CARDS[site][isEn ? 'en' : 'es'];
}

export function InfoEcosystem2027({ site, lang = 'es', className = '' }: Props) {
  const isEn = String(lang).toLowerCase().startsWith('en');
  const siteName = SITE_NAMES[site][isEn ? 'en' : 'es'];
  const stats = SITE_STATS[site][isEn ? 'en' : 'es'];
  const cards = siteCards(site, isEn);
  const copy = isEn
    ? {
        badge: 'Current state · 2 Jan 2027',
        title: 'Ecosystem 2027: everything live today',
        subtitle: `Verified status of ${siteName} and the shared Ciszu Network platform at the start of 2027: infrastructure, account lifecycle, support, moderation and documentation. This page is the public snapshot of the technical source of truth.`,
        docsTitle: 'Platform & documentation 2027',
        docsBody:
          'All projects keep technical documentation in docs/documentation and public legal/info documents in txt, md, docx and pdf, mirrored to each website public/docs. The 2027 update refreshes headers, versions, dates and state while preserving historical sessions.',
        timelineTitle: 'From origin to 2027',
        timeline: [
          { year: '2024', label: 'Origin', body: 'Ciszugamens community, first Discord server and the Ciszu identity begin.' },
          { year: '2025', label: 'Alpha', body: 'First websites, CISZU ID auth, rhythm engine and design system bases.' },
          { year: '2026', label: 'Beta', body: 'Cloudflare Workers, MuzicMania editor/seasons/store, CiszuBot modules, legal docs and public portals.' },
          { year: '2027', label: 'Now', body: 'Account lifecycle, real support tickets, album/gauntlet + ranked, multi-platform launcher and docs refreshed.' },
        ],
        links: [
          { href: '/information', label: 'Information' },
          { href: '/help', label: 'Help centre' },
          { href: '/faq', label: 'FAQ' },
          { href: '/support', label: 'Support tickets' },
          { href: '/documentation', label: 'Documentation' },
        ],
        refreshed: 'Updated snapshot · 2 January 2027',
      }
    : {
        badge: 'Estado actual · 2 ene 2027',
        title: 'Ecosistema 2027: todo lo que está activo hoy',
        subtitle: `Estado verificado de ${siteName} y de la plataforma compartida de Ciszu Network al inicio de 2027: infraestructura, ciclo de cuenta, soporte, moderación y documentación. Esta página es la foto pública de la fuente de verdad técnica.`,
        docsTitle: 'Plataforma y documentación 2027',
        docsBody:
          'Todos los proyectos mantienen documentación técnica en docs/documentation y documentos públicos/legales en txt, md, docx y pdf, espejados en el public/docs de cada web. La actualización 2027 refresca cabeceras, versiones, fechas y estado conservando las sesiones históricas.',
        timelineTitle: 'Del origen a 2027',
        timeline: [
          { year: '2024', label: 'Origen', body: 'Comunidad Ciszugamens, primer servidor de Discord y arranque de la identidad Ciszu.' },
          { year: '2025', label: 'Alpha', body: 'Primeras webs, auth CISZU ID, motor de ritmo y bases del sistema de diseño.' },
          { year: '2026', label: 'Beta', body: 'Cloudflare Workers, editor/temporadas/tienda de MuzicMania, módulos de CiszuBot, legal y portales públicos.' },
          { year: '2027', label: 'Ahora', body: 'Ciclo de cuenta, tickets reales, álbum/gauntlet + ranked, launcher multiplataforma y docs refrescados.' },
        ],
        links: [
          { href: '/information', label: 'Información' },
          { href: '/help', label: 'Centro de ayuda' },
          { href: '/faq', label: 'FAQ' },
          { href: '/support', label: 'Soporte' },
          { href: '/documentation', label: 'Documentación' },
        ],
        refreshed: 'Foto actualizada · 2 de enero de 2027',
      };

  return (
    <section id="actualidad" className={`scroll-mt-28 space-y-8 ${className}`}>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl space-y-2">
          <span className="inline-flex items-center gap-2 rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-1 text-[9px] font-black uppercase tracking-[0.25em] text-neon-cyan">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-neon-cyan" />
            {copy.badge}
          </span>
          <h2 className="font-header text-2xl font-black uppercase tracking-tight text-ink md:text-3xl">
            {copy.title}
          </h2>
          <p className="text-sm leading-relaxed text-muted">{copy.subtitle}</p>
        </div>
        <span className="shrink-0 text-[9px] font-black uppercase tracking-[0.25em] text-faint">
          {copy.refreshed}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-card p-4 text-center">
            <p className="font-header text-2xl font-black text-neon-cyan md:text-3xl">{stat.value}</p>
            <p className="mt-1 text-[11px] font-black uppercase tracking-wider text-ink">{stat.label}</p>
            <p className="mt-0.5 text-[9px] font-bold leading-relaxed text-faint">{stat.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => {
          const accent = ACCENT[card.accent];
          return (
            <article key={card.title} className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6">
              <div className="flex items-center justify-between gap-3">
                <span className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl border ${accent.bg} ${accent.border} ${accent.text}`}>
                  <Icon name={card.icon} size={19} />
                </span>
                <span className={`rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-[0.2em] ${accent.bg} ${accent.border} ${accent.text}`}>
                  {card.tag}
                </span>
              </div>
              <div>
                <h3 className="font-header text-base font-black text-ink">{card.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{card.body}</p>
              </div>
              <ul className="mt-auto space-y-1.5 border-t border-border pt-3">
                {card.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-start gap-2 text-[11px] leading-relaxed text-muted">
                    <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${accent.dot}`} />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="rounded-3xl border border-border bg-card p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <h3 className="font-header text-lg font-black uppercase tracking-wide text-ink">{copy.docsTitle}</h3>
          <span className="text-[9px] font-black uppercase tracking-[0.25em] text-faint">Ciszu Network · 2027</span>
        </div>
        <p className="mt-2 max-w-4xl text-xs leading-relaxed text-muted">{copy.docsBody}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {copy.timeline.map((item, index) => (
            <div key={item.year} className="rounded-2xl border border-border bg-black/20 p-4">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${index === copy.timeline.length - 1 ? 'bg-neon-cyan' : 'bg-neon-purple'}`} />
                <span className="font-header text-xl font-black text-ink">{item.year}</span>
                <span className="text-[9px] font-black uppercase tracking-widest text-neon-cyan">{item.label}</span>
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{item.body}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {copy.links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-[10px] font-black uppercase tracking-widest text-muted transition hover:border-neon-cyan/50 hover:text-ink"
          >
            {link.label}
            <Icon name="arrow-right" size={11} />
          </Link>
        ))}
      </div>
    </section>
  );
}

export default InfoEcosystem2027;
