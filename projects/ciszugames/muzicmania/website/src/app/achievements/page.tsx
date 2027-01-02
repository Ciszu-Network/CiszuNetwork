'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import MainLayout from '@/components/templates/MainLayout';
import AchievementsPanel from '@/components/profile/AchievementsPanel';
import QuickDocks from '@/components/molecules/QuickDocks';
import { usePageTitle } from '@/lib/usePageTitle';
import { useAppStore } from '@/store/useAppStore';

function AchievementsPageContent() {
  usePageTitle('ACHIEVEMENTS');
  const params = useSearchParams();
  const { user, isHydrated } = useAppStore();
  const initialBadgeId = params.get('badge');

  return (
    <MainLayout>
      <main className="relative mx-auto w-full max-w-6xl px-4 py-10 sm:py-14">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-amber-500/15 blur-[120px]" />
        <header className="relative mb-8 text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-300">MuzicMania · Logros</p>
          <h1 className="mt-2 font-header text-4xl font-black uppercase italic tracking-tight text-white sm:text-5xl">
            Mis logros
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-[11px] font-bold leading-relaxed text-white/45">
            Logros progresivos e infinitos, sincronizados con Google Play Games y App Store. Reclama las recompensas de cada nivel y destaca tus favoritos en el perfil.
          </p>
        </header>
        <div className="relative rounded-3xl border border-white/10 bg-black/30 p-4 backdrop-blur-md sm:p-6">
          {!isHydrated ? (
            <p className="py-10 text-center text-[10px] font-black uppercase tracking-widest text-white/40">Cargando sesión…</p>
          ) : !user ? (
            <div className="py-12 text-center">
              <p className="text-[11px] font-black uppercase tracking-widest text-white/45">Inicia sesión para consultar y reclamar tus logros.</p>
              <Link href="/login?next=/achievements" className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-black">
                Iniciar sesión
              </Link>
            </div>
          ) : (
            <AchievementsPanel userId={user.id} isOwnProfile initialBadgeId={initialBadgeId} />
          )}
        </div>
        <QuickDocks />
      </main>
    </MainLayout>
  );
}

export default function AchievementsPage() {
  return (
    <Suspense fallback={<div className="min-h-[60vh] bg-black" />}>
      <AchievementsPageContent />
    </Suspense>
  );
}
