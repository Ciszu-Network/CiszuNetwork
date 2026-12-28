'use client';

import { getMobileAppRuntime } from './mobileApp';
import { useEffect, useState } from 'react';
import CiszuCheckbox from './auth/CiszuCheckbox';
import { SmartSaveDock, useSmartSave } from './smartSave/SmartSave';

const FALLBACK_ENDPOINT = 'https://muzicmania.ciszuko-antony.workers.dev/api/telemetry/ingest';
const ENDPOINT = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_TELEMETRY_ENDPOINT) || FALLBACK_ENDPOINT;
let resolvedEndpoint: { at: number; value: string } | null = null;

async function resolveEndpoint(): Promise<string> {
  const configured = typeof process !== 'undefined' && process.env.NEXT_PUBLIC_TELEMETRY_ENDPOINT;
  if (configured) return configured;
  if (resolvedEndpoint && Date.now() - resolvedEndpoint.at < 60_000) return resolvedEndpoint.value;
  try {
    const res = await fetch('/api/site-routing?site=muzicmania', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json().catch(() => null)) as { resolved?: { activeUrl?: string | null } } | null;
      const active = data?.resolved?.activeUrl;
      if (active) {
        const value = `${new URL(active).origin}/api/telemetry/ingest`;
        resolvedEndpoint = { at: Date.now(), value };
        return value;
      }
    }
  } catch { /* fallback */ }
  resolvedEndpoint = { at: Date.now(), value: ENDPOINT };
  return ENDPOINT;
}
const DEVICE_KEY = 'ciszu-telemetry-device';
const SESSION_KEY = 'ciszu-telemetry-session';
const ENABLED_KEY = 'ciszu-telemetry-enabled';

function id(): string {
  try {
    const webCrypto: Crypto | undefined = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (webCrypto?.randomUUID) return webCrypto.randomUUID();
    if (webCrypto?.getRandomValues) {
      const bytes = new Uint8Array(16);
      webCrypto.getRandomValues(bytes);
      return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* fallback */ }
  return `fallback-${Date.now().toString(36)}`;
}

function get(key: string, storage: Storage): string | null {
  try { return storage.getItem(key); } catch { return null; }
}
function set(key: string, value: string | null, storage: Storage): void {
  try { if (value === null) storage.removeItem(key); else storage.setItem(key, value); } catch { /* blocked */ }
}

export function isWebTelemetryEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  return get(ENABLED_KEY, window.localStorage) !== 'off';
}

export function setWebTelemetryEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  set(ENABLED_KEY, enabled ? null : 'off', window.localStorage);
  window.dispatchEvent(new CustomEvent('ciszu-telemetry-preference', { detail: { enabled } }));
}

function userId(): string | null {
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i) || '';
      if (!/^sb-.*-auth-token$/.test(key)) continue;
      const value = JSON.parse(window.localStorage.getItem(key) || '{}');
      const candidate = value?.user?.id || value?.currentSession?.user?.id;
      if (typeof candidate === 'string' && /^[0-9a-f-]{36}$/i.test(candidate)) return candidate;
    }
  } catch { /* no session */ }
  return null;
}

function payload(app: string, eventType: string, properties: Record<string, unknown> = {}) {
  let device = get(DEVICE_KEY, window.localStorage);
  if (!device) { device = id(); set(DEVICE_KEY, device, window.localStorage); }
  let session = get(SESSION_KEY, window.sessionStorage);
  if (!session) { session = id(); set(SESSION_KEY, session, window.sessionStorage); }
  const runtime = getMobileAppRuntime();
  const nativeDevice = (window as unknown as { __MUZIC_DEVICE__?: { osVersion?: string; model?: string; isTablet?: boolean } }).__MUZIC_DEVICE__;
  const mobileActive = runtime.active;
  return {
    event_id: id(), occurred_at: new Date().toISOString(), source: mobileActive ? 'mobile' : 'web', app, event_type: eventType,
    user_id: userId(), device_id: mobileActive && runtime.deviceId ? runtime.deviceId : device, session_id: session,
    os: mobileActive ? runtime.platform : navigator.platform || '',
    os_version: mobileActive ? (nativeDevice?.osVersion || runtime.osVersion || '') : undefined,
    arch: /arm|aarch/i.test(navigator.userAgent) ? 'arm64' : 'x64',
    device_type: mobileActive ? runtime.deviceType : /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
    app_version: mobileActive ? (runtime.version || '') : undefined,
    language: navigator.language || '', is_official: true, consent: true,
    properties: {
      path: `${location.pathname}${location.search}`,
      referrer: document.referrer,
      ...(mobileActive ? { mobile_app: true, platform: runtime.platform, device_model: runtime.model || nativeDevice?.model || '' } : {}),
      ...properties,
    },
  };
}

const queue: unknown[] = [];
const MAX_BATCH = 50;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

async function send(events: unknown[]): Promise<boolean> {
  try {
    const endpoint = await resolveEndpoint();
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events }), keepalive: true,
    });
    return response.ok;
  } catch { return false; }
}

function scheduleFlush(delay = 300_000): void {
  if (flushTimer || typeof window === 'undefined') return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushQueue();
  }, delay);
}

export async function flushQueue(): Promise<void> {
  if (flushing || queue.length === 0) return;
  flushing = true;
  const batch = queue.splice(0, MAX_BATCH);
  const ok = await send(batch);
  flushing = false;
  if (!ok) {
    // Reintenta una vez en el siguiente ciclo sin bloquear la cola.
    queue.unshift(...batch.slice(0, Math.max(0, MAX_BATCH - queue.length)));
  }
  if (queue.length > 0) scheduleFlush(ok ? 30_000 : 120_000);
}

export async function trackWebEvent(app: string, eventType: string, properties: Record<string, unknown> = {}): Promise<boolean> {
  if (typeof window === 'undefined' || !isWebTelemetryEnabled() || navigator.onLine === false) return false;
  queue.push(payload(app, eventType, properties));
  if (queue.length >= MAX_BATCH) {
    await flushQueue();
  } else {
    scheduleFlush();
  }
  return true;
}

export function TelemetryTracker({ app }: { app: string }) {
  useEffect(() => {
    if (!isWebTelemetryEnabled()) return () => undefined;
    let stopped = false;
    const tick = (type: string, extra: Record<string, unknown> = {}) => {
      if (!stopped && isWebTelemetryEnabled()) void trackWebEvent(app, type, { activity: document.visibilityState, ...extra });
    };
    let lastHeartbeat = Date.now();
    const heartbeat = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastHeartbeat < 900_000) return;
      lastHeartbeat = Date.now();
      tick('heartbeat');
    };
    const online = () => tick('connectivity', { online: true });
    const offline = () => tick('connectivity', { online: false });
    const preference = () => { if (!isWebTelemetryEnabled()) stopped = true; };
    const api = { track: (type: string, properties: Record<string, unknown> = {}) => trackWebEvent(app, type, properties), app };
    (window as unknown as { ciszuTelemetry?: typeof api }).ciszuTelemetry = api;
    tick('session_start'); tick('page_view');
    // Un heartbeat cada 15 min como máximo (antes 60 s + evento visibilitychange por cada cambio de pestaña).
    const timer = setInterval(heartbeat, 60_000);
    const flushHidden = () => { if (document.visibilityState === 'hidden') void flushQueue(); };
    const flushPage = () => { void flushQueue(); };
    document.addEventListener('visibilitychange', heartbeat);
    document.addEventListener('visibilitychange', flushHidden);
    window.addEventListener('pagehide', flushPage);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    window.addEventListener('ciszu-telemetry-preference', preference);
    return () => {
      stopped = true; clearInterval(timer);
      document.removeEventListener('visibilitychange', heartbeat);
      document.removeEventListener('visibilitychange', flushHidden);
      window.removeEventListener('pagehide', flushPage);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      window.removeEventListener('ciszu-telemetry-preference', preference);
      void trackWebEvent(app, 'session_end');
      void flushQueue();
    };
  }, [app]);
  return null;
}

export function TelemetryPreference({ site }: { site?: string }) {
  const [enabled, setEnabled] = useState(true);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setEnabled(isWebTelemetryEnabled()); setLoaded(true); }, []);
  const smartSave = useSmartSave<{ enabled: boolean }>({
    initial: { enabled },
    resetToken: loaded ? '1' : '0',
    storageKey: 'ciszu-telemetry-save',
    autoSaveDefault: true,
    guardLabel: 'Telemetría',
    save: async (draft) => {
      setWebTelemetryEnabled(draft.enabled);
    },
    onSaved: async (draft) => {
      setEnabled(draft.enabled);
    },
  });
  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">Privacidad y telemetría</h3>
      <p className="mt-1 text-xs text-muted leading-relaxed">
        La telemetría web nos ayuda a detectar fallos, medir uso y mejorar el servicio. Puedes desactivarla en este dispositivo.
      </p>
      <CiszuCheckbox
        site={site}
        className="mt-4"
        checked={smartSave.value.enabled}
        onChange={(event) => smartSave.update({ enabled: event.target.checked })}
        label="Enviar telemetría web"
        labelClassName="text-xs font-bold text-ink"
      />
      <SmartSaveDock state={smartSave} label="Telemetría web" />
    </section>
  );
}



