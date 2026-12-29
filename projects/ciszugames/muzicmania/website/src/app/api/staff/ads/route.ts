import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody } from '@ciszunetwork/utils';
import { adminClient, authenticate, verifyStaffElevation } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SITE = 'muzicmania';
const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'modder', 'staff']);
const FLAG = 'mandatory_ads';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const schema = z.object({
  enabled: z.boolean(),
  reason: z.string().trim().max(300).optional(),
});

async function requireStaff(req: Request) {
  const user = await authenticate(req);
  if (!user) return { error: NextResponse.json({ success: false, error: 'No autorizado.' }, { status: 401 }) };
  const admin = adminClient() as any;
  const { data } = await admin
    .schema('public')
    .from('user_roles')
    .select('role')
    .eq('user_id', user.userId)
    .eq('website', SITE)
    .maybeSingle();
  const role = String((data as { role?: string } | null)?.role || '').toLowerCase();
  if (!STAFF_ROLES.has(role)) {
    return { error: NextResponse.json({ success: false, error: 'Sin permisos de staff.' }, { status: 403 }) };
  }
  if (!verifyStaffElevation(user.userId, req.headers.get('x-staff-elevation'))) {
    return {
      error: NextResponse.json(
        {
          success: false,
          error: 'step_up_required',
          message: 'Necesitas una sesión step-up: genera una clave ELEV- en la devcon y verifícala en Configuración.',
        },
        { status: 401 },
      ),
    };
  }
  return { user, admin, role };
}

async function readMandatoryAds(admin: any) {
  const { data } = await admin
    .schema('muzicmania')
    .from('feature_flags')
    .select('enabled,reason,updated_at,updated_by')
    .eq('feature', FLAG)
    .maybeSingle();
  return data as { enabled?: boolean; reason?: string | null; updated_at?: string | null; updated_by?: string | null } | null;
}

export async function GET(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const auth = await requireStaff(req);
  if ('error' in auth) return auth.error;
  const row = await readMandatoryAds(auth.admin);
  return NextResponse.json(
    {
      success: true,
      mandatoryAds: Boolean(row?.enabled),
      reason: row?.reason ?? '',
      updatedAt: row?.updated_at ?? null,
      updatedBy: row?.updated_by ?? null,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const auth = await requireStaff(req);
  if ('error' in auth) return auth.error;
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ success: false, error: 'invalid_body' }, { status: 400 });
  try {
    const { error } = await auth.admin
      .schema('muzicmania')
      .from('feature_flags')
      .upsert(
        {
          feature: FLAG,
          enabled: parsed.data.enabled,
          reason: parsed.data.reason || (parsed.data.enabled ? 'Anuncios obligatorios activados por staff' : 'Anuncios obligatorios desactivados por staff'),
          updated_at: new Date().toISOString(),
          updated_by: `staff:${auth.user.email ?? auth.user.userId}`,
        },
        { onConflict: 'feature' },
      );
    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true, mandatoryAds: parsed.data.enabled }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Error interno.' },
      { status: 500 },
    );
  }
}
