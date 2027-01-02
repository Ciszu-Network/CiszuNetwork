'use client';

import { ContactForm, InfoHero } from '@ciszu/ui';
import { useClientI18n } from '@/hooks/useClientI18n';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import { INFO_THEME as THEME } from '@/components/layout/pageTheme';

export default function FeedbackPage() {
  const { dict: t } = useClientI18n();
  return (
    <div className="relative min-h-screen px-4 pb-20 pt-24">
      <PageAmbience />
      <div className="mx-auto max-w-screen-xl">
        <PageReveal>
          <InfoHero icon="comment" title={t.feedbackPage.title} subtitle={t.feedbackPage.subtitle} theme={THEME} />
        </PageReveal>
        <div className="mx-auto max-w-3xl">
          <ContactForm site="CiszuBot" variant="feedback" endpoint="/api/feedback" />
        </div>
      </div>
      <QuickDocks />
    </div>
  );
}
