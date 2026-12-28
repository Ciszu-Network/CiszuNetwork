'use client';

import MainLayout from '@/components/templates/MainLayout';
import { usePageTitle } from '@/lib/usePageTitle';
import { MUZIC_TERMS, MUZIC_DIFFICULTIES, MUZIC_THEMES, MUZIC_RANKS } from '@/lib/muzicTerms';
import { BeatzIcon, BeatBillIcon, BeatCoinIcon, IvoryExpIcon, TwangiesIcon } from '@/components/icons/MuzicBrandIcons';

const SECTIONS = [
  {
    title: 'Economía',
    items: [
      ['Beatz', 'La moneda de MuzicMania. Gema morada con forma de nota musical y brillos rosas.'],
      ['Beat Coin', 'Moneda de Beatz para paquetes pequeños y recompensas.'],
      ['Beat Bill', 'Billete de Beatz para paquetes grandes y compras de la tienda.'],
      ['Twangies', 'La tienda de MuzicMania. Reúne paquetes, cosméticos, inventario y regalos.'],
    ],
  },
  {
    title: 'Progresión',
    items: [
      ['Ivoryexps', 'Experiencia de usuario. Icosaedro amarillo con brillos blancos y EXP en el centro.'],
      ['Rangos', '100 niveles con nombres de instrumentos y voces; el 100 es Piano.'],
      ['Stave', 'Forma genérica de llamar a un miembro del staff (pentagrama).'],
    ],
  },
  {
    title: 'Juego',
    items: [
      ['Melodevyl', 'Un nivel/canción jugable.'],
      ['Albumony', 'Un álbum o colección de Melodevyls.'],
      ['Partitura', 'El score final de una partida.'],
      ['Rhythmor', 'El editor de Melodevyls.'],
      ['Tempo', 'El tiempo restante para terminar un Melodevyl.'],
      ['Measure', 'La velocidad a la que caen las flechas (antes BPS).'],
      ['Arrows Scale', 'La cantidad de flechas de un Melodevyl.'],
    ],
  },
  {
    title: 'Comunidad',
    items: [
      ['VibeWave', 'La red completa de MuzicMania: amigos, staff, jugadores y creadores.'],
      ['Timbre', 'La campana de notificaciones.'],
    ],
  },
];

export default function GlossaryPage() {
  usePageTitle('GLOSSARY');

  return (
    <MainLayout>
      <main className="mx-auto max-w-5xl px-4 py-12">
        <header className="mb-10 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10">
            <BeatzIcon size={40} />
          </div>
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-fuchsia-300">Identidad MuzicMania</p>
          <h1 className="mt-2 font-header text-4xl font-black uppercase italic text-white">Glosario</h1>
          <p className="mx-auto mt-3 max-w-2xl text-[12px] leading-relaxed text-white/50">
            Estas son las palabras oficiales de MuzicMania. Úsalas en la web, el juego, el launcher y la documentación.
          </p>
        </header>

        <div className="grid gap-5 md:grid-cols-2">
          {SECTIONS.map((section) => (
            <section key={section.title} className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
              <h2 className="font-header text-lg font-black uppercase tracking-widest text-white">{section.title}</h2>
              <dl className="mt-3 space-y-3">
                {section.items.map(([term, description]) => (
                  <div key={term}>
                    <dt className="flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-fuchsia-200">
                      {term === 'Beatz' && <BeatzIcon size={14} />}
                      {term === 'Beat Coin' && <BeatCoinIcon size={14} />}
                      {term === 'Beat Bill' && <BeatBillIcon size={18} />}
                      {term === 'Ivoryexps' && <IvoryExpIcon size={14} />}
                      {term}
                    </dt>
                    <dd className="mt-0.5 text-[11px] leading-relaxed text-white/45">{description}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>

        <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-header text-lg font-black uppercase tracking-widest text-white">Temas</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-fuchsia-200">{MUZIC_THEMES.dark.label}</p>
              <p className="mt-1 text-[11px] text-white/40">Tema oscuro de MuzicMania.</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">{MUZIC_THEMES.light.label}</p>
              <p className="mt-1 text-[11px] text-white/40">Tema claro de MuzicMania.</p>
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-header text-lg font-black uppercase tracking-widest text-white">Dificultades</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {MUZIC_DIFFICULTIES.map((difficulty) => (
              <span key={difficulty.id} data-difficulty={difficulty.id} className="rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-widest" style={{ borderColor: `${difficulty.color}66`, color: difficulty.color, background: `${difficulty.color}12` }}>
                {difficulty.name} ({difficulty.tier})
              </span>
            ))}
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="font-header text-lg font-black uppercase tracking-widest text-white">Rangos 1–100</h2>
          <p className="mt-1 text-[11px] text-white/40">Instrumentos y voces. El rango 100 es Piano.</p>
          <div className="mt-3 grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto pr-2 sm:grid-cols-3 md:grid-cols-4">
            {MUZIC_RANKS.map((rank, index) => (
              <div key={`${rank}-${index}`} className="rounded-lg border border-white/5 bg-black/25 px-2 py-1.5 text-[9px] font-bold text-white/55">
                <span className="mr-1 text-white/25">{index + 1}.</span>
                {rank}
              </div>
            ))}
          </div>
        </section>

        <div className="mt-8 text-center">
          <a href="/shop" className="inline-flex items-center gap-2 rounded-2xl border border-fuchsia-400/30 bg-fuchsia-500/10 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-fuchsia-200 hover:bg-fuchsia-500/20">
            <TwangiesIcon size={18} /> Ir a Twangies
          </a>
        </div>
      </main>
    </MainLayout>
  );
}
