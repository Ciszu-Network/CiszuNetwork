'use client';

import { useEffect } from 'react';
import type { Session, AuthChangeEvent } from '@supabase/supabase-js';
import { setGaUserId } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store/useAppStore';

/**
 * AuthProvider — Componente invisible que mantiene la sesión sincronizada.
 * Se monta UNA VEZ en el RootLayout y escucha cambios de auth de Supabase.
 * Hidrata el store global (Zustand) con el usuario actual en cada recarga.
 */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setIsHydrated } = useAppStore();

  
  // Escape del gate de seguridad (login a medias): se cierra la sesión para
  // que el usuario no pueda seguir navegando sin completar 2FA/staff/OTP.
  useEffect(() => {
    const handler = () => {
      void supabase.auth.signOut();
    };
    window.addEventListener('ciszu-auth-escape', handler);
    return () => window.removeEventListener('ciszu-auth-escape', handler);
  }, []);

  // Puente de sesión de los paneles embebidos en el launcher de escritorio:
  // el launcher manda la sesión de Supabase por postMessage y el iframe la
  // aplica al instante (sin volver a pedir login ni recargar).
  useEffect(() => {
    const onLauncherSession = (event: Event) => {
      const detail = (event as CustomEvent<{ session?: { access_token?: string; refresh_token?: string } | null }>).detail;
      const session = detail?.session;
      if (session?.access_token && session.refresh_token) {
        void supabase.auth
          .setSession({ access_token: session.access_token, refresh_token: session.refresh_token })
          .catch(() => undefined);
      } else if (session === null) {
        void supabase.auth.signOut().catch(() => undefined);
      }
    };
    window.addEventListener('muzic-launcher-session', onLauncherSession);
    return () => window.removeEventListener('muzic-launcher-session', onLauncherSession);
  }, []);

useEffect(() => {
    // 1. Suscribirse PRIMERO a los cambios de auth: la detección de sesión en
    // la URL (magic link / OAuth) puede emitir SIGNED_IN antes de que termine
    // getSession(); si se suscribe después, el evento se pierde.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event: AuthChangeEvent, session: Session | null) => {
      if ((event === 'SIGNED_IN' || event === 'USER_UPDATED') && session?.user) {
        setGaUserId(session.user.id);
        await syncUserToStore(session.user.id, session.user.email ?? '');
      } else if (event === 'SIGNED_OUT') {
        setGaUserId(null);
        setUser(null);
      } else if (event === 'TOKEN_REFRESHED' && session?.user) {
        setGaUserId(session.user.id);
        await syncUserToStore(session.user.id, session.user.email ?? '');
      }
    });

    // 2. Cargar sesión existente al montar (hidratación inicial).
    let settled = false;
    const loadSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        settled = true;
        setGaUserId(session.user.id);
        await syncUserToStore(session.user.id, session.user.email ?? '');
      } else {
        setGaUserId(null);
      }
      setIsHydrated(true);
    };

    void loadSession();
    // detectSessionInUrl puede terminar varios segundos después del montaje
    // (magic link / OAuth). Reintentar hasta 12 s evita que home y el juego se
    // queden en modo invitado con una sesión válida en storage.
    const retry = window.setInterval(() => {
      if (settled) {
        window.clearInterval(retry);
        return;
      }
      void loadSession();
    }, 1000);
    const stopRetry = window.setTimeout(() => window.clearInterval(retry), 12000);

    return () => {
      window.clearInterval(retry);
      window.clearTimeout(stopRetry);
      subscription.unsubscribe();
    };
  }, [setUser]);

  async function syncUserToStore(userId: string, email: string) {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, role, is_admin')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        // El perfil puede no existir aún (race condition con el trigger de registro)
        console.error('[AuthProvider] Error fetching profile:', error);
      }

      // Si el perfil existe y tiene username válido, usarlo.
      // Si no, usar el prefijo del email como fallback temporal.
      const usernameFromEmail = email.split('@')[0].toLowerCase();
      
      setUser({
        id: userId,
        email,
        username: profile?.username || usernameFromEmail,
        display_name: profile?.display_name || usernameFromEmail,
        avatar_url: profile?.avatar_url ?? undefined,
        role: profile?.is_admin ? 'admin' : (profile?.role || 'user'),
      });
    } catch (err) {
      console.error('[AuthProvider] Error sincronizando usuario:', err);
    }
  }

  return <>{children}</>;
}
