import { handleDiscountRequest } from '@ciszunetwork/utils/discounts-server';
import { authenticate, verifyStaffElevation } from '../../auth/2fa/_lib';
import { getSessionUserId } from '@/lib/auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const deps = {
  website: 'ciszubot' as const,
  authenticate,
  verifyStaffElevation,
  resolveUser: async (request: Request) => {
    const discordId = await getSessionUserId().catch(() => null);
    const auth = await authenticate(request).catch(() => null);
    const userRef = discordId ?? auth?.userId ?? null;
    if (!userRef && !auth?.userId) return null;
    return {
      userId: auth?.userId ?? null,
      userRef,
      email: auth?.email ?? null,
    };
  },
};

export const GET = (request: Request) => handleDiscountRequest(request, deps);
export const POST = (request: Request) => handleDiscountRequest(request, deps);
