import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { metadataForPath } from '@/lib/page-metadata';

export const dynamic = 'force-static';

export const metadata: Metadata = metadataForPath('/donate');

export default function DonateLayout({ children }: { children: ReactNode }) {
  return children;
}
