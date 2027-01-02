'use client';

import { SiteSearch } from '@ciszu/ui';

import React, { useState, useEffect, useRef, useCallback } from 'react';

type TimeoutRef = React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
import Link from 'next/link';
import {  useZoomStatus, publishHeaderMode, useToast, performLogout, ProfileFrame, ProfileName, ProfileAvatar, Icon } from '@ciszu/ui';
import {  PreferencesModal, SanctionNotice, PresenceBadge } from '@ciszu/ui';
import {  usePathname, useRouter } from 'next/navigation';
import {  useSearchParams } from 'next/navigation';
import {  useAppStore } from '@/store';
import { isPremiumAccount } from '@/lib/premiumStatus';
import { usePremiumAccess } from '@/lib/premium/client';
import { TwangiesIcon } from '@/components/icons/MuzicBrandIcons';
import {  supabase } from '@/config/supabase';
import { BeatzCounter } from '@/components/economy/BeatzCounter';
import { MissionsModal } from '@/components/economy/MissionsPanel';
import { InventoryModal } from '@/components/economy/InventoryModal';
import NotificationBell from '@/components/layout/NotificationBell';
import AchievementsModal from '@/components/profile/AchievementsModal';
import { StreakDoubleModal } from '@/components/economy/StreakDoubleModal';
import { useMissionSummary, useWalletBalance } from '@/lib/economy/useEconomy';
import { PROFILE_COSMETIC_EVENT, readCachedProfileCosmetics, type ProfileCosmeticPatch } from '@/lib/profileCosmeticSync';

// ── All icons and configs migrated to src/config/navigation.tsx ───────────────────
import {  I, HEADER_NAV_LINKS as NAV_LINKS, MAIN_NAV_LINKS, INFO_DROPDOWN_LINKS, COMMUNITY_LINKS, GENERAL_INFO_LINKS, LEGAL_LINKS, ALL_PAGES } from '@/config/navigation';
import {  isTauri } from '@/lib/isTauri';
import {  getGuestName } from '@/lib/guest';
import {  loadPreferences, applyZoom, setMuteTab, updatePreferences, consumeReloadToastMsg, reloadAfterPrefChange } from '@/lib/preferences';
import {  fill, getDict, parseLang, readCookieLang } from '@/lib/i18n';
import PreferencesPanel from '@/components/molecules/PreferencesPanel';
import SocialHub from '@/components/social/SocialHub';
import SeasonIsotipo from '@/components/brand/SeasonIsotipo';
import SeasonLogotype from '@/components/brand/SeasonLogotype';
import { SeasonCurrencyCounter } from '@/components/season/SeasonUi';
import { useSeason } from '@/components/season/SeasonProvider';
import {  LANGUAGE_OPTIONS, isLangAvailable, SeasonDivider } from '@ciszu/ui';
import type { SearchUserItem } from '@ciszu/ui';

interface ProfileSearchRow {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

async function searchUsers(query: string): Promise<SearchUserItem[]> {
  const term = query.trim().replace(/^@/, '').replace(/[%_(),]/g, ' ').trim();
  if (!term) return [];

  const { data } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .ilike('username', `%${term}%`)
    .order('username', { ascending: true })
    .limit(12);

  return ((data ?? []) as ProfileSearchRow[]).map((profile) => ({
    id: profile.id,
    displayName: profile.display_name?.trim() || profile.username || 'Usuario',
    username: profile.username,
    avatar: profile.avatar_url,
    href: profile.username ? `/profile/@${encodeURIComponent(profile.username)}` : `/profile/${profile.id}`,
  }));
}

// El desplegable "Information" es el índice completo: incluye las páginas que
// ya no viven en el header (foro, changelog, reviews, descarga, feedback,
// donación) más las secciones de comunidad, información general y legal.
const INFO_LINKS = [ ...INFO_DROPDOWN_LINKS, ...COMMUNITY_LINKS, ...GENERAL_INFO_LINKS, ...LEGAL_LINKS ].filter((v, i, a) => a.findIndex(t => (t.href === v.href)) === i);

export const NavbarContent = () => {
  const seasonCtx = useSeason();
  const pathname  = usePathname();
  const router    = useRouter();
  const { isMusicPlaying,  toggleMusic,  isNavigating,  setIsNavigating,  isMenuOpen,  setIsMenuOpen,  sidebarView,  setSidebarView,  darkMode,  setDarkMode,  lang,  setLang,  user,  setUser } = useAppStore();
  const { hasPremium: hasDynamicPremium } = usePremiumAccess();
  const isPremiumUser = isPremiumAccount(user) || Boolean(user && hasDynamicPremium);
  const { points: walletPoints } = useWalletBalance(user?.id ?? null);
  const { pendingCount: pendingMissions } = useMissionSummary(user?.id ?? null);
  const [isMissionsOpen, setIsMissionsOpen] = useState(false);
  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [pendingAchievements, setPendingAchievements] = useState(0);
  const [presenceStatus, setPresenceStatus] = useState<'active' | 'dnd' | 'offline'>('active');
  const [presenceBusy, setPresenceBusy] = useState(false);
  const [profileMeta, setProfileMeta] = useState<{ label_skin?: string | null; label_skin_animated?: boolean | null; profile_frame?: string | null ; equipped_title?: string | null }>({});
  useEffect(() => {
    if (!user?.id) {
      setProfileMeta({});
      return;
    }
    let alive = true;
    const cached = readCachedProfileCosmetics(user.id);
    if (cached) setProfileMeta((current) => ({ ...current, ...cached }));
    supabase.from('profiles').select('label_skin,label_skin_animated,profile_frame,equipped_title').eq('id', user.id).maybeSingle()
      .then((result: { data: any }) => {
        if (alive && result.data) setProfileMeta((current) => ({ ...current, ...(result.data as typeof profileMeta) }));
      })
      .catch(() => undefined);
    const onCosmetic = (event: Event) => {
      const detail = (event as CustomEvent<ProfileCosmeticPatch>).detail;
      if (!detail) return;
      setProfileMeta((current) => ({
        ...current,
        ...(detail.profile_frame !== undefined ? { profile_frame: detail.profile_frame } : {}),
        ...(detail.equipped_title !== undefined ? { equipped_title: detail.equipped_title } : {}),
        ...(detail.label_skin !== undefined ? { label_skin: detail.label_skin } : {}),
        ...(detail.label_skin_animated !== undefined ? { label_skin_animated: detail.label_skin_animated } : {}),
      }));
    };
    window.addEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
    return () => {
      alive = false;
      window.removeEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
    };
  }, [user?.id]);
  const [, forcePremiumRefresh] = useState(0);
  useEffect(() => {
    const refresh = () => forcePremiumRefresh((value) => value + 1);
    window.addEventListener('muzic:premium', refresh);
    return () => window.removeEventListener('muzic:premium', refresh);
  }, []);
  useEffect(() => {
    if (!user?.id) {
      setPendingAchievements(0);
      return;
    }
    let alive = true;
    const loadAchievementSummary = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        const response = await fetch('/api/achievements/summary', {
          cache: 'no-store',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!response.ok) return;
        const body = (await response.json().catch(() => ({}))) as { pendingTotal?: number };
        if (alive) setPendingAchievements(Number(body.pendingTotal ?? 0));
      } catch { /* noop */ }
    };
    void loadAchievementSummary();
    const onRefresh = () => { void loadAchievementSummary(); };
    window.addEventListener('muzic:achievements-refresh', onRefresh);
    window.addEventListener('muzic:notifications-refresh', onRefresh);
    return () => {
      alive = false;
      window.removeEventListener('muzic:achievements-refresh', onRefresh);
      window.removeEventListener('muzic:notifications-refresh', onRefresh);
    };
  }, [user?.id]);
  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const response = await fetch('/api/account/presence?website=muzicmania&client=web', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return;
        const body = (await response.json().catch(() => ({}))) as { presence?: { status?: 'active' | 'dnd' | 'offline' } };
        if (alive && body.presence?.status) setPresenceStatus(body.presence.status);
      } catch { /* noop */ }
    })();
    return () => { alive = false; };
  }, [user?.id]);
  const savePresenceStatus = async (next: 'active' | 'dnd' | 'offline') => {
    if (!user?.id || presenceBusy) return;
    setPresenceBusy(true);
    const previous = presenceStatus;
    setPresenceStatus(next);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error('unauthorized');
      const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
      const device = /Mobi|Android|iPhone|iPod/i.test(ua) ? 'mobile' : /iPad|Tablet/i.test(ua) ? 'tablet' : 'desktop';
      const response = await fetch('/api/account/presence', {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ website: 'muzicmania', client: 'web', status: next, device }),
      });
      if (!response.ok) throw new Error('presence_failed');
      toast(next === 'active' ? 'Estado: Activo.' : next === 'dnd' ? 'Estado: No molestar.' : 'Estado: Desconectado.', 'success');
    } catch {
      setPresenceStatus(previous);
      toast('No se pudo cambiar tu estado.', 'error');
    } finally {
      setPresenceBusy(false);
    }
  };
  const dict = getDict(parseLang(lang));
  const { toast } = useToast();
  const [isInfoOpen,    setIsInfoOpen]    = useState(false);
  const [isAccederOpen, setIsAccederOpen] = useState(false);
  const [isPrefsOpen, setIsPrefsOpen] = useState(false);
  const [isSearchOpen,  setIsSearchOpen]  = useState(false);
  const [scrolled,      setScrolled]      = useState(false);
  const [query,         setQuery]         = useState('');
  const [isDesktopApp, setIsDesktopApp] = useState(false);
  const [guestName, setGuestName] = useState<string>('');

  const zoom = useZoomStatus();
  const isZoomWarning = !zoom.dismissed && zoom.status !== 'normal';

  const infoTimer    = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accederTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef    = useRef<HTMLDivElement | null>(null);
  const inputRef     = useRef<HTMLInputElement | null>(null);
  const searchToggleRef = useRef<HTMLButtonElement | null>(null);

  const suggestions = query.length > 0
    ? ALL_PAGES.filter(p => 
        p.name.toLowerCase().includes(query.toLowerCase()) || 
        p.keywords?.some(k => k.toLowerCase().includes(query.toLowerCase()))
      ).slice(0, 6)
    : ALL_PAGES.slice(0, 6);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    
    // Initial checks
    onScroll();
    setIsDesktopApp(isTauri());

    window.addEventListener('scroll', onScroll, { passive: true });
    
    return () => {
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Nombre de invitado unificado (misma clave que /play) para el botón AUTH
  useEffect(() => {
    setGuestName(getGuestName());
  }, []);

  // Aplicar preferencias locales guardadas (zoom, idioma, tema, pestaña silenciada)
  useEffect(() => {
    const prefs = loadPreferences();
    applyZoom(prefs.zoom);
    setMuteTab(prefs.muteTab);
    // Idioma real: cookie `ciszu_lang` (si existe) → localStorage → base.
    setLang(readCookieLang() ?? prefs.lang);
    setDarkMode(prefs.theme !== 'light');

    // Tras una recarga por cambio de idioma/tema, avisar con toast azul
    const pendingMsg = consumeReloadToastMsg();
    if (pendingMsg) {
      setTimeout(() => toast(pendingMsg, 'info'), 350);
    }
  }, []);

  // <html lang> con el idioma real hidratado (Fase 3 §4.4); el SSR sale base.
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const floating = scrolled && !isSearchOpen && !isMenuOpen && !isAccederOpen && !isZoomWarning;

  const prevHeaderMode = useRef<'island' | 'full' | null>(null);
  useEffect(() => {
    const mode = floating ? 'island' : 'full';
    if (prevHeaderMode.current !== mode) {
      prevHeaderMode.current = mode;
      publishHeaderMode(mode);
    }
  }, [floating]);

  const searchParams = useSearchParams();

  const isFirstRender = useRef(true);

  // Clear states and stop navigation loader on completed route change
  useEffect(() => { 
    setIsMenuOpen(false); 
    setSidebarView('main');
    setIsAccederOpen(false); 
    setIsSearchOpen(false); 
    setQuery(''); 
    
    if (isFirstRender.current) {
      isFirstRender.current = false;
      const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      if (navEntries.length > 0 && navEntries[0].type === 'reload') {
        setIsNavigating('refreshing');
        setTimeout(() => setIsNavigating(false), 2000);
      }
    } else {
      setIsNavigating(false);
    }
  }, [pathname, searchParams, setIsNavigating]);

  // Global click interceptor for navigation loading
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest('a');
      if (target?.href && target.href.startsWith(window.location.origin) && !target.href.includes('#') && target.target !== '_blank') {
        const targetUrl = new URL(target.href);
        if (targetUrl.pathname !== pathname || targetUrl.search !== searchParams.toString().replace(/^./, '?')) {
          setIsNavigating(true);
        }
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [pathname, searchParams, setIsNavigating]);

  useEffect(() => {
    if (isSearchOpen) setTimeout(() => inputRef.current?.focus(), 50);
  }, [isSearchOpen]);

  // Close search on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        if (searchToggleRef.current && searchToggleRef.current.contains(e.target as Node)) {
          return;
        }
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isActive = (href: string) => pathname === href;

  // Pill active link: REVEAL text ONLY on hover/active.
  const navLinkCls = (href: string) => {
    const active = isActive(href);
    const isPlay = href === '/play';
    
    if (isPlay) {
      return `relative group flex items-center gap-0 hover:gap-1.5 px-2 py-1.5 rounded-lg font-header font-bold text-sm transition-all duration-300 cursor-pointer border hover:-translate-y-0.5 active:scale-95 ${
        active
          ? 'border-green-500 bg-green-500 shadow-[0_0_15px_rgba(34,197,94,0.6)] text-white gap-1.5 -translate-y-0.5 animate-pulse'
          : 'border-transparent text-white hover:border-green-500 hover:bg-green-500 hover:!text-white hover:shadow-[0_0_20px_rgba(34,197,94,0.5)]'
      }`;
    }
    
    return `relative group flex items-center gap-0 hover:gap-1.5 px-2 py-1.5 rounded-lg font-header font-bold text-sm transition-all duration-300 cursor-pointer border hover:-translate-y-0.5 active:scale-95 ${
      active
        ? 'border-neon-blue bg-neon-blue/20 shadow-[0_0_15px_rgba(0,212,255,0.3)] text-neon-blue gap-1.5 -translate-y-0.5 hover:text-white'
        : 'border-transparent text-white hover:border-neon-blue hover:bg-neon-blue/15 hover:text-neon-blue hover:shadow-[0_0_10px_rgba(0,212,255,0.2)]'
    }`;
  };

  const navLabelCls = (href: string) => {
    const active = isActive(href);
    return `whitespace-nowrap transition-all duration-300 ${
      active
        ? 'opacity-100 ml-1.5 inline'
        : 'opacity-0 group-hover:opacity-100 absolute top-full left-1/2 -translate-x-1/2 mt-2 px-3 py-1.5 bg-[#0a0a14]/98 backdrop-blur-2xl border border-white/10 rounded-lg text-xs font-bold pointer-events-none z-50 shadow-xl'
    }`;
  };

  const toggleSearch = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!isSearchOpen) { setIsMenuOpen(false); setIsAccederOpen(false); }
    setIsSearchOpen(v => !v);
  };

  const applyThemeChange = () => {
    const next = !darkMode;
    setDarkMode(next);
    updatePreferences({ theme: next ? 'dark' : 'light' });
    reloadAfterPrefChange(next ? `[SISTEMA]: ${dict.system.darkOn}` : `[SISTEMA]: ${dict.system.lightOn}`);
  };

  const applyLangChange = (code: string, label: string) => {
    if (!isLangAvailable(code)) {
      toast(`[SISTEMA]: ${fill(dict.prefs.unavailable, { label })}`, 'error');
      return;
    }
    setLang(code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk');
    updatePreferences({ lang: code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk' });
    reloadAfterPrefChange(`[SISTEMA]: ${fill(dict.system.langChanged, { label })}`);
  };

  const toggleMenu = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!isMenuOpen) { setIsSearchOpen(false); setIsAccederOpen(false); }
    setIsMenuOpen(!isMenuOpen);
  };

  const toggleAcceder = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!isAccederOpen) { setIsSearchOpen(false); setIsMenuOpen(false); }
    setIsAccederOpen(v => !v);
  };

  const hoverOpen  = (s: (v:boolean)=>void, t: TimeoutRef) => { if(t.current) clearTimeout(t.current); s(true); };
  const hoverClose = (s: (v:boolean)=>void, t: TimeoutRef) => { t.current = setTimeout(()=>s(false), 180); };

  return (
    <>
      {/* Global Navigation Loader Icon */}
      <div className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[60] flex items-center justify-center p-4 rounded-full bg-[#0a0a14]/90 border backdrop-blur-md shadow-[0_0_20px_rgba(52,211,153,0.4)] transition-all duration-300 ${
        isNavigating !== false
          ? 'translate-y-0 opacity-100 border-emerald-400/50 text-emerald-400' 
          : 'translate-y-10 opacity-0 pointer-events-none border-neon-blue/50 text-neon-blue'
      }`}>
        {isNavigating === 'navigating' ? (
          // Icono Cambio de página -> {dict.pages.misc.ffTooltip}
          <svg className="w-8 h-8 animate-pulse text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.8)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M13 5l7 7-7 7M5 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        ) : (
          // Icono Refresh/Reload -> {dict.pages.misc.spinTooltip}
          <svg className="w-8 h-8 animate-spin text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.8)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M21 12a9 9 0 11-9-9c2.52 0 4.93 1 6.74 2.74L21 8" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M21 3v5h-5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        )}
      </div>

      {/* Global Warning Banner for Zoom — ver <ZoomWarning /> (layout, @ciszu/ui) */}

<nav data-muzic-chrome="navbar" data-muzic-header="1" className={`fixed z-50 transition-all duration-500 ease-out ${
          floating
            ? 'top-3 inset-x-3 rounded-2xl bg-[#0a0a14]/60 backdrop-blur-2xl border border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.6)]'
            : `top-0 left-0 w-full ${scrolled ? 'bg-black/92 backdrop-blur-2xl border-b border-white/10' : 'bg-[#0a0a14]/80 backdrop-blur-xl border-b border-white/5'} ${isZoomWarning ? 'mt-8' : 'mt-0'}`
        }`}>

        {/* Animated Line Separator Bottom */}
        <SeasonDivider
          season={seasonCtx.data?.season ?? null}
          decorationsOn={seasonCtx.decorationsOn}
          className={`${floating ? 'hidden' : ''} absolute bottom-0 left-0 w-full h-[2px] transition-colors duration-500 animate-gradient-x ${
          isNavigating
            ? 'bg-[length:200%_auto] bg-gradient-to-r from-emerald-400 via-green-500 to-emerald-400'
            : 'bg-[length:200%_auto] bg-gradient-to-r from-neon-blue via-neon-purple to-neon-blue shadow-[0_0_10px_rgba(0,212,255,0.3)]'
        }`}
        />

        <div className="max-w-screen-xl mx-auto px-2.5 sm:px-4">
          <div className={`flex items-center ${floating ? 'h-14' : 'h-[60px]'} gap-2`}>

             {/* Logo */}
             <Link href="/" aria-label="MuzicMania" className="season-logo-wrap hidden lg:flex items-center gap-2 group shrink-0 cursor-pointer hover:scale-105 active:scale-95 transition-all duration-300">
               <SeasonIsotipo
                 alt=""
                 width={34}
                 height={34}
                 className="w-8 h-8 object-contain group-hover:drop-shadow-[0_0_15px_rgba(0,128,255,0.8)] transition-all duration-300"
               />
<SeasonLogotype
                  alt="MuzicMania" width={144} height={32}
                  className="hidden xl:block h-8 w-auto group-hover:drop-shadow-[0_0_15px_rgba(0,128,255,0.8)] group-hover:drop-shadow-[0_0_30px_rgba(145,70,255,0.6)] transition-all duration-300"
               />
             </Link>

            {/* Separator */}
            <div className="hidden lg:block w-px h-6 bg-gradient-to-b from-transparent via-white/20 to-transparent mx-0.5 shrink-0" />

            {/* Desktop Nav - Dynamic Zoom Hiding & Active Prioritization */}
            <div className="hidden lg:flex items-center gap-0.5 flex-1 min-w-0 overflow-visible">
              {NAV_LINKS.filter(l => !(isDesktopApp && l.href === '/download')).map((link) => {
                if (link.href === '/premium' && !isPremiumUser) {
                  return (
                    <Link
                      key={link.name}
                      href={user ? '/premium' : '/login?next=/premium'}
                      className="flex items-center gap-1 rounded-full border border-fuchsia-300/40 bg-gradient-to-r from-amber-300/15 via-fuchsia-400/15 to-purple-500/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 shadow-[0_0_18px_-6px_rgba(217,70,239,0.7)] transition hover:border-fuchsia-200/70 hover:bg-fuchsia-400/20"
                    >
                      <span className="flex h-3.5 w-3.5 items-center justify-center">{link.icon}</span>
                      <span className="hidden xl:inline">{user ? 'Obtén premium' : 'Accede para premium'}</span>
                      <span className="xl:hidden">{user ? 'Premium' : 'Accede'}</span>
                    </Link>
                  );
                }
                const isLinkActive = isActive(link.href);
                const responsiveClass = isLinkActive ? 'flex' : link.hideCls;
                return (
                  <Link key={link.name} href={link.href} className={`${navLinkCls(link.href)} ${responsiveClass}`}>
                    <span className="flex items-center justify-center shrink-0">{link.icon}</span>
                    <span className={navLabelCls(link.href)}>{link.name}</span>
                  </Link>
                );
              })}

              {/* Contact y Support ya NO viven en el header: se indexan en
                  "Information" (evita duplicar enlaces y ganar ancho). */}

              {/* Information dropdown (Must be the last item on the right of the links) */}
              <div className="relative z-50 shrink-0 flex"
                onMouseEnter={() => hoverOpen(setIsInfoOpen, infoTimer)}
                onMouseLeave={() => hoverClose(setIsInfoOpen, infoTimer)}
              >
                <Link href="/information" className={navLinkCls('/information')}>
                  <span className="opacity-80 shrink-0">{I.info}</span>
                  <span className={navLabelCls('/information')}>{dict.nav.information}</span>
                  {I.chevron(isInfoOpen)}
                </Link>
                 {isInfoOpen && (
                   <div className="absolute top-full left-0 pt-2 w-56 z-50 animate-fade-in-down origin-top drop-shadow-[0_20px_30px_rgba(0,0,0,0.8)]">
                     <div className="bg-[#0a0a14]/98 backdrop-blur-2xl border border-white/10 rounded-xl py-2 shadow-2xl max-h-[70vh] overflow-y-auto">
                       <div className="px-4 py-2 text-xs font-black text-neon-blue/80 uppercase tracking-widest">{dict.nav.information}</div>
                       <div className="h-px bg-white/10 mx-2" />
                       {INFO_LINKS.map((s) => (
                         <Link key={s.name} href={s.href}
                           prefetch={false}
                           className={`flex items-center gap-3 px-4 py-2 text-sm font-header font-bold transition-all cursor-pointer ${isActive(s.href) ? 'text-neon-blue bg-neon-blue/5 hover:text-white' : 'text-white hover:text-neon-blue hover:bg-white/5'}`}
                         >
                           <span className="opacity-70">{s.icon}</span>{s.name}
                         </Link>
                       ))}
                     </div>
                   </div>
                 )}
              </div>
            </div>

            {/* Right actions: Beatz → Búsqueda → Mensajería → Notificaciones → Menú → Perfil */}
            <div className="flex items-center gap-1 sm:gap-1.5 ml-auto shrink-0">
              {/* Moneda de temporada + Saldo de Beatz (antes de la búsqueda) */}
              <SeasonCurrencyCounter compact className="hidden sm:inline-flex" />
              {user?.id && (
                <Link href="/settings?tab=billing" prefetch={false} className="hidden sm:inline-flex" aria-label="Saldo de Beatz y facturación">
                  <BeatzCounter points={walletPoints} loading={walletPoints === null} />
                </Link>
              )}
              {/* Search icon toggle (antes de Mensajería) */}
              <button
                ref={searchToggleRef}
                onClick={toggleSearch}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer shadow-sm active:scale-95 hover:shadow-[0_0_10px_rgba(0,212,255,0.2)] ${
                  isSearchOpen ? 'bg-neon-blue border-neon-blue text-black' : 'bg-white/5 border-white/20 text-white hover:border-neon-blue'
                }`}
                title={dict.nav.search}
              >
                {isSearchOpen ? I.close : I.search}
              </button>

              <SocialHub userId={user?.id ?? null} />

              {user?.id && !pathname.startsWith('/play') && (
                <NotificationBell userId={user.id} />
              )}

              {/* Hamburger contextual toggle */}
              <button
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition-all cursor-pointer shadow-sm active:scale-95 hover:shadow-[0_0_10px_rgba(0,212,255,0.2)] ${
                  isMenuOpen ? 'bg-neon-blue border-neon-blue text-black' : 'bg-white/5 border-white/20 text-white hover:border-neon-blue'
                }`}
                onClick={toggleMenu}
                title={dict.menu.mainMenu}
              >
                {isMenuOpen ? I.close : I.menu}
              </button>

              {/* Account / User Button + Dropdown */}
              <div className="relative">
                {user ? (
                  <>
                  <ProfileFrame frame={profileMeta.profile_frame} padding={2} className="shadow-[0_0_15px_rgba(0,212,255,0.3)]">
                    <button
                      onClick={toggleAcceder}
                      className="relative block w-9 h-9 rounded-full overflow-hidden transition-all active:scale-95"
                      title={user.display_name}
                    >
                      {user.avatar_url ? (
                        <ProfileAvatar
                          src={user.avatar_url}
                          alt={user.display_name}
                          className="absolute inset-0 h-full w-full object-cover text-neon-cyan"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-neon-blue to-neon-purple flex items-center justify-center text-white font-black text-xs">
                          {user.display_name.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </button>
                  </ProfileFrame>
                  <PresenceBadge userId={user.id} website="muzicmania" size={13} className="pointer-events-none absolute bottom-0 right-0" />
                  </>
                ) : (
                  <button
                    onClick={toggleAcceder}
                    className={`flex items-center gap-2 pl-1 pr-2.5 py-1 min-h-9 rounded-full border transition-all cursor-pointer shadow-sm active:scale-95 hover:shadow-[0_0_15px_rgba(255,51,204,0.4)] ${
                      isAccederOpen
                        ? 'bg-gradient-to-r from-neon-blue/40 via-[#6600ff]/40 to-neon-pink/40 border-neon-pink text-white'
                        : 'bg-gradient-to-r from-neon-blue/10 via-[#6600ff]/10 to-neon-pink/10 border-white/20 text-white hover:border-neon-pink'
                    }`}
                    title={guestName || dict.common.guest}
                  >
                    <span className="relative w-7 h-7 rounded-full bg-gradient-to-br from-neon-blue/30 via-[#6600ff]/30 to-neon-pink/30 border border-white/20 flex items-center justify-center overflow-hidden">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                      </svg>
                    </span>
                    <span className="hidden sm:block max-w-[110px] truncate text-xs font-header font-bold text-white/85">
                      {guestName || dict.common.guest}
                    </span>
                  </button>
                )}

                {isAccederOpen && (
                  <div className="absolute right-0 top-full pt-3 w-80 z-50 animate-fade-in-down origin-top">
                    <div className="bg-[#070710]/98 backdrop-blur-2xl border border-white/10 rounded-xl overflow-hidden shadow-2xl max-h-[80vh] overflow-y-auto custom-scrollbar">
                      {user ? (
                        <Link href={`/profile/@${encodeURIComponent(user.username)}`} prefetch={false} className="p-4 border-b border-white/5 bg-white/5 flex items-center gap-3 hover:bg-white/10 transition-colors">
                          <ProfileFrame frame={profileMeta.profile_frame} padding={2} className="shrink-0">
                            <div className="relative w-10 h-10 rounded-full overflow-hidden">
                              {user.avatar_url ? (
                                <ProfileAvatar
                                  src={user.avatar_url}
                                  alt={user.display_name}
                                  className="absolute inset-0 h-full w-full object-cover text-neon-cyan"
                                />
                              ) : (
                                <div className="w-full h-full bg-gradient-to-br from-neon-blue to-neon-purple flex items-center justify-center text-white font-black text-xs">
                                  {user.display_name.charAt(0).toUpperCase()}
                                </div>
                              )}
                            </div>
                          </ProfileFrame>
                          <div className="min-w-0">
                            <ProfileName name={user.display_name} skin={profileMeta.label_skin} title={profileMeta.equipped_title} animated={Boolean(profileMeta.label_skin_animated)} className="block truncate text-xs font-black uppercase tracking-widest text-white" />
                            <p className="text-gray-500 text-[10px] font-bold truncate normal-case">@{user.username}</p>
                          </div>
                        </Link>
                      ) : (
                        <div className="p-4 border-b border-white/5 bg-white/5 flex flex-wrap items-center gap-3">
                          <div className="relative w-10 h-10 rounded-full border-2 border-neon-pink/50 bg-gradient-to-br from-neon-blue/40 via-[#6600ff]/40 to-neon-pink/40 flex items-center justify-center shrink-0 overflow-hidden">
                            <svg viewBox="0 0 24 24" className="w-5 h-5 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                              <circle cx="12" cy="8" r="4" />
                              <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                            </svg>
                          </div>
                          <div className="min-w-0">
                            <p className="text-white font-black text-xs uppercase tracking-widest truncate">{guestName || dict.common.guest}</p>
                            <p className="text-gray-500 text-[10px] font-bold truncate">@{guestName.replace(/^Invitado/i, 'invitado').replace(/^Guest/i, 'guest').toLowerCase()}</p>
                          </div>
                          <p className="mt-2 w-full text-[10px] font-bold text-amber-400/80">{dict.nav.guestNotice}</p>
                        </div>
                      )}

                      {user ? (
                        <div className="p-2 border-b border-white/5 space-y-1">
                          <Link href={user.username ? `/profile/@${user.username}` : '/profile'} prefetch={false} className="flex items-center gap-3 px-4 py-2 text-cyan-300 hover:text-cyan-200 hover:bg-cyan-400/10 rounded-lg transition-all font-header font-bold text-xs">
                            {I.user} {dict.menu.myProfile}
                          </Link>
                          <Link href="/shop" prefetch={false} className="flex items-center gap-3 px-4 py-2 text-white/70 hover:text-fuchsia-300 hover:bg-white/5 rounded-lg transition-all font-header font-bold text-xs">
                            <TwangiesIcon size={16} /> Twangies
                          </Link>
                          <Link href="/season-pass" prefetch={false} className="flex items-center gap-3 px-4 py-2 text-amber-200/85 hover:text-amber-100 hover:bg-amber-400/10 rounded-lg transition-all font-header font-bold text-xs">
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V7Z" /><path d="M12 7v12" /></svg>
                            Pase de temporada
                          </Link>
                          <Link href="/events" prefetch={false} className="flex items-center gap-3 px-4 py-2 text-rose-200/85 hover:text-rose-100 hover:bg-rose-400/10 rounded-lg transition-all font-header font-bold text-xs">
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2Z" /></svg>
                            Eventos
                          </Link>
                          <Link href="/social" prefetch={false} className="flex items-center gap-3 px-4 py-2 text-violet-300 hover:text-violet-200 hover:bg-violet-400/10 rounded-lg transition-all font-header font-bold text-xs">
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.4 2.5 3.6 5.5 3.6 9S14.4 18.5 12 21c-2.4-2.5-3.6-5.5-3.6-9S9.6 5.5 12 3Z" /></svg>
                            VibeWave
                          </Link>
                          <button
                            type="button"
                            onClick={() => { setIsAccederOpen(false); setIsMissionsOpen(true); }}
                            className="w-full flex items-center gap-3 px-4 py-2 text-emerald-300 hover:text-emerald-200 hover:bg-emerald-400/10 rounded-lg transition-all font-header font-bold text-xs"
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="m8.5 12 2.4 2.4 4.6-5" /></svg>
                            {dict.menu.missions}
                            {pendingMissions > 0 && (
                              <span className="ml-auto grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[9px] font-black leading-none text-white">
                                {pendingMissions > 99 ? '99+' : pendingMissions}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setIsAccederOpen(false); setIsInventoryOpen(true); }}
                            className="w-full flex items-center gap-3 px-4 py-2 text-violet-300 hover:text-violet-200 hover:bg-violet-400/10 rounded-lg transition-all font-header font-bold text-xs"
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16v13H4z" /><path d="M8 7V4h8v3" /><path d="M9 12h6" /></svg>
                            {dict.menu.inventory}
                          </button>
                          <button
                            type="button"
                            onClick={() => { setIsAccederOpen(false); setIsAchievementsOpen(true); }}
                            className="w-full flex items-center gap-3 px-4 py-2 text-amber-300 hover:text-amber-200 hover:bg-amber-400/10 rounded-lg transition-all font-header font-bold text-xs"
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" /><path d="M8 6H5v2a3 3 0 0 0 3 3M16 6h3v2a3 3 0 0 1-3 3M12 13v4M8 20h8M10 17h4" /></svg>
                            Logros
                            {pendingAchievements > 0 && (
                              <span className="ml-auto grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[9px] font-black leading-none text-white">
                                {pendingAchievements > 99 ? '99+' : pendingAchievements}
                              </span>
                            )}
                          </button>
                          <div className="rounded-xl border border-white/5 bg-black/20 p-2.5">
                            <p className="mb-1.5 flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.2em] text-white/35">
                              <Icon name="signal" size={11} /> Cambio rápido de estado
                            </p>
                            <div className="grid grid-cols-3 gap-1.5">
                              {([
                                { id: 'active' as const, label: 'Activo', icon: 'check', className: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300' },
                                { id: 'dnd' as const, label: 'No molestar', icon: 'pause', className: 'border-red-400/40 bg-red-400/10 text-red-300' },
                                { id: 'offline' as const, label: 'Offline', icon: 'wifi', className: 'border-white/20 bg-white/5 text-white/55' },
                              ]).map((option) => (
                                <button
                                  key={option.id}
                                  type="button"
                                  disabled={presenceBusy}
                                  onClick={() => void savePresenceStatus(option.id)}
                                  className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[7px] font-black uppercase tracking-widest transition disabled:opacity-40 ${presenceStatus === option.id ? option.className : 'border-white/10 bg-white/[0.03] text-white/40 hover:text-white'}`}
                                >
                                  <Icon name={option.icon} size={10} /> {option.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <Link href="/settings" prefetch={false} className="flex items-center gap-3 px-4 py-2 text-sky-300 hover:text-sky-200 hover:bg-sky-400/10 rounded-lg transition-all font-header font-bold text-xs">
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H2v-4h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L3.4 7 6.2 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V3h4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4h-.2a1.7 1.7 0 0 0-1.6 1Z" /></svg>
                            {dict.menu.settings}
                          </Link>
                          <button
                            type="button"
                            onClick={() => setIsPrefsOpen(true)}
                            className="w-full flex items-center gap-3 px-4 py-2 text-emerald-300 hover:text-emerald-200 hover:bg-emerald-400/10 rounded-lg transition-all font-header font-bold text-xs"
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><circle cx="8.5" cy="9" r="1.2" fill="currentColor" /><circle cx="12" cy="9" r="1.2" fill="currentColor" /><circle cx="15.5" cy="9" r="1.2" fill="currentColor" /><path d="M12 21a2 2 0 0 1-1.6-3.2c.4-.5 1-.8 1.6-.8h1a2.5 2.5 0 0 0 0-5h-1" /></svg>
                            {dict.menu.localPreferences}
                          </button>
                          <button
                            onClick={() => {
                              toast(`[SISTEMA]: ${dict.system.sessionClosed}`, 'success');
                              void performLogout(supabase);
                            }}
                            className="w-full flex items-center gap-3 px-4 py-2 text-red-400 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all font-header font-bold text-xs"
                          >
                            {I.login} {dict.menu.logout}
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 border-b border-white/5">
                          <Link href="/login"
                            className="flex flex-col items-center gap-2 p-5 text-white font-header font-bold text-sm bg-gradient-to-br from-neon-green/30 to-neon-green/5 border-r border-white/10 hover:from-neon-green/50 transition-all cursor-pointer group shadow-[inset_0_0_20px_rgba(0,255,136,0.1)] hover:shadow-[inset_0_0_30px_rgba(0,255,136,0.3)]"
                          >
                            <span className="w-10 h-10 rounded-full bg-neon-green/20 border border-neon-green/50 flex items-center justify-center group-hover:shadow-[0_0_15px_rgba(0,255,136,0.8)] group-hover:bg-neon-green/40 transition-all text-neon-green group-hover:text-white">
                              {I.login}
                            </span>
                            <span className="text-neon-green group-hover:text-white drop-shadow-[0_0_8px_rgba(0,255,136,0.8)]">{dict.menu.signIn}</span>
                          </Link>
                          <Link href="/register"
                            className="flex flex-col items-center gap-2 p-5 text-white font-header font-bold text-sm bg-gradient-to-bl from-neon-pink/30 to-neon-pink/5 hover:from-neon-pink/50 transition-all cursor-pointer group shadow-[inset_0_0_20px_rgba(255,51,204,0.1)] hover:shadow-[inset_0_0_30px_rgba(255,51,204,0.3)]"
                          >
                            <span className="w-10 h-10 rounded-full bg-neon-pink/20 border border-neon-pink/50 flex items-center justify-center group-hover:shadow-[0_0_15px_rgba(255,51,204,0.8)] group-hover:bg-neon-pink/40 transition-all text-neon-pink group-hover:text-white">
                              {I.register}
                            </span>
                            <span className="text-neon-pink group-hover:text-white drop-shadow-[0_0_8px_rgba(255,51,204,0.8)]">{dict.menu.signUp}</span>
                          </Link>
                        </div>
                      )}

                      {/* Preferencias integradas en la lista del menú */}
                      {!user && (
                        <div className="p-2 pt-0">
                          <button
                            type="button"
                            onClick={() => setIsPrefsOpen(true)}
                            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-[10px] font-header font-bold text-white/70 border border-white/10 bg-white/5 hover:border-neon-cyan/50 hover:text-neon-cyan transition-all active:scale-95 cursor-pointer"
                          >
                            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><circle cx="8.5" cy="9" r="1.2" fill="currentColor" /><circle cx="12" cy="9" r="1.2" fill="currentColor" /><circle cx="15.5" cy="9" r="1.2" fill="currentColor" /><path d="M12 21a2 2 0 0 1-1.6-3.2c.4-.5 1-.8 1.6-.8h1a2.5 2.5 0 0 0 0-5h-1" /></svg>
                            {dict.menu.localPreferences}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Modal centrado de preferencias (Radix), con X de cierre */}
                <PreferencesModal open={isPrefsOpen} onOpenChange={setIsPrefsOpen} title={dict.prefs.title}>
                  <PreferencesPanel />
                </PreferencesModal>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width Search Bar */}
        {isSearchOpen && (
          <div ref={searchRef} className="border-t border-white/5 bg-[#070710]/98 backdrop-blur-2xl">
            <div className="max-w-screen-xl mx-auto px-4 py-3">
              <SiteSearch
                autoFocus
                pages={ALL_PAGES.map((p) => ({
                  href: p.href,
                  label: p.name,
                  category: 'Páginas',
                  keywords: p.keywords,
                }))}
                categories={['Páginas']}
                searchUsers={searchUsers}
                placeholder={dict.nav.search}
                pagesLabel="Páginas"
                emptyLabel={fill(dict.search.noResults, { query })}
              />
            </div>
          </div>
        )}
      {/* Aviso de sanciones */}
      <SanctionNotice
        supabase={supabase}
        site="muzicmania"
        siteName="MuzicMania"
        profileUrl={(u) => '/profile/@' + encodeURIComponent(u)}
      />
      </nav>

      {/* Slide-Right Contextual Menu (Sidebar) Fix: Fixed positioning to avoid clipping */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-[100] pointer-events-none">
          {/* Main Menu Container - offset by header height (60px) */}
          <div className="absolute top-[60px] right-0 w-[20rem] max-w-[92vw] h-[calc(100dvh-60px)] bg-[#05050a]/95 backdrop-blur-3xl shadow-[-20px_0_50px_rgba(0,0,0,0.5)] flex flex-col pointer-events-auto animate-slide-right-fade">
            {/* Animated left divider to match header */}
            <div className="absolute left-0 top-0 w-[1px] h-full bg-gradient-to-b from-transparent via-neon-cyan/50 to-transparent shadow-[0_0_15px_rgba(0,212,255,0.5)] z-10" />
            
            {/* Header: Theme Toggle | MAIN MENU | Language Selector */}
            <div className="flex items-center justify-between px-5 pt-8 pb-6 border-b border-white/5 shrink-0">
              
              {/* Dark/Light Toggle (Yellow/Black or White/Black) Filled Icons */}
              <button
                onClick={applyThemeChange}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 cursor-pointer shadow-md border group ${
                  darkMode ? 'bg-white border-gray-100 hover:scale-110' : 'bg-yellow-400 border-yellow-500 hover:scale-110'
                }`}
                title={dict.common[darkMode ? 'lightMode' : 'darkMode']}
              >
                {darkMode ? (
                  <svg className="w-5 h-5 text-black transition-transform duration-500 group-hover:rotate-12" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-black transition-transform duration-500 group-hover:rotate-90" viewBox="0 0 24 24" fill="currentColor" stroke="black" strokeWidth={1}>
                    <circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M4.22 4.22l2.12 2.12m11.32 11.32l2.12 2.12M1 12h3m16 0h3M4.22 19.78l2.12-2.12M19.78 4.22l-2.12 2.12" strokeLinecap="round"/>
                  </svg>
                )}
              </button>

              <h2 className="text-neon-cyan text-base font-header font-black tracking-widest drop-shadow-[0_0_8px_rgba(0,212,255,0.8)]">
                {sidebarView === 'main' ? dict.menu.mainMenu.toUpperCase() : dict.menu.languages.toUpperCase()}
              </h2>

              {/* Language Selector (Toggles Sidebar View) with Unique SVG Icon */}
              <button
                onClick={() => setSidebarView(sidebarView === 'main' ? 'lang' : 'main')}
                className="group flex items-center gap-3 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full transition-all duration-300 shadow-lg"
                title={dict.common.changeLanguage}
              >
                <svg className={`w-5 h-5 transition-transform duration-500 ${sidebarView === 'lang' ? 'rotate-90 text-neon-cyan' : 'group-hover:rotate-12 text-white/70'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                </svg>
                <div className="w-6 h-6 rounded-full overflow-hidden border border-white/20 shadow-[0_0_10px_rgba(255,255,255,0.1)] shrink-0 transition-transform duration-300 group-hover:scale-110">
                  {(LANGUAGE_OPTIONS.find(l => l.code === lang) || LANGUAGE_OPTIONS.find(l => l.code === 'en-us'))?.flag}
                </div>
              </button>
            </div>

            {/* Content Area */}
            <div className="flex-1 overflow-y-auto px-5 py-6 space-y-1">
              {sidebarView === 'main' ? (
                <div className="animate-fade-in-up">
                  {/* Main Navigation Section */}
                  <div className="mb-4">
                    <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{dict.menu.navigation}</p>
                     {MAIN_NAV_LINKS.filter(l => !(isDesktopApp && l.href === '/download')).map((link) => {
                      if (link.href === '/premium' && !isPremiumUser) {
                        return (
                          <Link key={link.name} href={user ? '/premium' : '/login?next=/premium'} onClick={() => setIsMenuOpen(false)}
                            className="mb-1 flex items-center gap-4 rounded-2xl border border-fuchsia-300/40 bg-gradient-to-r from-amber-300/15 via-fuchsia-400/15 to-purple-500/15 px-4 py-3 font-header text-[14px] font-black uppercase tracking-widest text-fuchsia-100 active:scale-95"
                          >
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-fuchsia-200">{link.icon}</span>
                            {user ? 'Obtén premium' : 'Accede para premium'}
                          </Link>
                        );
                      }
                      const active = isActive(link.href);
                      const isPlay = link.href === '/play';
                      return (
                        <Link key={link.name} href={link.href} onClick={() => setIsMenuOpen(false)}
                          className={`flex justify-start items-center px-4 py-3 rounded-2xl transition-all font-header font-bold text-[15px] group mb-1 active:scale-95 border ${
                            active
                              ? (isPlay ? 'border-green-500 bg-green-500/20 shadow-[0_0_15px_rgba(34,197,94,0.6)] text-white animate-pulse' : 'border-neon-blue bg-neon-blue/20 shadow-[0_0_15px_rgba(0,212,255,0.3)] text-neon-blue hover:text-white')
                              : (isPlay ? 'border-transparent text-white hover:border-green-500 hover:bg-green-500/15 hover:text-white hover:shadow-[0_0_20px_rgba(34,197,94,0.5)]' : 'border-transparent text-gray-300 hover:text-neon-cyan hover:bg-white/5 hover:border-white/10')
                          }`}
                        >
                          <div className="flex items-center gap-4">
                            <span className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                              isPlay
                                ? (active ? 'bg-black/20 text-white' : 'bg-black/40 text-gray-300 group-hover:bg-black/20 group-hover:text-white')
                                : (active ? 'bg-neon-cyan/20 text-neon-cyan shadow-[0_0_10px_rgba(0,212,255,0.3)]' : 'bg-black/40 text-gray-500 group-hover:text-neon-cyan group-hover:bg-neon-blue/10')
                            }`}>{link.icon}</span>
                            <span>{link.name}</span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>

                  {/* Information & Support Section */}
                  <div className="mb-4">
                    <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{dict.menu.infoSupport}</p>
                    {INFO_LINKS.map((link) => (
                      <Link key={link.name} href={link.href} prefetch={false} onClick={() => setIsMenuOpen(false)}
                        className={`flex justify-start items-center px-4 py-3 rounded-2xl transition-all font-header font-bold text-[14px] group mb-1 active:scale-95 ${isActive(link.href) ? 'bg-neon-blue/10 border border-neon-blue/30 text-neon-cyan shadow-[inset_0_0_15px_rgba(0,212,255,0.1)] hover:text-white' : 'border border-transparent text-white hover:text-neon-cyan hover:bg-neon-blue/5 hover:border-neon-blue/20'}`}
                      >
                         <div className="flex items-center gap-4">
                          <span className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${isActive(link.href) ? 'bg-neon-cyan/20 text-neon-cyan shadow-[0_0_10px_rgba(0,212,255,0.3)]' : 'bg-black/40 text-white/60 group-hover:text-neon-cyan group-hover:bg-neon-blue/10'}`}>{link.icon}</span>
                          <span className="truncate text-white group-hover:text-neon-cyan transition-colors">{link.name}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                  
                  <div className="h-px bg-white/10 my-4" />
                  <div className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-3">{dict.menu.account}</div>
                  {user ? (
                    <div className="mt-2 grid gap-2">
                      <Link href="/profile" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-center gap-2 rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 py-3 font-header text-xs font-bold text-neon-cyan hover:bg-neon-cyan/20">
                        {I.user} {dict.menu.myProfile}
                      </Link>
                      <Link href="/settings" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3 font-header text-xs font-bold text-white/75 hover:bg-white/10">
                        {I.user} {dict.menu.settings}
                      </Link>
                      <button type="button" onClick={() => { setIsMenuOpen(false); void performLogout(supabase); }} className="flex items-center justify-center gap-2 rounded-xl border border-neon-pink/30 bg-neon-pink/10 py-3 font-header text-xs font-bold text-neon-pink hover:bg-neon-pink/20">
                        {I.login} {dict.menu.logout}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <Link href="/login" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-center gap-2 py-3 bg-neon-green/10 border border-neon-green/30 text-neon-green rounded-xl font-header font-bold cursor-pointer hover:bg-neon-green/20 text-xs shadow-[0_4px_15px_rgba(0,255,136,0.1)]">
                        {I.login} {dict.menu.signIn}
                      </Link>
                      <Link href="/register" onClick={() => setIsMenuOpen(false)} className="flex items-center justify-center gap-2 py-3 bg-neon-pink/10 border border-neon-pink/30 text-neon-pink rounded-xl font-header font-bold cursor-pointer hover:bg-neon-pink/20 text-xs shadow-[0_4px_15px_rgba(255,51,204,0.1)]">
                        {I.register} {dict.menu.signUp}
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-1 animate-fade-in-up pb-10">
                  {LANGUAGE_OPTIONS.filter((l) => isLangAvailable(l.code)).map((l) => {
                    const unavailable = !isLangAvailable(l.code);
                    return (
                    <button
                      key={l.code}
                      onClick={() => {
                        if (unavailable) {
                          toast(`[SISTEMA]: ${fill(dict.prefs.unavailable, { label: l.label })}`, 'error');
                          return;
                        }
                        applyLangChange(l.code, l.label);
                        setSidebarView('main');
                        setIsMenuOpen(false);
                      }}
                      className={`flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-header font-bold transition-all group ${
                        lang === l.code ? 'bg-neon-blue/20 text-neon-cyan border border-neon-blue/30' : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
                      } ${unavailable ? 'opacity-40 grayscale cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className="shrink-0 transition-transform duration-300 group-hover:scale-110 shadow-lg ring-1 ring-white/10 rounded-full">
                        {l.flag}
                      </div>
                      <span className="flex-1 text-left">{l.label}</span>
                      {unavailable && (
                        <span className="text-[7px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded bg-neon-pink/20 text-neon-pink shrink-0">{dict.menu.beta}</span>
                      )}
                      {lang === l.code && !unavailable && (
                        <svg className="w-4 h-4 text-neon-cyan animate-bounce-in" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                          <path d="M20 6L9 17l-5-5"/>
                        </svg>
                      )}
                    </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <MissionsModal open={isMissionsOpen} onClose={() => setIsMissionsOpen(false)} />
      <InventoryModal open={isInventoryOpen} onClose={() => setIsInventoryOpen(false)} userId={user?.id ?? null} />
      <AchievementsModal open={isAchievementsOpen} onClose={() => setIsAchievementsOpen(false)} userId={user?.id ?? null} />
      <StreakDoubleModal userId={user?.id ?? null} />
    </>
  );
};

const Navbar = () => {
  return (
    <React.Suspense fallback={<div className="h-20 bg-black/50 animate-pulse" />}>
      <NavbarContent />
    </React.Suspense>
  );
};

export default Navbar;
