'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@ciszu/ui';
import { useClientI18n } from '@/hooks/useClientI18n';
import { supabase } from '@/config/supabase';

type DualSession = 'none' | 'discord' | 'ciszu' | 'both';

/**
 * Modal de sesión requerida: el dashboard y /premium redirigen a
 * `/?auth=login` cuando falta la sesión necesaria. Distingue el estado dual:
 *  - Solo Discord: ya hay Discord, falta iniciar sesión con CISZU ID.
 *  - Solo CISZU ID: falta conectar Discord OAuth (dashboard).
 *  - Ninguna: bloqueo normal con ambas vías de acceso.
 */
export default function AuthRequiredModal() {
  const { dict } = useClientI18n();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'rate_limited'>('login');
  const [session, setSession] = useState<DualSession>('none');
  const [nextPath, setNextPath] = useState('/dashboard');

  useEffect(() => {
    const auth = params.get('auth');
    if (auth !== 'login' && auth !== 'rate_limited') return;
    setMode(auth);
    setOpen(true);
    const rawNext = params.get('next') || '';
    if (rawNext.startsWith('/') && !rawNext.startsWith('//')) setNextPath(rawNext);
    const url = new URL(window.location.href);
    url.searchParams.delete('auth');
    url.searchParams.delete('next');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);

    let active = true;
    void (async () => {
      let hasCiszu = false;
      let hasDiscord = false;
      try {
        const { data } = await supabase.auth.getSession();
        hasCiszu = Boolean(data.session?.user);
      } catch {
        hasCiszu = false;
      }
      try {
        const res = await fetch('/api/auth/session', { cache: 'no-store' });
        const json = (await res.json().catch(() => ({}))) as { session?: unknown };
        hasDiscord = Boolean(json.session);
      } catch {
        hasDiscord = false;
      }
      if (!active) return;
      setSession(
        hasCiszu && hasDiscord
          ? 'both'
          : hasCiszu
            ? 'ciszu'
            : hasDiscord
              ? 'discord'
              : 'none',
      );
    })();
    return () => {
      active = false;
    };
  }, [params]);

  if (!open) return null;
  const t = dict.authRequired;
  const discordOnly = mode === 'login' && session === 'discord';
  const ciszuOnly = mode === 'login' && session === 'ciszu';
  const title = discordOnly ? t.discordOnlyTitle : ciszuOnly ? t.ciszuOnlyTitle : t.title;
  const body =
    mode === 'rate_limited'
      ? t.rateLimited
      : discordOnly
        ? t.discordOnlyBody
        : ciszuOnly
          ? t.ciszuOnlyBody
          : t.body;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[115] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl border border-neon-blue/40 bg-[#0a0a14] p-7 text-center shadow-[0_0_50px_-12px_rgba(0,212,255,0.5)]">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-neon-blue/40 bg-neon-blue/10">
          <Icon name={discordOnly ? 'key' : ciszuOnly ? 'discord' : 'lock'} size={22} className="text-neon-blue" />
        </div>
        <h2 className="font-header text-xl font-black uppercase tracking-wide text-white">{title}</h2>
        <p className="mt-2 text-sm leading-relaxed text-white/70">{body}</p>
        <div className="mt-6 flex flex-col gap-2">
          {discordOnly ? (
            <Link
              href={`/login?next=${encodeURIComponent(nextPath)}`}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white transition hover:scale-[1.02] active:scale-95"
            >
              <Icon name="key" size={14} />
              {t.discordOnlyCta}
            </Link>
          ) : ciszuOnly ? (
            <a
              href="/api/auth/discord"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white transition hover:bg-[#4752c4] active:scale-95"
            >
              <Icon name="discord" size={14} className="[&>g]:fill-current" />
              {t.ciszuOnlyCta}
            </a>
          ) : (
            <>
              <Link
                href={`/login?next=${encodeURIComponent(nextPath)}`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white transition hover:scale-[1.02] active:scale-95"
              >
                <Icon name="key" size={14} />
                {t.loginCta}
              </Link>
              <a
                href="/api/auth/discord"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-5 py-3 font-header text-xs font-black uppercase tracking-widest text-white transition hover:bg-[#4752c4] active:scale-95"
              >
                <Icon name="discord" size={14} className="[&>g]:fill-current" />
                {t.discordCta}
              </a>
              <Link
                href="/register"
                className="text-[11px] font-bold uppercase tracking-widest text-white/50 transition hover:text-white"
              >
                {t.registerCta}
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-[10px] font-bold uppercase tracking-widest text-white/35 transition hover:text-white/70"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
