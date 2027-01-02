'use client';

import React, { useEffect, useState } from 'react';
import { isLauncherEntry } from './launcherEntry';
import { isMobileApp } from './mobileApp';

export type PresenceStatus = 'active' | 'dnd' | 'offline';
export type PresenceDevice = 'desktop' | 'mobile' | 'tablet' | 'other';
export type PresenceClient = 'web' | 'launcher' | 'mobile';

export interface PresenceBadgeProps {
  userId?: string | null;
  website?: string;
  client?: PresenceClient;
  status?: PresenceStatus;
  device?: PresenceDevice;
  size?: number;
  className?: string;
  showLabel?: boolean;
}

const STATUS_LABEL: Record<PresenceStatus, string> = {
  active: 'Activo',
  dnd: 'No molestar',
  offline: 'Desconectado',
};

const DEVICE_LABEL: Record<PresenceDevice, string> = {
  desktop: 'PC',
  mobile: 'Teléfono',
  tablet: 'Tablet',
  other: 'Otro dispositivo',
};

const STATUS_COLOR: Record<PresenceStatus, string> = {
  active: '#22c55e',
  dnd: '#ef4444',
  offline: '#6b7280',
};

function GlobeIcon({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3Z" />
    </svg>
  );
}

function DeviceIcon({ device, size }: { device: PresenceDevice; size: number }) {
  if (device === 'mobile') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
        <rect x="7" y="2" width="10" height="20" rx="2" />
        <path d="M11 18h2" />
      </svg>
    );
  }
  if (device === 'tablet') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M11 18h2" />
      </svg>
    );
  }
  if (device === 'other') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4M12 16h.01" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

export function PresenceBadge({
  userId,
  website = 'muzicmania',
  client,
  status,
  device,
  size = 16,
  className = '',
  showLabel = false,
}: PresenceBadgeProps) {
  const [remote, setRemote] = useState<{ status: PresenceStatus; device: PresenceDevice; client: PresenceClient } | null>(null);
  const [fromLauncher, setFromLauncher] = useState<boolean | null>(null);
  const [fromMobileApp, setFromMobileApp] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    setFromMobileApp(isMobileApp());
    setFromLauncher(isLauncherEntry());
  }, []);

  useEffect(() => {
    if (status) return;
    const refresh = () => setRefreshTick((value) => value + 1);
    const onPresence = (event: Event) => {
      const detail = (event as CustomEvent<{ website?: string; user?: string; userId?: string; status?: PresenceStatus; device?: PresenceDevice; client?: PresenceClient }>).detail;
      if (detail?.website && detail.website !== website) return;
      const targetUser = detail?.user ?? detail?.userId;
      if (targetUser && userId && targetUser !== userId) return;
      if (detail?.status) {
        setRemote({
          status: detail.status,
          device: detail.device ?? remote?.device ?? 'desktop',
          client: detail.client ?? remote?.client ?? client ?? 'web',
        });
      }
      refresh();
    };
    window.addEventListener('muzic:presence-changed', onPresence as EventListener);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(refresh, 30_000);
    return () => {
      window.removeEventListener('muzic:presence-changed', onPresence as EventListener);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [client, remote?.client, remote?.device, status, userId, website]);

  useEffect(() => {
    if (status || !userId || fromLauncher === null) return;
    let alive = true;
    const resolvedClient = client ?? (fromMobileApp ? 'mobile' : fromLauncher ? 'launcher' : 'web');
    const params = new URLSearchParams({ user: userId, website });
    params.set('client', resolvedClient);
    fetch(`/api/presence?${params.toString()}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { presence?: { status?: PresenceStatus; device?: PresenceDevice; client?: PresenceClient } } | null) => {
        if (!alive || !data?.presence) return;
        setRemote({
          status: data.presence.status ?? 'offline',
          device: data.presence.device ?? 'desktop',
          client: data.presence.client ?? client ?? 'web',
        });
      })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [userId, website, client, status, fromLauncher, fromMobileApp, refreshTick]);

  const effectiveStatus = status ?? remote?.status ?? 'offline';
  const effectiveDevice = device ?? remote?.device ?? 'desktop';
  const effectiveClient = client ?? (fromMobileApp ? 'mobile' : fromLauncher ? 'launcher' : remote?.client ?? 'web');
  const color = STATUS_COLOR[effectiveStatus];
  const label = `${STATUS_LABEL[effectiveStatus]} · ${DEVICE_LABEL[effectiveDevice]}${effectiveClient === 'launcher' ? ' · Launcher' : effectiveClient === 'mobile' ? ' · App móvil' : ''}`;
  // Si el llamador ya posiciona el badge (absolute/fixed/sticky), no emitir
  // `relative`: en el CSS de Tailwind `.relative` queda después de `.absolute`
  // y lo anulaba, haciendo que el badge cayera debajo del avatar/header.
  const hasOwnPosition = /\b(?:absolute|fixed|sticky)\b/.test(className);

  return (
    <span
      className={`${hasOwnPosition ? '' : 'relative '}inline-flex shrink-0 items-center justify-center rounded-full border border-black/60 ${className}`}
      style={{ width: size, height: size, backgroundColor: color, color: '#fff' }}
      title={label}
      aria-label={label}
      role="img"
    >
      <span className="flex items-center justify-center" style={{ width: size * 0.62, height: size * 0.62 }}>
        {effectiveClient === 'launcher' ? (
          <span className="font-black leading-none" style={{ fontSize: size * 0.58 }}>M</span>
        ) : effectiveClient === 'mobile' ? (
          <svg viewBox="0 0 24 24" width={size * 0.62} height={size * 0.62} fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" aria-hidden="true">
            <rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" />
          </svg>
        ) : (
          <GlobeIcon size={size * 0.62} />
        )}
      </span>
      <span
        className="absolute -bottom-[2px] -right-[2px] flex items-center justify-center rounded-full border border-black/70 bg-[#0b0b14] text-white/80"
        style={{ width: size * 0.55, height: size * 0.55 }}
      >
        <DeviceIcon device={effectiveDevice} size={size * 0.38} />
      </span>
      {showLabel && <span className="ml-1 text-[8px] font-black uppercase tracking-widest text-white/50">{STATUS_LABEL[effectiveStatus]}</span>}
    </span>
  );
}
