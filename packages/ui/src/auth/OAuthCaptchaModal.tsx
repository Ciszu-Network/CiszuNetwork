'use client';

import { useRef, useState } from 'react';
import RecaptchaGate from './RecaptchaGate';

/**
 * Captcha obligatorio después de OAuth: la sesión no se crea hasta verificar
 * el reCAPTCHA del sitio.
 */
export default function OAuthCaptchaModal({
  open,
  siteKeyV2,
  siteKeyV3,
  onVerified,
}: {
  open: boolean;
  siteKeyV2: string;
  siteKeyV3: string;
  onVerified: () => void | Promise<void>;
}) {
  const [v2, setV2] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const v3 = useRef<(() => Promise<string | null>) | null>(null);

  if (!open) return null;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const v3Token = (await v3.current?.()) ?? null;
      const res = await fetch('/api/verify-recaptcha', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ v2Token: v2 ?? undefined, v3Token: v3Token ?? undefined, action: 'oauth' }),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string };
      if (!res.ok || !data.success) throw new Error(data.error || 'Verificación de seguridad fallida.');
      await onVerified();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verificación de seguridad fallida.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#0b0b16] p-6">
        <p className="text-xs font-black uppercase tracking-widest text-white">Verificación de seguridad</p>
        <p className="text-[11px] leading-relaxed text-gray-400">
          Antes de continuar con tu acceso OAuth, confirma que no eres un bot.
        </p>
        <RecaptchaGate
          enterprise={false}
          siteKeyV2={siteKeyV2}
          siteKeyV3={siteKeyV3}
          action="oauth"
          theme="dark"
          onV2Token={setV2}
          v3ExecutorRef={v3}
        />
        {error && <p className="text-[11px] font-bold text-red-400">{error}</p>}
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy}
          className="w-full rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-3 font-header text-[11px] font-black uppercase tracking-widest text-white disabled:opacity-50"
        >
          {busy ? 'Verificando…' : 'Continuar'}
        </button>
      </div>
    </div>
  );
}
