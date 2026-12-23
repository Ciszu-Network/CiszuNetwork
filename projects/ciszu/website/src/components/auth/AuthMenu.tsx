'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAppStore } from '@/store';
import { useDict } from '@/lib/useDict';
import { supabase } from '@/config/supabase';
import { getGuestName, getGuestUsername } from '@/lib/guest';
import PreferencesPanel from '@/components/auth/PreferencesPanel';
import { PreferencesModal, useToast, PresenceBadge, ProfileAvatar } from '@ciszu/ui';
import { Button } from '@/components/ui/AppButton';

const GuestIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
    <path d="M18 3l3 4M21 3l-3 4" />
  </svg>
);

const LogoutIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const LoginIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <polyline points="10 17 15 12 10 7" />
    <line x1="15" y1="12" x2="3" y2="12" />
  </svg>
);

const RegisterIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="8.5" cy="7" r="4" />
    <line x1="20" y1="8" x2="20" y2="14" />
    <line x1="23" y1="11" x2="17" y2="11" />
  </svg>
);

const SettingsIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const PaletteIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="13.5" cy="6.5" r=".5" fill="currentColor" />
    <circle cx="17.5" cy="10.5" r=".5" fill="currentColor" />
    <circle cx="8.5" cy="7.5" r=".5" fill="currentColor" />
    <circle cx="6.5" cy="12.5" r=".5" fill="currentColor" />
    <path d="M12 2a10 10 0 0 0 0 20c1.1 0 2-.9 2-2 0-.5-.2-.9-.5-1.3-.3-.3-.5-.8-.5-1.2 0-1.1.9-2 2-2h2.4A4.1 4.1 0 0 0 22 11.4C22 6.2 17.5 2 12 2z" />
  </svg>
);

/**
 * AuthMenu — Botón AUTH del navbar + dropdown de sesión e invitado.
 * Controlado por el Navbar (open/onClose): cuando se abre search o la
 * hamburguesa, el Navbar cierra este dropdown (exclusividad mútua).
 * Las preferencias locales viven en un MODAL centrado separado (PreferencesModal).
 */
type AuthDict = Record<string, any>;
export default function AuthMenu({ open, onToggle, onClose, lang, dict }: { open: boolean; onToggle: () => void; onClose: () => void; lang: string; dict: AuthDict }) {
  const t = useDict();
  const { user, isHydrated, setUser } = useAppStore();
  const { toast } = useToast();
  const router = useRouter();
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [guestName, setGuestName] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (guestName === null && typeof window !== 'undefined') {
      setGuestName(getGuestName());
    }
  }, [guestName]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const toggle = () => onToggle();

  const handleLogout = async () => {
    setLoggingOut(true);
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast('Error al cerrar sesión', 'error');
    } else {
      setUser(null);
      onClose();
      toast('Sesión cerrada. Vuelve pronto.', 'success');
      window.location.href = '/';
    }
    setLoggingOut(false);
  };

  const displayName = user?.display_name || user?.username || 'Usuario';
  const guest = guestName ?? 'Guest';

  return (
    <div className="relative shrink-0" ref={menuRef}>
      <Button
        variant={open ? "primary" : "outline"}
        size="sm"
        onPress={toggle}
        className="flex min-h-11 items-center gap-2"
      >
        <span className={`relative w-7 h-7 rounded-full flex items-center justify-center ${open ? 'bg-black/30' : 'bg-black/40 border border-brand-light/30'}`}>
          {user?.avatar_url ? (
            <ProfileAvatar
              src={user.avatar_url}
              alt={displayName}
              width={28}
              height={28}
              className="rounded-full object-cover w-7 h-7 text-brand-light"
              fallback={<GuestIcon />}
            />
          ) : (
            <span className="text-brand-light"><GuestIcon /></span>
          )}
          {user?.id && <PresenceBadge userId={user.id} website="ciszunetwork" size={11} className="absolute -bottom-0.5 -left-0.5" />}
        </span>
        <span className="hidden lg:block max-w-[120px] truncate text-xs font-header font-bold tracking-wide">
          {isHydrated ? (user ? displayName : guest) : '…'}
        </span>
      </Button>

      {open && (
        <div className="absolute right-0 top-full pt-3 w-[300px] max-w-[85vw] z-50 animate-fade-in-down origin-top">
          <div className="bg-[#070710]/98 backdrop-blur-2xl border border-white/10 rounded-2xl p-4 shadow-2xl overflow-hidden">
            {/* Cabecera del dropdown */}
            <div className="flex items-center gap-3 pb-3 mb-1 border-b border-white/10">
              {user?.avatar_url ? (
                <ProfileAvatar
                  src={user.avatar_url}
                  alt={displayName}
                  width={40}
                  height={40}
                  className="rounded-full object-cover w-10 h-10 border border-brand-light/40 shadow-[0_0_10px_rgba(58,107,240,0.3)] text-brand-light"
                  fallback={<GuestIcon />}
                />
              ) : (
                <span className="w-10 h-10 rounded-full bg-black/50 border border-brand-light/30 text-brand-light flex items-center justify-center">
                  <GuestIcon />
                </span>
              )}
              <div className="min-w-0">
                <p className="text-sm font-header font-black text-white truncate">
                  {isHydrated ? (user ? displayName : guest) : '…'}
                </p>
                <p className="text-[10px] font-bold text-white/40 normal-case tracking-widest truncate">
                  {isHydrated ? (user ? user.email : getGuestUsername()) : t.common.loading}
                </p>
                {isHydrated && !user && (
                  <p className="text-[10px] font-bold text-amber-400/80">{t.nav.guestNotice}</p>
                )}
              </div>
            </div>

            {/* Acciones de sesión */}
            {user ? (
              <div className="pt-1 pb-1 border-b border-white/10 space-y-1.5">
                <Link
                  href="/settings"
                  onClick={() => onClose()}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white text-xs font-bold hover:border-brand-light/50 hover:text-brand-light transition-all cursor-pointer active:scale-95"
                >
                  <SettingsIcon /> {t.settingsPage.title}
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => { setPrefsOpen(true); onClose(); }}
                  className="w-full flex items-center justify-center gap-2 font-header font-bold tracking-wide text-xs"
                >
                  <PaletteIcon /> {t.prefs.title}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onPress={handleLogout}
                  isDisabled={loggingOut}
                  className="w-full flex items-center justify-center gap-2 font-header font-bold tracking-wide text-xs bg-red-500/10 border-red-500/30 text-red-400 hover:bg-red-500/20"
                >
                  <LogoutIcon />
                  {loggingOut ? t.auth.loggingOut : t.auth.logout}
                </Button>
              </div>
            ) : (
              <div className="pt-1 pb-1 border-b border-white/10 space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    variant="primary"
                    size="sm"
                    onPress={() => { onClose(); router.push('/login'); }}
                    className="w-full flex items-center justify-center gap-1.5 font-header font-bold tracking-wide text-xs"
                  >
                    <LoginIcon /> {t.auth.login}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => { onClose(); router.push('/register'); }}
                    className="w-full flex items-center justify-center gap-1.5 font-header font-bold tracking-wide text-xs"
                  >
                    <RegisterIcon /> {t.auth.register}
                  </Button>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => { setPrefsOpen(true); onClose(); }}
                  className="w-full flex items-center justify-center gap-2 font-header font-bold tracking-wide text-xs"
                >
                  <PaletteIcon /> {t.prefs.title}
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal centrado de preferencias (Radix), con X de cierre */}
      <PreferencesModal open={prefsOpen} onOpenChange={setPrefsOpen} title={t.prefs.title}>
        <PreferencesPanel />
      </PreferencesModal>
    </div>
  );
}