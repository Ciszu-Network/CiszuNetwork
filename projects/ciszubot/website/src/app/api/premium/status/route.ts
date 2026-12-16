import { NextResponse } from 'next/server';
import { getSessionUserId } from '@/lib/auth';
import { getCiszubotStatusPayload } from '@/lib/premium/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const userId = await getSessionUserId();
  const payload = await getCiszubotStatusPayload(userId);
  return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store' } });
}
