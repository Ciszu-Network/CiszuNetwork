'use client';

import { useEffect, useState } from 'react';
import { PresenceBadge } from '@ciszu/ui';
import { supabase } from '@/config/supabase';

/**
 * Badge de estado (presencia) para el dashboard de CiszuBot.
 *
 * La presencia se guarda por la cuenta CISZU ID (UUID de Supabase) cuando el
 * usuario la tiene vinculada; si solo hay sesión de Discord, se usa el ID de
 * Discord como fallback. Así el estado aparece también en el dashboard, no
 * solo en el navbar/perfil.
 */
export default function AccountPresenceBadge({
  fallbackUserId,
  size = 14,
  className = '',
}: {
  fallbackUserId: string;
  size?: number;
  className?: string;
}) {
  const [userId, setUserId] = useState<string | null>(fallbackUserId);

  useEffect(() => {
    let active = true;
    const apply = (sessionUserId: string | null | undefined) => {
      if (active) setUserId(sessionUserId ?? fallbackUserId);
    };

    void supabase.auth
      .getSession()
      .then(({ data }) => apply(data.session?.user.id))
      .catch(() => apply(null));

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      apply(session?.user.id);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [fallbackUserId]);

  if (!userId) return null;
  return <PresenceBadge userId={userId} website="ciszubot" size={size} className={className} />;
}
