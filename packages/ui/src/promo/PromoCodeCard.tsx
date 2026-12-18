'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { PROMO_WEBSITE_LABELS, promoErrorMessage } from '@ciszunetwork/utils/redemption-codes';
import { useToastOptional } from '../Toast';
import {
  dispatchPromoSecret,
  normalizePromoSite,
  normalizeSecretFromAny,
  promoApiFetch,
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
}

interface PromoMePayload {
  success: boolean;
  rewards?: PromoRewardRow[];
  secrets?: PromoRewardRow[];
  redemptions?: PromoRedemptionRow[];
}

interface PromoDelivery {
  type: string;
  channel: string;
  label: string;
  balance?: number;
}

export interface PromoCodeCardProps {
  website?: string;
  site?: string;
  title?: string;
  className?: string;
  showHistory?: boolean;
  getToken?: () => Promise<string | null>;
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
    return `Descuento ${Number(p.percent ?? 0)}%${code}${reason}`;
  }
  if (row.type === 'plan') return `Plan ${String(p.plan ?? 'Premium')}`;
  if (row.type === 'item') return `Artículo ${String(p.name ?? p.item_slug ?? '')}`.trim();
  if (row.type === 'creator') return `Código de creador ${String(p.label ?? '')}`.trim();
  return String(p.label ?? REWARD_TYPE_LABELS[row.type] ?? row.type);
}

/**
 * Tarjeta de canjeo exclusiva para códigos PROMO (sin CC). Se usa en Premium,
 * configuración de cuenta e inventario: los códigos CC solo se canjean en la
 * tienda de MuzicMania.
 */
export function PromoCodeCard({
  website,
  site,
  title,
  className = '',
  showHistory = false,
  getToken,
}: PromoCodeCardProps) {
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
      const data = (await res.json().catch(() => ({}))) as PromoMePayload;
      if (!res.ok || !data.success) {
        setMe(null);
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
    window.addEventListener('ciszu:promo-redeemed', onRedeemed);
    return () => window.removeEventListener('ciszu:promo-redeemed', onRedeemed);
  }, [loadMe]);

  const submit = async () => {
    const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
    if (normalized.length < 2) {
      setError('Escribe un código PROMO de 2 a 20 caracteres (solo MAYÚSCULAS y números).');
      return;
    }
    if (busy) return;
    const latestToken = await resolvePromoToken(getToken);
    setToken(latestToken);
    if (!latestToken) {
      setError(promoErrorMessage('unauthorized'));
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    setLastDeliveries([]);
    try {
      const res = await promoApiFetch(
        '/api/promo/redeem',
        { method: 'POST', body: JSON.stringify({ code: normalized, context: 'promo' }) },
        getToken,
      );
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        message?: string;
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
      }`;
      setMessage(okMsg);
      notify(labels.length ? `Código PROMO canjeado: ${labels.join(' · ')}` : 'Código PROMO canjeado.', 'success');
      setCode('');
      for (const secret of Array.isArray(data.secrets) ? data.secrets : []) {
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
      window.dispatchEvent(new CustomEvent('ciszu:promo-redeemed', { detail: { code: normalized, kind: 'promo' } }));
      await loadMe();
    } catch {
      setError('No se pudo conectar con el servidor. Intenta de nuevo.');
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

  return (
    <section
      className={`relative overflow-hidden rounded-3xl border border-fuchsia-400/20 bg-gradient-to-br from-[#160b2e]/95 via-[#090a18]/95 to-[#05060d]/95 p-5 text-white shadow-[0_28px_70px_-32px_rgba(168,85,247,0.55)] backdrop-blur-xl sm:p-6 ${className}`}
      data-promo-code-card
      data-website={resolvedSite}
    >
      <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-fuchsia-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-48 w-48 rounded-full bg-cyan-500/10 blur-3xl" />

      <header className="relative">
        <span className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/30 bg-fuchsia-400/10 px-3 py-1 text-[9px] font-black uppercase tracking-[0.25em] text-fuchsia-200">
          PROMO
        </span>
        <h3 className="mt-3 font-header text-lg font-black uppercase italic tracking-tight text-white">
          {title || 'Canjear código PROMO'}
        </h3>
        <p className="mt-1.5 max-w-2xl text-[11px] leading-relaxed text-white/55">
          Canjea aquí tus códigos PROMO de {PROMO_WEBSITE_LABELS[resolvedSite]}. La recompensa se reclama
          automáticamente y se avisa por notificación. Cada PROMO es de un solo uso por cuenta.
        </p>
      </header>

      <div className="relative mt-5 space-y-4">
        {loading ? (
          <p className="text-[11px] font-bold text-white/45">Cargando tus recompensas…</p>
        ) : !token ? (
          <p className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[11px] font-bold text-white/50">
            Inicia sesión para canjear códigos PROMO y ver tus recompensas activas.
          </p>
        ) : (
          <>
            <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-black/35 p-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] sm:flex-row">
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
                placeholder="CÓDIGO PROMO"
                aria-label="Código PROMO"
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
                {busy ? 'Canjeando…' : 'Canjear PROMO'}
              </button>
            </div>
            <p className="text-[10px] leading-relaxed text-white/40">
              Solo MAYÚSCULAS y números (2–20 caracteres). El código debe corresponder al alcance de esta web.
            </p>
            {error && (
              <p className="rounded-2xl border border-rose-400/30 bg-rose-400/10 px-4 py-2.5 text-[11px] font-bold text-rose-200" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-2.5 text-[11px] font-bold text-emerald-200" role="status">
                {message}
              </p>
            )}
            {lastDeliveries.length > 0 && (
              <ul className="space-y-1 text-[11px] text-white/85">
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

        {me && (secrets.length > 0 || nonSecretRewards.length > 0) && (
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-white/40">Tus recompensas activas</p>
            {secrets.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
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
              <ul className="mt-3 space-y-1.5 text-[11px] text-white/85">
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
          </div>
        )}

        {showHistory && me && (me.redemptions?.length ?? 0) > 0 && (
          <details className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
            <summary className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-white/45">
              Historial de canjes ({me.redemptions?.length ?? 0})
            </summary>
            <ul className="mt-2 space-y-1.5">
              {(me.redemptions ?? []).slice(0, 8).map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/45">
                  <span className="font-bold text-white/80">{row.code}</span>
                  <span>{new Date(row.created_at).toLocaleString('es-VE')}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}

export default PromoCodeCard;
