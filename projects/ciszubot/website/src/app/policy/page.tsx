import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
﻿import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { getDict, parseLang } from '@/lib/i18n';
import { LegalDocument, type LegalArticle } from '@ciszu/ui';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import { INFO_THEME as THEME } from '@/components/layout/pageTheme';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/policy' },
  title: 'CiszuBot | POLICY',
  description:
    'Políticas de privacidad, uso de datos, cookies, anuncios y propiedad intelectual de CiszuBot y Ciszu Network.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

const ARTICLES: LegalArticle[] = [
  {
    id: 99,
    title: 'TELEMETRÍA Y DATOS TÉCNICOS',
    content: 'Telemetría y datos técnicos: para operar, proteger y mejorar el servicio tratamos eventos de uso, versión, sistema operativo, arquitectura, idioma, país aproximado derivado de la IP, identificadores anónimos de dispositivo y sesión, y estado online/offline. La telemetría de instaladores y desinstaladores es necesaria para seguridad, soporte y conteo de descargas; la del launcher y la web puede desactivarse en la configuración correspondiente. Los datos se almacenan en el entorno restringido de Ciszu Network, no se venden y se conservan según la política de retención. La IP también se usa para seguridad de sesiones y diagnóstico.',
  },

  {
    id: 101,
    title: 'DESCUENTOS GLOBALES Y PARTICULARES',
    content:
      'Códigos de descuento: las compras del ecosistema (planes y suscripciones Premium, paquetes de créditos/Beatz, artículos de tienda, donaciones, productos y servicios) pueden estar sujetas a descuentos configurables por porcentaje con alcance por website, tipo/ID de destino, condiciones (por ejemplo ciclo de facturación), vigencia, límites y filtros (país, cuentas, etiquetas). Un descuento puede ser GLOBAL (aplica a todos los usuarios elegibles; el staff puede desactivarlo para una cuenta concreta desde su panel) o PARTICULAR (solo para cuentas con una concesión activa otorgada desde devcon, un código de canjeo u otro medio autorizado); cada descuento muestra un motivo o mensaje aclaratorio. El porcentaje se aplica antes de la conversión a la moneda mostrada; la conversión usa tasas de cambio fijas versionadas en el código y la moneda preferida puede guardarse en la configuración de cuenta. El checkout procesa el importe final convertido en la moneda seleccionada. Los descuentos pueden vincularse como recompensa de códigos de canjeo PROMO/CC; sus usos y gestión quedan auditados y los registros de uso son inmutables (solo baja lógica del descuento). El aviso de beta, los descuentos beta y el Beta Trial son sistemas independientes que conviven; no existe un estado beta único por web. El abuso o las multicuentas pueden anular beneficios. Consultas: ciszunetwork@outlook.com.',
  },
  {
    id: 100,
    title: 'CÓDIGOS DE CANJEO PROMO Y CC',
    content:
      'Códigos de canjeo PROMO y CC: el ecosistema permite canjear códigos virtuales PROMO desde la configuración de cuenta, las páginas de planes premium y la tienda; los códigos CC (Creator Content) se canjean exclusivamente en la tienda de MuzicMania. Los códigos tienen un valor único de 2 a 20 caracteres (solo MAYÚSCULAS y números), autoría registrada (quién lo creó, rol, web y fecha) y registros inmutables de creación, uso y auditoría (cuenta, web, país, fecha, recompensa entregada y telemetría) que no se borran aunque el código se elimine lógicamente (soft-delete). Los PROMO son de un solo uso por cuenta y no se pueden reutilizar ni equivalen a los CC. Los CC (Creator Content) son una categoría distinta: solo se canjean en la tienda de MuzicMania (nunca como PROMO en otros flujos), exigen que la cuenta esté validada por soporte con la etiqueta CC y pueden reutilizarse cada 24 horas contadas desde el último canje (cooldown rodante), además de poder tener límites de uso simultáneo. Un CC puede otorgar cualquier recompensa válida, incluidos secretos; el secreto reclamado se guarda como recompensa de la cuenta con su origen CC registrado. Los códigos de categoría creador solo permiten 1 código activo por cuenta, se reinician diariamente y se agregan o quitan manualmente en la tienda; las solicitudes de código de creador o validación de cuenta CC se envían desde la página de contacto. Cada código tiene un alcance de webs donde puede canjearse; un código con alcance restringido falla en otra web aunque su recompensa se entregue por otro canal (por ejemplo, Beatz acreditados en MuzicMania). Al canjear, la recompensa (secretos animados en la página, Beatz, artículos, descuentos, planes, códigos de creador u otros) se reclama automáticamente y se avisa por notificación; si ya tienes el mismo artículo, descuento o plan, el código expiró, alcanzó su límite, fue filtrado por país/etiqueta/cuenta o ya fue canjeado, se muestra un error específico. Los códigos pueden expirar automáticamente o por acción del staff; un código expirado puede reactivarse indicando una nueva fecha, pero uno eliminado lógicamente nunca puede reactivarse. La creación está reservada a staff autorizado con supervisión: el owner tiene control absoluto y los administradores tienen límite de una creación diaria y sus códigos quedan pendientes de aprobación de un superior. Los intentos y canjes están limitados y auditados; el abuso, las multicuentas o el uso fraudulento pueden anular recompensas o suspender la cuenta. El aviso de secretos ya vistos usa almacenamiento local del navegador. Consultas: ciszunetwork@outlook.com.',
  },
  {
    id: 1,
    title: 'PRIVACIDAD',
    content:
      'Ciszu Network respeta tu privacidad. No recopilamos información personal sin tu consentimiento explícito. Los datos proporcionados a través del bot, formularios de contacto, registro o uso de los servicios se utilizan únicamente para el fin para el que fueron dados y nunca se comparten con terceros sin autorización, salvo obligación legal o para la operación técnica de los servicios.',
  },
  {
    id: 2,
    title: 'USO DE DATOS',
    content:
      'La información recopilada se utiliza para: (1) mantener el bot en funcionamiento y mejorar sus comandos, (2) personalizar tu experiencia y la de tu servidor, (3) mostrar anuncios e integraciones relevantes, (4) comunicarnos contigo y (5) cumplir obligaciones legales. Puedes solicitar la eliminación de tus datos en cualquier momento contactándonos. No vendemos datos personales a terceros.',
  },
  {
    id: 3,
    title: 'DATOS QUE ALMACENA EL BOT',
    content:
      'CiszuBot solo registra un contador de comandos ejecutados, el estado de conexión del servidor y la configuración que tú defines (canales, módulos activos, idioma y avisos). No lee, guarda ni procesa el contenido de los mensajes, archivos ni datos personales de los usuarios de Discord.',
  },
  {
    id: 4,
    title: 'ANUNCIOS Y PUBLICIDAD',
    content:
      'Ciszu Network muestra anuncios propios (promoción del ecosistema) y, en el futuro, de terceros, tanto en las webs como en las respuestas del bot. Todos los anuncios son opcionales y cerrables. Los datos de interacción con anuncios (impresiones, clics, cierres) se miden de forma agregada para mejorar la experiencia y la relevancia, y pueden incluir señales de audiencia (idioma, ubicación aproximada).',
  },
  {
    id: 5,
    title: 'BLOQUEADORES DE ANUNCIOS',
    content:
      'Para mantener CiszuBot y todas sus páginas funcionando dependemos de la publicidad (autopatrocinio del ecosistema, monetización y mantenimiento). Si detectamos un bloqueador de anuncios te lo haremos saber con un aviso claro y respetuoso, pidiéndote que lo desactives en nuestro sitio. Puedes elegir desactivarlo (con contador de recarga) o seguir usando la página sin anuncios; esta elección se guarda solo en tu navegador y se renueva cada 12 horas.',
  },
  {
    id: 6,
    title: 'DATOS PARA RECOMENDACIÓN DE ANUNCIOS',
    content:
      'Para recomendar mejores anuncios, Ciszu Network puede usar datos de navegación y de audiencia agregados (páginas visitadas, idioma del navegador, región aproximada) recogidos por Google Analytics 4. Estos datos se tratan de forma agregada y anónima; no se utilizan para identificar a una persona concreta fuera de lo necesario para el servicio. El usuario puede bloquear las cookies de análisis desde su navegador o desde las preferencias del sitio.',
  },
  {
    id: 7,
    title: 'GEOLOCALIZACIÓN',
    content:
      'Podemos estimar tu ubicación aproximada (región/país) a partir de tu dirección IP para: (1) ofrecer contenido y anuncios relevantes a tu región, (2) cumplir requisitos legales locales y (3) mejorar la seguridad (detección de accesos sospechosos). La geolocalización precisa (GPS) solo se utiliza si una funcionalidad la requiere explícitamente y con tu consentimiento; nunca se usa para anuncios.',
  },
  {
    id: 8,
    title: 'CUENTAS Y REGISTRO (CISZU ID)',
    content:
      'La creación de cuentas (CISZU ID) es opcional y sirve para sincronizar tu perfil, tus preferencias y el acceso al dashboard del bot entre los servicios del ecosistema. Al crear una cuenta aceptas esta política, eres responsable de mantener la confidencialidad de tus credenciales y de la actividad realizada con tu cuenta. Puedes eliminar tu cuenta contactándonos; los datos asociados se suprimirán salvo retención legal.',
  },
  {
    id: 90,
    title: 'CUENTAS: VERIFICACIÓN, ELIMINACIÓN Y RETENCIÓN',
    content:
      'El registro exige verificación por código temporal (C-XXX XXX) enviado a tu correo: sin completarla, la cuenta no se activa; cada código expira en 3 horas y los reenvíos están limitados por seguridad. Cada inicio de sesión puede exigir un código temporal, desactivable desde la configuración de tu cuenta. Eliminar la cuenta (Danger Zone) NO borra los datos: suspende la cuenta 15 días (deindexada y anonimizada públicamente, con respaldo) y podrás recuperarla iniciando sesión en ese plazo (al recuperarla, no podrás eliminarla de nuevo durante 30 días). Si no la recuperas, pasados los 15 días se eliminan credenciales y validación de acceso, pero el identificador (UUID), el correo, el contenido y las sanciones permanecen vinculados internamente por seguridad y trazabilidad; el correo podrá reutilizarse para una cuenta nueva con un aviso. Datos no personales (puntuaciones, logros, guardados) pueden permanecer visibles según tu configuración. Las sanciones (baneos, mutes) permanecen ligadas al identificador aunque se elimine la cuenta. Borrado definitivo de contenido concreto: ciszunetwork@outlook.com.',
  },
  {
    id: 9,
    title: 'COOKIES Y ANALÍTICA',
    content:
      'Nuestros sitios utilizan cookies esenciales para el funcionamiento básico y para recordar tus preferencias (tema, idioma). Además, usamos cookies de analítica (Google Analytics 4 y Cloudflare Web Analytics) para medir el tráfico y el rendimiento de los anuncios. Las cookies de terceros solo se activan con tu consentimiento; puedes gestionarlas o rechazarlas desde las preferencias del sitio o tu navegador.',
  },
  {
    id: 10,
    title: 'ENLACES EXTERNOS',
    content:
      'Las webs y respuestas de CiszuBot pueden contener enlaces a sitios externos como Discord, YouTube, GitHub, Top.gg y otros. No nos responsabilizamos por el contenido ni las políticas de privacidad de dichos sitios; al visitarlos aplican sus propios términos.',
  },
  {
    id: 11,
    title: 'PROPIEDAD INTELECTUAL',
    content:
      'Todo el contenido, logotipos, marcas y diseños mostrados en este sitio y en el bot son propiedad de Ciszu Network y Ciszuko Antony, salvo que se indique lo contrario. Queda prohibida su reproducción o uso sin autorización. Los términos de licencia del software se detallan en la página de Licencia.',
  },
  {
    id: 12,
    title: 'CONTACTO LEGAL',
    content:
      'Para asuntos legales o solicitudes formales (acceso, rectificación, supresión de datos) escríbenos a ciszunetwork@outlook.com. También puedes abrir una incidencia desde la página de Soporte o contactarnos en el servidor oficial de Discord de Ciszu Network.',
  },
];

export default async function PolicyPage() {
  const dict = getDict(parseLang((await cookies()).get('ciszubot_lang')?.value));
  return (
    <div className="relative min-h-screen pt-24 pb-20 px-4">
      <PageAmbience />
      <div className="max-w-screen-xl mx-auto">
        <div className="max-w-4xl mx-auto">
          <PageReveal>
            <LegalDocument
              icon="lock"
              title={dict.legalPage.policyTitle}
              subtitle="Privacidad, datos y transparencia"
              docLabel="Política Oficial de CiszuBot"
              articles={ARTICLES}
              signOff={{ title: 'Compromiso de Privacidad', subtitle: 'Actualizado el 6 de diciembre de 2026 · v2026.12 — Ciszu Network' }}
              theme={THEME}
            />
          </PageReveal>
        </div>
      </div>

      <QuickDocks />
    </div>
  );
}

