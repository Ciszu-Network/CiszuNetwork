import { mfaWebauthnLoginOptions } from '@ciszunetwork/utils/mfa-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Opciones de passkey/llave USB para la capa 2 del launcher. */
export const POST = mfaWebauthnLoginOptions('muzicmania');
