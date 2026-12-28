'use client';

import React from 'react';
import { useSeason } from './SeasonProvider';
import SeasonIsotipo from '@/components/brand/SeasonIsotipo';
import SeasonLogotype from '@/components/brand/SeasonLogotype';
import { useSeasonT } from '@/lib/seasonI18n';
import { localized } from '@/lib/seasons';
import { SeasonNewBadge } from './SeasonUi';

/** Zona de Information dedicada al branding del evento/temporada activa. */
export default function SeasonBrandingSection() {
  const { data, decorationsOn, setDecorationsOn } = useSeason();
  const { t, lang } = useSeasonT();
  const season = data?.season;
  if (!season) return null;
  return (
    <section id="branding-evento" className="space-y-8">
      <div className="text-center">
        <p className="text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: season.colors.primary }}>
          {t('seasonalEvent')} · {t('seasons')}
        </p>
        <h2 className="mt-2 text-2xl font-header font-black text-white uppercase italic tracking-widest">
          {lang.startsWith('es') ? 'Branding de evento' : 'Event branding'}
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-[11px] leading-relaxed text-white/45">
          {lang.startsWith('es')
            ? 'Cada temporada añade una identidad visual propia (isotipo y logotipo de temporada con su color y degradado, paleta, moneda y portada) sin usar emojis superpuestos sobre el logo.'
            : 'Each season adds its own visual identity (a season isotipo and logotype with its own color and gradient, palette, currency and cover art) without emoji overlays on the logo.'}
        </p>
      </div>

      <div
        className="relative overflow-hidden rounded-[2rem] border bg-black/45 p-6 sm:p-8"
        style={{ borderColor: `${season.colors.primary}55` }}
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-45"
          style={{ background: `radial-gradient(circle at 15% 10%, ${season.colors.primary}44, transparent 45%), radial-gradient(circle at 85% 90%, ${season.colors.secondary}33, transparent 50%)` }}
        />
        <div className="relative grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-black/35 p-6">
            <p className="flex items-center gap-2 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
              {t('seasonalDecorations')} · {decorationsOn ? 'ON' : 'OFF'}
              {season.isNew.pass ? <SeasonNewBadge /> : null}
            </p>
            <div className="season-logo-wrap">
              <SeasonIsotipo
                alt="MuzicMania"
                width={110}
                height={110}
                slug={season.slug}
                className="h-24 w-24 object-contain drop-shadow-[0_0_25px_rgba(145,70,255,0.45)] sm:h-28 sm:w-28"
              />
            </div>
            <SeasonLogotype
              alt="MuzicMania"
              width={220}
              height={44}
              slug={season.slug}
              className="h-10 w-52 object-contain drop-shadow-[0_0_18px_rgba(0,212,255,0.35)] sm:h-11 sm:w-60"
            />
            <p className="text-center text-[9px] font-black uppercase tracking-widest text-white/55">
              {lang.startsWith('es') ? `Isotipo y logotipo de ${localized(season.name, lang)}` : `${localized(season.name, lang)} isotipo & logotype`}
            </p>
            <p className="text-center text-[9px] leading-relaxed text-white/35">{localized(season.decorations.description, lang)}</p>
            <button
              type="button"
              onClick={() => void setDecorationsOn(!decorationsOn)}
              className={`rounded-xl border px-4 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                decorationsOn ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200' : 'border-white/15 bg-white/5 text-white/50'
              }`}
            >
              {decorationsOn ? t('seasonalDecorationsOn') : t('seasonalDecorationsOff')}
            </button>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
              <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: season.colors.primary }}>{localized(season.eventTitle, lang)}</p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white">{localized(season.name, lang)} {season.year}</h3>
              <p className="mt-1 text-[10px] leading-relaxed text-white/45">{localized(season.tagline, lang)}</p>
              <p className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/55">
                {t('promoCode')}: <span style={{ color: season.colors.accent }}>{season.promoCode}</span>
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{lang.startsWith('es') ? 'Paleta de temporada' : 'Season palette'}</p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[
                  ['primary', season.colors.primary],
                  ['secondary', season.colors.secondary],
                  ['accent', season.colors.accent],
                  ['background', season.colors.background],
                ].map(([label, color]) => (
                  <div key={label} className="rounded-xl border border-white/10 p-2 text-center">
                    <span className="mx-auto block h-8 w-full rounded-lg border border-white/10" style={{ backgroundColor: color }} />
                    <span className="mt-1 block text-[7px] font-black uppercase tracking-widest text-white/45">{label}</span>
                    <span className="block text-[7px] font-mono text-white/35">{color}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{lang.startsWith('es') ? 'Dónde se aplica' : 'Where it applies'}</p>
              <ul className="mt-2 grid gap-1 text-[9px] font-bold text-white/50 sm:grid-cols-2">
                <li>• {lang.startsWith('es') ? 'Launcher y splash' : 'Launcher and splash'}</li>
                <li>• {lang.startsWith('es') ? 'Header y footer' : 'Header and footer'}</li>
                <li>• {lang.startsWith('es') ? 'Iconos e index' : 'Icons and home'}</li>
                <li>• {lang.startsWith('es') ? 'Hub del juego' : 'Game hub'}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
