'use client';

/**
 * Dock único de staff + debug.
 *
 * Antes había dos paneles flotantes (DebugDock y StaffDock) que se solapaban.
 * Ahora hay una sola píldora con la estética del antiguo DEBUG y un panel con
 * dos pestañas: Staff (moderación/elevación) y Debug (herramientas de prueba).
 * Solo aparece para cuentas staff autenticadas.
 */

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Icon';
import { useDebugMode } from '../debug/DebugProvider';
import { DebugPanelBody } from '../debug/DebugDock';
import { PromoStaffPanel } from '../promo/PromoStaffPanel';
import { DiscountStaffPanel } from '../promo/DiscountStaffPanel';
import { MuzicmaniaStaffPanel } from '../staff/MuzicmaniaStaffPanel';
import { performLogout } from './logout';

type Tab = 'staff' | 'muzic' | 'promo' | 'discounts' | 'debug';

export default function StaffDock() {
  const debug = useDebugMode();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('staff');
  const [target, setTarget] = useState('');
  const [category, setCategory] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [premiumTarget, setPremiumTarget] = useState('');
  const [premiumBusy, setPremiumBusy] = useState(false);
  const [premiumMsg, setPremiumMsg] = useState('');
  const [premiumData, setPremiumData] = useState<{
    betaActive?: boolean;
    entitlement?: { plan?: string; source?: string; hasPremium?: boolean; trialActive?: boolean; trialAvailable?: boolean; staffBlocked?: boolean; trialDisabled?: boolean; grantedPlan?: string | null };
    // grantedPlan se usa en la UI; el payload de estado incluye entitlement.grantedPlan.
    trial?: { active?: boolean; available?: boolean; disabled?: boolean };
    paid?: { active?: boolean; plan_id?: string } | null;
    staff?: { blocked?: boolean; trialDisabled?: boolean; grantedPlan?: string | null } | null;
  } | null>(null);
  const [premiumPlan, setPremiumPlan] = useState('');
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastPos = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(`ciszu-staff-dock:${debug.site}`);
      if (saved) setPos(JSON.parse(saved));
    } catch {
      /* sin posición guardada */
    }
  }, [debug.site]);

  const pointerDown = (event: React.PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    drag.current = { x: event.clientX - rect.left, y: event.clientY - rect.top, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const pointerMove = (event: React.PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    const next = {
      x: Math.max(8, Math.min(window.innerWidth - 120, event.clientX - drag.current.x)),
      y: Math.max(8, Math.min(window.innerHeight - 48, event.clientY - drag.current.y)),
    };
    if (Math.abs(next.x - (pos?.x ?? next.x)) > 4 || Math.abs(next.y - (pos?.y ?? next.y)) > 4) {
      drag.current.moved = true;
    }
    setPos(next);
    lastPos.current = next;
  };

  const pointerUp = () => {
    if (drag.current?.moved) {
      suppressClick.current = true;
      if (lastPos.current) {
        try {
          window.localStorage.setItem(`ciszu-staff-dock:${debug.site}`, JSON.stringify(lastPos.current));
        } catch {
          /* sin persistencia */
        }
      }
    }
    drag.current = null;
  };

  useEffect(() => {
    const update = () => setMountNode((document.fullscreenElement as HTMLElement | null) ?? document.body);
    update();
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  useEffect(() => {
    // El estado se refresca una vez al montar (DebugProvider gestiona foco e intervalo largo).
    // Antes se hacía polling cada 10 s para usuarios no-staff: hasta 8.640 invocaciones/día por pestaña.
    void debug.refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!debug.staff || !mountNode) return null;

  const label = debug.authorized && debug.enabled ? 'DEBUG' : 'STAVE';

  const revokeSessions = async () => {
    if (!target.trim() || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const response = await debug.apiFetch('/api/moderation/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke_sessions', targetId: target.trim() }),
      });
      const data = (await response.json().catch(() => ({}))) as { success?: boolean; revoked?: number; error?: string };
      if (response.status === 401) {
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
      const response = await debug.apiFetch('/api/moderation/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke_sessions', targetId: 'categoria', category }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        revoked?: number;
        affected?: number;
        error?: string;
      };
      if (response.status === 401) {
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

  const premiumSite = debug.site === 'muzicmania' || debug.site === 'ciszubot';
  const premiumPlans = debug.site === 'muzicmania' ? ['vip', 'business'] : ['gold', 'diamond', 'platinum', 'lifetime'];
  const canToggleBeta = debug.staff.role === 'owner' || debug.staff.role === 'admin';

  const loadPremium = async () => {
    if (!premiumSite || !premiumTarget.trim() || premiumBusy) return;
    setPremiumBusy(true);
    setPremiumMsg('');
    try {
      const response = await debug.apiFetch(`/api/staff/premium?userId=${encodeURIComponent(premiumTarget.trim())}`);
      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        payload?: typeof premiumData;
        error?: string;
        message?: string;
      };
      if (response.status === 401 && data.error === 'step_up_required') {
        throw new Error('Necesitas una sesión step-up: verifica un código ELEV- en tu configuración.');
      }
      if (!response.ok || !data.success || !data.payload) throw new Error(data.error || 'No se pudo consultar el premium.');
      setPremiumData(data.payload);
      setPremiumPlan(data.payload.entitlement?.plan && premiumPlans.includes(data.payload.entitlement.plan) ? data.payload.entitlement.plan : premiumPlans[0]);
      setPremiumMsg('Estado actualizado.');
    } catch (error) {
      setPremiumMsg(error instanceof Error ? error.message : 'Error al consultar premium.');
    } finally {
      setPremiumBusy(false);
    }
  };

  const premiumAction = async (action: string, extra: Record<string, unknown> = {}) => {
    if (!premiumSite || !premiumTarget.trim() || premiumBusy) return;
    setPremiumBusy(true);
    setPremiumMsg('');
    try {
      const response = await debug.apiFetch('/api/staff/premium', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: premiumTarget.trim(), action, ...extra }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        success?: boolean;
        payload?: typeof premiumData;
        error?: string;
        message?: string;
      };
      if (response.status === 401 && data.error === 'step_up_required') {
        throw new Error('Necesitas una sesión step-up: verifica un código ELEV- en tu configuración.');
      }
      if (!response.ok || !data.success) throw new Error(data.error || 'No se pudo aplicar la acción.');
      if (data.payload) setPremiumData(data.payload);
      setPremiumMsg(`Acción aplicada: ${action}.`);
    } catch (error) {
      setPremiumMsg(error instanceof Error ? error.message : 'Error al aplicar la acción.');
    } finally {
      setPremiumBusy(false);
    }
  };

  return createPortal(
    <>
      <button
        type="button"
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        style={pos ? { left: pos.x, top: pos.y, touchAction: 'none' } : { right: 12, top: 72, touchAction: 'none' }}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          setOpen(true);
          void debug.refresh();
        }}
        className={`fixed z-[120] flex cursor-grab items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest shadow-lg backdrop-blur-md transition active:cursor-grabbing ${
          debug.authorized && debug.enabled
            ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-300'
            : 'border-emerald-400/45 bg-emerald-400/10 text-emerald-300'
        }`}
        title="Panel Stave / debug (arrastra para mover)"
        aria-label="Panel Stave y debug"
        data-staff-dock="pill"
      >
        <Icon name="shield" size={12} />
        <span className={`h-1.5 w-1.5 rounded-full ${debug.authorized && debug.enabled ? 'animate-pulse bg-emerald-400' : 'bg-emerald-400'}`} />
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[1500] flex items-start justify-center overflow-y-auto bg-black/80 p-3 pt-20 backdrop-blur-md sm:pt-24"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-3xl border border-emerald-400/25 bg-[#04120c]/98 p-4 text-white shadow-2xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
            data-staff-dock="panel"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-300">Ciszu Stave · {debug.site}</p>
                <h2 className="mt-1 font-header text-2xl font-black uppercase italic text-white">{debug.staff.name}</h2>
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">
                  {debug.staff.staffId} · {debug.staff.role} · nivel {debug.staff.nivel}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar panel"
                onClick={() => setOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-white/5 text-white/60 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className={`mb-4 grid ${debug.site === 'muzicmania' ? 'grid-cols-5' : 'grid-cols-4'} gap-1.5`}>
              <button
                type="button"
                onClick={() => setTab('staff')}
                className={`rounded-xl border px-2 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                  tab === 'staff' ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-white/45'
                }`}
              >
                Staff
              </button>
              {debug.site === 'muzicmania' && (
                <button
                  type="button"
                  onClick={() => setTab('muzic')}
                  className={`rounded-xl border px-2 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                    tab === 'muzic' ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-white/45'
                  }`}
                >
                  MuzicMania
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('promo')}
                className={`rounded-xl border px-2 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                  tab === 'promo' ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-white/45'
                }`}
              >
                Códigos
              </button>
              <button
                type="button"
                onClick={() => setTab('discounts')}
                className={`rounded-xl border px-2 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                  tab === 'discounts' ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-white/45'
                }`}
              >
                Descuentos
              </button>
              <button
                type="button"
                onClick={() => setTab('debug')}
                className={`rounded-xl border px-2 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                  tab === 'debug' ? 'border-emerald-400/60 bg-emerald-400/15 text-emerald-200' : 'border-white/10 bg-white/[0.03] text-white/45'
                }`}
              >
                Debug
              </button>
            </div>

            {tab === 'staff' ? (
              <div className="space-y-3">
                <p className="text-[10px] leading-relaxed text-white/45">
                  {debug.authorized
                    ? 'Sesión Stave activa. Las acciones de moderación se validan otra vez por rango en el servidor.'
                    : 'Sesión Stave sin elevación debug. Puedes moderar; para herramientas debug necesitas un código step-up.'}
                </p>

                <label className="block text-[9px] font-black uppercase tracking-widest text-emerald-300/80">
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
                  className="w-full rounded-xl border border-red-400/40 bg-red-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-red-200 disabled:opacity-50"
                >
                  {busy ? 'Cerrando…' : 'Cerrar sesiones del usuario'}
                </button>

                <div className="rounded-xl border border-white/10 bg-black/30 p-3">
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

                {premiumSite && (
                  <div className="rounded-xl border border-fuchsia-400/25 bg-fuchsia-400/[0.04] p-3">
                    <p className="text-[9px] font-black uppercase tracking-widest text-fuchsia-300">Premium, free trial y planes (step-up)</p>
                    <p className="mt-1 text-[8px] text-white/40">
                      {debug.site === 'ciszubot' ? 'Usa el Discord ID del titular del premium.' : 'Usa el UUID de la cuenta (CISZU ID).'}
                    </p>
                    <div className="mt-2 flex gap-2">
                      <input
                        value={premiumTarget}
                        onChange={(event) => setPremiumTarget(event.target.value)}
                        placeholder={debug.site === 'ciszubot' ? 'Discord ID' : '00000000-0000-4000-8000-...'}
                        className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[10px] text-white outline-none focus:border-fuchsia-400/60"
                      />
                      <button
                        type="button"
                        onClick={() => void loadPremium()}
                        disabled={premiumBusy || !premiumTarget.trim()}
                        className="shrink-0 rounded-lg border border-fuchsia-400/40 bg-fuchsia-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-200 disabled:opacity-40"
                      >
                        {premiumBusy ? '…' : 'Consultar'}
                      </button>
                    </div>
                    {premiumData && (
                      <div className="mt-3 space-y-2">
                        <p className="text-[9px] leading-relaxed text-white/60">
                          Plan: <strong className="text-white">{premiumData.entitlement?.plan ?? 'free'}</strong> ({premiumData.entitlement?.source ?? 'free'})
                          {' · '}Beta: <strong className="text-white">{premiumData.betaActive ? 'activa' : 'inactiva'}</strong>
                          {' · '}Trial: <strong className="text-white">{premiumData.trial?.active ? 'activo' : premiumData.trial?.disabled ? 'desactivado' : 'disponible'}</strong>
                          {' · '}Pagado: <strong className="text-white">{premiumData.paid?.active ? premiumData.paid.plan_id : 'no'}</strong>
                          {' · '}Bloqueado: <strong className="text-white">{premiumData.entitlement?.staffBlocked ? 'sí' : 'no'}</strong>
                          {premiumData.entitlement?.grantedPlan && <> · Grant: <strong className="text-white">{premiumData.entitlement.grantedPlan}</strong></>}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => void premiumAction('grant_plan', { plan: premiumPlan })}
                            disabled={premiumBusy}
                            className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-200 disabled:opacity-40"
                          >
                            Otorgar plan
                          </button>
                          {debug.site === 'muzicmania' && (
                            <button
                              type="button"
                              onClick={() => void premiumAction('grant_plan', { plan: 'business' })}
                              disabled={premiumBusy}
                              className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-400/15 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-fuchsia-200 disabled:opacity-40"
                            >
                              Activar Business
                            </button>
                          )}
                          <select
                            value={premiumPlan}
                            onChange={(event) => setPremiumPlan(event.target.value)}
                            className="rounded-lg border border-white/10 bg-black/50 px-2 py-1.5 text-[9px] text-white outline-none"
                          >
                            {premiumPlans.map((plan) => (
                              <option key={plan} value={plan}>{plan}</option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => void premiumAction('clear_grant')}
                            disabled={premiumBusy}
                            className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/60 disabled:opacity-40"
                          >
                            Quitar grant
                          </button>
                          <button
                            type="button"
                            onClick={() => void premiumAction('disable_premium')}
                            disabled={premiumBusy}
                            className="rounded-lg border border-red-400/40 bg-red-400/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-red-200 disabled:opacity-40"
                          >
                            Desactivar premium
                          </button>
                          <button
                            type="button"
                            onClick={() => void premiumAction('enable_premium')}
                            disabled={premiumBusy}
                            className="rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-200 disabled:opacity-40"
                          >
                            Activar premium
                          </button>
                          <button
                            type="button"
                            onClick={() => void premiumAction('disable_trial')}
                            disabled={premiumBusy}
                            className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200 disabled:opacity-40"
                          >
                            Desactivar free trial
                          </button>
                          <button
                            type="button"
                            onClick={() => void premiumAction('enable_trial')}
                            disabled={premiumBusy}
                            className="rounded-lg border border-amber-400/30 bg-amber-400/5 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200/80 disabled:opacity-40"
                          >
                            Reactivar free trial
                          </button>
                          {canToggleBeta && (
                            <button
                              type="button"
                              onClick={() => void premiumAction('set_beta', { enabled: !premiumData.betaActive })}
                              disabled={premiumBusy}
                              className="rounded-lg border border-cyan-400/40 bg-cyan-400/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-cyan-200 disabled:opacity-40"
                            >
                              {premiumData.betaActive ? 'Desactivar beta global' : 'Activar beta global'}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {premiumMsg && <p className="mt-2 text-[9px] font-bold text-fuchsia-200">{premiumMsg}</p>}
                  </div>
                )}

                {message && <p className="text-[10px] font-bold text-emerald-200">{message}</p>}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="rounded-xl border border-white/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white"
                  >
                    Recargar
                  </button>
                  <button
                    type="button"
                    onClick={() => void performLogout(null, { closeStaffOnly: true })}
                    className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-amber-200"
                  >
                    Salir de Stave
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void performLogout(null)}
                  className="w-full rounded-xl border border-red-400/30 bg-red-400/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-red-200"
                >
                  Cerrar sesión
                </button>
              </div>
            ) : tab === 'muzic' ? (
              <MuzicmaniaStaffPanel site={debug.site} apiFetch={debug.apiFetch} />
            ) : tab === 'promo' ? (
              <PromoStaffPanel site={debug.site} apiFetch={debug.apiFetch} />
            ) : tab === 'discounts' ? (
              <DiscountStaffPanel site={debug.site} apiFetch={debug.apiFetch} />
            ) : (
              <DebugPanelBody showHeader={false} onClose={() => setOpen(false)} />
            )}
          </div>
        </div>
      )}
    </>,
    mountNode,
  );
}
