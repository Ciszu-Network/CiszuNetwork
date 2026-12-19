import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/', '/dashboard'] },
      { userAgent: 'Googlebot', allow: '/', disallow: ['/api/', '/dashboard'] },
      { userAgent: 'bingbot', allow: '/', disallow: ['/api/', '/dashboard'] },
      { userAgent: 'GPTBot', allow: ['/commands', '/downloads', '/about', '/faq', '/documentation'] },
      { userAgent: ['AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'Bytespider', 'PetalBot', 'CCBot', 'Amazonbot', 'Applebot-Extended', 'meta-externalagent', 'ClaudeBot', 'cohere-ai', 'ImagesiftBot', 'DataForSeoBot'], disallow: '/' },
    ],
    sitemap: 'https://ciszubot.ciszuko-antony.workers.dev/sitemap.xml',
    host: 'https://ciszubot.ciszuko-antony.workers.dev',
  };
}