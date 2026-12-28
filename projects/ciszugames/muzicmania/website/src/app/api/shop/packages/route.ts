import { NextRequest, NextResponse } from 'next/server';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { readPaymentFlags } from '@/lib/economy/server';
import { quoteDiscountTarget, resolveDiscountCandidates } from '@ciszunetwork/utils/discounts-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const admin = adminClient() as any;
  const { data, error } = await admin.schema('muzicmania').from('point_packages')
    .select('id,slug,name,points_base,bonus_points,price_cents,currency,badge,kind')
    .eq('enabled', true).order('sort_order');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const hasAuth = Boolean(req.headers.get('authorization'));
  const user = hasAuth ? await authenticate(req).catch(() => null) : null;
  const discountUser = user ? { userId: user.userId, userRef: user.userId, email: user.email ?? null } : null;
  const candidates = await resolveDiscountCandidates({ website: 'muzicmania', user: discountUser });

  return NextResponse.json({
    packages: (data ?? []).map((pkg: any) => {
      const quote = quoteDiscountTarget(candidates, {
        target_type: 'points_package',
        target_id: pkg.id,
        target_slug: pkg.slug,
        identifiers: [pkg.id, pkg.slug],
        amount: Number(pkg.price_cents) / 100,
        currency: String(pkg.currency || 'USD').toUpperCase(),
        metadata: {
          package_id: pkg.id,
          package_slug: pkg.slug,
          points_base: pkg.points_base,
          bonus_points: pkg.bonus_points,
          website: 'muzicmania',
        },
      });
      return {
        ...pkg,
        base_price_cents: Number(pkg.price_cents),
        effective_price_cents: Math.round(quote.final_amount * 100),
        discount: quote.applied
          ? {
              id: quote.applied.id,
              code: quote.applied.code,
              percent: quote.applied.percent,
              reason: quote.applied.reason,
              state: quote.applied.state,
              state_label: quote.applied.state_label,
              discount_amount_cents: Math.round(quote.discount_amount * 100),
            }
          : null,
      };
    }),
    flags: readPaymentFlags(),
  }, { headers: { 'Cache-Control': user ? 'private, no-store' : 'public, s-maxage=300, stale-while-revalidate=1800' } });
}
