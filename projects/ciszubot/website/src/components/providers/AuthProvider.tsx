'use client';

import { useEffect, useRef } from 'react';
import type { Session, AuthChangeEvent } from '@supabase/supabase-js';
import { setGaUserId } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore, type AppUser } from '@/store';

interface DiscordSessionPayload {
  id: string;
  name: string | null;
  avatar: string | null;
  provider: 'discord';
  username?: string | null;
}

/**
 * AuthProvider — componente invisible que sincroniza la sesión global.
 * Se monta una vez en el RootLayout y resuelve la identidad del visitante:
 *  - Sesión CISZU ID (Supabase, schema ciszubot) vía supabase.auth.
 *  - Sesión de Discord (cookie HMAC httpOnly) vía `/api/auth/session`.
 * Prioridad: CISZU ID > Discord. Hidrata el store global (Zustand) en cada
 * montaje y escucha cambios futuros de auth para mantenerlo al día.
 */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setIsHydrated } = useAppStore();
  const active = useRef(true);

  
  // Escape del gate de seguridad (login a medias): se cierra la sesión para
  // que el usuario no pueda seguir navegando sin completar 2FA/staff/OTP.
  useEffect(() => {
    const handler = () => {
      void supabase.auth.signOut();
    };
    window.addEventListener('ciszu-auth-escape', handler);
    return () => window.removeEventListener('ciszu-auth-escape', handler);
  }, []);

useEffect(() => {
    active.current = true;

    const loadSession = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active.current) return;

        if (session?.user) {
          setGaUserId(session.user.id);
          await syncSupabaseUser(session.user.id, session.user.email ?? '');
        } else {
          const res = await fetch('/api/auth/session', { cache: 'no-store' });
          const data = (await res.json()) as { session: DiscordSessionPayload | null };
          if (!active.current) return;
          if (data.session) {
            setGaUserId(data.session.id);
            setUser({
              id: data.session.id,
              name: data.session.name,
              avatar: data.session.avatar,
              email: null,
              username: data.session.username ?? data.session.name ?? undefined,
              display_name: data.session.name ?? undefined,
              provider: 'discord',
            });
          } else {
            setGaUserId(null);
          }
        }
      } catch {
        // Red no disponible o endpoint caído: se queda sin sesión (invitado).
      } finally {
        if (active.current) setIsHydrated(true);
      }
    };

    loadSession();
    // La detección de sesión en la URL puede terminar después del montaje.
    const retry = window.setInterval(async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        window.clearInterval(retry);
        setGaUserId(data.session.user.id);
        await syncSupabaseUser(data.session.user.id, data.session.user.email ?? '');
      }
    }, 1000);
    const stopRetry = window.setTimeout(() => window.clearInterval(retry), 12000);

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event: AuthChangeEvent, session: Session | null) => {
        if (!active.current) return;
        if ((event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') && session?.user) {
          setGaUserId(session.user.id);
          await syncSupabaseUser(session.user.id, session.user.email ?? '');
        } else if (event === 'SIGNED_OUT') {
          setGaUserId(null);
          setUser(null);
        }
      }
    );

    return () => {
      active.current = false;
      window.clearInterval(retry);
      window.clearTimeout(stopRetry);
      subscription.unsubscribe();
    };
  }, [setUser, setIsHydrated]);

  async function syncSupabaseUser(userId: string, email: string) {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('username, display_name, avatar_url, role')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.error('[AuthProvider] Error buscando perfil:', error);
      }

      // Sanitización defensiva: cuentas antiguas pueden tener el email como
      // username o un avatar roto; nunca mostrar eso tal cual.
      const rawUsername = (profile?.username ?? '').trim();
      const emailLocal = email.split('@')[0]?.toLowerCase() ?? '';
      const username = rawUsername && !rawUsername.includes('@') ? rawUsername : emailLocal;
      const rawDisplay = (profile?.display_name ?? '').trim();
      const displayName = rawDisplay && !rawDisplay.includes('@') ? rawDisplay : username;
      const avatarUrl = (profile?.avatar_url ?? '').trim();
      const user: AppUser = {
        id: userId,
        name: displayName,
        avatar: /^https?:\/\//.test(avatarUrl) ? avatarUrl : null,
        email: email,
        username,
        display_name: displayName,
        provider: 'ciszu',
      };
      setUser(user);
    } catch (err) {
      console.error('[AuthProvider] Error sincronizando usuario:', err);
    }
  }

  return <>{children}</>;
}