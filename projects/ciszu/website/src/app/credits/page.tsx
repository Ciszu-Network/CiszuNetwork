import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
import type { Metadata } from 'next';
import { CreditsRoll, type CreditSection, type InfoTheme } from '@ciszu/ui';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import { CISZU_NETWORK } from '@/config/site';
import { cookies } from 'next/headers';
import { getDict, parseLang } from '@/lib/i18n';

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/credits' },
  title: 'Ciszu Network | CREDITS',
  description:
    'Créditos y contribuciones del ecosistema Ciszu Network: equipo, proyecto y tecnologías base.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

const THEME: InfoTheme = {
  accent: 'text-brand-light',
  accentBg: 'bg-brand/10',
  accentBorder: 'border-brand/40',
  card: 'bg-white/5',
  border: 'border-white/10',
  gradient: 'from-brand-light to-brand-accent',
};

const SECTIONS: CreditSection[] = [
  {
    title: 'Dirección y Desarrollo Principal',
    credits: [
      { role: 'Fundador & Director General (CEO)', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'Arquitecto de Software & Lead Developer', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'Diseño de Interfaz (UI) & Experiencia (UX)', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'Infraestructura Cloud & Despliegues', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'Arquitectura de Base de Datos (Supabase)', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'Dirección de Arte & Identidad Visual', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'Copywriting & Documentación', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'Estrategia de Producto & Roadmap', name: 'Ciszuko Antony (Francisco Garcia)' },
      { role: 'QA Lead & Soporte Técnico', name: 'Ciszuko Antony (Francisco Garcia)' },
    ],
  },
  {
    title: 'Motores y Tecnologías Base',
    credits: [
      { role: 'Framework Principal', name: 'Next.js (Vercel)', link: 'https://nextjs.org' },
      { role: 'Librería de Componentes', name: 'React (Meta Platforms)', link: 'https://react.dev' },
      { role: 'Estilización y Diseño Visual', name: 'Tailwind CSS (Tailwind Labs)', link: 'https://tailwindcss.com' },
      { role: 'Infraestructura Backend y Base de Datos', name: 'Supabase (Supabase Inc.)', link: 'https://supabase.com' },
      { role: 'CDN y Distribución de Assets', name: 'Supabase Storage + Vercel Edge Network', link: 'https://vercel.com' },
      { role: 'Control de Estado Global', name: 'Zustand', link: 'https://zustand-demo.pmnd.rs/' },
    ],
  },
  {
    title: 'Proyectos del Ecosistema',
    credits: [
      { role: 'Bot multisocial', name: 'CiszuBot', link: 'https://bot.ciszu.run.place' },
      { role: 'Juego de Ritmo', name: 'MuzicMania', link: 'https://muzicmania.ciszu.run.place' },
      { role: 'Comunidad Gamer', name: 'CiszuGamens', link: 'https://discord.com/invite/W3kMtMMj6E' },
      { role: 'Portfolio del Fundador', name: 'Ciszuko Antony', link: 'https://antony.ciszu.run.place' },
    ],
  },
];

export default async function CreditsPage() {
  const t = getDict(parseLang((await cookies()).get('ciszu_lang')?.value));
  return (
    <div className="relative min-h-screen pt-24 pb-20 px-4">
      <PageAmbience />
      <PageReveal className="relative mx-auto max-w-4xl">
        <CreditsRoll
          icon="users"
          title={t.legalPages.creditsTitle}
          subtitle="Desarrollo del Ecosistema Ciszu Network"
          sections={SECTIONS}
          closing={{
            note: `${CISZU_NETWORK.name} es un ecosistema digital dedicado a la innovación con propósito: desarrollo web, infraestructura cloud, bots y experiencias interactivas. Construido línea por línea desde Caracas, Venezuela.`,
            quote: 'Bright Future Promised',
          }}
          theme={THEME}
        />
      </PageReveal>

      <QuickDocks />
    </div>
  );
}
