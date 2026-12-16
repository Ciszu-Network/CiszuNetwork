import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminClient, authenticate, verifyStaffElevation } from '../../auth/2fa/_lib';
import { getCiszubotStatusPayload } from '@/lib/premium/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SITE = 'ciszubot';
const RANK: Record<string, number> = { owner: 100, admin: 50, mod: 30, bot: 30 };
const ALLOWED_PLANS = new Set(['gold', 'diamond', 'platinum', 'lifetime']);
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const actionSchema = z.object({
  userId: z.string().trim().min(1).max(100),
  action: z.enum([
    'grant_plan',
    'clear_grant',
    'disable_premium',
    'enable_premium',
    'disable_trial',
    'enable_trial',
    'set_beta',
  ]),
  plan: z.string().trim().max(32).optional(),
  enabled: z.boolean().optional(),
  reason: z.string().trim().max(300).optional(),
});

async function requireStaff(request: NextRequest) {
  const user = await authenticate(request);
  if (!user) return { error: NextResponse.json({ success: false, error: 'No autorizado.' }, { status: 401 }) };
  const admin = adminClient() as any;
  const actorRows = await admin
    .schema('public')
    .from('user_roles')
    .select('role')
    .eq('user_id', user.userId)
    .eq('website', SITE)
    .maybeSingle();
  const role = (actorRows.data as { role?: string } | null)?.role ?? '';
  const rank = RANK[role] ?? 0;
  if (rank < 30) {
    return { error: NextResponse.json({ success: false, error: 'Sin permisos de staff.' }, { status: 403 }) };
  }
  if (!verifyStaffElevation(user.userId, request.headers.get('x-staff-elevation'))) {
    return {
      error: NextResponse.json(
        {
          success: false,
          error: 'step_up_required',
          message: 'Necesitas una sesión step-up: genera una clave en la devcon y verifícala en Configuración.',
        },
        { status: 401 },
      ),
    };
  }
  return { user, admin, role, rank };
}

async function readControls(admin: any, userId: string) {
  const { data } = await admin
    .schema('pagos')
    .from('premium_staff_controls')
    .select('trial_disabled,premium_blocked,granted_plan,granted_by,granted_at,updated_at')
    .eq('website', SITE)
    .eq('user_ref', userId)
    .maybeSingle();
  return (data ?? null) as {
    trial_disabled?: boolean;
    premium_blocked?: boolean;
    granted_plan?: string | null;
    granted_by?: string | null;
    granted_at?: string | null;
    updated_at?: string | null;
  } | null;
}

async function writeControls(admin: any, userId: string, patch: Record<string, unknown>, actorEmail: string) {
  const existing = await readControls(admin, userId);
  const nowIso = new Date().toISOString();
  const merged = {
    website: SITE,
    user_ref: userId,
    trial_disabled: Boolean(existing?.trial_disabled),
    premium_blocked: Boolean(existing?.premium_blocked),
    granted_plan: existing?.granted_plan ?? null,
    granted_by: existing?.granted_by ?? null,
    granted_at: existing?.granted_at ?? null,
    ...patch,
    updated_at: nowIso,
  };
  if ('granted_plan' in patch && patch.granted_plan) {
    merged.granted_by = `staff:${actorEmail}`;
    merged.granted_at = nowIso;
  }
  if ('granted_plan' in patch && !patch.granted_plan) {
    merged.granted_by = null;
    merged.granted_at = null;
  }
  const { error } = await admin
    .schema('pagos')
    .from('premium_staff_controls')
    .upsert(merged, { onConflict: 'website,user_ref' });
  if (error) throw new Error(error.message);
}

export async function GET(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const auth = await requireStaff(request);
  if (auth.error) return auth.error;
  const userId = (request.nextUrl.searchParams.get('userId') ?? '').trim();
  if (!userId) return NextResponse.json({ success: false, error: 'Falta userId (Discord ID).' }, { status: 400 });
  const payload = await getCiszubotStatusPayload(userId);
  return NextResponse.json(
    {
      success: true,
      site: SITE,
      plans: ['gold', 'diamond', 'platinum', 'lifetime'],
      payload,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const auth = await requireStaff(request);
  if (auth.error) return auth.error;
  const { user, admin, role, rank } = auth;

  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ success: false, error: 'Acción inválida.' }, { status: 400 });
  }
  const { userId, action, plan, enabled, reason } = parsed.data;
  if (action === 'set_beta' && rank < 50) {
    return NextResponse.json({ success: false, error: 'Cambiar la beta global requiere admin+.' }, { status: 403 });
  }

  const patch: Record<string, unknown> = {};
  if (action === 'grant_plan') {
    if (!plan || !ALLOWED_PLANS.has(plan)) {
      return NextResponse.json({ success: false, error: 'Plan inválido para CiszuBot (gold/diamond/platinum/lifetime).' }, { status: 400 });
    }
    patch.granted_plan = plan;
    patch.premium_blocked = false;
  } else if (action === 'clear_grant') {
    patch.granted_plan = null;
  } else if (action === 'disable_premium') {
    patch.premium_blocked = true;
  } else if (action === 'enable_premium') {
    patch.premium_blocked = false;
  } else if (action === 'disable_trial') {
    patch.trial_disabled = true;
  } else if (action === 'enable_trial') {
    patch.trial_disabled = false;
  }

  try {
    if (action === 'set_beta') {
      if (typeof enabled !== 'boolean') {
        return NextResponse.json({ success: false, error: 'Falta enabled.' }, { status: 400 });
      }
      const { error } = await admin
        .schema('ciszubot')
        .from('feature_flags')
        .upsert(
          {
            feature: 'premium_beta',
            enabled,
            reason: reason || (enabled ? 'Beta Premium activada por staff' : 'Beta Premium desactivada por staff'),
            updated_at: new Date().toISOString(),
            updated_by: `staff:${user.email}`,
          },
          { onConflict: 'feature' },
        );
      if (error) throw new Error(error.message);
    } else {
      await writeControls(admin, userId, patch, user.email);
    }

    await admin.schema('pagos').from('premium_staff_audit').insert({
      website: SITE,
      target_ref: userId,
      actor: `staff:${user.email}`,
      actor_role: role,
      action,
      details: { plan: plan ?? null, enabled: enabled ?? null, reason: reason ?? null },
    });

    const payload = await getCiszubotStatusPayload(userId);
    return NextResponse.json({ success: true, site: SITE, payload }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Error interno.' },
      { status: 500 },
    );
  }
}
