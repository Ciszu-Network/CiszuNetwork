'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToastOptional } from '../Toast';
import { normalizePromoSite, promoApiFetch, resolvePromoToken } from './promoClient';

interface CreatorMeResponse {
  success?: boolean;
  creatorCode?: { code: string; creator_label?: string | null; active_date?: string } | null;
  previousCreatorCode?: { code: string; active_date?: string } | null;
  message?: string;
}

export interface PromoCreatorCodeBoxProps {
  website?: string;
  className?: string;
  getToken?: () => Promise<string | null>;
  onChanged?: () => void;
}

/**
 * Campo manual de la tienda para agregar/quitar el código de creador activo.
 * Solo permite 1 código de creador activo por cuenta y se reinicia diariamente
 * (UTC); "agregar" canjea un código de categoría `creator` y "quitar" lo limpia.
 */
export function PromoCreatorCodeBox({
  website = 'muzicmania',
  className = '',
  getToken,
  onChanged,
}: PromoCreatorCodeBoxProps) {
  const toastCtx = useToastOptional();
  const site = normalizePromoSite(website);
  const [token, setToken] = useState<string | null>(null);
  const [creatorCode, setCreatorCode] = useState<CreatorMeResponse['creatorCode']>(null);
  const [previousCode, setPreviousCode] = useState<CreatorMeResponse['previousCreatorCode']>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      toastCtx?.toast(text, type);
    },
    [toastCtx],
  );

  const load = useCallback(async () => {
    const currentToken = await resolvePromoToken(getToken);
    setToken(currentToken);
    if (!currentToken) {
      setCreatorCode(null);
      return;
    }
    try {
      const res = await promoApiFetch('/api/promo/me', { method: 'GET' }, getToken);
      const data = (await res.json().catch(() => ({}))) as CreatorMeResponse;
      if (!res.ok || !data.success) return;
      setCreatorCode(data.creatorCode ?? null);
      setPreviousCode(data.previousCreatorCode ?? null);
    } catch {
      /* sin conexión */
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const refresh = () => void load();
    window.addEventListener('ciszu:promo-redeemed', refresh);
    return () => window.removeEventListener('ciszu:promo-redeemed', refresh);
  }, [load]);

  const addCode = async () => {
    const code = input.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
    if (code.length < 2) {
      setError('Escribe un código de creador válido (2–20 caracteres, MAYÚSCULAS y números).');
      return;
    }
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await promoApiFetch(
        '/api/promo/creator-code',
        { method: 'POST', body: JSON.stringify({ action: 'set', code }) },
        getToken,
      );
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !data.success) {
        const msg = data.message || 'No se pudo agregar el código de creador.';
        setError(msg);
        notify(msg, 'error');
        return;
      }
      setInput('');
      setMessage(data.message || 'Código de creador activo.');
      notify('Código de creador agregado.', 'success');
      await load();
      onChanged?.();
      window.dispatchEvent(new CustomEvent('ciszu:promo-redeemed'));
    } catch {
      setError('No se pudo agregar el código de creador.');
      notify('No se pudo agregar el código de creador.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const clearCode = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await promoApiFetch(
        '/api/promo/creator-code',
        { method: 'POST', body: JSON.stringify({ action: 'clear' }) },
        getToken,
      );
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !data.success) {
        const msg = data.message || 'No se pudo quitar el código de creador.';
        setError(msg);
        notify(msg, 'error');
        return;
      }
      setMessage(data.message || 'Código de creador quitado.');
      notify('Código de creador quitado.', 'success');
      await load();
      onChanged?.();
      window.dispatchEvent(new CustomEvent('ciszu:promo-redeemed'));
    } catch {
      setError('No se pudo quitar el código de creador.');
      notify('No se pudo quitar el código de creador.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`space-y-3 rounded-2xl border border-neon-purple/25 bg-neon-purple/5 p-4 ${className}`}
      data-promo-creator-box
      data-website={site}
    >
      <div>
        <p className="text-[8px] font-black uppercase tracking-widest text-neon-purple">Código de creador (manual)</p>
        <p className="mt-1 text-[10px] leading-relaxed text-white/45">
          Agrega o quita tu código de creador activo. Solo se permite 1 activo por cuenta, se reinicia/quita
          diariamente (UTC) y debe ser un código de categoría creador. Para solicitar tu registro usa la página de
          contacto.
        </p>
      </div>

      {!token ? (
        <p className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-white/40">
          Inicia sesión para gestionar tu código de creador.
        </p>
      ) : (
        <>
          {creatorCode ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neon-purple/30 bg-black/40 px-3 py-2.5">
              <div>
                <p className="text-[8px] font-black uppercase tracking-widest text-white/40">
                  Código activo (se reinicia cada día)
                </p>
                <p className="font-header text-2xl font-black tracking-widest text-white">{creatorCode.code}</p>
                {creatorCode.creator_label && (
                  <p className="text-[9px] font-bold uppercase tracking-widest text-neon-purple/80">
                    {creatorCode.creator_label}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void clearCode()}
                className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-rose-200 disabled:opacity-40"
              >
                {busy ? '…' : 'Quitar'}
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <input
                value={input}
                onChange={(event) => {
                  setInput(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20));
                  if (error) setError('');
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void addCode();
                }}
                maxLength={20}
                placeholder="CÓDIGO DE CREADOR"
                aria-label="Código de creador"
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-white outline-none placeholder:text-white/20 focus:border-neon-purple/60"
              />
              <button
                type="button"
                disabled={busy || input.trim().length < 2}
                onClick={() => void addCode()}
                className="rounded-xl border border-neon-purple/40 bg-neon-purple/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-purple disabled:opacity-40"
              >
                {busy ? 'Agregando…' : 'Agregar'}
              </button>
            </div>
          )}
          {previousCode && !creatorCode && (
            <p className="text-[9px] font-bold uppercase tracking-widest text-white/35">
              Código anterior reiniciado: {previousCode.code}
            </p>
          )}
          {error && <p className="text-[10px] font-bold text-rose-300">{error}</p>}
          {message && <p className="text-[10px] font-bold text-emerald-300">{message}</p>}
        </>
      )}
    </div>
  );
}

export default PromoCreatorCodeBox;
