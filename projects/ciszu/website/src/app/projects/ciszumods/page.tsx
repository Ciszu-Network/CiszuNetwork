'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import QuickDocks from '@/components/molecules/QuickDocks';
import Reveal, { Floating, GlowOrb } from '@/components/projects/Reveal';
import { GITHUB_REPO } from '@/config/site';
import { getProject } from '@/data/projects';
import { useDict } from '@/lib/useDict';
import { fillTemplate } from '@/lib/i18n';

const project = getProject('ciszumods')!;
const DRSV_URL = '/projects/ciszumods/davinci-plugins/ciszu-drsv';
const INSTALLER_URL = '/ciszumods/ciszu-drsv-1.0.0.tar.gz';

export default function CiszuModsPage() {
  const t = useDict();

  return (
    <div className="relative min-h-screen overflow-hidden px-4 pb-20 pt-24">
      <PageAmbience />
      <div className="pointer-events-none absolute inset-0 -z-10">
        <GlowOrb color="#22d3ee2e" className="left-1/4 top-20 h-[26rem] w-[26rem]" />
        <GlowOrb color="#ff33cc24" className="right-1/4 top-[34rem] h-[26rem] w-[26rem]" duration={7} />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(34,211,238,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,51,204,0.4) 1px, transparent 1px)',
            backgroundSize: '46px 46px',
          }}
        />
      </div>

      <PageReveal className="relative mx-auto max-w-screen-xl">
        <nav className="mb-8 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-white/45">
          <Link href="/projects" className="inline-flex items-center gap-1.5 transition-colors hover:text-[#67e8f9]">
            <Icon name="arrow-back" size={13} />
            {t.ciszumodsPage.backToProjects}
          </Link>
          <span className="text-white/20">/</span>
          <span className="text-[#67e8f9]">CiszuMods</span>
        </nav>

        <header className="mb-16 grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <div>
            <Floating className="w-fit" amplitude={6}>
              <Image
                src="/ciszumods/ciszu-mods-logo.svg"
                alt="Logotipo de CiszuMods"
                width={120}
                height={120}
                className="h-24 w-24 object-contain drop-shadow-[0_0_45px_rgba(34,211,238,0.45)]"
                priority
              />
            </Floating>
            <p className="mt-6 text-[10px] font-black uppercase tracking-[0.4em] text-[#67e8f9]">
              {t.ciszumodsPage.kicker}
            </p>
            <h1 className="mt-3 bg-gradient-to-r from-[#22d3ee] via-[#59b4ff] to-[#ff33cc] bg-clip-text font-header text-4xl font-black uppercase tracking-tighter text-transparent md:text-6xl">
              {t.ciszumodsPage.title}
            </h1>
            <p className="mt-2 text-sm font-bold uppercase tracking-[0.22em] text-white/70">
              {fillTemplate(t.ciszumodsPage.subtitle, { site: 'Ciszu Network' })}
            </p>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/60">
              {t.ciszumodsPage.heroDesc}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href={DRSV_URL}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#ff33cc] px-7 py-3.5 font-header text-sm font-black uppercase tracking-widest text-[#05060c] shadow-[0_0_30px_rgba(34,211,238,0.35)] transition-all hover:scale-105"
              >
                <Icon name="sparkles" size={16} />
                {t.ciszumodsPage.viewDrsv}
              </Link>
              <a
                href={INSTALLER_URL}
                download
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#22d3ee]/50 bg-[#22d3ee]/10 px-6 py-3.5 text-sm font-bold text-[#67e8f9] transition-all hover:bg-[#22d3ee]/20"
              >
                <Icon name="download" size={16} />
                {t.ciszumodsPage.downloadInstaller}
              </a>
            </div>
            <p className="mt-3 text-[11px] text-white/40">{t.ciszumodsPage.downloadInstallerHint}</p>
          </div>

          <Reveal delay={0.1}>
            <div className="relative overflow-hidden rounded-[2rem] border border-[#22d3ee]/30 bg-gradient-to-br from-[#22d3ee]/10 via-transparent to-[#ff33cc]/10 p-5 shadow-[0_0_55px_rgba(34,211,238,0.18)]">
              <Image
                src="/ciszumods/preview.png"
                alt={t.ciszuDrsvPage.previewAlt}
                width={720}
                height={720}
                className="mx-auto w-full max-w-md rounded-[1.5rem] border border-white/10 object-cover"
                priority
              />
              <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22d3ee]/40 bg-black/50 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-[#67e8f9]">
                  <Icon name="monitor" size={11} /> DaVinci Resolve 21+
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ff33cc]/40 bg-black/50 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-[#ff8ae0]">
                  <Icon name="sparkles" size={11} /> GPU DCTL
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/70">
                  <Icon name="download" size={11} /> v1.0.0
                </span>
              </div>
            </div>
          </Reveal>
        </header>

        <section className="mb-16" aria-label={t.ciszumodsPage.statsTitle}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {project.stats.map((stat, index) => (
              <Reveal key={stat.label} delay={index * 0.06}>
                <div className="rounded-[1.75rem] border border-[#22d3ee]/25 bg-[#22d3ee]/5 p-6 text-center">
                  <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#22d3ee]/40 bg-[#22d3ee]/10 text-[#67e8f9]">
                    <Icon name={stat.icon} size={20} />
                  </span>
                  <p className="font-header text-2xl font-black text-white">{stat.value}</p>
                  <p className="mt-1 text-[9px] uppercase tracking-widest text-white/45">{stat.label}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="mb-16" aria-labelledby="ciszumods-divisions">
          <div className="mb-8">
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-[#ff8ae0]">
              {t.ciszumodsPage.divisionKicker}
            </p>
            <h2 id="ciszumods-divisions" className="mt-2 font-header text-3xl font-black text-white">
              {t.ciszumodsPage.divisionTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">
              {t.ciszumodsPage.divisionDesc}
            </p>
          </div>

          <Reveal>
            <article className="overflow-hidden rounded-[2rem] border border-[#22d3ee]/30 bg-gradient-to-br from-[#22d3ee]/10 via-[#05060c]/80 to-[#ff33cc]/10">
              <div className="grid grid-cols-1 gap-8 p-7 md:p-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
                <div className="relative overflow-hidden rounded-[1.5rem] border border-white/10 bg-black/50">
                  <Image
                    src="/ciszumods/preview.png"
                    alt={t.ciszuDrsvPage.previewAlt}
                    width={640}
                    height={640}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-[#67e8f9] backdrop-blur">
                    <Icon name="sparkles" size={11} /> Ciszu DRSV
                  </span>
                </div>
                <div className="flex flex-col">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22d3ee]/40 bg-[#22d3ee]/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-[#67e8f9]">
                      <Icon name="monitor" size={11} /> DaVinci Resolve
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/60">
                      <Icon name="download" size={11} /> v1.0.0
                    </span>
                  </div>
                  <h3 className="mt-4 font-header text-3xl font-black uppercase tracking-tight text-white">
                    {t.ciszuDrsvPage.title}
                  </h3>
                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.2em] text-[#ff8ae0]">
                    {t.ciszumodsPage.drsvTagline}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-white/60">
                    {t.ciszumodsPage.drsvDesc}
                  </p>
                  <ul className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {t.ciszumodsPage.drsvFeatures.map((feature) => (
                      <li key={feature} className="flex items-start gap-2 text-xs text-white/70">
                        <span className="mt-0.5 text-[#67e8f9]">
                          <Icon name="check" size={14} />
                        </span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                    <Link
                      href={DRSV_URL}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#22d3ee] px-6 py-3 font-header text-xs font-black uppercase tracking-widest text-[#05060c] transition-all hover:scale-105 hover:bg-[#67e8f9]"
                    >
                      <Icon name="sparkles" size={15} />
                      {t.ciszumodsPage.viewDrsv}
                    </Link>
                    <a
                      href={INSTALLER_URL}
                      download
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-bold uppercase tracking-widest text-white/75 transition-all hover:border-[#ff33cc]/50 hover:text-[#ff8ae0]"
                    >
                      <Icon name="download" size={15} />
                      {t.ciszumodsPage.downloadInstaller}
                    </a>
                  </div>
                </div>
              </div>
            </article>
          </Reveal>
        </section>

        <section className="rounded-[2rem] border border-white/10 bg-white/[0.03] p-8 md:p-10">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-2xl">
              <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#22d3ee]/30 bg-[#22d3ee]/10 text-[#67e8f9]">
                <Icon name="terminal" size={20} />
              </span>
              <h2 className="font-header text-2xl font-black text-white">{t.ciszumodsPage.sourceTitle}</h2>
              <p className="mt-2 text-sm leading-relaxed text-white/55">{t.ciszumodsPage.sourceDesc}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={`${GITHUB_REPO}/tree/main/projects/ciszumods`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#22d3ee]/40 bg-[#22d3ee]/10 px-5 py-3 text-xs font-bold uppercase tracking-widest text-[#67e8f9] transition-all hover:bg-[#22d3ee]/20"
              >
                <Icon name="external" size={14} />
                {t.ciszumodsPage.viewSource}
              </a>
              <Link
                href="/projects"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-bold uppercase tracking-widest text-white/70 transition-all hover:border-white/35 hover:text-white"
              >
                <Icon name="arrow-back" size={14} />
                {t.ciszumodsPage.backToProjects}
              </Link>
            </div>
          </div>
        </section>

        <p className="mt-8 text-center text-[10px] uppercase tracking-[0.3em] text-white/30">
          {project.owner} · {project.status} · {project.launched}
        </p>
      </PageReveal>

      <QuickDocks />
    </div>
  );
}
