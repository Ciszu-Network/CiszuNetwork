'use client';

import { ContactForm, InfoHero, type InfoTheme } from '@ciszu/ui';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';

const THEME: InfoTheme = {
  accent: 'text-brand-light',
  accentBg: 'bg-brand/10',
  accentBorder: 'border-brand/40',
  card: 'bg-white/5',
  border: 'border-white/10',
  gradient: 'from-brand-light to-brand-accent',
};

export default function FeedbackPage() {
  return (
    <div className="relative min-h-screen px-4 pb-20 pt-24">
      <PageAmbience />
      <PageReveal className="relative mx-auto max-w-screen-xl">
        <InfoHero icon="message" title="Feedback" subtitle="Cuéntanos qué mejorar o qué problema encontraste. Llega directo al equipo por el sistema oficial." kicker="Ciszu Network" theme={THEME} />
        <div className="mx-auto max-w-3xl">
          <ContactForm site="Ciszu Network" variant="feedback" endpoint="/api/feedback" />
        </div>
      </PageReveal>
      <QuickDocks />
    </div>
  );
}
