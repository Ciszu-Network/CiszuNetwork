import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/reset-password' },
  title: "Ciszu Network | RESET PASSWORD",
  description: "Recupera el acceso a tu cuenta CISZU ID.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function ResetPasswordLayout({ children }: { children: ReactNode }) {
  return children;
}
