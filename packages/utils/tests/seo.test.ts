import { describe, expect, it } from 'vitest';
import { buildSeoMetadata, withPageOpenGraph } from '../src/seo';

type OgResult = {
  openGraph: {
    url?: string;
    title?: string;
    description?: string;
    siteName?: string;
    locale?: string;
    type?: string;
    images?: Array<Record<string, unknown>>;
  };
};

describe('withPageOpenGraph', () => {
  it('resuelve og:url contra el host canónico desde un canonical relativo', () => {
    const meta = withPageOpenGraph(
      {
        title: 'Ciszu Network | ABOUT',
        description: 'Descripción de about.',
        alternates: { canonical: '/about' },
      },
      { site: 'ciszunetwork', siteName: 'Ciszu Network' },
    ) as unknown as OgResult;
    expect(meta.openGraph.url).toBe('https://www.ciszu.run.place/about');
    expect(meta.openGraph.title).toBe('Ciszu Network | ABOUT');
    expect(meta.openGraph.description).toBe('Descripción de about.');
    expect(meta.openGraph.siteName).toBe('Ciszu Network');
    expect(meta.openGraph.locale).toBe('es_ES');
    expect(meta.openGraph.images?.length).toBe(1);
  });

  it('conserva openGraph existente (imagen propia) y canonical absoluto', () => {
    const meta = withPageOpenGraph(
      {
        title: 'Servicio | Ciszu Network',
        description: 'Servicio.',
        alternates: { canonical: 'https://www.ciszu.run.place/services/minecraft' },
        openGraph: {
          title: 'Servicio OG',
          description: 'Desc OG',
          type: 'article',
          images: [{ url: 'https://cdn.example/flyer.webp', width: 1080, height: 1350 }],
        },
      },
      { site: 'ciszunetwork', siteName: 'Ciszu Network' },
    ) as OgResult;
    expect(meta.openGraph.url).toBe('https://www.ciszu.run.place/services/minecraft');
    expect(meta.openGraph.title).toBe('Servicio OG');
    expect(meta.openGraph.description).toBe('Desc OG');
    expect(meta.openGraph.type).toBe('article');
    expect(meta.openGraph.images?.[0]?.url).toBe('https://cdn.example/flyer.webp');
  });

  it('sin canonical usa la raíz del sitio y no rompe con metadata base', () => {
    const meta = withPageOpenGraph(
      { title: 'CiszuBot', description: 'Bot.' },
      { site: 'ciszubot', siteName: 'CiszuBot' },
    ) as unknown as OgResult;
    expect(meta.openGraph.url).toBe('https://bot.ciszu.run.place/');
  });

  it('buildSeoMetadata sigue emitiendo canonical y OG coherentes', () => {
    const meta = buildSeoMetadata({
      title: 'Home',
      description: 'Home desc.',
      url: 'https://antony.ciszu.run.place/',
      siteName: 'Ciszuko Antony',
    });
    expect(meta.alternates?.canonical).toBe('https://antony.ciszu.run.place/');
    expect(meta.openGraph?.url).toBe('https://antony.ciszu.run.place/');
  });
});
