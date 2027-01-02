CISZU NETWORK - DOCUMENTACIÓN OFICIAL
Nombre: ABOUT
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: ABOUT_V2.0.1_2027_01_02_ciszunetwork

---

SOBRE CISZU NETWORK / ABOUT CISZU NETWORK

[ESPAÑOL]

Ciszu Network es un ecosistema digital independiente y multipropósito fundado y operado por Ciszuko Antony (Francisco García) desde Caracas, Venezuela. Reúne sitios web, un bot de Discord, un juego de ritmo multiplataforma, herramientas de escritorio, paquetes compartidos, una librería Python y una comunidad gaming bajo estándares comunes de diseño, ingeniería, seguridad y documentación.

VISIÓN Y FILOSOFÍA
Crear un ecosistema cohesionado donde cada proyecto comparta calidad técnica, identidad visual neón y documentación verificable. Ciszu Network no es una empresa corporativa: es un espacio de creación libre donde el código, el arte y la comunidad convergen con estándares profesionales.

Principios:
- Código abierto y transparente (repositorio público en GitHub)
- Documentación completa en cuatro formatos (TXT, MD, DOCX y PDF) más documentación técnica interna
- Identidad visual neón cian/rosa sobre negro
- Seguridad por diseño: RLS, rate limits, CSP/IAST, MFA y gestión de secretos aislada
- Automatización de build, documentación y despliegue
- Bilingüe español/inglés en las interfaces y documentos públicos

PROYECTOS ACTIVOS (ENERO 2027)
1. CiszuNetwork Page (projects/ciszu/website)
   Portal principal del ecosistema en Cloudflare Workers con fachada FreeDomain. Next.js 15, TypeScript 6, Tailwind CSS v4 y Puck para edición visual. Incluye información 2027, ayuda, FAQ, apoyo, soporte con tickets y CISZU ID. Estado: activo.

2. Ciszuko Antony Portfolio (projects/ciszukoantony/website)
   Portfolio personal y marca digital. Next.js 15, PWA instalable, certificados, música, proyectos y enlaces oficiales. Cloudflare Workers + fachada FreeDomain. Estado: activo.

3. MuzicMania (projects/ciszugames/muzicmania)
   Juego de ritmo multiplataforma: web, launcher de escritorio 2.6.49 beta (Windows, macOS, Linux y Android multi-ABI) y app móvil 1.0.2-beta. Incluye modo álbum/gauntlet, ranked multijugador con ELO, editor Rhythmor multi-chart, 100 niveles CC BY 4.0, tienda con Beatz, temporadas, pases y agenda. Estado: activo.

4. CiszuBot (projects/ciszubot)
   Bot de Discord en producción 24/7 en Bot-Hosting (runtime v3.20.4, paquete 3.4.0): 179 comandos registrados y 100 slash activos en 13 categorías. Tiene dashboard OAuth en Cloudflare Workers, economía, moderación con Automod, música, niveles, tickets, alianzas, bienvenidas, sistema de casamiento, heartbeat de 60 s y soporte con tickets. Estado: activo.

5. CiszuGamens (projects/ciszugamens)
   Comunidad gaming oficial de Ciszu Network con reglas, directrices de staff y assets del servidor en Discord. Estado: activo.

6. CiszuMods (projects/ciszumods y sección en el portal)
   Mods y plugins oficiales; incluye Ciszu DRSV 2.3.0 para DaVinci Resolve/Fusion. Estado: activo.

7. CiszuPy (projects/ciszupy)
   Librería y CLI Python (Typer, Rich, Keyboard) publicada en PyPI como ciszupy 0.1.1. Estado: activo.

8. CiszuAI (projects/ciszuai)
   Capa de gobierno de permisos de modelos Gemini para los agentes del ecosistema. Estado: activo.

9. @ciszunetwork/cdn y paquetes compartidos (packages/)
   Resolver de assets e iconos, UI compartida (@ciszu/ui), base de datos Drizzle (@ciszunetwork/db), utilidades, email y pagos. Estado: activo.

ECOSISTEMA TÉCNICO
- Monorepo pnpm 12.16.1 + Turborepo; Node.js 24
- Frontend: Next.js 15 + React 19 + TypeScript 6 + Tailwind CSS v4
- Backend: Supabase (PostgreSQL + Auth + Storage) + Drizzle ORM
- Bot: Discord.js v14 + NestJS/Fastify + Supabase
- Desktop/móvil: Tauri 2 (Rust) + Android
- Despliegue: Cloudflare Workers (4 webs) + Cloudflare Pages (fachada FreeDomain/DNSExit) + Vercel como respaldo pausado + Netlify registrado como PaaS inferior
- CI/CD: GitHub Actions (CI, CodeQL, gitleaks, deploys y uptime)
- CDN: Supabase Storage ciszu-cdn
- Documentación: pipeline TXT → MD → DOCX → PDF y documentación técnica en 7 proyectos (212 documentos)

ESTADO GENERAL 2027
- Cuenta CISZU ID compartida en las 4 webs: 2FA (email OTP, SMS, TOTP, passkeys), códigos de recuperación, API tokens personales, sesiones/dispositivos, correos secundarios y eliminación con recuperación en 15 días.
- 4 webs desplegadas y activas en Cloudflare Workers con dominios de fachada FreeDomain, PWA y soporte/contacto con tickets reales.
- Documentación técnica y pública revisada y regenerada a 2027 en todos los proyectos.
- Repositorio público sin secretos: credenciales solo en vault cifrado local y Bitwarden.

CONTACTO
- Email: ciszunetwork@outlook.com
- Ubicación: Caracas, Venezuela (UTC -4)
- Creador: Francisco García (Ciszuko Antony)
- Web: www.ciszu.run.place · GitHub: github.com/Ciszu-Network


---

[ENGLISH]

Ciszu Network is an independent, multi-purpose digital ecosystem founded and operated by Ciszuko Antony (Francisco García) from Caracas, Venezuela. It brings together websites, a Discord bot, a cross-platform rhythm game, desktop tools, shared packages, a Python library, and a gaming community under common standards of design, engineering, security, and documentation.

VISION AND PHILOSOPHY
To build a cohesive ecosystem where every project shares technical quality, neon visual identity, and verifiable documentation. Ciszu Network is not a corporation: it is a space for free creation where code, art, and community converge under professional standards.

Principles:
- Open and transparent code (public GitHub repository)
- Complete documentation in four formats (TXT, MD, DOCX, PDF) plus internal technical documentation
- Neon cyan/pink on black visual identity
- Security by design: RLS, rate limits, CSP/IAST, MFA, and isolated secret management
- Automation for builds, documentation, and deployment
- Bilingual Spanish/English interfaces and public documents

ACTIVE PROJECTS (JANUARY 2027)
1. CiszuNetwork Page (projects/ciszu/website)
   Main ecosystem portal on Cloudflare Workers with the FreeDomain facade. Next.js 15, TypeScript 6, Tailwind CSS v4, and Puck visual editing. Includes 2027 information, help, FAQ, support tickets, and CISZU ID. Status: active.

2. Ciszuko Antony Portfolio (projects/ciszukoantony/website)
   Personal portfolio and digital brand. Next.js 15, installable PWA, certificates, music, projects, and official links. Cloudflare Workers + FreeDomain facade. Status: active.

3. MuzicMania (projects/ciszugames/muzicmania)
   Cross-platform rhythm game: web, desktop launcher 2.6.49 beta (Windows, macOS, Linux, and multi-ABI Android), and mobile app 1.0.2-beta. Includes album/gauntlet mode, ranked multiplayer with ELO, multi-chart Rhythmor editor, 100 CC BY 4.0 levels, Beatz store, seasons, passes, and agenda. Status: active.

4. CiszuBot (projects/ciszubot)
   Discord bot running 24/7 on Bot-Hosting (runtime v3.20.4, package 3.4.0): 179 registered commands and 100 active slash commands across 13 categories. OAuth dashboard on Cloudflare Workers, economy, moderation with Automod, music, levels, tickets, alliances, welcomes, marriage system, 60 s heartbeat, and ticket support. Status: active.

5. CiszuGamens (projects/ciszugamens)
   Official Ciszu Network gaming community with server rules, staff guidelines, and Discord assets. Status: active.

6. CiszuMods (projects/ciszumods and portal section)
   Official mods and plugins; includes Ciszu DRSV 2.3.0 for DaVinci Resolve/Fusion. Status: active.

7. CiszuPy (projects/ciszupy)
   Python library and CLI (Typer, Rich, Keyboard) published on PyPI as ciszupy 0.1.1. Status: active.

8. CiszuAI (projects/ciszuai)
   Governance layer for Gemini model permissions used by ecosystem agents. Status: active.

9. @ciszunetwork/cdn and shared packages (packages/)
   Asset and icon resolver, shared UI (@ciszu/ui), Drizzle database layer (@ciszunetwork/db), utilities, email, and payments. Status: active.

TECHNICAL ECOSYSTEM
- pnpm 12.16.1 monorepo + Turborepo; Node.js 24
- Frontend: Next.js 15 + React 19 + TypeScript 6 + Tailwind CSS v4
- Backend: Supabase (PostgreSQL + Auth + Storage) + Drizzle ORM
- Bot: Discord.js v14 + NestJS/Fastify + Supabase
- Desktop/mobile: Tauri 2 (Rust) + Android
- Deployment: Cloudflare Workers (4 websites) + Cloudflare Pages (FreeDomain/DNSExit facade) + Vercel paused as backup + Netlify registered as lower-tier PaaS
- CI/CD: GitHub Actions (CI, CodeQL, gitleaks, deploys, uptime)
- CDN: Supabase Storage ciszu-cdn
- Documentation: TXT → MD → DOCX → PDF pipeline plus technical documentation in 7 projects (212 documents)

GENERAL STATUS 2027
- Shared CISZU ID account across the 4 websites: 2FA (email OTP, SMS, TOTP, passkeys), recovery codes, personal API tokens, sessions/devices, secondary emails, and 15-day deletion with recovery.
- 4 websites deployed and active on Cloudflare Workers with FreeDomain facade domains, PWA, and real ticket support/contact.
- Technical and public documentation reviewed and regenerated for 2027 across all projects.
- Public repository with no secrets: credentials only in the local encrypted vault and Bitwarden.

CONTACT
- Email: ciszunetwork@outlook.com
- Location: Caracas, Venezuela (UTC -4)
- Creator: Francisco García (Ciszuko Antony)
- Web: www.ciszu.run.place · GitHub: github.com/Ciszu-Network
