import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { generateShareQrSvg } from '@ciszunetwork/utils/share-qr';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 90 });

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const text = (req.nextUrl.searchParams.get('text') || '').trim().slice(0, 1500);
  if (!text || !/^https?:\/\//i.test(text)) return NextResponse.json({ error: 'invalid_url' }, { status: 400 });
  try {
    const svg = await generateShareQrSvg(text, Number(req.nextUrl.searchParams.get('size') ?? 240));
    return NextResponse.json({ svg }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
  } catch {
    return NextResponse.json({ error: 'qr_failed' }, { status: 500 });
  }
}
