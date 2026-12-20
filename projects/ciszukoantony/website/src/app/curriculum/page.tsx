import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
﻿import type { Metadata } from 'next';
import CurriculumContent from '@/components/curriculum/CurriculumContent';
import { loadCurriculum } from '@/lib/curriculum-source';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/curriculum' },
  title: 'Curriculum | Ciszuko Antony',
  description:
    'Currículum de Ciszuko Antony (Francisco García): los 2 versiones del CV (Custom y LinkedIn) en PDF con previsualización en pantalla, experiencia, formación, habilidades, idiomas y certificaciones verificables.',
}, { site: 'ciszukoantony', siteName: 'Ciszuko Antony' });

/**
 * `/curriculum` — página independiente del portfolio, centrada en los
 * currículums. Muestra los 2 versiones del CV (Custom y LinkedIn) en PDF con previsualización completa, sus
 * datos y la trayectoria profesional. El CV se resuelve en servidor para poder
 * leer `shared/docs/curriculum/` cuando exista.
 */
export default function CurriculumPage() {
  const cv = loadCurriculum();
  return <CurriculumContent cv={cv} />;
}
