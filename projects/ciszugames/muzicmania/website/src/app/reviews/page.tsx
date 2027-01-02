'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useT } from '@/hooks/useT';
import Link from 'next/link';
import Script from 'next/script';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import AuthWarningModal from '@/components/shared/AuthWarningModal';
import { DebugTag, Icon, ProfileAvatar, useDebugMode, detectUaPlatform, isMobileApp, isMobileBrowser, requestNativeReview } from '@ciszu/ui';
import { useAppStore } from '@/store';
import { supabase } from '@/config/supabase';
import {
  REVIEWS_PAGE_SIZE,
  averageRating,
  buildPageWindow,
  deriveReviewTags,
  filterReviews,
  formatRating,
  paginateReviews,
  sortReviews,
  type ReviewRecord,
  type ReviewSortKey,
  type ReviewTag,
  type SortOrder,
} from '@ciszunetwork/utils/reviews';

/* ============================================================
 * CONFIGURACIÓN DEL SITIO
 * ------------------------------------------------------------
 * Este es el ÚNICO bloque que cambia entre webs. Los demás
 * archivos los genera `scripts/apply-reviews-pages.js` a partir
 * de este, así que mantén la forma exacta del objeto.
 * ============================================================ */
const SITE = {
  entity: 'MuzicMania',
  subtitle: 'Calibrando la experiencia rítmica global',
  domain: 'muzicmania.ciszu.run.place',
  /** Ruta base del perfil público ('' = esta web no tiene perfiles). */
  profileBase: '/profile',
  /** Color de acento propio de la web. */
  accent: '#ffd900',
  accentSoft: '#ff33cc',
  /**
   * Variantes legibles para fondos CLAROS: el acento original es muy luminoso
   * y sobre blanco no llega al mínimo AA (4.5:1). Se oscurece el mismo tono sin
   * cambiar la identidad de color de la web.
   */
  accentLight: '#796700',
  accentSoftLight: '#bd058f',
};

const GHOST_RATING = 5.0;
const DISCORD_INVITE = 'https://discord.gg/W3kMtMMj6E';
const TRUSTPILOT_BUSINESS_UNIT = '6a7be8beb27b048803166c8f';
const TRUSTPILOT_TOKEN = '62a9715c-b305-4cb7-a9cf-629a5cc67f63';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PLATFORMS: { label: string; icon: string; href: string; accent: string; accentLight: string }[] = [
  {
    label: 'Google Reviews',
    icon: 'google',
    href: `https://www.google.com/search?q=${encodeURIComponent(`${SITE.entity} Ciszuko Antony reseñas`)}`,
    accent: '#4285f4',
    accentLight: '#0d5ad9',
  },
  { label: 'Discord', icon: 'discord', href: DISCORD_INVITE, accent: '#5865f2', accentLight: '#1121d5' },
];

interface ReviewRow {
  id: string;
  user_id: string;
  rating: number;
  comment: string;
  is_anonymous: boolean | null;
  is_verified: boolean | null;
  likes_count: number | null;
  is_edited: boolean | null;
  created_at: string;
  updated_at: string | null;
}

interface ProfileRow {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
}

type SessionUser = { id?: string | null; role?: string | null } | null;

/* ------------------------------------------------------------
 * Helpers de presentación
 * ---------------------------------------------------------- */

/**
 * Paletas de la vista de reseñas.
 *
 * POR QUÉ: la página se diseñó sobre fondo negro —tintas blancas translúcidas,
 * superficies apenas visibles y acentos muy luminosos—. Sobre el fondo claro
 * esos mismos valores caen por debajo del mínimo AA y el resultado es el
 * "texto que no se percibe" reportado. Cada literal vive ahora en un token que
 * cambia con el tema.
 */
const DARK_TOKENS = {
  ink: '#ffffff',
  inkSoft: 'rgba(255,255,255,0.55)',
  inkSubtle: 'rgba(255,255,255,0.4)',
  border: 'rgba(255,255,255,0.12)',
  borderSoft: 'rgba(255,255,255,0.1)',
  surface: 'rgba(255,255,255,0.03)',
  /** Sufijo alfa del tinte de los chips activos (ver `Chip`). */
  accentTint: '1f',
  surfaceSolid: '#000000',
  onAccent: '#000000',
  verified: '#00b67a',
  verifiedInk: '#000000',
  positive: '#00e08a',
  negative: '#ff3b57',
};

const LIGHT_TOKENS: typeof DARK_TOKENS = {
  ink: '#0d1526',
  inkSoft: 'rgba(13,21,38,0.68)',
  inkSubtle: 'rgba(13,21,38,0.58)',
  border: 'rgba(30,50,96,0.18)',
  borderSoft: 'rgba(30,50,96,0.14)',
  surface: 'rgba(13,21,38,0.04)',
  /** En claro el tinte baja a 8%: sobre blanco restaba contraste al texto. */
  accentTint: '14',
  surfaceSolid: '#ffffff',
  onAccent: '#ffffff',
  verified: '#007750',
  verifiedInk: '#ffffff',
  positive: '#00774a',
  negative: '#cb001d',
};

type Tokens = typeof DARK_TOKENS;

/** Colores de las estrellas según la nota (suben de brillo con la nota). */
const RATING_COLORS = {
  dark: { top: '#ffd900', good: '#00e08a', mid: '#ff8a00', low: '#ff3b57' },
  light: { top: '#796700', good: '#00774a', mid: '#9e5600', low: '#cb001d' },
};

function ratingColor(rating: number, light = false): string {
  const palette = light ? RATING_COLORS.light : RATING_COLORS.dark;
  if (rating >= 4.5) return palette.top;
  if (rating >= 3.5) return palette.good;
  if (rating >= 2.5) return palette.mid;
  return palette.low;
}

/** Color del texto de un tag (verde/rojo del tema activo). */
function tagColor(tag: ReviewTag, tokens: Tokens): string {
  if (tag === 'verified') return tokens.verified;
  if (tag === 'positive') return tokens.positive;
  return tokens.negative;
}

/** `useLayoutEffect` no existe en el servidor; en SSR cae a `useEffect`. */
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

function displayNameOf(review: ReviewRecord): string {
  if (review.is_anonymous) return 'CIUDADANO ANÓNIMO';
  return review.user_profile?.display_name?.trim() || 'USUARIO ANÓNIMO';
}

function usernameOf(review: ReviewRecord): string | null {
  if (review.is_anonymous) return null;
  const username = review.user_profile?.username?.trim();
  return username ? `@${username}` : null;
}

function profileHrefOf(review: ReviewRecord): string | null {
  if (!SITE.profileBase || review.is_anonymous) return null;
  const username = review.user_profile?.username?.trim();
  if (!username) return null;
  return `${SITE.profileBase}/@${encodeURIComponent(username)}`;
}


function SortTypeIcon({ sortKey, size = 11 }: { sortKey: ReviewSortKey; size?: number }) {
  const common = {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (sortKey === 'recent') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }
  if (sortKey === 'rating') {
    return (
      <svg {...common}>
        <path d="m12 3 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6L3.3 9.4l6-.9L12 3z" />
      </svg>
    );
  }
  if (sortKey === 'likes') {
    return (
      <svg {...common}>
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    );
  }
  if (sortKey === 'popularity') {
    return (
      <svg {...common}>
        <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
    </svg>
  );
}

function formatReviewDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '—';
  return new Date(ts).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

function TagIcon({ tag, size = 11 }: { tag: ReviewTag; size?: number }) {
  if (tag === 'verified') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3l7 3v6c0 4.2-2.8 7.7-7 9-4.2-1.3-7-4.8-7-9V6l7-3z" />
        <path d="m8.5 12 2.4 2.4 4.6-5" />
      </svg>
    );
  }
  if (tag === 'positive') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M8 14c1 1.5 2.4 2.2 4 2.2s3-.7 4-2.2" />
        <path d="M9 9.5h.01M15 9.5h.01" strokeWidth={3} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M8 16c1-1.4 2.4-2 4-2s3 .6 4 2" />
      <path d="M9 9.5h.01M15 9.5h.01" strokeWidth={3} />
    </svg>
  );
}

/* ------------------------------------------------------------
 * Piezas de UI
 * ---------------------------------------------------------- */

function Star({
  fill,
  color,
  size = 20,
  dim = false,
}: {
  fill: number;
  color: string;
  size?: number;
  dim?: boolean;
}) {
  const rawId = React.useId();
  const gradientId = `star-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  const pct = Math.round(Math.min(1, Math.max(0, fill)) * 100);
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="100%" y2="0">
          <stop offset={`${pct}%`} stopColor={color} />
          <stop offset={`${pct}%`} stopColor="currentColor" stopOpacity={0.18} />
        </linearGradient>
      </defs>
      <polygon
        points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
        fill={`url(#${gradientId})`}
        style={{ filter: dim ? 'none' : `drop-shadow(0 0 5px ${color}55)` }}
      />
    </svg>
  );
}

function StarRow({ rating, size = 18, light = false }: { rating: number; size?: number; light?: boolean }) {
  const color = ratingColor(rating, light);
  return (
    <div className="flex items-center gap-1" role="img" aria-label={`${formatRating(rating)} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          fill={rating >= star ? 1 : rating >= star - 0.5 ? 0.5 : 0}
          color={color}
          size={size}
          dim={rating < star - 0.5}
        />
      ))}
    </div>
  );
}

function RatingPicker({
  value,
  onChange,
  light = false,
}: {
  value: number;
  onChange: (next: number) => void;
  light?: boolean;
}) {
  const color = ratingColor(value, light);
  const pick = (star: number, clientX: number, rect: DOMRect) => {
    const pct = rect.width > 0 ? (clientX - rect.left) / rect.width : 1;
    const next = star - 1 + (pct > 0.5 ? 1 : 0.5);
    onChange(Math.max(0, Math.min(5, next)));
  };
  return (
    <div className="flex items-center justify-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} ${star === 1 ? 'estrella' : 'estrellas'}`}
          onMouseMove={(event) => pick(star, event.clientX, event.currentTarget.getBoundingClientRect())}
          onClick={(event) => pick(star, event.clientX, event.currentTarget.getBoundingClientRect())}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onChange(star);
            }
          }}
          className="rounded-lg p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <Star
            fill={value >= star ? 1 : value >= star - 0.5 ? 0.5 : 0}
            color={color}
            size={34}
            dim={value < star - 0.5}
          />
        </button>
      ))}
    </div>
  );
}

function Chip({
  active,
  onClick,
  children,
  accent,
  tokens,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  accent: string;
  tokens: Tokens;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-widest transition-all"
      style={{
        borderColor: active ? accent : tokens.border,
        color: active ? accent : tokens.inkSoft,
        background: active ? `${accent}${tokens.accentTint}` : tokens.surface,
      }}
    >
      {children}
    </button>
  );
}

/** Wrapper de página (uno por web). */
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <MainLayout>
      <div className="relative min-h-screen px-4 pb-24 pt-24">{children}</div>
    </MainLayout>
  );
}

/* ------------------------------------------------------------
 * Página
 * ---------------------------------------------------------- */

export default function ReviewsPage() {
  const t = useT();
  const tr = t.pages.reviewsPage2;
  const tagLabels: Record<ReviewTag, string> = {
    verified: tr.tagVerified,
    positive: tr.tagPositive,
    negative: tr.tagNegative,
  };
  const debug = useDebugMode();
  const storeUser = useAppStore((state: { user?: unknown }) => state.user) as unknown as SessionUser;
  const userId = storeUser?.id && UUID_RE.test(storeUser.id) ? storeUser.id : null;

  /* El tema se lee del DOM dentro de un layout effect: el primer render coincide
     con el del servidor (oscuro) y el claro aparece antes de pintar, sin avisos
     de hidratación ni parpadeo. Se observa la clase de <html> porque cada web
     marca el tema de forma distinta (.light / .dark) y `color-scheme` sirve a
     todas como fuente de verdad. */
  const [isLight, setIsLight] = useState(false);

  useIsomorphicLayoutEffect(() => {
    const root = document.documentElement;
    const read = () => {
      const scheme = window.getComputedStyle(root).colorScheme || '';
      setIsLight(scheme.includes('light'));
    };
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const tokens = isLight ? LIGHT_TOKENS : DARK_TOKENS;
  const accent = isLight ? SITE.accentLight : SITE.accent;
  const accentSoft = isLight ? SITE.accentSoftLight : SITE.accentSoft;
  const isAdmin = String(storeUser?.role ?? '').toLowerCase() === 'admin';

  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const [myReview, setMyReview] = useState<ReviewRow | null>(null);
  const [mobileReviewContext, setMobileReviewContext] = useState<{ mobile: boolean; app: boolean; platform: 'android' | 'ios' }>({ mobile: false, app: false, platform: 'android' });
  const [mobileStore, setMobileStore] = useState<{ android?: { play?: { available: boolean; url: string } }; ios?: { appStore?: { available: boolean; url: string } } } | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(() => new Set());

  const [query, setQuery] = useState('');
  const [tags, setTags] = useState<ReviewTag[]>([]);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [maxRating, setMaxRating] = useState<number | null>(null);
  const [onlyLikes, setOnlyLikes] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [sortKey, setSortKey] = useState<ReviewSortKey>('recent');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [page, setPage] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formRating, setFormRating] = useState(5);
  const [formComment, setFormComment] = useState('');
  const [formAnon, setFormAnon] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [authAction, setAuthAction] = useState('');
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const requireAuth = useCallback((action: string) => {
    setAuthAction(action);
    setIsAuthOpen(true);
  }, []);

  /* ---------------- carga de datos ---------------- */

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error: fetchError } = await supabase
        .from('reviews')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500);
      if (fetchError) throw fetchError;

      const rows = (Array.isArray(data) ? data : []) as ReviewRow[];
      const ids = Array.from(new Set(rows.map((row) => row.user_id))).filter(Boolean);

      const profiles: Record<string, ProfileRow> = {};
      if (ids.length > 0) {
        const { data: profileRows } = await supabase
          .from('profiles')
          .select('id, display_name, username, avatar_url')
          .in('id', ids);
        (Array.isArray(profileRows) ? (profileRows as ProfileRow[]) : []).forEach((profile) => {
          profiles[profile.id] = profile;
        });
      }

      setReviews(rows.map((row) => ({ ...row, user_profile: profiles[row.user_id] ?? null })));
      setError(null);
    } catch (fetchError) {
      setReviews([]);
      setError(
        fetchError instanceof Error && fetchError.message
          ? fetchError.message
          : '{t.pages.reviewsPage2.loadErrorTitle}. Inténtalo de nuevo.',
      );
    } finally {
      setNow(Date.now());
      setLoading(false);
    }
  }, []);

  const loadMine = useCallback(async (id: string) => {
    const { data } = await supabase.from('reviews').select('*').eq('user_id', id).maybeSingle();
    setMyReview((data as ReviewRow | null) ?? null);
    const { data: likes } = await supabase.from('review_likes').select('review_id').eq('user_id', id);
    setLikedIds(new Set((Array.isArray(likes) ? likes : []).map((row: { review_id: string }) => row.review_id)));
  }, []);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    const mobile = isMobileBrowser();
    const app = isMobileApp();
    const platform = detectUaPlatform().platform === 'ios' ? 'ios' : 'android';
    setMobileReviewContext({ mobile: mobile || app, app, platform });
    if (mobile || app) {
      fetch('/api/download/mobile', { cache: 'no-store' })
        .then((response) => (response.ok ? response.json() : null))
        .then((data) => { if (data) setMobileStore({ android: data.android, ios: data.ios }); })
        .catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (userId) void loadMine(userId);
    else {
      setMyReview(null);
      setLikedIds(new Set());
    }
  }, [userId, loadMine]);

  useEffect(() => {
    if (myReview) {
      setFormRating(Number(myReview.rating) || 5);
      setFormComment(myReview.comment ?? '');
      setFormAnon(!!myReview.is_anonymous);
    } else {
      setFormRating(5);
      setFormComment('');
      setFormAnon(false);
    }
  }, [myReview]);

  /* ---------------- filtros / orden / paginación ---------------- */

  const allReviews = useMemo(() => {
    if (!debug.features.placeholders) return reviews;
    const local: ReviewRecord[] = debug.placeholders.map((placeholder) => ({
      id: placeholder.id,
      user_id: placeholder.id,
      rating: placeholder.rating,
      comment: placeholder.comment,
      is_anonymous: false,
      is_verified: false,
      likes_count: 0,
      is_edited: false,
      created_at: placeholder.createdAt,
      updated_at: null,
      user_profile: { display_name: placeholder.name, username: placeholder.username, avatar_url: null },
    }));
    return [...local, ...reviews];
  }, [debug.features.placeholders, debug.placeholders, reviews]);

  const filtered = useMemo(
    () =>
      filterReviews(
        allReviews,
        { query, tags, minRating, maxRating, onlyWithLikes: onlyLikes, onlyMine },
        { userId, now },
      ),
    [allReviews, query, tags, minRating, maxRating, onlyLikes, onlyMine, userId, now],
  );

  const sorted = useMemo(() => sortReviews(filtered, sortKey, sortOrder, now), [filtered, sortKey, sortOrder, now]);

  const paged = useMemo(() => paginateReviews(sorted, page, REVIEWS_PAGE_SIZE), [sorted, page]);

  const pageWindow = useMemo(
    () => buildPageWindow(paged.page, paged.totalPages),
    [paged.page, paged.totalPages],
  );

  useEffect(() => {
    setPage(0);
  }, [query, tags, minRating, maxRating, onlyLikes, onlyMine, sortKey, sortOrder]);

  const totalReviews = reviews.length;
  const average = averageRating(reviews);
  const averageWithGhost =
    average === null ? GHOST_RATING : (average * totalReviews + GHOST_RATING) / (totalReviews + 1);
  const hasRealReviews = totalReviews > 0;

  const activeFilters =
    (query.trim() ? 1 : 0) +
    tags.length +
    (minRating !== null || maxRating !== null ? 1 : 0) +
    (onlyLikes ? 1 : 0) +
    (onlyMine ? 1 : 0);

  const clearFilters = () => {
    setQuery('');
    setTags([]);
    setMinRating(null);
    setMaxRating(null);
    setOnlyLikes(false);
    setOnlyMine(false);
  };

  const toggleTag = (tag: ReviewTag) =>
    setTags((prev) => (prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]));

  const toggleStarFilter = (value: number) => {
    if (minRating === value && maxRating === null) {
      setMinRating(null);
      return;
    }
    setMinRating(value);
    setMaxRating(null);
  };

  /* ---------------- acciones ---------------- */

  const handleLike = useCallback(
    async (reviewId: string) => {
      if (!userId) {
        requireAuth('dar me gusta a una reseña');
        return;
      }
      setActionError(null);
      const alreadyLiked = likedIds.has(reviewId);
      const { error: likeError } = alreadyLiked
        ? await supabase.from('review_likes').delete().eq('user_id', userId).eq('review_id', reviewId)
        : await supabase.from('review_likes').insert({ user_id: userId, review_id: reviewId });
      if (likeError) {
        setActionError(likeError.message);
        return;
      }
      await loadReviews();
      await loadMine(userId);
    },
    [userId, likedIds, requireAuth, loadReviews, loadMine],
  );

  const handleDelete = useCallback(
    async (reviewId: string) => {
      if (!userId) {
        requireAuth('eliminar una reseña');
        return;
      }
      setActionError(null);
      const { error: deleteError } = await supabase.from('reviews').delete().eq('id', reviewId);
      if (deleteError) {
        setActionError(deleteError.message);
        return;
      }
      setConfirmDeleteId(null);
      await loadReviews();
      await loadMine(userId);
    },
    [userId, requireAuth, loadReviews, loadMine],
  );

  const handleSubmit = useCallback(async () => {
    if (!userId) {
      setIsModalOpen(false);
      requireAuth('publicar una reseña');
      return;
    }
    if (formComment.trim().length < 10) {
      setFormError('El comentario debe tener al menos 10 caracteres.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const payload = {
      user_id: userId,
      rating: Number(formRating.toFixed(1)),
      comment: formComment.trim(),
      is_anonymous: formAnon,
      updated_at: new Date().toISOString(),
    };
    const result = myReview
      ? await supabase.from('reviews').update(payload).eq('id', myReview.id)
      : await supabase.from('reviews').insert(payload);
    setSubmitting(false);
    if (result.error) {
      setFormError(result.error.message);
      return;
    }
    setIsModalOpen(false);
    await loadReviews();
    await loadMine(userId);
  }, [userId, formComment, formRating, formAnon, myReview, requireAuth, loadReviews, loadMine]);

  const openComposer = () => {
    if (!userId) {
      requireAuth('publicar una reseña');
      return;
    }
    setFormError(null);
    setIsModalOpen(true);
  };

  const canDelete = (review: ReviewRecord) => isAdmin || (!!userId && review.user_id === userId);

  /* ---------------- render ---------------- */

  return (
    <Shell>
      <div
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[420px] w-[900px] -translate-x-1/2 rounded-full blur-[220px]"
        style={{ background: `${accent}14` }}
      />

      <div className="mx-auto max-w-5xl space-y-10">
        {/* HERO */}
        <header className="space-y-3 pt-8 text-center">
          <div className="flex items-center justify-center gap-4">
            <div className="h-10 w-10">
              <Star fill={1} color={accent} size={40} />
            </div>
            <h1
              className="bg-clip-text font-header text-4xl font-black uppercase leading-none tracking-tighter text-transparent md:text-6xl"
              style={{ backgroundImage: `linear-gradient(to right, ${accent}, ${tokens.ink})` }}
            >
              {t.pages.reviewsPage2.heroTitle}
            </h1>
          </div>
          <p
            className="text-[10px] font-black uppercase tracking-[0.4em] md:text-xs"
            style={{ color: accent }}
          >
            {SITE.subtitle}
          </p>
        </header>

        {/* VALORAR APP MÓVIL (Google Play / App Store) */}
        {mobileReviewContext.mobile && (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-cyan-400/25 bg-gradient-to-r from-cyan-400/10 via-transparent to-fuchsia-500/10 p-5 sm:p-6">
            <div className="min-w-0 max-w-2xl">
              <p className="text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">MuzicMania Mobile · {mobileReviewContext.platform === 'ios' ? 'iOS' : 'Android'}</p>
              <h2 className="mt-1 font-header text-xl font-black uppercase italic tracking-tight text-white">Valora MuzicMania en {mobileReviewContext.platform === 'ios' ? 'App Store' : 'Google Play'}</h2>
              <p className="mt-1 text-[11px] font-bold leading-relaxed text-white/45">
                Tu reseña en la tienda ayuda a que más jugadores descubran MuzicMania. {mobileReviewContext.platform === 'ios' ? 'Disponible en App Store cuando se publique la ficha.' : 'Disponible en Google Play y con review nativa en la app.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {mobileReviewContext.app && (
                <button
                  type="button"
                  onClick={() => void requestNativeReview()}
                  className="rounded-xl border border-cyan-300/40 bg-cyan-400/15 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/25"
                >
                  Valorar app
                </button>
              )}
              {mobileReviewContext.platform === 'android' ? (
                <button
                  type="button"
                  disabled={!mobileStore?.android?.play?.available}
                  onClick={() => {
                    if (mobileStore?.android?.play?.available && mobileStore.android.play.url) {
                      window.location.href = '/api/download/android?format=play';
                    }
                  }}
                  className={`rounded-xl border px-4 py-3 text-[9px] font-black uppercase tracking-widest transition ${mobileStore?.android?.play?.available ? 'border-emerald-300/40 bg-emerald-400/15 text-emerald-100 hover:bg-emerald-400/25' : 'cursor-not-allowed border-white/10 bg-white/5 text-white/35'}`}
                >
                  {mobileStore?.android?.play?.available ? 'Google Play' : 'Google Play · Próximamente'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!mobileStore?.ios?.appStore?.available}
                  onClick={() => {
                    if (mobileStore?.ios?.appStore?.available && mobileStore.ios.appStore.url) {
                      window.location.href = '/api/download/ios?format=appstore';
                    }
                  }}
                  className={`rounded-xl border px-4 py-3 text-[9px] font-black uppercase tracking-widest transition ${mobileStore?.ios?.appStore?.available ? 'border-white/40 bg-white/15 text-white hover:bg-white/25' : 'cursor-not-allowed border-white/10 bg-white/5 text-white/35'}`}
                >
                  {mobileStore?.ios?.appStore?.available ? 'App Store' : 'App Store · Próximamente'}
                </button>
              )}
            </div>
          </section>
        )}

        {/* RESUMEN */}
        <section className="relative overflow-hidden rounded-[3rem] border border-white/10 bg-black p-10">
          <div
            className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full blur-[90px]"
            style={{ background: `${accent}22` }}
          />
          <div className="relative z-10 flex flex-wrap items-center justify-center gap-12 text-center">
            <div className="flex h-36 w-36 items-center justify-center rounded-full border-8 bg-black" style={{ borderColor: `${accent}22` }}>
              <div className="text-center">
                <div className="mx-auto mb-1 flex h-8 w-8 items-center justify-center rounded-full" style={{ background: `${accent}22`, color: accent }}>
                  <Star fill={1} color={accent} size={22} />
                </div>
                <div className="font-header text-5xl font-black italic" style={{ color: accent }}>
                  {formatRating(averageWithGhost)}
                </div>
                <div className="text-[11px] font-black uppercase tracking-[0.3em] text-white/40">/ 5.0</div>
              </div>
            </div>
            <div className="space-y-4">
              <div className="flex justify-center gap-2">
                {(hasRealReviews ? [1, 2, 3, 4, 5].map(() => averageWithGhost) : [5, 5, 5, 5, 5]).map((value, index) => (
                  <Star key={index} fill={hasRealReviews ? Math.min(1, Math.max(0.5, value / 5)) : 1} color={hasRealReviews ? ratingColor(averageWithGhost, isLight) : accent} size={26} />
                ))}
              </div>
              <p className="text-[11px] font-black uppercase tracking-[0.3em] text-white/45">
                {hasRealReviews
                  ? tr.baselineReal.replace('{n}', String(totalReviews)).replace('{label}', totalReviews === 1 ? tr.resReal1 : tr.resRealN)
                  : tr.baselineNone}
              </p>
              <p className="mx-auto max-w-md text-xs text-white/35">
                {t.pages.reviewsPage2.realOnlyDesc}
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={openComposer}
                className="inline-flex items-center gap-2 rounded-2xl border-2 px-8 py-4 font-header text-sm font-black uppercase tracking-[0.2em] transition-transform hover:scale-105 active:scale-95"
                style={{ borderColor: `${accent}66`, color: accent, background: tokens.surfaceSolid }}
              >
                {myReview ? (
                  <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                  </svg>
                )}
                {myReview ? tr.writeEdit : tr.writeNew}
              </button>
            </div>
          </div>
        </section>

        {/* CONTROLES */}
        <section className="space-y-5 rounded-[2.5rem] border border-white/10 bg-white/[0.02] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[240px] flex-1">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-white/40" aria-hidden="true">
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
              </span>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t.pages.reviewsPage2.phSearch}
                aria-label={t.pages.reviewsPage2.searchAria}
                className="h-11 w-full rounded-2xl border border-white/10 bg-black pl-11 pr-4 text-sm text-white placeholder:text-white/25 focus:border-white/30 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
              className="flex h-11 items-center gap-2 rounded-2xl border border-white/10 bg-black px-4 text-[11px] font-black uppercase tracking-widest text-white/60 transition-colors hover:text-white"
              title={sortOrder === 'asc' ? tr.sortAscTitle : tr.sortDescTitle}
            >
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={sortOrder === 'desc' ? '' : 'rotate-180'}>
                <path d="M12 5v14" />
                <path d="m19 12-7 7-7-7" />
              </svg>
              {sortOrder === 'asc' ? tr.ascLabel : tr.descLabel}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">{tr.sortLabel}</span>
            {(
              [
                { key: 'relevance', label: tr.optRelevance },
                { key: 'recent', label: tr.optRecent },
                { key: 'rating', label: tr.optRating },
                { key: 'likes', label: tr.optLikes },
                { key: 'popularity', label: tr.optPopularity },
              ] as { key: ReviewSortKey; label: string }[]
            ).map((option) => (
              <Chip key={option.key} active={sortKey === option.key} onClick={() => setSortKey(option.key)} accent={accent} tokens={tokens}>
                <span className="inline-flex items-center gap-1.5">
                  <SortTypeIcon sortKey={option.key} size={12} />
                  {option.label}
                </span>
              </Chip>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-white/30">{tr.filtersLabel}</span>
            {(['verified', 'positive', 'negative'] as ReviewTag[]).map((tag) => (
              <Chip key={tag} active={tags.includes(tag)} onClick={() => toggleTag(tag)} accent={accent} tokens={tokens}>
                <span className="inline-flex items-center gap-1.5">
                  <TagIcon tag={tag} size={11} />
                  {tagLabels[tag]}
                </span>
              </Chip>
            ))}
            {[
              { value: 5, label: '5★' },
              { value: 4, label: tr.star4plus },
              { value: 3, label: tr.star3plus },
            ].map((option) => (
              <Chip key={option.value} active={minRating === option.value} onClick={() => toggleStarFilter(option.value)} accent={accent} tokens={tokens}>
                <span className="inline-flex items-center gap-1.5">
                  <SortTypeIcon sortKey="rating" size={11} />
                  {option.label}
                </span>
              </Chip>
            ))}
            <Chip active={maxRating === 2} onClick={() => { setMinRating(null); setMaxRating(maxRating === 2 ? null : 2); }} accent={accent} tokens={tokens}>
              <span className="inline-flex items-center gap-1.5">
                <SortTypeIcon sortKey="rating" size={11} />
                {t.pages.reviewsPage2.filterLowStars}
              </span>
            </Chip>
            <Chip active={onlyLikes} onClick={() => setOnlyLikes((prev) => !prev)} accent={accent} tokens={tokens}>
              <span className="inline-flex items-center gap-1.5">
                <SortTypeIcon sortKey="likes" size={11} />
                {t.pages.reviewsPage2.filterWithLikes}
              </span>
            </Chip>
            {userId && (
              <Chip active={onlyMine} onClick={() => setOnlyMine((prev) => !prev)} accent={accent} tokens={tokens}>
                <span className="inline-flex items-center gap-1.5">
                  <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                    <circle cx="12" cy="7" r="4" />
                  </svg>
                  {t.pages.reviewsPage2.filterMine}
                </span>
              </Chip>
            )}
            {activeFilters > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-white/40 transition-colors hover:text-white"
              >
                <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
                {tr.clearAll.replace('{n}', String(activeFilters))}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-4">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/35">
              {loading
                ? tr.loadingList
                : sorted.length === 0
                  ? tr.noResults
                  : tr.showing
                      .replace('{from}', String(paged.from))
                      .replace('{to}', String(paged.to))
                      .replace('{total}', String(paged.totalItems))}
            </p>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/25">
              {paged.totalPages} {paged.totalPages === 1 ? tr.pageOne : tr.pageMany}{tr.perPage}
            </p>
          </div>
        </section>

        {/* ERROR DE ACCIÓN */}
        {actionError && (
          <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-5 py-3 text-xs font-bold uppercase tracking-widest text-red-300">
            {actionError}
          </p>
        )}

        {/* LISTA */}
        <section className="space-y-6">
          {loading ? (
            <div className="py-24 text-center text-sm font-black uppercase tracking-[0.4em] text-white/40">
              {t.pages.reviewsPage2.syncing}
            </div>
          ) :
          error ? (
            <div className="rounded-[3rem] border-2 border-dashed border-amber-400/30 bg-black p-12 text-center">
              <h2 className="font-header text-2xl font-black uppercase tracking-tight text-white">
                {t.pages.reviewsPage2.loadErrorTitle}
              </h2>
              <p className="mt-3 text-sm text-white/45">{error}</p>
              <button
                type="button"
                onClick={() => void loadReviews()}
                className="mt-6 rounded-2xl border-2 px-6 py-3 text-xs font-black uppercase tracking-widest"
                style={{ borderColor: `${accent}66`, color: accent }}
              >
                {tr.retry}
              </button>
            </div>
          ) :
          sorted.length === 0 ? (
            <div className="rounded-[3rem] border-2 border-dashed border-white/15 bg-black p-12 text-center">
              <div className="mx-auto mb-5 h-14 w-14">
                <Star fill={1} color={`${accent}80`} size={56} />
              </div>
              <h2 className="font-header text-2xl font-black uppercase tracking-tight text-white">
                {totalReviews === 0 ? tr.emptyNone : tr.emptyFilter}
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm text-white/45">
                {totalReviews === 0 ? tr.firstToReview.replace('{site}', SITE.entity) : tr.emptyHint}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={openComposer}
                  className="rounded-2xl px-6 py-3 text-xs font-black uppercase tracking-widest"
                  style={{ background: accent, color: tokens.onAccent }}
                >
                  {totalReviews === 0 ? tr.writeFirst : tr.writeNew}
                </button>
                {activeFilters > 0 && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-2xl border border-white/15 px-6 py-3 text-xs font-black uppercase tracking-widest text-white/60"
                  >
                    {t.pages.reviewsPage2.clearFilters}
                  </button>
                )}
              </div>
            </div>
          ) : (
            paged.items.map((review) => {
              const color = ratingColor(review.rating, isLight);
              const reviewTags = deriveReviewTags(review, now);
              const href = profileHrefOf(review);
              const liked = likedIds.has(review.id);
              const anonymous = !!review.is_anonymous;
              const name = displayNameOf(review);
              const username = usernameOf(review);

              const avatar = (
                <div
                  className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 bg-black font-header text-xl font-black"
                  style={{ borderColor: `${color}55`, color }}
                >
                  {!anonymous && review.user_profile?.avatar_url ? (
                    <ProfileAvatar
                      src={review.user_profile.avatar_url}
                      alt={name}
                      width={64}
                      height={64}
                      className="h-full w-full object-cover text-neon-cyan"
                      loading="lazy"
                    />
                  ) : (
                    <span>{anonymous ? '?' : name.charAt(0).toUpperCase()}</span>
                  )}
                </div>
              );

              return (
                <article
                  key={review.id}
                  id={`review-${review.id}`}
                  className="relative scroll-mt-28 overflow-hidden rounded-[2.5rem] border border-white/10 bg-black p-7 transition-colors hover:border-white/20"
                >
                  <div className="flex flex-col gap-6 md:flex-row">
                    <div className="flex shrink-0 flex-col items-center gap-3 md:w-44">
                      {href ? (
                        <Link href={href} className="transition-transform hover:scale-105" aria-label={tr.viewProfile.replace('{name}', name)}>
                          {avatar}
                        </Link>
                      ) : (
                        avatar
                      )}
                      <div className="text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <h3 className="font-header text-sm font-black uppercase tracking-widest text-white">{name}{review.id.startsWith('ph_') && <DebugTag className="ml-1.5 align-middle" />}</h3>
                          {(review.is_verified || reviewTags.includes('verified')) && (
                            <span
                              title={t.pages.reviewsPage2.verifiedAria}
                              aria-label={t.pages.reviewsPage2.verifiedAria}
                              className="inline-flex h-4 w-4 items-center justify-center rounded-full"
                              style={{ background: tokens.verified }}
                            >
                              <svg viewBox="0 0 24 24" width={11} height={11} fill="none" stroke={tokens.verifiedInk} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            </span>
                          )}
                        </div>
                        {username && <p className="mt-1 text-[10px] font-black uppercase tracking-[0.3em] text-white/35">{username}</p>}
                        <p className="mt-2 text-[10px] font-black uppercase tracking-[0.25em] text-white/25">
                          {formatReviewDate(review.created_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex-1 space-y-4">
                      <div className="flex flex-wrap items-center gap-4">
                        <StarRow rating={review.rating} light={isLight} />
                        <span className="font-header text-sm font-black italic" style={{ color }}>
                          {formatRating(review.rating)} <span className="text-white/30">/ 5.0</span>
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {reviewTags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest"
                              style={{
                                borderColor: `${tagColor(tag, tokens)}66`,
                                color: tagColor(tag, tokens),
                              }}
                            >
                              <TagIcon tag={tag} size={11} />
                              {tagLabels[tag]}
                            </span>
                          ))}
                          {review.is_edited && (
                            <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-black uppercase tracking-widest text-white/35">
                              {tr.edited}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="border-l-2 pl-4 font-header text-lg font-bold italic leading-snug text-white/90" style={{ borderColor: `${color}66` }}>
                        &ldquo;{review.comment}&rdquo;
                      </p>

                      <div className="flex flex-wrap items-center gap-4 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleLike(review.id)}
                          aria-pressed={liked}
                          className="flex items-center gap-2 rounded-2xl border px-4 py-2 text-[10px] font-black uppercase tracking-widest transition-all"
                          style={{
                            borderColor: liked ? `${accentSoft}88` : tokens.border,
                            color: liked ? accentSoft : tokens.inkSoft,
                            background: liked ? `${accentSoft}1a` : 'transparent',
                          }}
                        >
                          <svg viewBox="0 0 24 24" width={14} height={14} fill={liked ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                          </svg>
                          {tr.likes.replace('{n}', String(review.likes_count ?? 0))}
                        </button>

                        {canDelete(review) &&
                          (confirmDeleteId === review.id ? (
                            <span className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleDelete(review.id)}
                                className="rounded-2xl border border-red-500/50 bg-red-500/15 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-red-300"
                              >
                                {tr.confirm}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-2xl border border-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/40"
                              >
                                {tr.cancel}
                              </button>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(review.id)}
                              className="rounded-2xl border border-white/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white/35 transition-colors hover:border-red-500/40 hover:text-red-300"
                            >
                              {isAdmin && review.user_id !== userId ? tr.deleteAdmin : tr.delete}
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        {/* PAGINACIÓN (abajo, estilo índice) */}
        {!loading && !error && (
          <nav className="flex flex-wrap items-center justify-center gap-2" aria-label={t.pages.reviewsPage2.paginationAria}>
            {pageWindow.showFirst && (
              <button
                type="button"
                onClick={() => setPage(0)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-white/50 transition-colors hover:text-white"
                aria-label={t.pages.reviewsPage2.firstPage}
                title={t.pages.reviewsPage2.firstPage}
              >
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                  <path d="m11 17-5-5 5-5" />
                  <path d="m18 17-5-5 5-5" />
                </svg>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPage((prev) => Math.max(0, prev - 1))}
              disabled={!pageWindow.hasPrev}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-white/50 transition-colors hover:text-white disabled:opacity-25"
              aria-label={t.pages.reviewsPage2.prevPage}
            >
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>

            {pageWindow.pages.map((pageIndex) => {
              const active = pageIndex === pageWindow.page;
              return (
                <button
                  key={pageIndex}
                  type="button"
                  onClick={() => setPage(pageIndex)}
                  aria-current={active ? 'page' : undefined}
                  className="h-10 min-w-[40px] rounded-full border text-xs font-black transition-all"
                  style={{
                    borderColor: active ? accent : tokens.borderSoft,
                    background: active ? accent : tokens.surface,
                    color: active ? tokens.onAccent : tokens.inkSoft,
                  }}
                >
                  {pageIndex + 1}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setPage((prev) => Math.min(pageWindow.totalPages - 1, prev + 1))}
              disabled={!pageWindow.hasNext}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-white/50 transition-colors hover:text-white disabled:opacity-25"
              aria-label={t.pages.reviewsPage2.nextPage}
            >
              <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </button>
            {pageWindow.showLast && (
              <button
                type="button"
                onClick={() => setPage(pageWindow.totalPages - 1)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-white/50 transition-colors hover:text-white"
                aria-label={t.pages.reviewsPage2.lastPage}
                title={t.pages.reviewsPage2.lastPage}
              >
                <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                  <path d="m13 17 5-5-5-5" />
                  <path d="m6 17 5-5-5-5" />
                </svg>
              </button>
            )}
          </nav>
        )}

        <QuickDocks />

        {/* CONFIANZA Y VERIFICACIÓN */}
        <section className="space-y-6 rounded-[3rem] border border-white/10 bg-gradient-to-br from-white/[0.04] to-transparent p-10 text-center">
          <div className="space-y-2">
            <h2 className="font-header text-2xl font-black uppercase tracking-tight text-white">
              {t.pages.reviewsPage2.trustTitle}
            </h2>
            <p className="mx-auto max-w-xl text-sm text-white/45">
              {SITE.entity} forma parte de Ciszu Network. Verifica nuestra reputación en plataformas independientes:
              los botones abren el perfil real de cada plataforma.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-4">
            {PLATFORMS.map((platform) => (
              <a
                key={platform.label}
                href={platform.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-2xl border-2 bg-black px-6 py-3 font-header text-sm font-black uppercase tracking-widest transition-transform hover:scale-105"
                style={{
                  borderColor: `${isLight ? platform.accentLight : platform.accent}55`,
                  color: isLight ? platform.accentLight : platform.accent,
                }}
              >
                <Icon name={platform.icon} style="brand" size={18} aria-hidden="true" />
                {platform.label}
              </a>
            ))}
          </div>

          <div className="flex justify-center">
            <div
              className="trustpilot-widget"
              data-locale="es-ES"
              data-template-id="56278e9abfbbba0bdcd568bc"
              data-businessunit-id={TRUSTPILOT_BUSINESS_UNIT}
              data-style-height="52px"
              data-style-width="100%"
              data-theme={isLight ? 'light' : 'dark'}
              data-token={TRUSTPILOT_TOKEN}
            >
              <a href={`https://www.trustpilot.com/review/${SITE.domain}`} target="_blank" rel="noopener noreferrer">
                Trustpilot
              </a>
            </div>
          </div>

          <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/25">
            {t.pages.reviewsPage2.trustTagline}
          </p>
        </section>
      </div>

      {/* MODAL DE RESEÑA */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/95 backdrop-blur-2xl"
            onClick={() => setIsModalOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={myReview ? 'Editar reseña' : 'Nueva reseña'}
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2.5rem] border-2 border-white/10 bg-black p-8 shadow-2xl"
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-header text-2xl font-black uppercase italic tracking-tight text-white">
                  {myReview ? 'Actualizar reseña' : 'Nueva reseña'}
                </h2>
                <p className="mt-1 text-[10px] font-black uppercase tracking-[0.3em] text-white/30">
                  {t.pages.reviewsPage2.oneReviewOnly}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Cerrar"
                className="rounded-xl border border-white/10 p-2 text-white/40 transition-colors hover:text-white"
              >
                <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div className="space-y-6">
              <div className="space-y-3 rounded-[2rem] border border-white/10 bg-white/[0.02] p-6 text-center">
                <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/35">{t.pages.reviewsPage2.finalRating}</p>
                <p className="font-header text-3xl font-black italic" style={{ color: ratingColor(formRating, isLight) }}>
                  {formatRating(formRating)} <span className="text-lg text-white/25">/ 5.0</span>
                </p>
                <RatingPicker value={formRating} onChange={setFormRating} light={isLight} />
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-white/25">
                  {t.pages.reviewsPage2.halfStarsHint}
                </p>
              </div>

              <textarea
                value={formComment}
                onChange={(event) => setFormComment(event.target.value)}
                placeholder={t.pages.reviewsPage2.phExperience}
                rows={6}
                className="w-full resize-none rounded-[2rem] border-2 border-white/10 bg-white/[0.02] p-6 text-sm text-white placeholder:text-white/20 focus:border-white/25 focus:outline-none"
              />

              <div className="flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setFormAnon((prev) => !prev)}
                  aria-pressed={formAnon}
                  className="rounded-2xl border-2 px-5 py-3 text-[10px] font-black uppercase tracking-widest transition-all"
                  style={{
                    borderColor: formAnon ? accent : tokens.border,
                    color: formAnon ? accent : tokens.inkSubtle,
                  }}
                >
                  {formAnon ? 'Publicando como anónimo' : 'Publicar como anónimo'}
                </button>
                <button
                  type="button"
                  onClick={() => void handleSubmit()}
                  disabled={submitting || formComment.trim().length < 10}
                  className="rounded-2xl px-8 py-3 text-xs font-black uppercase tracking-widest transition-transform hover:scale-105 disabled:opacity-40"
                  style={{ background: accent, color: tokens.onAccent }}
                >
                  {submitting ? 'Guardando…' : myReview ? 'Guardar cambios' : 'Publicar reseña'}
                </button>
              </div>

              {formError && (
                <p className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-red-300">
                  {formError}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <AuthWarningModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        message={`Necesitas una cuenta CISZU ID para ${authAction || 'interactuar en esta sección'}.`}
      />

      <Script src="//widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js" strategy="afterInteractive" />
    </Shell>
  );
}
