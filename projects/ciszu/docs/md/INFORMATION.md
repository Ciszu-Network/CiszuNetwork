CISZU NETWORK - DOCUMENTACIÓN OFICIAL
Nombre: INFORMATION
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: INFORMATION_V2.0.1_2027_01_02_ciszunetwork

---

INFORMACIÓN TÉCNICA / TECHNICAL INFORMATION

[ESPAÑOL]
Ciszu Network funciona como un monorepo pnpm con cuatro webs Next.js, un bot de Discord, un juego de ritmo multiplataforma y paquetes compartidos. La infraestructura de producción se apoya en Cloudflare Workers, Supabase y GitHub Actions.

1. WEBS (4)
   - ciszunetwork-website: portal principal, documentación, información, ayuda, FAQ, soporte y Puck.
   - ciszukoantony-website: portfolio, certificados, música, proyectos y enlaces oficiales.
   - ciszubot-website: landing, dashboard OAuth, estado del bot y estadísticas de canales.
   - muzicmania-website: juego web, librería, leaderboard, perfil, tienda, temporadas, ranked y multijugador.
   Todas comparten: Next.js 15 (App Router), React 19, TypeScript 6, Tailwind CSS v4, tema neón, PWA, i18n español/inglés, auth CISZU ID, soporte con tickets y disclaimers globales.

2. DESPLIEGUE MULTI-PAAS
   - Primario: Cloudflare Workers para las 4 webs.
   - Fachada: Cloudflare Pages ciszu-facade con CNAMEs FreeDomain/DNSExit y redirecciones raíz → www.
   - Respaldo: Vercel pausado (VERCEL_PAUSED=true, HTTP 402 por fair use).
   - Registrado: Netlify por debajo de Vercel en la prioridad de enrutamiento.
   - CI/CD: GitHub Actions (CI, CodeQL, gitleaks, deploys por web y uptime-watch).

3. BACKEND Y DATOS
   - Supabase (PostgreSQL + Auth + Storage) como backbone; capa server-only con Drizzle ORM en @ciszunetwork/db.
   - Schemas separados para ciszu, ciszukoantony, ciszubot, muzicmania e internal.
   - RLS obligatorio en todas las tablas nuevas, policies por comando, RPC para operaciones críticas.
   - Storage CDN ciszu-cdn para assets e iconos; caché en memoria → KV Upstash → Postgres.
   - Emails transaccionales con Resend y fallbacks; notificaciones push ntfy; monitoreo UptimeRobot; errores con Sentry.

4. IDENTIDAD Y SEGURIDAD
   - CISZU ID 2027: contraseña + MFA opcional (email OTP, SMS, TOTP, passkeys), 20 códigos de recuperación, tickets de un solo uso, API tokens personales con scopes y hash, historial de dispositivos/sesiones y correos secundarios.
   - Testing accounts reales restringidas por web para pruebas sin exponer cuentas de usuario.
   - Eliminación de cuenta con periodo de recuperación de 15 días y anonimización multiesquema.
   - RLS, rate limiting en POST, CSP/IAST en middleware, auditoría de dependencias y secretos fuera del repositorio (vault cifrado local + Bitwarden).

5. BOT DE DISCORD (CISZUBOT)
   - Runtime v3.20.4 (paquete 3.4.0), Node.js 24, Discord.js v14, NestJS/Fastify y Supabase.
   - 179 comandos registrados y 100 slash activos en 13 categorías (Configuración, Diversión, Economía, Información, Moderación, Música, Niveles, Social, Utilidad, Presentación, Secreto, General y +18).
   - Desplegado 24/7 en Bot-Hosting con heartbeat de 60 s hacia bot_status.
   - Dashboard OAuth en Cloudflare Workers con cola bot_actions, tickets, Automod, economía, alianzas, niveles, música, i18n (es-Latam/es-ES/en-US/en-UK) y modal de permisos.

6. MUZICMANIA
   - Web Next.js 15 + Canvas/WebAudio; launcher Tauri 2.6.49 beta para Windows, macOS, Linux y Android multi-ABI; app móvil 1.0.2-beta.
   - Modo álbum/gauntlet, ranked multijugador con divisiones/ELO, editor Rhythmor multi-chart, 100 niveles CC BY 4.0, tienda Beatz, temporadas y agenda.
   - Anticheat con sanciones y compensación ELO, privacidad granular, menciones de artista y compartir con QR.

7. DOCUMENTACIÓN Y CALIDAD
   - Pipeline TXT → MD → DOCX → PDF (scripts txt2md.js, md2office.js, txt2pdf.py) y espejos en public/docs de cada web, launcher y móvil.
   - 212 documentos técnicos en docs/documentation repartidos entre 7 proyectos (ciszu 125).
   - Pruebas: Vitest (476/476), Playwright E2E, Storybook/Chromatic, typecheck y ESLint focalizado.


---

[ENGLISH]
Ciszu Network operates as a pnpm monorepo with four Next.js websites, a Discord bot, a cross-platform rhythm game, and shared packages. Production relies on Cloudflare Workers, Supabase, and GitHub Actions.

1. WEBSITES (4)
   - ciszunetwork-website: main portal, documentation, information, help, FAQ, support, and Puck.
   - ciszukoantony-website: portfolio, certificates, music, projects, and official links.
   - ciszubot-website: landing, OAuth dashboard, bot status, and channel statistics.
   - muzicmania-website: web game, library, leaderboard, profile, store, seasons, ranked, and multiplayer.
   All share Next.js 15 (App Router), React 19, TypeScript 6, Tailwind CSS v4, neon theme, PWA, Spanish/English i18n, CISZU ID auth, ticket support, and global disclaimers.

2. MULTI-PAAS DEPLOYMENT
   - Primary: Cloudflare Workers for all 4 websites.
   - Facade: Cloudflare Pages ciszu-facade with FreeDomain/DNSExit CNAMEs and root → www redirects.
   - Backup: Vercel paused (VERCEL_PAUSED=true, HTTP 402 due to fair use).
   - Registered: Netlify below Vercel in routing priority.
   - CI/CD: GitHub Actions (CI, CodeQL, gitleaks, per-site deploys, uptime-watch).

3. BACKEND AND DATA
   - Supabase (PostgreSQL + Auth + Storage) as backbone; server-only Drizzle ORM layer in @ciszunetwork/db.
   - Separate schemas for ciszu, ciszukoantony, ciszubot, muzicmania, and internal.
   - Mandatory RLS on new tables, per-command policies, RPC for critical operations.
   - ciszu-cdn Storage for assets/icons; cache in memory → Upstash KV → Postgres.
   - Transactional email via Resend with fallbacks; ntfy push notifications; UptimeRobot monitoring; Sentry errors.

4. IDENTITY AND SECURITY
   - CISZU ID 2027: password + optional MFA (email OTP, SMS, TOTP, passkeys), 20 recovery codes, single-use tickets, personal scoped API tokens with hashing, device/session history, and secondary emails.
   - Real testing accounts restricted per website for safe testing.
   - 15-day account deletion recovery window and multi-schema anonymization.
   - RLS, rate limiting on POST, CSP/IAST middleware, dependency audits, and secrets outside the repository (local encrypted vault + Bitwarden).

5. DISCORD BOT (CISZUBOT)
   - Runtime v3.20.4 (package 3.4.0), Node.js 24, Discord.js v14, NestJS/Fastify, Supabase.
   - 179 registered commands and 100 active slash commands in 13 categories (Configuration, Fun, Economy, Information, Moderation, Music, Levels, Social, Utility, Presentation, Secret, General, and +18).
   - Deployed 24/7 on Bot-Hosting with a 60 s heartbeat to bot_status.
   - OAuth dashboard on Cloudflare Workers with bot_actions queue, tickets, Automod, economy, alliances, levels, music, i18n (es-Latam/es-ES/en-US/en-UK), and permissions modal.

6. MUZICMANIA
   - Next.js 15 + Canvas/WebAudio web client; Tauri launcher 2.6.49 beta for Windows, macOS, Linux, and multi-ABI Android; mobile app 1.0.2-beta.
   - Album/gauntlet mode, ranked multiplayer with divisions/ELO, multi-chart Rhythmor editor, 100 CC BY 4.0 levels, Beatz store, seasons, and agenda.
   - Anticheat with sanctions and ELO compensation, granular privacy, artist mentions, and QR sharing.

7. DOCUMENTATION AND QUALITY
   - TXT → MD → DOCX → PDF pipeline (txt2md.js, md2office.js, txt2pdf.py) mirrored in public/docs for each website, launcher, and mobile.
   - 212 technical documents across docs/documentation in 7 projects (ciszu 125).
   - Testing: Vitest (476/476), Playwright E2E, Storybook/Chromatic, typecheck, and targeted ESLint.
