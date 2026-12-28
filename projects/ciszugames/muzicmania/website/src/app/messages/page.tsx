'use client';

import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import SocialHub from '@/components/social/SocialHub';
import { useAppStore } from '@/store/useAppStore';

export default function MessagesPage() {
  const user = useAppStore((state: { user: { id: string } | null }) => state.user);

  if (!user) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <p className="text-sm text-white/60">Inicia sesión para abrir tu mensajería.</p>
          <Link href="/login?redirect=/messages" className="mt-4 inline-flex rounded-xl bg-neon-cyan px-5 py-2.5 font-header text-xs font-black uppercase tracking-widest text-black">
            Iniciar sesión
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="mx-auto w-full max-w-[92rem] px-3 pb-10 pt-20 sm:px-5">
        <header className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.35em] text-neon-cyan">VibeWave · Página completa</p>
            <h1 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white sm:text-3xl">Mensajería</h1>
          </div>
          <Link href="/social" className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 transition hover:border-neon-cyan/40 hover:text-white">
            ← Volver a VibeWave
          </Link>
        </header>
        <SocialHub userId={user.id} fullPage />
      </div>
    </MainLayout>
  );
}
