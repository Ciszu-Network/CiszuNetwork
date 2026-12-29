'use client';

import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import { useClientI18n } from '@/hooks/useClientI18n';

export default function OtherPlatformsPromo() {
  const { dict } = useClientI18n();
  const t = dict.shell;
  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r from-white/[0.04] to-transparent p-5">
      <p className="text-[9px] font-black uppercase tracking-[0.35em] text-white/40">{t.promoKicker}</p>
      <h2 className="mt-1 font-header text-lg font-black text-white">{t.promoTitle}</h2>
      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-white/50">{t.promoBody}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Link
          href="/invite/telegram"
          className="flex items-center gap-3 rounded-xl border border-[#229ED9]/40 bg-[#229ED9]/10 px-4 py-3 transition hover:bg-[#229ED9]/20"
        >
          <Icon name="telegram" style="brand" size={18} className="text-[#229ED9]" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-white">{t.promoTelegram}</span>
            <span className="text-[10px] uppercase tracking-widest text-[#229ED9]">{t.promoSoon}</span>
          </span>
        </Link>
        <Link
          href="/invite/whatsapp"
          className="flex items-center gap-3 rounded-xl border border-[#25D366]/40 bg-[#25D366]/10 px-4 py-3 transition hover:bg-[#25D366]/20"
        >
          <Icon name="whatsapp" style="brand" size={18} className="text-[#25D366]" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-white">{t.promoWhatsapp}</span>
            <span className="text-[10px] uppercase tracking-widest text-[#25D366]">{t.promoSoon}</span>
          </span>
        </Link>
      </div>
    </section>
  );
}
