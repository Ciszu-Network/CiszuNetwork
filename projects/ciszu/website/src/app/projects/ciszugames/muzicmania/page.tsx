import MuzicManiaContent from './MuzicManiaContent';
import type { MuzicmaniaOverview } from './types';
import { siteWorkerOrigin } from '@ciszunetwork/utils/site-routing';

export const dynamic = 'force-dynamic';

type CachedOverview = { at: number; data: MuzicmaniaOverview | null };
let cachedOverview: CachedOverview | null = null;
const CACHE_TTL_MS = 30_000;

async function fetchOverview(): Promise<MuzicmaniaOverview | null> {
  if (cachedOverview && Date.now() - cachedOverview.at < CACHE_TTL_MS) {
    return cachedOverview.data;
  }
  const url = `${siteWorkerOrigin('muzicmania')}/api/public/overview`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, {
      headers: { accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as MuzicmaniaOverview;
    if (!data || !Array.isArray(data.tracks) || !Array.isArray(data.albums) || !Array.isArray(data.leaderboard)) {
      throw new Error('overview inválido');
    }
    cachedOverview = { at: Date.now(), data };
    return data;
  } catch {
    cachedOverview = { at: Date.now(), data: null };
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function MuzicManiaPage() {
  const overview = await fetchOverview();
  return <MuzicManiaContent overview={overview} />;
}
