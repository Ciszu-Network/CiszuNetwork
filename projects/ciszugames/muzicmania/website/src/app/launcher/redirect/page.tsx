'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const REASONS: Record<string, string> = {
  oauth: 'Has iniciado sesión con Google o GitHub.',
  link: 'Has vinculado tu cuenta desde el navegador.',
  login: 'Has completado el inicio de sesión.',
};

const ALLOWED_FIELDS = ['session', 'state'] as const;

type Handoff = { action: string; fields: Array<[string, string]> };

/**
 * El launcher escucha en loopback. Solo se acepta 127.0.0.1/localhost con un
 * puerto numérico válido; el resto de la URL se descarta y se reconstruye con
 * campos permitidos. La entrega se hace por POST para no poner la sesión en la
 * barra de direcciones ni pasar por un sink de navegación.
 */
function parseLoopback(raw: string): Handoff | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') return null;
  const port = Number(parsed.port);
  if (!Number.isInteger(port) || port < 1024 || port > 65535) return null;

  const fields: Array<[string, string]> = [];
  for (const key of ALLOWED_FIELDS) {
    const value = parsed.searchParams.get(key);
    if (value) fields.push([key, value]);
  }
  if (!fields.some(([key]) => key === 'session')) return null;

  return { action: `http://127.0.0.1:${port}/auth`, fields };
}

function parseMobileHandoff(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'muzicmania:') return null;
    if (parsed.hostname !== 'oauth' || parsed.pathname !== '/callback') return null;
    const session = parsed.searchParams.get('session');
    const state = parsed.searchParams.get('state');
    if (!session || !state) return null;
    const clean = new URL('muzicmania://oauth/callback');
    clean.searchParams.set('session', session);
    clean.searchParams.set('state', state);
    return clean.toString();
  } catch {
    return null;
  }
}

export default function LauncherRedirectPage() {
  const [phase, setPhase] = useState<'redirecting' | 'waiting' | 'stalled' | 'error'>('redirecting');
  const [reason, setReason] = useState('oauth');
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const [mobileTarget, setMobileTarget] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawTarget = params.get('target') || '';
    const rawReason = params.get('reason') || 'oauth';
    setReason(rawReason);

    const mobile = parseMobileHandoff(rawTarget);
    if (mobile) {
      setMobileTarget(mobile);
      const goMobile = window.setTimeout(() => {
        window.location.replace(mobile);
      }, 650);
      const stalledMobile = window.setTimeout(() => setPhase('stalled'), 5000);
      return () => {
        window.clearTimeout(goMobile);
        window.clearTimeout(stalledMobile);
      };
    }
    const parsed = parseLoopback(rawTarget);
    if (!parsed) {
      setPhase('error');
      return;
    }
    setHandoff(parsed);

    const go = window.setTimeout(() => {
      setPhase('waiting');
      formRef.current?.requestSubmit();
    }, 700);

    // Si el navegador bloqueó la entrega, la página sigue montada.
    const stalled = window.setTimeout(() => setPhase('stalled'), 5000);

    return () => {
      window.clearTimeout(go);
      window.clearTimeout(stalled);
    };
  }, []);

  const reasonText = useMemo(() => REASONS[reason] || REASONS.oauth, [reason]);

  return (
    <main className="min-h-screen bg-[#05050a] text-white flex items-center justify-center p-6">
      {handoff && (
        <form ref={formRef} method="post" action={handoff.action} className="hidden">
          {handoff.fields.map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} readOnly />
          ))}
        </form>
      )}

      <div className="w-full max-w-md rounded-3xl border border-emerald-400/25 bg-[#04120c]/95 p-8 text-center shadow-[0_0_60px_-20px_rgba(16,185,129,0.55)]">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-400/10 text-emerald-300">
          <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3 4 7v5c0 4.4 3.4 8 8 9 4.6-1 8-4.6 8-9V7l-8-4Z" />
            <path d="m9 12 2 2 4-4" />
          </svg>
        </div>

        <p className="mt-5 text-[9px] font-black uppercase tracking-[0.3em] text-emerald-300">CISZU ID · LAUNCHER</p>
        <h1 className="mt-2 font-header text-xl font-black uppercase tracking-wide">
          {phase === 'error' ? 'No se pudo volver a la app' : mobileTarget ? 'Volviendo a MuzicMania Mobile' : 'Redirigiendo al launcher'}
        </h1>

        {phase !== 'error' ? (
          <>
            <p className="mt-3 text-[12px] leading-relaxed text-white/55">{reasonText}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-white/40">
              No cierres esta pestaña todavía. Cuando el launcher reciba la sesión, te avisaremos aquí.
            </p>
            <div className="mx-auto mt-6 h-1.5 w-40 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-400" />
            </div>
            <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-white/30">
              {phase === 'waiting' ? 'Esperando confirmación…' : 'Conectando…'}
            </p>
            {phase === 'stalled' && (
              <div className="mt-5 rounded-xl border border-amber-400/25 bg-amber-400/5 p-4">
                <p className="text-[11px] font-bold text-amber-200">
                  La app no confirmó la conexión. Comprueba que siga abierta y vuelve a intentarlo.
                </p>
                <button
                  type="button"
                  onClick={() => { if (mobileTarget) window.location.replace(mobileTarget); else formRef.current?.requestSubmit(); }}
                  className="mt-3 w-full rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-amber-200"
                >
                  Reintentar
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="mt-3 text-[12px] leading-relaxed text-white/55">
              El enlace de retorno no es válido o el launcher ya no está abierto. Vuelve al launcher y
              prueba a iniciar sesión de nuevo.
            </p>
            <button
              type="button"
              onClick={() => window.close()}
              className="mt-5 w-full rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[10px] font-black uppercase tracking-widest text-white/70 hover:text-white"
            >
              Cerrar pestaña
            </button>
          </>
        )}
      </div>
    </main>
  );
}
