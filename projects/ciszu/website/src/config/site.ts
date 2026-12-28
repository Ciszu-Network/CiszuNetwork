export const CISZU_NETWORK = {
  name: 'Ciszu Network',
  tagline: 'Bright Future Promised',
  email: 'ciszunetwork@gmail.com',
  phone: '+58 412 6858111',
  location: 'Coro, Falcón, Venezuela',
  timezone: 'GMT-4',
  social: {
    youtube: 'https://www.youtube.com/@CiszuNetwork',
    facebook: 'https://www.facebook.com/profile.php?id=61572023767657',
    instagram: 'https://www.instagram.com/ciszunetwork/',
    x: 'https://x.com/CiszukoAntony',
    github: 'https://github.com/Ciszu-Network',
    discord: 'https://discord.com/invite/W3kMtMMj6E',
    tiktok: 'https://www.tiktok.com/@ciszunetwork',
  },
};

export const CISZUKO_ANTONY = {
  name: 'Ciszuko Antony',
  role: 'CEO & Fundador — Ciszu Network',
  email: 'fplayersoffcial@gmail.com',
  phone: '+58 412 6858111',
  social: {
    youtube: 'https://www.youtube.com/@CiszukoAntony',
    facebook: 'https://www.facebook.com/ciszukoantony',
    instagram: 'https://www.instagram.com/itz.ciszukoant0nyz/',
    x: 'https://x.com/CiszukoAntony',
    github: 'https://github.com/CiszukoAntony',
    discord: 'https://discord.com/invite/W3kMtMMj6E',
    discordTag: '@ciszukoantony',
  },
  portfolio: 'https://antony.ciszu.run.place/',
};

export const EXTERNAL_LINKS = {
  muzicmania: 'https://muzicmania.ciszu.run.place/',
  ciszunetwork: 'https://www.ciszu.run.place/',
  ciszukoantony: 'https://antony.ciszu.run.place/',
  ciszubot: 'https://bot.ciszu.run.place/',
};

/** Repositorio público principal del ecosistema (monorepo). */
export const GITHUB_REPO = 'https://github.com/Ciszu-Network/CiszuNetwork';

export const CISZUBOT_LINKS = {
  website: 'https://bot.ciszu.run.place/',
  invite: 'https://discord.com/oauth2/authorize?client_id=1395532235872141312&permissions=8&scope=bot%20applications.commands',
  discordServer: 'https://discord.gg/W3kMtMMj6E',
  topggBot: 'https://top.gg/bot/1395532235872141312',
  topggBotVote: 'https://top.gg/bot/1395532235872141312/vote',
  topggServer: 'https://top.gg/es/discord/servers/871620279188504576',
  discordBotListBot: 'https://discordbotlist.com/bots/ciszubot',
  discordBotListServer: 'https://discordbotlist.com/servers/ciszugamens',
  disboardServer: 'https://disboard.org/es/server/1215544133142450187',
};

/** Servidor de Discord de la comunidad Ciszugamens (widget público habilitado). */
export const CISZUGAMENS = {
  guildId: '1215544133142450187',
  inviteUrl: 'https://discord.com/invite/W3kMtMMj6E',
  widgetUrl: 'https://discord.com/widget?id=1215544133142450187&theme=dark',
} as const;

export const DONATION_LINKS = {
  // Cuentas canónicas de Ciszu Network (ciszukoantony es la única con perfil
  // real en Ko-fi/Patreon; ciszunetwork/ciszubot redirigen a la home → 404).
  patreon: 'https://www.patreon.com/cw/ciszukoantony',
  koFi: 'https://ko-fi.com/ciszukoantony',
  buyMeACoffee: 'https://buymeacoffee.com/ciszukoantony',
};

export const WIDGETS = {
  topggBot: 'https://top.gg/api/widget/1395532235872141312.svg',
  topggServer: 'https://top.gg/api/v1/widgets/large/871620279188504576',
  koFiButtonId: 'B0B81NQ9M4',
};

export type SocialPlatform = keyof typeof CISZU_NETWORK.social;

export const SOCIAL_ICONS: Record<SocialPlatform, string> = {
  youtube: '#youtube',
  facebook: '#facebook',
  instagram: '#instagram',
  x: '#x-twitter',
  github: '#github',
  discord: '#discord',
  tiktok: '#tiktok',
};

export const SOCIAL_COLORS: Record<SocialPlatform, string> = {
  youtube: '#FF0000',
  facebook: '#1877F2',
  instagram: '#E4405F',
  x: '#000000',
  github: '#333333',
  discord: '#5865F2',
  tiktok: '#000000',
};

export const PROJECT_SECTIONS = [
  {
    id: 'ciszumods',
    title: 'CiszuMods',
    desc: 'Mods y plugins oficiales: DaVinci Plugins con Ciszu DRSV para Resolve y Fusion.',
    icon: 'sparkles',
    color: '#22d3ee',
  },
  {
    id: 'ciszugames',
    title: 'Ciszugames',
    desc: 'Videojuegos del ecosistema: MuzicMania activo, archivo de Roblox y CiszuCraft (Minecraft).',
    icon: 'gamepad',
    color: '#22d3ee',
  },
  {
    id: 'ciszugamens',
    title: 'Ciszugamens',
    desc: 'Servidor de la comunidad: Discord, WhatsApp y Telegram.',
    icon: 'gamepad-2',
    color: '#a855f7',
  },
  {
    id: 'ciszubot',
    title: 'CiszuBot',
    desc: 'Bot inteligente de Discord del ecosistema: moderación, música y más.',
    icon: 'bot',
    color: '#5865F2',
  },
  {
    id: 'ciszunetwork',
    title: 'Ciszu Network',
    desc: 'Compañía de innovación digital. Desarrollo web, infraestructura cloud y UI/UX.',
    icon: 'building',
    color: '#3a6bf0',
  },
  {
    id: 'ciszukoantony',
    title: 'Ciszuko Antony',
    desc: 'Proyecto artístico de youtuber y streamer. Contenido gaming, tech y música.',
    icon: 'user',
    color: '#4a7dff',
  },
];
