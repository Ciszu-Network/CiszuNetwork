'use client';

import React, { useEffect, useState } from 'react';
import { Icon } from './Icon';
import type { PresenceClient, PresenceDevice, PresenceStatus } from './PresenceBadge';

export interface PresenceControlProps {
  getToken: () => Promise<string | null>;
  website: string;
  client?: PresenceClient;
  initialStatus?: PresenceStatus;
  initialDevice?: PresenceDevice;
  className?: string;
}

const STATUS_OPTIONS: Array<{ id: PresenceStatus; label: string; color: string }> = [
  { id: 'active', label: 'Activo', color: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' },
  { id: 'dnd', label: 'No molestar', color: 'border-red-400/40 bg-red-400/10 text-red-500' },
  { id: 'offline', label: 'Desconectado', color: 'border-border bg-surface text-muted' },
];

function detectPresenceDevice(): PresenceDevice {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const touchMac = /Macintosh/i.test(ua) && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || touchMac) return 'tablet';
  if (/Mobi|Android|iPhone|iPod|Windows Phone/i.test(ua)) return 'mobile';
  return 'desktop';
}

export function PresenceControl({
  getToken,
  website,
  client = 'web',
  initialStatus = 'active',
  initialDevice = 'desktop',
  className = '',
}: PresenceControlProps) {
  const [status, setStatus] = useState<PresenceStatus>(initialStatus);
  const detectedDevice = detectPresenceDevice();
  const [device, setDevice] = useState<PresenceDevice>(detectedDevice);
  const [privateAccount, setPrivateAccount] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const token = await getToken();
        if (!token) return;
        const response = await fetch(`/api/account/presence?website=${encodeURIComponent(website)}&client=${encodeURIComponent(client)}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const data = (await response.json().catch(() => ({}))) as {
          presence?: { status?: PresenceStatus; device?: PresenceDevice };
          private?: boolean;
        };
        if (!alive || !response.ok) return;
        if (data.presence?.status) setStatus(data.presence.status);
        setDevice(detectedDevice);
        setPrivateAccount(Boolean(data.private));
      } catch {
        /* sin sesión o red: se mantiene el estado inicial */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [client, getToken, website]);

  const save = async (nextStatus: PresenceStatus, nextDevice: PresenceDevice) => {
    setBusy(true);
    setError('');
    try {
      const token = await getToken();
      if (!token) throw new Error('Inicia sesión para cambiar tu estado.');
      const response = await fetch('/api/account/presence', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ website, client, status: nextStatus, device: nextDevice }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        presence?: { status?: PresenceStatus; device?: PresenceDevice };
        private?: boolean;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error ?? 'No se pudo guardar el estado.');
      if (data.presence?.status) setStatus(data.presence.status);
      setDevice(detectedDevice);
      setPrivateAccount(Boolean(data.private));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('muzic:presence-changed', {
          detail: {
            website,
            client,
            status: data.presence?.status ?? nextStatus,
            device: data.presence?.device ?? detectedDevice,
          },
        }));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el estado.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`rounded-2xl border border-border bg-card p-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-ink">Estado de la cuenta</p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-muted">
            Visible en tu perfil y en las listas de esta web.
          </p>
        </div>
        <Icon name="security" size={16} className="text-muted" />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {STATUS_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={busy || loading}
            onClick={() => void save(option.id, detectedDevice)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-40 ${status === option.id ? option.color : 'border-border bg-surface text-muted'}`}
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: option.id === 'active' ? '#22c55e' : option.id === 'dnd' ? '#ef4444' : '#6b7280' }} />
            {option.label}
          </button>
        ))}
      </div>

      <p className="mt-2 text-[8px] font-bold uppercase tracking-widest text-muted">
        Dispositivo detectado automáticamente: {detectedDevice === 'desktop' ? 'PC' : detectedDevice === 'mobile' ? 'Teléfono' : detectedDevice === 'tablet' ? 'Tablet' : 'Otro'}
      </p>

      {privateAccount && (
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-amber-600">
          Cuenta privada: el estado se fuerza a Desconectado y las invitaciones quedan desactivadas.
        </p>
      )}
      {error && <p className="mt-2 text-[9px] font-bold text-red-500">{error}</p>}
    </div>
  );
}
