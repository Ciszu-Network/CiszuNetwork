import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'MuzicMania Mobile',
  robots: { index: false, follow: false },
};

export default function MobileBootstrapLayout({ children }: { children: React.ReactNode }) {
  return children;
}
