import { NextRequest, NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth';
import { adminClient } from '@/app/api/auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const discordId = await getSessionUserId();
  if (!discordId) return NextResponse.json({ error: 'no_auth' }, { status: 401 });
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ error: 'invalid_order_id' }, { status: 400 });
  const admin = adminClient() as any;
  const { data, error } = await admin
    .schema('pagos')
    .from('premium_orders')
    .select('id,status,plan_id,billing_cycle,amount_cents,currency,checkout_url,created_at,updated_at,fulfilled_at')
    .eq('id', id)
    .eq('website', 'ciszubot')
    .eq('user_ref', discordId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ order: data }, { headers: { 'Cache-Control': 'no-store' } });
}
