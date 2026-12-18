import { createRateLimiter } from './rateLimit';

const WEBSITES = new Set(['ciszunetwork', 'ciszubot', 'ciszukoantony', 'muzicmania']);
const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });

interface VoteRow {
  voter_key?: string | null;
}

function supabaseConfig(): { url: string; key: string } | null {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return { url, key };
}

function json(body: Record<string, unknown>, status = 200, cache = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': cache },
  });
}

function normalizePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  let path = raw.trim().split(/[?#]/)[0];
  if (!path.startsWith('/')) return null;
  if (path.length > 1 && path.endsWith('/')) path = path.replace(/\/+$/, '');
  if (path.length < 1 || path.length > 200) return null;
  if (!/^\/[A-Za-z0-9 _\-/.]*$/.test(path)) return null;
  return path;
}

function normalizeVoter(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const voter = raw.trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(voter)) return null;
  return voter;
}

function ipOf(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

async function listVotes(
  config: { url: string; key: string },
  website: string,
  path: string,
): Promise<VoteRow[] | null> {
  try {
    const res = await fetch(
      `${config.url}/rest/v1/page_feedback_votes?select=voter_key&website=eq.${encodeURIComponent(website)}&page_path=eq.${encodeURIComponent(path)}`,
      {
        headers: {
          apikey: config.key,
          Authorization: `Bearer ${config.key}`,
          'Accept-Profile': 'public',
        },
        cache: 'no-store',
      },
    );
    if (!res.ok) return null;
    const rows = (await res.json().catch(() => [])) as VoteRow[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return null;
  }
}

/**
 * Cuenta votos con `Prefer: count=exact` (sin descargar todos los voter_key) y
 * comprueba el voto propio con una consulta filtrada de 1 fila.
 */
async function voteSummary(
  config: { url: string; key: string },
  website: string,
  path: string,
  voter: string | null,
): Promise<{ count: number; liked: boolean } | null> {
  const base = `${config.url}/rest/v1/page_feedback_votes`;
  const headers = {
    apikey: config.key,
    Authorization: `Bearer ${config.key}`,
    'Accept-Profile': 'public',
  };
  const scope = `website=eq.${encodeURIComponent(website)}&page_path=eq.${encodeURIComponent(path)}`;
  try {
    const countRes = await fetch(`${base}?select=voter_key&${scope}&limit=1`, {
      headers: { ...headers, Prefer: 'count=exact' },
      cache: 'no-store',
    });
    if (!countRes.ok) return null;
    const total = Number((countRes.headers.get('content-range') || '').split('/')[1]);
    let liked = false;
    if (voter) {
      const mineRes = await fetch(
        `${base}?select=voter_key&${scope}&voter_key=eq.${encodeURIComponent(voter)}&limit=1`,
        { headers, cache: 'no-store' },
      );
      if (mineRes.ok) {
        const rows = (await mineRes.json().catch(() => [])) as VoteRow[];
        liked = Array.isArray(rows) && rows.length > 0;
      }
    }
    if (Number.isFinite(total)) return { count: total, liked };
    // Fallback por si PostgREST no devuelve Content-Range.
    const rows = await listVotes(config, website, path);
    if (!rows) return null;
    return { count: rows.length, liked: voter ? rows.some((row) => row.voter_key === voter) : false };
  } catch {
    return null;
  }
}

/** GET /api/page-feedback?path=/about&voter=<voter_key> */
export function pageFeedbackGet(website: string) {
  if (!WEBSITES.has(website)) throw new Error(`website inválido: ${website}`);
  return async function GET(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = normalizePath(url.searchParams.get('path'));
    if (!path) return json({ success: false, error: 'invalid_path' }, 400);
    const voter = normalizeVoter(url.searchParams.get('voter'));

    const config = supabaseConfig();
    if (!config) return json({ success: true, count: 0, liked: false });
    const cache = voter ? 'private, no-store' : 'public, s-maxage=60, stale-while-revalidate=300';

    const summary = await voteSummary(config, website, path, voter);
    if (!summary) return json({ success: true, count: 0, liked: false }, 200, cache);
    return json({ success: true, count: summary.count, liked: summary.liked }, 200, cache);
  };
}

/** POST /api/page-feedback { path, voter_key, action?: 'like' | 'unlike' } */
export function pageFeedbackPost(website: string) {
  if (!WEBSITES.has(website)) throw new Error(`website inválido: ${website}`);
  return async function POST(request: Request): Promise<Response> {
    if (!limiter.allow(ipOf(request)).allowed) {
      return json({ success: false, error: 'rate_limited' }, 429);
    }

    const body = (await request.json().catch(() => null)) as
      | { path?: unknown; voter_key?: unknown; action?: unknown; liked?: unknown }
      | null;
    const path = normalizePath(body?.path);
    const voter = normalizeVoter(body?.voter_key);
    if (!path || !voter) return json({ success: false, error: 'invalid_body' }, 400);

    const action = typeof body?.action === 'string' ? body.action : '';
    const like = action === 'unlike' || body?.liked === false ? false : true;

    const config = supabaseConfig();
    if (!config) return json({ success: false, error: 'not_configured' }, 503);

    const baseHeaders = {
      apikey: config.key,
      Authorization: `Bearer ${config.key}`,
      'Accept-Profile': 'public',
      'Content-Profile': 'public',
    };

    try {
      if (like) {
        await fetch(`${config.url}/rest/v1/page_feedback_votes`, {
          method: 'POST',
          headers: {
            ...baseHeaders,
            'Content-Type': 'application/json',
            Prefer: 'resolution=ignore-duplicates,return=minimal',
          },
          body: JSON.stringify({ website, page_path: path, voter_key: voter }),
        });
      } else {
        await fetch(
          `${config.url}/rest/v1/page_feedback_votes?website=eq.${encodeURIComponent(website)}&page_path=eq.${encodeURIComponent(path)}&voter_key=eq.${encodeURIComponent(voter)}`,
          {
            method: 'DELETE',
            headers: { ...baseHeaders, Prefer: 'return=minimal' },
          },
        );
      }

      const summary = await voteSummary(config, website, path, voter);
      const count = summary?.count ?? 0;
      const liked = summary ? summary.liked : like;
      return json({ success: true, count, liked });
    } catch {
      return json({ success: false, error: 'feedback_unavailable' }, 500);
    }
  };
}
