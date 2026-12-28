import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export default function AppealLayout({ children }: { children: ReactNode }) {
  return children;
}
