'use client';

import Image from 'next/image';
import Link from 'next/link';
import { assetResolver } from '@ciszunetwork/cdn';
import { Icon, InfoCtaRow, type InfoTheme } from '@ciszu/ui';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import QuickDocks from '@/components/molecules/QuickDocks';
import Reveal, { Floating, GlowOrb } from '@/components/projects/Reveal';
import { EXTERNAL_LINKS, GITHUB_REPO } from '@/config/site';
import { getProject } from '@/data/projects';
import { useAppStore } from '@/store';

const THEME: InfoTheme = {
  accent: 'text-[#67e8f9]',
  accentBg: 'bg-[#22d3ee]/10',
  accentBorder: 'border-[#22d3ee]/40',
  card: 'bg-white/5',
  border: 'border-white/10',
  gradient: 'from-[#22d3ee] via-[#3b82f6] to-[#a855f7]',
};

const project = getProject('ciszugames')!;
const muzic = getProject('muzicmania')!;

const ROBLOX_GAMES = [
  {
    name: 'Extreme Hard Obby 99.99% Imposible',
    href: 'https://www.roblox.com/es/games/15453986111/Extreme-Hard-Obby-99-99-Imposible',
    tag: 'Obby · Archivo',
  },
  {
    name: 'The Placement: COLLECT ALL COINS',
    href: 'https://www.roblox.com/es/games/12011464358/The-Placement-COLLECT-ALL-COINS',
    tag: 'Placement · Archivo',
  },
];

export default function CiszugamesPage() {
  const lang = useAppStore((state) => state.language);
  const es = !String(lang || '').toUpperCase().startsWith('EN');
  const txt = {
    back: es ? 'Todos los proyectos' : 'All projects',
    kicker: es ? 'Juegos · Experiencias · Mods' : 'Games · Experiences · Mods',
    title: 'Ciszugames',
    subtitle: es
      ? 'El proyecto paraguas de videojuegos de Ciszu Network: MuzicMania como juego activo, el archivo de Roblox y CiszuCraft para Minecraft.'
      : 'The Ciszu Network games umbrella project: MuzicMania as the active game, the Roblox archive and CiszuCraft for Minecraft.',
    active: es ? 'Activo' : 'Active',
    archived: es ? 'Descontinuado' : 'Discontinued',
    muzicTitle: es ? 'MuzicMania · subproyecto activo' : 'MuzicMania · active subproject',
    muzicDesc: es
      ? 'MuzicMania es el juego de ritmo oficial: web, launcher de escritorio y app móvil Android. Ahora su ficha vive como subproyecto de Ciszugames.'
      : 'MuzicMania is the official rhythm game: web, desktop launcher and Android mobile app. Its page now lives as a Ciszugames subproject.',
    openPage: es ? 'Ver página del subproyecto' : 'Open subproject page',
    playNow: es ? 'Jugar ahora' : 'Play now',
    robloxTitle: es ? 'Roblox · experiencias descontinuadas' : 'Roblox · discontinued experiences',
    robloxDesc: es
      ? 'Experiencias creadas en Roblox por CiszukoAntony. El contenido maestro fue eliminado por falta de espacio, por lo que ambas quedaron en desuso y descontinuadas; se conservan como archivo.'
      : 'Roblox experiences created by CiszukoAntony. The master content was removed due to storage limits, so both are unused and discontinued; kept as archive.',
    profile: es ? 'Perfil de Roblox de CiszukoAntony' : 'CiszukoAntony Roblox profile',
    minecraftTitle: es ? 'Minecraft · CiszuCraft (CiszuMods)' : 'Minecraft · CiszuCraft (CiszuMods)',
    minecraftDesc: es
      ? 'CiszuCraft es la división de mods de Minecraft y depende de CiszuMods, su proyecto padre. El mod Booga Booga —inspirado en el juego de Roblox del mismo nombre— está publicado en CurseForge, pero el proyecto está descontinuado y cancelado.'
      : 'CiszuCraft is the Minecraft mods division under its parent project CiszuMods. The Booga Booga mod —inspired by the Roblox game of the same name— is published on CurseForge, but the project is discontinued and cancelled.',
    openMods: es ? 'Ver CiszuMods' : 'Open CiszuMods',
    openMod: es ? 'Ver mod en CurseForge' : 'View mod on CurseForge',
    archiveNote: es ? 'Descontinuado / cancelado' : 'Discontinued / cancelled',
  };

  return (
    <div className="relative min-h-screen overflow-hidden px-4 pb-20 pt-24">
      <PageAmbience />
      <div className="pointer-events-none absolute inset-0 -z-10">
        <GlowOrb color="#22d3ee2e" className="left-1/4 top-20 h-96 w-96" />
        <GlowOrb color="#a855f72a" className="right-1/4 top-[36rem] h-96 w-96" duration={7} />
      </div>

      <PageReveal className="relative mx-auto max-w-screen-xl">
        <nav className="mb-8 flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.25em] text-white/45">
          <Link href="/projects" className="inline-flex items-center gap-1.5 transition-colors hover:text-[#67e8f9]">
            <Icon name="arrow-back" size={13} /> {txt.back}
          </Link>
          <span className="text-white/20">/</span>
          <span className="text-[#67e8f9]">Ciszugames</span>
        </nav>

        <header className="mb-14 text-center">
          <Floating className="mx-auto w-fit">
            <span className="flex h-24 w-24 items-center justify-center rounded-[2rem] border border-[#22d3ee]/40 bg-gradient-to-br from-[#22d3ee]/20 via-[#3b82f6]/15 to-[#a855f7]/20 text-[#67e8f9] shadow-[0_0_45px_rgba(34,211,238,0.35)]">
              <Icon name="gamepad" size={46} />
            </span>
          </Floating>
          <p className="mt-6 text-[10px] font-black uppercase tracking-[0.4em] text-[#67e8f9]">{project.kicker}</p>
          <h1 className="mt-3 bg-gradient-to-r from-[#22d3ee] via-[#3b82f6] to-[#a855f7] bg-clip-text font-header text-4xl font-black uppercase tracking-tighter text-transparent md:text-6xl">
            {txt.title}
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-sm leading-relaxed text-white/60">{txt.subtitle}</p>
        </header>

        <section className="mb-12 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {project.stats.map((stat, index) => (
            <Reveal key={stat.label} delay={index * 0.06}>
              <div className="h-full rounded-[1.75rem] border border-[#22d3ee]/25 bg-[#22d3ee]/5 p-5 text-center">
                <span className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#22d3ee]/40 bg-[#22d3ee]/10 text-[#67e8f9]">
                  <Icon name={stat.icon} size={20} />
                </span>
                <p className="font-header text-2xl font-black text-white">{stat.value}</p>
                <p className="mt-1 text-[9px] uppercase tracking-widest text-white/45">{stat.label}</p>
              </div>
            </Reveal>
          ))}
        </section>

        {/* MuzicMania — subproyecto activo */}
        <section className="mb-12 overflow-hidden rounded-[2rem] border border-[#ff33cc]/30 bg-gradient-to-br from-[#4800ff]/15 via-[#05060c]/70 to-[#ff33cc]/10">
          <div className="grid grid-cols-1 items-center gap-8 p-7 md:p-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.2fr)]">
            <div className="relative flex min-h-[14rem] items-center justify-center rounded-[1.5rem] border border-white/10 bg-black/50 p-6">
              <Image
                src={assetResolver.resolve(muzic.logo)}
                alt={muzic.name}
                width={360}
                height={140}
                className="h-24 w-auto object-contain drop-shadow-[0_0_35px_rgba(255,51,204,0.45)] md:h-32"
              />
              <span className="absolute left-4 top-4 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                {txt.active}
              </span>
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#ff66dd]">{txt.muzicTitle}</p>
              <h2 className="mt-2 font-header text-3xl font-black uppercase tracking-tight text-white">MuzicMania</h2>
              <p className="mt-3 text-sm leading-relaxed text-white/60">{txt.muzicDesc}</p>
              <p className="mt-2 text-xs leading-relaxed text-white/45">{muzic.longDescription}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/projects/ciszugames/muzicmania" className="inline-flex items-center gap-2 rounded-xl bg-[#ff33cc] px-5 py-3 font-header text-[11px] font-black uppercase tracking-widest text-white shadow-[0_0_28px_rgba(255,51,204,0.4)] transition hover:scale-105">
                  <Icon name="gamepad" size={15} /> {txt.openPage}
                </Link>
                <a href={EXTERNAL_LINKS.muzicmania} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-[#ff33cc]/45 bg-[#ff33cc]/10 px-5 py-3 text-[11px] font-bold uppercase tracking-widest text-[#ff66dd] transition hover:bg-[#ff33cc]/20">
                  <Icon name="play" size={15} /> {txt.playNow}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Roblox (archivo) */}
        <section className="mb-12 rounded-[2rem] border border-white/10 bg-white/[0.03] p-7 md:p-9">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-[#ff8a8a]">{txt.archived}</p>
              <h2 className="mt-1 flex items-center gap-2 font-header text-2xl font-black uppercase tracking-tight text-white">
                <Icon name="gamepad" size={24} /> {txt.robloxTitle}
              </h2>
            </div>
            <a href="https://www.roblox.com/es/users/2525187956/profile/" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-white/70 transition hover:border-white/35 hover:text-white">
              <Icon name="external" size={13} /> {txt.profile}
            </a>
          </div>
          <p className="max-w-4xl text-sm leading-relaxed text-white/55">{txt.robloxDesc}</p>
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {ROBLOX_GAMES.map((game) => (
              <a key={game.href} href={game.href} target="_blank" rel="noopener noreferrer" className="group rounded-2xl border border-white/10 bg-black/35 p-5 transition hover:border-[#22d3ee]/40 hover:bg-white/[0.04]">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/50">{game.tag}</span>
                  <span className="rounded-full border border-rose-300/35 bg-rose-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-rose-200">{txt.archiveNote}</span>
                </div>
                <h3 className="mt-3 font-header text-lg font-black uppercase italic tracking-tight text-white group-hover:text-[#67e8f9]">{game.name}</h3>
                <p className="mt-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
                  <Icon name="external" size={12} /> roblox.com
                </p>
              </a>
            ))}
          </div>
        </section>

        {/* Minecraft / CiszuCraft */}
        <section className="mb-12 rounded-[2rem] border border-emerald-400/25 bg-gradient-to-br from-emerald-500/10 via-[#05060c]/70 to-transparent p-7 md:p-9">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-300">{txt.archiveNote}</p>
              <h2 className="mt-1 flex items-center gap-2 font-header text-2xl font-black uppercase tracking-tight text-white">
                <Icon name="box-archive" size={24} /> {txt.minecraftTitle}
              </h2>
            </div>
            <Link href="/projects/ciszumods" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-white/70 transition hover:border-emerald-300/40 hover:text-white">
              <Icon name="sparkles" size={13} /> {txt.openMods}
            </Link>
          </div>
          <p className="mt-4 max-w-4xl text-sm leading-relaxed text-white/55">{txt.minecraftDesc}</p>
          <div className="mt-6">
            <a href="https://www.curseforge.com/minecraft/mc-mods/booga-booga-mod" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-emerald-300/40 bg-emerald-400/10 px-5 py-3 text-[10px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/20">
              <Icon name="download" size={14} /> {txt.openMod}
            </a>
          </div>
        </section>

        <InfoCtaRow
          theme={THEME}
          actions={[
            { label: project.actions[1].label, href: project.actions[1].href, icon: 'music', external: true, variant: 'primary' },
            { label: 'GitHub', href: GITHUB_REPO, icon: 'external', external: true, variant: 'ghost' },
            { label: txt.back, href: '/projects', icon: 'rocket', variant: 'ghost' },
          ]}
        />
      </PageReveal>
      <QuickDocks />
    </div>
  );
}
