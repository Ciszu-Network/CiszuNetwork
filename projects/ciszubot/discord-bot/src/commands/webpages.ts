import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js';
import type { BotCommand } from '../types/command';
import { BOT_COLORS, BOT_FOOTER, LINKS } from '../config/links';

import { ensureSiteRoutingFresh, getSiteUrl } from '../services/siteLinks';

/**
 * Un comando por página/recurso clave del ecosistema (atajos rápidos):
 * cz!reviews · cz!faq · cz!youtube · cz!github · cz!vercel · cz!disboard ·
 * cz!topgg · cz!techstack · cz!plang.
 */

type LazyText = string | (() => string);

type Simple = {
  name: string;
  description: string;
  aliases: string[];
  title: string;
  body: LazyText;
  url: LazyText;
  urlLabel: string;
  extra?: { label: string; url: LazyText };
};

const SIMPLE_COMMANDS: Simple[] = [
  {
    name: 'reviews',
    description: 'Reseñas de la comunidad sobre CiszuBot',
    aliases: ['resenas', 'reseñas'],
    title: '⭐ Reseñas',
    body: 'Lee las reseñas de la comunidad y deja la tuya sobre CiszuBot.',
    url: () => getSiteUrl('ciszubot', '/reviews'),
    urlLabel: 'Ver reseñas',
    extra: { label: 'Dejar reseña', url: () => getSiteUrl('ciszubot', '/reviews') },
  },
  {
    name: 'faq',
    description: 'Preguntas frecuentes de CiszuBot',
    aliases: ['preguntas', 'preguntasfrecuentes'],
    title: '❓ Preguntas frecuentes',
    body: 'Las dudas más comunes sobre el bot: configuración, premium, permisos y más.',
    url: () => getSiteUrl('ciszubot', '/faq'),
    urlLabel: 'Ver FAQ',
  },
  {
    name: 'youtube',
    description: 'Canal de YouTube de Ciszu Network',
    aliases: ['canal', 'yt'],
    title: '📺 YouTube',
    body: 'Videos, anuncios y contenido del ecosistema en el canal oficial.',
    url: LINKS.youtube,
    urlLabel: 'Ir al canal',
  },
  {
    name: 'github',
    description: 'Repositorio open source de Ciszu Network',
    aliases: ['repositorio', 'opensource'],
    title: '🐙 GitHub',
    body: 'El código del ecosistema es abierto: revisa el monorepo, reporta issues y sigue los cambios.',
    url: LINKS.github,
    urlLabel: 'Ver en GitHub',
    extra: { label: 'Reportar issue', url: `${LINKS.github}/CiszuNetwork/issues` },
  },
  {
    name: 'repo',
    description: 'Repositorio oficial del ecosistema en GitHub',
    aliases: ['monorepo'],
    title: '🐙 Repositorio oficial',
    body: 'Monorepo público de Ciszu Network: webs, bot de Discord, paquetes compartidos, migraciones y automatizaciones.',
    url: LINKS.github,
    urlLabel: 'Abrir GitHub',
    extra: { label: 'Reportar issue', url: `${LINKS.github}/CiszuNetwork/issues` },
  },
  {
    name: 'website',
    description: 'Web oficial de CiszuBot',
    aliases: ['botweb'],
    title: '🤖 Web de CiszuBot',
    body: 'Estado en vivo, catálogo de comandos, dashboard, soporte, votaciones y donaciones del bot.',
    url: () => getSiteUrl('ciszubot'),
    urlLabel: 'Abrir CiszuBot',
    extra: { label: 'Dashboard', url: () => getSiteUrl('ciszubot', '/dashboard') },
  },
  {
    name: 'webpages',
    description: 'Todas las webs del ecosistema',
    aliases: ['webs', 'sitios', 'sites'],
    title: '🌐 Webs del ecosistema',
    body: () => [
      `• **CiszuBot** — ${getSiteUrl('ciszubot')}`,
      `• **Ciszu Network** — ${getSiteUrl('ciszunetwork')}`,
      `• **Ciszuko Antony** — ${getSiteUrl('ciszukoantony')}`,
      `• **MuzicMania** — ${getSiteUrl('muzicmania')}`,
      '• **CiszuGamens** — comunidad en Discord',
    ].join('\n'),
    url: () => getSiteUrl('ciszunetwork'),
    urlLabel: 'Ciszu Network',
  },
  {
    name: 'ecosystem',
    description: 'Proyectos y servicios del ecosistema Ciszu Network',
    aliases: ['ecosistema', 'proyectos'],
    title: '🌍 Ecosistema Ciszu Network',
    body: 'Descubre todos los proyectos, servicios y productos que forman parte del ecosistema digital de Ciszuko Antony.',
    url: () => getSiteUrl('ciszunetwork', '/projects'),
    urlLabel: 'Ver proyectos',
  },
  {
    name: 'ciszu',
    description: 'Web principal de Ciszu Network',
    aliases: ['ciszunetwork'],
    title: '🌍 Ciszu Network',
    body: 'La web principal de la organización: identidad, proyectos, servicios, documentación y contacto.',
    url: () => getSiteUrl('ciszunetwork'),
    urlLabel: 'Abrir Ciszu Network',
  },
  {
    name: 'portfolio',
    description: 'Portfolio personal de Ciszuko Antony',
    aliases: ['portafolio'],
    title: '🎨 Ciszuko Antony',
    body: 'Portfolio personal del creador: proyectos, logos, medios, música y trayectoria.',
    url: () => getSiteUrl('ciszukoantony'),
    urlLabel: 'Abrir portfolio',
  },
  {
    name: 'curriculum',
    description: 'Currículum de Ciszuko Antony',
    aliases: ['cv', 'curriculo'],
    title: '📄 Currículum',
    body: 'Currículums en PDF con previsualización completa, experiencia, formación, habilidades y certificados verificables.',
    url: () => getSiteUrl('ciszukoantony', '/curriculum'),
    urlLabel: 'Ver currículum',
  },
  {
    name: 'vercel',
    description: 'Webs del ecosistema y su enrutado activo',
    aliases: ['deploys', 'despliegues'],
    title: '🌐 Webs del ecosistema',
    body: () => [
      'Las webs del ecosistema usan routing multi-PaaS dinámico (dominio propio, fachada, Cloudflare o Vercel según salud):',
      '',
      `• **CiszuBot** — ${LINKS.websiteLabel}`,
      `• **Ciszu Network** — ${LINKS.networkLabel}`,
      `• **Ciszuko Antony** — ${LINKS.antonyLabel}`,
      `• **MuzicMania** — ${LINKS.muzicmaniaLabel}`,
    ].join('\n'),
    url: () => getSiteUrl('ciszunetwork'),
    urlLabel: 'Ciszu Network',
  },
  {
    name: 'disboard',
    description: 'El servidor en DISBOARD',
    aliases: [],
    title: '🔍 DISBOARD',
    body: 'Visita la ficha del servidor en DISBOARD y déjanos un bump.',
    url: LINKS.disboardServer,
    urlLabel: 'Ver en DISBOARD',
  },
  {
    name: 'topgg',
    description: 'CiszuBot en top.gg (vota por el bot)',
    aliases: ['votarbot'],
    title: '🏆 top.gg',
    body: 'Vota por CiszuBot en top.gg para ayudarnos a crecer — cada voto cuenta.',
    url: LINKS.topggBot,
    urlLabel: 'Ver en top.gg',
    extra: { label: 'Votar', url: LINKS.topggBotVote },
  },
  {
    name: 'techstack',
    description: 'Stack tecnológico del ecosistema',
    aliases: ['stack', 'tecnologias'],
    title: '🧩 Stack tecnológico',
    body: [
      '• **Frontend** — Next.js 15 (App Router) + React + Tailwind 4',
      '• **Bot** — Discord.js + TypeScript sobre Node 24',
      '• **Backend/Datos** — Supabase (Postgres + Auth + Storage CDN)',
      '• **Deploys** — Vercel + GitHub Actions + Docker (bot 24/7)',
      '• **Calidad** — Vitest, Playwright, CodeQL, ZAP, Sentry, PostHog',
      '• **Monorepo** — pnpm workspaces + Turborepo',
    ].join('\n'),
    url: () => getSiteUrl('ciszunetwork', '/information'),
    urlLabel: 'Más información',
  },
  {
    name: 'plang',
    description: 'Lenguajes de programación que usa el proyecto',
    aliases: ['lenguajes'],
    title: '💻 Lenguajes de programación',
    body: [
      '• **TypeScript / JavaScript** — webs, bot y paquetes compartidos',
      '• **SQL** — migraciones y lógica en Postgres (Supabase)',
      '• **PowerShell** — automatización y consolas de desarrollo',
      '• **Python** — herramientas de documentación y pipelines',
      '• **Rust / C#** — herramientas locales e instaladores',
      '• **CSS** — Tailwind 4 y estilos del sistema de diseño',
    ].join('\n'),
    url: `${LINKS.github}`,
    urlLabel: 'Ver el código',
  },
  {
    name: 'donaciones',
    description: 'Apoya el proyecto (donaciones)',
    aliases: ['donate', 'donacion', 'apoyar'],
    title: '💜 Donaciones',
    body: 'Apoya a Ciszu Network para mantener el bot y las webs en línea. ¡Cada aporte ayuda!',
    url: () => getSiteUrl('ciszubot', '/donate'),
    urlLabel: 'Donar',
    extra: { label: 'Ko-fi', url: LINKS.koFi },
  },
  {
    name: 'partnerprogram',
    description: 'Programa de partners y colaboraciones',
    aliases: ['partners', 'colaborar', 'colaborador', 'colaboradores'],
    title: '🤝 Partners',
    body: '¿Quieres ser partner o colaborar con Ciszu Network? Únete al Discord y habla con el equipo.',
    url: LINKS.discordServer,
    urlLabel: 'Unirse al Discord',
  },
  {
    name: 'info',
    description: 'Información sobre Ciszu Network',
    aliases: ['informacion', 'about'],
    title: 'ℹ️ Información',
    body: 'Conoce la organización, sus proyectos y su misión en la web principal.',
    url: () => getSiteUrl('ciszunetwork', '/information'),
    urlLabel: 'Más información',
  },
  {
    name: 'auth',
    description: 'Tu cuenta CISZU ID (iniciar sesión / registro)',
    aliases: ['login', 'cuenta', 'registro'],
    title: '🔐 Cuenta CISZU ID',
    body: 'Inicia sesión o crea tu cuenta CISZU ID para usar el dashboard y las funciones con cuenta.',
    url: () => getSiteUrl('ciszubot', '/login'),
    urlLabel: 'Iniciar sesión',
    extra: { label: 'Crear cuenta', url: () => getSiteUrl('ciszubot', '/register') },
  },
  {
    name: 'x',
    description: 'Cuenta oficial de X (Twitter)',
    aliases: ['twitter'],
    title: '𝕏 Ciszu Network',
    body: 'Noticias, anuncios y contenido corto del ecosistema.',
    url: LINKS.x,
    urlLabel: 'Abrir X',
  },
  {
    name: 'instagram',
    description: 'Instagram oficial de Ciszu Network',
    aliases: ['ig'],
    title: '📸 Instagram',
    body: 'Arte, behind the scenes y novedades de Ciszu Network.',
    url: LINKS.instagram,
    urlLabel: 'Abrir Instagram',
  },
  {
    name: 'facebook',
    description: 'Facebook oficial de Ciszu Network',
    aliases: ['fb'],
    title: '📘 Facebook',
    body: 'Comunidad y publicaciones de Ciszu Network en Facebook.',
    url: LINKS.facebook,
    urlLabel: 'Abrir Facebook',
  },
  {
    name: 'tiktok',
    description: 'TikTok oficial de Ciszu Network',
    aliases: ['tt'],
    title: '🎵 TikTok',
    body: 'Clips cortos, música y momentos del ecosistema.',
    url: LINKS.tiktok,
    urlLabel: 'Abrir TikTok',
  },
  {
    name: 'twitch',
    description: 'Twitch de Ciszuko Antony',
    aliases: ['stream'],
    title: '🟣 Twitch',
    body: 'Directos, gameplay y desarrollo en vivo.',
    url: LINKS.twitch,
    urlLabel: 'Abrir Twitch',
  },
  {
    name: 'spotify',
    description: 'Spotify de Ciszuko Antony',
    aliases: ['musica'],
    title: '🎧 Spotify',
    body: 'Playlists y música del ecosistema.',
    url: LINKS.spotify,
    urlLabel: 'Abrir Spotify',
  },
  {
    name: 'soundcloud',
    description: 'SoundCloud de Ciszuko Antony',
    aliases: ['sc'],
    title: '☁️ SoundCloud',
    body: 'Tracks y experimentos musicales.',
    url: LINKS.soundcloud,
    urlLabel: 'Abrir SoundCloud',
  },
  {
    name: 'patreon',
    description: 'Patreon de Ciszuko Antony',
    aliases: ['apoyo'],
    title: '💜 Patreon',
    body: 'Apoya el proyecto y accede a contenido exclusivo.',
    url: LINKS.patreon,
    urlLabel: 'Abrir Patreon',
  },
  {
    name: 'kofi',
    description: 'Ko-fi de Ciszuko Antony',
    aliases: ['kofi'],
    title: '☕ Ko-fi',
    body: 'Invita un café y ayuda a mantener el ecosistema.',
    url: LINKS.koFi,
    urlLabel: 'Abrir Ko-fi',
  },
  {
    name: 'buymeacoffee',
    description: 'Buy Me a Coffee de Ciszuko Antony',
    aliases: ['bmc', 'coffee'],
    title: '☕ Buy Me a Coffee',
    body: 'Apoyo directo para el desarrollo y los servidores.',
    url: LINKS.buyMeACoffee,
    urlLabel: 'Abrir Buy Me a Coffee',
  },
  {
    name: 'supabase',
    description: 'Stack: Supabase (auth, Postgres, Storage)',
    aliases: ['db', 'postgres'],
    title: '🟢 Supabase',
    body: 'Base de datos Postgres, autenticación, Storage y RLS del ecosistema.',
    url: 'https://supabase.com',
    urlLabel: 'Ver Supabase',
  },
  {
    name: 'react',
    description: 'Stack: React',
    aliases: ['reactjs'],
    title: '⚛️ React',
    body: 'Interfaces del ecosistema construidas con React.',
    url: 'https://react.dev',
    urlLabel: 'Ver React',
  },
  {
    name: 'nextjs',
    description: 'Stack: Next.js',
    aliases: ['next'],
    title: '▲ Next.js',
    body: 'Framework de las webs de Ciszu Network.',
    url: 'https://nextjs.org',
    urlLabel: 'Ver Next.js',
  },
  {
    name: 'typescript',
    description: 'Stack: TypeScript',
    aliases: ['ts'],
    title: '🔷 TypeScript',
    body: 'Tipado estático en webs, bot y paquetes compartidos.',
    url: 'https://www.typescriptlang.org',
    urlLabel: 'Ver TypeScript',
  },
  {
    name: 'tailwind',
    description: 'Stack: Tailwind CSS',
    aliases: ['tailwindcss'],
    title: '🎨 Tailwind CSS',
    body: 'Sistema de estilos utilitario de las webs.',
    url: 'https://tailwindcss.com',
    urlLabel: 'Ver Tailwind',
  },
  {
    name: 'node',
    description: 'Stack: Node.js',
    aliases: ['nodejs'],
    title: '🟩 Node.js',
    body: 'Runtime del bot, scripts y herramientas.',
    url: 'https://nodejs.org',
    urlLabel: 'Ver Node.js',
  },
  {
    name: 'pnpm',
    description: 'Stack: pnpm',
    aliases: ['workspace'],
    title: '📦 pnpm',
    body: 'Gestor de paquetes y workspaces del monorepo.',
    url: 'https://pnpm.io',
    urlLabel: 'Ver pnpm',
  },
];

function buildCommand(def: Simple): BotCommand {
  return {
    name: def.name,
    description: def.description,
    aliases: def.aliases,
    usage: `cz!${def.name}`,
    category: 'Información',
    async execute(message) {
      await ensureSiteRoutingFresh().catch(() => undefined);
      const resolve = (value: LazyText) => (typeof value === 'function' ? value() : value);
      const body = resolve(def.body);
      const url = resolve(def.url);
      const embed = new EmbedBuilder()
        .setColor(BOT_COLORS.primary)
        .setTitle(def.title)
        .setDescription(`${body}\n\n${url}`)
        .setURL(url)
        .setFooter(BOT_FOOTER(message.author.tag, message.client.user?.displayAvatarURL()))
        .setTimestamp();

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(def.urlLabel).setURL(url),
      );
      if (def.extra) {
        row.addComponents(
          new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(def.extra.label).setURL(resolve(def.extra.url)),
        );
      }

      await message.reply({ embeds: [embed], components: [row] });
    },
  };
}

export default SIMPLE_COMMANDS.map(buildCommand);
