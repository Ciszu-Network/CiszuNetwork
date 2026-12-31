'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { usePageTitle } from '@/lib/usePageTitle';
import { useAppStore } from '@/store/useAppStore';
import { MissionsPanel } from '@/components/economy/MissionsPanel';

export default function MissionsPage() {
  usePageTitle('MISSIONS');
  const router = useRouter();
  const { user, isHydrated } = useAppStore();
  useEffect(() => {
    if (isHydrated && !user) router.replace('/login?next=/missions');
  }, [isHydrated, router, user]);

  return (
    <MainLayout>
      <main className="relative mx-auto w-full max-w-5xl px-4 py-12">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-cyan-500/15 blur-[120px]" />
        <header className="relative mb-8 text-center">
          <p className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.35em] text-neon-cyan">
            <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4" /></svg>
            Centro de misiones
          </p>
          <h1 className="mt-2 inline-flex items-center justify-center gap-3 font-header text-4xl font-black uppercase italic tracking-tight text-white">
            <span className="grid h-12 w-12 place-items-center rounded-2xl border border-cyan-300/35 bg-cyan-400/10 text-cyan-200 shadow-[0_0_28px_-12px_rgba(34,211,238,0.8)]">
              <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="13" rx="2" /><path d="M12 8v13M3 12h18M12 8H8.5A2.5 2.5 0 1 1 11 5.5L12 8ZM12 8h3.5A2.5 2.5 0 1 0 13 5.5L12 8Z" /></svg>
            </span>
            Misiones
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[12px] leading-relaxed text-white/50">
            Reclama tu recompensa diaria y completa tareas para ganar Beatz e Ivoryexps.
          </p>
        </header>

        <section className="relative rounded-3xl border border-white/10 bg-black/30 p-4 backdrop-blur-md sm:p-6">
          {!isHydrated ? (
            <p className="py-10 text-center text-[10px] font-black uppercase tracking-widest text-white/40">Cargando sesión…</p>
          ) : !user ? (
            <p className="py-10 text-center text-[10px] font-black uppercase tracking-widest text-white/50">
              Redirigiendo al inicio de sesión…
            </p>
          ) : (
            <MissionsPanel />
          )}
        </section>

        <QuickDocks />
      </main>
    </MainLayout>
  );
}
