import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../../auth/2fa/_lib';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 40 });
const schema = z.object({
  claim_id: z.string().uuid().optional(),
  all: z.boolean().optional(),
}).refine((value) => Boolean(value.claim_id) || value.all === true, { message: 'claim_id_or_all_required' });

export async function POST(req: NextRequest, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return NextResponse.json({ error: 'invalid_user' }, { status: 400 });
  const user = await authenticate(req);
  if (!user || user.userId !== userId) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const admin = adminClient() as any;
  if (await isBotAccount(admin, userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no tienen logros.' }, { status: 403 });
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  try {
    if (parsed.data.all) {
      const { data, error } = await admin.schema('muzicmania').rpc('claim_all_achievement_rewards', { p_user_id: userId });
      if (error) throw new Error(error.message);
      return NextResponse.json({ success: true, result: data }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const { data, error } = await admin.schema('muzicmania').rpc('claim_achievement_reward', {
      p_user_id: userId,
      p_claim_id: parsed.data.claim_id,
    });
    if (error) {
      const message = String(error.message ?? '');
      if (message.includes('already_claimed')) return NextResponse.json({ error: 'already_claimed' }, { status: 409 });
      if (message.includes('claim_not_found')) return NextResponse.json({ error: 'claim_not_found' }, { status: 404 });
      throw new Error(message || 'claim_failed');
    }
    return NextResponse.json({ success: true, claim: data }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'claim_failed' }, { status: 500 });
  }
}
