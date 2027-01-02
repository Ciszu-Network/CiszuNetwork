'use client';

import { ContactForm, InfoHero, type InfoTheme } from '@ciszu/ui';
import { usePageTitle } from '@/lib/usePageTitle';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';

const THEME: InfoTheme = {
  accent: 'text-neon-blue',
  accentBg: 'bg-neon-blue/10',
  accentBorder: 'border-neon-blue/40',
  card: 'bg-white/5',
  border: 'border-white/10',
  gradient: 'from-brand-dark to-brand',
};

export default function FeedbackPage() {
  usePageTitle('FEEDBACK');
  return (
    <div className="relative min-h-screen px-4 pb-20 pt-24">
      <PageAmbience />
      <PageReveal className="relative mx-auto max-w-screen-xl">
        <InfoHero icon="message" title="Feedback" subtitle="Comparte sugerencias o reporta problemas. Tu mensaje llega directo al equipo por el sistema oficial de contacto." kicker="Ciszuko Antony" theme={THEME} />
        <div className="mx-auto max-w-3xl">
          <ContactForm site="Ciszuko Antony" variant="feedback" endpoint="/api/feedback" />
        </div>
      </PageReveal>
      <QuickDocks />
    </div>
  );
}
