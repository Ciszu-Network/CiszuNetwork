import { NextResponse } from 'next/server';
import { authenticate, adminClient } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Vínculos OAuth del usuario (Google/GitHub) registrados por el proxy. */
export async function GET(request: Request) {
  const user = await authenticate(request);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  try {
    const admin = adminClient() as any;
    const { data } = await admin
      .schema('internal')
      .from('account_identifiers')
      .select('kind, verified_at')
      .eq('user_id', user.userId);
    const providers = Array.from(
      new Set(
        ((data ?? []) as Array<{ kind?: string; verified_at?: string | null }>)
          .filter((row) => row.verified_at && (row.kind === 'google' || row.kind === 'github'))
          .map((row) => String(row.kind)),
      ),
    );
    return NextResponse.json({ providers }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { providers: [], error: error instanceof Error ? error.message : 'identities_error' },
      { status: 200 },
    );
  }
}
