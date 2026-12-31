'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSeason } from './SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { formatSeasonRange, localized } from '@/lib/seasons';
import { CHANGELOG_DATA } from '@/data/changelog';
import { useAppStore } from '@/store/useAppStore';
import { PromoCodeCard, SeasonCurrencyGlyph, SeasonNewBadge } from './SeasonUi';

interface NewsSlide {
  id: string;
  icon: string;
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  href?: string;
  cta?: string;
  accent: string;
  image?: string;
}

const SEEN_PREFIX = 'muzic_news_seen_v1';

export function seasonNewsSignature(seasonKey: string, promoCode: string): string {
  const sorted = [...CHANGELOG_DATA].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const latest = sorted[0];
  return `${seasonKey}:${promoCode}:${latest?.id ?? 'none'}`;
}

export function isSeasonNewsPending(seasonKey: string, promoCode: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(SEEN_PREFIX) !== seasonNewsSignature(seasonKey, promoCode);
  } catch {
    return false;
  }
}

export function markSeasonNewsSeen(seasonKey: string, promoCode: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SEEN_PREFIX, seasonNewsSignature(seasonKey, promoCode));
  } catch {
    /* storage no disponible */
  }
}

export default function SeasonNewsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, decorationsOn, setDecorationsOn } = useSeason();
  const user = useAppStore((state: { user?: { id?: string } | null }) => state.user);
  const registered = Boolean(user?.id);
  const { t, lang } = useSeasonT();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const season = data?.season;

  const slides = useMemo<NewsSlide[]>(() => {
    if (!season) return [];
    const sortedChangelog = [...CHANGELOG_DATA].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    const latest = sortedChangelog[0];
    const es = lang.startsWith('es');
    const slides: NewsSlide[] = [];
    if (latest) {
      slides.push({
        id: 'update',
        icon: '🚀',
        eyebrow: es ? 'Actualización' : 'Update',
        title: `${latest.version} · ${latest.title}`,
        body: latest.description,
        bullets: latest.details.slice(0, 4).map((d) => d.text),
        href: `/changelog/${latest.id}`,
        cta: es ? 'Ver changelog' : 'Read changelog',
        accent: season.colors.primary,
      });
    }
    slides.push({
      id: 'phone-mode',
      icon: '📱',
      eyebrow: 'MuzicMania V3',
      title: es ? 'Nuevo modo teléfono' : 'New phone mode',
      body: es
        ? 'MuzicMania Mobile estrena launcher renovado, login con Google/GitHub/Apple en el navegador, actualizaciones desde la tienda y juego táctil a pantalla completa.'
        : 'MuzicMania Mobile debuts a renewed launcher, Google/GitHub/Apple browser login, store updates and fullscreen touch gameplay.',
      bullets: [
        es ? 'Icono de app que cambia según la temporada' : 'App icon that changes with the season',
        es ? 'Controles táctiles, modo offline y rendimiento en preset 1 para teléfonos' : 'Touch controls, offline mode and preset 1 performance on phones',
        es ? 'Gráficos ajustables en PC: blur, viñetas, degradados, flashes, pulsos, partículas y FX' : 'Adjustable PC graphics: blur, vignette, gradients, flashes, pulses, particles and FX',
      ],
      href: '/download',
      cta: es ? 'Descargar app' : 'Download app',
      accent: season.colors.secondary,
    });
    for (const item of (data?.news ?? [])) {
      if (!item.title) continue;
      slides.push({
        id: `news-${item.id}`,
        icon: '📰',
        eyebrow: item.kind === 'event' ? (es ? 'Evento' : 'Event') : (es ? 'Noticia' : 'News'),
        title: item.title,
        body: item.description || '',
        bullets: [],
        image: item.banner_url || undefined,
        href: item.href || (item.changelog_slug ? `/changelog/${item.changelog_slug}` : '/changelog'),
        cta: es ? 'Ver más' : 'Read more',
        accent: season.colors.accent,
      });
    }
    slides.push({
      id: 'season',
      icon: '🎉',
      eyebrow: es ? 'Nueva temporada' : 'New season',
      title: localized(season.passTitle, lang),
      body: localized(season.tagline, lang),
      bullets: [
        `${es ? 'Fechas' : 'Dates'}: ${formatSeasonRange({ startMs: season.passStartMs ?? season.startMs, endMs: season.passEndMs ?? season.endMs }, lang)} (UTC)`,
        `${es ? 'Moneda' : 'Currency'}: ${localized(season.currency.name, lang)}`,
        es ? 'Pase gratis (recompensa cada 2 niveles) y Premium (todos los niveles)' : 'Free pass (reward every 2 levels) and Premium (every level)',
      ],
      href: '/season-pass',
      cta: t('openPass'),
      accent: season.colors.primary,
    });
    slides.push({
      id: 'missions',
      icon: '🎯',
      eyebrow: es ? 'Misiones de temporada' : 'Season missions',
      title: t('seasonMissions'),
      body: es
        ? 'Misiones diarias, semanales y mensuales propias de esta temporada. La misión mensual del evento otorga recompensas aparte.'
        : 'Season-specific daily, weekly and monthly missions. The monthly event mission grants separate rewards.',
      bullets: season.missions.map((mission) => `${localized(mission.title, lang)} · +${mission.coins} ${localized(season.currency.name, lang)} · +${mission.xp} XP`),
      href: '/missions',
      cta: t('missions'),
      accent: season.colors.accent,
    });
    slides.push({
      id: 'event',
      icon: '🏆',
      eyebrow: t('currentEvent'),
      title: localized(season.eventTitle, lang),
      body: localized(season.song.description, lang),
      bullets: [
        `${localized(season.song.title, lang)} · ${season.song.bpm} BPM · ${season.song.difficulty}`,
        `${t('eventRewards')}: +${season.eventRewards.xp} XP · +${season.eventRewards.beatz} Beatz · +${season.eventRewards.coins} ${localized(season.currency.name, lang)}`,
        `${t('randomItems')}: ${season.eventRewards.randomItems}`,
        t('eventRules'),
      ],
      href: `/play?event=${encodeURIComponent(season.eventKey)}`,
      cta: t('playEvent'),
      accent: season.colors.secondary,
    });
    slides.push({
      id: 'promo',
      icon: '🎁',
      eyebrow: t('promoTitle'),
      title: season.promoCode,
      body: `${t('promoBody')} +${season.promoRewards.xp} XP · +${season.promoRewards.beatz} Beatz · +${season.promoRewards.coins} ${localized(season.currency.name, lang)}.`,
      bullets: [],
      accent: season.colors.accent,
    });
    slides.push({
      id: 'decorations',
      icon: '❄️',
      eyebrow: t('seasonalDecorations'),
      title: es ? 'Personalización de temporada' : 'Seasonal personalization',
      body: t('decorationsHint'),
      bullets: [
        es ? 'Actívalas o desactívalas aquí, en Opciones del juego, en tu cuenta o en el launcher.' : 'Toggle them here, in game Options, in your account or in the launcher.',
        es ? 'Cada temporada estrena su propio isotipo y logotipo, sin emojis superpuestos ni degradados en la base.' : 'Each season has its own isotipo and logotype, with no emoji overlays or gradients on the base mark.',
      ],
      accent: season.colors.primary,
    });
    if (!registered) {
      return slides.filter((slide) => slide.id === 'update' || slide.id === 'phone-mode' || slide.id === 'decorations' || slide.id.startsWith('news-'));
    }
    return slides;
  }, [season, lang, t, data?.news, registered]);

  useEffect(() => {
    if (open) setIndex(0);
  }, [open]);

  useEffect(() => {
    if (!open || paused || slides.length < 2) return;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [open, paused, slides.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { onClose(); return; }
      if (event.key === 'ArrowRight') setIndex((prev) => (slides.length ? (prev + 1) % slides.length : 0));
      if (event.key === 'ArrowLeft') setIndex((prev) => (slides.length ? (prev - 1 + slides.length) % slides.length : 0));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, slides.length, onClose]);

  if (!open || !season || slides.length === 0) return null;
  const slide = slides[Math.min(index, slides.length - 1)];

  return (
    <div
      data-season-news-modal="1"
      className="fixed inset-0 z-[260] flex items-center justify-center bg-black/80 p-3 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={t('newsCarousel')}
      onClick={onClose}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div
        className="relative w-full max-w-3xl overflow-hidden rounded-[2rem] border bg-[#07070d] shadow-2xl"
        style={{ borderColor: `${slide.accent}55` }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{ background: `radial-gradient(circle at 12% 0%, ${slide.accent}44, transparent 45%), radial-gradient(circle at 90% 100%, ${season.colors.secondary}33, transparent 50%)` }}
        />
        <div className="relative flex items-center justify-between border-b border-white/5 px-5 py-3">
          <p className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em]" style={{ color: slide.accent }}>
            📰 {t('newsCarousel')}
            {season.isNew.pass ? <SeasonNewBadge /> : null}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-white/5 text-white/60 transition hover:text-white"
          >
            ✕
          </button>
        </div>

        <div className="relative px-5 py-6 sm:px-8">
          {slide.image && (
            <div className="mb-4 overflow-hidden rounded-2xl border border-white/10 bg-black/40">
              <img src={slide.image} alt="" className="max-h-52 w-full object-cover" />
            </div>
          )}
          <div className="flex items-start gap-4">
            <span
              className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border text-2xl"
              style={{ borderColor: `${slide.accent}55`, backgroundColor: `${slide.accent}14` }}
            >
              {slide.icon}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: slide.accent }}>{slide.eyebrow}</p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic leading-tight tracking-tight text-white sm:text-3xl">{slide.title}</h3>
              <p className="mt-2 text-[11px] leading-relaxed text-white/55">{slide.body}</p>
              {slide.bullets.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {slide.bullets.map((bullet, i) => (
                    <li key={i} className="flex items-start gap-2 text-[10px] font-bold text-white/60">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: slide.accent }} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              )}
              {slide.id === 'promo' && (
                <div className="mt-4 max-w-md">
                  <PromoCodeCard compact />
                </div>
              )}
              {slide.id === 'decorations' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void setDecorationsOn(true)}
                    className={`rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                      decorationsOn ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200' : 'border-white/10 bg-white/5 text-white/40'
                    }`}
                  >
                    {t('seasonalDecorationsOn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => void setDecorationsOn(false)}
                    className={`rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                      !decorationsOn ? 'border-rose-400/40 bg-rose-400/15 text-rose-200' : 'border-white/10 bg-white/5 text-white/40'
                    }`}
                  >
                    {t('seasonalDecorationsOff')}
                  </button>
                </div>
              )}
              {slide.href && slide.id !== 'promo' && (
                <Link
                  href={slide.href}
                  onClick={onClose}
                  className="mt-4 inline-flex rounded-xl px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
                  style={{ backgroundColor: slide.accent }}
                >
                  {slide.cta ?? t('openEvent')} →
                </Link>
              )}
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/5 pt-4">
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev - 1 + slides.length) % slides.length)}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:text-white"
            >
              ← {t('previous')}
            </button>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {slides.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`${i + 1}`}
                  onClick={() => setIndex(i)}
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: i === index ? 22 : 8,
                    backgroundColor: i === index ? slide.accent : 'rgba(255,255,255,0.2)',
                  }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setIndex((prev) => (prev + 1) % slides.length)}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:text-white"
            >
              {t('next')} →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
