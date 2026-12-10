import { NextResponse } from 'next/server';
import { serviceChangePassword } from '@ciszunetwork/utils/service-auth';
import { adminClient, authenticate } from '../../2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as {
    currentPassword?: string;
    newPassword?: string;
  };
  const result = await serviceChangePassword(adminClient() as any, 'ciszukoantony', {
    userId: user.userId,
    email: user.email,
    currentPassword: body?.currentPassword,
    newPassword: String(body?.newPassword || ''),
  });
  return NextResponse.json(result.body, { status: result.status });
}
