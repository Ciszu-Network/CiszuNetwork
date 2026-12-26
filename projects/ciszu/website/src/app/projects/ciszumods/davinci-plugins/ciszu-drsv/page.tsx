'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import QuickDocks from '@/components/molecules/QuickDocks';
import Reveal, { Floating, GlowOrb } from '@/components/projects/Reveal';
import { GITHUB_REPO } from '@/config/site';
import { useDict } from '@/lib/useDict';

const MODS_URL = '/projects/ciszumods';
const DOWNLOAD_BASE = '/ciszumods';
const INSTALLER_FILE = 'ciszu-drsv-2.3.0.tar.gz';
const DRFX_FILE = 'ciszu-drsv-2.3.0.drfx';

const FEATURE_ICONS = ['music', 'sparkles', 'star', 'image', 'globe', 'monitor', 'headset', 'settings', 'download'];

const AUDIOS = [
  {
    file: 'demo_espectro.wav',
    format: 'WAV',
    icon: 'music',
    descKey: 'audioEspectroDesc',
    accent: 'text-[#67e8f9]',
  },
  {
    file: 'demo_pulso.wav',
    format: 'WAV',
    icon: 'headset',
    descKey: 'audioPulsoDesc',
    accent: 'text-[#ff8ae0]',
  },
  {
    file: 'demo_pulso.flac',
    format: 'FLAC',
    icon: 'headset',
    descKey: 'audioFlacDesc',
    accent: 'text-[#8df7c7]',
  },
  {
    file: 'demo_pulso.m4a',
    format: 'M4A',
    icon: 'headset',
    descKey: 'audioM4aDesc',
    accent: 'text-[#ffd27a]',
  },
] as const;

const CONTROL_ICONS = ['headset', 'music', 'sparkles', 'monitor', 'star', 'image'];
const WHERE_ICONS = ['monitor', 'sparkles', 'terminal', 'settings'];

export default function CiszuDrsvPage() {
  const t = useDict();
  const page = t.ciszuDrsvPage;

  return (
    <div className="relative min-h-screen overflow-hidden px-4 pb-20 pt-24">
      <PageAmbience />
      <div className="pointer-events-none absolute inset-0 -z-10">
        <GlowOrb color="#22d3ee2e" className="left-[12%] top-24 h-[28rem] w-[28rem]" />
        <GlowOrb color="#ff33cc24" className="right-[10%] top-[44rem] h-[30rem] w-[30rem]" duration={7} />
        <div
          className="absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(34,211,238,0.7) 1px, transparent 1px), radial-gradient(rgba(255,51,204,0.5) 1px, transparent 1px)',
            backgroundSize: '38px 38px, 38px 38px',
            backgroundPosition: '0 0, 19px 19px',
          }}
        />
      </div>

      <PageReveal className="relative mx-auto max-w-screen-xl">
        <nav className="mb-8 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-white/45">
          <Link href="/projects" className="transition-colors hover:text-[#67e8f9]">
            {page.allProjects}
          </Link>
          <span className="text-white/20">/</span>
          <Link href={MODS_URL} className="transition-colors hover:text-[#67e8f9]">
            CiszuMods
          </Link>
          <span className="text-white/20">/</span>
          <span className="text-white/60">DaVinci Plugins</span>
          <span className="text-white/20">/</span>
          <span className="text-[#67e8f9]">Ciszu DRSV</span>
        </nav>

        <header className="mb-16 grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {[page.badgeVersion, page.badgePlatform, page.badgeRender, page.badgeLicense].map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#22d3ee]/35 bg-[#22d3ee]/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-[#67e8f9]"
                >
                  <Icon name="check" size={11} />
                  {badge}
                </span>
              ))}
            </div>
            <Floating className="mt-6 w-fit" amplitude={6}>
              <Image
                src={`${DOWNLOAD_BASE}/ciszu-drsv-logo.svg`}
                alt="Logotipo de Ciszu DRSV"
                width={128}
                height={128}
                className="h-24 w-24 object-contain drop-shadow-[0_0_45px_rgba(34,211,238,0.45)]"
                priority
              />
            </Floating>
            <p className="mt-6 text-[10px] font-black uppercase tracking-[0.4em] text-[#ff8ae0]">{page.kicker}</p>
            <h1 className="mt-3 bg-gradient-to-r from-[#22d3ee] via-[#59b4ff] to-[#ff33cc] bg-clip-text font-header text-4xl font-black uppercase tracking-tighter text-transparent md:text-6xl">
              {page.title}
            </h1>
            <p className="mt-2 text-sm font-bold uppercase tracking-[0.18em] text-white/75">{page.fullName}</p>
            <p className="mt-1 text-xs uppercase tracking-[0.22em] text-white/45">{page.subtitle}</p>
            <p className="mt-5 max-w-2xl text-sm leading-relaxed text-white/60">{page.description}</p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={`${DOWNLOAD_BASE}/${INSTALLER_FILE}`}
                download
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#ff33cc] px-7 py-3.5 font-header text-sm font-black uppercase tracking-widest text-[#05060c] shadow-[0_0_30px_rgba(34,211,238,0.35)] transition-all hover:scale-105"
              >
                <Icon name="download" size={17} />
                {page.downloadInstaller}
              </a>
              <a
                href={`${DOWNLOAD_BASE}/${DRFX_FILE}`}
                download
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#ff33cc]/50 bg-[#ff33cc]/10 px-6 py-3.5 text-sm font-bold text-[#ff8ae0] transition-all hover:bg-[#ff33cc]/20"
              >
                <Icon name="sparkles" size={16} />
                {page.downloadDrfx}
              </a>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-white/40">{page.downloadRecommendation}</p>
          </div>

          <Reveal delay={0.1}>
            <div className="relative overflow-hidden rounded-[2rem] border border-[#22d3ee]/30 bg-gradient-to-br from-[#22d3ee]/10 via-[#05060c]/70 to-[#ff33cc]/10 p-5 shadow-[0_0_55px_rgba(34,211,238,0.18)]">
              <Image
                src={`${DOWNLOAD_BASE}/preview.png`}
                alt={page.previewAlt}
                width={800}
                height={800}
                className="mx-auto w-full max-w-lg rounded-[1.5rem] border border-white/10 object-cover"
                priority
              />
              <div className="mt-4 grid grid-cols-2 gap-2 text-center">
                <div className="rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                  <p className="font-header text-sm font-black text-white">248</p>
                  <p className="text-[8px] uppercase tracking-widest text-white/40">{page.statParams}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/40 px-3 py-2">
                  <p className="font-header text-sm font-black text-white">8</p>
                  <p className="text-[8px] uppercase tracking-widest text-white/40">{page.statFormats}</p>
                </div>
              </div>
            </div>
          </Reveal>
        </header>


        {/* Dónde está la herramienta */}
        <section className="mb-16" aria-labelledby="drsv-where">
          <div className="mb-8">
            <h2 id="drsv-where" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="monitor" size={26} />
              {page.whereTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/55">{page.whereDesc}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {page.whereItems.map((item, index) => (
              <Reveal key={item.title} delay={index * 0.05}>
                <div className="h-full rounded-[1.5rem] border border-[#ff33cc]/25 bg-[#ff33cc]/5 p-5">
                  <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#ff33cc]/40 bg-[#ff33cc]/10 text-[#ff8ae0]">
                    <Icon name={WHERE_ICONS[index] ?? 'monitor'} size={18} />
                  </span>
                  <h3 className="font-header text-base font-bold text-white">{item.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/55">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Tipos de visualización */}
        <section className="mb-16" aria-labelledby="drsv-types">
          <div className="mb-8">
            <h2 id="drsv-types" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="sparkles" size={26} />
              {page.typesTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/55">{page.typesDesc}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {page.types.map((type, index) => (
              <Reveal key={type.name} delay={index * 0.03}>
                <div className="h-full rounded-[1.25rem] border border-white/10 bg-white/[0.03] p-4">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#22d3ee]/35 bg-[#22d3ee]/10 font-header text-[11px] font-black text-[#67e8f9]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <h3 className="mt-3 font-header text-sm font-black uppercase tracking-wide text-white">{type.name}</h3>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">{type.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Presets */}
        <section className="mb-16" aria-labelledby="drsv-presets">
          <div className="mb-8">
            <h2 id="drsv-presets" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="music" size={26} />
              {page.presetsTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/55">{page.presetsDesc}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {page.presets.map((preset, index) => (
              <Reveal key={preset.name} delay={index * 0.04}>
                <div className="h-full rounded-[1.25rem] border border-[#22d3ee]/20 bg-gradient-to-br from-[#22d3ee]/8 to-transparent p-4">
                  <p className="text-[9px] font-black uppercase tracking-[0.25em] text-[#67e8f9]">
                    Preset {String(index + 1).padStart(2, '0')}
                  </p>
                  <h3 className="mt-1.5 font-header text-sm font-black text-white">{preset.name}</h3>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">{preset.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Audio automático de la timeline */}
        <section className="mb-16 rounded-[2rem] border border-[#22d3ee]/30 bg-gradient-to-br from-[#22d3ee]/10 via-[#05060c]/60 to-[#ff33cc]/10 p-7 md:p-10" aria-labelledby="drsv-sync">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div>
              <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#22d3ee]/40 bg-[#22d3ee]/10 text-[#67e8f9]">
                <Icon name="headset" size={20} />
              </span>
              <h2 id="drsv-sync" className="font-header text-2xl font-black text-white md:text-3xl">{page.syncTitle}</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/60">{page.syncDesc}</p>
              <div className="mt-5 rounded-2xl border border-white/10 bg-black/45 p-4 font-mono text-[11px] leading-relaxed text-[#8df7c7]">
                Audio: Auto Timeline → detección automática (SQLite + ffmpeg)
                <br />
                Opcional: Workspace → Scripts → Ciszu DRSV - Sync Timeline
              </div>
            </div>
            <ol className="space-y-3">
              {page.syncSteps.map((step, index) => (
                <li key={step} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/30 p-4">
                  <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#ff33cc]/35 bg-[#ff33cc]/10 font-header text-xs font-black text-[#ff8ae0]">
                    {index + 1}
                  </span>
                  <p className="text-xs leading-relaxed text-white/65">{step}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Características */}
        <section className="mb-16" aria-labelledby="drsv-features">
          <div className="mb-8">
            <h2 id="drsv-features" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="sparkles" size={26} />
              {page.featuresTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">{page.featuresDesc}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {page.features.map((feature, index) => (
              <Reveal key={feature.title} delay={index * 0.05}>
                <div className="h-full rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5 transition-colors hover:border-[#22d3ee]/40">
                  <span className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#22d3ee]/35 bg-[#22d3ee]/10 text-[#67e8f9]">
                    <Icon name={FEATURE_ICONS[index] ?? 'sparkles'} size={19} />
                  </span>
                  <h3 className="font-header text-base font-bold text-white">{feature.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/55">{feature.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Descargas */}
        <section className="mb-16" aria-labelledby="drsv-downloads">
          <div className="mb-8">
            <h2 id="drsv-downloads" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="download" size={26} />
              {page.downloadInstaller}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">{page.installDesc}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Reveal>
              <a
                href={`${DOWNLOAD_BASE}/${INSTALLER_FILE}`}
                download
                className="group flex h-full flex-col rounded-[1.75rem] border border-[#22d3ee]/45 bg-gradient-to-br from-[#22d3ee]/15 via-[#05060c]/70 to-[#ff33cc]/10 p-6 transition-all hover:border-[#22d3ee] hover:shadow-[0_0_35px_rgba(34,211,238,0.2)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#22d3ee]/40 bg-[#22d3ee]/10 text-[#67e8f9]">
                    <Icon name="archive" size={20} />
                  </span>
                  <span className="rounded-full border border-[#22d3ee]/40 bg-[#22d3ee]/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-[#67e8f9]">
                    .tar.gz
                  </span>
                </div>
                <h3 className="mt-4 font-header text-xl font-black text-white">{page.downloadInstaller}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-white/55">{page.downloadInstallerDesc}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#67e8f9]">
                  <Icon name="download" size={14} />
                  {INSTALLER_FILE}
                </span>
              </a>
            </Reveal>

            <Reveal delay={0.06}>
              <a
                href={`${DOWNLOAD_BASE}/${DRFX_FILE}`}
                download
                className="group flex h-full flex-col rounded-[1.75rem] border border-[#ff33cc]/35 bg-[#ff33cc]/5 p-6 transition-all hover:border-[#ff33cc]/80 hover:shadow-[0_0_35px_rgba(255,51,204,0.18)]"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#ff33cc]/40 bg-[#ff33cc]/10 text-[#ff8ae0]">
                    <Icon name="sparkles" size={20} />
                  </span>
                  <span className="rounded-full border border-[#ff33cc]/40 bg-[#ff33cc]/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-[#ff8ae0]">
                    .drfx
                  </span>
                </div>
                <h3 className="mt-4 font-header text-xl font-black text-white">{page.downloadDrfx}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-white/55">{page.downloadDrfxDesc}</p>
                <span className="mt-5 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-[#ff8ae0]">
                  <Icon name="download" size={14} />
                  {DRFX_FILE}
                </span>
              </a>
            </Reveal>

            <Reveal delay={0.12}>
              <a
                href={`${DOWNLOAD_BASE}/CiszuDRSV.fuse`}
                download
                className="group flex h-full flex-col rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-6 transition-all hover:border-white/30"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70">
                    <Icon name="terminal" size={18} />
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/55">
                    .fuse
                  </span>
                </div>
                <h3 className="mt-4 font-header text-lg font-black text-white">{page.downloadFuse}</h3>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-white/50">{page.downloadFuseDesc}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/55">
                  <Icon name="download" size={13} />
                  CiszuDRSV.fuse
                </span>
              </a>
            </Reveal>

            <Reveal delay={0.18}>
              <a
                href={`${DOWNLOAD_BASE}/CiszuDRSV.setting`}
                download
                className="group flex h-full flex-col rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-6 transition-all hover:border-white/30"
              >
                <div className="flex items-start justify-between gap-4">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/70">
                    <Icon name="image" size={18} />
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/55">
                    .setting
                  </span>
                </div>
                <h3 className="mt-4 font-header text-lg font-black text-white">{page.downloadTemplate}</h3>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-white/50">{page.downloadTemplateDesc}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/55">
                  <Icon name="download" size={13} />
                  CiszuDRSV.setting
                </span>
              </a>
            </Reveal>
          </div>
        </section>

        {/* Audios de prueba */}
        <section className="mb-16" aria-labelledby="drsv-audios">
          <div className="mb-8">
            <h2 id="drsv-audios" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="headset" size={26} />
              {page.audioTitle}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-white/55">{page.audioDesc}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {AUDIOS.map((audio, index) => (
              <Reveal key={audio.file} delay={index * 0.05}>
                <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-2 font-header text-base font-bold text-white">
                        <span className={audio.accent}>
                          <Icon name={audio.icon} size={16} />
                        </span>
                        {audio.file}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-white/50">{page[audio.descKey]}</p>
                    </div>
                    <span className={`shrink-0 rounded-full border border-white/15 bg-black/40 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest ${audio.accent}`}>
                      {audio.format}
                    </span>
                  </div>
                  <audio
                    controls
                    preload="none"
                    className="mt-4 w-full"
                    aria-label={`${page.audioPlay}: ${audio.file}`}
                  >
                    <source src={`${DOWNLOAD_BASE}/test-audios/${audio.file}`} />
                  </audio>
                  <a
                    href={`${DOWNLOAD_BASE}/test-audios/${audio.file}`}
                    download
                    className="mt-3 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-white/70 transition-all hover:border-[#22d3ee]/50 hover:text-[#67e8f9]"
                  >
                    <Icon name="download" size={13} />
                    {page.audioDownload}
                  </a>
                </div>
              </Reveal>
            ))}
          </div>
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#ffd27a]/30 bg-[#ffd27a]/5 p-4 text-xs leading-relaxed text-[#ffe3a8]">
            <span className="mt-0.5 shrink-0">
              <Icon name="info" size={16} />
            </span>
            <p>{page.audioNote}</p>
          </div>
        </section>

        {/* Instalación */}
        <section className="mb-16" aria-labelledby="drsv-install">
          <div className="mb-8">
            <h2 id="drsv-install" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="download" size={26} />
              {page.installTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">{page.installDesc}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {page.installSteps.map((step, index) => (
              <Reveal key={step.title} delay={index * 0.05}>
                <div className="h-full rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
                  <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#22d3ee]/35 bg-[#22d3ee]/10 font-header text-sm font-black text-[#67e8f9]">
                    {index + 1}
                  </span>
                  <h3 className="font-header text-base font-bold text-white">{step.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/55">{step.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-[1.5rem] border border-white/10 bg-black/45 p-5">
              <p className="mb-3 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.28em] text-[#67e8f9]">
                <Icon name="terminal" size={13} /> {page.linuxLabel}
              </p>
              <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-white/75">
{`tar -xzf ${INSTALLER_FILE}
cd ciszu-drsv-2.3.0
./installer/install.sh`}
              </pre>
            </div>
            <div className="rounded-[1.5rem] border border-white/10 bg-black/45 p-5">
              <p className="mb-3 flex items-center gap-2 text-[10px] font-black uppercase tracking-[0.28em] text-[#ff8ae0]">
                <Icon name="terminal" size={13} /> {page.windowsLabel}
              </p>
              <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-white/75">
{`tar -xzf ${INSTALLER_FILE}
cd ciszu-drsv-2.3.0
powershell -ExecutionPolicy Bypass -File .\\installer\\install.ps1`}
              </pre>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#22d3ee]/25 bg-[#22d3ee]/5 p-4 text-xs leading-relaxed text-white/65">
            <span className="mt-0.5 shrink-0 text-[#67e8f9]">
              <Icon name="info" size={16} />
            </span>
            <p>{page.installNote}</p>
          </div>
        </section>

        {/* Controles + formatos + timeline */}
        <section className="mb-16" aria-labelledby="drsv-controls">
          <div className="mb-8">
            <h2 id="drsv-controls" className="flex items-center gap-3 font-header text-3xl font-black text-white">
              <Icon name="settings" size={26} />
              {page.controlsTitle}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/55">{page.controlsDesc}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {page.controls.map((control, index) => (
              <Reveal key={control.label} delay={index * 0.04}>
                <div className="h-full rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
                  <p className="flex items-center gap-2 font-header text-base font-bold text-white">
                    <span className="text-[#67e8f9]">
                      <Icon name={CONTROL_ICONS[index] ?? 'settings'} size={16} />
                    </span>
                    {control.label}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-white/55">{control.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
              <p className="flex items-center gap-2 font-header text-base font-bold text-white">
                <span className="text-[#ff8ae0]">
                  <Icon name="music" size={16} />
                </span>
                {page.formatsTitle}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-white/55">{page.formatsDesc}</p>
            </div>
            <div className="rounded-[1.5rem] border border-[#ffd27a]/25 bg-[#ffd27a]/5 p-5">
              <p className="flex items-center gap-2 font-header text-base font-bold text-white">
                <span className="text-[#ffd27a]">
                  <Icon name="warning" size={16} />
                </span>
                {page.liveTitle}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-white/60">{page.liveDesc}</p>
            </div>
            <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-5">
              <p className="flex items-center gap-2 font-header text-base font-bold text-white">
                <span className="text-[#8df7c7]">
                  <Icon name="clock" size={16} />
                </span>
                {page.durationTitle}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-white/55">{page.durationDesc}</p>
            </div>
          </div>
        </section>

        {/* Créditos */}
        <section className="rounded-[2rem] border border-[#22d3ee]/25 bg-gradient-to-br from-[#22d3ee]/10 via-[#05060c]/70 to-[#ff33cc]/10 p-7 md:p-10">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.35em] text-[#67e8f9]">
                {page.kicker}
              </p>
              <h2 className="mt-2 font-header text-3xl font-black text-white">{page.creditsTitle}</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/55">{page.featuresDesc}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={MODS_URL}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-xs font-bold uppercase tracking-widest text-white/70 transition-all hover:border-white/35 hover:text-white"
                >
                  <Icon name="arrow-back" size={14} />
                  {page.backToMods}
                </Link>
                <a
                  href={`${GITHUB_REPO}/tree/main/projects/ciszumods/davinci-plugins/ciszu-drsv`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#22d3ee]/40 bg-[#22d3ee]/10 px-5 py-3 text-xs font-bold uppercase tracking-widest text-[#67e8f9] transition-all hover:bg-[#22d3ee]/20"
                >
                  <Icon name="external" size={14} />
                  {page.creditsRepo}
                </a>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                [page.creditsAuthor, page.creditsAuthorValue],
                [page.creditsCompany, page.creditsCompanyValue],
                [page.creditsLicense, page.creditsLicenseValue],
                [page.creditsVersion, page.creditsVersionValue],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-black/35 p-4">
                  <p className="text-[9px] font-black uppercase tracking-[0.28em] text-white/40">{label}</p>
                  <p className="mt-1 font-header text-base font-bold text-white">{value}</p>
                </div>
              ))}
              <div className="col-span-2 rounded-2xl border border-white/10 bg-black/35 p-4">
                <p className="text-[9px] font-black uppercase tracking-[0.28em] text-white/40">
                  {page.creditsRepo}
                </p>
                <p className="mt-1 break-all font-mono text-xs text-white/70">{page.creditsRepoValue}</p>
                <p className="mt-1 text-[10px] text-white/35">
                  projects/ciszumods/davinci-plugins/ciszu-drsv
                </p>
              </div>
            </div>
          </div>
        </section>
      </PageReveal>

      <QuickDocks />
    </div>
  );
}
