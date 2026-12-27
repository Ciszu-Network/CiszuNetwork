# Documentación oficial — Ciszu Network

Esta carpeta (`documentation/`) contiene la **documentación oficial** del proyecto Ciszu
Network: fuente de verdad para decisiones, arquitectura, estándares y estado. Se revisa en
commits como el resto del repo.

> **Reglas del sistema de documentación**: cabecera, nomenclatura, sufijos, formato y límites
> de líneas están definidos en `DOCUMENTATION_SYSTEM.md`. Leerlo antes de crear o modificar
> cualquier documento.

## Índice por categoría

### Sistemas
`ARCHITECTURE.md` · `FULL_STACK_SYSTEM.md` (stack) · `DB_SYSTEM.md` (BD/consultas) · `AUTH_SYSTEM.md` (auth) · `ACCOUNT_SYSTEM.md` (cuentas: verificacion, eliminacion, roles) · `API_TOKENS_SYSTEM.md` (tokens personales por web: prefijos, scopes, 2FA, historial y gestion) · `CACHING_SYSTEM.md` · `CDN_SYSTEM.md` · `ICON_SYSTEM.md` · `MEDIA_FORMATS_SYSTEM.md` · `DOCKER_SYSTEM.md` · `TESTING_SYSTEM.md` · `TOOLS_SYSTEM.md` · `GLOBAL_SYSTEM.md` · `VAULT_SYSTEM.md` (credenciales) · `DOMAINS_SYSTEM.md` · `SITE_ROUTING_SYSTEM.md` (routing multi-PaaS/Cloudflare/FreeDomain/Vercel) · `MONITORING_SYSTEM.md` (UptimeRobot + ntfy) · `ANALYTICS_SYSTEM.md` · `ERRORS_SYSTEM.md` (Sentry) · `EMAILS_SYSTEM.md` · `PAYMENTS_SYSTEM.md` · `MONETIZATION_MODELS_SYSTEM.md` (estado de monetización, planes freemium, métodos de pago y retiro VE) · `PREMIUM_SUBSCRIPTION_SYSTEM.md` (Beta Trial automático, planes pagados, checkout NOWPayments, cancelación, staff step-up y políticas) · `REVIEWS_SYSTEM.md` · `GOOGLE_SYSTEM.md` · `GLOBAL_ADVISOR_SYSTEM.md` (mensajes globales del admin a las webs) · `FEATURE_FLAGS_SYSTEM.md` (kill switches del bot + beta premium) · `CORS_SYSTEM.md` · `BUSINESS_SYSTEM.md` · `OPENCODE_SYSTEM.md` (voz + comandos) · `MODELS_LLM_SYSTEM.md` (historial y facturación de modelos LLM) · `MODELS_SKILLS_SYSTEM.md` (galería de skills del agente opencode) · `REMOTE_CONTROL_SYSTEM.md` (SSH/Tailscale/ciszu-ai) · `KNOWLEDGE_SYSTEM.md` (educación) · `DOCUMENTATION_SYSTEM.md` (reglas de docs) · `VISUAL_BUILDERS_SYSTEM.md` (editores visuales UI/UX) · `STATISTICS_SYSTEM.md` · `STATUS_SYSTEM.md` · `PROJECTS_SYSTEM.md` · `ACTIONS_RUNNERS_SYSTEM.md` (CI/deploys locales sin GH Actions) · `STAFF_SYSTEM.md` (gestión de empleados y STAFFCON) · `EMPLOYEES_SYSTEM.md` (modelo organizacional: cargos, rangos, permisos, horarios) · `CUSTOMERS_SYSTEM.md` (gestión de clientes y CUSTOMERSCON) · `AD_SYSTEM.md` (sistema de anuncios: intrusivos, particulares, recompensa, opcionales + GA4) · `GLOBAL_SYSTEM.md` (sistema global y flujo de trabajo, antiguo WORKFLOW_SYSTEM) · `CHANGELOG_SYSTEM.md` (registro de cambios: índice/detalle, estado, roadmap, likes) · `INSTALLERS_SYSTEM.md` (build, NSIS, releases, update/reinstall/uninstall) · `DESKTOP_SHELL_SYSTEM.md` (shell reutilizable: instalador, hub, desinstalador, launcher y plantilla) · `LAUNCHER_SYSTEM.md` (launcher de escritorio: auth, offline, bandeja, idioma y update) · `LINUX_SYSTEM.md` (ecosistema híbrido Windows + Fedora: shell, toolchain, OpenCode, MuzicMania) · `APP_ALTERNATIVES_PLAN.md` (inventario de apps Windows y alternativas Linux) ·
`RELEASE_POLICY_SYSTEM.md` (manifiesto firmado, canales, rangos y bloqueos obligatorios) · `TELEMETRY_SYSTEM.md` (telemetría de launcher, setups, web y bot) · `TEST_FUNNY.md` (proyectos y páginas con humor, pruebas no oficiales)

### Arquitectura por capas
`FRONTEND_SYSTEM.md` (frontend) · `BACKEND_SYSTEM.md` (backend) · `PACKAGES_SYSTEM.md` (paquetes compartidos) · `UI_COMPONENTS_SYSTEM.md` (componentes UI + Storybook/Chromatic/Figma) · `GLOBAL_COMPONENTS_SYSTEM.md` (sistemas globales: disclaimers, toasts, FABs, navbar/footer, zoom/island, theme/lang, auth) · `FRAMEWORKS_SYSTEM.md` (frameworks) · `STYLES_SYSTEM.md` (estilos) · `COLOR_SYSTEM.md` (color)

### Planes
`COMPANY_REGISTRATION_PLAN.md` · `RIF_PERSON_PLAN.md` · `COMMERCIAL_REGISTRATION_PLAN.md` · `INTERNATIONAL_LLC_PLAN.md` · `TAX_PLAN.md` · `TRADEMARK_PLAN.md` · `ORGANIZATIONAL_SCALABILITY_PLAN.md` · `RAG_VECTORS_PLAN.md` · `AI_ART_PLAN.md` · `VPS_PLAN.md` · `STATIC_MIGRATION_PLAN.md` (migración a estático/ISR ejecutada: reporte de Fases 0-4, verificación post-deploy, alertas y pendientes) · `TOOLS_EVALUATION_PLAN.md` (evaluación de servicios/herramientas candidatas) · `PRD_GLOBAL_SYSTEM.md` (Product Requirement Document global) · `TRD_GLOBAL_SYSTEM.md` (Technical Requirement Document global) · `UIDBUXDB_GLOBAL_SYSTEM.md` (UI/UX Design Brief global) · `BACKEND_SCHEMA_GLOBAL_SYSTEM.md` (backend + schema global) · `IMPLEMENTATION_PLAN_GLOBAL_SYSTEM.md` (plan de implementación global)

### Protocolos
`SECURITY_PROTOCOLS.md` · `CODE_PRINCIPLES_PROTOCOLS.md` · `IT_GLOSSARY_PROTOCOLS.md` · `GEOGRAPHIC_CONTEXT_PROTOCOLS.md` · `HISTORICAL_CONTEXT_PROTOCOLS.md` · `TARGET_AUDIENCE_PROTOCOLS.md` · `HEALTH_AND_SAFETY_PROTOCOLS.md` · `SCHEDULE_PROTOCOLS.md` · `CONTACTS_PROTOCOLS.md` · `MATERIAL_ICONS_PROTOCOLS.md` · `ART_PROTOCOLS.md` · `DEVSECOPS_SYSTEM.md` · `ONLINE_SERVICES_SYSTEM.md` · `MONETIZATION_PROTOCOLS.md` (monetización: donaciones, anuncios, tienda Beatz, planes premium y cobro/retiro)

### Estado
`TODO.md` (lista de tareas; solo lo edita Ciszuko Antony) · `PROJECTS_SYSTEM.md` (estado + historial) · `STATUS_SYSTEM.md` (estado operativo)

## Reglas

- Cambiar esta documentación = actualizar también las **referencias cruzadas** (paths,
  `docs/*.md`, scripts, `AGENTS.md`).
- No borrar secciones sin antes actualizar quien las referencia.
- Todo doc nuevo debe cumplir `DOCUMENTATION_SYSTEM.md`: nombre `NOMBRE_SUFIJO.md` (inglés,
  MAYÚSCULAS, `_`), cabecera estándar (Versión/Actualización/Identificador), mínimo **200
  líneas** y cierre con referencias.
- Los docs de estado quedan exentos del límite de líneas; `TODO.md` solo lo edita Ciszuko
  Antony.

_Última revisión: 16 dic 2026._ Relacionado: `DOCUMENTATION_SYSTEM.md`, `AGENTS.md`.


