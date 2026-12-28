import { NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { verifyEmailCode } from '@ciszunetwork/utils/mfa-server';
import { authenticate, adminClient } from '../../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SITE = 'muzicmania';
const verifyLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 10 });

/** Verifica un correo adicional con el código C-XXX XXX recibido. */
export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!verifyLimiter.allow(user.userId).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const body = (await request.json().catch(() => ({}))) as { email?: string; code?: string };
  const email = (body.email ?? '').trim().toLowerCase();
  const code = (body.code ?? '').trim();
  if (!email || code.length < 6) {
    return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
  }

  try {
    const admin = adminClient() as any;
    const { data: row } = await admin
      .schema('internal')
      .from('account_identifiers')
      .select('id, verified_at')
      .eq('user_id', user.userId)
      .eq('kind', 'email')
      .eq('value_normalized', email)
      .maybeSingle();
    if (!row) {
      return NextResponse.json({ error: 'email_not_found' }, { status: 404 });
    }
    if (row?.verified_at) {
      return NextResponse.json({ error: 'already_verified' }, { status: 409 });
    }

    const valid = await verifyEmailCode(user.userId, `${SITE}-email`, code);
    if (!valid) {
      return NextResponse.json({ error: 'invalid_code' }, { status: 400 });
    }

    const { error } = await admin
      .schema('internal')
      .from('account_identifiers')
      .update({ verified_at: new Date().toISOString() })
      .eq('id', (row as { id: string }).id);
    if (error) throw error;

    return NextResponse.json({ success: true, verified: email }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'email_verify_error' },
      { status: 500 },
    );
  }
}
