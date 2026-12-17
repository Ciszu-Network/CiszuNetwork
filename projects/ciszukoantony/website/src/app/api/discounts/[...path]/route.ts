import { handleDiscountRequest } from '@ciszunetwork/utils/discounts-server';
import { authenticate, verifyStaffElevation } from '../../auth/2fa/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const deps = {
  website: 'ciszukoantony' as const,
  authenticate,
  verifyStaffElevation,
  resolveUser: async (request: Request) => {
    const auth = await authenticate(request).catch(() => null);
    if (!auth) return null;
    return { userId: auth.userId, userRef: auth.userId, email: auth.email ?? null };
  },
};

export const GET = (request: Request) => handleDiscountRequest(request, deps);
export const POST = (request: Request) => handleDiscountRequest(request, deps);
