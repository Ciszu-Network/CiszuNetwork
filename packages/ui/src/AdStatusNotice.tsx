'use client';

/**
 * AdStatusNotice — aviso DINÁMICO del estado real de los anuncios (AdSense).
 *
 * No es un texto fijo: comprueba la realidad y solo aparece cuando los anuncios
 * NO pueden mostrarse, explicando el motivo exacto:
 *
 *   1. Cookies de publicidad RECHAZADAS → los scripts de Google están
 *      desactivados por el guard de consentimiento: se avisa de eso.
 *   2. AdBlocker → NO se muestra aquí (lo gestiona AdBlockerGuard con su modal).
 *   3. Sin bloqueo y con consentimiento, pero AdSense no ha inyectado ningún
 *      anuncio tras el margen → la cuenta/webs siguen en revisión de Google
 *      (aprobación/tráfico): se muestra el estado con enlace de donación.
 *   4. Anuncios DETECTADOS (ins filled o iframe aswift visible) → se oculta:
 *      si existen, se muestran; no hay nada que decir.
 *
 * El usuario puede cerrar el aviso (X) y no vuelve en 24h (localStorage).
 * Re-evalúa una vez más a los ~20s por si las auto-ads entran tarde.
 */

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { getCookieConsent } from './cookieConsent';
import { useHobbyBlock } from './hobby/HobbyBlock';
import { isLauncherEntry } from './launcherEntry';
import { useAdsSafe } from './Ads';
import { isPlayOverlayTarget, useOverlayPortalTarget } from './overlayRoot';

const DISMISS_KEY = 'ciszu_adstatus_dismissed_v1';
const DISMISS_MAX_AGE_MS = 24 * 3600_000;
const FIRST_CHECK_MS = 8_000;
const SECOND_CHECK_MS = 20_000;

type AdState = 'checking' | 'hidden' | 'no-consent' | 'blocked' | 'waiting';

function sharedCookieDomain(): string {
  if (typeof window === 'undefined') return '';
  const host = window.location.hostname.toLowerCase();
  for (const domain of ['ciszu.run.place', 'ciszu.work.gd', 'ciszu.linkpc.net']) {
    if (host === domain || host.endsWith(`.${domain}`)) return `; Domain=.${domain}`;
  }
  return '';
}

function readDismissedAt(): number {
  let best = 0;
  try {
    const local = Number(localStorage.getItem(DISMISS_KEY) ?? '0');
    if (Number.isFinite(local) && local > 0) best = local;
  } catch { /* sin storage */ }
  try {
    const match = document.cookie.match(/(?:^|;\s*)ciszu_adstatus_dismissed_v1=([^;]+)/);
    const cookie = match ? Number(decodeURIComponent(match[1])) : 0;
    if (Number.isFinite(cookie) && cookie > 0 && cookie > best) best = cookie;
  } catch { /* sin cookies */ }
  return best;
}

function writeDismissedAt(now: number): void {
  try {
    localStorage.setItem(DISMISS_KEY, String(now));
  } catch { /* sin storage */ }
  try {
    const secure = window.location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${DISMISS_KEY}=${now}; Max-Age=86400; Path=/${sharedCookieDomain()}; SameSite=Lax${secure}`;
  } catch { /* sin cookies */ }
}

function adsAreFilled(): boolean {
  try {
    if (document.querySelector('ins.adsbygoogle[data-ad-status="filled"]')) return true;
    return Array.from(document.querySelectorAll('iframe[id^="aswift"]')).some(
      (f) => (f as HTMLElement).offsetHeight > 20,
    );
  } catch {
    return false;
  }
}

export interface AdStatusNoticeProps {
  /** Enlace de donación mostrado mientras no hay anuncios. */
  donateHref?: string;
  accent?: string;
}

export default function AdStatusNotice({ donateHref, accent = '#22d3ee' }: AdStatusNoticeProps) {
  const [state, setState] = useState<AdState>('checking');
  const [visible, setVisible] = useState(false);
  const hobby = useHobbyBlock();
  const adsBlockedByHobby = !hobby.ready || hobby.isBlocked('ads');
  const ads = useAdsSafe();
  const portalTarget = useOverlayPortalTarget();
  const inPlayTree = isPlayOverlayTarget(portalTarget);
  const adsSuppressed = Boolean(ads?.adsSuppressed);

  useEffect(() => {
    if (adsBlockedByHobby || adsSuppressed || isLauncherEntry()) return;
    const dismissedAt = readDismissedAt();
    if (dismissedAt && Date.now() - dismissedAt < DISMISS_MAX_AGE_MS) return; // cerrado hace menos de 24h (compartido entre subdominios)

    if (getCookieConsent() === 'rejected') {
      setState('no-consent');
      setVisible(true);
      return;
    }

    let cancelled = false;
    let firstTimer: ReturnType<typeof setTimeout> | null = null;
    let secondTimer: ReturnType<typeof setTimeout> | null = null;

    // Sonda de red: si el script de AdSense está cortado es un adblocker y de
    // eso se encarga AdBlockerGuard (aquí no duplicamos aviso).
    fetch('https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3471969072198962', {
      cache: 'no-store',
    })
      .then(() => {
        if (cancelled) return;
        firstTimer = setTimeout(() => {
          if (cancelled) return;
          if (adsAreFilled()) {
            setState('hidden');
            return;
          }
          setState('waiting');
          setVisible(true);
          secondTimer = setTimeout(() => {
            if (cancelled) return;
            if (adsAreFilled()) {
              setState('hidden');
              setVisible(false);
            }
          }, SECOND_CHECK_MS - FIRST_CHECK_MS);
        }, FIRST_CHECK_MS);
      })
      .catch(() => {
        if (!cancelled) setState('blocked');
      });

    return () => {
      cancelled = true;
      if (firstTimer) clearTimeout(firstTimer);
      if (secondTimer) clearTimeout(secondTimer);
    };
  }, [adsBlockedByHobby, adsSuppressed]);

  if (adsBlockedByHobby || adsSuppressed || isLauncherEntry() || !visible || state === 'hidden' || state === 'blocked' || state === 'checking') return null;

  const dismiss = () => {
    writeDismissedAt(Date.now());
    setVisible(false);
  };

  const text =
    state === 'no-consent'
      ? 'Los anuncios están desactivados porque rechazaste las cookies de publicidad. Si las activas, apoyas el mantenimiento del proyecto.'
      : 'Los anuncios todavía no se muestran: Google AdSense está revisando estas webs (aprobación y tráfico pendientes). Aparecerán automáticamente cuando Google los apruebe.';

  const content = (
    <div
      role="status"
      aria-live="polite"
      {...(inPlayTree ? { 'data-ciszu-play-adstatus': '1' } : { 'data-ciszu-float': 'ad-status' })}
      className="pointer-events-auto fixed bottom-4 left-4 z-[700] w-[300px] max-w-[calc(100vw-2rem)] rounded-2xl border bg-black/85 p-3.5 text-xs text-white/80 shadow-2xl backdrop-blur-md"
      style={{ borderColor: `${accent}66`, zIndex: 700, pointerEvents: 'auto' }}
    >
      <div className="flex items-start gap-2">
        <span aria-hidden className="mt-0.5 text-sm">
          {state === 'no-consent' ? '🔕' : '⏳'}
        </span>
        <p className="flex-1 leading-snug">
          {text}
          {state === 'waiting' && donateHref && (
            <>
              {' '}
              <a href={donateHref} className="ad-donate-link font-bold underline decoration-dotted" style={{ color: accent }}>
                Donar
              </a>
            </>
          )}
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Cerrar aviso de anuncios"
          className="shrink-0 rounded-md px-1 text-white/50 transition hover:text-white"
        >
          ✕
        </button>
      </div>
    </div>
  );

  const target = portalTarget ?? (typeof document !== 'undefined' ? document.body : null);
  return target ? createPortal(content, target) : content;
}
