'use client';

import Link from 'next/link';
import { Icon } from '@ciszu/ui';

const COPY = {
  es: {
    kicker: 'MÁS REDES',
    title: 'CiszuBot también llega a Telegram y WhatsApp',
    body: 'El mismo CiszuBot en Discord, Telegram y WhatsApp. Elige la red donde vive tu comunidad.',
    telegram: 'Añadir Telegram',
    whatsapp: 'WhatsApp Bot',
    soon: 'Ver estado',
  },
  en: {
    kicker: 'MORE NETWORKS',
    title: 'CiszuBot is also coming to Telegram and WhatsApp',
    body: 'The same CiszuBot on Discord, Telegram and WhatsApp. Choose where your community lives.',
    telegram: 'Add Telegram',
    whatsapp: 'WhatsApp Bot',
    soon: 'View status',
  },
} as const;

export default function OtherPlatformsPromo({ lang = 'es' }: { lang?: 'es' | 'en' }) {
  const t = COPY[lang];
  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r from-white/[0.04] to-transparent p-5">
      <p className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">{t.kicker}</p>
      <h2 className="mt-1 font-header text-lg font-black text-white">{t.title}</h2>
      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-white/50">{t.body}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link
          href="/invite/telegram"
          className="flex items-center gap-3 rounded-xl border border-[#229ED9]/40 bg-[#229ED9]/10 px-4 py-3 transition hover:bg-[#229ED9]/20"
        >
          <Icon name="telegram" style="brand" size={18} className="text-[#229ED9]" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-white">{t.telegram}</span>
            <span className="text-[10px] uppercase tracking-widest text-[#229ED9]">{t.soon}</span>
          </span>
        </Link>
        <Link
          href="/invite/whatsapp"
          className="flex items-center gap-3 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-3 transition hover:bg-[#25D366]/20"
        >
          <Icon name="whatsapp" style="brand" size={18} className="text-[#25D366]" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-white">{t.whatsapp}</span>
            <span className="text-[10px] uppercase tracking-widest text-[#25D366]">{t.soon}</span>
          </span>
        </Link>
      </div>
    </section>
  );
}
