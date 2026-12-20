import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { metadataForPath } from '@/lib/page-metadata';

export const dynamic = 'force-static';

export const metadata: Metadata = metadataForPath('/help');

export default function HelpLayout({ children }: { children: ReactNode }) {
  return children;
}
