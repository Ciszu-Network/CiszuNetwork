'use client';

/**
 * Panel flotante de staff.
 *
 * Solo aparece si hay una elevación temporal válida (`ciszu-staff-elevation:*`),
 * es decir, si el staff completó el step-up al iniciar sesión. El botón es
 * arrastrable y la posición se guarda por web/dispositivo. Las acciones usan la
 * API de moderación, que vuelve a comprobar rango y elevación en el servidor.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';

function currentSite(): string {
  if (typeof window === 'undefined') return 'ciszu';
  const host = window.location.hostname;
  if (host.includes('muzicmania')) return 'muzicmania';
  if (host.includes('ciszubot')) return 'ciszubot';
  if (host.includes('antony')) return 'ciszukoantony';
  return 'ciszu';
}

function readAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    for (const key of Object.keys(storage)) {
      if (!key.startsWith('sb-') || !key.endsWith('-auth-token')) continue;
      try {
        const parsed = JSON.parse(storage.getItem(key) || '{}') as { access_token?: string };
        if (parsed.access_token) return parsed.access_token;
      } catch {
        // ignorar entradas corruptas
      }
    }
  }
  return null;
}

export default function StaffDock() {
  const site = currentSite();
  const elevationKey = `ciszu-staff-elevation:${site}`;
  const [elevated, setElevated] = useState(false);
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState('staff');
  const [target, setTarget] = useState('');
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const checkElevation = useCallback(() => {
    try {
      if (window.localStorage.getItem('ciszu-auth-pending') === '1') {
        setElevated(false);
        return;
      }
      const token = window.sessionStorage.getItem(elevationKey);
      const expires = Number(window.sessionStorage.getItem(`${elevationKey}:expires`) || 0);
      setElevated(Boolean(token) && expires > Date.now());
    } catch {
      setElevated(false);
    }
  }, [elevationKey]);

  useEffect(() => {
    checkElevation();
    const interval = window.setInterval(checkElevation, 5000);
    try {
      const saved = window.localStorage.getItem(`ciszu-staff-dock:${site}`);
      if (saved) setPos(JSON.parse(saved));
    } catch {
      // sin posición guardada
    }
    return () => window.clearInterval(interval);
  }, [checkElevation, site]);

  useEffect(() => {
    if (!elevated) return;
    const token = readAccessToken();
    if (!token) return;
    fetch('/api/auth/staff/status', { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.json())
      .then((data: { role?: string }) => setRole(data.role || 'staff'))
      .catch(() => undefined);
  }, [elevated]);

  if (!elevated) return null;

  const pointerDown = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    drag.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const pointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    const next = {
      x: Math.max(8, Math.min(window.innerWidth - 140, event.clientX - drag.current.x)),
      y: Math.max(8, Math.min(window.innerHeight - 64, event.clientY - drag.current.y)),
    };
    if (Math.abs(next.x - (pos?.x ?? next.x)) > 4 || Math.abs(next.y - (pos?.y ?? next.y)) > 4) {
      drag.current.moved = true;
    }
    setPos(next);
  };

  const pointerUp = () => {
    if (drag.current?.moved && pos) {
      try {
        window.localStorage.setItem(`ciszu-staff-dock:${site}`, JSON.stringify(pos));
      } catch {
        // sin persistencia
      }
    } else if (drag.current && !drag.current.moved) {
      setOpen((value) => !value);
    }
    drag.current = null;
  };

  const pointerUpNoToggle = () => {
    if (drag.current?.moved && pos) {
      try {
        window.localStorage.setItem(`ciszu-staff-dock:${site}`, JSON.stringify(pos));
      } catch {
        // sin persistencia
      }
    }
    drag.current = null;
  };

  const revokeSessions = async () => {
    if (!target.trim() || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const accessToken = readAccessToken();
      const elevationToken = window.sessionStorage.getItem(elevationKey);
      if (!accessToken || !elevationToken) throw new Error('La elevación staff caducó. Vuelve a iniciar sesión.');
      const response = await fetch('/api/moderation/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          'x-staff-elevation': elevationToken,
        },
        body: JSON.stringify({ action: 'revoke_sessions', targetId: target.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { success?: boolean; revoked?: number; error?: string };
      if (response.status === 401 || data.error === 'step_up_required') {
        window.sessionStorage.removeItem(elevationKey);
        window.sessionStorage.removeItem(`${elevationKey}:expires`);
        setElevated(false);
        throw new Error('La elevación caducó. Vuelve a iniciar sesión para pedir una nueva clave.');
      }
      if (!response.ok || !data.success) throw new Error(data.error || 'No se pudieron cerrar las sesiones.');
      setMessage(`Sesiones cerradas: ${data.revoked ?? 0}.`);
      setTarget('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Error al cerrar sesiones.');
    } finally {
      setBusy(false);
    }
  };

  const revokeByCategory = async () => {
    if (!category || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const accessToken = readAccessToken();
      const elevationToken = window.sessionStorage.getItem(elevationKey);
      if (!accessToken || !elevationToken) throw new Error('La elevación staff caducó. Vuelve a iniciar sesión.');
      const response = await fetch('/api/moderation/action', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
          'x-staff-elevation': elevationToken,
        },
        body: JSON.stringify({ action: 'revoke_sessions', targetId: 'categoria', category }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        revoked?: number;
        affected?: number;
        error?: string;
      };
      if (response.status === 401 || data.error === 'step_up_required') {
        window.sessionStorage.removeItem(elevationKey);
        window.sessionStorage.removeItem(`${elevationKey}:expires`);
        setElevated(false);
        throw new Error('La elevación caducó. Vuelve a iniciar sesión para pedir una nueva clave.');
      }
      if (!response.ok || !data.success) throw new Error(data.error || 'No se pudieron cerrar las sesiones.');
      setMessage(`Sesiones de ${data.affected ?? 0} usuario(s) cerradas (${data.revoked ?? 0} revocadas).`);
      setCategory('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Error al cerrar sesiones.');
    } finally {
      setBusy(false);
    }
  };

  const leaveStaff = () => {
    window.sessionStorage.removeItem(elevationKey);
    window.sessionStorage.removeItem(`${elevationKey}:expires`);
    window.location.reload();
  };

  return (
    <>
      <button
        type="button"
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        style={pos ? { left: pos.x, top: pos.y, touchAction: 'none' } : { right: 24, bottom: 96, touchAction: 'none' }}
        className="fixed z-[1500] flex h-10 cursor-grab items-center gap-2 rounded-full border-2 border-emerald-300/60 bg-emerald-500 px-4 text-black shadow-[0_0_30px_rgba(16,185,129,0.45)] active:cursor-grabbing"
        data-staff-dock="pill"
        title="Panel staff (arrastra para mover)"
        aria-label="Panel staff"
      >
        <Icon name="shield" size={18} />
        <span className="font-header text-[10px] font-black uppercase tracking-widest">Staff</span>
      </button>

      {open && (
        <div className="fixed bottom-24 right-4 z-[1500] w-[min(92vw,22rem)] rounded-2xl border border-emerald-400/40 bg-[#04120c]/98 p-4 text-white shadow-2xl backdrop-blur-xl" data-staff-dock="panel">
          <div className="flex items-center justify-between"
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerUpNoToggle}
            style={{ touchAction: 'none' }}
          >
            <div>
              <p className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-300">Panel staff</p>
              <p className="mt-0.5 text-xs font-bold text-white">{role.toUpperCase()}</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="text-white/40 hover:text-white" aria-label="Cerrar">✕</button>
          </div>

          <p className="mt-3 text-[10px] leading-relaxed text-white/45">
            Sesión elevada temporal. Las acciones se validan otra vez por rango en el servidor.
          </p>

          <label className="mt-3 block text-[9px] font-black uppercase tracking-widest text-emerald-300/80">
            UUID del usuario
            <input
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              placeholder="00000000-0000-..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none focus:border-emerald-400/60"
            />
          </label>
          <button
            type="button"
            onClick={() => void revokeSessions()}
            disabled={busy || !target.trim()}
            className="mt-2 w-full rounded-xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-red-200 disabled:opacity-50"
          >
            {busy ? 'Cerrando…' : 'Cerrar sesiones del usuario'}
          </button>
          {message && <p className="mt-2 text-[10px] font-bold text-emerald-200">{message}</p>}

          <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-3">
            <p className="text-[9px] font-black uppercase tracking-widest text-emerald-300/80">Cierre por categoría (admin+)</p>
            <div className="mt-2 flex gap-2">
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[10px] text-white outline-none focus:border-emerald-400/60"
              >
                <option value="">Categoría…</option>
                <option value="mods">Mods</option>
                <option value="admins">Admins</option>
                <option value="staff">Todo el staff</option>
                <option value="bots">Bots</option>
              </select>
              <button
                type="button"
                onClick={() => void revokeByCategory()}
                disabled={busy || !category}
                className="shrink-0 rounded-lg border border-red-400/40 bg-red-400/10 px-2 py-1.5 text-[9px] font-black uppercase tracking-widest text-red-200 disabled:opacity-50"
              >
                Cerrar
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => window.location.reload()} className="rounded-xl border border-white/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
              Recargar
            </button>
            <button type="button" onClick={leaveStaff} className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-amber-200">
              Salir de staff
            </button>
          </div>
        </div>
      )}
    </>
  );
}
