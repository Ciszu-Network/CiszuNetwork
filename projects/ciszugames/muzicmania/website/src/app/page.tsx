import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
﻿import type { Metadata } from "next";
import HomeContent from "@/components/home/HomeContent";

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/' },
  title: "MuzicMania | HOME",
  description: "El Juego de Ritmo Definitivo en la Web. Domina el beat en una dimensión online con estética futurista.",
}, { site: 'muzicmania', siteName: 'MuzicMania' });

export const dynamic = 'force-static';

export default function Home() {
  return <HomeContent />;
}