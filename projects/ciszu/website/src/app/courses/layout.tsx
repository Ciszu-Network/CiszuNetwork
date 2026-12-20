import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const dynamic = 'force-static';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/courses' },
  title: "Ciszu Network | COURSES",
  description: "Cursos y evaluaciones disponibles en el ecosistema Ciszu Network.",
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export default function CoursesLayout({ children }: { children: ReactNode }) {
  return children;
}
