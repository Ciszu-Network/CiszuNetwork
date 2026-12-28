import { NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { issueEmailCode } from '@ciszunetwork/utils/mfa-server';
import { authenticate, adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const sendLimiter = createRateLimiter({ windowMs: 60 * 60_000, max: 6 });
const SITE = 'muzicmania';

interface EmailRow {
  id: string;
  site: string;
  value: string;
  verified_at: string | null;
  created_at: string;
}

/**
 * Correos de la cuenta: el principal (email de auth) y los adicionales
 * verificados o pendientes. Los códigos de verificación viven en la tabla
 * compartida `two_factor_codes` con namespace `muzicmania-email` (aislados
 * de los códigos de login 2FA).
 */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    const { data, error } = await admin
      .schema('internal')
      .from('account_identifiers')
      .select('id, site, kind, value, verified_at, created_at')
      .eq('user_id', user.userId)
      .eq('kind', 'email')
      .order('created_at', { ascending: true });
    if (error) throw error;

    const rows = (data ?? []) as EmailRow[];
    const emails = rows.map((row) => ({
      email: row.value,
      site: row.site,
      verified: Boolean(row.verified_at),
      primary: row.value.toLowerCase() === (user.email || '').toLowerCase(),
      createdAt: row.created_at,
    }));
    const primary = (user.email || '').trim().toLowerCase();
    if (primary && !emails.some((entry) => entry.email.toLowerCase() === primary)) {
      emails.unshift({ email: user.email as string, site: 'ciszu', verified: true, primary: true, createdAt: '' });
    }
    return NextResponse.json({ emails }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'emails_error' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!sendLimiter.allow(user.userId).allowed) {
    return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  }
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = (body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: 'invalid_email' }, { status: 400 });
  }
  if (email === (user.email || '').toLowerCase()) {
    return NextResponse.json({ error: 'primary_email' }, { status: 409 });
  }

  try {
    const admin = adminClient() as any;
    // El email no puede pertenecer a otra cuenta ya verificada.
    const { data: inUse } = await admin
      .schema('internal')
      .from('account_identifiers')
      .select('id')
      .eq('value_normalized', email)
      .not('user_id', 'eq', user.userId)
      .not('verified_at', 'is', null)
      .maybeSingle();
    if (inUse) {
      return NextResponse.json({ error: 'email_in_use' }, { status: 409 });
    }

    const { data: existing } = await admin
      .schema('internal')
      .from('account_identifiers')
      .select('id, verified_at')
      .eq('user_id', user.userId)
      .eq('kind', 'email')
      .eq('value_normalized', email)
      .maybeSingle();
    if (existing?.verified_at) {
      return NextResponse.json({ error: 'already_verified' }, { status: 409 });
    }

    // Código de un solo uso (namespace propio) y envío con el proveedor MFA.
    const sent = await issueEmailCode(user.userId, `${SITE}-email`, email);

    if (existing) {
      await admin
        .schema('internal')
        .from('account_identifiers')
        .update({ value: email })
        .eq('id', (existing as { id: string }).id);
    } else {
      await admin.schema('internal').from('account_identifiers').insert({
        user_id: user.userId,
        site: SITE,
        kind: 'email',
        value: email,
        value_normalized: email,
      });
    }

    return NextResponse.json({ success: true, sent: sent.sent }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'email_add_error' },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { email?: string };
  const email = (body.email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: 'invalid_email' }, { status: 400 });
  }
  if (email === (user.email || '').toLowerCase()) {
    return NextResponse.json({ error: 'primary_email' }, { status: 400 });
  }
  try {
    const admin = adminClient() as any;
    const { error } = await admin
      .schema('internal')
      .from('account_identifiers')
      .delete()
      .eq('user_id', user.userId)
      .eq('kind', 'email')
      .eq('value_normalized', email);
    if (error) throw error;
    return NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'email_delete_error' },
      { status: 500 },
    );
  }
}
