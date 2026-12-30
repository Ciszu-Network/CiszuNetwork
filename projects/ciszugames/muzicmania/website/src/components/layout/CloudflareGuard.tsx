'use client';

import React, { useEffect, useState } from 'react';
import { CloudflareGuard as SharedCloudflareGuard, isLauncherRuntime } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { isTauri } from '@/lib/isTauri';

interface LauncherEmbedBridge {
  pending: boolean;
  verified: boolean;
  sessionApplied: boolean;
}

function getLauncherEmbedBridge(): LauncherEmbedBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { __MUZIC_LAUNCHER_EMBED__?: LauncherEmbedBridge }).__MUZIC_LAUNCHER_EMBED__ ?? null;
}

/**
 * CloudflareGuard (MuzicMania) — adaptador del guard COMPARTIDO de @ciszu/ui.
 *
 * Todas las webs usan el mismo sistema (packages/ui) con props por app. Este
 * adaptador conserva lo propio de MuzicMania:
 *  - Tauri (desktop): desactiva el guard vía la prop `disabled` del compartido.
 *  - Launcher de escritorio: desactiva dentro de la webview nativa y, en los
 *    paneles embebidos (iframe), usa el puente postMessage del launcher para
 *    no volver a pedir Turnstile si ya se verificó una vez en esta sesión.
 *  - Store global (isCloudflareVerified): se sincroniza vía onVerified.
 * La URL del logo y el accent neon-cyan (#00f0ff) de la marca.
 */
export function CloudflareGuard({ children }: { children: React.ReactNode }) {
  const { setIsCloudflareVerified } = useAppStore();
  const [isDevice, setIsDevice] = useState(false);
  const [embedGate, setEmbedGate] = useState<'none' | 'pending' | 'unverified' | 'verified'>('none');

  useEffect(() => {
    setIsDevice(isTauri() || isLauncherRuntime());
    if (!getLauncherEmbedBridge()) return;
    const read = () => {
      const bridge = getLauncherEmbedBridge();
      if (!bridge) {
        setEmbedGate('none');
        return;
      }
      if (bridge.pending) setEmbedGate('pending');
      else setEmbedGate(bridge.verified ? 'verified' : 'unverified');
    };
    read();
    const timer = window.setTimeout(() => {
      const bridge = getLauncherEmbedBridge();
      setEmbedGate(bridge?.verified ? 'verified' : 'unverified');
    }, 1500);
    window.addEventListener('muzic-launcher-embed', read);
    return () => {
      window.removeEventListener('muzic-launcher-embed', read);
      window.clearTimeout(timer);
    };
  }, []);

  const launcherVerified = embedGate === 'verified' || embedGate === 'pending';

  return (
    <SharedCloudflareGuard
      siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
      storageKey="cf_verified"
      logo={resolveAssetPath(
        'projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg'
      )}
      title="MuzicMania"
      subtitle="MuzicMania Security • Cloudflare"
      accent="#00f0ff"
      verifyPath="/api/verify-turnstile"
      disabled={isDevice || launcherVerified}
      onVerified={() => {
        setIsCloudflareVerified(true);
        const bridge = getLauncherEmbedBridge();
        if (!bridge) return;
        bridge.pending = false;
        bridge.verified = true;
        setEmbedGate('verified');
        try {
          window.parent?.postMessage({ type: 'muzic-launcher-guard-verified' }, '*');
        } catch {
          /* sin ventana padre */
        }
      }}
    >
      {children}
    </SharedCloudflareGuard>
  );
}
