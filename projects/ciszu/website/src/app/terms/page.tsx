import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
﻿import type { Metadata } from 'next';
import { LegalDocument, SupportPolicy, type LegalArticle, type InfoTheme } from '@ciszu/ui';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import { CISZU_NETWORK } from '@/config/site';
import { cookies } from 'next/headers';
import { getDict, parseLang } from '@/lib/i18n';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/terms' },
  title: 'Ciszu Network | TERMS',
  description: 'Términos y condiciones de uso de los servicios de Ciszu Network y sus webs.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

const THEME: InfoTheme = {
  accent: 'text-neon-cyan',
  accentBg: 'bg-neon-cyan/10',
  accentBorder: 'border-neon-cyan/40',
  card: 'bg-white/5',
  border: 'border-white/10',
  gradient: 'from-neon-cyan via-brand-light to-neon-purple',
};

const ARTICLES: LegalArticle[] = [
  {
    id: 99,
    title: 'TELEMETRÍA Y DATOS TÉCNICOS',
    content: 'Telemetría y datos técnicos: para operar, proteger y mejorar los servicios tratamos eventos de uso, versión, sistema operativo, arquitectura, idioma, país aproximado derivado de la IP, identificadores anónimos de dispositivo y sesión, y estado online/offline. La telemetría de instaladores y desinstaladores es necesaria para seguridad, soporte y conteo de descargas; la del launcher y la web puede desactivarse en la configuración correspondiente. Los datos se almacenan en el entorno restringido de Ciszu Network, no se venden y se conservan según la política de retención. La IP también se usa para seguridad de sesiones y diagnóstico.',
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
    title: 'ACEPTACIÓN DE LOS TÉRMINOS',
    content:
      'Al acceder o usar cualquiera de los servicios de Ciszu Network (webs, bot multisocial, juegos, aplicaciones y contenido) aceptas estos Términos y Condiciones y la Política de Privacidad. Si no estás de acuerdo, no uses los servicios.',
  },
  {
    id: 2,
    title: 'USO DE LOS SERVICIOS',
    content:
      'Los servicios se ofrecen "tal cual" y "según disponibilidad". Te comprometes a usarlos de forma legal, sin dañar, sobrecargar o intentar acceder sin autorización a sistemas, redes o cuentas del ecosistema. Queda prohibido el uso automatizado (bots, scraping) salvo autorización expresa.',
  },
  {
    id: 3,
    title: 'CUENTAS (CISZU ID)',
    content:
      'El registro es opcional y requiere verificación por código temporal. Eres responsable de la confidencialidad de tus credenciales y de toda actividad realizada con tu cuenta. Ciszu Network puede suspender o eliminar cuentas que violen estos términos o las políticas de seguridad, sin perjuicio de los derechos del usuario de solicitar la recuperación conforme a la política de cuentas.',
  },
  {
    id: 4,
    title: 'CONTENIDO Y PROPIEDAD INTELECTUAL',
    content:
      'Todo el contenido, logos, marcas, diseño y código de Ciszu Network es propiedad de Ciszu Network y Ciszuko Antony, salvo indicación contraria. No está permitida su reproducción, distribución o uso comercial sin autorización previa.',
  },
  {
    id: 5,
    title: 'EMPRESAS Y PRODUCTOS DE TERCEROS',
    content:
      'Algunos servicios integran productos de terceros (Google, Supabase, Vercel, Discord, YouTube, etc.). El uso de esos productos se rige por sus propios términos y políticas; Ciszu Network no es responsable de ellos.',
  },
  {
    id: 6,
    title: 'COMUNICACIONES ELECTRÓNICAS',
    content:
      'Al crear una cuenta o suscribirte, puedes recibir emails transaccionales (verificación, recuperación, avisos de seguridad) del ecosistema Ciszu Network. Estos emails no son publicidad. Los emails promocionales solo se envían con consentimiento explícito y siempre incluyen opción de baja.',
  },
  {
    id: 7,
    title: 'LIMITACIÓN DE RESPONSABILIDAD',
    content:
      'Ciszu Network no será responsable de daños indirectos, incidentales o consecuentes derivados del uso o la imposibilidad de uso de los servicios, incluida la pérdida de datos o interrupciones del servicio. La responsabilidad máxima se limita al importe pagado, en su caso, por el usuario en los últimos 12 meses.',
  },
  {
    id: 8,
    title: 'MODIFICACIONES',
    content:
      'Ciszu Network puede actualizar estos términos en cualquier momento. Los cambios se publicarán en esta página y, si son sustanciales, se notificarán por los canales del ecosistema. El uso continuado tras los cambios implica su aceptación.',
  },
  {
    id: 9,
    title: 'LEY APLICABLE Y JURISDICCIÓN',
    content:
      'Estos términos se rigen por la legislación de la República Bolivariana de Venezuela. Para cualquier controversia, las partes se someten a los tribunales competentes de Caracas, Venezuela, salvo que la ley disponga otra cosa.',
  },
  {
    id: 10,
    title: 'CONTACTO',
    content: `Para preguntas sobre estos términos escríbenos a: ${CISZU_NETWORK.email}`,
  },
];

export default async function TermsPage() {
  const t = getDict(parseLang((await cookies()).get('ciszu_lang')?.value));
  return (
    <div className="relative min-h-screen pt-24 pb-20 px-4">
      <PageAmbience />
      <PageReveal className="relative mx-auto max-w-4xl">
        <LegalDocument
          icon="file-text"
          title={t.legalPages.termsTitle}
          subtitle="Condiciones de uso de los servicios"
          docLabel={`Términos y Condiciones de ${CISZU_NETWORK.name}`}
          articles={ARTICLES}
          signOff={{ title: 'Compromiso de Transparencia', subtitle: 'Actualizado el 6 de diciembre de 2026 · v2026.12 — Ciszu Network' }}
          officialLink={{ label: 'Ver versión oficial', href: 'https://www.ciszu.run.place/terms' }}
          theme={THEME}
        />
      </PageReveal>

      <div className="mx-auto max-w-4xl px-4 pb-10">
        <SupportPolicy mode="support" siteName="Ciszu Network" />
      </div>

      <QuickDocks />
    </div>
  );
}
