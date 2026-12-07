import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'CiszuBot | TERMS',
  description: 'Términos de servicio de CiszuBot, el bot multisocial de Ciszu Network (Discord, Telegram y WhatsApp).',
};

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
