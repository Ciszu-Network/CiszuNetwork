import { mfaSmsLoginStart } from '@ciszunetwork/utils/mfa-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Envía el código SMS de la capa 2 del launcher. */
export const POST = mfaSmsLoginStart('muzicmania');
