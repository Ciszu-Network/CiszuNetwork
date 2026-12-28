import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { authenticate } from '../../auth/2fa/_lib';
import { ingestMuzicmaniaAnticheat } from '@/lib/anticheatServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const perUserLimiter = createRateLimiter({ windowMs: 60_000, max: 16 });

const bodySchema = z.object({
  trackId: z.string().trim().min(1).max(80),
  score: z.number().int().min(0).max(100_000_000),
  // Se aceptan fuera de rango a propósito: el anticheat debe VER la manipulación.
  accuracy: z.number().min(-1000).max(1000),
  maxCombo: z.number().int().min(0).max(10_000_000),
  difficulty: z.string().max(32).optional().nullable(),
  durationSeconds: z.number().int().min(0).max(86_400).optional(),
});

/**
 * Endpoint de compatibilidad / ingesta explícita. La vía principal actual es
 * `/api/scores/submit`, que evalúa el anticheat en servidor aunque el cliente
 * no llame a esta ruta. Aquí también se valida y se limita por IP y usuario.
 */
export async function POST(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ success: false, error: 'No autorizado.' }, { status: 401 });

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = limiter.allow(ip);
  if (!rl.allowed) {
    return NextResponse.json({ success: false, error: 'Demasiadas peticiones.' }, { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetInMs / 1000)) } });
  }
  const userRl = perUserLimiter.allow(`u:${user.userId}`);
  if (!userRl.allowed) {
    return NextResponse.json({ success: false, error: 'Demasiadas peticiones.' }, { status: 429, headers: { 'Retry-After': String(Math.ceil(userRl.resetInMs / 1000)) } });
  }

  const parsed = await parseJsonBody(req, bodySchema);
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: firstZodMessage(parsed.error) }, { status: 400 });
  }

  try {
    await ingestMuzicmaniaAnticheat({
      userId: user.userId,
      email: user.email,
      entry: parsed.data,
    });
    // El usuario NUNCA recibe el score ni las reglas (invisible).
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ success: false, error: err instanceof Error ? err.message : 'Error interno.' }, { status: 500 });
  }
}
