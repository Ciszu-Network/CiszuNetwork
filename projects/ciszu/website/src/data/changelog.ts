/**
 * Registro de cambios de Ciszu Network.
 *
 * Los tipos, el estado de despliegue y la lógica de filtrado viven en el
 * paquete compartido `@ciszunetwork/utils/changelog` para que las 4 webs
 * (ciszu, ciszukoantony, ciszubot, muzicmania) usen exactamente el mismo
 * contrato. Aquí solo se declaran los datos del proyecto.
 */
import type {
  ChangelogItem,
  ChangelogPhase,
  ChangelogStatus,
  ChangelogType,
} from '@ciszunetwork/utils/changelog';

export type {
  ChangelogDetail,
  ChangelogItem,
  ChangelogNode,
  ChangelogNodeStatus,
  ChangelogPhase,
  ChangelogPhaseStatus,
  ChangelogStatus,
  ChangelogType,
} from '@ciszunetwork/utils/changelog';

export const CHANGELOG_DATA: ChangelogItem[] = [
  {
    id: 'patch-v2.8.0',
    version: 'PATCH V2.8.0',
    code: 'P-280-MNT',
    title: 'Mantenimiento, Seguridad y Vercel',
    description: 'Auditoría de dependencias sin vulnerabilidades, páginas legales fechadas, documentación sincronizada y ajustes de caché para reducir el consumo de Vercel.',
    date: '2026-12-06',
    author: 'CiszukoAntony',
    types: ['sec', 'perf', 'docs', 'fix'],
    likes: 0,
    details: [
      { text: 'Dependencias auditadas sin avisos: cross-spawn, glob, minimatch, tar, ws, terser y cookie actualizados.', type: 'sec' },
      { text: 'Changelogs de la web con ISR de 24 h y Sentry al 10% de muestreo para bajar escrituras e invocaciones.', type: 'perf' },
      { text: 'Telemetría web enviada por lotes cada 5 minutos: misma información con ~80% menos peticiones.', type: 'perf' },
      { text: 'Páginas legales con fecha y versión 2026.12, y documentación pública re-sincronizada.', type: 'docs' },
    ],
  },
  {
    id: 'patch-v2.7.0',
    version: 'PATCH V2.7.0',
    code: 'P-270-GTM',
    title: 'GTM de verdad, reCAPTCHA Enterprise y anuncios',
    description: 'Ciszu Network migra todo el tracking de Google a GTM, actualiza reCAPTCHA a Enterprise sin secretos, y los banners inferiores ganan su botón de acción.',
    date: '2026-10-03',
    author: 'CiszuNetwork',
    types: ['feat', 'sec', 'ui', 'add'],
    likes: 0,
    details: [
      { text: 'Google Analytics y AdSense ahora viven en los contenedores de GTM de las 4 webs; GoogleScripts solo carga el contenedor.', type: 'feat' },
      { text: 'reCAPTCHA migrado a Enterprise: validación por API de assessments con risk score y sin claves secretas por web.', type: 'sec' },
      { text: 'User-ID de GA4 implementado: las 4 webs envían el identificador del usuario autenticado para informes multiplataforma.', type: 'add' },
      { text: 'Los banners inferiores de anuncios muestran su botón de acción (p. ej. "Crear cuenta CISZU ID") en todas las webs.', type: 'ui' },
      { text: 'Corregida la vista de Supabase account_public_status (security_invoker) para el linter de seguridad.', type: 'sec' },
    ],
  },
  {
    id: 'patch-v2.6.0',
    version: 'PATCH V2.6.0',
    code: 'P-260-NV',
    title: 'Navegación y Accesos Rápidos Renovados',
    description: 'El navbar reordena sus catálogos, Projects estrena icono de cuadrícula y los QuickDocks cubren todo el sitio.',
    date: '2026-09-28',
    author: 'CiszukoAntony',
    types: ['ui', 'ux', 'add'],
    likes: 0,
    details: [
      { text: 'El icono de Projects pasa del rayo genérico a la cuadrícula de cuatro cuadrados (mejor lectura de catálogo).', type: 'ui' },
      { text: 'Servicios se mueve inmediatamente después de Projects en el navbar: ambos son catálogos.', type: 'ux' },
      { text: 'QuickDocks ampliados con Projects, Courses, Documentation, Changelog, Reviews, Stats, Downloads, Feedback, Forum e Information.', type: 'add' },
    ],
  },
  {
    id: 'patch-v2.5.0',
    version: 'PATCH V2.5.0',
    code: 'P-250-CL',
    title: 'Registro de Cambios con Estado y Página Interna',
    description: 'El changelog suma hoja de ruta, glosario, protocolos de documentación, filtros funcionales, likes y una página interna por versión con información enlazada.',
    date: '2026-09-16',
    author: 'CiszukoAntony',
    types: ['feat', 'ux', 'docs'],
    likes: 0,
    details: [
      { text: 'Barra de progreso con el estado actual y diagrama de Próximos Nodos (hecho / actual / bloqueado).', type: 'feat' },
      { text: 'Página interna /changelog/<slug> por versión, con bitácora completa e info enlazada por etiquetas.', type: 'feat' },
      { text: 'El botón DETALLES abre la página real de la entrada (antes era un aviso sin acción).', type: 'ux' },
      { text: 'Likes persistidos por dispositivo y guardados para usuarios autenticados.', type: 'ux' },
      { text: 'Filtros reparados: chips clicables, contador Mostrando X–Y de Z, limpiar todo y búsqueda por versión, código o slug.', type: 'ux' },
      { text: 'Hoja de ruta, glosario y aviso interrogativo de protocolos de documentación antes de QuickDocks.', type: 'docs' },
    ],
  },
  {
    id: 'patch-v2.4.5',
    version: 'PATCH V2.4.5',
    code: 'P-245-CL',
    title: 'Changelogs Globales desde el DevConsole',
    description: 'Las entradas del registro pueden publicarse en vivo desde la consola de desarrollo, con kill switch y confirmación de entrega por web.',
    date: '2026-09-16',
    author: 'CiszukoAntony',
    types: ['add', 'build', 'docs'],
    likes: 0,
    details: [
      { text: 'Tablas global_changelogs, global_changelogs_settings y global_changelog_deliveries con RLS y kill switch.', type: 'add' },
      { text: 'Script scripts/changelogs.js con validación de etiquetas, iconos, estados y filtro de contenido prohibido.', type: 'build' },
      { text: 'Sección CHANGELOGS en el devcon (LOCAL / GLOBAL / HÍBRIDO) con casillas por web y resumen de entregas.', type: 'add' },
      { text: 'Las webs fusionan las entradas publicadas con las declaradas en el código, sin perder las estáticas.', type: 'build' },
      { text: 'Catálogo de 32 iconos SVG para el preview, extendido en las 4 webs (sparkles, rocket, gauge, bug, palette, database, globe, wrench).', type: 'docs' },
    ],
  },
  {
    id: 'patch-v2.4.4',
    version: 'PATCH V2.4.4',
    code: 'P-244-NA',
    title: 'Navegación Unificada y Turnstile Optimizado',
    description: 'La navbar adopta el patrón de Ciszubot con la sección Information al final y Turnstile deja de recargar su script en los reintentos.',
    date: '2026-09-14',
    author: 'CiszukoAntony',
    types: ['ui', 'perf', 'ux'],
    likes: 0,
    details: [
      { text: 'Iconos con etiqueta bajo el cursor, dropdown Information al final y enlace a la página propia.', type: 'ui' },
      { text: 'Nuevas páginas /information sin navbar duplicado en las 4 webs.', type: 'ui' },
      { text: 'Turnstile: script más liviano, timeout reducido y helper compartido con AbortController.', type: 'perf' },
    ],
  },
  {
    id: 'patch-v2.4.3',
    version: 'PATCH V2.4.3',
    code: 'P-243-UI',
    title: 'Componentes HeroUI, Carrusel y Temas',
    description: 'Adopción de HeroUI con carrusel embla, animaciones por scroll y next-themes para el tema claro/oscuro.',
    date: '2026-09-13',
    author: 'CiszukoAntony',
    types: ['add', 'ui', 'build'],
    likes: 0,
    details: [
      { text: 'HeroUI integrado como base de componentes, con carrusel embla y animaciones ligadas al scroll.', type: 'add' },
      { text: 'next-themes para el cambio de tema persistente entre visitas.', type: 'ui' },
      { text: 'Build de Vercel reparado retirando el import de estilos que rompía la compilación.', type: 'build' },
    ],
  },
  {
    id: 'patch-v2.4.2',
    version: 'PATCH V2.4.2',
    code: 'P-242-CT',
    title: 'Contacto Estilo MuzicMania y Stats Renovadas',
    description: 'El formulario de contacto se replantea con el patrón de MuzicMania, sin Google Maps, y las páginas de estadísticas ganan nuevos gráficos.',
    date: '2026-09-11',
    author: 'CiszukoAntony',
    types: ['rework', 'ui', 'fix'],
    likes: 0,
    details: [
      { text: 'Sistema de contacto replicado en Ciszu y Ciszubot desde la referencia de MuzicMania.', type: 'rework' },
      { text: 'Retirado Google Maps del contacto y reescritas las páginas de estadísticas.', type: 'ui' },
      { text: 'Iconos de stats reparados (chart-bar) y resiliencia de impresiones en los anuncios.', type: 'fix' },
    ],
  },
  {
    id: 'patch-v2.4.1',
    version: 'PATCH V2.4.1',
    code: 'P-241-I18',
    title: 'Sistema i18n, Tema Claro y Rutas en Inglés',
    description: 'Internacionalización completa de los 4 websites, tema claro terminado y todas las rutas migradas a inglés con redirecciones permanentes.',
    date: '2026-09-10',
    author: 'CiszukoAntony',
    types: ['add', 'refactor', 'ux'],
    likes: 0,
    details: [
      { text: 'Sistema i18n completo con traducciones y persistencia de idioma.', type: 'add' },
      { text: 'Tema claro completado en los 4 websites.', type: 'ux' },
      { text: 'Rutas unificadas en inglés (/downloads, /terms, /privacy) con redirects permanentes desde las antiguas.', type: 'refactor' },
      { text: 'Disclaimers y anuncios admiten botones de acción con enlaces.', type: 'add' },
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

/**
 * Estado de despliegue: alimenta la barra de progreso, las tarjetas de estado
 * y el diagrama de "Próximos Nodos" del encabezado.
 */
export const CHANGELOG_STATUS: ChangelogStatus = {
  headline: 'PLATAFORMA CISZU V2.8',
  progress: 90,
  progressStartLabel: 'Registro de cambios en vivo',
  progressEndLabel: 'Lanzamiento estable',
  version: 'v2.8.0',
  deploy: 'OPERATIVO / SUPABASE',
  developer: 'CiszukoAntony',
  nodes: [
    { label: 'CDN Unificado', desc: 'Resolución híbrida de assets', status: 'done' },
    { label: 'Registro con Estado', desc: 'Roadmap, glosario y página interna', status: 'done' },
    { label: 'Changelogs en Vivo', desc: 'Publicación desde el devcon', status: 'next' },
    { label: 'Lanzamiento Público', desc: 'Apertura general del ecosistema', status: 'locked' },
  ],
  phases: [
    {
      id: 'patch-v2.5.0',
      name: 'PATCH V2.5.0',
      status: 'current',
      progress: 88,
      tasks: [
        { text: 'Changelog con página interna, roadmap y glosario', done: true },
        { text: 'Changelogs globales desde el devcon (Supabase + kill switch)', done: true },
        { text: 'Navegación unificada y rutas en inglés en las 4 webs', done: true },
        { text: 'Historial de versiones suscribible por RSS', done: false },
      ],
    },
    {
      id: 'patch-v2.6.0',
      name: 'PATCH V2.6.0',
      status: 'planned',
      progress: 0,
      tasks: [
        { text: 'Historial de versiones suscribible por RSS', done: false },
        { text: 'Panel de contribuciones abiertas', done: false },
        { text: 'Métricas públicas de Core Web Vitals', done: false },
        { text: 'Búsqueda global desde el navbar', done: false },
      ],
    },
  ],
};

/** Glosario canónico de etiquetas del registro de cambios. */
export const CHANGELOG_GLOSSARY: { type: ChangelogType; desc: string }[] = [
  { type: 'add', desc: 'Inyección de nuevos módulos, funciones o activos.' },
  { type: 'hotfix', desc: 'Intervención de emergencia para errores críticos.' },
  { type: 'rework', desc: 'Reestructuración profunda de mecánicas existentes.' },
  { type: 'bugfix', desc: 'Erradicación de anomalías y comportamientos erróneos.' },
  { type: 'perf', desc: 'Optimización de recursos y velocidad de respuesta.' },
  { type: 'ux', desc: 'Mejoras en el flujo de interacción y accesibilidad.' },
  { type: 'sec', desc: 'Fortalecimiento de protocolos de seguridad.' },
  { type: 'refactor', desc: 'Limpieza y reestructuración de la base de código.' },
  { type: 'build', desc: 'Mejoras en el sistema de compilación y despliegue.' },
];
