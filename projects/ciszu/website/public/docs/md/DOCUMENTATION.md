CISZU NETWORK - DOCUMENTACIÓN OFICIAL
Nombre: DOCUMENTATION
Versión: 2.0.1
Actualización: 2027-01-02
Identificador: DOCUMENTATION_V2.0.1_2027_01_02_ciszunetwork

---

CENTRO DE DOCUMENTACIÓN / DOCUMENTATION CENTER

[ESPAÑOL]
Ciszu Network mantiene un sistema de documentación estandarizado para todos sus proyectos. Cada documento público se publica en TXT, MD, DOCX y PDF, y cada proyecto conserva documentación técnica en docs/documentation.

ESTRUCTURA DEL MONOREPO
projects/
  ciszu/website/                    # Portal principal (Next.js 15)
  ciszukoantony/website/            # Portfolio personal (Next.js 15)
  ciszugames/muzicmania/            # Juego web, launcher Tauri, móvil Android
  ciszubot/website/ y discord-bot/  # Landing + bot Discord.js
  ciszugamens/                      # Comunidad gaming (reglas y assets)
  ciszumods/                        # Mods/plugins (Ciszu DRSV)
  ciszupy/                          # CLI y librería Python
  ciszuai/                          # Permisos de modelos Gemini
packages/                           # ui, cdn, db, utils, email, payments
services/supabase/                  # Migraciones y backend
scripts/                            # Automatización y pipeline documental
docs/                               # Documentación global del monorepo

PIPELINE DE DOCUMENTACIÓN
TXT (fuente de verdad) → MD (markdown) → DOCX (Word) → PDF (distribución)

Scripts:
- scripts/txt2md.js: convierte TXT → MD
- scripts/md2office.js: MD → DOCX con Pandoc
- scripts/txt2pdf.py: MD → PDF con ReportLab
- scripts/sync-public-docs.js: sincroniza docs/ → public/docs/ de cada web

ESTRUCTURA POR PROYECTO
[proyecto]/docs/
  documentation/    # Documentación técnica y de sistemas (Markdown)
  txt/              # Documentos públicos fuente
  md/               # Markdown generado
  docx/             # Word generado
  pdf/              # PDF generado
  backups/          # Copias de seguridad (si aplica)

Mirrors:
- projects/ciszu/website/public/docs
- projects/ciszukoantony/website/public/docs
- projects/ciszubot/website/public/docs y discord-bot/public/docs
- projects/ciszugames/muzicmania/{website,launcher,mobile}/public/docs

DOCUMENTOS PÚBLICOS ESTÁNDAR
General: ABOUT, CATALOGO, CHANGELOG, CONTACT, CREDITS, DOCUMENTATION, TEAM
Soporte: FAQ, HELP, SUPPORT
Legal: GUIDELINES, LICENSE, POLICY, RULES, SECURITY, TERMS_AND_CONDITIONS
Especiales: ACTA, FORUM, INFORMATION, LEADERBOARD, LIBRARY, README, STATS

DOCUMENTACIÓN TÉCNICA (2027)
- 212 documentos Markdown en 7 proyectos: ciszu (125), muzicmania (22), ciszugamens (16), ciszubot (15), ciszukoantony (14), ciszupy (14), ciszuai (2).
- Cabecera estándar (Versión, Actualización, Identificador, Definición) y cierre con última revisión y documentos relacionados.
- Contenido vivo: PROJECT_STATE, PROJECT_HISTORY, STATUS_SYSTEM y PROJECTS_SYSTEM actualizados con hitos de 2027.
- Documentación sensible de autenticación/criptografía se mantiene fuera del repositorio público.

DOCUMENTOS MANUALES
ACTA, GUIDELINES y RULES conservan composición manual en DOCX/PDF para preservar su formato legal; se actualizan sus fuentes TXT y MD y se conservan los binarios manuales.

CDN Y ASSETS
- Assets multimedia en Supabase Storage (bucket ciszu-cdn).
- Resolver en packages/cdn; iconos compartidos y variantes de formato (avif/webp/opus).
- Sin fallback offline en public/: todo se sirve vía resolver/CDN.

CI/CD
- CI y seguridad: GitHub Actions (lint, typecheck, tests, CodeQL, gitleaks, semgrep).
- Deploy: 4 workflows a Cloudflare Workers + fachada Cloudflare Pages FreeDomain.
- Respaldo: Vercel pausado; Netlify registrado como PaaS inferior.
- Trigger: push a main con cambios en rutas específicas y packages/**.


---

[ENGLISH]
Ciszu Network maintains a standardized documentation system for all projects. Every public document is published in TXT, MD, DOCX, and PDF, and each project keeps technical documentation in docs/documentation.

MONOREPO STRUCTURE
projects/
  ciszu/website/                    # Main portal (Next.js 15)
  ciszukoantony/website/            # Personal portfolio (Next.js 15)
  ciszugames/muzicmania/            # Web game, Tauri launcher, Android mobile
  ciszubot/website/ and discord-bot/# Landing + Discord.js bot
  ciszugamens/                      # Gaming community (rules and assets)
  ciszumods/                        # Mods/plugins (Ciszu DRSV)
  ciszupy/                          # Python CLI and library
  ciszuai/                          # Gemini model permissions
packages/                           # ui, cdn, db, utils, email, payments
services/supabase/                  # Migrations and backend
scripts/                            # Automation and docs pipeline
docs/                               # Global monorepo documentation

DOCUMENTATION PIPELINE
TXT (source of truth) → MD (markdown) → DOCX (Word) → PDF (distribution)

Scripts:
- scripts/txt2md.js: TXT → MD
- scripts/md2office.js: MD → DOCX with Pandoc
- scripts/txt2pdf.py: MD → PDF with ReportLab
- scripts/sync-public-docs.js: syncs docs/ → public/docs/ for each website

PER-PROJECT STRUCTURE
[project]/docs/
  documentation/    # Technical and system documentation (Markdown)
  txt/              # Public source documents
  md/               # Generated Markdown
  docx/             # Generated Word
  pdf/              # Generated PDF
  backups/          # Backups (when applicable)

Mirrors:
- projects/ciszu/website/public/docs
- projects/ciszukoantony/website/public/docs
- projects/ciszubot/website/public/docs and discord-bot/public/docs
- projects/ciszugames/muzicmania/{website,launcher,mobile}/public/docs

STANDARD PUBLIC DOCUMENTS
General: ABOUT, CATALOGO, CHANGELOG, CONTACT, CREDITS, DOCUMENTATION, TEAM
Support: FAQ, HELP, SUPPORT
Legal: GUIDELINES, LICENSE, POLICY, RULES, SECURITY, TERMS_AND_CONDITIONS
Special: ACTA, FORUM, INFORMATION, LEADERBOARD, LIBRARY, README, STATS

TECHNICAL DOCUMENTATION (2027)
- 212 Markdown documents across 7 projects: ciszu (125), muzicmania (22), ciszugamens (16), ciszubot (15), ciszukoantony (14), ciszupy (14), ciszuai (2).
- Standard header (Version, Update, Identifier, Definition) and closing with last review and related documents.
- Living content: PROJECT_STATE, PROJECT_HISTORY, STATUS_SYSTEM, and PROJECTS_SYSTEM updated with 2027 milestones.
- Sensitive auth/crypto documentation remains outside the public repository.

MANUAL DOCUMENTS
ACTA, GUIDELINES, and RULES keep manual DOCX/PDF composition to preserve their legal layout; TXT and MD sources are updated while manual binaries are preserved.

CDN AND ASSETS
- Multimedia assets in Supabase Storage (ciszu-cdn bucket).
- Resolver in packages/cdn; shared icons and format variants (avif/webp/opus).
- No offline fallback in public/: everything is served through the resolver/CDN.

CI/CD
- CI and security: GitHub Actions (lint, typecheck, tests, CodeQL, gitleaks, semgrep).
- Deploy: 4 workflows to Cloudflare Workers + FreeDomain Cloudflare Pages facade.
- Backup: Vercel paused; Netlify registered as lower-tier PaaS.
- Trigger: push to main with changes in specific paths and packages/**.
