import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { metadataForPath } from '@/lib/page-metadata';

export const dynamic = 'force-static';

export const metadata: Metadata = metadataForPath('/changelog');

export default function ChangelogLayout({ children }: { children: ReactNode }) {
  return children;
}
