import { NextRequest, NextResponse } from 'next/server';
import { CHANGELOG_DATA } from '@/data/changelog';
import { mergeChangelogSources } from '@ciszunetwork/utils/changelog';

export const runtime = 'nodejs';
export const revalidate = 300;

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://obwzzmbvkrcscqwptlqo.supabase.co';
const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

interface GlobalRow {
  slug?: string;
  target?: string;
  published?: boolean;
  expires_at?: string | null;
  release_date?: string | null;
  [key: string]: unknown;
}

function targetsMuzicmania(row: GlobalRow) {
  const target = String(row.target || 'global');
  if (target === 'global') return true;
  return target.split(',').map((value) => value.trim()).includes('muzicmania');
}

function isLive(row: GlobalRow) {
  if (row.published === false) return false;
  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) return false;
  return true;
}

/**
 * Changelog público de MuzicMania: mezcla las entradas publicadas en vivo por
 * el devcon con las del código y devuelve las más recientes para el launcher.
 */
export async function GET(request: NextRequest) {
  const limit = Math.min(12, Math.max(1, Number(request.nextUrl.searchParams.get('limit') ?? '3') || 3));

  let published: GlobalRow[] = [];
  if (SUPABASE_ANON) {
    try {
      const response = await fetch(
        `${SUPABASE_URL}/rest/v1/global_changelogs?select=*&published=eq.true&order=release_date.desc&limit=200`,
        {
          headers: {
            apikey: SUPABASE_ANON,
            Authorization: `Bearer ${SUPABASE_ANON}`,
            'Accept-Profile': 'ciszunetwork',
          },
          next: { revalidate: 300 },
        },
      );
      if (response.ok) {
        const rows = (await response.json()) as GlobalRow[];
        published = (Array.isArray(rows) ? rows : []).filter((row) => isLive(row) && targetsMuzicmania(row));
      }
    } catch {
      // Sin red se devuelven las entradas estáticas del código.
    }
  }

  const merged = mergeChangelogSources(published as never[], CHANGELOG_DATA)
    .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))
    .slice(0, limit)
    .map((item) => ({
      id: item.id,
      version: item.version,
      code: item.code,
      title: item.title,
      description: item.description,
      date: item.date,
      types: item.types,
      likes: item.likes,
      details: item.details?.slice(0, 4) ?? [],
      href: `/changelog/${item.id}`,
    }));

  return NextResponse.json(
    { items: merged, source: published.length ? 'live' : 'static' },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
  );
}
