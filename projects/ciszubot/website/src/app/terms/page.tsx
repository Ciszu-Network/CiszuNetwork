'use client';

import Link from 'next/link';
import LegalPage from '@/components/LegalPage';
import { useClientI18n } from '@/hooks/useClientI18n';
import QuickDocks from '@/components/molecules/QuickDocks';
import { PREMIUM_COPY } from '@/lib/premiumContent';
import { SupportPolicy } from '@ciszu/ui';

export default function TermsPage() {
  const { dict: t, lang } = useClientI18n();
  const c = PREMIUM_COPY[lang.startsWith('en') ? 'en' : 'es'];

  return (
    <>
      <LegalPage dict={t} kind="terms" title={t.footer.terms} />
      <section className="mx-auto max-w-3xl px-4 pb-16">
        <div className="rounded-2xl border border-rose-400/20 bg-rose-400/5 p-5 text-sm text-white/60">
          <h2 className="font-header text-sm font-black uppercase tracking-widest text-rose-300">{c.refundTitle}</h2>
          <p className="mt-2">{c.refundBody}</p>
          <p className="mt-2">{c.termsBody}</p>
          <Link href="/premium" className="mt-3 inline-flex text-xs font-bold text-rose-200 underline">
            {c.termsLink}
          </Link>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 pb-10">
        <div className="rounded-2xl border border-fuchsia-400/20 bg-fuchsia-400/5 p-5 text-sm text-white/60">
          <h2 className="font-header text-sm font-black uppercase tracking-widest text-fuchsia-300">Códigos PROMO / CC</h2>
          <p className="mt-2">
            CiszuBot permite canjear códigos virtuales PROMO desde Configuración y las páginas de planes. Los PROMO son de un solo uso por cuenta y no equivalen a los CC. Los CC (Creator Content) son una categoría distinta: solo se canjean en la tienda de MuzicMania (nunca como PROMO en otros flujos), exigen la etiqueta CC validada por soporte y pueden reutilizarse cada 24 horas desde el último canje (cooldown rodante), además de poder tener límites de uso simultáneo. Un CC puede otorgar cualquier recompensa válida, incluidos secretos. Cada código tiene valor único de 2 a 20 caracteres (MAYÚSCULAS y números), autoría registrada y registros inmutables de creación, uso y auditoría que no se borran (solo soft-delete del código). El alcance del código determina en qué webs puede canjearse (un código restringido a otra web falla aunque su recompensa se entregue por otro canal, por ejemplo Beatz en MuzicMania). Las recompensas se reclaman automáticamente con aviso por notificación; los códigos pueden expirar o ser expirados por staff y un expirado puede reactivarse con nueva fecha, mientras que uno eliminado lógicamente no. Los códigos de creador solo permiten 1 activo por cuenta, se reinician diariamente y se gestionan manualmente en la tienda; las solicitudes se envían desde Contacto. La creación requiere staff autorizado y supervisión: el owner tiene control absoluto y los administradores tienen límite de una creación diaria con aprobación pendiente de un superior. Intentos y canjes son limitados y auditados; el abuso o las multicuentas pueden anular recompensas o suspender la cuenta. Consultas: ciszunetwork@outlook.com.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 pb-10">
        <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-5 text-sm text-white/60">
          <h2 className="font-header text-sm font-black uppercase tracking-widest text-cyan-300">Descuentos globales y particulares</h2>
          <p className="mt-2">
            Las compras del ecosistema (planes y suscripciones Premium, paquetes de créditos/Beatz, artículos, donaciones, productos y servicios) pueden estar sujetas a descuentos configurables por porcentaje con alcance por website, tipo/ID de destino, condiciones (como ciclo de facturación), vigencia, límites y filtros (país, cuentas y etiquetas). Un descuento puede ser GLOBAL (aplica a todos los usuarios elegibles y el staff puede desactivarlo para una cuenta concreta en su panel) o PARTICULAR (solo cuentas con una concesión activa otorgada desde devcon, un código de canjeo u otro medio autorizado); cada descuento muestra un motivo o mensaje aclaratorio. El porcentaje se aplica antes de la conversión a la moneda mostrada; la conversión usa tasas fijas y la moneda preferida se guarda en la configuración de cuenta, y el checkout procesa el importe final en la moneda seleccionada. Los descuentos pueden vincularse como recompensa de códigos de canjeo PROMO/CC; sus usos y gestión quedan auditados y los registros de uso son inmutables (solo baja lógica del descuento). El aviso de beta, los descuentos beta y el Beta Trial son sistemas independientes que conviven: no existe un estado beta único por web. El abuso o las multicuentas pueden anular beneficios. Consultas: ciszunetwork@outlook.com.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-3xl px-4 pb-10">
        <div className="rounded-2xl border border-neon-cyan/20 bg-neon-cyan/5 p-5 text-sm text-white/60">
          <h2 className="font-header text-sm font-black uppercase tracking-widest text-neon-cyan">Telemetría</h2>
          <p className="mt-2">
            CiszuBot registra eventos técnicos de uso (comandos, servidores, versión, errores y estado del bot) para seguridad, soporte y mejora del servicio. Las webs del ecosistema registran eventos de uso y dispositivo; el launcher y la web permiten desactivar la telemetría opcional, mientras que instaladores, desinstaladores y eventos operativos del bot son necesarios. No se venden datos personales. Consulta la Política de Privacidad para finalidad, retención y derechos.
          </p>
        </div>
      </section>      <div className="mx-auto max-w-3xl px-4 pb-10">
        <SupportPolicy mode="support" siteName="CiszuBot" lang={lang.startsWith('en') ? 'en' : 'es'} />
      </div>
      <QuickDocks />
    </>
  );
}

