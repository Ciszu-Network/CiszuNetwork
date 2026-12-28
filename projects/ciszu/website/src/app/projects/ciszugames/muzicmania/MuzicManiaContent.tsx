'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { assetResolver } from '@ciszunetwork/cdn';
import { Icon, InfoCtaRow, type InfoTheme } from '@ciszu/ui';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import QuickDocks from '@/components/molecules/QuickDocks';
import ProjectSlider from '@/components/projects/ProjectSlider';
import Reveal, { Floating, GlowOrb } from '@/components/projects/Reveal';
import { EXTERNAL_LINKS, GITHUB_REPO } from '@/config/site';
import { getProject } from '@/data/projects';
import { useDict } from '@/lib/useDict';
import { fillTemplate } from '@/lib/i18n';
import { useAppStore } from '@/store';
import type { MuzicmaniaOverview, MuzicDirection, MuzicTrack } from './types';

const THEME: InfoTheme = {
  accent: 'text-[#ff66dd]',
  accentBg: 'bg-[#ff33cc]/10',
  accentBorder: 'border-[#ff33cc]/40',
  card: 'bg-white/5',
  border: 'border-white/10',
  gradient: 'from-[#4800ff] via-[#ff33cc] to-[#68cfff]',
};

const project = getProject('muzicmania')!;

const DIFFICULTY_CLS: Record<MuzicDirection, string> = {
  Easy: 'text-neon-green border-neon-green/40 bg-neon-green/10',
  Normal: 'text-neon-cyan border-neon-cyan/40 bg-neon-cyan/10',
  Hard: 'text-neon-orange border-neon-orange/40 bg-neon-orange/10',
  Expert: 'text-neon-pink border-neon-pink/40 bg-neon-pink/10',
};

const STEPS_META = [
  { icon: 'globe', key: 0 },
  { icon: 'music', key: 1 },
  { icon: 'target', key: 2 },
  { icon: 'trophy', key: 3 },
];

const MODES_META = [
  { icon: 'globe', key: 0 },
  { icon: 'monitor', key: 1 },
  { icon: 'download', key: 2 },
];

export default function MuzicManiaContent() {
  const t = useDict();
  const language = useAppStore((state) => state.language);
  const locale = language.startsWith('en') ? 'en-US' : 'es-VE';
  const isEn = language.startsWith('en');
  const [overview, setOverview] = useState<MuzicmaniaOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState(false);
  const [activeAlbumSlug, setActiveAlbumSlug] = useState<string>('');

  const loadOverview = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch('/api/projects/muzicmania/overview', { cache: 'no-store', signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as MuzicmaniaOverview;
      if (!data || !Array.isArray(data.tracks) || !Array.isArray(data.albums) || !Array.isArray(data.leaderboard)) {
        throw new Error('overview inválido');
      }
      setOverview(data);
      setOverviewError(false);
      setActiveAlbumSlug((current) => current || data.albums[0]?.slug || '');
    } catch {
      if (signal?.aborted) return;
      setOverviewError(true);
    } finally {
      if (!signal?.aborted) setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void loadOverview();
      }
    }, 60_000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [loadOverview]);

  const activeAlbum = useMemo(() => {
    if (!overview || overview.albums.length === 0) return null;
    return overview.albums.find((album) => album.slug === activeAlbumSlug) ?? overview.albums[0];
  }, [activeAlbumSlug, overview]);

  const activeTracks = useMemo(() => {
    if (!overview || !activeAlbum) return [];
    return overview.tracks.filter((track) => track.albumSlug === activeAlbum.slug);
  }, [activeAlbum, overview]);

  const seasonName = overview
    ? (isEn ? overview.season.name.en : overview.season.name.es)
    : '';
  const updatedLabel = overview
    ? new Date(overview.updatedAt).toLocaleString(locale, {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'UTC',
      })
    : '';

  const formatNumber = (value: number) => new Intl.NumberFormat(locale).format(value);
  const formatScore = (value: number) => formatNumber(value);
  const formatAccuracy = (value: number | null) =>
    value == null ? '—' : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)}%`;

  const albumDescription = (slug: string) => {
    if (slug === 'genesis_neon') return t.muzicmaniaPage.albumGenesisDesc;
    if (slug === 'prism_overture') return t.muzicmaniaPage.albumPrismDesc;
    return t.muzicmaniaPage.albumDesc;
  };

  const stats = overview
    ? [
        { icon: 'music', value: formatNumber(overview.stats.tracks), label: t.muzicmaniaPage.statsTracks },
        { icon: 'sparkles', value: formatNumber(overview.stats.albums), label: t.muzicmaniaPage.statsAlbums },
        { icon: 'play', value: formatNumber(overview.stats.totalPlays), label: t.muzicmaniaPage.statsPlays },
        { icon: 'trophy', value: formatNumber(overview.stats.activePlayers), label: t.muzicmaniaPage.statsPlayers },
      ]
    : project.stats;

  return (
    <div className="relative min-h-screen overflow-hidden px-4 pb-20 pt-24">
      <PageAmbience />
      {/* Fondo único de MuzicMania: neon púrpura/rosa sobre negro. */}
      <div className="pointer-events-none absolute inset-0 -z-10">
        <GlowOrb color="#4800ff33" className="left-1/4 top-24 h-96 w-96" />
        <GlowOrb color="#ff33cc26" className="right-1/4 top-[38rem] h-96 w-96" duration={7} />
      </div>

      <PageReveal className="relative mx-auto max-w-screen-xl">
        {/* Héroe con el logotipo real del juego */}
        <header className="mb-16 text-center">
          <Floating className="mx-auto w-fit">
            <Image
              src={assetResolver.resolve(project.logo)}
              alt={t.muzicmaniaPage.logoAlt}
              width={420}
              height={160}
              className="h-24 w-auto object-contain drop-shadow-[0_0_45px_rgba(255,51,204,0.45)] md:h-32"
              priority
            />
          </Floating>
          <p className="mt-6 text-[10px] font-black uppercase tracking-[0.4em] text-[#ff66dd]">
            {t.muzicmaniaPage.kicker}
          </p>
          <h1 className="mt-3 bg-gradient-to-r from-[#4800ff] via-[#ff33cc] to-[#68cfff] bg-clip-text font-header text-4xl font-black uppercase tracking-tighter text-transparent md:text-6xl">
            {t.muzicmaniaPage.title}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-white/60">
            {project.longDescription}
          </p>
          {overview ? (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-widest"
                style={{
                  borderColor: `${overview.season.colors.primary}66`,
                  backgroundColor: `${overview.season.colors.primary}18`,
                  color: overview.season.colors.primary,
                }}
              >
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: overview.season.colors.secondary }}
                />
                {t.muzicmaniaPage.seasonLabel}: {seasonName}
              </span>
            </div>
          ) : null}
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={EXTERNAL_LINKS.muzicmania}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#ff33cc] px-7 py-3.5 font-header text-sm font-black uppercase tracking-widest text-white shadow-[0_0_30px_rgba(255,51,204,0.4)] transition-all hover:scale-105 hover:brightness-110"
            >
              <Icon name="play" size={16} />
              {t.projectPages.muzicmania.playNow}
            </a>
            <a
              href={`${EXTERNAL_LINKS.muzicmania}library`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#ff33cc]/50 bg-[#ff33cc]/10 px-6 py-3.5 text-sm font-bold text-[#ff66dd] transition-all hover:bg-[#ff33cc]/20"
            >
              <Icon name="music" size={16} />
              {t.muzicmaniaPage.viewLibrary}
            </a>
          </div>
        </header>

        {/* Cifras del proyecto (en vivo desde la API de MuzicMania) */}
        <div className="mb-16 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <Reveal key={stat.label} delay={index * 0.08}>
              <div className="rounded-[1.75rem] border border-[#ff33cc]/25 bg-[#ff33cc]/5 p-6 text-center">
                <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#ff33cc]/40 bg-[#ff33cc]/10 text-[#ff66dd]">
                  <Icon name={stat.icon} size={20} />
                </span>
                <p className="font-header text-2xl font-black text-white">{stat.value}</p>
                <p className="mt-1 text-[9px] uppercase tracking-widest text-white/45">{stat.label}</p>
              </div>
            </Reveal>
          ))}
        </div>

        {overview && overview.albums.length > 0 ? (
          <>
            {/* Biblioteca real: álbumes, pistas, reproducciones y récords desde Supabase */}
            <section className="mb-16" aria-labelledby="muzicmania-library">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="muzicmania-library" className="flex items-center gap-3 font-header text-3xl font-black text-white">
                    <Icon name="music" size={26} />
                    {t.muzicmaniaPage.libraryTitle}
                  </h2>
                  <p className="mt-2 flex flex-wrap items-center gap-2 text-xs uppercase tracking-widest text-white/40">
                    <Icon name="camera" size={14} />
                    {fillTemplate(t.muzicmaniaPage.librarySubtitle, {
                      tracks: overview.stats.tracks,
                      albums: overview.stats.albums,
                    })}
                    <span className="text-white/20">·</span>
                    {fillTemplate(t.muzicmaniaPage.levelsSummary, {
                      official: overview.stats.officialLevels,
                      community: overview.stats.communityLevels,
                    })}
                  </p>
                </div>
                <a
                  href={`${EXTERNAL_LINKS.muzicmania}library`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-white/70 transition-all hover:border-[#ff33cc]/50 hover:text-[#ff66dd]"
                >
                  <Icon name="external" size={13} />
                  {t.muzicmaniaPage.openInGame}
                </a>
              </div>

              {overview.albums.length > 1 ? (
                <div className="mb-8 flex flex-wrap gap-2" role="tablist" aria-label={t.muzicmaniaPage.libraryTitle}>
                  {overview.albums.map((album) => {
                    const selected = album.slug === activeAlbum?.slug;
                    return (
                      <button
                        key={album.slug}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setActiveAlbumSlug(album.slug)}
                        className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-[10px] font-black uppercase tracking-widest transition-all ${
                          selected
                            ? 'border-[#ff33cc] bg-[#ff33cc]/20 text-white shadow-[0_0_20px_rgba(255,51,204,0.25)]'
                            : 'border-white/10 bg-white/[0.03] text-white/55 hover:border-[#ff33cc]/40 hover:text-white'
                        }`}
                      >
                        <Icon name="music" size={13} />
                        {album.name}
                        <span className="rounded-full bg-black/30 px-2 py-0.5 text-[9px] text-white/50">
                          {album.trackCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {activeAlbum ? (
                <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
                  {/* Portada y datos del álbum activo */}
                  <div className="rounded-[2rem] border border-[#ff33cc]/30 bg-gradient-to-br from-[#4800ff]/15 to-[#ff33cc]/5 p-6 text-center">
                    <Image
                      src={activeAlbum.cover}
                      alt={`Portada del álbum ${activeAlbum.name}`}
                      width={320}
                      height={320}
                      className="mx-auto w-full max-w-[18rem] rounded-2xl border border-white/10 object-cover shadow-[0_0_45px_rgba(255,51,204,0.3)]"
                    />
                    <h3 className="mt-5 font-header text-xl font-black text-white">{activeAlbum.name}</h3>
                    <p className="text-[10px] uppercase tracking-[0.3em] text-[#ff66dd]">{activeAlbum.artist}</p>
                    <p className="mt-2 text-[10px] uppercase tracking-widest text-white/40">
                      {fillTemplate(t.muzicmaniaPage.albumBy, { artist: activeAlbum.artist, year: activeAlbum.year })}
                    </p>
                    <p className="mt-3 text-xs leading-relaxed text-white/50">{albumDescription(activeAlbum.slug)}</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-white/60">
                        <Icon name="music" size={11} />
                        {fillTemplate(t.muzicmaniaPage.albumTracks, {
                          count: activeAlbum.trackCount,
                          time: activeAlbum.totalDuration,
                        })}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-white/60">
                        <Icon name="play" size={11} />
                        {formatNumber(activeAlbum.plays)} {t.muzicmaniaPage.plays}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/40 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-white/60">
                        <Icon name="heart" size={11} />
                        {formatNumber(activeAlbum.likes)} {t.muzicmaniaPage.likes}
                      </span>
                    </div>
                  </div>

                  {/* Pistas reales del álbum activo en slider horizontal */}
                  <ProjectSlider
                    key={activeAlbum.slug}
                    ariaLabel={`Pistas del álbum ${activeAlbum.name}`}
                    itemClassName="w-[19rem] sm:w-[21rem]"
                  >
                    {activeTracks.map((track) => (
                      <TrackCard key={track.id} track={track} />
                    ))}
                  </ProjectSlider>
                </div>
              ) : null}
            </section>

            {/* Leaderboard real (top jugadores con actividad) */}
            <section className="mb-16" aria-labelledby="muzicmania-leaderboard">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2 id="muzicmania-leaderboard" className="flex items-center gap-3 font-header text-3xl font-black text-white">
                    <Icon name="trophy" size={26} />
                    {t.muzicmaniaPage.leaderboardTitle}
                  </h2>
                  <p className="mt-2 flex items-center gap-2 text-xs uppercase tracking-widest text-white/40">
                    <Icon name="target" size={14} />
                    {t.muzicmaniaPage.leaderboardSubtitle}
                  </p>
                </div>
                <a
                  href={`${EXTERNAL_LINKS.muzicmania}leaderboard`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-white/70 transition-all hover:border-[#ff33cc]/50 hover:text-[#ff66dd]"
                >
                  <Icon name="external" size={13} />
                  {t.muzicmaniaPage.leaderboardLink}
                </a>
              </div>
              {overview.leaderboard.length > 0 ? (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                  {overview.leaderboard.map((entry, index) => (
                    <Reveal key={entry.id} delay={index * 0.06}>
                      <article className="h-full rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-5 transition-all hover:-translate-y-1 hover:border-[#ff33cc]/40 hover:bg-[#ff33cc]/5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#ff33cc]/40 bg-[#ff33cc]/10 font-header text-sm font-black text-[#ff66dd]">
                            #{entry.rank}
                          </span>
                          <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-full border border-white/15 bg-black/40">
                            {entry.avatarUrl ? (
                              <Image
                                src={entry.avatarUrl}
                                alt={entry.displayName}
                                width={44}
                                height={44}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center font-header text-sm font-black text-white/60">
                                {(entry.displayName || entry.username || '?').slice(0, 1).toUpperCase()}
                              </span>
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-header text-sm font-black text-white">{entry.displayName}</p>
                            <p className="truncate text-[10px] uppercase tracking-widest text-white/40">@{entry.username}</p>
                          </div>
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
                          <span className="inline-flex items-center gap-1.5">
                            <Icon name="trophy" size={12} />
                            {formatScore(entry.highestScore)}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Icon name="target" size={12} />
                            {formatAccuracy(entry.accuracy)}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Icon name="star" size={12} />
                            {t.muzicmaniaPage.levelLabel} {entry.level}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Icon name="sparkles" size={12} />
                            {formatNumber(entry.xp)} {t.muzicmaniaPage.xpLabel}
                          </span>
                        </div>
                      </article>
                    </Reveal>
                  ))}
                </div>
              ) : (
                <p className="rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-6 text-center text-xs text-white/50">
                  {t.muzicmaniaPage.leaderboardEmpty}
                </p>
              )}
            </section>
          </>
        ) : (
          <section className="mb-16 rounded-[2rem] border border-[#ff33cc]/25 bg-[#ff33cc]/5 p-8 text-center">
            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-white/60">
              {loadingOverview ? t.muzicmaniaPage.loadingData : t.muzicmaniaPage.dataUnavailable}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {overviewError && !loadingOverview ? (
                <button
                  type="button"
                  onClick={() => {
                    setOverviewError(false);
                    setLoadingOverview(true);
                    void loadOverview();
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-white/70 transition-all hover:border-[#ff33cc]/50 hover:text-white"
                >
                  <Icon name="refresh" size={13} />
                  {t.muzicmaniaPage.retry}
                </button>
              ) : null}
              <a
                href={EXTERNAL_LINKS.muzicmania}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-[#ff33cc]/50 bg-[#ff33cc]/10 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-[#ff66dd] transition-all hover:bg-[#ff33cc]/20"
              >
                <Icon name="external" size={13} />
                {t.muzicmaniaPage.openInGame}
              </a>
            </div>
          </section>
        )}

        {overview ? (
          <p className="-mt-10 mb-14 text-center text-[10px] uppercase tracking-widest text-white/30">
            {fillTemplate(t.muzicmaniaPage.liveDataNote, { date: updatedLabel })}
          </p>
        ) : null}

        {/* Cómo se juega */}
        <section className="mb-16" aria-labelledby="muzicmania-how">
          <h2 id="muzicmania-how" className="mb-6 flex items-center gap-3 font-header text-3xl font-black text-white">
            <Icon name="target" size={26} />
            {t.muzicmaniaPage.howTitle}
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
            {t.muzicmaniaPage.steps.map((step, index) => (
              <Reveal key={step.title} delay={index * 0.08}>
                <div className="relative h-full rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-6 transition-all hover:-translate-y-1 hover:border-[#ff33cc]/40">
                  <span className="absolute right-5 top-5 font-header text-3xl font-black text-white/10">
                    {index + 1}
                  </span>
                  <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#ff33cc]/40 bg-[#ff33cc]/10 text-[#ff66dd]">
                    <Icon name={STEPS_META[index]?.icon ?? 'target'} size={20} />
                  </span>
                  <h3 className="font-header text-sm font-bold text-white">{step.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/50">{step.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Plataformas y modos */}
        <section className="mb-16" aria-labelledby="muzicmania-modes">
          <h2 id="muzicmania-modes" className="mb-6 flex items-center gap-3 font-header text-3xl font-black text-white">
            <Icon name="monitor" size={26} />
            {t.muzicmaniaPage.modesTitle}
          </h2>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {t.muzicmaniaPage.modes.map((mode, index) => (
              <Reveal key={mode.title} delay={index * 0.1}>
                <div className="h-full rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-[#4800ff]/10 to-transparent p-6 transition-all hover:-translate-y-1 hover:border-[#68cfff]/40">
                  <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl border border-[#68cfff]/40 bg-[#68cfff]/10 text-[#68cfff]">
                    <Icon name={MODES_META[index]?.icon ?? 'monitor'} size={20} />
                  </span>
                  <h3 className="font-header text-sm font-bold text-white">{mode.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/50">{mode.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Stack y comunidad */}
        <section className="mb-16 rounded-[2rem] border border-white/10 bg-white/[0.03] p-8">
          <h2 className={`mb-5 flex items-center gap-3 text-[11px] font-black uppercase tracking-[0.3em] ${THEME.accent}`}>
            <Icon name="terminal" size={15} />
            {t.projectPages.stack}
          </h2>
          <div className="flex flex-wrap gap-2">
            {project.stack.map((tech) => (
              <span
                key={tech}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#ff33cc]/30 bg-[#ff33cc]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#ff66dd]"
              >
                <Icon name="check" size={11} />
                {tech}
              </span>
            ))}
          </div>
          <p className="mt-6 text-xs leading-relaxed text-white/45">
            {t.projectPages.muzicmania.devTitle} {t.projectPages.muzicmania.devDesc}
          </p>
        </section>

        {/* CTA */}
        <InfoCtaRow
          theme={THEME}
          actions={[
            { label: t.muzicmaniaPage.ctaPlay, href: EXTERNAL_LINKS.muzicmania, icon: 'play', external: true, variant: 'primary' },
            { label: t.muzicmaniaPage.ctaRepo, href: GITHUB_REPO, icon: 'external', external: true, variant: 'ghost' },
            { label: t.projectPages.viewAll, href: '/projects', icon: 'rocket', variant: 'ghost' },
          ]}
        />

        <p className="mt-8 text-center">
          <Link href="/projects" className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white/40 transition-colors hover:text-white">
            <Icon name="rocket" size={13} />
            {t.projectPages.viewAll}
          </Link>
        </p>
      </PageReveal>

      <QuickDocks />
    </div>
  );
}

function TrackCard({ track }: { track: MuzicTrack }) {
  const t = useDict();
  const language = useAppStore((state) => state.language);
  const locale = language.startsWith('en') ? 'en-US' : 'es-VE';
  const formatNumber = (value: number) => new Intl.NumberFormat(locale).format(value);
  const formatAccuracy = (value: number | null) =>
    value == null ? '—' : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value)}%`;
  const difficultyCls = DIFFICULTY_CLS[track.difficulty] ?? DIFFICULTY_CLS.Normal;

  return (
    <article className="flex h-full flex-col rounded-[1.75rem] border border-white/10 bg-white/[0.03] p-5 transition-all hover:-translate-y-1 hover:border-[#ff33cc]/40 hover:bg-[#ff33cc]/5">
      <Image
        src={track.cover}
        alt={`Portada de ${track.name}`}
        width={320}
        height={320}
        className="h-44 w-full rounded-2xl border border-white/10 object-cover"
      />
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <h3 className="font-header text-lg font-bold text-white">{track.name}</h3>
        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest ${difficultyCls}`}>
          <Icon name="target" size={10} />
          {track.difficulty}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[9px] font-bold uppercase tracking-widest text-white/55">
          <Icon name="star" size={10} />
          {track.stars}
        </span>
      </div>
      <p className="mt-2 flex-1 text-xs leading-relaxed text-white/50">{track.description}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
        <span className="inline-flex items-center gap-1.5">
          <Icon name="timer" size={12} /> {track.duration}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="signal" size={12} /> {track.bpm} BPM
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="play" size={12} /> {formatNumber(track.plays)} {t.muzicmaniaPage.plays}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Icon name="heart" size={12} /> {formatNumber(track.likes)} {t.muzicmaniaPage.likes}
        </span>
      </div>
      {track.officialLevels > 0 ? (
        <p className="mt-2 inline-flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-widest text-white/35">
          <Icon name="target" size={11} /> {track.officialLevels} {t.muzicmaniaPage.officialLevelsLabel}
        </p>
      ) : null}
      <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 p-3 text-center">
        <p className="flex items-center justify-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/40">
          <Icon name="trophy" size={11} /> {t.muzicmaniaPage.bestScore}
        </p>
        {track.bestScore != null ? (
          <>
            <p className="mt-1 font-header text-lg font-black text-[#ff66dd]">
              {formatNumber(track.bestScore)}
            </p>
            <p className="text-[9px] uppercase tracking-wider text-white/40">
              {fillTemplate(t.muzicmaniaPage.byUser, { user: track.bestUser ?? 'MuzicMania' })}
              {track.bestAccuracy != null
                ? ` · ${t.muzicmaniaPage.accuracy} ${formatAccuracy(track.bestAccuracy)}`
                : ''}
            </p>
          </>
        ) : (
          <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-white/35">
            {t.muzicmaniaPage.noRecord}
          </p>
        )}
      </div>
    </article>
  );
}
