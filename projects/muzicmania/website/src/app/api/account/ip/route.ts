import { NextResponse } from 'next/server';
import { authenticate } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Devuelve la IP observada por el servidor para el dispositivo actual y la
 * ubicación aproximada derivada de las cabeceras geo de Vercel (país/región).
 * Nunca devuelve ciudad exacta ni coordenadas.
 */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'desconocida';
  const country = (request.headers.get('x-vercel-ip-country') || '').trim();
  const region = (request.headers.get('x-vercel-ip-country-region') || '').trim();
  const city = (request.headers.get('x-vercel-ip-city') || '').trim();
  return NextResponse.json(
    {
      ip,
      location: {
        country,
        region,
        city,
      },
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
