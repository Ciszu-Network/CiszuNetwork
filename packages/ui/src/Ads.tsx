'use client';

/**
 * ADS — Sistema de anuncios de Ciszu Network (compartido para las 4 webs).
 *
 * Tipos:
 *   - intrusive  : modal CENTRAL. SOLO tras una acción específica del usuario
 *                  (actualmente: fin de partida en MuzicMania). Nunca en
 *                  navegación normal.
 *   - particulares: flotante de esquina (normal, navegación). Frecuencia larga.
 *   - reward     : modal tras acción (recompensa con espera = la mitad). Cerrar
 *                  avisa de que se pierde la recompensa.
 *   - optional   : píldora/banner inferior (normal, navegación).
 *
 * Formatos (todos con temporizador visible: barra amarilla + contador):
 *   - sponsored : patrocinado de Ciszu Network → 10s (20s si intrusivo/reward).
 *   - image     : imagen de terceros → 30s (60s si intrusivo/reward).
 *   - video     : vídeo de terceros → duración + (mitad en la 2ª reproducción;
 *                 2x si intrusivo/reward).
 *   - carousel  : hasta 4 anuncios en cadena (15s cada uno).
 *
 * Reglas:
 *   - SOLO flotantes (esquinas/inferior) en navegación normal; NUNCA centro.
 *   - Etiqueta "AD" amarilla; isotipo/logotipo real vía CDN; cierre rojo
 *     redondeado; footer con "Términos y condiciones" → sección anuncios del sitio.
 *   - Z-index bajo (z-[30]): siempre por detrás de notifs/FABs (gotoup/gotodown).
 *   - No se auto-propaga: un sitio NO anuncia su propia web (filtro por host).
 *   - Balance 25% patrocinado / 75% terceros en los pasivos.
 *   - Rotación (no repetir), intervalo MUY largo, un solo flotante a la vez.
 *   - Usuario inactivo = más propenso a recibir anuncios.
 *   - Mini "Próximo anuncio en..." para periódicos/opcionales y carruseles; los
 *     intencionales tras acción NO cuentan.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AssetResolver } from '@ciszunetwork/cdn';
import { trackEvent } from './GoogleAnalytics';
import { useCookieConsent } from './cookieConsent';
import { useHobbyBlock } from './hobby/HobbyBlock';
import { useOverlayPortalTarget } from './overlayRoot';

export type AdType = 'intrusive' | 'particulares' | 'reward' | 'optional';
export type AdFormat = 'sponsored' | 'image' | 'video' | 'carousel';
export type AdSource = 'ciszunetwork' | 'muzicmania' | 'ciszubot' | 'ciszukoantony' | 'ciszugamens' | 'external';

export interface AdContent {
  title: string;
  description: string;
  cta: string;
  href: string;
  accent?: string;
  /** URL del isotipo/banner real del anuncio */
  image?: string;
  /** true = hueco para anuncio REAL (aún sin creatividad): "Próximamente" */
  placeholder?: boolean;
  /** Formato: sponsored (10s) | image (30s) | video (1.5x) | carousel (max 4) */
  format?: AdFormat;
  /** Producto/web anunciado (para no auto-propagar y balance 25/75) */
  source?: AdSource;
  /** Duración base en segundos (default: video 15, image 30, sponsored 10) */
  durationSec?: number;
  /** URL del vídeo (format 'video') */
  videoSrc?: string;
  /** Items del carrusel (format 'carousel'); máximo 4 mostrados */
  carouselItems?: AdContent[];
/** false = anuncio no-closable (no se muestra la X) */
  closable?: boolean;
  /** true = anuncio forzado por la devcon (muestra badge "enviado por devcon") */
  debugPush?: boolean;
}

export interface AdConfig {
  id: string;
  type: AdType;
  placement: string;
  content: AdContent;
  /** Segundos mínimos entre impresiones (periódicos/opcionales) */
  minIntervalSec?: number;
  /** reward: segundos de espera para reclamar (la mitad) */
  rewardWaitSec?: number;
}

export interface AdsProviderProps {
  /** Nombre corto de la web (ciszunetwork | ciszukoantony | muzicmania | ciszubot) */
  site: string;
  children: React.ReactNode;
  catalog?: AdConfig[];
  /** true si el usuario está autenticado (CISZU ID): menos anuncios (sin footer/opcionales). */
  authenticated?: boolean;
  /** true si el usuario es premium (suscripción futura): sin anuncios salvo anuncios obligatorios. */
  premium?: boolean;
  /** true si el usuario es staff: sin anuncios salvo anuncios obligatorios. */
  staff?: boolean;
  /** true si staff activó anuncios obligatorios (fuerza anuncios a staff/premium). */
  mandatoryAds?: boolean;
  /** true si la página se abrió desde el launcher: sin anuncios en absoluto. */
  launcher?: boolean;
  /** UUID del usuario autenticado (CISZU ID). Se registra en ads_impressions para
   *  saber cuántos anuncios ha visto cada usuario registrado (punto 4 del sistema ADS). */
  userId?: string | null;
}

interface RewardStatus { canClaim: boolean; remainingSec: number }

interface AdsContextValue {
  site: string;
  catalog: AdConfig[];
  current: AdConfig | null;
  /** true si el usuario está autenticado (CISZU ID): menos anuncios y sin CTA de registro. */
  authenticated: boolean;
  /** true si la página corre en el launcher: solo anuncios tras acción (intrusive/reward). */
  launcher: boolean;
  /** true si el usuario es premium: sin anuncios (salvo obligatorios). */
  premium: boolean;
  /** true si el usuario es staff: sin anuncios (salvo obligatorios). */
  staff: boolean;
  /** true si staff activó anuncios obligatorios desde su panel. */
  mandatoryAds: boolean;
  /** true si los anuncios están suprimidos para este usuario (staff/premium sin obligatorios). */
  adsSuppressed: boolean;
  show: (id: string) => AdConfig | null;
  trigger: (type: AdType, placement: string) => AdConfig | null;
  dismiss: () => void;
  rewardStatus: (ad: AdConfig) => RewardStatus;
  claimReward: (ad: AdConfig) => boolean;
  floatingActive: boolean;
  setFloatingActive: (v: boolean) => void;
  /** ms hasta el próximo anuncio periódico/opcional (los intencionales NO cuentan) */
  getNextPeriodicAdIn: () => number;
/** true si el usuario lleva >60s sin interactuar (favorece anuncios) */
  isInactive: () => boolean;
  /** Elimina el anuncio que esté en pantalla (debug / forzar limpieza). */
  clearCurrent: () => void;
}

const AdsContext = createContext<AdsContextValue | null>(null);

// ---------- Config por site ----------
const SITE_ACCENT: Record<string, string> = {
  ciszunetwork: '#3b82f6',
  ciszu: '#3b82f6',
  ciszukoantony: '#a855f7',
  ciszubot: '#38bdf8',
  muzicmania: '#c026d3',
  ciszugamens: '#22d3ee',
};
const SITE_URL: Record<string, string> = {
  ciszunetwork: 'https://www.ciszu.run.place',
  ciszu: 'https://www.ciszu.run.place',
  ciszukoantony: 'https://antony.ciszu.run.place',
  ciszubot: 'https://bot.ciszu.run.place',
  muzicmania: 'https://muzicmania.ciszu.run.place',
  ciszugamens: 'https://discord.gg/W3kMtMMj6E',
};
const SITE_TERMS: Record<string, string> = {
  ciszunetwork: '/policies#anuncios',
  ciszu: '/policies#anuncios',
  ciszukoantony: '/policies#anuncios',
  ciszubot: '/terminos#anuncios',
  muzicmania: '/terms#anuncios',
  ciszugamens: '/policies#anuncios',
};

// ---------- Timing (reglas de negocio) ----------
// Intervalo entre anuncios periódicos/opcionales: 5 min mínimo / 10 min máximo.
const AD_TIMING = {
  sponsoredSec: 10,          // patrocinado de Ciszu Network
  imageSec: 30,              // imagen de terceros
  videoBaseSec: 15,          // vídeo de terceros
  carouselItemSec: 15,       // cada item de carrusel
  carouselMaxItems: 4,       // límite de carrusel
  inactiveThresholdSec: 60,  // umbral de inactividad
  sponsoredWeight: 0.25,     // 25% patrocinado / 75% terceros
  periodicMinSec: 300,       // intervalo mínimo entre periódicos/opcionales (5 min)
  periodicMaxSec: 600,       // intervalo máximo (10 min)
} as const;

function periodicInterval(): number {
  return (Math.random() * (AD_TIMING.periodicMaxSec - AD_TIMING.periodicMinSec) + AD_TIMING.periodicMinSec) * 1000;
}

// ---------- Isotipos reales vía CDN (outline gradient color; fallback not-outline; fallback color) ----------
const resolver = new AssetResolver();
const ISOTIPO: Record<Exclude<AdSource, 'external'>, string> = {
  // ciszunetwork: outline degradado zwhite (Z blanco) + ccolor (C color) — SVG
  ciszunetwork: resolver.resolve('projects/ciszu/content/logos/images/outline/isotype/gradient/color/ciszu_logo_isotipo_outline_degradado_zwhite_ccolor.svg'),
  // ciszukoantony: outline degradado zwhite (Z blanco) + ccolor (C azul) — SVG
  ciszukoantony: resolver.resolve('projects/ciszukoantony/content/logos/images/outline/isotype/gradient/color/ciszuko_logo_isotipo_outline_degradado_zwhite_ccolor.svg'),
  // muzicmania: NO hay outline → usamos not-outline degradado color — SVG
  muzicmania: resolver.resolve('projects/muzicmania/content/logos/images/not-outline/isotype/gradient/color/muzicmania_logo_isotipo_notoutline_degradado_color.svg'),
  // ciszubot: versión CIRCLE (petición expresa) — PNG
  ciszubot: resolver.resolve('projects/ciszubot/content/logos/images/samples/circle/ciszubot_logo_isotipo_color_circle.png'),
// ciszugamens: isotipo real (outline degradado color, C morada + Z azul) — SVG
  ciszugamens: resolver.resolve('projects/ciszugamens/content/logos/images/outline/isotype/gradient/color/ciszugamens_logo_isotipo_degradado_outline_color_cpurple_zblue.svg'),
};

// ---------- Logotipos reales vía CDN (outline gradient color; fallback not-outline; fallback color) ----------
const LOGOTIPO: Record<Exclude<AdSource, 'external'>, string> = {
  // ciszunetwork: outline zcolor + ccolor simple — SVG
  ciszunetwork: resolver.resolve('projects/ciszu/content/logos/images/outline/logotype/gradient/color/ciszu_logotipo_outline_zcolor_ccolor_simple.svg'),
  // ciszukoantony: outline degradado color simple — PNG (no SVG en outline/logotype/gradient/color)
  ciszukoantony: resolver.resolve('projects/ciszukoantony/content/logos/images/outline/logotype/gradient/color/ciszuko_logotipo_outline_degradado_color_simple.png'),
  // muzicmania: NO hay outline → not-outline degradado color — SVG
  muzicmania: resolver.resolve('projects/muzicmania/content/logos/images/not-outline/logotype/gradient/color/muzicmania_logotipo_degradado_color.svg'),
  // ciszubot: outline color (NO hay gradient en outline) → color normal — SVG
  ciszubot: resolver.resolve('projects/ciszubot/content/logos/images/outline/logotype/color/ciszubot_logotipo_outline_color.svg'),
// ciszugamens: logotipo real (outline degradado color) — PNG (sin SVG de logotipo)
  ciszugamens: resolver.resolve('projects/ciszugamens/content/logos/images/outline/logotype/gradient/color/ciszugamens_logotipo_degradado_outline_color.png'),
};

// ---------- Catálogo (los sponsors NO se anuncian a sí mismos; se filtra por site) ----------
export const DEFAULT_AD_CATALOG: AdConfig[] = [
  // --- Esquina (particulares): patrocinados + huecos reales ---
  {
    id: 'ciszu_account', type: 'particulares', placement: 'corner', minIntervalSec: 420,
    content: { title: 'Crea tu cuenta CISZU ID', description: 'Un solo perfil para todo el ecosistema.', cta: 'Crear cuenta', href: 'https://www.ciszu.run.place/register', accent: '#3b82f6', format: 'sponsored', source: 'ciszunetwork', image: ISOTIPO.ciszunetwork },
  },
  {
    id: 'muzicmania_play', type: 'particulares', placement: 'corner', minIntervalSec: 420,
    content: { title: 'MuzicMania', description: 'Juego de ritmo: compite por la tabla de líderes.', cta: 'Jugar', href: 'https://muzicmania.ciszu.run.place/play', accent: '#c026d3', format: 'sponsored', source: 'muzicmania', image: ISOTIPO.muzicmania },
  },
  {
    id: 'ciszubot_bot', type: 'particulares', placement: 'corner', minIntervalSec: 420,
    content: { title: 'CiszuBot', description: 'El bot oficial de Discord del ecosistema.', cta: 'Probar', href: 'https://bot.ciszu.run.place', accent: '#38bdf8', format: 'sponsored', source: 'ciszubot', image: ISOTIPO.ciszubot },
  },
  {
    id: 'antony_portfolio', type: 'particulares', placement: 'corner', minIntervalSec: 420,
    content: { title: 'Ciszuko Antony', description: 'Conoce mi portfolio: logos, medios y música.', cta: 'Ver', href: 'https://antony.ciszu.run.place', accent: '#a855f7', format: 'sponsored', source: 'ciszukoantony', image: ISOTIPO.ciszukoantony },
  },
  {
    id: 'ciszugamens_server', type: 'particulares', placement: 'corner', minIntervalSec: 420,
    content: { title: 'Ciszugamens', description: 'Únete al servidor de Discord de la comunidad gamer.', cta: 'Unirme', href: 'https://discord.gg/W3kMtMMj6E', accent: '#22d3ee', format: 'sponsored', source: 'ciszugamens', image: ISOTIPO.ciszugamens },
  },
  {
    id: 'ciszugamens_community', type: 'particulares', placement: 'corner', minIntervalSec: 420,
    content: { title: 'Ciszugamens', description: 'Eventos, torneos y comunidad gamer activa.', cta: 'Explorar', href: 'https://discord.gg/W3kMtMMj6E', accent: '#22d3ee', format: 'sponsored', source: 'ciszugamens', image: ISOTIPO.ciszugamens },
  },
  {
    id: 'ciszugamens_discord', type: 'particulares', placement: 'corner', minIntervalSec: 420,
    content: { title: 'Discord Ciszugamens', description: 'Chatea, juega y conecta con la comunidad.', cta: 'Entrar', href: 'https://discord.gg/W3kMtMMj6E', accent: '#22d3ee', format: 'sponsored', source: 'ciszugamens', image: ISOTIPO.ciszugamens },
  },
  {
    id: 'real_placeholder_corner', type: 'particulares', placement: 'corner', minIntervalSec: 540,
    content: { title: 'Espacio para tu anuncio', description: 'Anuncio de terceros próximo (imagen).', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'image', source: 'external', placeholder: true, durationSec: 30 },
  },
  {
    id: 'real_video_corner', type: 'particulares', placement: 'corner', minIntervalSec: 540,
    content: { title: 'Tu anuncio en vídeo', description: 'Anuncio en vídeo de terceros próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'video', source: 'external', placeholder: true, durationSec: 15 },
  },
  {
    id: 'real_carousel_corner', type: 'particulares', placement: 'corner', minIntervalSec: 540,
    content: { title: 'Carrusel de anuncios', description: 'Varios anuncios en cadena, próximamente.', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'carousel', source: 'external', placeholder: true, durationSec: 15, carouselItems: [
      { title: 'Anuncio 1', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
      { title: 'Anuncio 2', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
      { title: 'Anuncio 3', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
    ] },
  },
  // --- Intrusivo / recompensa (tras acción) ---
  // Tras la partida de MuzicMania se muestra el MISMO pool creativo que los
  // anuncios de esquina (marcas de Ciszu Network + huecos de terceros), NUNCA
  // un anuncio de la propia web (política: no auto-propagar). Solo lo activa
  // MuzicMania (AfterGameAd) y solo para usuarios NO registrados: los
  // registrados no ven anuncios tras la partida (el CTA de registro se
  // mantiene en los que sí los ven).
  {
    id: 'game_end_ciszu_account', type: 'intrusive', placement: 'game_end',
    content: { title: 'Crea tu cuenta CISZU ID', description: 'Un solo perfil para todo el ecosistema.', cta: 'Crear cuenta', href: 'https://www.ciszu.run.place/register', accent: '#3b82f6', format: 'sponsored', source: 'ciszunetwork', image: ISOTIPO.ciszunetwork },
  },
  {
    id: 'game_end_ciszubot', type: 'intrusive', placement: 'game_end',
    content: { title: 'CiszuBot', description: 'El bot oficial de Discord del ecosistema.', cta: 'Probar', href: 'https://bot.ciszu.run.place', accent: '#38bdf8', format: 'sponsored', source: 'ciszubot', image: ISOTIPO.ciszubot },
  },
  {
    id: 'game_end_antony', type: 'intrusive', placement: 'game_end',
    content: { title: 'Ciszuko Antony', description: 'Conoce mi portfolio: logos, medios y música.', cta: 'Ver', href: 'https://antony.ciszu.run.place', accent: '#a855f7', format: 'sponsored', source: 'ciszukoantony', image: ISOTIPO.ciszukoantony },
  },
  {
    id: 'game_end_ciszugamens', type: 'intrusive', placement: 'game_end',
    content: { title: 'Ciszugamens', description: 'Únete al servidor de Discord de la comunidad gamer.', cta: 'Unirme', href: 'https://discord.gg/W3kMtMMj6E', accent: '#22d3ee', format: 'sponsored', source: 'ciszugamens', image: ISOTIPO.ciszugamens },
  },
  {
    id: 'game_end_ciszugamens_community', type: 'intrusive', placement: 'game_end',
    content: { title: 'Ciszugamens', description: 'Eventos y torneos gamer en Discord.', cta: 'Unirme', href: 'https://discord.gg/W3kMtMMj6E', accent: '#22d3ee', format: 'sponsored', source: 'ciszugamens', image: ISOTIPO.ciszugamens },
  },
  {
    id: 'game_end_real_image', type: 'intrusive', placement: 'game_end',
    content: { title: 'Espacio para tu anuncio', description: 'Anuncio de terceros próximo (imagen).', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'image', source: 'external', placeholder: true, durationSec: 30 },
  },
  {
    id: 'game_end_real_video', type: 'intrusive', placement: 'game_end',
    content: { title: 'Tu anuncio en vídeo', description: 'Anuncio en vídeo de terceros próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'video', source: 'external', placeholder: true, durationSec: 15 },
  },
  {
    id: 'game_end_real_carousel', type: 'intrusive', placement: 'game_end',
    content: { title: 'Carrusel de anuncios', description: 'Varios anuncios en cadena, próximamente.', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'carousel', source: 'external', placeholder: true, durationSec: 15, carouselItems: [
      { title: 'Anuncio 1', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
      { title: 'Anuncio 2', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
      { title: 'Anuncio 3', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
    ] },
  },
  // --- Banner inferior (optional): huecos reales + un patrocinado ---
  {
    id: 'real_image_pill', type: 'optional', placement: 'body', minIntervalSec: 420,
    content: { title: 'Publicidad real próxima', description: 'Estamos verificando la app y necesitamos más tráfico.', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'image', source: 'external', placeholder: true, durationSec: 30 },
  },
  {
    id: 'real_carousel_pill', type: 'optional', placement: 'body', minIntervalSec: 420,
    content: { title: 'Carrusel de anuncios', description: 'Varios anuncios en cadena, próximamente.', cta: 'Próximamente', href: '#', accent: '#facc15', format: 'carousel', source: 'external', placeholder: true, durationSec: 15, carouselItems: [
      { title: 'Anuncio 1', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
      { title: 'Anuncio 2', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
      { title: 'Anuncio 3', description: 'Anuncio personalizado próximo.', cta: 'Próximamente', href: '#', accent: '#facc15', placeholder: true, format: 'image' },
    ] },
  },
  {
    id: 'ciszu_account_pill', type: 'optional', placement: 'body', minIntervalSec: 420,
    content: { title: 'Crea tu cuenta CISZU ID', description: 'Un solo perfil para todo el ecosistema.', cta: 'Crear cuenta', href: 'https://www.ciszu.run.place/register', accent: '#3b82f6', format: 'sponsored', source: 'ciszunetwork', image: ISOTIPO.ciszunetwork },
  },
  {
    id: 'ciszugamens_pill', type: 'optional', placement: 'body', minIntervalSec: 420,
    content: { title: 'Ciszugamens', description: 'Únete al servidor de Discord de la comunidad gamer.', cta: 'Unirme', href: 'https://discord.gg/W3kMtMMj6E', accent: '#22d3ee', format: 'sponsored', source: 'ciszugamens', image: ISOTIPO.ciszugamens },
  },
];

// ---------- Piezas visuales ----------
function AdLabel() {
  return (
    <span className="absolute left-2 top-2 z-10 rounded bg-yellow-400 px-1.5 py-0.5 text-[10px] font-black uppercase leading-none text-black">
      AD
    </span>
  );
}

function AdClose({ onClick, className, closable = true }: { onClick: () => void; className?: string; closable?: boolean }) {
  if (!closable) return null;
  return (
    <button
      aria-label="Cerrar anuncio"
      onClick={onClick}
      className={`grid place-items-center rounded-full bg-red-500/80 text-white transition hover:bg-red-500 ${className ?? ''}`}
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
        <line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" />
      </svg>
    </button>
  );
}

/** Barra de temporizador amarilla + contador de segundos restantes */
function CountdownBar({ total, remaining }: { total: number; remaining: number }) {
  const pct = total > 0 ? Math.max(0, Math.min(100, (remaining / total) * 100)) : 0;
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between text-[10px] font-bold text-yellow-400">
        <span>{Math.max(0, Math.ceil(remaining))}s</span>
        <span>Auto-cierre</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full bg-yellow-400 transition-all duration-1000 ease-linear" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function AdBanner({ ad, compact = false }: { ad: AdConfig; compact?: boolean }) {
  const c = ad.content;
  const h = compact ? 'h-10' : 'h-28';
  // Si el usuario eligió "seguir sin anuncios" (adblocker), mostramos el estado
  // degradado: no se cargan imágenes ni creatividad real.
  const adBlocked = isAdBlockContinue();
  const [imgError, setImgError] = useState(false);
  if (adBlocked || (c.placeholder && !c.image)) {
    const text = adBlocked ? 'Desactivado por adblocker' : 'Próximamente';
    return (
      <div className={`flex ${h} w-full flex-col items-center justify-center rounded-lg border border-dashed border-yellow-500/40 bg-yellow-500/5 px-3 text-center`}>
        <p className="text-[11px] font-bold text-yellow-400">{text}</p>
        {!compact && <p className="mt-0.5 text-[10px] leading-snug text-neutral-400">
          {adBlocked ? 'Has elegido no ver anuncios. Este bloque no puede mostrarse.' : 'Estamos verificando la app y necesitamos más tráfico. Aquí aparecerá el anuncio real.'}
        </p>}
      </div>
    );
  }
  if (c.format === 'image' && c.image) {
    if (imgError) {
      return (
        <div className={`flex ${h} w-full flex-col items-center justify-center rounded-lg border border-dashed border-red-500/40 bg-red-500/5 px-3 text-center`}>
          <p className="text-[11px] font-bold text-red-400">Error de anuncio</p>
          {!compact && <p className="mt-0.5 text-[10px] leading-snug text-neutral-400">No se pudo cargar la creatividad. Intenta de nuevo o desactiva tu bloqueador.</p>}
        </div>
      );
    }
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={c.image} alt={c.title} onError={() => setImgError(true)} className={`${h} w-full rounded-lg object-cover`} />;
  }
  const accent = c.accent || '#22d3ee';
  const isSponsored = c.source && c.source !== 'external';
  // Patrocinados de Ciszu Network: gradiente vibrante + brillo superior + shimmer animado.
  return (
    <div
      className={`relative flex ${h} w-full items-center justify-center gap-3 overflow-hidden rounded-lg`}
      style={{ background: isSponsored
        ? `linear-gradient(135deg, ${accent}, ${accent}99 55%, ${accent}66)`
        : `linear-gradient(135deg, ${accent}2e, ${accent}d9)` }}
    >
      {isSponsored && <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/25 to-transparent" />}
      {isSponsored && <div className="pointer-events-none absolute inset-0 animate-pulse bg-gradient-to-r from-transparent via-white/10 to-transparent" />}
      {c.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={c.image} alt={c.title} className={`${compact ? 'h-8 w-8' : 'h-12 w-12'} shrink-0 object-contain drop-shadow-lg`} />
      )}
      <span className={`px-2 text-center font-bold text-white drop-shadow ${compact ? 'text-xs' : 'text-lg'}`}>{c.title}</span>
    </div>
  );
}

function AdTerms({ site, authenticated = false }: { site: string; authenticated?: boolean }) {
  const url = SITE_TERMS[site] || SITE_TERMS.ciszunetwork;
  return (
    <div className="mt-4 space-y-3">
      {/* CTA llamativo: regístrate para ver menos anuncios (oculto si ya está registrado) */}
      {!authenticated && (
        <a
          href="https://www.ciszu.run.place/register"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#22d3ee] to-[#f472b6] px-4 py-2.5 text-xs font-black uppercase tracking-widest text-black transition-all hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] shadow-[0_0_18px_rgba(58,107,240,0.35)]"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
            <polyline points="10 17 15 12 10 7" />
            <line x1="15" y1="12" x2="3" y2="12" />
          </svg>
          Regístrate y ve menos anuncios
        </a>
      )}
      {/* Términos con icono */}
      <p className="flex items-center justify-center gap-1.5 text-center text-[11px] text-neutral-500">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
        <a href={url} className="underline hover:text-neutral-300">Términos y condiciones</a>
        <span className="text-neutral-600">·</span>
        publicidad de Ciszu Network
      </p>
    </div>
  );
}

// ---------- Persistencia ----------
function readJson<T>(key: string, fb: T): T {
  if (typeof window === 'undefined') return fb;
  try { const r = window.localStorage.getItem(key); return r ? (JSON.parse(r) as T) : fb; } catch { return fb; }
}
function writeJson(key: string, v: unknown) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(key, JSON.stringify(v)); } catch { /* ignora */ }
}

// ---------- Integración con AdBlockerGuard ----------
// Si el usuario eligió "seguir usando anuncios" (local, 24h), los anuncios que
// fallan muestran "desactivado por adblocker"; si no se sabe, "error de anuncio".
const ADBLOCK_CHOICE_KEY = 'ciszu_adblock_choice';
const ADBLOCK_TTL_MS = 24 * 60 * 60 * 1000;
function isAdBlockContinue(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(ADBLOCK_CHOICE_KEY);
    if (!raw) return false;
    const c = JSON.parse(raw) as { choice?: string; at?: number };
    if (!c.choice || !c.at || Date.now() - c.at > ADBLOCK_TTL_MS) return false;
    return c.choice === 'continue';
  } catch {
    return false;
  }
}

// ---------- Registro de impresión en DB (telemetría del sistema ADS) ----------
// Se inserta directamente en Supabase (RLS permite INSERT a anon/authenticated).
// No se usa una Vercel Function: las impresiones son frecuentes y no críticas.
const ADS_IMPRESSION_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://obwzzmbvkrcscqwptlqo.supabase.co';
const ADS_IMPRESSION_SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
let adsImpressionBusy = false;
function recordImpression(site: string, ad: AdConfig, userId?: string | null) {
  if (typeof window === 'undefined' || adsImpressionBusy || !ADS_IMPRESSION_SUPABASE_KEY) return;
  adsImpressionBusy = true;
  fetch(`${ADS_IMPRESSION_SUPABASE_URL}/rest/v1/ads_impressions`, {
    method: 'POST',
    keepalive: true,
    headers: {
      apikey: ADS_IMPRESSION_SUPABASE_KEY,
      Authorization: `Bearer ${ADS_IMPRESSION_SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      'Content-Profile': 'ciszunetwork',
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      site,
      ad_id: ad.id,
      ad_type: ad.type,
      ad_source: ad.content.source ?? 'external',
      user_id: userId ?? null,
    }),
  }).then((r) => r.text()).catch(() => { /* telemetría no bloqueante */ }).finally(() => {
    adsImpressionBusy = false;
  });
}

// ---------- Duración total por formato/tipo ----------
export function adDurationSec(ad: AdConfig): number {
  const c = ad.content;
  const f = c.format ?? 'sponsored';
  const base = c.durationSec ?? (f === 'video' ? AD_TIMING.videoBaseSec : f === 'image' ? AD_TIMING.imageSec : AD_TIMING.sponsoredSec);
  const isCenter = ad.type === 'intrusive' || ad.type === 'reward';
  if (f === 'video') return base + (isCenter ? base : Math.ceil(base / 2));
  return isCenter ? base * 2 : base;
}

// ---------- Auto-cierre con contador (sponsored/image/video en 2 fases) ----------
function useAutoClose(ad: AdConfig, onDone: () => void) {
  const c = ad.content;
  const isCenter = ad.type === 'intrusive' || ad.type === 'reward';
  const isVideo = c.format === 'video' && !!c.videoSrc;
  const base = c.durationSec ?? (c.format === 'video' ? AD_TIMING.videoBaseSec : c.format === 'image' ? AD_TIMING.imageSec : AD_TIMING.sponsoredSec);
  const [remaining, setRemaining] = useState(adDurationSec(ad));
  const [phase, setPhase] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDoneRef.current();
  }, []);

  // Resetear SIEMPRE el temporizador y el flag cuando cambia el anuncio (ad.id):
  // evita que un anuncio nuevo herede un contador ya gastado o un doneRef viejo
  // que lo cierra antes de tiempo o que no se reinicie al cambiar de anuncio.
  useEffect(() => {
    setRemaining(adDurationSec(ad));
    setPhase(0);
    doneRef.current = false;
    if (isVideo && videoRef.current) {
      videoRef.current.currentTime = 0;
      void videoRef.current.play().catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ad.id]);

  useEffect(() => {
    if (isVideo && phase === 0) {
      setRemaining(base);
      const v = videoRef.current;
      if (v) { v.currentTime = 0; void v.play().catch(() => {}); }
    }
    const iv = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) { window.clearInterval(iv); return 0; }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ad.id, phase]);

  // Cierre cuando el contador llega a 0 (fuera del updater de setState, que en
  // React 18+ puede ejecutarse dos veces y disparar el cierre prematuro).
  useEffect(() => {
    if (remaining <= 0 && !doneRef.current) {
      finish();
    }
  }, [remaining, finish]);

  const handleVideoEnded = useCallback(() => {
    if (!isVideo) return;
    if (phase === 0) {
      setPhase(1);
      setRemaining(isCenter ? base : Math.ceil(base / 2));
      const v = videoRef.current;
      if (v) { v.currentTime = 0; void v.play().catch(() => {}); }
    } else {
      finish();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isCenter, base, finish, isVideo]);

  return { remaining, total: adDurationSec(ad), phase, videoRef, handleVideoEnded };
}

// ---------- Provider ----------
// ---------- Debug local de ads (devcon) ----------
// Config en localStorage['ciszu_ads_debug'] (o vía endpoint /api/ads/debug en
// desarrollo, que el devcon escribe en local-logs/ads_debug.json). Permite
// forzar anuncios en local para depurar: webs seleccionadas, tipo, intervalo
// corto, tercero/oficial, recompensa, y limpiar/eliminar anuncios en pantalla.
export interface AdsDebugConfig {
  enabled: boolean;
  sites?: string[];
  types?: AdType[];
  intervalSec?: number;
  source?: AdSource | 'any';
  requireReward?: boolean;
}

/**
 * Push de anuncio forzado desde la devcon (punto H). Es un anuncio que DEBE
 * aparecer YA, independientemente del intervalo/cooldown/periodo de gracia,
 * con aviso claro de que fue enviado por la devcon (badge "enviado por devcon").
 * La devcon lo escribe en test/website/debug/local-logs/ads_push.json; en dev
 * la web lo lee vía GET /api/ads/push.
 */
export interface AdsPushConfig {
  enabled: boolean;
  /** Identificador estable del origen (p. ej. `global-<id>`); si falta se usa createdAt. */
  id?: string;
  sites?: string[];
  /** Webs con anuncios DESACTIVADOS (por website, reactivaciones/desactivaciones). */
  disabledSites?: string[];
  title: string;
  description: string;
  cta: string;
  href: string;
  type?: AdType;
  source?: AdSource;
  /** Marca oficial a usar como isotipo (opcional). */
  brand?: string;
  /** true = anuncio de recompensa forzado. */
  requireReward?: boolean;
  /** timestamp de creación (para deduplicar el mismo push). */
  createdAt: number;
}

export function buildPushAd(push: AdsPushConfig, site: string): AdConfig {
  const type: AdType = push.type ?? 'intrusive';
  const source: AdSource = push.source ?? (push.brand as AdSource) ?? 'external';
  const accent = SITE_ACCENT[site] || (push.brand ? SITE_ACCENT[push.brand] : null) || '#22d3ee';
  const image = push.brand && push.brand !== 'external' ? (ISOTIPO[push.brand as keyof typeof ISOTIPO] ?? ISOTIPO.ciszunetwork) : undefined;
  return {
    id: `devcon-push-${push.createdAt}`,
    type,
    placement: type === 'optional' ? 'body' : type === 'particulares' ? 'corner' : 'center',
    minIntervalSec: 0,
    rewardWaitSec: push.requireReward ? 5 : undefined,
    content: {
      title: push.title,
      description: push.description,
      cta: push.cta,
      href: push.href,
      accent,
      image,
      format: 'sponsored',
      source,
      closable: type === 'intrusive' || type === 'reward',
      debugPush: true,
    },
  };
}

const ADS_DEBUG_KEY = 'ciszu_ads_debug';

export function readAdsDebug(): AdsDebugConfig | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ADS_DEBUG_KEY);
    if (!raw) return null;
    const c = JSON.parse(raw) as AdsDebugConfig;
    return c && c.enabled ? c : null;
  } catch {
    return null;
  }
}

/** Escribe la config de debug (la lee AdsProvider al arrancar y en cada show). */
export function setAdsDebug(config: AdsDebugConfig) {
  if (typeof window === 'undefined') return;
  try { window.localStorage.setItem(ADS_DEBUG_KEY, JSON.stringify(config)); } catch { /* ignora */ }
}

export function clearAdsDebug() {
  if (typeof window === 'undefined') return;
  try { window.localStorage.removeItem(ADS_DEBUG_KEY); } catch { /* ignora */ }
}

export function AdsProvider({
  site,
  children,
  catalog = DEFAULT_AD_CATALOG,
  authenticated = false,
  premium = false,
  staff = false,
  mandatoryAds = false,
  launcher = false,
  userId = null,
}: AdsProviderProps) {
  const [current, setCurrent] = useState<AdConfig | null>(null);
  const [floatingActive, setFloatingActive] = useState(false);
  // Staff y premium no ven anuncios (ni indicadores/pills) salvo que staff
  // active los anuncios obligatorios desde su panel.
  const adsSuppressed = (premium || staff) && !mandatoryAds;
  const adsSuppressedRef = useRef(adsSuppressed);
  adsSuppressedRef.current = adsSuppressed;
  // Cookies rechazadas → anuncios (servicio opcional) DESACTIVADOS en vivo.
  const consent = useCookieConsent();
  const hobby = useHobbyBlock();
  // En modo Hobby los anuncios quedan desactivados (el sitio no debe ser comercial).
  const hobbyAdsBlocked = !hobby.ready || hobby.isBlocked('ads');
  const adsRejected = consent === 'rejected' || hobbyAdsBlocked;
  const dismissedRef = useRef<Record<string, true>>({});
  const seenRef = useRef<Record<string, number>>({});
  const claimedRef = useRef<Record<string, number>>({});
const lastShownRef = useRef<string | null>(null);
  const lastActivityRef = useRef(Date.now());
  const hydrated = useRef(false);
  // Cooldown por superficie (placement): tras cerrar un anuncio pasivo, se
  // espera 60-120s antes de mostrar otro en ESA superficie. Esquina e inferior
  // son independientes.
  const cooldownUntilRef = useRef<Record<string, number>>({});

const dKey = `ciszu_ads_${site}_dismissed`;
  const sKey = `ciszu_ads_${site}_seen`;
  const cKey = `ciszu_ads_${site}_claimed`;

  // Periodo de gracia: 10s sin anuncios desde que se entra a la página (independiente del rango).
  const graceUntilRef = useRef(Date.now() + 10000);

// Catálogo: acento por site + NO anunciar el propio sitio + balance 25/75 se
  // resuelve en el pick (trigger). Premium = sin anuncios; autenticado = sin
  // anuncios de footer/opcionales (se mantienen esquina y tras-acción).
  // Debug local (devcon): filtra por sitios/tipos/fuente y acorta el intervalo.
  const debugRef = useRef<AdsDebugConfig | null>(null);
  const [debugTick, setDebugTick] = useState(0);
  useEffect(() => {
    debugRef.current = readAdsDebug();
    setDebugTick((t) => t + 1);
    // En desarrollo, también lee el archivo que escribe el devcon
    // (local-logs/ads_debug.json vía /api/ads/debug) cada 2s.
    if (process.env.NODE_ENV === 'development') {
      const poll = () => {
        fetch('/api/ads/debug', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((c: AdsDebugConfig | null) => {
            if (c && c.enabled) debugRef.current = c;
            else if (c) debugRef.current = null;
            setDebugTick((t) => t + 1);
          })
          .catch(() => { /* local dev sin endpoint: ignora */ });
      };
      poll();
      const iv = window.setInterval(poll, 2000);
      return () => window.clearInterval(iv);
    }
  }, []);

  // ── Push de anuncio forzado (devcon + globales) ──
  // 1) Devcon local: lee /api/ads/push (ads_push.json, solo responde en dev).
  // 2) Globales (producción): hace polling a ciszunetwork.global_ads vía Supabase
  //    (mismo patrón que GlobalAdvisor/GlobalDisclaimer). Respeta el kill switch
  //    global (global_ads_settings) y confirma entrega por sitio
  //    (global_ads_deliveries) para que el devcon espere con --wait.
  // Si hay un push activo para este site que NO se ha mostrado aún, se muestra
  // AHORA mismo (ignora cooldown/intervalo/periodo de gracia).
  // Deduplicación por ORIGEN: cada push (local o global) se muestra una sola
  // vez. Antes se guardaba un único `createdAt`; con varios anuncios globales
  // (o con push local + global a la vez) cada poll volvía a aplicar los
  // antiguos y el anuncio se re-mostraba en bucle.
  const pushShownRef = useRef<Set<string>>(new Set());
  const applyPush = (push: AdsPushConfig | null) => {
    if (launcher || adsSuppressedRef.current) return;
    if (!push || !push.enabled) return;
    if (push.sites?.length && !push.sites.includes(site)) return;
    if (push.disabledSites?.includes(site)) return;
    const key = push.id ?? `devcon-push-${push.createdAt}`;
    if (pushShownRef.current.has(key)) return;
    pushShownRef.current.add(key);
    const ad = buildPushAd(push, site);
    if (ad) setCurrent(ad);
  };
  useEffect(() => {
    // /api/ads/push solo existe en desarrollo (devcon local); en producción
    // responde enabled:false. Sondearlo cada 1.5s provocaba una invocación de
    // función por sondeo en Vercel: se omite fuera de desarrollo. Los pushes
    // globales llegan por el efecto de Supabase de más abajo.
    if (launcher || process.env.NODE_ENV !== 'development') return;
    const poll = () => {
      fetch('/api/ads/push', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((p: AdsPushConfig | null) => applyPush(p))
        .catch(() => {});
    };
    poll();
    const iv = window.setInterval(poll, 1500);
    return () => window.clearInterval(iv);
  }, [site]);

  // ── Push GLOBAL (producción: ciszunetwork.global_ads vía Supabase) ──
  interface GlobalAdRow {
    id: number;
    title: string;
    description: string;
    cta: string;
    href: string;
    type: AdType;
    source_web: string;
    brand: string | null;
    require_reward: boolean;
    target: string;
    expires_at: string | null;
    created_at: string;
  }
  const globalAdsRef = useRef(false);
  useEffect(() => {
    if (hobbyAdsBlocked || launcher) return;
    const ADS_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://obwzzmbvkrcscqwptlqo.supabase.co';
    const ADS_SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
    const headers = {
      apikey: ADS_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${ADS_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      'Accept-Profile': 'ciszunetwork',
    };
    let killed = false;

    const confirmDelivery = (id: number) => {
      if (typeof window === 'undefined') return;
      fetch(`${ADS_SUPABASE_URL}/rest/v1/global_ads_deliveries?ad_id=eq.${id}&site=eq.${site}`, {
        method: 'POST',
        headers: { ...headers, 'Content-Profile': 'ciszunetwork', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ ad_id: id, site }),
      }).then((r) => r.text() /* consumir body: evita ERR_ABORTED */).catch(() => { /* telemetría no bloqueante */ });
    };

    const pollGlobal = () => {
      // Kill switch global: si está apagado, no mostrar anuncios globales.
      fetch(`${ADS_SUPABASE_URL}/rest/v1/global_ads_settings?id=eq.1&select=enabled`, { headers, cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((settings: { enabled: boolean }[] | null) => {
          const enabled = Array.isArray(settings) && settings.length ? settings[0].enabled : true;
          killed = !enabled;
        })
        .catch(() => { /* fail-open: seguir como activo */ });
      fetch(
        `${ADS_SUPABASE_URL}/rest/v1/global_ads?select=id,title,description,cta,href,type,source_web,brand,require_reward,target,expires_at,created_at&order=created_at.asc&limit=10`,
        { headers, cache: 'no-store' }
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((rows: GlobalAdRow[] | null) => {
          if (killed || !Array.isArray(rows)) return;
          const now = Date.now();
          for (const row of rows) {
            if (row.expires_at && new Date(row.expires_at).getTime() < now) continue;
            const targets = String(row.target || 'global').split(',').map((t) => t.trim());
            const siteToCheck = site === 'ciszu' ? ['ciszu', 'ciszunetwork'] : [site];
            if (row.target !== 'global' && !siteToCheck.some((s) => targets.includes(s))) continue;
            const push: AdsPushConfig = {
              enabled: true,
              id: `global-${row.id}`,
              sites: row.target === 'global' ? undefined : targets,
              title: row.title,
              description: row.description,
              cta: row.cta,
              href: row.href,
              type: row.type,
              source: (row.source_web as AdSource) || 'external',
              brand: row.brand ?? undefined,
              requireReward: row.require_reward,
              createdAt: Date.parse(row.created_at),
            };
            // La web ya recibió el anuncio -> confirmar entrega (para el --wait del devcon).
            confirmDelivery(row.id);
            applyPush(push);
          }
        })
        .catch(() => {});
    };

    pollGlobal();
    const iv = window.setInterval(() => {
      if (document.visibilityState === 'visible') pollGlobal();
    }, 60000);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site, hobbyAdsBlocked]);

  const effective = useMemo(() => {
    // Cookies rechazadas / modo Hobby → catálogo vacío: show/trigger devuelven
    // null, no se registran impresiones ni se trackea. Premium → sin anuncios.
    // Launcher → solo anuncios tras acción (intrusive/reward).
    if (consent === 'rejected' || hobbyAdsBlocked) return [];
    if (adsSuppressed) return [];
    const accent = SITE_ACCENT[site] || '#22d3ee';
    const host = SITE_URL[site] ? new URL(SITE_URL[site]).host : '';
    const dbg = debugRef.current;
    const debugForThisSite = dbg && dbg.enabled && (!dbg.sites?.length || dbg.sites.includes(site));
    const intervalSec = debugForThisSite && dbg.intervalSec ? dbg.intervalSec : undefined;
    // Usuarios registrados (CISZU ID): menos anuncios → la MITAD de frecuencia.
    // Se duplica el minIntervalSec de los periódicos (esquina/banner) y los
    // opcionales de footer ya se filtran para autenticados. Premium: sin
    // anuncios (solo los tras-acción). (Punto E del sistema ADS.)
    const authedMul = authenticated && !premium && !mandatoryAds ? 2 : 1;
    // El filtro de "no anunciar el propio sitio" se anula en debug: el devcon
    // permite forzar cualquier anuncio (incluida la propia web) para depurar.
    // Los anuncios TRAS ACCIÓN (intrusive/reward) tampoco se filtran: nacen de
    // una acción explícita del usuario (p. ej. el post-partida de MuzicMania)
    // y deben mostrarse SIEMPRE (política AD_SYSTEM: retry hasta que aparezca).
    // El pool post-partida (game_end) ya excluye la propia web por construcción
    // (mismas creatividades que la esquina, sin la marca del sitio activo).
    const filterSelf = debugForThisSite ? false : true;
    return catalog
      .filter((a) => filterSelf ? (!host || a.type === 'intrusive' || a.type === 'reward' || !a.content.href.includes(host)) : true)
      .filter((a) => !launcher || a.type === 'intrusive' || a.type === 'reward')
      .filter((a) => !(authenticated && !premium && !mandatoryAds && a.type === 'optional'))
      .filter((a) => !(debugForThisSite && dbg.types?.length && !dbg.types.includes(a.type)))
      .filter((a) => !(debugForThisSite && dbg.source && dbg.source !== 'any' && (a.content.source ?? 'external') !== dbg.source))
      .filter((a) => !(debugForThisSite && dbg.requireReward && a.type !== 'reward'))
      .map((a) => intervalSec
        ? { ...a, minIntervalSec: intervalSec, content: { ...a.content, accent: a.content.accent || accent } }
        : {
            ...a,
            minIntervalSec: (a.minIntervalSec ?? 0) * authedMul,
            content: { ...a.content, accent: a.content.accent || accent },
          });
  }, [catalog, site, authenticated, premium, staff, mandatoryAds, adsSuppressed, launcher, debugTick, consent, hobbyAdsBlocked]);

  // Si el usuario rechaza cookies en vivo, se activa el modo Hobby, la página
  // corre en el launcher o los anuncios quedan suprimidos (staff/premium), se
  // limpia cualquier anuncio que esté en pantalla.
  useEffect(() => {
    if (consent === 'rejected' || hobbyAdsBlocked || launcher || adsSuppressed) {
      setCurrent(null);
      setFloatingActive(false);
    }
  }, [consent, hobbyAdsBlocked, launcher, adsSuppressed]);

useEffect(() => {
    // Al entrar (cada página) se REINICIA el pull de anuncios: `seenRef` no se
    // carga de localStorage (los anuncios vuelven a estar disponibles). El
    // cooldown por superficie (en memoria) controla la frecuencia entre
    // anuncios (60-120s tras cerrar uno). Solo los descartados manualmente
    // persisten (dismissed) para no repetir lo que el usuario cerró con X.
    dismissedRef.current = readJson(dKey, {});
    seenRef.current = {};
    claimedRef.current = readJson(cKey, {});
    // Cooldown inicial al entrar: esquina 20s, banner inferior 45s (independiente).
    // El hint "Próximo anuncio en Xs" refleja este tiempo; así no se bombardea
    // al usuario con un anuncio inmediato al cargar.
    const dbg = debugRef.current;
    if (launcher || adsSuppressed) {
      // Launcher / staff / premium: sin anuncios ni aviso "Próximo anuncio".
      cooldownUntilRef.current = {};
      setCurrent(null);
      setFloatingActive(false);
    } else if (!(dbg && dbg.enabled)) {
      // Autenticados: cooldown inicial el DOBLE (40s esquina, 90s banner).
      const mul = authenticated && !premium ? 2 : 1;
      cooldownUntilRef.current = { corner: Date.now() + 20000 * mul, body: Date.now() + 45000 * mul };
    } else {
      cooldownUntilRef.current = {};
    }
    hydrated.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [site, adsSuppressed]);

// Detección de inactividad: cualquier interacción reinicia el contador.
  useEffect(() => {
    const reset = () => { lastActivityRef.current = Date.now(); };
    window.addEventListener('pointermove', reset);
    window.addEventListener('keydown', reset);
    window.addEventListener('scroll', reset, true);
    return () => {
      window.removeEventListener('pointermove', reset);
      window.removeEventListener('keydown', reset);
      window.removeEventListener('scroll', reset, true);
    };
  }, []);

  // Si el usuario abandona la página (recarga/cierre) con un anuncio de recompensa
  // activo SIN reclamar, la recompensa se pierde: se marca como vista/reclamada para
  // que no pueda reclamarla en la siguiente visita sin verla otra vez.
  useEffect(() => {
    const onLeave = () => {
      if (current && current.type === 'reward' && !claimedRef.current[current.id]) {
        claimedRef.current[current.id] = Date.now();
        writeJson(cKey, claimedRef.current);
        trackEvent('ad_reward_lost', { ad_id: current.id, site });
      }
    };
    window.addEventListener('beforeunload', onLeave);
    window.addEventListener('pagehide', onLeave);
    return () => {
      window.removeEventListener('beforeunload', onLeave);
      window.removeEventListener('pagehide', onLeave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, cKey, site]);

  const isInactive = useCallback(
    () => Date.now() - lastActivityRef.current > AD_TIMING.inactiveThresholdSec * 1000,
    []
  );

const markSeen = useCallback((id: string) => {
    seenRef.current[id] = Date.now();
    writeJson(sKey, seenRef.current);
    const ad = effective.find((a) => a.id === id);
    if (ad) recordImpression(site, ad, userId);
  }, [sKey, effective, site, userId]);

const show = useCallback((id: string): AdConfig | null => {
    if (adsSuppressed) return null;
    const ad = effective.find((a) => a.id === id);
    if (!ad) return null;
    if (launcher && ad.type !== 'intrusive' && ad.type !== 'reward') return null;
    // Periodo de gracia 10s: se ignora si el debug local (devcon) está activo
    // para este site y para anuncios tras acción (intrusive/reward).
    const dbg = debugRef.current;
    const debugForThisSite = dbg && dbg.enabled && (!dbg.sites?.length || dbg.sites.includes(site));
    if (!debugForThisSite && ad.type !== 'intrusive' && ad.type !== 'reward' && Date.now() < graceUntilRef.current) return null;
    if (dismissedRef.current[id]) return null;
    const last = seenRef.current[id] ?? 0;
    const interval = (ad.minIntervalSec ?? 0) * 1000;
    if (interval > 0 && Date.now() - last < interval) return null;
    markSeen(id);
    lastShownRef.current = id;
    setCurrent(ad);
    trackEvent('ad_impression', { ad_id: id, ad_type: ad.type, placement: ad.placement, site });
    return ad;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effective, launcher, markSeen, site, adsSuppressed]);

const trigger = useCallback((type: AdType, placement: string): AdConfig | null => {
    // Cooldown por superficie: al cerrar un anuncio pasivo se espera 60-120s
    // (independiente por esquina / inferior). Si el cooldown no ha pasado, no
    // se muestra nada (el hint "Próximo anuncio en Xs" refleja el tiempo).
    const now = Date.now();
    if (cooldownUntilRef.current[placement] && now < cooldownUntilRef.current[placement]) return null;
    const valid = effective.filter((ad) => {
      if (ad.type !== type || ad.placement !== placement) return false;
      if (dismissedRef.current[ad.id]) return false;
      return true;
    });
    if (valid.length === 0) return null;
    // Pasivos: balance 25% patrocinado / 75% terceros. El tras-partida
    // (game_end) usa el mismo pool de creatividades que la esquina, así que
    // aplica el mismo balance.
    let pool = valid;
    if (type === 'particulares' || type === 'optional' || (type === 'intrusive' && placement === 'game_end')) {
      const sponsored = valid.filter((a) => a.content.source !== 'external');
      const real = valid.filter((a) => a.content.source === 'external');
      if (sponsored.length > 0 && real.length > 0) {
        pool = Math.random() < AD_TIMING.sponsoredWeight ? sponsored : real;
      } else {
        pool = sponsored.length > 0 ? sponsored : real;
      }
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return show(pick.id);
  }, [effective, show]);

const dismiss = useCallback(() => {
    if (!current) return;
    const ad = current;
    trackEvent('ad_dismiss', { ad_id: ad.id, ad_type: ad.type, site });
    if (ad.type === 'optional' || ad.type === 'particulares') {
      // Cooldown tras cierre de un pasivo: 60-120s (aleatorio), por superficie.
      const secs = Math.floor(Math.random() * (120 - 60) + 60);
      cooldownUntilRef.current[ad.placement] = Date.now() + secs * 1000;
    }
    setCurrent(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, site]);

const rewardStatus = useCallback((ad: AdConfig): RewardStatus => {
    if (ad.type !== 'reward') return { canClaim: false, remainingSec: 0 };
    const last = seenRef.current[ad.id] ?? 0;
    const wait = (ad.rewardWaitSec ?? 0) * 1000;
    const elapsed = Date.now() - last;
    if (elapsed >= wait) return { canClaim: true, remainingSec: 0 };
    return { canClaim: false, remainingSec: Math.ceil((wait - elapsed) / 1000) };
  }, []);

  const claimReward = useCallback((ad: AdConfig): boolean => {
    if (ad.type !== 'reward') return false;
    const status = rewardStatus(ad);
    if (!status.canClaim) return false;
    claimedRef.current[ad.id] = Date.now();
    writeJson(cKey, claimedRef.current);
    trackEvent('ad_reward_claimed', { ad_id: ad.id, site });
    setCurrent(null);
    return true;
  }, [rewardStatus, cKey, site]);

const getNextPeriodicAdIn = useCallback((): number => {
    if (launcher || adsSuppressed) return 0;
    const now = Date.now();
    let min = Infinity;
    // Cooldown por superficie: si alguno está en cooldown, devolver el menor.
    for (const due of Object.values(cooldownUntilRef.current)) {
      if (due > now) min = Math.min(min, due - now);
    }
    // Considerar también el minIntervalSec por anuncio (por si un anuncio aún no
    // está "maduro" para reaparecer).
    for (const a of effective) {
      if (a.type !== 'particulares' && a.type !== 'optional') continue;
      if (!a.minIntervalSec) continue;
      if (dismissedRef.current[a.id]) continue;
      const last = seenRef.current[a.id] ?? 0;
      const due = last + a.minIntervalSec * 1000;
      if (due > now) min = Math.min(min, due - now);
    }
    return Number.isFinite(min) ? min : 0;
  }, [effective, launcher, adsSuppressed]);

const clearCurrent = useCallback(() => {
    setCurrent(null);
    setFloatingActive(false);
  }, []);

  // Escucha el evento 'ciszu:ads:clear' (devcon / debug local) para limpiar
  // los anuncios en pantalla al instante. Un POST a /api/ads/clear lo dispara.
  useEffect(() => {
    const onClear = () => clearCurrent();
    window.addEventListener('ciszu:ads:clear', onClear);
    return () => window.removeEventListener('ciszu:ads:clear', onClear);
  }, [clearCurrent]);

  const value = useMemo<AdsContextValue>(
    () => ({ site, catalog: effective, current, authenticated, launcher, premium, staff, mandatoryAds, adsSuppressed, show, trigger, dismiss, rewardStatus, claimReward, floatingActive, setFloatingActive, getNextPeriodicAdIn, isInactive, clearCurrent }),
    [site, effective, current, authenticated, launcher, premium, staff, mandatoryAds, adsSuppressed, show, trigger, dismiss, rewardStatus, claimReward, floatingActive, getNextPeriodicAdIn, isInactive, clearCurrent]
  );

  // Escucha el evento 'ciszu:ads:external' (ads GLOBALES desde la BD vía
  // GlobalAds): muestra el anuncio al instante (ignora cooldown/intervalo).
  useEffect(() => {
    const onExternal = (e: Event) => {
      if (hobbyAdsBlocked || launcher || adsSuppressedRef.current) return;
      const detail = (e as CustomEvent<AdConfig | null>).detail;
      if (!detail) return;
      markSeen(detail.id);
      lastShownRef.current = detail.id;
      setCurrent(detail);
    };
    window.addEventListener('ciszu:ads:external', onExternal);
    return () => window.removeEventListener('ciszu:ads:external', onExternal);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markSeen, hobbyAdsBlocked]);

  return (
<AdsContext.Provider value={value}>
      {children}
      {hydrated.current && <AdModalInner />}
    </AdsContext.Provider>
  );
}

export function useAds(): AdsContextValue {
  const ctx = useContext(AdsContext);
  if (!ctx) throw new Error('useAds debe usarse dentro de <AdsProvider>');
  return ctx;
}

export function useAdsSafe(): AdsContextValue | null {
  return useContext(AdsContext);
}

// ---------- Estilos ----------
const ADS_CSS = `
@keyframes ciszu-ad-pop { from { opacity: 0; transform: translate(-50%,-48%) scale(.92); } to { opacity: 1; transform: translate(-50%,-50%) scale(1); } }
@keyframes ciszu-ad-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ciszu-ad-rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: translateY(0); } }
@keyframes ciszu-ad-shrink { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: scale(1); } }
`;

// ---------- Modal central (SOLO tras acción específica) ----------
function AdModalInner() {
  const { current, dismiss, rewardStatus, claimReward, site, authenticated, launcher, adsSuppressed } = useAds();
  const overlayTarget = useOverlayPortalTarget();
  const [confirmLoss, setConfirmLoss] = useState(false);

  // useAutoClose no puede ser condicional; usamos un AdConfig vacío como guard.
  const timer = useAutoClose(current ?? ({ type: 'intrusive', placement: '', content: { title: '', description: '', cta: '', href: '#' } } as AdConfig), dismiss);

  useEffect(() => { setConfirmLoss(false); }, [current?.id]);

  if (!current || adsSuppressed) return null;
  // SOLO centro para los que nacen de una acción (intrusivo/recompensa).
  // Los pasivos (particulares/optional) se muestran en esquina/banner, NUNCA al centro.
  if (current.type !== 'intrusive' && current.type !== 'reward') return null;
  if (launcher && current.type !== 'intrusive' && current.type !== 'reward') return null;
  const portalTarget = overlayTarget ?? (typeof document !== 'undefined' ? document.body : null);
  const ad = current;
  const status = rewardStatus(ad);
  const isReward = ad.type === 'reward';
  const c = ad.content;
  const closable = c.closable !== false;

  const onCta = () => {
    if (isReward) { claimReward(ad); return; }
    // Con adblocker elegido, el clic en anuncio muestra el error y re-abre el modal.
    if (isAdBlockContinue()) {
      trackEvent('ad_blocked_click', { ad_id: ad.id, site });
      window.dispatchEvent(new CustomEvent('ciszu:adblock-click'));
      return;
    }
    trackEvent('ad_click', { ad_id: ad.id, ad_type: ad.type, href: c.href });
    window.open(c.href, '_blank', 'noopener,noreferrer');
    dismiss();
  };

  const onClose = () => {
    if (isReward) { setConfirmLoss(true); return; } // avisa de la pérdida de recompensa
    dismiss();
  };

  return createPortal(
    <div aria-modal="true" role="dialog" className="fixed inset-0 z-[800] flex items-center justify-center">
      <style>{ADS_CSS}</style>
      <div onClick={() => closable && onClose()} className="absolute inset-0 bg-black/70 backdrop-blur-md" style={{ animation: 'ciszu-ad-fade .25s ease-out' }} />
      <div
        className="relative w-[min(94vw,500px)] rounded-2xl border border-white/10 bg-[#0b0e14] p-6 shadow-2xl"
        style={{ animation: 'ciszu-ad-pop .35s cubic-bezier(.16,1,.3,1)' }}
      >
        <AdClose onClick={onClose} closable={closable} className="absolute -right-2.5 -top-2.5 z-20 h-9 w-9" />
        <AdLabel />
        {c.debugPush && (
          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-400/40 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-300">
            <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            Enviado por devcon
          </span>
        )}
        <div className="mb-3">
          {c.format === 'video' && c.videoSrc ? (
            <video ref={timer.videoRef} src={c.videoSrc} muted autoPlay playsInline className="h-32 w-full rounded-lg bg-black object-contain" onEnded={timer.handleVideoEnded} />
          ) : (
            <AdBanner ad={ad} />
          )}
        </div>
        <h3 className="text-lg font-bold text-white">{c.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-neutral-300">{c.description}</p>

        {isReward && (
          <div className="mt-3 rounded-lg border border-white/10 bg-white/5 p-3 text-center">
            {status.canClaim ? (
              <p className="text-sm font-semibold text-green-400">Recompensa disponible: la mitad</p>
            ) : (
              <p className="text-sm text-neutral-400">Espera <span className="font-bold text-white">{status.remainingSec}s</span> para reclamar</p>
            )}
          </div>
        )}

        <AdTerms site={site} authenticated={authenticated} />

        <CountdownBar total={timer.total} remaining={timer.remaining} />

        <button
          onClick={onCta}
          disabled={isReward && !status.canClaim}
          className="mt-4 w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          style={{ background: c.accent || '#22d3ee' }}
        >
          {isReward ? (status.canClaim ? c.cta : 'Espera para reclamar') : c.cta}
        </button>

        {confirmLoss && isReward && (
          <div className="absolute inset-0 z-30 flex items-center justify-center rounded-2xl bg-black/85 p-6" style={{ animation: 'ciszu-ad-fade .2s ease-out' }}>
            <div className="w-full text-center">
              <p className="text-sm font-bold text-yellow-400">Vas a perder la recompensa</p>
              <p className="mt-2 text-xs leading-relaxed text-neutral-300">Si cierras este anuncio perderás la mitad de puntos extra de tu próxima partida.</p>
              <div className="mt-4 flex gap-2">
                <button onClick={() => setConfirmLoss(false)} className="flex-1 rounded-lg px-3 py-2 text-xs font-semibold text-white transition hover:bg-white/10">Seguir viendo</button>
                <button onClick={dismiss} className="flex-1 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white transition hover:bg-red-500">Cerrar y perder</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    portalTarget || document.body
  );
}

// ---------- Floating corner ad ----------
function AdFloating() {
  const { current, dismiss, site, authenticated, floatingActive, setFloatingActive, getNextPeriodicAdIn, isInactive, launcher, adsSuppressed } = useAds();
  const [showHint, setShowHint] = useState(false);
  const [hintIn, setHintIn] = useState(0);

  useEffect(() => {
    if (!current && !floatingActive) {
      const inMs = getNextPeriodicAdIn();
      if (inMs <= 0) return;
      const t = setTimeout(() => setShowHint(true), Math.min(inMs, 8000));
      setHintIn(inMs);
      return () => clearTimeout(t);
    }
    if (!current) return;
    setShowHint(false);
    setHintIn(0);
  }, [current?.id, floatingActive, site]);

  if (launcher || adsSuppressed) return null;

  if (current && current.placement === 'corner' && current.type === 'particulares') {
    return (
      <div data-ciszu-float="ad" className="fixed right-4 bottom-4 z-30 animate-ciszu-ad-pop pointer-events-none">
        <div className="pointer-events-auto w-64">
          <AdBanner ad={current} />
          <AdTerms site={site} authenticated={authenticated} />
          <div className="flex justify-center mt-2">
            <button
              onClick={dismiss}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest text-yellow-400 border border-yellow-500/40 hover:bg-yellow-500/10 transition-all cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (showHint && !current) {
    return (
      <div data-ciszu-float="ad" className="fixed right-4 bottom-4 z-30 animate-ciszu-ad-rise">
        <button
          onClick={() => setFloatingActive(true)}
          className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest text-yellow-400 bg-yellow-500/10 border border-yellow-500/30 hover:bg-yellow-500/20 transition-all cursor-pointer"
        >
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          Anuncio próximo en {Math.ceil(hintIn / 1000)}s
        </button>
      </div>
    );
  }

  return null;
}

// ---------- Píldora inferior (optional) ----------
function AdPillInner() {
  const { current, dismiss, site, authenticated, launcher, adsSuppressed } = useAds();

  if (launcher || adsSuppressed) return null;
  if (current && current.placement === 'body' && current.type === 'optional') {
    return (
      <div data-ciszu-float="ad-pill" className="fixed left-1/2 -translate-x-1/2 bottom-4 z-30 w-[90%] max-w-xl animate-ciszu-ad-rise pointer-events-none">
        <div className="pointer-events-auto">
          <AdBanner ad={current} />
          <AdTerms site={site} authenticated={authenticated} />
          <div className="flex justify-center mt-2">
            <button
              onClick={dismiss}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest text-yellow-400 border border-yellow-500/40 hover:bg-yellow-500/10 transition-all cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}

export { AdFloating, AdPillInner };

// ---------- Tarjeta de anuncio pasivo (esquina / banner inferior) ----------
function PassiveAdCard({ ad, onDone, compact = false, site }: { ad: AdConfig; onDone: () => void; compact?: boolean; site: string }) {
  const c = ad.content;
  if (c.format === 'carousel' && c.carouselItems?.length) {
    return <CarouselCard ad={ad} onDone={onDone} compact={compact} site={site} />;
  }
  return <SingleAdCard ad={ad} onDone={onDone} compact={compact} site={site} />;
}

function SingleAdCard({ ad, onDone, compact, site }: { ad: AdConfig; onDone: () => void; compact: boolean; site: string }) {
  const ads = useAdsSafe();
  const c = ad.content;
  const closable = c.closable !== false;
  const timer = useAutoClose(ad, onDone);
  const isVideo = c.format === 'video' && !!c.videoSrc;

  // Modo compact (banner inferior): toast ANCHO. La fila de contenido arriba y
  // el countdown DEBAJO, a lo ancho de todo el toast (barra + contador).
  if (compact) {
    return (
      <div className="relative w-[min(94vw,560px)] rounded-xl border border-white/10 bg-[#0e1118] shadow-xl px-3 py-2">
        <AdClose onClick={onDone} closable={closable} className="absolute right-2 top-2 h-6 w-6" />
        <div className="flex items-center gap-2 pr-6">
          <span className="shrink-0 rounded bg-yellow-400 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-black">AD</span>
          {!c.placeholder && c.image && <div className="hidden h-8 w-8 shrink-0 sm:block"><img src={c.image} alt={c.title} className="h-8 w-8 object-contain" /></div>}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{c.title}</p>
            <p className="truncate text-[11px] text-neutral-400">{c.description}</p>
          </div>
          {/* Botón de acción: el banner inferior también debe permitir accionar.
              `href` es obligatorio en el catálogo; sin él no se pinta el botón. */}
          {!c.placeholder && c.href && c.href !== '#' && (
            <a
              href={c.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (isAdBlockContinue()) {
                  e.preventDefault();
                  trackEvent('ad_blocked_click', { ad_id: ad.id, site });
                  window.dispatchEvent(new CustomEvent('ciszu:adblock-click'));
                  return;
                }
                trackEvent('ad_click', { ad_id: ad.id, ad_type: ad.type, href: c.href });
              }}
              className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-black hover:brightness-110 active:scale-95 transition-transform"
              style={{ background: c.accent || '#22d3ee' }}
            >
              {c.cta || 'Ver más'}
            </a>
          )}
        </div>
        <div className="mt-1.5 w-full">
          <CountdownBar total={timer.total} remaining={timer.remaining} />
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-[min(calc(100vw-1.5rem),18rem)] rounded-xl border border-white/10 bg-[#0e1118] p-4 shadow-xl">
      <AdClose onClick={onDone} closable={closable} className="absolute right-2 top-2 h-7 w-7" />
      <span className="shrink-0 rounded bg-yellow-400 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-black">AD</span>

      <div className="mb-2">
        {isVideo ? (
          <video ref={timer.videoRef} src={c.videoSrc} muted autoPlay playsInline className="h-20 w-full rounded-lg bg-black object-contain" onEnded={timer.handleVideoEnded} />
        ) : (
          <AdBanner ad={ad} />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-white">{c.title}</p>
        <p className="truncate text-[11px] text-neutral-400">{c.description}</p>
      </div>

      {!c.placeholder && (
        <a href={c.href} target="_blank" rel="noopener noreferrer"
          onClick={(e) => {
            if (isAdBlockContinue()) {
              e.preventDefault();
              trackEvent('ad_blocked_click', { ad_id: ad.id, site });
              window.dispatchEvent(new CustomEvent('ciszu:adblock-click'));
              return;
            }
            trackEvent('ad_click', { ad_id: ad.id, ad_type: ad.type, href: c.href });
          }}
          className="mt-2 inline-block rounded-lg px-3 py-1.5 text-xs font-semibold text-black hover:brightness-110"
          style={{ background: c.accent || '#22d3ee' }}>{c.cta}</a>
      )}

      <div className="w-full">
        <CountdownBar total={timer.total} remaining={timer.remaining} />
      </div>

      <AdTerms site={site} authenticated={ads?.authenticated} />
    </div>
  );
}

function CarouselCard({ ad, onDone, compact, site }: { ad: AdConfig; onDone: () => void; compact: boolean; site: string }) {
  const ads = useAdsSafe();
  const items = ad.content.carouselItems ?? [];
  const max = Math.min(items.length, AD_TIMING.carouselMaxItems);
  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState<number>(AD_TIMING.carouselItemSec);
  const doneRef = useRef(false);

  const finish = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  }, [onDone]);

  useEffect(() => {
    const iv = window.setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          window.clearInterval(iv);
          const next = idx + 1;
          if (next >= max) { finish(); return 0; }
          setIdx(next);
          return AD_TIMING.carouselItemSec;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, max, finish]);

const item = items[idx];
  const closable = ad.content.closable !== false;

  // Modo compact (banner inferior): toast ANCHO. Fila de contenido arriba y el
  // countdown DEBAJO a lo ancho (igual que SingleAdCard). Sin countdown lateral.
  if (compact) {
    return (
      <div className="relative w-[min(94vw,560px)] rounded-xl border border-white/10 bg-[#0e1118] shadow-xl px-3 py-2">
        <AdClose onClick={finish} closable={closable} className="absolute right-2 top-2 h-6 w-6" />
        <div className="flex items-center gap-2 pr-6">
          <span className="shrink-0 rounded bg-yellow-400 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-black">AD</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-white">{item.title}</p>
            <p className="truncate text-[11px] text-neutral-400">{item.description}</p>
          </div>
          {/* Botón de acción del banner inferior (carousel). */}
          {!item.placeholder && item.href && item.href !== '#' && (
            <a
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (isAdBlockContinue()) {
                  e.preventDefault();
                  trackEvent('ad_blocked_click', { ad_id: ad.id, site });
                  window.dispatchEvent(new CustomEvent('ciszu:adblock-click'));
                  return;
                }
                trackEvent('ad_click', { ad_id: ad.id, ad_type: ad.type, href: item.href });
              }}
              className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-black hover:brightness-110 active:scale-95 transition-transform"
              style={{ background: item.accent || ad.content.accent || '#22d3ee' }}
            >
              {item.cta || 'Ver más'}
            </a>
          )}
        </div>
        <div className="mt-1.5 w-full">
          <CountdownBar total={AD_TIMING.carouselItemSec} remaining={remaining} />
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-[min(calc(100vw-1.5rem),18rem)] rounded-xl border border-white/10 bg-[#0e1118] p-4 shadow-xl">
      <AdClose onClick={finish} closable={closable} className="absolute right-2 top-2 h-7 w-7" />
      <span className="shrink-0 rounded bg-yellow-400 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none text-black">AD</span>

      <div className="mb-2"><AdBanner ad={{ ...ad, content: item }} /></div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-white">{item.title}</p>
        <p className="truncate text-[11px] text-neutral-400">{item.description}</p>
      </div>

      <a href={item.href} target="_blank" rel="noopener noreferrer"
        onClick={(e) => {
          if (isAdBlockContinue()) {
            e.preventDefault();
            trackEvent('ad_blocked_click', { ad_id: ad.id, site });
            window.dispatchEvent(new CustomEvent('ciszu:adblock-click'));
            return;
          }
          trackEvent('ad_click', { ad_id: ad.id, ad_type: ad.type, href: item.href });
        }}
        className="mt-2 inline-block rounded-lg px-3 py-1.5 text-xs font-semibold text-black hover:brightness-110"
        style={{ background: item.accent || '#facc15' }}>{item.cta}</a>

      <div className="w-full">
        <CountdownBar total={AD_TIMING.carouselItemSec} remaining={remaining} />
        {idx > 0 && (
          <p className="mt-1 text-right text-[10px] font-semibold text-yellow-400/80">Próximo anuncio en {Math.max(0, Math.ceil(remaining))}s</p>
        )}
      </div>

      <AdTerms site={site} authenticated={ads?.authenticated} />
    </div>
  );
}

// ---------- Mini "Próximo anuncio en..." (opcional/periódico, próximo e inminente) ----------
/** Icono de flecha doble a la derecha (próximo anuncio) — parpadeante. */
function NextArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 animate-pulse text-yellow-400" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
      <polyline points="13 17 18 12 13 7" /><polyline points="6 17 11 12 6 7" />
    </svg>
  );
}

/** Mini aviso "Próximo anuncio" con flecha doble parpadeante (siempre visible). */
function NextAdHint({ msUntil, now, pos, onNow }: { msUntil: number; now: number; pos: React.CSSProperties; onNow?: () => void }) {
  const overlayTarget = useOverlayPortalTarget();
  const hintMs = msUntil > 0 ? msUntil : 0;
  if (hintMs <= 0 || hintMs > 120000) return null;
  const target = overlayTarget ?? (typeof document !== 'undefined' ? document.body : null);
  if (!target) return null;
  return createPortal(
    <div className="fixed z-[50] hidden sm:block" style={pos}>
      <style>{ADS_CSS}</style>
      <div className="flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-[10px] text-neutral-400 backdrop-blur-sm" style={{ animation: 'ciszu-ad-shrink .25s ease-out' }}>
        <NextArrowIcon />
        <span>Próximo anuncio en</span>
        <span className="font-bold text-white">{Math.max(0, Math.ceil(hintMs / 1000))}s</span>
      </div>
    </div>,
    target
  );
}

// ---------- Flotante de esquina (particulares) ----------
export interface AdFloatProps { placement?: string; side?: 'bottom-left' | 'bottom-right'; className?: string }

export function AdFloat({ placement = 'corner', side = 'bottom-right', className }: AdFloatProps) {
  const ads = useAdsSafe();
  const overlayTarget = useOverlayPortalTarget();
  const [ad, setAd] = useState<AdConfig | null>(null);
  const [now, setNow] = useState(Date.now());
  const adsRef = useRef(ads);
  adsRef.current = ads;
  const ivRef = useRef<number | null>(null);

  // tryShow usa adsRef: no depende de la identidad del contexto (que cambia en
  // cada impresión/cierre). Así el scheduler no se reinicia con cada cambio.
  const tryShow = useCallback(() => {
    const a = adsRef.current;
    if (!a || a.current || a.floatingActive) return;
    const picked = a.trigger('particulares', placement);
    if (picked) { a.setFloatingActive(true); setAd(picked); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement]);

  // Scheduler: interval fijo de 1s. El control de cuándo está permitido lo hace
  // `trigger` (cooldown por superficie 60-120s tras cerrar, más debug). Al
  // mostrarse, floatingActive detiene los reintentos; al cerrarse, el cooldown
  // impide otro durante 60-120s.
  useEffect(() => {
    if (!adsRef.current) return;
    const iv = window.setInterval(tryShow, 1000);
    ivRef.current = iv;
    return () => { if (ivRef.current) window.clearInterval(ivRef.current); ivRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tick para el mini aviso "Próximo anuncio en Xs".
  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(iv);
  }, []);

  const close = useCallback(() => {
    setAd(null);
    ads?.setFloatingActive(false);
    ads?.dismiss();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ads]);

  if (!ads || ads.launcher || ads.adsSuppressed) return null;

  // Soporte a push de la devcon: si hay un anuncio forzado (ads.current) de tipo
  // esquina (particulares), se muestra AQUÍ aunque AdFloat no lo haya disparado.
  const pushAd = ads.current && ads.current.type === 'particulares' ? ads.current : null;
  const showAd = pushAd || ad;

const pos = side === 'bottom-left' ? { left: 12, bottom: 12 } : { right: 12, bottom: 12 };

  if (!showAd) {
    return <NextAdHint msUntil={ads.getNextPeriodicAdIn()} now={now} pos={pos} />;
  }

  const c = showAd.content;
  const target = overlayTarget ?? (typeof document !== 'undefined' ? document.body : null);
  if (!target) return null;
  return createPortal(
    <div className={`fixed z-[35] max-w-[calc(100vw-1.5rem)] ${className ?? ''}`} style={{ ...pos, animation: 'ciszu-ad-rise .4s ease-out' }}>
      <style>{ADS_CSS}</style>
      <PassiveAdCard ad={showAd} onDone={close} site={ads.site} />
    </div>,
    target
  );
}

// ---------- Píldora inferior (optional) ----------
export interface AdPillProps { placement?: string; side?: 'bottom-center' | 'top-center'; className?: string }

export function AdPill({ placement = 'body', side = 'bottom-center', className }: AdPillProps) {
  const ads = useAdsSafe();
  const overlayTarget = useOverlayPortalTarget();
  const [ad, setAd] = useState<AdConfig | null>(null);
  const [now, setNow] = useState(Date.now());
  const adsRef = useRef(ads);
  adsRef.current = ads;
  const ivRef = useRef<number | null>(null);

  const tryShow = useCallback(() => {
    const a = adsRef.current;
    if (!a || a.floatingActive || a.current) return;
    const picked = a.trigger('optional', placement);
    if (picked) { a.setFloatingActive(true); setAd(picked); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placement]);

  // Scheduler: interval fijo de 1s que reintenta SIEMPRE (el trigger controla
  // el timing). Así el banner inferior aparece igual que la esquina.
  useEffect(() => {
    if (!adsRef.current) return;
    const iv = window.setInterval(tryShow, 1000);
    ivRef.current = iv;
    return () => { if (ivRef.current) window.clearInterval(ivRef.current); ivRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const iv = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(iv);
  }, []);

  const close = useCallback(() => {
    setAd(null);
    ads?.setFloatingActive(false);
    ads?.dismiss();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ads]);

  if (!ads || ads.launcher || ads.adsSuppressed) return null;

  // Soporte a push de la devcon: si hay un anuncio forzado (ads.current) de tipo
  // banner inferior (optional), se muestra AQUÍ aunque AdPill no lo haya disparado.
  const pushAd = ads.current && ads.current.type === 'optional' ? ads.current : null;
  const showAd = pushAd || ad;

const pos = side === 'top-center' ? { top: 12, left: '50%', transform: 'translateX(-50%)' } : { bottom: 12, left: '50%', transform: 'translateX(-50%)' };

  if (!showAd) {
    return <NextAdHint msUntil={ads.getNextPeriodicAdIn()} now={now} pos={pos} />;
  }

  const target = overlayTarget ?? (typeof document !== 'undefined' ? document.body : null);
  if (!target) return null;
  return createPortal(
    <div className={`fixed z-[45] max-w-[calc(100vw-1.5rem)] ${className ?? ''}`} style={{ ...pos, animation: 'ciszu-ad-rise .4s ease-out' }}>
      <style>{ADS_CSS}</style>
      <PassiveAdCard ad={showAd} onDone={close} compact site={ads.site} />
    </div>,
    target
  );
}

