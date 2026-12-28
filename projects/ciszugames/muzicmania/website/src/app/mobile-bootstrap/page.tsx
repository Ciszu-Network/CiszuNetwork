'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/config/supabase';
import { getMobileDeviceId } from '@ciszu/ui';

interface MobileRuntimeStorage {
  active: true;
  platform: 'android' | 'ios' | 'unknown';
  deviceType: 'mobile' | 'tablet';
  version: string;
  model: string;
  osVersion: string;
  deviceId: string;
}

/**
 * Puente de entrada de MuzicMania Mobile.
 *
 * La app entrega el token de launcher en el hash (#token=...) para que no
 * viaje al servidor en logs ni referrers. Aquí se canjea por una sesión de
 * Supabase, se guarda la marca de app móvil y se entra directo a /play en modo
 * teléfono (sin barra de ventana ni selector web/juego). Si es invitado, solo
 * se guarda la marca y el nombre del invitado.
 */
export default function MobileBootstrapPage() {
  const router = useRouter();
  const [status, setStatus] = useState('Preparando MuzicMania Mobile…');
  const [error, setError] = useState('');
  const [guestName, setGuestName] = useState('');

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const query = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const platformRaw = (hash.get('platform') || query.get('platform') || 'android').toLowerCase();
      const platform: MobileRuntimeStorage['platform'] = platformRaw === 'ios' ? 'ios' : platformRaw === 'android' ? 'android' : 'unknown';
      const appVersion = hash.get('app_version') || query.get('app_version') || '1.0.0-beta';
      const model = hash.get('device') || query.get('device') || '';
      const controls = hash.get('controls') === '1' || query.get('controls') === '1';
      const deviceType: MobileRuntimeStorage['deviceType'] = /ipad|tablet/i.test(model) || /iPad/i.test(navigator.userAgent) ? 'tablet' : 'mobile';
      const runtime: MobileRuntimeStorage = {
        active: true,
        platform,
        deviceType,
        version: appVersion,
        model,
        osVersion: '',
        deviceId: getMobileDeviceId(),
      };
      try {
        window.localStorage.setItem('muzic_mobile_runtime', JSON.stringify(runtime));
        window.localStorage.setItem('muzic_mobile_app', '1');
      } catch { /* storage no disponible */ }
      (window as unknown as { __MUZIC_MOBILE__?: unknown }).__MUZIC_MOBILE__ = runtime;

      const token = hash.get('token') || query.get('token') || '';
      const guest = query.get('guest') || '';
      const target = new URLSearchParams({ mobile: '1', app: '1', platform, app_version: appVersion });
      if (deviceType) target.set('device_type', deviceType);
      if (controls) target.set('controls', '1');

      if (token) {
        try {
          setStatus('Validando sesión CISZU ID…');
          const response = await fetch('/api/launcher/web-session', {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
            body: '{}',
            cache: 'no-store',
          });
          const data = (await response.json().catch(() => ({}))) as { session?: { access_token?: string; refresh_token?: string } };
          if (!response.ok || !data.session?.access_token || !data.session?.refresh_token) {
            throw new Error('session_bridge_failed');
          }
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
          });
          if (sessionError) throw sessionError;
          const accessToken = data.session.access_token;
          // Registrar dispositivo móvil y presencia con el cliente 'mobile'.
          await fetch('/api/account/devices', {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: '{}',
          }).catch(() => undefined);
          await fetch('/api/account/presence', {
            method: 'PUT',
            headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ website: 'muzicmania', client: 'mobile', status: 'active', device: deviceType }),
          }).catch(() => undefined);
          try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch { /* noop */ }
          if (!cancelled) {
            setStatus('Entrando al juego en modo teléfono…');
            router.replace(`/play?${target.toString()}`);
          }
          return;
        } catch {
          if (!cancelled) {
            setError('La sesión móvil no se pudo validar. Puedes reintentar o entrar como invitado.');
            setGuestName(`Guest${Math.floor(100000 + Math.random() * 899999)}`);
          }
          return;
        }
      }

      if (guest && /^Guest\d{6}$/.test(guest)) {
        target.set('guest', guest);
      } else {
        const generated = `Guest${Math.floor(100000 + Math.random() * 899999)}`;
        target.set('guest', generated);
        setGuestName(generated);
      }
      try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch { /* noop */ }
      if (!cancelled) {
        setStatus('Entrando como invitado en modo teléfono…');
        router.replace(`/play?${target.toString()}`);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const continueAsGuest = () => {
    const query = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const platform = (hash.get('platform') || query.get('platform') || 'android').toLowerCase();
    const target = new URLSearchParams({
      mobile: '1',
      app: '1',
      platform: platform === 'ios' ? 'ios' : 'android',
      app_version: hash.get('app_version') || query.get('app_version') || '1.0.0-beta',
      guest: guestName || `Guest${Math.floor(100000 + Math.random() * 899999)}`,
    });
    if (hash.get('controls') === '1' || query.get('controls') === '1') target.set('controls', '1');
    router.replace(`/play?${target.toString()}`);
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4 text-white">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-center">
        <p className="text-[9px] font-black uppercase tracking-[0.35em] text-cyan-300">MuzicMania Mobile</p>
        <h1 className="mt-2 font-header text-2xl font-black uppercase italic tracking-tight text-white">Entrando al juego</h1>
        {!error ? (
          <>
            <div className="mx-auto mt-5 h-9 w-9 animate-spin rounded-full border-2 border-cyan-400/30 border-t-cyan-300" />
            <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-white/55">{status}</p>
          </>
        ) : (
          <>
            <p className="mt-4 text-[11px] leading-relaxed text-rose-200">{error}</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => window.location.reload()} className="rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-cyan-100">
                Reintentar
              </button>
              <button type="button" onClick={continueAsGuest} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70">
                Entrar como invitado
              </button>
              <Link href="/" className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70">
                Inicio
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
