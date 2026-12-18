import Link from 'next/link';
import { Icon } from './Icon';

type PaymentTrustLang = 'es' | 'en';

export interface PaymentTrustBadgesProps {
  lang?: PaymentTrustLang;
  className?: string;
  showHeader?: boolean;
  compact?: boolean;
}

const COPY = {
  es: {
    title: 'Pagos y confianza',
    subtitle:
      'Cobros procesados por proveedores externos. No almacenamos datos de tarjeta; cada marca enlaza a su política legal.',
    secure: 'Cifrado TLS',
    pci: 'PCI DSS',
    bank: 'Transferencia bancaria',
    bankHint: 'Disponible como método manual coordinado con soporte.',
  },
  en: {
    title: 'Payments and trust',
    subtitle:
      'Charges are processed by external providers. We do not store card data; every brand links to its legal policy.',
    secure: 'TLS encryption',
    pci: 'PCI DSS',
    bank: 'Bank transfer',
    bankHint: 'Available as a manual method coordinated with support.',
  },
} as const;

const PROVIDERS = [
  {
    name: 'Stripe',
    href: 'https://stripe.com/legal',
    color: '#635BFF',
    mark: <Icon name="stripe" style="brand" size={30} />,
  },
  {
    name: 'PayPal',
    href: 'https://www.paypal.com/legalhub/home',
    color: '#0070E0',
    mark: <Icon name="paypal" style="brand" size={26} />,
  },
  {
    name: 'Payoneer',
    href: 'https://www.payoneer.com/legal/',
    color: '#FF4800',
    mark: <Icon name="payoneer" style="brand" size={26} />,
  },
  {
    name: 'Mercado Pago',
    href: 'https://www.mercadopago.com/legal',
    color: '#00B1EA',
    mark: <Icon name="mercadopago" style="brand" size={30} />,
  },
  {
    name: 'NOWPayments',
    href: 'https://nowpayments.io/terms',
    color: '#7C3AED',
    mark: <Icon name="nowpayments" style="brand" size={26} />,
  },
  {
    name: 'Visa',
    href: 'https://usa.visa.com/legal.html',
    color: '#1A1F71',
    mark: <Icon name="visa" style="brand" size={30} />,
  },
  {
    name: 'Mastercard',
    href: 'https://www.mastercard.com/global/en/legal.html',
    color: '#EB001B',
    mark: <Icon name="mastercard" style="brand" size={28} />,
  },
] as const;

export function PaymentTrustBadges({
  lang = 'es',
  className = '',
  showHeader = true,
  compact = false,
}: PaymentTrustBadgesProps) {
  const t = COPY[lang];
  const badges = PROVIDERS.map((provider) => (
    <a
      key={provider.name}
      href={provider.href}
      target="_blank"
      rel="noopener noreferrer"
      title={`${provider.name} — legal`}
      aria-label={`${provider.name} legal`}
      className="group flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-xl border-2 bg-surface/70 px-2 py-2 text-center transition hover:-translate-y-0.5 hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-blue"
      style={{
        borderColor: `${provider.color}cc`,
        backgroundColor: `${provider.color}14`,
        boxShadow: `inset 0 1px 0 ${provider.color}33, 0 10px 24px -18px ${provider.color}`,
      }}
      data-provider={provider.name.toLowerCase().replace(/\s+/g, '-')}
    >
      <span
        className="grid h-9 w-11 shrink-0 place-items-center rounded-lg border shadow-sm ring-1 ring-black/20 transition group-hover:scale-105"
        style={{ backgroundColor: provider.color, borderColor: `${provider.color}` }}
      >
        <span className="grid place-items-center text-white [&_svg]:text-white [&_img]:brightness-0 [&_img]:invert">
          {provider.mark}
        </span>
      </span>
      <span className="max-w-full truncate text-[8px] font-black uppercase tracking-widest text-ink/70 group-hover:text-ink">
        {provider.name}
      </span>
    </a>
  ));

  return (
    <section className={className}>
      {showHeader && (
        <header className={compact ? 'mb-3' : 'mb-4'}>
          <h2 className="font-header text-[11px] font-black uppercase tracking-[0.3em] text-ink">{t.title}</h2>
          <p className="mt-2 max-w-2xl text-xs leading-relaxed text-muted">{t.subtitle}</p>
        </header>
      )}
      <div className={`grid gap-2 ${compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'}`}>
        {badges}
        <Link
          href="/terms"
          className="flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-emerald-400/70 bg-emerald-500/10 px-2 py-2 text-center transition hover:bg-emerald-500/15"
        >
          <span className="grid h-9 w-11 place-items-center rounded-lg border border-emerald-400/60 bg-emerald-500 text-emerald-50 shadow-sm ring-1 ring-black/20">
            <Icon name="shield" size={17} className="text-white" />
          </span>
          <span className="text-[8px] font-black uppercase tracking-widest text-ink/70">
            {t.secure} · {t.pci}
          </span>
        </Link>
        <div
          className="flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-sky-400/70 bg-sky-500/10 px-2 py-2 text-center"
          data-trust="bank-transfer"
        >
          <span className="grid h-9 w-11 place-items-center rounded-lg border border-sky-400/60 bg-sky-500 text-sky-50 shadow-sm ring-1 ring-black/20">
            <Icon name="credit-card" size={17} className="text-white" />
          </span>
          <span className="max-w-full truncate text-[8px] font-black uppercase tracking-widest text-ink/70">
            {t.bank}
          </span>
        </div>
        <div
          className="flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-fuchsia-400/70 bg-fuchsia-500/10 px-2 py-2 text-center"
          data-trust="local-currency"
        >
          <span className="grid h-9 w-11 place-items-center rounded-lg border border-fuchsia-400/60 bg-fuchsia-500 text-fuchsia-50 shadow-sm ring-1 ring-black/20">
            <Icon name="globe" size={17} className="text-white" />
          </span>
          <span className="max-w-full truncate text-[8px] font-black uppercase tracking-widest text-ink/70">
            {lang === 'es' ? 'Moneda local' : 'Local currency'}
          </span>
        </div>
      </div>
      <p className="mt-3 flex items-center justify-center gap-2 text-center text-[10px] text-muted">
        <Icon name="credit-card" size={12} className="shrink-0" />
        <span>{t.bank} · {t.bankHint}</span>
      </p>
    </section>
  );
}

export default PaymentTrustBadges;
