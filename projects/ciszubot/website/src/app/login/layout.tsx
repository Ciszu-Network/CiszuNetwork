import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/login' },
  title: "Login | CiszuBot",
  description: "Inicia sesi?n en CiszuBot con tu CISZU ID.",
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
