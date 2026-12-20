import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
﻿import type { Metadata } from "next";
import HomeContent from "@/components/home/HomeContent";

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/' },
  title: 'Ciszu Network | HOME',
  description:
    'Página principal de Ciszu Network: ecosistema de proyectos (CiszuBot, MuzicMania, Ciszugamens, Ciszuko Antony), servicios reales, stack tecnológico, últimas novedades y reseñas de la comunidad.',
}, { site: 'ciszunetwork', siteName: 'Ciszu Network' });

export const dynamic = 'force-static';

export default function Home() {
  return <HomeContent />;
}
