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
  if (row.type === 'secret') {
    return `Secreto: ${String(p.channel_name ?? p.message ?? 'desbloqueado')}`;
  }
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

  const notify = useCallback(
    (text: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
      toastCtx?.toast(text, type);
    },
    [toastCtx],
  );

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

  // Refresca cuando otro componente canjea (evento custom) o cambia la sesión.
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
        {
          method: 'POST',
          body: JSON.stringify({ code: normalized, context: storeMode ? 'store' : 'promo' }),
        },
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
      const labels = deliveries.map((d) => d.label).filter(Boolean);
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

  const clearCreatorCode = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const res = await promoApiFetch(
        '/api/promo/creator-code',
        { method: 'POST', body: JSON.stringify({ action: 'clear' }) },
        getToken,
      );
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !data.success) {
        setError(data.message || 'No se pudo quitar el código de creador.');
        return;
      }
      setMessage(data.message || 'Código de creador quitado.');
      notify('Código de creador quitado.', 'success');
      await loadMe();
      window.dispatchEvent(new CustomEvent('ciszu:promo-redeemed'));
    } catch {
      setError('No se pudo quitar el código de creador.');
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

  const cardCls = bare
    ? `space-y-3 ${className}`
    : `rounded-2xl border border-border bg-card p-5 ${className}`;

  return (
    <div className={cardCls} data-promo-redeem-card data-website={resolvedSite}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">
            {title || (storeMode ? 'Canjear códigos en la tienda' : 'Canjear código PROMO')}
          </h3>
          <p className="mt-1 text-[11px] leading-relaxed text-muted">
            Canjea aquí tus códigos de {PROMO_WEBSITE_LABELS[resolvedSite]}. El canje reclama la recompensa
            automáticamente (sin segundo paso) y avisa por notificación. Los <strong>PROMO</strong> son de un solo uso por
            cuenta.{' '}
            {storeMode
              ? 'Los códigos CC (Creator Content) solo se canjean en la tienda de MuzicMania, exigen cuenta validada CC y pueden reutilizarse cada 24 horas.'
              : 'Los códigos CC (Creator Content) no son PROMO y solo se canjean en la tienda de MuzicMania.'}
          </p>
        </div>
        {(me?.tags ?? []).some((entry) => String(entry.tag).toLowerCase() === 'cc') && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-300/20 via-yellow-300/15 to-purple-400/20 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-amber-100">
            Creator Content (CC)
          </span>
        )}
        {telemetry && (
          <span className="rounded-full border border-border px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest text-muted">
            Registrados por ti: {Number(telemetry.registeredCodes ?? 0)}
          </span>
        )}
      </div>

      {loading ? (
        <p className="text-[11px] font-bold text-muted">Cargando tus recompensas…</p>
      ) : !token ? (
        <p className="rounded-xl border border-border bg-surface px-3 py-2 text-[11px] font-bold text-muted">
          Inicia sesión para canjear códigos y ver tus recompensas activas.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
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
              className="min-w-0 flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm font-bold uppercase tracking-widest text-ink outline-none transition focus:border-neon-blue"
            />
            <button
              type="button"
              onClick={() => void submit()}
              disabled={busy || code.trim().length < 2}
              className="rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2.5 font-header text-[11px] font-black uppercase tracking-widest text-white transition hover:scale-[1.02] active:scale-95 disabled:opacity-50"
            >
              {busy ? 'Canjeando…' : 'Canjear'}
            </button>
          </div>
          <p className="text-[10px] text-muted">
            Solo MAYÚSCULAS y números (2–20 caracteres). El código debe corresponder al alcance de esta web.
            {storeMode ? ' Los CC se renuevan cada 24 h.' : ' ¿Tienes un código CC? Cánjealo en la tienda de MuzicMania.'}
          </p>
          {error && (
            <p className="rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11px] font-bold text-rose-300" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-[11px] font-bold text-emerald-300" role="status">
              {message}
            </p>
          )}
          {lastDeliveries.length > 0 && (
            <ul className="space-y-1 text-[11px] text-ink">
              {lastDeliveries.map((delivery, index) => (
                <li key={`${delivery.type}-${index}`} className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                    {REWARD_TYPE_LABELS[delivery.type] ?? delivery.type}
                  </span>
                  <span>{delivery.label}</span>
                  {typeof delivery.balance === 'number' && (
                    <span className="text-[10px] text-muted">Saldo actual: {delivery.balance} Beatz</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {me && (secrets.length > 0 || nonSecretRewards.length > 0 || me.creatorCode) && (
        <div className="space-y-2 rounded-xl border border-border bg-surface/60 p-3">
          <p className="text-[10px] font-black uppercase tracking-widest text-muted">Tus recompensas activas</p>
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
                    className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-400/10 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-widest text-fuchsia-200 transition hover:bg-fuchsia-400/20"
                  >
                    Ver secreto: {normalized.channelName}
                  </button>
                );
              })}
            </div>
          )}
          {nonSecretRewards.length > 0 && (
            <ul className="space-y-1 text-[11px] text-ink">
              {nonSecretRewards.map((reward) => (
                <li key={reward.id} className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full border border-border px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-muted">
                    {REWARD_TYPE_LABELS[reward.type] ?? reward.type}
                  </span>
                  <span>{rewardSummary(reward)}</span>
                  {reward.expires_at && (
                    <span className="text-[10px] text-muted">
                      vence {new Date(reward.expires_at).toLocaleDateString('es-VE')}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
          {me.creatorCode && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-muted">Código de creador activo:</span>
              <span className="font-header text-sm font-black tracking-widest text-ink">{me.creatorCode.code}</span>
              <span className="text-[10px] text-muted">Se reinicia diariamente (UTC).</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void clearCreatorCode()}
                className="rounded-lg border border-rose-400/30 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-rose-300 disabled:opacity-50"
              >
                Quitar
              </button>
            </div>
          )}
          {me.previousCreatorCode && !me.creatorCode && (
            <p className="text-[10px] text-muted">
              Tu código de creador anterior ({me.previousCreatorCode.code}) se reinició diariamente. Puedes agregar uno nuevo.
            </p>
          )}
        </div>
      )}

      {showHistory && me && (me.redemptions?.length ?? 0) > 0 && (
        <details className="rounded-xl border border-border bg-surface/40 p-3">
          <summary className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-muted">
            Historial de canjes ({me.redemptions?.length ?? 0})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {(me.redemptions ?? []).slice(0, 8).map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted">
                <span className="font-bold text-ink">
                  {row.code} <span className="text-muted">· {kindLabel(row.kind)}</span>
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
