import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminDb, clientIp, isUuid, userFrom } from '../../support/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });
const schema = z.object({ targetId: z.string().uuid() });

export async function GET(req: NextRequest) {
  const user = await userFrom(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const targetId = req.nextUrl.searchParams.get('targetId') ?? '';
  if (!isUuid(targetId)) return NextResponse.json({ error: 'invalid_target' }, { status: 400 });
  const admin = adminDb();
  const { data } = await admin
    .schema('muzicmania')
    .from('user_relations')
    .select('id')
    .eq('user_id', user.userId)
    .eq('target_user_id', targetId)
    .eq('relation_type', 'block')
    .maybeSingle();
  return NextResponse.json({ blocked: Boolean(data) });
}

export async function POST(req: NextRequest) {
  return mutate(req, 'block');
}

export async function DELETE(req: NextRequest) {
  return mutate(req, 'unblock');
}

async function mutate(req: NextRequest, action: 'block' | 'unblock') {
  const user = await userFrom(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  if (!limiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body' }, { status: 400 });
  const targetId = parsed.data.targetId;
  if (targetId === user.userId) return NextResponse.json({ error: 'self_target' }, { status: 400 });

  const admin = adminDb();
  if (action === 'block' && await isBotAccount(admin, targetId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot oficiales no admiten interacciones.' }, { status: 403 });
  }
  if (action === 'block') {
    await admin.schema('muzicmania').from('user_relations').upsert({
      user_id: user.userId,
      target_user_id: targetId,
      relation_type: 'block',
      metadata: {},
    }, { onConflict: 'user_id,target_user_id,relation_type' });
  } else {
    await admin
      .schema('muzicmania')
      .from('user_relations')
      .delete()
      .eq('user_id', user.userId)
      .eq('target_user_id', targetId)
      .eq('relation_type', 'block');
  }
  return NextResponse.json({ ok: true, blocked: action === 'block' });
}
