CISZUKO ANTONY - DOCUMENTACIÓN OFICIAL
Nombre: INFORMATION
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: INFORMATION_V2.0.1_2027_01_02_ciszukoantony

---

INFORMACIÓN TÉCNICA / TECHNICAL INFORMATION

[ESPAÑOL]
El portfolio de Ciszuko Antony es una aplicación Next.js 15 (App Router) con React 19, TypeScript 6, Tailwind CSS v4 y Framer Motion, desplegada en Cloudflare Workers con fachada FreeDomain y PWA instalable.

1. ARQUITECTURA
   - Next.js 15 App Router, componentes de servidor y cliente, React 19 y TypeScript estricto.
   - UI compartida @ciszu/ui con tokens de color, glass/neón, InfoBlocks, InfoEcosystem2027, modales accesibles y soporte multi-tema.
   - Estado de idioma y preferencias locales con persistencia y sincronización a perfiles.
   - Cloudflare Worker con bindings de entorno, cabeceras de seguridad, CSP e IAST.

2. CONTENIDO Y SECCIONES
   - Hero con isotipo/logotipo animados, PageAmbience y PageReveal.
   - Identidad: temporada Deco Tempo, Colorología, formatos de marca.
   - Información 2027 con el componente compartido InfoEcosystem2027 (estadísticas, tarjetas por variante del ecosistema y timeline 2024→2027).
   - Misión, visión, objetivos, ideología, filosofía, librería de iconos, tecnologías, explora y orígenes.
   - ScrollSpy con sección Actualidad 2027 y navegación accesible.

3. CUENTA Y SOPORTE
   - CISZU ID 2027: registro/login, MFA (email OTP, SMS, TOTP, passkeys), códigos de recuperación, API tokens personales, correos secundarios, dispositivos/sesiones y eliminación con recuperación de 15 días.
   - Testing accounts reales restringidas por web.
   - Soporte con tickets reales (hilo privado, asignación, historial, aviso por correo), contacto y feedback.
   - Página /information con estadísticas, roadmap y enlaces; help y FAQ actualizados.

4. RENDIMIENTO, PWA Y ACCESIBILIDAD
   - PWA/PDWA instalable con manifest y service worker; carga lazy imágenes/componentes.
   - Contraste mejorado, navegación por teclado, foco visible y HTML semántico.
   - Assets vía resolver/CDN (@ciszunetwork/cdn), sin fallback offline en public/.

5. DOCUMENTACIÓN Y DESPLIEGUE
   - Documentación pública en TXT, MD, DOCX y PDF sincronizada en website/public/docs; extras técnicos (certificates-pipeline, channel_info, fonts) y 14 documentos en docs/documentation.
   - Deploy: Cloudflare Workers + fachada FreeDomain (antony.ciszu.run.place); Vercel como respaldo pausado; Netlify registrado.


---

[ENGLISH]
The Ciszuko Antony portfolio is a Next.js 15 (App Router) application with React 19, TypeScript 6, Tailwind CSS v4, and Framer Motion, deployed on Cloudflare Workers with a FreeDomain facade and installable PWA.

1. ARCHITECTURE
   - Next.js 15 App Router, server and client components, React 19, strict TypeScript.
   - Shared @ciszu/ui with color tokens, glass/neon, InfoBlocks, InfoEcosystem2027, accessible modals, and multi-theme support.
   - Language state and local preferences with persistence and profile sync.
   - Cloudflare Worker with environment bindings, security headers, CSP, and IAST.

2. CONTENT AND SECTIONS
   - Hero with animated isotipo/logotipo, PageAmbience, and PageReveal.
   - Identity: Deco Tempo season, Colorology, brand formats.
   - 2027 Information using the shared InfoEcosystem2027 component (statistics, ecosystem variant cards, and 2024→2027 timeline).
   - Mission, vision, goals, ideology, philosophy, icon library, technologies, explore, and origins.
   - ScrollSpy with the 2027 Current Affairs section and accessible navigation.

3. ACCOUNT AND SUPPORT
   - CISZU ID 2027: signup/login, MFA (email OTP, SMS, TOTP, passkeys), recovery codes, personal API tokens, secondary emails, devices/sessions, and 15-day deletion recovery.
   - Real testing accounts restricted per website.
   - Support with real tickets (private thread, assignment, history, email notice), contact, and feedback.
   - /information page with statistics, roadmap, and links; help and FAQ updated.

4. PERFORMANCE, PWA, AND ACCESSIBILITY
   - Installable PWA/PDWA with manifest and service worker; lazy image/component loading.
   - Improved contrast, keyboard navigation, visible focus, and semantic HTML.
   - Assets via resolver/CDN (@ciszunetwork/cdn), no offline fallback in public/.

5. DOCUMENTATION AND DEPLOYMENT
   - Public documentation in TXT, MD, DOCX, PDF mirrored in website/public/docs; technical extras (certificates-pipeline, channel_info, fonts) and 14 documents in docs/documentation.
   - Deploy: Cloudflare Workers + FreeDomain facade (antony.ciszu.run.place); Vercel as paused backup; Netlify registered.
