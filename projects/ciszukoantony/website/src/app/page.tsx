import { withPageOpenGraph } from '@ciszunetwork/utils/seo';
﻿import type { Metadata } from "next";
import HomeContent from "@/components/home/HomeContent";

export const metadata: Metadata = withPageOpenGraph({
  alternates: { canonical: '/' },
  title: "Ciszuko Antony | HOME",
  description: "Official portfolio of Ciszuko Antony (Francisco Garcia Antonio M. / y8) — Innovation, development and technology.",
}, { site: 'ciszukoantony', siteName: 'Ciszuko Antony' });

export const dynamic = 'force-static';

export default function Home() {
  return <HomeContent />;
}