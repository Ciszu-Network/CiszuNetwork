'use client';

import { usePathname } from 'next/navigation';

/** Oculta el chrome global (navbar/footer) en la página de login/2FA. */
export default function ChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/login')) return null;
  return <>{children}</>;
}
