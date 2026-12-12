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
    const loadSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setGaUserId(session.user.id);
        await syncUserToStore(session.user.id, session.user.email ?? '');
      } else {
        setGaUserId(null);
      }
      setIsHydrated(true);
    };

    void loadSession();
    // Tercer intento por si detectSessionInUrl termina después del montaje.
    const retry = window.setTimeout(() => void loadSession(), 1200);

    return () => {
      window.clearTimeout(retry);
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
