'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { detectUaPlatform, isMobileApp, isMobileBrowser } from '@ciszu/ui';

interface MobilePlatformDownloads {
  available: boolean;
  version: string;
  channel: string;
  notes?: string;
  requirement?: string;
  direct?: { available: boolean; url: string; fileName?: string };
  play?: { available: boolean; url: string };
  appStore?: { available: boolean; url: string };
  storeUrl?: string;
  storeAvailable?: boolean;
  apkAvailable?: boolean;
}

interface MobileDownloadsResponse {
  android: MobilePlatformDownloads;
  ios: MobilePlatformDownloads;
}

const SESSION_KEY = 'muzic_mobile_modal_seen';

function GooglePlayLogo({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path fill="#34A853" d="M3.6 2.3 13.4 12l-9.8 9.7c-.4-.2-.6-.7-.6-1.2V3.5c0-.5.2-1 .6-1.2Z" />
      <path fill="#4285F4" d="M3.6 2.3c.3-.2.8-.2 1.2.1l11.4 6.4-2.8 3.2L3.6 2.3Z" />
      <path fill="#FBBC04" d="M16.2 8.8 20.4 11c.8.5.8 1.5 0 2l-4.2 2.2L13.4 12l2.8-3.2Z" />
      <path fill="#EA4335" d="M3.6 21.7c.3.2.8.2 1.2-.1l11.4-6.4-2.8-3.2L3.6 21.7Z" />
    </svg>
  );
}

function AppleLogo({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 4.17c.66-.81 1.11-1.93.99-3.06-1 .04-2.22.67-2.94 1.5-.64.74-1.2 1.88-1.05 2.99 1.11.09 2.24-.55 3-1.43z" />
    </svg>
  );
}

function AndroidLogo({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d="M18.44 5.56 16.41 9.05a12.1 12.1 0 0 0-8.82.03L5.56 5.56a.5.5 0 0 0-.87.5l1.95 3.4C3.2 11.4.45 14.77 0 18.99h24c-.45-4.22-3.2-7.59-6.64-9.53l1.95-3.4a.5.5 0 0 0-.87-.5ZM7.21 13.53c.48.32.55 1.06.16 1.65-.39.59-1.1.81-1.58.49-.48-.32-.55-1.06-.16-1.65.4-.6 1.1-.81 1.58-.49Zm9.58 2.14c-.39.59-1.1.81-1.58.49-.48-.32-.55-1.06-.16-1.65.4-.6 1.1-.81 1.58-.49.48.32.55 1.05.16 1.65Z" />
    </svg>
  );
}

/**
 * Aviso para quien navega MuzicMania desde el navegador de un teléfono:
 * la app móvil ya está disponible. No se muestra dentro de la app móvil ni en
 * la propia página de descargas. Una vez por sesión.
 */
export default function MobileAppModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [platform, setPlatform] = useState<'android' | 'ios'>('android');
  const [data, setData] = useState<MobileDownloadsResponse | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isMobileApp()) return;
    if (!isMobileBrowser()) return;
    if (pathname === '/download' || pathname.startsWith('/download/') || pathname === '/mobile-bootstrap' || pathname === '/play' || pathname.startsWith('/play/')) return;
    try {
      if (window.sessionStorage.getItem(SESSION_KEY) === '1') return;
    } catch { /* noop */ }
    const ua = detectUaPlatform();
    setPlatform(ua.platform === 'ios' ? 'ios' : 'android');
    setOpen(true);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    fetch('/api/download/mobile', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: MobileDownloadsResponse | null) => {
        if (alive && payload) setData(payload);
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [open]);

  const close = () => {
    setOpen(false);
    try { window.sessionStorage.setItem(SESSION_KEY, '1'); } catch { /* noop */ }
  };

  if (!open) return null;

  const android = data?.android;
  const ios = data?.ios;
  const androidDirect = Boolean(android?.direct?.available && android?.direct?.url);
  const androidPlay = Boolean(android?.play?.available && android?.play?.url);
  const iosStore = Boolean(ios?.appStore?.available && ios?.appStore?.url);
  const version = platform === 'android' ? android?.version : ios?.version;

  return (
    <div className="fixed inset-0 z-[280] flex items-end justify-center bg-black/80 p-3 backdrop-blur-md sm:items-center" role="dialog" aria-modal="true" aria-label="MuzicMania disponible para teléfonos" onClick={close}>
      <div className="relative w-full max-w-lg overflow-hidden rounded-[2rem] border border-fuchsia-400/30 bg-[#070711] p-5 shadow-[0_0_80px_-20px_rgba(217,70,239,0.7)] sm:p-6" onClick={(event) => event.stopPropagation()}>
        <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src="https://obwzzmbvkrcscqwptlqo.supabase.co/storage/v1/object/public/ciszu-cdn/projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg" alt="" className="h-12 w-12 object-contain drop-shadow-[0_0_18px_rgba(217,70,239,0.7)]" />
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300">MuzicMania Mobile</p>
              <h2 className="mt-0.5 font-header text-xl font-black uppercase italic leading-tight text-white">Disponible ya para teléfonos</h2>
            </div>
          </div>
          <button type="button" onClick={close} aria-label="Cerrar" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/5 text-white/50 hover:text-white">✕</button>
        </div>
        <p className="relative mt-3 text-[11px] leading-relaxed text-white/55">
          MuzicMania ya tiene app para <strong className="text-white">Android</strong> e <strong className="text-white">iOS</strong>: launcher propio, juego táctil a pantalla completa, logros de Play Games/Game Center, notificaciones y controles adaptados al teléfono.
          {version ? ` Versión móvil actual: v${version}.` : ''}
        </p>
        <div className="relative mt-4 grid gap-2">
          {platform === 'android' ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!androidDirect}
                  onClick={() => { if (androidDirect && android?.direct?.url) window.location.href = android.direct.url; }}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[9px] font-black uppercase tracking-widest transition ${androidDirect ? 'border-emerald-300/45 bg-emerald-400/15 text-emerald-100 hover:bg-emerald-400/25' : 'cursor-not-allowed border-white/10 bg-white/5 text-white/35'}`}
                >
                  <AndroidLogo size={16} /> {androidDirect ? 'Descargar APK directo' : 'APK directo · Próximamente'}
                </button>
                <button
                  type="button"
                  disabled={!androidPlay}
                  onClick={() => { if (androidPlay && android?.play?.url) window.location.href = android.play.url; }}
                  className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[9px] font-black uppercase tracking-widest transition ${androidPlay ? 'border-cyan-300/45 bg-cyan-400/15 text-cyan-100 hover:bg-cyan-400/25' : 'cursor-not-allowed border-white/10 bg-white/5 text-white/35'}`}
                >
                  <GooglePlayLogo size={16} /> {androidPlay ? 'Google Play' : 'Google Play · Próximamente'}
                </button>
              </div>
              <p className="text-[8px] font-bold uppercase tracking-widest text-white/30">
                {android?.requirement || 'Android 8.0+ · recomendado Android 13+'}
              </p>
            </>
          ) : (
            <>
              <button
                type="button"
                disabled={!iosStore}
                onClick={() => { if (iosStore && ios?.appStore?.url) window.location.href = ios.appStore.url; }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[9px] font-black uppercase tracking-widest transition ${iosStore ? 'border-white/40 bg-white/10 text-white hover:bg-white/20' : 'cursor-not-allowed border-white/10 bg-white/5 text-white/35'}`}
              >
                <AppleLogo size={16} /> {iosStore ? 'Descargar en App Store' : 'App Store · Próximamente'}
              </button>
              <p className="text-[8px] font-bold uppercase tracking-widest text-white/30">
                {ios?.requirement || 'iOS 15.0+ · recomendado iOS 17+'}
              </p>
            </>
          )}
        </div>
        {!androidDirect && !androidPlay && platform === 'android' && (
          <p className="relative mt-3 rounded-xl border border-amber-300/25 bg-amber-400/10 p-2.5 text-[9px] font-bold leading-relaxed text-amber-100/80">
            Los botones de descarga se activarán automáticamente cuando se publique el APK firmado o la ficha de Google Play. Mientras tanto puedes ver el estado en Descargas.
          </p>
        )}
        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2">
          <Link href="/download#mobile" onClick={close} className="rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 hover:bg-fuchsia-400/20">
            Ver descargas móviles
          </Link>
          <button type="button" onClick={close} className="rounded-xl border border-white/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/50 hover:text-white">
            Seguir en web
          </button>
        </div>
      </div>
    </div>
  );
}
