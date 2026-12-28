'use client';

import React from 'react';
import { SEASON_CORES, localizedSeasonText } from './seasonData';
import { useSeason } from './SeasonProvider';
import { SeasonLogo, type SeasonBrand } from './SeasonLogo';

const BRAND_LABELS: Record<SeasonBrand, string> = {
  ciszu: 'Ciszu Network',
  ciszubot: 'CiszuBot',
  ciszukoantony: 'Ciszuko Antony',
};

/**
 * Apartado de Information sobre las temporadas (Deco Tempo) para las webs que
 * no son juego: identidad mensual, logos estacionales, decoración y control
 * local para activar/desactivar sin iniciar sesión.
 */
export function SeasonInfoSection({
  brand,
  lang = 'es',
  className = '',
}: {
  brand: SeasonBrand;
  lang?: string;
  className?: string;
}) {
  const { season, decorationsOn, setDecorationsOn } = useSeason();
  const isEn = String(lang).toLowerCase().startsWith('en');
  const tr = (es: string, en: string) => (isEn ? en : es);
  if (!season) return null;
  const brandName = BRAND_LABELS[brand];
  const primary = season.colors.primary;
  const secondary = season.colors.secondary;
  const accent = season.colors.accent;

  return (
    <section id="temporada" className={`scroll-mt-28 ${className}`}>
      <div className="mb-6 flex items-start gap-3">
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border text-lg"
          style={{ borderColor: `${primary}66`, backgroundColor: `${primary}18`, color: primary }}
          aria-hidden="true"
        >
          ✦
        </span>
        <div className="min-w-0">
          <h2 className="font-header text-xl font-black uppercase tracking-tight text-white md:text-2xl">
            {tr('Deco Tempo · Temporadas', 'Deco Tempo · Seasons')}
          </h2>
          <p className="mt-1 text-[10px] font-black uppercase tracking-[0.3em]" style={{ color: primary }}>
            {tr('Identidad visual mensual', 'Monthly visual identity')}
          </p>
          <span className="mt-3 block h-0.5 w-14 rounded-full" style={{ backgroundColor: primary }} />
        </div>
      </div>

      <div
        className="relative overflow-hidden rounded-[2rem] border p-5 sm:p-8"
        style={{
          borderColor: `${primary}55`,
          background: `radial-gradient(circle at 12% 8%, ${primary}24, transparent 40%), radial-gradient(circle at 88% 92%, ${secondary}22, transparent 45%), rgba(5,5,12,0.72)`,
        }}
      >
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-black/35 p-6">
            <p className="flex flex-wrap items-center justify-center gap-2 text-[8px] font-black uppercase tracking-[0.25em] text-white/45">
              <span style={{ color: primary }}>{localizedSeasonText(season.name, lang)} {season.year}</span>
              <span className="rounded-full border px-2 py-0.5" style={{ borderColor: `${primary}44`, backgroundColor: `${primary}18`, color: primary }}>
                Deco Tempo · {decorationsOn ? 'ON' : 'OFF'}
              </span>
            </p>
            <div className="flex flex-wrap items-center justify-center gap-5">
              <SeasonLogo
                brand={brand}
                kind="isotipo"
                variant={brand === 'ciszubot' ? 'circle' : undefined}
                slug={season.slug}
                alt={`Isotipo de temporada de ${brandName}`}
                width={104}
                height={104}
                className="h-24 w-24 object-contain drop-shadow-[0_0_22px_rgba(255,255,255,0.18)]"
              />
              <SeasonLogo
                brand={brand}
                kind="logotipo"
                variant={brand === 'ciszu' ? 'full' : 'full'}
                slug={season.slug}
                alt={`Logotipo de temporada de ${brandName}`}
                width={260}
                height={76}
                className="h-auto max-h-20 w-56 object-contain sm:w-64"
              />
            </div>
            <p className="text-center text-[9px] font-black uppercase tracking-widest text-white/55">
              {tr(`Isotipo y logotipo de ${localizedSeasonText(season.name, lang)}`, `${localizedSeasonText(season.name, lang)} isotipo & logotype`)}
            </p>
            <p className="max-w-md text-center text-[10px] leading-relaxed text-white/45">
              {tr(
                `Durante ${localizedSeasonText(season.name, lang)}, los isotipos, logotipos y la decoración de ${brandName} cambian automáticamente de color y degradado.`,
                `During ${localizedSeasonText(season.name, lang)}, ${brandName}'s isotipos, logotypes and decorations automatically change color and gradient.`,
              )}
            </p>
            <button
              type="button"
              onClick={() => setDecorationsOn(!decorationsOn)}
              className={`rounded-xl border px-4 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                decorationsOn ? 'border-emerald-400/45 bg-emerald-400/15 text-emerald-200' : 'border-white/15 bg-white/5 text-white/55'
              }`}
            >
              {decorationsOn
                ? tr('Desactivar Deco Tempo', 'Disable Deco Tempo')
                : tr('Activar Deco Tempo', 'Enable Deco Tempo')}
            </button>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
              <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: primary }}>
                {tr('Temporada activa', 'Active season')} · {season.seasonKey}
              </p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white">
                {localizedSeasonText(season.name, lang)} {season.year}
              </h3>
              <p className="mt-1 text-[10px] leading-relaxed text-white/45">
                {localizedSeasonText(season.tagline, lang)}
              </p>
              <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[9px] leading-relaxed text-white/45">
                {tr(
                  'En esta web las temporadas son puro Deco Tempo: sin eventos ni monedas. Se aplican a los logos, al home, al header, al footer y a esta sección de Information.',
                  'On this website seasons are pure Deco Tempo: no events or currencies. They apply to logos, home, header, footer and this Information section.',
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
                {tr('Paleta de temporada', 'Season palette')}
              </p>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[
                  ['primary', primary],
                  ['secondary', secondary],
                  ['accent', accent],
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
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
                {tr('Las 12 temporadas del año', 'The 12 seasons of the year')}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SEASON_CORES.map((entry) => {
                  const active = entry.slug === season.slug;
                  return (
                    <span
                      key={entry.slug}
                      className="rounded-full border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest"
                      style={active
                        ? { borderColor: `${primary}88`, backgroundColor: `${primary}26`, color: primary }
                        : { borderColor: 'rgba(255,255,255,0.10)', color: 'rgba(255,255,255,0.42)' }}
                    >
                      {localizedSeasonText(entry.name, lang)}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
