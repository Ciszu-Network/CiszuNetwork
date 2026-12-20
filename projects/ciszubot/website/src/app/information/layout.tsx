import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import { PAGE_META } from './content';

export const metadata: Metadata = withPageOpenGraph({
  ...PAGE_META,
  alternates: { canonical: '/information' },
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function InformationLayout({ children }: { children: React.ReactNode }) {
  return children;
}
