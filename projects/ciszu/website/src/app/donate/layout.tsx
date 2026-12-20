import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from "next";

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/donate' },
  title: 'Ciszu Network | DONAR',
  description: 'Apoya a Ciszu Network con una donación. Ko-fi, Buy Me a Coffee, Patreon, PayPal y cripto (NOWPayments).',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function DonateLayout({ children }: { children: React.ReactNode }) {
  return children;
}