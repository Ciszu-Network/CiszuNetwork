import { getSiteHostLabel, getSiteUrl } from '../services/siteLinks';

/**
 * Enlaces oficiales. Las URLs de las webs del ecosistema se resuelven en
 * tiempo real desde el routing multi-PaaS (`siteLinks`): respetan el modo
 * manual/dynamic, proveedores habilitados y salud, y cambian de host sin
 * tocar el código (p. ej. Vercel 402 -> Cloudflare/fachada).
 */
export const LINKS = {
  get website() { return getSiteUrl('ciszubot'); },
  get websiteLabel() { return getSiteHostLabel('ciszubot'); },
  get network() { return getSiteUrl('ciszunetwork'); },
  get networkLabel() { return getSiteHostLabel('ciszunetwork'); },
  get antony() { return getSiteUrl('ciszukoantony'); },
  get antonyLabel() { return getSiteHostLabel('ciszukoantony'); },
  get muzicmania() { return getSiteUrl('muzicmania'); },
  get muzicmaniaLabel() { return getSiteHostLabel('muzicmania'); },
  invite: 'https://discord.com/oauth2/authorize?client_id=1395532235872141312&permissions=8&scope=bot%20applications.commands',
  discordServer: 'https://discord.gg/W3kMtMMj6E',
  discordServerLabel: 'discord.gg/W3kMtMMj6E',
  github: 'https://github.com/Ciszu-Network',
  youtube: 'https://www.youtube.com/@CiszuNetwork',
  x: 'https://x.com/CiszuNetwork',
  instagram: 'https://www.instagram.com/ciszunetwork/',
  facebook: 'https://www.facebook.com/profile.php?id=61572023767657',
  tiktok: 'https://www.tiktok.com/@ciszunetwork',
  twitch: 'https://www.twitch.tv/ciszukoantony_',
  linkedin: 'https://linkedin.com/in/ciszukoantony',
  spotify: 'https://open.spotify.com/user/317nxlvcrrlwfxjogyirixsqjmfi',
  soundcloud: 'https://soundcloud.com/ciszukoantony',
  get portfolio() { return getSiteUrl('ciszukoantony'); },
  get curriculum() { return getSiteUrl('ciszukoantony', '/curriculum'); },
  topggBot: 'https://top.gg/bot/1395532235872141312',
  topggBotVote: 'https://top.gg/bot/1395532235872141312/vote',
  topggServer: 'https://top.gg/es/discord/servers/871620279188504576',
  discordBotListBot: 'https://discordbotlist.com/bots/ciszubot',
  discordBotListServer: 'https://discordbotlist.com/servers/ciszugamens',
  disboardServer: 'https://disboard.org/es/server/1215544133142450187',
  patreon: 'https://www.patreon.com/cw/ciszukoantony',
  koFi: 'https://ko-fi.com/ciszukoantony',
  buyMeACoffee: 'https://buymeacoffee.com/ciszukoantony',
} as const;

export const BOT_COLORS = {
  primary: '#4f46e5',
  secondary: '#8b5cf6',
  success: '#22c55e',
  danger: '#ef4444',
} as const;

export const BOT_FOOTER = (tag: string, iconURL?: string | null) => ({
  text: `CiszuBot • ${tag} • ${getSiteHostLabel('ciszubot')}`,
  iconURL: iconURL ?? undefined,
});

/**
 * Assets de marca en el CDN (ciszu-cdn) para embeds del bot: isotipo (icono),
 * logotipo (wordmark) y banner. Rutas espejo 1:1 del repo.
 */
const CDN_BASE = 'https://obwzzmbvkrcscqwptlqo.supabase.co/storage/v1/object/public/ciszu-cdn';
export const BOT_ASSETS = {
  isotype: `${CDN_BASE}/projects/ciszubot/content/logos/images/not-outline/isotype/color/ciszubot_logo_isotipo_color.png`,
  wordmark: `${CDN_BASE}/projects/ciszubot/content/logos/images/not-outline/logotype/color/ciszubot_logotipo_outline_color.png`,
  banner: `${CDN_BASE}/projects/ciszubot/content/banners/banner.png`,
} as const;
