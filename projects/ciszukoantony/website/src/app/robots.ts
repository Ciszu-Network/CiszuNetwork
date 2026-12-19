import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/'] },
      { userAgent: 'Googlebot', allow: '/', disallow: ['/api/'] },
      { userAgent: 'bingbot', allow: '/', disallow: ['/api/'] },
      { userAgent: 'GPTBot', allow: ['/about', '/portfolio', '/curriculum', '/projects', '/certificates', '/documentation'] },
      { userAgent: ['AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'Bytespider', 'PetalBot', 'CCBot', 'Amazonbot', 'Applebot-Extended', 'meta-externalagent', 'ClaudeBot', 'cohere-ai', 'ImagesiftBot', 'DataForSeoBot'], disallow: '/' },
    ],
    sitemap: 'https://ciszukoantony.ciszuko-antony.workers.dev/sitemap.xml',
    host: 'https://ciszukoantony.ciszuko-antony.workers.dev',
  };
}