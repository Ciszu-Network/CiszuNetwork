'use client';

import React, { useState } from 'react';

export interface SupabaseEmailOtpPanelProps {
  email: string;
  /** Verifica el código de Supabase (normalmente 8 dígitos) y completa el registro. */
  onVerify: (code: string) => Promise<void>;
  /** Reenvía el correo de confirmación de Supabase. */
  onResend?: () => Promise<void>;
  onCancel?: () => void;
}

/**
 * Formulario de código OTP enviado por Supabase Auth (confirmación de cuenta).
 * Se usa cuando `mailer_autoconfirm` está desactivado y `signUp` devuelve
 * `session: null`; el usuario introduce el código del correo y el padre lo
 * canjea con `supabase.auth.verifyOtp({ type: 'signup' })`.
 */
export default function SupabaseEmailOtpPanel({
  email,
  onVerify,
  onResend,
  onCancel,
}: SupabaseEmailOtpPanelProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setInfo('');
    const clean = code.replace(/\D/g, '');
    if (clean.length < 6) {
      setError('Introduce el código OTP que aparece en el correo (solo números).');
      return;
    }
    setBusy(true);
    try {
      await onVerify(clean);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'El código no es válido o caducó. Pide uno nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!onResend) return;
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await onResend();
      setInfo('Te enviamos un correo nuevo con el código OTP. Revisa también spam.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo reenviar el correo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4" data-testid="supabase-email-otp">
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
        <p className="text-sm font-black uppercase tracking-widest text-emerald-300">Ingresa el código OTP del correo</p>
        <p className="mt-1.5 text-[11px] font-bold leading-relaxed text-white/60">
          Enviamos un código OTP y un enlace de confirmación a <strong className="text-white">{email}</strong>.
          Copia el código del correo (también está en la versión de texto) y escríbelo aquí para activar tu cuenta.
        </p>
      </div>
      <label className="block text-left text-[9px] font-black uppercase tracking-[0.25em] text-white/45" htmlFor="supabase-otp-code">
        Código OTP del correo
      </label>
      <input
        id="supabase-otp-code"
        name="supabase-otp-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="12345678"
        maxLength={12}
        value={code}
        onChange={(event) => setCode(event.target.value.replace(/[^\d\s-]/g, '').slice(0, 12))}
        className="w-full rounded-2xl border border-white/15 bg-black/60 px-5 py-4 text-center font-mono text-2xl font-black tracking-[0.3em] text-white placeholder:text-white/20 focus:border-cyan-400/60 focus:outline-none"
      />
      {error && <p className="text-[11px] font-bold text-red-400">{error}</p>}
      {info && <p className="text-[11px] font-bold text-emerald-300">{info}</p>}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-cyan-500 via-blue-600 to-fuchsia-500 px-5 py-3 font-header text-[11px] font-black uppercase tracking-widest text-white transition hover:scale-[1.02] disabled:opacity-50"
        >
          {busy ? 'Verificando…' : 'Verificar y activar cuenta'}
        </button>
        {onResend && (
          <button
            type="button"
            onClick={() => void resend()}
            disabled={busy}
            className="rounded-xl border border-white/15 px-4 py-3 font-header text-[11px] font-black uppercase tracking-widest text-white/65 transition hover:text-white disabled:opacity-50"
          >
            Reenviar correo
          </button>
        )}
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-xl border border-white/10 px-4 py-3 font-header text-[11px] font-black uppercase tracking-widest text-white/45 transition hover:text-white disabled:opacity-50"
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
