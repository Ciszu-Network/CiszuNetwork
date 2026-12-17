'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  normalizePromoSite,
  normalizeSecretFromAny,
  resolvePromoToken,
  PROMO_SECRET_EVENT,
  type PromoSecretPayload,
} from './promoClient';

export interface SecretBounceOverlayProps {
  website?: string;
  site?: string;
}

interface MeSecretsResponse {
  success?: boolean;
  secrets?: Array<Record<string, unknown>>;
}

const SHOW_MS = 12_000;
const SEEN_PREFIX = 'ciszu-promo-secret-seen:';

function seenKey(variant: string): string {
  return `${SEEN_PREFIX}${variant}`;
}

function hasSeen(variant: string): boolean {
  try {
    return window.localStorage.getItem(seenKey(variant)) === '1';
  } catch {
    return false;
  }
}

function markSeen(variant: string): void {
  try {
    window.localStorage.setItem(seenKey(variant), '1');
  } catch {
    /* almacenamiento bloqueado */
  }
}

function AntonyBrand({ channelName }: { channelName: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative grid h-24 w-24 place-items-center rounded-full bg-gradient-to-br from-cyan-400 via-fuchsia-500 to-pink-500 p-[3px] shadow-[0_0_45px_rgba(255,51,204,0.55)]">
        <div className="grid h-full w-full place-items-center rounded-full bg-black/90">
          <div className="text-center leading-none">
            <p className="font-header text-2xl font-black tracking-tighter text-white">CA</p>
            <p className="mt-0.5 text-[6px] font-black uppercase tracking-[0.22em] text-fuchsia-300">CANAL</p>
          </div>
        </div>
        <span className="absolute -bottom-1.5 -right-1.5 grid h-8 w-8 place-items-center rounded-full border border-white/20 bg-rose-600 shadow-lg">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 translate-x-[1px] fill-white" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </div>
      <div className="text-center">
        <p className="font-header text-[11px] font-black uppercase tracking-[0.22em] text-white drop-shadow-[0_0_12px_rgba(255,51,204,0.7)]">
          {channelName}
        </p>
        <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-200/80">Ciszuko Antony</p>
      </div>
    </div>
  );
}

function NetworkBrand({ channelName }: { channelName: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative rounded-2xl border border-cyan-300/50 bg-gradient-to-br from-[#041019] via-[#080818] to-[#16041a] p-3 shadow-[0_0_45px_rgba(0,240,255,0.45)]">
        <svg viewBox="0 0 120 76" className="h-[66px] w-[116px]" aria-hidden="true">
          <defs>
            <linearGradient id="ciszuNetworkGrad" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#ff33cc" />
            </linearGradient>
          </defs>
          <polygon
            points="26,10 48,22 48,48 26,60 4,48 4,22"
            fill="none"
            stroke="url(#ciszuNetworkGrad)"
            strokeWidth="2.4"
          />
          <path
            d="M31 27a9 9 0 1 0 0 16M24 35h8M42 35h7"
            fill="none"
            stroke="#e2fbff"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="26" cy="10" r="2" fill="#22d3ee" />
          <circle cx="48" cy="22" r="2" fill="#ff33cc" />
          <circle cx="48" cy="48" r="2" fill="#22d3ee" />
          <circle cx="26" cy="60" r="2" fill="#ff33cc" />
          <circle cx="4" cy="48" r="2" fill="#22d3ee" />
          <circle cx="4" cy="22" r="2" fill="#ff33cc" />
          <text
            x="56"
            y="32"
            fill="#ffffff"
            fontSize="12"
            fontWeight="900"
            fontFamily="Geomanist, Arial, sans-serif"
            letterSpacing="1.2"
          >
            CISZU
          </text>
          <text
            x="56"
            y="47"
            fill="url(#ciszuNetworkGrad)"
            fontSize="9.5"
            fontWeight="900"
            fontFamily="Geomanist, Arial, sans-serif"
            letterSpacing="1.8"
          >
            NETWORK
          </text>
          <text x="56" y="58" fill="#94a3b8" fontSize="4.4" letterSpacing="1.4">
            ECOSISTEMA DIGITAL
          </text>
        </svg>
        <span className="absolute -bottom-2 -right-2 grid h-8 w-8 place-items-center rounded-full border border-cyan-300/40 bg-black shadow-[0_0_16px_rgba(34,211,238,0.7)]">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 translate-x-[1px] fill-cyan-200" aria-hidden="true">
            <path d="M8 5v14l11-7z" />
          </svg>
        </span>
      </div>
      <div className="text-center">
        <p className="font-header text-[11px] font-black uppercase tracking-[0.22em] text-white drop-shadow-[0_0_12px_rgba(34,211,238,0.7)]">
          {channelName}
        </p>
        <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-200/80">Ciszu Network</p>
      </div>
    </div>
  );
}

export function SecretBounceOverlay({ website, site }: SecretBounceOverlayProps) {
  const resolvedSite = normalizePromoSite(website ?? site);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [current, setCurrent] = useState<PromoSecretPayload | null>(null);
  const queueRef = useRef<PromoSecretPayload[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setMountNode(document.body);
  }, []);

  const showSecret = useCallback((secret: PromoSecretPayload) => {
    setCurrent(secret);
    markSeen(secret.variant);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setCurrent(null);
      timerRef.current = null;
    }, SHOW_MS);
  }, []);

  const enqueue = useCallback(
    (secret: PromoSecretPayload) => {
      if (!secret) return;
      setCurrent((active) => {
        if (!active) {
          markSeen(secret.variant);
          if (timerRef.current) window.clearTimeout(timerRef.current);
          timerRef.current = window.setTimeout(() => {
            setCurrent(null);
            timerRef.current = null;
            const next = queueRef.current.shift();
            if (next) showSecret(next);
          }, SHOW_MS);
          return secret;
        }
        if (active.variant === secret.variant) return active;
        if (!queueRef.current.some((item) => item.variant === secret.variant)) {
          queueRef.current.push(secret);
        }
        return active;
      });
    },
    [showSecret],
  );

  const close = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setCurrent(null);
    const next = queueRef.current.shift();
    if (next) {
      window.setTimeout(() => showSecret(next), 250);
    }
  }, [showSecret]);

  // Escucha los secretos desbloqueados al canjear desde cualquier componente.
  useEffect(() => {
    const onSecret = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      const secret = normalizeSecretFromAny(detail);
      if (secret) enqueue(secret);
    };
    window.addEventListener(PROMO_SECRET_EVENT, onSecret);
    return () => window.removeEventListener(PROMO_SECRET_EVENT, onSecret);
  }, [enqueue]);

  // Al cargar la web, muestra secretos activos que aún no se hayan visto.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const token = await resolvePromoToken();
      if (!token) return;
      try {
        const res = await fetch('/api/promo/me', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as MeSecretsResponse;
        const secrets = Array.isArray(data.secrets) ? data.secrets : [];
        if (cancelled) return;
        let shown = 0;
        for (const raw of secrets) {
          const secret = normalizeSecretFromAny(raw);
          if (!secret || hasSeen(secret.variant)) continue;
          enqueue(secret);
          shown += 1;
          if (shown >= 3) break;
        }
      } catch {
        /* sin conexión o sin sesión */
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [enqueue, resolvedSite]);

  useEffect(
    () => () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    },
    [],
  );

  if (!mountNode || !current) return null;

  const variant = current.variant.toLowerCase();
  const isAntony = variant.includes('antony') || current.channelName.toLowerCase().includes('antony');
  const url = current.url;

  const brand = (
    <div className="select-none">
      {isAntony ? <AntonyBrand channelName={current.channelName} /> : <NetworkBrand channelName={current.channelName} />}
    </div>
  );

  return createPortal(
    <div
      className="pointer-events-none fixed inset-0 z-[2100] overflow-hidden"
      role="status"
      aria-live="polite"
      data-secret-bounce-overlay
      data-secret-variant={current.variant}
    >
      <style>{`
        @keyframes ciszuSecretBounceX {
          0% { transform: translateX(2vw); }
          100% { transform: translateX(calc(100vw - 176px)); }
        }
        @keyframes ciszuSecretBounceY {
          0% { transform: translateY(12vh); }
          100% { transform: translateY(calc(100vh - 215px)); }
        }
        @keyframes ciszuSecretGlow {
          0%, 100% { filter: drop-shadow(0 0 16px rgba(255,51,204,0.55)); }
          50% { filter: drop-shadow(0 0 30px rgba(0,240,255,0.75)); }
        }
        .ciszu-secret-bounce-x {
          animation: ciszuSecretBounceX 4.8s ease-in-out infinite alternate;
          will-change: transform;
        }
        .ciszu-secret-bounce-y {
          animation: ciszuSecretBounceY 3.9s ease-in-out infinite alternate;
          will-change: transform;
        }
        .ciszu-secret-glow { animation: ciszuSecretGlow 2.4s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ciszu-secret-bounce-x { animation: none; transform: translateX(calc(50vw - 88px)); }
          .ciszu-secret-bounce-y { animation: none; transform: translateY(34vh); }
          .ciszu-secret-glow { animation: none; }
        }
      `}</style>

      <div className="pointer-events-auto absolute left-1/2 top-4 w-[min(92vw,520px)] -translate-x-1/2 rounded-2xl border border-fuchsia-400/40 bg-[#090514]/95 px-4 py-3 text-center text-white shadow-[0_0_40px_rgba(255,51,204,0.35)] backdrop-blur-md">
        <p className="text-[9px] font-black uppercase tracking-[0.35em] text-fuchsia-300">
          Secreto desbloqueado {current.code ? `· ${current.code}` : ''}
        </p>
        <p className="mt-1 font-header text-base font-black uppercase tracking-tight text-white">{current.message}</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-cyan-300/40 bg-cyan-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-cyan-200 transition hover:bg-cyan-300/20"
            >
              Abrir canal
            </a>
          )}
          <button
            type="button"
            onClick={close}
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white"
          >
            Cerrar
          </button>
        </div>
      </div>

      <div className="absolute inset-0">
        <div className="ciszu-secret-bounce-x absolute left-0 top-0">
          <div className="ciszu-secret-bounce-y">
            {url ? (
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="ciszu-secret-glow pointer-events-auto block cursor-pointer"
                aria-label={`Abrir ${current.channelName}`}
                data-secret-logo
              >
                {brand}
              </a>
            ) : (
              <div className="ciszu-secret-glow pointer-events-auto" data-secret-logo>
                {brand}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    mountNode,
  );
}

export default SecretBounceOverlay;
