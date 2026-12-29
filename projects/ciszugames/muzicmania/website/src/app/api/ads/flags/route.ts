import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isMuzicStaff } from '@/lib/communityAlbums';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MANDATORY_AD_FLAGS = [
  'mandatory_ads',
  'ads_mandatory',
  'ads_required',
  'ads_obligatorios',
  'anuncios_obligatorios',
  'force_ads',
];

/**
 * Estado de visibilidad de anuncios para el cliente:
 *  - mandatoryAds: flag global `muzicmania.feature_flags` activada por staff
 *    desde su panel para forzar anuncios incluso a staff/premium.
 *  - staff: si la cuenta autenticada tiene rango staff en MuzicMania.
 */
export async function GET(req: NextRequest) {
  const user = await authenticate(req).catch(() => null);
  const admin = adminClient() as any;
  let mandatoryAds = false;
  try {
    const { data } = await admin
      .schema('muzicmania')
      .from('feature_flags')
      .select('feature,enabled')
      .in('feature', MANDATORY_AD_FLAGS);
    mandatoryAds = Array.isArray(data) && data.some((row: { enabled?: boolean }) => row.enabled === true);
  } catch {
    mandatoryAds = false;
  }
  let staff = false;
  if (user) {
    try {
      staff = await isMuzicStaff(admin, user.userId);
    } catch {
      staff = false;
    }
  }
  return NextResponse.json(
    { mandatoryAds, staff, loggedIn: Boolean(user) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
