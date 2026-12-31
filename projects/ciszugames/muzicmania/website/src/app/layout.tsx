import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Exo_2, Rajdhani } from "next/font/google";
import { buildSeoMetadata, seoJsonLdString } from "@ciszunetwork/utils/seo";
import Navbar from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import "./globals.scss";
import "@ciszu/ui/motion.css";
import AuthProvider from "@/components/providers/AuthProvider";
import AdsWithUser from "@/components/providers/AdsWithUser";
import { assetResolver, resolveAssetPath } from "@ciszunetwork/cdn";
import { getSeasonForDate } from "@/lib/seasons";
import { PwaRegister, InstallPdwaButton, DebugProvider, AdBlockerGuard, AdStatusNotice, PostHogAnalytics, GoogleAnalytics, GoogleScripts, AdsProvider, AdFloat, AdPill, FabStackProvider, ZoomWarning, DisclaimerProvider, DisclaimerStack, DisclaimerDebug, GlobalDisclaimer, GlobalAdvisor, LocalDevDisclaimer, ToastProvider, RedirectGuard, ActivityGuardProvider, StaffDock, AuthPendingGuard, PageFeedback, SecretBounceOverlay } from "@ciszu/ui";
import HideOnEdit from "@/components/layout/HideOnEdit";
import SiteMain from "@/components/layout/SiteMain";
import ChromeMode from "@/components/layout/ChromeMode";
import MobileBrowserHost from "@/components/mobile/MobileBrowserHost";
import MobileAppModal from "@/components/mobile/MobileAppModal";
import ItemGrantNotifier from "@/components/economy/ItemGrantNotifier";
import ClaimRewardNotifier from "@/components/economy/ClaimRewardNotifier";

const exo2 = Exo_2({
  subsets: ["latin"],
  variable: "--font-exo2",
});

const rajdhani = Rajdhani({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-rajdhani",
});

// Logos estacionales del hub: se precargan en el head para que el isotipo y
// logotipo aparezcan de inmediato (antes se pedían al CDN tras hidratar).
const activeSeasonSlug = getSeasonForDate().slug;
const hubIsotipoPreload = resolveAssetPath(
  `projects/muzicmania/content/logos/images/not-outline/isotype/season/${activeSeasonSlug}/muzicmania_logo_isotipo_notoutline_season_${activeSeasonSlug}_color.svg`
);
const hubLogotipoPreload = resolveAssetPath(
  `projects/muzicmania/content/logos/images/not-outline/logotype/season/${activeSeasonSlug}/muzicmania_logotipo_notoutline_season_${activeSeasonSlug}_color.svg`
);


export const viewport = {
  themeColor: "#000000",
};

/**
 * Metadata base del sitio (Fase 4, STATIC_MIGRATION_PLAN §4.5).
 *
 * Antes el layout raíz resolvía el pathname por el header `x-pathname` del
 * middleware (`generateMetadata` + `headers()`), lo que hacía dinámica toda la
 * web. Ahora la metadata por ruta vive en el `layout.tsx` de cada segmento
 * (`metadataForPath`), y esta base actúa de fallback: coincide con la metadata
 * del home, que es lo que `metadataForPath` devolvía para cualquier ruta sin
 * entrada propia (el helper cae al prefijo `/`).
 */
export const metadata: Metadata = {
  ...buildSeoMetadata({
    title: 'MuzicMania | El Juego de Ritmo Definitivo en la Web',
    description:
      'El Juego de Ritmo Definitivo en la Web. Domina el beat en una dimensión online con estética futurista y la banda sonora Genesis Neon de Ciszuko Antony.',
    url: 'https://muzicmania.ciszu.run.place/',
    siteName: 'MuzicMania',
    keywords: ['muzicmania', 'juego ritmo', 'rhythm game', 'genesis neon', 'ciszu network', 'música'],
    image: 'https://muzicmania.ciszu.run.place/pwa/icon-512.png',
    includeCanonical: false,
  }),
  appleWebApp: { capable: true, title: "MuzicMania", statusBarStyle: "black-translucent" },
  manifest: "/manifest.webmanifest",
  verification: {
    google: "9jc8qVjHjC3ZpZ7gpgbIpHrloar3kaeNIEy0EnR2uc0",
  },
  icons: {
    icon: "/favicon.ico?v=2",
    shortcut: "/favicon.ico?v=2",
    apple: "/pwa/icon-192.png",
  },
};

import { CookiesBanner } from "@/components/atoms/CookiesBanner";
import { CloudflareGuard } from "@/components/layout/CloudflareGuard";
import { AntiCopyGuard } from "@ciszu/ui";
import { ConnectivityBanner } from "@/components/layout/ConnectivityBanner";
import FeedbackFab from "@/components/layout/FeedbackFab";
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { SeasonProvider } from '@/components/season/SeasonProvider';
import { SeasonDecorations } from '@/components/season/SeasonDecorations';
import { SeasonDisclaimer } from '@/components/season/SeasonDisclaimer';

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  // Fase 3/4 (STATIC_MIGRATION_PLAN §4.4-4.5): el layout no lee `headers()`.
  // El SSR sale siempre en la base y el cliente la resuelve (Navbar → store);
  // el chrome del editor (`/edit/*`) se oculta con `usePathname()` (HideOnEdit).
  const lang = "es-latam";

  return (
    <html lang={lang} className={`${exo2.variable} ${rajdhani.variable}`} suppressHydrationWarning>
      {/* suppressHydrationWarning: AdSense (auto ads) inyecta su propio <script> en
          el <head> antes de que React hidrate, así que el primer hijo no coincide.
          Es una mutación legítima de un tercero: se silencia el aviso, no el bug. */}
      <head suppressHydrationWarning>
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=new URLSearchParams(window.location.search);if(window.parent===window||p.get('embed')!=='1'||p.get('launcher')!=='1')return;var KEY='sb-obwzzmbvkrcscqwptlqo-auth-token';var state=window.__MUZIC_LAUNCHER_EMBED__={pending:true,verified:false,sessionApplied:false};var notify=function(){try{window.dispatchEvent(new CustomEvent('muzic-launcher-embed'));}catch(e){}};var allowed=function(origin){return origin==='tauri://localhost'||origin==='http://tauri.localhost'||origin==='https://tauri.localhost'||/^http:\\/\\/localhost(:\\d+)?$/.test(origin);};var emitSession=function(session){try{window.dispatchEvent(new CustomEvent('muzic-launcher-session',{detail:{session:session||null}}));}catch(e){}};window.addEventListener('message',function(event){try{var data=event.data;if(!data||typeof data!=='object'||event.source!==window.parent||!allowed(String(event.origin||'')))return;if(data.type==='muzic-launcher-session'){try{if(data.session&&data.session.access_token){var raw=JSON.stringify(data.session);if(localStorage.getItem(KEY)!==raw)localStorage.setItem(KEY,raw);sessionStorage.removeItem(KEY);state.sessionApplied=true;}else if(data.session===null){localStorage.removeItem(KEY);sessionStorage.removeItem(KEY);}}catch(e){}if(data.verified){try{sessionStorage.setItem('cf_verified','true');}catch(e){}}state.pending=false;state.verified=Boolean(data.verified);notify();emitSession(data.session||null);return;}if(data.type==='muzic-launcher-guard-verified'){state.verified=true;try{sessionStorage.setItem('cf_verified','true');}catch(e){}notify();}}catch(e){}});window.parent.postMessage({type:'muzic-launcher-embed-ready'},'*');}catch(e){}})();`,
          }}
        />
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=JSON.parse(localStorage.getItem('ciszu_preferences')||'{}');if(t&&t.theme==='light')document.documentElement.classList.add('light');}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: seoJsonLdString(
              'MuzicMania',
              'https://muzicmania.ciszu.run.place/',
              'El Juego de Ritmo Definitivo en la Web con la banda sonora Genesis Neon.',
              'https://muzicmania.ciszu.run.place/pwa/icon-512.png',
            ),
          }}
        />
        <GoogleScripts />
        <link rel="preconnect" href="https://obwzzmbvkrcscqwptlqo.supabase.co" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://obwzzmbvkrcscqwptlqo.supabase.co" />
        <link rel="preload" as="image" href={hubIsotipoPreload} />
        <link rel="preload" as="image" href={hubLogotipoPreload} />
      </head>
      <body className="min-h-screen font-sans flex flex-col">
        <AntiCopyGuard />
<ChromeMode />
        <DebugProvider site="muzicmania">
        {/* AuthProvider: hidrata el store global con la sesión de Supabase en cada carga */}
        <AuthProvider>
          <SeasonProvider>
          <ToastProvider>
          <ActivityGuardProvider>
           <AdsWithUser site="muzicmania">
           <AdFloat placement="corner" side="bottom-right" />
           <AdPill placement="body" />
           <RedirectGuard debug={true} />
          <DisclaimerProvider>
            <CloudflareGuard>
              <AdStatusNotice donateHref="https://muzicmania.ciszu.run.place/donate" />
             <AdBlockerGuard site="muzicmania" logo={assetResolver.resolve('projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg')} title="MuzicMania" accent="#c026d3" accentAlt="#ff33cc" donateHref="https://muzicmania.ciszu.run.place/donate">
              {/* BetaDisclaimer removido: ahora usa el sistema de push global (GlobalDisclaimer) */}
              <HideOnEdit><Navbar /></HideOnEdit>
              <HideOnEdit><SeasonDecorations /><SeasonDisclaimer /></HideOnEdit>
              <HideOnEdit><ZoomWarning /></HideOnEdit>
              <HideOnEdit><DisclaimerStack headerHeight={60} /></HideOnEdit>
          <DisclaimerDebug site="muzicmania" />
          <GlobalDisclaimer site="muzicmania" />
              <HideOnEdit><ConnectivityBanner /></HideOnEdit>
              <SiteMain>
                <NuqsAdapter>
                  {children}
                </NuqsAdapter>
              </SiteMain>
              <HideOnEdit><PageFeedback website="muzicmania" /></HideOnEdit>
              <ItemGrantNotifier />
              <ClaimRewardNotifier />
              <HideOnEdit><Footer /></HideOnEdit>
              <HideOnEdit><CookiesBanner /></HideOnEdit>
              </AdBlockerGuard>
            </CloudflareGuard>
          </DisclaimerProvider>
          </AdsWithUser>
          </ActivityGuardProvider>
          </ToastProvider>
          </SeasonProvider>
        </AuthProvider>
        <GlobalAdvisor site="muzicmania" />
        <MobileBrowserHost />
        <MobileAppModal />
        <PwaRegister />
        <FabStackProvider>
          <HideOnEdit><InstallPdwaButton site="MuzicMania" accent="#00f0ff" accentAlt="#ff33cc" desktopAppHref="/download" /></HideOnEdit>
          <HideOnEdit><FeedbackFab /></HideOnEdit>
        </FabStackProvider>
        <PostHogAnalytics app="muzicmania" />
        <GoogleAnalytics app="muzicmania" />
        {process.env.NODE_ENV === 'production' && (
          <script defer type="module" data-cookie-consent="optional" src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "2fcf0eab8bf94fe7ad6495160673ab3d"}' />
        )}
        <SecretBounceOverlay website="muzicmania" />
        <StaffDock />
        </DebugProvider>
        <LocalDevDisclaimer />
              <AuthPendingGuard />
      </body>
    </html>
  );
}
