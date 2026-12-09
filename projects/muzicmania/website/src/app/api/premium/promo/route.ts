import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { checkBotId } from 'botid/server';
import { adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 20 });

/**
 * Valida un promocode de planes Premium (VIP/Empresarial) sin consumirlo.
 * El consumo ocurre cuando el checkout registre el pago; aquí solo se
 * devuelve el descuento para mostrarlo en los planes.
 */
export async function GET(request: NextRequest) {
  try {
    const verification = await checkBotId();
    if (verification.isBot) {
      return NextResponse.json({ valid: false, error: 'bot_detected' }, { status: 403 });
    }
  } catch {
    // El rate limit actúa como segunda barrera.
  }

  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) {
    return NextResponse.json({ valid: false, error: 'rate_limited' }, { status: 429 });
  }

  const code = (request.nextUrl.searchParams.get('code') ?? '').trim().toUpperCase();
  if (code.length < 3 || code.length > 32) {
    return NextResponse.json({ valid: false, error: 'invalid_code' }, { status: 400 });
  }

  try {
    const admin = adminClient() as any;
    const { data } = await admin
      .schema('muzicmania')
      .from('premium_promos')
      .select('plan, discount_percent, max_uses, used_count, expires_at, active')
      .eq('code', code)
      .maybeSingle();

    const row = data as {
      plan?: string;
      discount_percent?: number;
      max_uses?: number;
      used_count?: number;
      expires_at?: string | null;
      active?: boolean;
    } | null;

    if (!row || !row.active) {
      return NextResponse.json({ valid: false, error: 'not_found' }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (row.expires_at && Date.parse(row.expires_at) <= Date.now()) {
      return NextResponse.json({ valid: false, error: 'expired' }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (Number(row.used_count) >= Number(row.max_uses)) {
      return NextResponse.json({ valid: false, error: 'exhausted' }, { headers: { 'Cache-Control': 'no-store' } });
    }

    return NextResponse.json(
      {
        valid: true,
        code,
        plan: row.plan,
        discountPercent: row.discount_percent,
        expiresAt: row.expires_at,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    return NextResponse.json(
      { valid: false, error: error instanceof Error ? error.message : 'promo_error' },
      { status: 500 },
    );
  }
}
