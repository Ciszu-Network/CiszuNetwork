'use client';

import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { ContactForm } from '@ciszu/ui';
import { usePageTitle } from '@/lib/usePageTitle';

export default function FeedbackPage() {
  usePageTitle('FEEDBACK');
  return (
    <MainLayout>
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute left-1/3 top-1/4 h-[700px] w-[700px] rounded-full bg-neon-cyan/5 blur-[200px]" />
        <div className="absolute bottom-0 right-0 h-[600px] w-[600px] rounded-full bg-neon-pink/5 blur-[180px]" />
      </div>
      <main className="mx-auto w-full max-w-3xl px-5 pb-32 pt-14">
        <header className="mb-8 text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.45em] text-neon-cyan">MuzicMania · Feedback</p>
          <h1 className="mt-2 bg-gradient-to-r from-neon-cyan via-neon-blue to-neon-pink bg-clip-text font-header text-4xl font-black uppercase tracking-tighter text-transparent md:text-6xl">
            FEEDBACK
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-[10px] font-bold uppercase tracking-widest text-white/40">
            Tu mensaje se envía directo al equipo por el sistema oficial de contacto. Sin mailto ni clientes de correo externos.
          </p>
        </header>
        <ContactForm site="MuzicMania" variant="feedback" endpoint="/api/feedback" className="border-white/10 bg-black/45" />
        <QuickDocks />
      </main>
    </MainLayout>
  );
}
