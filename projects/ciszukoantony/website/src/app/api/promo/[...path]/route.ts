import { handlePromoRequest } from '@ciszunetwork/utils/redemption-codes-server';
import { authenticate, verifyStaffElevation } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const deps = {
  website: 'ciszukoantony' as const,
  authenticate,
  verifyStaffElevation,
};

export const GET = (request: Request) => handlePromoRequest(request, deps);
export const POST = (request: Request) => handlePromoRequest(request, deps);
