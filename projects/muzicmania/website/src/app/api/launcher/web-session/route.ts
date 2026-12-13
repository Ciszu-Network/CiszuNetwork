import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { adminClient } from '../../auth/2fa/_lib';
import { launcherSecret, verifyLauncherToken } from '../_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Puente de sesión web para el launcher.
 *
 * El launcher ya autenticó al usuario y guarda un `launcher_token` firmado. Este
 * endpoint verifica ese token y devuelve una sesión de Supabase de un solo uso
 * para que el webview del juego arranque con la cuenta real, sin volver a pedir
 * credenciales. No se expone a peticiones sin el token del launcher.
 */
export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const secret = launcherSecret();
  if (!secret) return NextResponse.json({ error: 'launcher_secret_missing' }, { status: 501 });
  const userId = verifyLauncherToken(token, secret);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.json({ error: 'supabase_not_configured' }, { status: 501 });

  try {
    const admin = adminClient() as any;
    const { data: userData, error: userError } = await admin.auth.admin.getUserById(userId);
    const email = userData?.user?.email;
    if (userError || !email) return NextResponse.json({ error: 'user_not_found' }, { status: 404 });

    const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    const tokenHash = link?.properties?.hashed_token;
    if (linkError || !tokenHash) {
      return NextResponse.json({ error: 'session_link_failed' }, { status: 500 });
    }

    const auth = createClient(url, anon, { auth: { persistSession: false } });
    const { data: otp, error: otpError } = await auth.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
    if (otpError || !otp.session) {
      return NextResponse.json({ error: 'session_verify_failed' }, { status: 500 });
    }

    return NextResponse.json({ session: otp.session }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'session_bridge_failed' },
      { status: 500 },
    );
  }
}
