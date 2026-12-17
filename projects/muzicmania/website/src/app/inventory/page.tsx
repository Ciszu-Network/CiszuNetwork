'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { usePageTitle } from '@/lib/usePageTitle';
import { useAppStore } from '@/store/useAppStore';
import InventorySection from '@/components/profile/InventorySection';

export default function InventoryPage() {
  usePageTitle('INVENTORY');
  const router = useRouter();
  const { user, isHydrated } = useAppStore();
  useEffect(() => {
    if (isHydrated && !user) router.replace('/login?next=/inventory');
  }, [isHydrated, router, user]);

  return (
    <MainLayout>
      <main className="relative mx-auto w-full max-w-6xl px-4 py-12">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-yellow-500/15 blur-[120px]" />
        <header className="relative mb-8 text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-yellow-300">Inventario centralizado</p>
          <h1 className="mt-2 font-header text-4xl font-black uppercase italic tracking-tight text-white">Inventario</h1>
          <p className="mx-auto mt-3 max-w-2xl text-[12px] leading-relaxed text-white/50">
            Todos tus objetos de Twangies, el juego y el perfil en un mismo lugar.
          </p>
        </header>

        <div className="relative rounded-3xl border border-white/10 bg-black/30 p-4 backdrop-blur-md sm:p-6">
          {!isHydrated ? (
            <p className="py-10 text-center text-[10px] font-black uppercase tracking-widest text-white/40">Cargando sesión…</p>
          ) : !user ? (
            <p className="py-10 text-center text-[10px] font-black uppercase tracking-widest text-white/45">
              Redirigiendo al inicio de sesión…
            </p>
          ) : (
            <InventorySection userId={user.id} isOwnProfile showPromo={false} />
          )}
        </div>

        <QuickDocks />
      </main>
    </MainLayout>
  );
}
