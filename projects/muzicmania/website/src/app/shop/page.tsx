'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import StorePanel from '@/components/shop/StorePanel';
import { useAppStore } from '@/store/useAppStore';
import { usePageTitle } from '@/lib/usePageTitle';
import { useToast } from '@ciszu/ui';
import { BeatzIcon, BeatBillIcon, BeatCoinIcon } from '@/components/icons/MuzicBrandIcons';

export default function ShopPage() {
  usePageTitle('SHOP');
  const router = useRouter();
  const { user } = useAppStore();
  const { toast } = useToast();

  return (
    <MainLayout>
      <main className="relative mx-auto w-full max-w-6xl px-4 py-10">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-fuchsia-600/20 blur-[120px]" />

        <header className="relative mb-8 text-center">
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl border border-fuchsia-400/30 bg-fuchsia-500/10 shadow-[0_0_60px_-15px_rgba(217,70,239,0.8)]">
            <BeatzIcon size={54} />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-fuchsia-300">MuzicMania Shop</p>
          <h1 className="mt-2 font-header text-4xl font-black uppercase italic tracking-tight text-white">Twangies</h1>
          <p className="mx-auto mt-3 max-w-2xl text-[12px] leading-relaxed text-white/50">
            Compra Beatz, desbloquea cosméticos y apoya a los creadores. Los Beatz son la moneda de MuzicMania:
            una gema con forma de nota musical. En la tienda se agrupan en monedas y billetes.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-yellow-300/25 bg-yellow-300/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-yellow-200">
              <BeatCoinIcon size={18} /> Moneda
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-fuchsia-300/25 bg-fuchsia-300/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-fuchsia-200">
              <BeatBillIcon size={26} /> Billete
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-purple-300/25 bg-purple-300/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-purple-200">
              <BeatzIcon size={18} /> Beatz
            </span>
          </div>
        </header>

        <div className="relative rounded-3xl border border-white/10 bg-black/30 p-4 backdrop-blur-md sm:p-6">
          <StorePanel
            userId={user?.id ?? null}
            onBack={() => router.push('/')}
            onEquipArrow={(assetKey) => {
              try { window.localStorage.setItem('muzic_arrow_skin', assetKey); } catch {}
              window.dispatchEvent(new CustomEvent('muzic-arrow-skin', { detail: assetKey }));
              toast('Arrow skin equipada. Se aplicara en la proxima partida.', 'success');
            }}
          />
        </div>

        <p className="mt-6 text-center text-[10px] font-bold uppercase tracking-widest text-white/25">
          Twangies forma parte de MuzicMania. Las compras requieren sesión y verificación de edad.{' '}
          <Link href="/glossary" className="text-fuchsia-300 hover:text-fuchsia-200">Glosario</Link>
        </p>
      </main>
    </MainLayout>
  );
}
