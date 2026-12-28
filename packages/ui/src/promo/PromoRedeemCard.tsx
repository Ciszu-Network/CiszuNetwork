'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PROMO_KIND_LABELS,
  PROMO_WEBSITE_LABELS,
  promoErrorMessage,
} from '@ciszunetwork/utils/redemption-codes';
import { useToastOptional } from '../Toast';
import {
  dispatchPromoSecret,
  normalizePromoSite,
  normalizeSecretFromAny,
  promoApiFetch,
  readPromoAuthToken,
  resolvePromoToken,
  type PromoSecretPayload,
} from './promoClient';

interface PromoRewardRow {
  id: string;
  type: string;
  channel: string;
  reward_key: string;
  params: Record<string, unknown>;
  active: boolean;
  expires_at: string | null;
  created_at: string;
}

interface PromoRedemptionRow {
  id: string;
  code: string;
  kind: string;
  category: string;
  website: string;
  created_at: string;
  rewards: Array<Record<string, unknown>>;
}

interface PromoMePayload {
  success: boolean;
  website?: string;
  rewards?: PromoRewardRow[];
  secrets?: PromoRewardRow[];
  creatorCode?: { code: string; creator_label?: string | null; active_date?: string } | null;
  previousCreatorCode?: { code: string; active_date?: string } | null;
  ccAccount?: {
    validated: boolean;
    code: string | null;
    code_id?: string | null;
    creator_label?: string | null;
    active_date?: string | null;
    source?: string | null;
  } | null;
  redemptions?: PromoRedemptionRow[];
  tags?: Array<{ tag: string; note?: string | null }>;
  telemetry?: { registeredCodes?: number; totalRedemptions?: number };
}

interface PromoDelivery {
  type: string;
  channel: string;
  label: string;
  amount?: number;
  balance?: number;
  variant?: string;
  params?: Record<string, unknown>;
}

export interface PromoRedeemCardProps {
  website?: string;
  site?: string;
  title?: string;
  className?: string;
  bare?: boolean;
  showHistory?: boolean;
  getToken?: () => Promise<string | null>;
  /** true solo en la tienda de MuzicMania: habilita el canje de códigos CC. */
  storeMode?: boolean;
}

const CC_DISCLAIMER_KEY = 'ciszu_cc_support_notice_dismissed';

function kindLabel(kind: string | undefined | null): string {
  if (!kind) return '';
  return (PROMO_KIND_LABELS as Record<string, string>)[kind] ?? kind.toUpperCase();
}

const REWARD_TYPE_LABELS: Record<string, string> = {
  secret: 'Secreto',
  beatz: 'Beatz',
  item: 'Artículo',
  discount: 'Descuento',
  plan: 'Plan',
  creator: 'Creador',
  custom: 'Recompensa',
};

function rewardSummary(row: PromoRewardRow): string {
  const p = row.params ?? {};
  if (row.type === 'secret') return `Secreto: ${String(p.channel_name ?? p.message ?? 'desbloqueado')}`;
  if (row.type === 'beatz') return `+${Number(p.amount ?? 0)} Beatz`;
  if (row.type === 'discount') {
    const code = typeof p.discount_code === 'string' && p.discount_code ? ` [${p.discount_code}]` : '';
    const reason = typeof p.reason === 'string' && p.reason ? ` · ${p.reason}` : '';
    return `Descuento ${Number(p.percent ?? 0)}%${code}${p.applies_to ? ` (${String(p.applies_to)})` : ''}${reason}`;
  }
  if (row.type === 'plan') return `Plan ${String(p.plan ?? 'Premium')}`;
  if (row.type === 'item') return `Artículo ${String(p.name ?? p.item_slug ?? '')}`.trim();
  if (row.type === 'creator') return `Código de creador ${String(p.label ?? '')}`.trim();
  return String(p.label ?? REWARD_TYPE_LABELS[row.type] ?? row.type);
}

export function PromoRedeemCard({
  website,
  site,
  title,
  className = '',
  bare = false,
  showHistory = true,
  getToken,
  storeMode = false,
}: PromoRedeemCardProps) {
  const toastCtx = useToastOptional();
  const resolvedSite = normalizePromoSite(website ?? site);
  const [token, setToken] = useState<string | null>(null);
  const [me, setMe] = useState<PromoMePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [lastDeliveries, setLastDeliveries] = useState<PromoDelivery[]>([]);
  const [ccEditing, setCcEditing] = useState(false);
  const [ccInput, setCcInput] = useState('');
  const [ccNoticeDismissed, setCcNoticeDismissed] = useState(false);

  const notify = useCallback(
    (text: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
      toastCtx?.toast(text, type);
    },
    [toastCtx],
  );

  useEffect(() => {
    try {
      setCcNoticeDismissed(window.localStorage.getItem(CC_DISCLAIMER_KEY) === '1');
    } catch {
      /* storage no disponible */
    }
  }, []);

  const dismissCcNotice = () => {
    setCcNoticeDismissed(true);
    try {
      window.localStorage.setItem(CC_DISCLAIMER_KEY, '1');
    } catch {
      /* storage no disponible */
    }
  };

  const loadMe = useCallback(async () => {
    const currentToken = await resolvePromoToken(getToken);
    setToken(currentToken);
    if (!currentToken) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      const res = await promoApiFetch('/api/promo/me', { method: 'GET' }, getToken);
      const data = (await res.json().catch(() => ({}))) as PromoMePayload & { message?: string };
      if (!res.ok || !data.success) {
        setMe(null);
        setError(data.message || 'No se pudo cargar tus códigos.');
        return;
      }
      setMe(data);
    } catch {
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    void loadMe();
  }, [loadMe]);

  useEffect(() => {
    const onRedeemed = () => void loadMe();
    const onStorage = () => {
      const next = readPromoAuthToken();
      setToken((prev) => (prev !== next ? next : prev));
      if (next !== token) void loadMe();
    };
    window.addEventListener('ciszu:promo-redeemed', onRedeemed);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('ciszu:promo-redeemed', onRedeemed);
      window.removeEventListener('storage', onStorage);
    };
  }, [loadMe, token]);

  const submit = async () => {
    const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
    if (normalized.length < 2) {
      setError('Escribe un código de 2 a 20 caracteres (solo MAYÚSCULAS y números).');
      return;
    }
    if (busy) return;
    const latestToken = await resolvePromoToken(getToken);
    setToken(latestToken);
    if (!latestToken) {
      setError(promoErrorMessage('unauthorized'));
      notify('Inicia sesión para canjear códigos PROMO/CC.', 'warning');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    setLastDeliveries([]);
    try {
      const res = await promoApiFetch(
        '/api/promo/redeem',
        { method: 'POST', body: JSON.stringify({ code: normalized, context: storeMode ? 'store' : 'promo' }) },
        getToken,
      );
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        message?: string;
        kind?: string;
        category?: string;
        deliveries?: PromoDelivery[];
        secrets?: PromoSecretPayload[];
        balance?: number | null;
      };
      if (!res.ok || !data.success) {
        const msg = data.message || promoErrorMessage(data.error || 'unknown');
        setError(msg);
        notify(msg, 'error');
        return;
      }
      const deliveries = Array.isArray(data.deliveries) ? data.deliveries : [];
      setLastDeliveries(deliveries);
      if (typeof data.balance === 'number' && Number.isFinite(data.balance)) {
        try {
          window.dispatchEvent(new CustomEvent('muzic:wallet-updated', { detail: { points: data.balance } }));
        } catch {
          /* sin window */
        }
      }
      const labels = deliveries.map((delivery) => delivery.label).filter(Boolean);
      const okMsg = `${data.message || promoErrorMessage('successful')}${
        labels.length ? ` Recompensas: ${labels.join(' · ')}.` : ''
      }${data.kind ? ` [${kindLabel(data.kind)}]` : ''}`;
      setMessage(okMsg);
      notify(labels.length ? `Código canjeado: ${labels.join(' · ')}` : 'Código canjeado.', 'success');
      setCode('');
      const secrets = Array.isArray(data.secrets) && data.secrets.length > 0 ? data.secrets : [];
      for (const secret of secrets) {
        const normalizedSecret = normalizeSecretFromAny(secret);
        if (normalizedSecret) {
          try {
            window.localStorage.setItem(`ciszu-promo-secret-seen:${normalizedSecret.variant}`, '1');
          } catch {
            /* sin storage */
          }
          dispatchPromoSecret(normalizedSecret);
        }
      }
      window.dispatchEvent(new CustomEvent('ciszu:promo-redeemed', { detail: { code: normalized, kind: data.kind } }));
      await loadMe();
    } catch {
      setError('No se pudo conectar con el servidor. Intenta de nuevo.');
      notify('No se pudo canjear el código.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const updateCreatorCode = async (action: 'clear' | 'cc_update', nextCode?: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await promoApiFetch(
        '/api/promo/creator-code',
        { method: 'POST', body: JSON.stringify(action === 'clear' ? { action: 'clear' } : { action, code: nextCode }) },
        getToken,
      );
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !data.success) {
        setError(data.message || 'No se pudo actualizar el código CC.');
        return;
      }
      setMessage(data.message || (action === 'clear' ? 'Código CC removido.' : 'Código CC actualizado.'));
      notify(action === 'clear' ? 'Código CC removido.' : 'Código CC actualizado.', 'success');
      setCcEditing(false);
      setCcInput('');
      await loadMe();
      window.dispatchEvent(new CustomEvent('ciszu:promo-redeemed'));
    } catch {
      setError('No se pudo actualizar el código CC.');
    } finally {
      setBusy(false);
    }
  };

  const activeRewards = useMemo(
    () => (me?.rewards ?? []).filter((row) => row.active && (!row.expires_at || Date.parse(row.expires_at) > Date.now())),
    [me],
  );
  const secrets = me?.secrets ?? activeRewards.filter((row) => row.type === 'secret');
  const nonSecretRewards = activeRewards.filter((row) => row.type !== 'secret');
  const telemetry = me?.telemetry;
  const isCcAccount = Boolean(me?.ccAccount?.validated) || (me?.tags ?? []).some((entry) => String(entry.tag).toLowerCase() === 'cc');
  const currentCcCode = me?.ccAccount?.code || me?.creatorCode?.code || '';

  const cardCls = bare
    ? `relative space-y-4 text-white ${className}`
    : `relative overflow-hidden rounded-3xl border border-fuchsia-400/20 bg-gradient-to-br from-[#170b2f]/95 via-[#090a18]/95 to-[#05060d]/95 p-5 text-white shadow-[0_28px_70px_-32px_rgba(168,85,247,0.55)] backdrop-blur-xl sm:p-6 ${className}`;

  return (
    <div className={cardCls} data-promo-redeem-card data-website={resolvedSite} data-store-mode={storeMode ? 'true' : 'false'}>
      {!bare && (
        <>
          <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-16 h-52 w-52 rounded-full bg-cyan-500/10 blur-3xl" />
        </>
      )}
      <div className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/30 bg-fuchsia-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-[0.25em] text-fuchsia-200">
            {storeMode ? 'Canje en tienda · PROMO + CC' : 'PROMO'}
          </span>
          <h3 className="mt-3 font-header text-lg font-black uppercase italic tracking-tight text-white">
            {title || (storeMode ? 'Canjear códigos en la tienda' : 'Canjear código PROMO')}
          </h3>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/55">
            Canjea aquí tus códigos de {PROMO_WEBSITE_LABELS[resolvedSite]}. La recompensa se reclama
            automáticamente y se avisa por notificación. Los <strong className="text-white/80">PROMO</strong> son de un
            solo uso por cuenta.{' '}
            {storeMode
              ? 'Los códigos CC (Creator Content) solo se canjean en la tienda de MuzicMania, exigen cuenta validada CC y pueden reutilizarse cada 24 horas.'
              : 'Los códigos CC (Creator Content) solo se canjean en la tienda de MuzicMania.'}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          {isCcAccount && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-gradient-to-r from-amber-300/20 via-yellow-300/10 to-purple-400/20 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-amber-100 shadow-[0_10px_25px_-14px_rgba(251,191,36,0.8)]">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.9)]" />
              Creator Content (CC)
              {currentCcCode && <span className="font-mono normal-case tracking-normal text-amber-200/80">· {currentCcCode}</span>}
            </span>
          )}
          {telemetry && (
            <span
              className="rounded-full border border-white/10 bg-black/30 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-white/45"
              title="Cantidad de códigos PROMO/CC que esta cuenta registró/creó desde el panel staff (no es la cantidad de códigos que has canjeado; las cuentas sin rol staff suelen ver 0)."
            >
              Códigos que creaste (staff): {Number(telemetry.registeredCodes ?? 0)}
            </span>
          )}
        </div>
      </div>

      {storeMode && !ccNoticeDismissed && (
        <div className="relative flex items-start gap-3 rounded-2xl border border-cyan-400/25 bg-gradient-to-r from-cyan-400/10 via-sky-400/5 to-transparent px-4 py-3 text-[11px] leading-relaxed text-cyan-50/85">
          <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-cyan-300/40 bg-cyan-400/15 text-[10px] font-black text-cyan-200">i</span>
          <p className="flex-1">
            ¿Eres creador de contenido (CC)? Puedes solicitar tu validación como cuenta CC y tu código CC al soporte
            desde <a href="/support" className="font-bold text-cyan-200 underline decoration-cyan-300/40 underline-offset-2">Soporte</a>{' '}
            o <a href="/contact" className="font-bold text-cyan-200 underline decoration-cyan-300/40 underline-offset-2">Contacto</a>.
          </p>
          <button
            type="button"
            onClick={dismissCcNotice}
            aria-label="Ocultar aviso de soporte CC"
            title="Ocultar este aviso (se guarda en este dispositivo)"
            className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/10 bg-black/25 text-white/45 transition hover:bg-white/10 hover:text-white"
          >
            <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
      )}

      {isCcAccount && token && (
        <div className="relative rounded-2xl border border-amber-300/20 bg-gradient-to-r from-amber-300/[0.07] via-fuchsia-400/[0.04] to-transparent p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[9px] font-black uppercase tracking-[0.25em] text-amber-200/80">Cuenta verificada CC</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 font-mono text-sm font-black tracking-widest text-white">
                {ccEditing ? (
                  <input
                    value={ccInput}
                    onChange={(event) => {
                      setCcInput(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20));
                      if (error) setError('');
                    }}
                    maxLength={20}
                    placeholder="NUEVO CÓDIGO CC"
                    aria-label="Editar código CC"
                    className="w-48 rounded-xl border border-amber-300/40 bg-black/50 px-3 py-2 font-mono text-sm text-amber-100 outline-none focus:border-amber-200"
                  />
                ) : (
                  currentCcCode ? (
                    <>
                      <span className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 text-amber-100">
                        {currentCcCode}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-white/35">CC actual de la cuenta</span>
                    </>
                  ) : (
                    <span className="text-[10px] font-bold uppercase tracking-widest text-white/45">
                      Sin código CC activo hoy · se renueva cada 24 h
                    </span>
                  )
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ccEditing ? (
                <>
                  <button
                    type="button"
                    disabled={busy || ccInput.trim().length < 2}
                    onClick={() => void updateCreatorCode('cc_update', ccInput)}
                    className="rounded-xl border border-emerald-400/40 bg-emerald-400/15 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/25 disabled:opacity-40"
                  >
                    {busy ? 'Guardando…' : 'Guardar'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setCcEditing(false);
                      setCcInput('');
                    }}
                    className="rounded-xl border border-white/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/50 transition hover:text-white"
                  >
                    Cancelar
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setCcEditing(true);
                      setCcInput(currentCcCode);
                    }}
                    className="rounded-xl border border-amber-300/35 bg-amber-300/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-300/20 disabled:opacity-40"
                  >
                    {currentCcCode ? 'Editar CC' : 'Agregar CC'}
                  </button>
                  {currentCcCode && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updateCreatorCode('clear')}
                      className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-40"
                    >
                      Remover
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <p className="relative text-[11px] font-bold text-white/45">Cargando tus recompensas…</p>
      ) : !token ? (
        <p className="relative rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[11px] font-bold text-white/50">
          Inicia sesión para canjear códigos y ver tus recompensas activas.
        </p>
      ) : (
        <>
          <div className="relative flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/35 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:flex-row">
            <input
              value={code}
              onChange={(event) => {
                setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20));
                if (error) setError('');
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void submit();
              }}
              maxLength={20}
              placeholder={storeMode ? 'CÓDIGO PROMO O CC' : 'CÓDIGO PROMO'}
              aria-label="Código de canjeo"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm font-bold uppercase tracking-widest text-white outline-none transition placeholder:text-white/25 focus:border-fuchsia-400/60 focus:bg-black/40"
            />
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy || code.trim().length < 2}
              className="rounded-xl bg-gradient-to-r from-fuchsia-500 via-purple-500 to-cyan-500 px-5 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white shadow-[0_12px_30px_-14px_rgba(217,70,239,0.9)] transition hover:scale-[1.02] active:scale-95 disabled:opacity-45"
            >
              {busy ? 'Canjeando…' : 'Canjear'}
            </button>
          </div>
          <p className="relative text-[10px] leading-relaxed text-white/40">
            Solo MAYÚSCULAS y números (2–20 caracteres). El código debe corresponder al alcance de esta web.
            {storeMode ? ' Los CC se renuevan cada 24 h.' : ' ¿Tienes un código CC? Cánjealo en la tienda de MuzicMania.'}
          </p>
          {error && (
            <p className="relative rounded-2xl border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-[11px] font-bold text-rose-200" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="relative rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-[11px] font-bold text-emerald-200" role="status">
              {message}
            </p>
          )}
          {lastDeliveries.length > 0 && (
            <ul className="relative space-y-1 text-[11px] text-white/85">
              {lastDeliveries.map((delivery, index) => (
                <li key={`${delivery.type}-${index}`} className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                    {REWARD_TYPE_LABELS[delivery.type] ?? delivery.type}
                  </span>
                  <span>{delivery.label}</span>
                  {typeof delivery.balance === 'number' && (
                    <span className="text-[10px] text-white/45">Saldo actual: {delivery.balance} Beatz</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {me && (secrets.length > 0 || nonSecretRewards.length > 0 || me.creatorCode) && (
        <div className="relative space-y-3 rounded-2xl border border-white/10 bg-white/[0.035] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/40">Tus recompensas activas</p>
            {telemetry && (
              <span className="text-[9px] font-bold uppercase tracking-widest text-white/30">
                {Number(telemetry.totalRedemptions ?? 0)} canje(s) realizados por esta cuenta
              </span>
            )}
          </div>
          {secrets.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {secrets.map((secret) => {
                const normalized = normalizeSecretFromAny(secret);
                if (!normalized) return null;
                return (
                  <button
                    key={secret.id}
                    type="button"
                    onClick={() => dispatchPromoSecret(normalized)}
                    className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-400/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-fuchsia-200 transition hover:bg-fuchsia-400/20"
                  >
                    Ver secreto: {normalized.channelName}
                  </button>
                );
              })}
            </div>
          )}
          {nonSecretRewards.length > 0 && (
            <ul className="space-y-1.5 text-[11px] text-white/85">
              {nonSecretRewards.map((reward) => (
                <li key={reward.id} className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-white/55">
                    {REWARD_TYPE_LABELS[reward.type] ?? reward.type}
                  </span>
                  <span>{rewardSummary(reward)}</span>
                  {reward.expires_at && (
                    <span className="text-[10px] text-white/40">
                      vence {new Date(reward.expires_at).toLocaleDateString('es-VE')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {me.creatorCode && !isCcAccount && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-neon-purple/25 bg-neon-purple/[0.06] px-3 py-2.5">
              <span className="text-[9px] font-black uppercase tracking-widest text-white/40">Código de creador activo:</span>
              <span className="font-mono text-sm font-black tracking-widest text-white">{me.creatorCode.code}</span>
              <span className="text-[10px] text-white/40">Se reinicia diariamente (UTC).</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void updateCreatorCode('clear')}
                className="ml-auto rounded-lg border border-rose-400/30 bg-rose-400/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-50"
              >
                Quitar
              </button>
            </div>
          )}
          {me.previousCreatorCode && me.previousCreatorCode.code && !me.creatorCode && !isCcAccount && (
            <p className="text-[10px] text-white/40">
              Tu código de creador anterior ({me.previousCreatorCode.code}) se reinició diariamente. Puedes agregar uno nuevo.
            </p>
          )}
        </div>
      )}

      {showHistory && me && (me.redemptions?.length ?? 0) > 0 && (
        <details className="relative rounded-2xl border border-white/10 bg-white/[0.025] p-4">
          <summary className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-white/45">
            Historial de canjes ({me.redemptions?.length ?? 0})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {(me.redemptions ?? []).slice(0, 8).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/45">
                <span className="font-bold text-white/80">
                  {row.code} <span className="text-white/35">· {kindLabel(row.kind)}</span>
                </span>
                <span>
                  {PROMO_WEBSITE_LABELS[(row.website as keyof typeof PROMO_WEBSITE_LABELS) ?? 'all'] ?? row.website} ·{' '}
                  {new Date(row.created_at).toLocaleString('es-VE')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

export default PromoRedeemCard;
