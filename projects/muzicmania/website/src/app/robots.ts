export default function robots() {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/api/'] },
      { userAgent: 'Googlebot', allow: '/', disallow: ['/api/'] },
      { userAgent: 'bingbot', allow: '/', disallow: ['/api/'] },
      { userAgent: 'GPTBot', allow: ['/about', '/library', '/play', '/documentation', '/faq'] },
      { userAgent: ['AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'Bytespider', 'PetalBot', 'CCBot', 'Amazonbot', 'Applebot-Extended', 'meta-externalagent', 'ClaudeBot', 'cohere-ai', 'ImagesiftBot', 'DataForSeoBot'], disallow: '/' },
    ],
    sitemap: 'https://muzicmania.ciszuko-antony.workers.dev/sitemap.xml',
    host: 'https://muzicmania.ciszuko-antony.workers.dev',
  };
}