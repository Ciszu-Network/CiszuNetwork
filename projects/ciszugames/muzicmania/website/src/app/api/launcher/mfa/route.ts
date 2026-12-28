import { mfaVerify } from '@ciszunetwork/utils/mfa-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Verificación de capa 2 del launcher (TOTP, email, SMS o recovery). */
export const POST = mfaVerify('muzicmania');
