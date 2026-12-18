'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Icon } from './Icon';

export type PageFeedbackWebsite = 'ciszunetwork' | 'ciszubot' | 'ciszukoantony' | 'muzicmania';

/**
 * Prefijos de páginas de información y políticas donde se muestra el bloque
 * de utilidad. El componente es path-aware: en el resto de rutas devuelve null.
 */
export const PAGE_FEEDBACK_PREFIXES = [
  '/about',
  '/contact',
  '/credits',
  '/documentation',
  '/downloads',
  '/faq',
  '/guidelines',
  '/help',
  '/information',
  '/license',
  '/policy',
  '/privacy',
  '/rules',
  '/support',
  '/team',
  '/terms',
] as const;

/**
 * Normaliza un pathname sin regex polinómicas: corta en el primer `?` o `#` y
 * elimina barras finales con un recorrido lineal.
 */
export function normalizeFeedbackPath(pathname: string | null | undefined): string {
  const raw = String(pathname ?? '');
  let cut = raw.length;
  const query = raw.indexOf('?');
  const hash = raw.indexOf('#');
  if (query !== -1 && query < cut) cut = query;
  if (hash !== -1 && hash < cut) cut = hash;
  let end = cut;
  while (end > 0 && raw.charCodeAt(end - 1) === 47) end -= 1;
  const clean = raw.slice(0, end);
  return clean || '/';
}

export function isPageFeedbackPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const clean = normalizeFeedbackPath(pathname);
  if (clean.startsWith('/edit') || clean.startsWith('/youareanidiot')) return false;
  return PAGE_FEEDBACK_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`));
}

const VOTER_STORAGE_KEY = 'ciszu:page-feedback-voter:v1';

const COPY = {
  es: {
    aria: 'Utilidad de esta página',
    title: '¿Te resultó útil esta página?',
    subtitle: 'Tu opinión nos ayuda a mejorar la información y las políticas del ecosistema.',
    thanks: '¡Gracias por tu valoración! Puedes quitar tu like cuando quieras.',
    like: 'Me gusta',
    unlike: 'Quitar like',
    likesAria: 'Me gusta de esta página',
    unavailable: 'No se pudo cargar el contador. Inténtalo de nuevo.',
  },
  en: {
    aria: 'Was this page helpful?',
    title: 'Was this page helpful?',
    subtitle: 'Your feedback helps us improve the information and policies across the ecosystem.',
    thanks: 'Thanks for your feedback! You can remove your like anytime.',
    like: 'Like',
    unlike: 'Remove like',
    likesAria: 'Likes for this page',
    unavailable: 'Could not load the counter. Please try again.',
  },
} as const;

function createVoterKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // continúa con fallback
  }
  return `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

function readOrCreateVoterKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(VOTER_STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,128}$/.test(existing)) return existing;
    const created = createVoterKey();
    window.localStorage.setItem(VOTER_STORAGE_KEY, created);
    return created;
  } catch {
    return '';
  }
}

export interface PageFeedbackProps {
  website: PageFeedbackWebsite;
  apiPath?: string;
  className?: string;
}

/**
 * Feedback anónimo de utilidad para páginas de información y políticas.
 * No exige login: el visitante recibe un `voter_key` anónimo persistido en
 * localStorage y la API server-side usa service_role sobre `public.page_feedback_votes`.
 */
export function PageFeedback({ website, apiPath = '/api/page-feedback', className = '' }: PageFeedbackProps) {
  const pathname = usePathname();
  const eligible = isPageFeedbackPath(pathname);
  const cleanPath = normalizeFeedbackPath(pathname || '/');

  const [lang, setLang] = useState<'es' | 'en'>('es');
  const [voterKey, setVoterKey] = useState('');
  const [count, setCount] = useState(0);
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const docLang = (document.documentElement.lang || '').toLowerCase();
      let prefLang = '';
      try {
        const stored = window.localStorage.getItem('ciszu_preferences');
        if (stored) {
          const parsed = JSON.parse(stored) as { lang?: string };
          prefLang = String(parsed?.lang || '').toLowerCase();
        }
      } catch {
        // sin preferencias locales
      }
      const source = prefLang || docLang;
      setLang(source.startsWith('en') ? 'en' : 'es');
    } catch {
      setLang('es');
    }
    setVoterKey(readOrCreateVoterKey());
  }, []);

  const load = useCallback(async () => {
    if (!eligible) return;
    setReady(false);
    try {
      const params = new URLSearchParams({ path: cleanPath });
      if (voterKey) params.set('voter', voterKey);
      const res = await fetch(`${apiPath}?${params.toString()}`, { cache: 'no-store' });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        count?: number;
        liked?: boolean;
      };
      if (!res.ok || json.success === false) {
        setError(true);
        return;
      }
      setCount(Math.max(0, Number(json.count) || 0));
      setLiked(Boolean(json.liked));
      setError(false);
    } catch {
      setError(true);
    } finally {
      setReady(true);
    }
  }, [apiPath, cleanPath, eligible, voterKey]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleLike = async () => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      const key = voterKey || readOrCreateVoterKey();
      if (!voterKey && key) setVoterKey(key);
      const nextLiked = !liked;
      const res = await fetch(apiPath, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: cleanPath,
          voter_key: key,
          action: nextLiked ? 'like' : 'unlike',
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        count?: number;
        liked?: boolean;
      };
      if (!res.ok || json.success === false) {
        setError(true);
        return;
      }
      setCount(Math.max(0, Number(json.count) || 0));
      setLiked(typeof json.liked === 'boolean' ? json.liked : nextLiked);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (!eligible) return null;
  const copy = COPY[lang];

  return (
    <section aria-label={copy.aria} className={`w-full px-4 pb-10 pt-2 ${className}`.trim()}>
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 rounded-3xl border border-border bg-surface/85 p-6 text-center shadow-sm backdrop-blur-sm sm:flex-row sm:justify-between sm:text-left">
        <div className="space-y-1">
          <p className="font-header text-[11px] font-black uppercase tracking-[0.25em] text-ink">{copy.title}</p>
          <p className="text-xs leading-relaxed text-muted">{liked ? copy.thanks : copy.subtitle}</p>
          {error && <p className="text-[10px] font-bold text-rose-400">{copy.unavailable}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => void toggleLike()}
            disabled={busy || !ready}
            aria-pressed={liked}
            aria-label={copy.likesAria}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 font-header text-[10px] font-black uppercase tracking-widest transition disabled:cursor-wait disabled:opacity-60 ${
              liked
                ? 'border-pink-400/60 bg-pink-500/15 text-pink-400 hover:bg-pink-500/25'
                : 'border-border bg-surface/60 text-ink hover:border-pink-400/60 hover:text-pink-400'
            }`}
          >
            <Icon name="heart" size={15} />
            <span>{liked ? copy.unlike : copy.like}</span>
            <span className="min-w-[1.75rem] rounded-full border border-border bg-black/10 px-2 py-0.5 text-center text-[10px] font-black tabular-nums text-ink">
              {count}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}

export default PageFeedback;
