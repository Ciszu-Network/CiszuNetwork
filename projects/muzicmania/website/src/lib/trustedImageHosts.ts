/**
 * Hosts permitidos para banners/fotos por URL.
 * Solo imágenes servidas por plataformas conocidas y con HTTPS.
 */
export const TRUSTED_IMAGE_HOSTS = [
  'youtube.com',
  'youtu.be',
  'i.ytimg.com',
  'imgur.com',
  'i.imgur.com',
  'github.com',
  'raw.githubusercontent.com',
  'githubusercontent.com',
  'supabase.co',
  'discord.com',
  'discordapp.com',
  'cdn.discordapp.com',
  'media.discordapp.net',
  'x.com',
  'twitter.com',
  'pbs.twimg.com',
  'instagram.com',
  'cdninstagram.com',
  'tiktok.com',
  'twitch.tv',
  'static-cdn.jtvnw.net',
  'deviantart.com',
  'wixstatic.com',
  'cloudinary.com',
  'images.unsplash.com',
  'unsplash.com',
  'pexels.com',
  'imgix.net',
  'googleusercontent.com',
  'dropbox.com',
  'dmcdn.net',
  'tenor.com',
  'media.tenor.com',
  'giphy.com',
  'media.giphy.com',
] as const;

export function isTrustedImageUrl(value: string): boolean {
  if (!value.trim()) return true;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return TRUSTED_IMAGE_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}
