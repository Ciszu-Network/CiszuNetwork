'use client';

import { useCallback, useState } from 'react';
import { PROMO_WEBSITE_LABELS } from '@ciszunetwork/utils/redemption-codes';
import { useToastOptional } from '../Toast';
import { normalizePromoSite, promoApiFetch } from './promoClient';

export interface CreatorCodeRequestCardProps {
  website?: string;
  site?: string;
  defaultName?: string;
  defaultEmail?: string;
  className?: string;
  compact?: boolean;
}

/**
 * Tarjeta para las páginas /contact de las 4 webs: permite pedir al staff que
 * registre un código de creador o que valide una cuenta como CC (cuentas CC).
 */
export function CreatorCodeRequestCard({
  website,
  site,
  defaultName = '',
  defaultEmail = '',
  className = '',
  compact = false,
}: CreatorCodeRequestCardProps) {
  const toastCtx = useToastOptional();
  const resolvedSite = normalizePromoSite(website ?? site);
  const [kind, setKind] = useState<'creator_code' | 'cc_account'>('creator_code');
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [creatorUsername, setCreatorUsername] = useState('');
  const [creatorUrl, setCreatorUrl] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const notify = useCallback(
    (text: string, type: 'success' | 'error' | 'info' = 'info') => {
      toastCtx?.toast(text, type);
    },
    [toastCtx],
  );

  const submit = async () => {
    if (busy) return;
    setError('');
    setMessage('');
    const cleanEmail = email.trim();
    const atIndex = cleanEmail.indexOf('@');
    const localPart = atIndex > 0 ? cleanEmail.slice(0, atIndex) : '';
    const domainPart = atIndex > 0 ? cleanEmail.slice(atIndex + 1) : '';
    const dotIndex = domainPart.lastIndexOf('.');
    const validEmail =
      cleanEmail.length <= 180 &&
      atIndex === cleanEmail.lastIndexOf('@') &&
      localPart.length > 0 &&
      domainPart.length >= 3 &&
      dotIndex > 0 &&
      dotIndex < domainPart.length - 1 &&
      !/\s/.test(cleanEmail);
    if (!name.trim() || !validEmail) {
      setError('Indica tu nombre y un correo electrónico válido.');
      return;
    }
    if (reason.trim().length < 10) {
      setError('Explica brevemente tu solicitud (mínimo 10 caracteres).');
      return;
    }
    const rawUrl = creatorUrl.trim().toLowerCase();
    if (creatorUrl.trim() && !rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) {
      setError('El enlace debe iniciar con http(s)://.');
      return;
    }
    setBusy(true);
    try {
      const res = await promoApiFetch('/api/promo/request', {
        method: 'POST',
        body: JSON.stringify({
          kind,
          name: name.trim(),
          email: email.trim(),
          creator_username: creatorUsername.trim(),
          creator_url: creatorUrl.trim(),
          reason: reason.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !data.success) {
        const msg = data.message || 'No se pudo enviar la solicitud. Intenta de nuevo.';
        setError(msg);
        notify(msg, 'error');
        return;
      }
      const okMsg = data.message || 'Solicitud enviada al staff.';
      setMessage(okMsg);
      notify(okMsg, 'success');
      setReason('');
    } catch {
      setError('No se pudo conectar con el servidor. Intenta de nuevo.');
      notify('No se pudo enviar la solicitud.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-[12px] font-medium text-white outline-none transition placeholder:text-white/25 focus:border-neon-purple/60';
  const labelCls = 'mb-1 block text-[9px] font-black uppercase tracking-widest text-white/45';

  return (
    <section
      className={`rounded-3xl border border-fuchsia-400/20 bg-fuchsia-400/[0.04] p-5 text-left text-white sm:p-6 ${className}`}
      data-creator-code-request
      data-website={resolvedSite}
    >
      <p className="text-[9px] font-black uppercase tracking-[0.3em] text-fuchsia-300">
        Creadores y cuentas CC · {PROMO_WEBSITE_LABELS[resolvedSite]}
      </p>
      <h3 className="mt-1 font-header text-xl font-black uppercase italic tracking-tight text-white">
        Pedir al staff un código de creador / validar cuenta CC
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-white/55">
        ¿Tienes un canal o comunidad? Solicita aquí el registro de tu código de creador al staff. También puedes pedir
        la validación de tu cuenta como <strong className="text-white">CC</strong>: las cuentas CC son verificadas por
        soporte, permiten canjear códigos CC cada día y los códigos de creador solo mantienen 1 activo por cuenta (se
        reinician diariamente). Los códigos PROMO no se reutilizan en la misma cuenta.
      </p>

      {!compact && (
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { id: 'creator_code', label: 'Código de creador' },
              { id: 'cc_account', label: 'Cuenta CC (validación)' },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => {
                setKind(option.id);
                setError('');
                setMessage('');
              }}
              className={`rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                kind === option.id
                  ? 'border-fuchsia-400/60 bg-fuchsia-400/15 text-fuchsia-200'
                  : 'border-white/10 bg-black/30 text-white/45 hover:text-white/70'
              }`}
              aria-pressed={kind === option.id}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {compact && (
        <label className={`${labelCls} mt-4`}>
          Tipo de solicitud
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as 'creator_code' | 'cc_account')}
            className={`${inputCls} mt-1`}
          >
            <option value="creator_code">Código de creador</option>
            <option value="cc_account">Cuenta CC (validación)</option>
          </select>
        </label>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className={labelCls}>
          Nombre
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            placeholder="Tu nombre o alias"
            className={`${inputCls} mt-1`}
          />
        </label>
        <label className={labelCls}>
          Correo electrónico
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            maxLength={180}
            placeholder="tu@correo.com"
            className={`${inputCls} mt-1`}
          />
        </label>
        {kind === 'creator_code' && (
          <>
            <label className={labelCls}>
              Usuario de creador
              <input
                value={creatorUsername}
                onChange={(event) => setCreatorUsername(event.target.value)}
                maxLength={80}
                placeholder="@tuusuario"
                className={`${inputCls} mt-1`}
              />
            </label>
            <label className={labelCls}>
              Enlace del canal / comunidad
              <input
                value={creatorUrl}
                onChange={(event) => setCreatorUrl(event.target.value)}
                maxLength={300}
                placeholder="https://..."
                className={`${inputCls} mt-1`}
              />
            </label>
          </>
        )}
      </div>
      <label className={`${labelCls} mt-3`}>
        Motivo de la solicitud
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={compact ? 3 : 4}
          maxLength={1500}
          placeholder={
            kind === 'cc_account'
              ? 'Explica por qué tu cuenta debe ser validada como CC...'
              : 'Cuéntanos sobre tu contenido y por qué solicitas tu código de creador...'
          }
          className={`${inputCls} mt-1 resize-y`}
        />
      </label>

      {error && (
        <p className="mt-3 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11px] font-bold text-rose-200" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-3 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-[11px] font-bold text-emerald-200" role="status">
          {message}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void submit()}
          className="rounded-xl border border-fuchsia-400/50 bg-fuchsia-400/15 px-4 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-fuchsia-200 transition hover:bg-fuchsia-400/25 disabled:opacity-50"
        >
          {busy ? 'Enviando…' : 'Enviar solicitud al staff'}
        </button>
        <span className="text-[10px] text-white/35">
          Revisión por staff/owner · respuesta por el canal de contacto.
        </span>
      </div>
    </section>
  );
}

export default CreatorCodeRequestCard;
