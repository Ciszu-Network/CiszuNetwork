'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/config/supabase';

export type ToggleChangelogLikeResult = 'ok' | 'auth' | 'error';

/**
 * Likes reales del changelog de MuzicMania (`public.changelog_likes`).
 *
 * - `counts`: total persistido por entrada (misma cifra en home, índice y detalle).
 * - `liked`: IDs que la sesión CISZU ID activa ya marcó.
 * - `toggleLike(id)`: devuelve `'auth'` si no hay sesión válida; nunca simula
 *   el voto en cliente cuando el backend lo rechaza.
 */
export function useChangelogLikesApi() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [liked, setLiked] = useState<Set<string>>(() => new Set());
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch('/api/changelogs/likes', {
        cache: 'no-store',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const json = (await res.json().catch(() => ({}))) as {
        counts?: Record<string, number>;
        liked?: string[];
      };
      if (json.counts && typeof json.counts === 'object') setCounts(json.counts);
      setLiked(new Set(Array.isArray(json.liked) ? json.liked : []));
    } catch {
      /* sin red: se conserva el estado actual */
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void load();
    const { data: subscription } = supabase.auth.onAuthStateChange(() => {
      void load();
    });
    return () => {
      subscription.subscription.unsubscribe();
    };
  }, [load]);

  const getLikes = useCallback(
    (id: string, base = 0) => {
      if (Object.prototype.hasOwnProperty.call(counts, id)) return counts[id] ?? 0;
      return base || 0;
    },
    [counts],
  );

  const isLiked = useCallback((id: string) => liked.has(id), [liked]);

  const toggleLike = useCallback(
    async (id: string): Promise<ToggleChangelogLikeResult> => {
      let token: string | undefined;
      try {
        const { data } = await supabase.auth.getSession();
        token = data.session?.access_token;
      } catch {
        token = undefined;
      }
      if (!token) return 'auth';

      const desired = !liked.has(id);
      try {
        const res = await fetch('/api/changelogs/likes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ entry_id: id, liked: desired }),
        });
        if (res.status === 401) return 'auth';
        const json = (await res.json().catch(() => ({}))) as {
          liked?: boolean;
          count?: number;
        };
        if (!res.ok) return 'error';
        if (typeof json.count === 'number') {
          setCounts((prev) => ({ ...prev, [id]: json.count as number }));
        }
        setLiked((prev) => {
          const next = new Set(prev);
          if (json.liked) next.add(id);
          else next.delete(id);
          return next;
        });
        return 'ok';
      } catch {
        return 'error';
      }
    },
    [liked],
  );

  return { ready, counts, getLikes, isLiked, toggleLike, reload: load };
}
