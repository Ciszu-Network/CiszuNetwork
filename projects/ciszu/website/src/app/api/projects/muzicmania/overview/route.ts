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
  try {
    const res = await fetch(`${siteWorkerOrigin('muzicmania')}/api/public/overview`, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      ok?: boolean;
      tracks?: unknown[];
      albums?: unknown[];
      leaderboard?: unknown[];
    };
    if (!data || !Array.isArray(data.tracks) || !Array.isArray(data.albums) || !Array.isArray(data.leaderboard)) {
      throw new Error('overview inválido');
    }
    cached = { at: Date.now(), data };
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
    });
  } catch {
    return NextResponse.json({ error: 'overview_unavailable' }, { status: 502 });
  }
}
