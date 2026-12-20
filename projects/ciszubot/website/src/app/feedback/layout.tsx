import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/feedback' },
  title: 'CiszuBot | FEEDBACK',
  description:
    'Envía feedback, reporta errores o sugiere comandos para CiszuBot. Formulario, email y reporte de problemas.',
}, { site: 'ciszubot', siteName: 'CiszuBot' });

export default function FeedbackLayout({ children }: { children: React.ReactNode }) {
  return children;
}
