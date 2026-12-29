'use client';

import Image from 'next/image';
import { assetResolver } from '@ciszunetwork/cdn';
import {
  InfoHero,
  InfoCardGrid,
  InfoSteps,
  InfoCtaRow,
  type InfoCardItem,
  type InfoStepGroup,
} from '@ciszu/ui';
import { INVITE_URL, DISCORD_SERVER, BOT_VERSION } from '@/lib/i18n';
import { useClientI18n } from '@/hooks/useClientI18n';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import { INFO_THEME as THEME } from '@/components/layout/pageTheme';

export default function AboutPage() {
  const { dict: t } = useClientI18n();
  const c = t.aboutPage;
  const WHAT: InfoCardItem[] = [
    { icon: 'gamepad', title: c.aboutWhat1Title, body: c.aboutWhat1Body },
    { icon: 'shield', title: c.aboutWhat2Title, body: c.aboutWhat2Body },
    { icon: 'heart', title: c.aboutWhat3Title, body: c.aboutWhat3Body },
    { icon: 'verified', title: c.aboutWhat4Title, body: c.aboutWhat4Body },
  ];
  const STACK: InfoCardItem[] = [
    { icon: 'signal', title: c.aboutStack1Title, body: c.aboutStack1Body },
    { icon: 'terminal', title: c.aboutStack2Title, body: c.aboutStack2Body },
    { icon: 'server', title: c.aboutStack3Title, body: c.aboutStack3Body },
    { icon: 'rocket', title: c.aboutStack4Title, body: c.aboutStack4Body },
  ];
  const STEPS: InfoStepGroup[] = [
    { title: c.aboutStep1Title, body: c.aboutStep1Body },
    { title: c.aboutStep2Title, body: c.aboutStep2Body },
    { title: c.aboutStep3Title, body: c.aboutStep3Body },
    { title: c.aboutStep4Title, body: c.aboutStep4Body },
  ];
  const portrait = assetResolver.resolve('shared/images/francisco_selfie/IMG_20251207_001627@869886661.jpg');

  return (
    <div className="relative min-h-screen pt-24 pb-20 px-4">
      <PageAmbience />
      <div className="max-w-screen-xl mx-auto">
        <PageReveal>
          <InfoHero
            icon="info"
            title={t.aboutPage.title}
            subtitle={t.aboutPage.subtitle}
            kicker={`${BOT_VERSION} · Ciszu Network`}
            theme={THEME}
          />
        </PageReveal>

        <section className={`mb-14 p-8 md:p-10 rounded-3xl border ${THEME.border} ${THEME.card}`}>
          <div className="flex flex-col md:flex-row items-center gap-8">
            <Image
              src={portrait}
              alt={t.aboutPage.title}
              width={140}
              height={140}
              className="rounded-2xl object-cover w-32 h-32 border-2 border-neon-blue/30 shrink-0"
            />
            <div className="text-center md:text-left">
              <h2 className="font-header font-black text-2xl text-white mb-2">{c.aboutFounderName}</h2>
              <p className={`text-xs font-black uppercase tracking-[0.3em] mb-4 ${THEME.accent}`}>
                {c.aboutFounderRole}
              </p>
              <p className="text-sm text-white/60 leading-relaxed">
                {c.aboutFounderBio}
              </p>
            </div>
          </div>
        </section>

        <div className="space-y-14">
          <InfoCardGrid title={c.aboutWhatTitle} items={WHAT} theme={THEME} columns={2} />
          <InfoCardGrid title={c.aboutStackTitle} items={STACK} theme={THEME} columns={4} />
          <InfoSteps title={c.aboutStepsTitle} steps={STEPS} theme={THEME} />
        </div>

        <InfoCtaRow
          theme={THEME}
          actions={[
            { label: c.aboutInvite, href: INVITE_URL, icon: 'gamepad', external: true },
            { label: c.aboutSupport, href: DISCORD_SERVER, icon: 'discord', external: true, variant: 'ghost' },
            { label: c.aboutDocs, href: '/documentation', icon: 'policies', variant: 'ghost' },
          ]}
        />
      </div>

      <QuickDocks />
    </div>
  );
}

