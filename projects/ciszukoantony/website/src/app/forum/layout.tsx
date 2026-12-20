import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { metadataForPath } from '@/lib/page-metadata';

export const dynamic = 'force-static';

export const metadata: Metadata = metadataForPath('/forum');

export default function ForumLayout({ children }: { children: ReactNode }) {
  return children;
}
