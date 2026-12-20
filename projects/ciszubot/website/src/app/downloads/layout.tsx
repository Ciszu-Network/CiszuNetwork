import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/downloads' },
  title: 'CiszuBot | DESCARGAS',
  description:
    'Descarga CiszuBot como PDWA (App de Escritorio Progresiva): instalación sin pestañas, con icono propio en tu escritorio y barra de tareas.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function DownloadsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
