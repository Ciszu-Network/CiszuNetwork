import { mfaWebauthnRegisterOptions } from '@ciszunetwork/utils/mfa-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Ruta compartida del CISZU ID por capas. La lógica vive en @ciszunetwork/utils. */
export const POST = mfaWebauthnRegisterOptions('ciszukoantony');
