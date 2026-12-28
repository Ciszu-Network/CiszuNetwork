import { NextResponse } from 'next/server';
import { siteWorkerOrigin } from '@ciszunetwork/utils/site-routing';

export const dynamic = 'force-dynamic';

let cached: { at: number; data: unknown } | null = null;
const CACHE_TTL_MS = 30_000;

/**
 * Proxy same-origin para la ficha de MuzicMania en CiszuNetwork: consulta la
 * API pública real del Worker de MuzicMania y cachea 30 s en el isolate.
 */
export async function GET() {
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return NextResponse.json(cached.data, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  }
  const candidates = [
    'https://muzicmania.ciszu.run.place/api/public/overview',
    `${siteWorkerOrigin('muzicmania')}/api/public/overview`,
  ];
  const errors: string[] = [];
  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: { accept: 'application/json' },
        cache: 'no-store',
        redirect: 'manual',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      const data = (await res.json()) as {
        ok?: boolean;
        tracks?: unknown[];
        albums?: unknown[];
        leaderboard?: unknown[];
      };
      if (!data || !Array.isArray(data.tracks) || !Array.isArray(data.albums) || !Array.isArray(data.leaderboard)) {
        throw new Error(`overview inválido ${url}`);
      }
      cached = { at: Date.now(), data };
      return NextResponse.json(data, {
        headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
      });
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }
  return NextResponse.json({ error: 'overview_unavailable', detail: errors.join(' | ') }, { status: 502 });
}
