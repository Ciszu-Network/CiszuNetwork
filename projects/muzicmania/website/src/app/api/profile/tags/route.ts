import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Etiquetas públicas que se muestran en el perfil (solo etiquetas seguras). */
const PUBLIC_TAGS: Record<string, { label: string; description: string }> = {
  cc: {
    label: 'Creator Content (CC)',
    description: 'Cuenta validada con código de creador de contenido (CC).',
  },
  official: {
    label: 'Cuenta oficial',
    description: 'Cuenta oficial verificada del ecosistema Ciszu Network.',
  },
  anticheat: {
    label: 'Anticheat',
    description: 'Cuenta bot del sistema anticheat.',
  },
  automod: {
    label: 'Automod',
    description: 'Cuenta bot de moderación automática.',
  },
};

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ success: false, error: 'rate_limited' }, { status: 429 });
  }
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  if (!UUID_RE.test(userId)) {
    return NextResponse.json({ success: false, error: 'invalid_user' }, { status: 400 });
  }
  try {
    const admin = adminClient() as any;
    const { data, error } = await admin
      .schema('public')
      .from('account_tags')
      .select('tag, created_at')
      .eq('user_id', userId);
    if (error) {
      return NextResponse.json({ success: false, error: 'tags_load_failed' }, { status: 500 });
    }
    const seen = new Set<string>();
    const tags: Array<{ tag: string; label: string; description: string; created_at?: string }> = [];
    for (const raw of (Array.isArray(data) ? data : []) as Array<{ tag?: string; created_at?: string }>) {
      const key = String(raw.tag || '').trim().toLowerCase();
      if (!key || seen.has(key) || !PUBLIC_TAGS[key]) continue;
      seen.add(key);
      tags.push({ tag: key, ...PUBLIC_TAGS[key], created_at: raw.created_at });
    }
    return NextResponse.json(
      { success: true, tags },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=1200' } },
    );
  } catch {
    return NextResponse.json({ success: false, error: 'tags_load_failed' }, { status: 500 });
  }
}
