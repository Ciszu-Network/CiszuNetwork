CISZUKO ANTONY - DOCUMENTACIÓN OFICIAL
Nombre: DOCUMENTATION
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: DOCUMENTATION_V2.0.1_2027_01_02_ciszukoantony

---

DOCUMENTACIÓN TÉCNICA / TECHNICAL DOCUMENTATION

[ESPAÑOL]
ESTRUCTURA DEL SITIO

El portfolio es una aplicación Next.js 15 (App Router) con arquitectura modular:
- src/app/: páginas (home, information, help, faq, support, contact, certificates, music, projects, settings).
- src/components/: secciones, navegación, footer, cards y componentes de identidad.
- src/config/: navegación y enlaces sociales.
- src/hooks/: iconos y utilidades de UI.
- src/store/: preferencias e idioma.

SECCIONES Y COMPONENTES:
- Hero, PageAmbience, PageReveal y ScrollSpy.
- InfoBlocks + InfoEcosystem2027 de @ciszu/ui (contenido 2027 compartido en las 4 webs).
- Secciones de identidad: temporada Deco Tempo, Colorología y formatos.
- Misión, visión, objetivos, ideología, filosofía, librería, ecosistema, explora y orígenes.

ASSETS:
- Logos en public/logos/imagen con variantes outline/filled, degradado/monocroma, isotipo/logotipo, horizontal/vertical y con/sin tagline.
- Assets multimedia servidos por @ciszunetwork/cdn y CDN ciszu-cdn.
- Iconos compartidos con @ciszunetwork/cdn.

CUENTA Y SOPORTE:
- CISZU ID 2027 (MFA, passkeys, API tokens, sesiones, eliminación 15 días).
- Soporte con tickets reales, contacto y feedback con aviso por correo.
- Testing accounts reales restringidas a esta web.

DOCUMENTACIÓN Y EXTRAS:
- docs/txt, md, docx y pdf con 21 documentos base, sincronizados a website/public/docs.
- Extras técnicos: certificates-pipeline, channel_info y fonts (md/docx/pdf).
- 14 documentos técnicos en docs/documentation (PROJECT_STATE/PROJECT_HISTORY actualizados a 2027).
- Pipeline: scripts/txt2md.js, scripts/md2office.js (Pandoc), scripts/txt2pdf.py (ReportLab) y scripts/sync-public-docs.js.

DESPLIEGUE:
- Cloudflare Workers con fachada FreeDomain (antony.ciszu.run.place) y PWA.
- Vercel como respaldo pausado; Netlify registrado como PaaS inferior.
- CI/CD con GitHub Actions (CI, CodeQL, gitleaks, deploy y uptime).


---

[ENGLISH]
SITE STRUCTURE

The portfolio is a Next.js 15 (App Router) application with modular architecture:
- src/app/: pages (home, information, help, faq, support, contact, certificates, music, projects, settings).
- src/components/: sections, navigation, footer, cards, and identity components.
- src/config/: navigation and social links.
- src/hooks/: icons and UI utilities.
- src/store/: preferences and language.

SECTIONS AND COMPONENTS:
- Hero, PageAmbience, PageReveal, and ScrollSpy.
- InfoBlocks + InfoEcosystem2027 from @ciszu/ui (shared 2027 content across all 4 websites).
- Identity sections: Deco Tempo season, Colorology, and formats.
- Mission, vision, goals, ideology, philosophy, library, ecosystem, explore, and origins.

ASSETS:
- Logos in public/logos/imagen with outline/filled, gradient/monochrome, isotipo/logotipo, horizontal/vertical, and with/without tagline variants.
- Multimedia assets served via @ciszunetwork/cdn and the ciszu-cdn CDN.
- Shared icons via @ciszunetwork/cdn.

ACCOUNT AND SUPPORT:
- CISZU ID 2027 (MFA, passkeys, API tokens, sessions, 15-day deletion).
- Support with real tickets, contact, and feedback with email notice.
- Real testing accounts restricted to this website.

DOCUMENTATION AND EXTRAS:
- docs/txt, md, docx, and pdf with 21 base documents, synced to website/public/docs.
- Technical extras: certificates-pipeline, channel_info, and fonts (md/docx/pdf).
- 14 technical documents in docs/documentation (PROJECT_STATE/PROJECT_HISTORY updated for 2027).
- Pipeline: scripts/txt2md.js, scripts/md2office.js (Pandoc), scripts/txt2pdf.py (ReportLab), and scripts/sync-public-docs.js.

DEPLOYMENT:
- Cloudflare Workers with FreeDomain facade (antony.ciszu.run.place) and PWA.
- Vercel as paused backup; Netlify registered as lower-tier PaaS.
- CI/CD with GitHub Actions (CI, CodeQL, gitleaks, deploy, and uptime).
