'use client';

import { useEffect } from 'react';
import type { Session, AuthChangeEvent } from '@supabase/supabase-js';
import { setGaUserId } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store';
import { loadPreferences, savePreferences, syncPreferencesToProfile, applyTheme, applyZoom } from '@/lib/preferences';

/**
 * AuthProvider — Componente invisible que mantiene la sesión CISZU ID sincronizada.
 * Se monta UNA VEZ en el RootLayout: hidrata el store global (Zustand) con el
 * usuario y sus preferencias en cada recarga, y escucha cambios de auth.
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
    // 0. Re-aplicar preferencias tras la hidratación: themeScript añade la
    // clase 'light' al <html> ANTES de hidratar, pero React resetea el
    // atributo className del <html> al hidratar (lo controla Next) y borra
    // la clase. Resultado del bug: el tema visual retrocedía al anterior
    // mientras el botón mostraba el nuevo activado. Aquí se re-aplica el
    // tema y el zoom persistidos desde el store.
    const { theme, zoom } = useAppStore.getState();
    applyTheme(theme);
    applyZoom(zoom);

    // 1. Cargar sesión existente al montar (hidratación inicial)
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

    loadSession();
    // La detección de sesión en la URL puede terminar después del montaje.
    const retry = window.setInterval(async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session?.user) {
        window.clearInterval(retry);
        setGaUserId(data.session.user.id);
        await syncUserToStore(data.session.user.id, data.session.user.email ?? '');
      }
    }, 1000);
    const stopRetry = window.setTimeout(() => window.clearInterval(retry), 12000);

    // 2. Suscribirse a cambios futuros de auth (login, logout, token refresh, email confirm)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event: AuthChangeEvent, session: Session | null) => {
      if ((event === 'SIGNED_IN' || event === 'USER_UPDATED' || event === 'TOKEN_REFRESHED') && session?.user) {
        setGaUserId(session.user.id);
        await syncUserToStore(session.user.id, session.user.email ?? '');
      } else if (event === 'SIGNED_OUT') {
        setGaUserId(null);
        setUser(null);
      }
    });

    return () => {
      window.clearInterval(retry);
      window.clearTimeout(stopRetry);
      subscription.unsubscribe();
    };
  }, [setUser]);

  async function syncUserToStore(userId: string, email: string) {
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, role, settings_lang, settings_theme, settings_controls')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      // El perfil puede no existir aún (race condition con el trigger de registro).
      console.error('[AuthProvider] Error fetching profile:', error);
    }

    const usernameFromEmail = email.split('@')[0].toLowerCase();

    setUser({
      id: userId,
      email,
      username: profile?.username || usernameFromEmail,
      display_name: profile?.display_name || usernameFromEmail,
      avatar_url: profile?.avatar_url ?? undefined,
      role: profile?.role || 'user',
    });

    // Preferencias: si hay locales, subirlas al perfil; si no, aplicar las del perfil.
    const localPrefs = loadPreferences();
    const hasLocal = typeof window !== 'undefined' ? window.localStorage.getItem('ciszu_preferences') !== null : false;

    if (profile && !hasLocal) {
      // Los 4 idiomas son individuales: se conserva el código exacto del perfil.
      const lang = (['es-latam', 'es-es', 'en-us', 'en-uk'].includes(profile.settings_lang)
        ? profile.settings_lang
        : 'es-latam') as 'es-latam' | 'es-es' | 'en-us' | 'en-uk';
      const theme = (profile.settings_theme === 'light' ? 'light' : 'dark') as 'light' | 'dark';
      const prefs = {
        lang,
        theme,
        zoom: typeof profile.settings_controls?.zoom === 'number' ? profile.settings_controls.zoom : 100,
        tabMuted: profile.settings_controls?.tabMuted === true,
        redirectGuard: profile.settings_controls?.redirectGuard !== false,
        activityGuard: profile.settings_controls?.activityGuard !== false,
      };
      savePreferences(prefs);
      const { setTheme, setLanguage, setZoom, setTabMuted } = useAppStore.getState();
      // skipReload: aplicar preferencias del perfil NO debe recargar la página.
      setTheme(theme, true);
      setLanguage(lang, true);
      setZoom(prefs.zoom);
      setTabMuted(prefs.tabMuted);
    } else if (profile) {
      await syncPreferencesToProfile(userId, localPrefs);
    }
  }

  return <>{children}</>;
}