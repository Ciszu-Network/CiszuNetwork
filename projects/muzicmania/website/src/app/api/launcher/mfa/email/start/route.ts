import { mfaEmailStart } from '@ciszunetwork/utils/mfa-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Envía el OTP por email de la capa 2 del launcher. */
export const POST = mfaEmailStart('muzicmania');
