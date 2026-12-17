'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  describeDiscountScope,
  describeDiscountTargets,
  DISCOUNT_STATE_LABELS,
} from '@ciszunetwork/utils/discounts';
import { useToastOptional } from '../Toast';
import { normalizePromoSite } from './promoClient';

export interface DiscountStaffPanelProps {
  site: string;
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
}

interface DiscountSummary {
  id: string;
  code: string;
  name: string;
  description: string;
  state: 'global' | 'particular' | string;
  state_label: string;
  reason: string;
  percent: number;
  status: string;
  scope_websites: string[];
  target_types: string[];
  target_ids: string[];
  conditions: Record<string, unknown>;
  expires_at: string | null;
  starts_at: string;
  max_redemptions: number;
  per_account_limit: number;
  times_used: number;
  created_by_label: string;
  created_by_email: string | null;
  created_by_role: string;
  created_website: string;
  created_via: string;
  created_at: string;
  approval_status: string;
  approval_note: string | null;
  active: boolean;
  deleted_at: string | null;
  expired_at: string | null;
}

interface DiscountTelemetry {
  totalDiscounts?: number;
  activeDiscounts?: number;
  expiredDiscounts?: number;
  pendingDiscounts?: number;
  globalDiscounts?: number;
  particularDiscounts?: number;
  totalUsages?: number;
  activeGrants?: number;
  disabledOverrides?: number;
}

interface DiscountDetail {
  discount: DiscountSummary;
  grants: Array<Record<string, unknown>>;
  overrides: Array<Record<string, unknown>>;
  usages: Array<Record<string, unknown>>;
  audit: Array<Record<string, unknown>>;
}

const STATUS_STYLE: Record<string, string> = {
  active: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200',
  scheduled: 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200',
  expired: 'border-amber-400/40 bg-amber-400/10 text-amber-200',
  inactive: 'border-amber-400/30 bg-amber-400/5 text-amber-200/80',
  pending: 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200',
  rejected: 'border-rose-400/40 bg-rose-400/10 text-rose-200',
  deleted: 'border-white/15 bg-white/5 text-white/40',
};

const STATUS_LABEL: Record<string, string> = {
  active: 'activo',
  scheduled: 'programado',
  expired: 'expirado',
  inactive: 'inactivo',
  pending: 'pendiente',
  rejected: 'rechazado',
  deleted: 'eliminado',
};

export function DiscountStaffPanel({ site, apiFetch }: DiscountStaffPanelProps) {
  const toastCtx = useToastOptional();
  const resolvedSite = normalizePromoSite(site);
  const [discounts, setDiscounts] = useState<DiscountSummary[]>([]);
  const [telemetry, setTelemetry] = useState<DiscountTelemetry>({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [accountRef, setAccountRef] = useState('');
  const [note, setNote] = useState('');
  const [detail, setDetail] = useState<DiscountDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      toastCtx?.toast(text, type);
    },
    [toastCtx],
  );

  const errorFrom = (data: Record<string, unknown>, fallback: string): string => {
    if (typeof data.message === 'string' && data.message) return data.message;
    if (data.error === 'step_up_required') {
      return 'Necesitas una sesión step-up: genera una clave ELEV- en la devcon y verifícala en Configuración.';
    }
    return fallback;
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/discounts/staff?view=list', { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || data.success !== true) {
        setError(errorFrom(data, 'No se pudieron cargar los descuentos.'));
        return;
      }
      setDiscounts(Array.isArray(data.discounts) ? (data.discounts as DiscountSummary[]) : []);
      setTelemetry((data.telemetry as DiscountTelemetry) ?? {});
      setError('');
    } catch {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = async (payload: Record<string, unknown>, fallback: string) => {
    if (busy) return;
    if (!accountRef.trim()) {
      setError('Indica la cuenta (UUID de MuzicMania, Discord ID de CiszuBot o CISZU ID).');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await apiFetch('/api/discounts/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, userRef: accountRef.trim(), note: note.trim() || undefined }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || data.success !== true) {
        const msg = errorFrom(data, fallback);
        setError(msg);
        notify(msg, 'error');
        return;
      }
      const message = typeof data.message === 'string' ? data.message : fallback;
      setNotice(message);
      notify(message, 'success');
      await load();
      if (detail) await loadDetail(detail.discount.code);
    } catch {
      setError('No se pudo conectar con el servidor.');
    } finally {
      setBusy(false);
    }
  };

  const loadDetail = async (code: string) => {
    setDetailLoading(true);
    try {
      const res = await apiFetch(`/api/discounts/staff?view=detail&code=${encodeURIComponent(code)}`, { cache: 'no-store' });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok || data.success !== true) {
        setError(errorFrom(data, 'No se pudo cargar el detalle del descuento.'));
        return;
      }
      setDetail({
        discount: data.discount as DiscountSummary,
        grants: Array.isArray(data.grants) ? (data.grants as Array<Record<string, unknown>>) : [],
        overrides: Array.isArray(data.overrides) ? (data.overrides as Array<Record<string, unknown>>) : [],
        usages: Array.isArray(data.usages) ? (data.usages as Array<Record<string, unknown>>) : [],
        audit: Array.isArray(data.audit) ? (data.audit as Array<Record<string, unknown>>) : [],
      });
      setError('');
    } finally {
      setDetailLoading(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-white/10 bg-black/50 px-2.5 py-1.5 text-[10px] text-white outline-none placeholder:text-white/20 focus:border-emerald-400/60';
  const btnCls =
    'rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-200 disabled:opacity-40';
  const btnGhost = 'rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/60 disabled:opacity-40';
  const btnDanger =
    'rounded-lg border border-rose-400/40 bg-rose-400/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-rose-200 disabled:opacity-40';

  return (
    <div className="space-y-3" data-discount-staff-panel data-website={resolvedSite}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[0.3em] text-emerald-300">
            Descuentos globales / particulares
          </p>
          <p className="mt-0.5 text-[9px] leading-relaxed text-white/40">
            Los descuentos globales aplican a todos; puedes desactivarlos para una cuenta concreta. Los particulares
            se otorgan/revocan por cuenta. Para crear/editar el descuento usa la devcon (sección DESCUENTOS).
          </p>
        </div>
        <button type="button" className={btnGhost} onClick={() => void load()} disabled={loading}>
          {loading ? '…' : 'Refrescar'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-black/30 p-2.5 text-[8px] font-bold uppercase tracking-widest text-white/45 sm:grid-cols-4">
        <span>Total: <strong className="text-white">{telemetry.totalDiscounts ?? discounts.length}</strong></span>
        <span>Activos: <strong className="text-emerald-300">{telemetry.activeDiscounts ?? 0}</strong></span>
        <span>Globales: <strong className="text-cyan-300">{telemetry.globalDiscounts ?? 0}</strong></span>
        <span>Particulares: <strong className="text-fuchsia-300">{telemetry.particularDiscounts ?? 0}</strong></span>
        <span>Usos: <strong className="text-white">{telemetry.totalUsages ?? 0}</strong></span>
        <span>Grants activos: <strong className="text-white">{telemetry.activeGrants ?? 0}</strong></span>
        <span>Overrides off: <strong className="text-amber-300">{telemetry.disabledOverrides ?? 0}</strong></span>
        <span>Pendientes: <strong className="text-fuchsia-300">{telemetry.pendingDiscounts ?? 0}</strong></span>
      </div>

      <div className="grid gap-2 rounded-xl border border-white/10 bg-black/30 p-2.5 sm:grid-cols-2">
        <label className="block text-[8px] font-black uppercase tracking-widest text-emerald-300/70">
          Cuenta destino (UUID MuzicMania / Discord ID CiszuBot / CISZU ID)
          <input
            value={accountRef}
            onChange={(event) => setAccountRef(event.target.value.trim())}
            placeholder="00000000-0000-... / 123456789012345678"
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className="block text-[8px] font-black uppercase tracking-widest text-emerald-300/70">
          Nota (opcional)
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={250}
            placeholder="Motivo de la acción"
            className={`${inputCls} mt-1`}
          />
        </label>
      </div>

      {error && (
        <p className="rounded-lg border border-rose-400/30 bg-rose-400/10 px-2.5 py-2 text-[9px] font-bold text-rose-200" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-2 text-[9px] font-bold text-emerald-200" role="status">
          {notice}
        </p>
      )}

      <div className="space-y-2">
        {loading && discounts.length === 0 ? (
          <p className="text-[9px] font-bold text-white/40">Cargando descuentos…</p>
        ) : discounts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-white/10 px-3 py-4 text-center text-[9px] text-white/35">
            Sin descuentos configurados. Crea uno desde la devcon (DESCUENTOS).
          </p>
        ) : (
          discounts.map((row) => (
            <article key={row.code} className="rounded-xl border border-white/10 bg-black/35 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-header text-base font-black tracking-widest text-white">{row.code}</span>
                    <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-cyan-200">
                      {Number(row.percent)}%
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                        row.state === 'global'
                          ? 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200'
                          : 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200'
                      }`}
                    >
                      {DISCOUNT_STATE_LABELS[row.state as keyof typeof DISCOUNT_STATE_LABELS] ?? row.state}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${
                        STATUS_STYLE[row.status] ?? STATUS_STYLE.inactive
                      }`}
                    >
                      {STATUS_LABEL[row.status] ?? row.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[9px] font-bold text-white/70">{row.name}</p>
                  <p className="mt-0.5 text-[9px] leading-relaxed text-emerald-200/70">Motivo: {row.reason}</p>
                  <p className="mt-1 text-[8px] leading-relaxed text-white/40">
                    Alcance: {describeDiscountScope(row.scope_websites)} · Destino: {describeDiscountTargets(row.target_types, row.target_ids)}
                    {row.conditions && Object.keys(row.conditions).length > 0 ? ` · Condiciones: ${JSON.stringify(row.conditions)}` : ''}
                  </p>
                  <p className="mt-0.5 text-[8px] leading-relaxed text-white/40">
                    Usos: {row.times_used}/{row.max_redemptions > 0 ? row.max_redemptions : '∞'}
                    {row.per_account_limit > 0 ? ` · límite por cuenta: ${row.per_account_limit}` : ''}
                    {row.expires_at ? ` · expira: ${new Date(row.expires_at).toLocaleString('es-VE')}` : ' · sin expiración'}
                  </p>
                  <p className="mt-0.5 text-[8px] leading-relaxed text-white/35">
                    Registrado por {row.created_by_label} ({row.created_by_email || 'sistema'}) · rol {row.created_by_role} · vía {row.created_via} ·{' '}
                    {new Date(row.created_at).toLocaleString('es-VE')}
                  </p>
                  {row.approval_status === 'pending' && (
                    <p className="mt-0.5 text-[8px] font-bold text-fuchsia-300/80">Pendiente de aprobación del owner{row.approval_note ? ` · ${row.approval_note}` : ''}</p>
                  )}
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" className={btnGhost} onClick={() => void loadDetail(row.code)} disabled={detailLoading}>
                  Detalles
                </button>
                {row.status !== 'deleted' && row.state === 'global' && (
                  <>
                    <button
                      type="button"
                      className={btnDanger}
                      onClick={() => void runAction({ action: 'set_user_override', code: row.code, disabled: true }, `No se pudo desactivar ${row.code}.`)}
                      disabled={busy}
                    >
                      Desactivar para cuenta
                    </button>
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() => void runAction({ action: 'set_user_override', code: row.code, disabled: false }, `No se pudo reactivar ${row.code}.`)}
                      disabled={busy}
                    >
                      Reactivar para cuenta
                    </button>
                  </>
                )}
                {row.status !== 'deleted' && row.state === 'particular' && (
                  <>
                    <button
                      type="button"
                      className={btnCls}
                      onClick={() => void runAction({ action: 'grant', code: row.code }, `No se pudo otorgar ${row.code}.`)}
                      disabled={busy}
                    >
                      Otorgar a cuenta
                    </button>
                    <button
                      type="button"
                      className={btnDanger}
                      onClick={() => void runAction({ action: 'revoke', code: row.code }, `No se pudo revocar ${row.code}.`)}
                      disabled={busy}
                    >
                      Revocar a cuenta
                    </button>
                  </>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      {detail && (
        <div className="space-y-2 rounded-xl border border-cyan-400/25 bg-cyan-400/[0.04] p-3 text-[9px] text-white/55">
          <div className="flex items-center justify-between gap-2">
            <p className="font-black uppercase tracking-widest text-cyan-200">
              Detalle {detail.discount.code} · {detail.discount.state} · {Number(detail.discount.percent)}%
            </p>
            <button type="button" className={btnGhost} onClick={() => setDetail(null)}>
              Cerrar
            </button>
          </div>
          <p className="text-white/45">Motivo: {detail.discount.reason}</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            <div>
              <p className="font-bold text-white/70">Grants ({detail.grants.length})</p>
              <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto">
                {detail.grants.slice(0, 20).map((g) => (
                  <li key={String(g.id)} className="text-[8px] text-white/45">
                    {String(g.user_ref)} · {g.active ? 'activo' : 'inactivo'} · {String(g.source || 'manual')}
                    {g.expires_at ? ` · hasta ${new Date(String(g.expires_at)).toLocaleString('es-VE')}` : ''}
                  </li>
                ))}
                {detail.grants.length === 0 && <li className="text-[8px] text-white/30">Sin grants.</li>}
              </ul>
            </div>
            <div>
              <p className="font-bold text-white/70">Overrides ({detail.overrides.length})</p>
              <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto">
                {detail.overrides.slice(0, 20).map((o) => (
                  <li key={`${String(o.website)}-${String(o.user_ref)}`} className="text-[8px] text-white/45">
                    {String(o.user_ref)} · {String(o.website)} · {o.disabled ? 'DESACTIVADO' : 'activo'}
                    {o.note ? ` · ${String(o.note)}` : ''}
                  </li>
                ))}
                {detail.overrides.length === 0 && <li className="text-[8px] text-white/30">Sin overrides.</li>}
              </ul>
            </div>
          </div>
          <div>
            <p className="font-bold text-white/70">Usos recientes ({detail.usages.length})</p>
            <ul className="mt-1 max-h-28 space-y-1 overflow-y-auto">
              {detail.usages.slice(0, 20).map((u) => (
                <li key={String(u.id)} className="text-[8px] text-white/45">
                  {String(u.user_ref)} · {String(u.website)} · {String(u.target_type)}:{String(u.target_id || '—')} ·{' '}
                  {String(u.original_amount)}→{String(u.final_amount)} {String(u.currency)} (-{Number(u.percent_applied)}%) ·{' '}
                  {new Date(String(u.created_at)).toLocaleString('es-VE')}
                </li>
              ))}
              {detail.usages.length === 0 && <li className="text-[8px] text-white/30">Sin usos todavía.</li>}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}

export default DiscountStaffPanel;
