import { NextResponse } from 'next/server';
import { authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Devuelve la IP observada por el servidor para el dispositivo actual. */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'desconocida';
  return NextResponse.json({ ip }, { headers: { 'Cache-Control': 'no-store' } });
}
