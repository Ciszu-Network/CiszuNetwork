'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useZoomStatus, publishHeaderMode, useToast, LANGUAGE_OPTIONS, isLangAvailable, LANG_BLOCKED_MESSAGE, SanctionNotice, PresenceBadge, ProfileAvatar } from '@ciszu/ui';
import CdnImage from '@/components/shared/CdnImage';
import { NAV_MAIN, SOCIALS, I, ALL_PAGES, SEARCH_INDEX, type NavGroup, type NavItem } from '@/config/navigation';
import { useAppStore } from '@/store';
import { supabase } from '@/config/supabase';
import AuthMenu, { GuestIcon } from '@/components/auth/AuthMenu';
import { getGuestName } from '@/lib/guest';
import { navLabel, t, type Dict } from '@/lib/i18n';
import { useI18n } from '@/components/providers/I18nProvider';
import { SiteSearch } from '@ciszu/ui';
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

const UserIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[20px] h-[20px]" fill="none" stroke="currentColor" strokeWidth={2}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
);

const SignOutIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const MoonIcon = () => (
  <svg className="w-5 h-5 text-black transition-transform duration-500 group-hover:rotate-12" viewBox="0 0 24 24" fill="currentColor">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
  </svg>
);

const SunIcon = () => (
  <svg className="w-6 h-6 text-black transition-transform duration-500 group-hover:rotate-90" viewBox="0 0 24 24" fill="currentColor" stroke="black" strokeWidth={1}>
    <circle cx="12" cy="12" r="4"/>
    <path d="M12 1v3m0 16v3M4.22 4.22l2.12 2.12m11.32 11.32l2.12 2.12M1 12h3m16 0h3M4.22 19.78l2.12-2.12M19.78 4.22l-2.12 2.12" strokeLinecap="round"/>
  </svg>
);

// LANGS: lista canónica compartida (@ciszu/ui). Los 4 idiomas de producción
// (es-latam, es-es, en-us, en-uk) son INDIVIDUALES entre sí; el resto está
// bloqueado (atenuado + toast de error al hacer click).

/** Nombre de cada grupo del header → clave de `dict.nav.groups`. */
const GROUP_LABEL_KEYS: Record<string, keyof Dict['nav']['groups']> = {
  Projects: 'projects',
  Information: 'information',
  Music: 'music',
  Socials: 'socials',
};

const searchCategoryOf = (href: string): string => {
  if (['/portfolio', '/projects', '/services', '/muzicmania', '/ciszubot', '/ciszukoantony', '/courses', '/downloads'].includes(href)) return 'Portfolio';
  if (['/about', '/team', '/information', '/credits', '/contact'].includes(href)) return 'Información';
  if (['/rules', '/terms', '/privacy', '/policy', '/license', '/guidelines'].includes(href)) return 'Legal';
  return 'General';
};

export default function Navbar() {
  const pathname = usePathname();
  // El SSR pinta la base es-latam; el provider resuelve la cookie en cliente.
  const { lang, dict } = useI18n();
  const pageLabel = (href: string) => navLabel(dict, href);
  /** Etiqueta de un enlace de menú: traduce las rutas internas y conserva el
   *  nombre declarado en las externas (navLabel devuelve el propio href). */
  const itemLabel = (item: NavItem) => {
    const translated = pageLabel(item.href);
    return translated.startsWith('/') || translated.startsWith('http') ? item.name : translated;
  };
  const groupTitle = (name: string) => dict.nav.groups[GROUP_LABEL_KEYS[name] ?? 'projects'];
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const { toast } = useToast();
  const [accOpen, setAccOpen] = useState(false);
  const [isNavigating, setIsNavigating] = useState(false);
  const { isMenuOpen, setIsMenuOpen, theme, setTheme, setLanguage, sidebarView, setSidebarView, searchQuery, setSearchQuery, user } = useAppStore();
  const firstRender = useRef(true);
  const searchRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchToggleRef = useRef<HTMLButtonElement>(null);
  const groupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const accRef = useRef<HTMLDivElement>(null);
  const [guestName, setGuestName] = useState('');

  useEffect(() => {
    setGuestName(getGuestName());
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const zoom = useZoomStatus();
  const isZoomWarning = !zoom.dismissed && zoom.status !== 'normal';

  const floating = scrolled && !searchOpen && !isMenuOpen && !isZoomWarning;

  const prevHeaderMode = useRef<'island' | 'full' | null>(null);
  useEffect(() => {
    const mode = floating ? 'island' : 'full';
    if (prevHeaderMode.current !== mode) {
      prevHeaderMode.current = mode;
      publishHeaderMode(mode);
    }
  }, [floating]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      setIsMenuOpen(false); setSearchOpen(false); setOpenGroup(null); setAccOpen(false);
      return;
    }
    setIsMenuOpen(false); setSearchOpen(false); setOpenGroup(null); setAccOpen(false); setSidebarView('main');
    setIsNavigating(false);
  }, [pathname]);

  // Global click interceptor: show green loader when navigating between internal pages
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement).closest('a');
      if (
        target?.href &&
        target.href.startsWith(window.location.origin) &&
        !target.href.includes('#') &&
        target.target !== '_blank'
      ) {
        const targetUrl = new URL(target.href);
        if (targetUrl.pathname !== pathname) {
          setIsNavigating(true);
        }
      }
    };
    document.addEventListener('click', handleClick);
    return () => document.removeEventListener('click', handleClick);
  }, [pathname]);

  useEffect(() => {
    if (searchOpen && inputRef.current) inputRef.current.focus();
  }, [searchOpen]);

  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
  }, [theme]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const t = e.target as Node;
      // No cerrar los dropdowns cuando el click ocurre dentro de un diálogo
      // (p.ej. el PreferencesModal de Radix, que es un portal fuera del navbar).
      const inDialog = !!(t as HTMLElement)?.closest?.('[role="dialog"]');
      if (inDialog) return;
      if (!(t as HTMLElement)?.closest?.('[data-nav-group]')) setOpenGroup(null);
      if (accRef.current && !accRef.current.contains(t)) setAccOpen(false);
      if (searchRef.current && searchToggleRef.current &&
          !searchRef.current.contains(t) && !searchToggleRef.current.contains(t)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    toast(next === 'dark' ? dict.common.darkEnabled : dict.common.lightEnabled, 'info');
  };

  const closeSearch = () => { setSearchOpen(false); setSearchQuery(''); };

  const isActive = (href: string) => pathname === href;

  const q = searchQuery.trim().toLowerCase();
  const suggestions = q.length > 0
    ? SEARCH_INDEX.filter(p =>
        p.title.toLowerCase().includes(q) ||
        p.href.toLowerCase().includes(q) ||
        p.keywords.some(k => k.toLowerCase().includes(q))).slice(0, 6)
    : [];

  const pageIcon = (href: string) => ALL_PAGES.find(p => p.href === href)?.icon;

  // Los 4 idiomas son individuales: lang del provider ya es el código canónico.
  const currentLangCode = lang;

  const handleLangSelect = (code: string) => {
    if (!isLangAvailable(code)) {
      toast(LANG_BLOCKED_MESSAGE, 'error');
      return;
    }
    if (code !== lang) {
      toast(t(dict.nav.languageChanged, { lang: LANGUAGE_OPTIONS.find((l) => l.code === code)?.label ?? code }), 'info');
      setLanguage(code as any);
    }
  };

  // Pill nav: reveal label only on hover/active (muzicmania/ciszubot pattern)
  const navLinkCls = (href: string) => {
    const active = isActive(href);
    return `relative group flex items-center justify-center px-3 py-1.5 rounded-lg font-header font-bold text-sm transition-all duration-300 cursor-pointer border hover:-translate-y-0.5 active:scale-95 ${
      active
        ? 'border-neon-blue bg-neon-blue/20 shadow-[0_0_15px_rgba(61,106,223,0.4)] text-neon-blue hover:text-white'
        : 'border-transparent text-white hover:border-neon-blue hover:bg-neon-blue/15 hover:text-neon-blue hover:shadow-[0_0_10px_rgba(61,106,223,0.25)]'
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
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (!searchOpen) { setIsMenuOpen(false); setAccOpen(false); }
    setSearchOpen(v => !v);
  };

  const toggleAcceder = (e?: React.MouseEvent) => {
    if (e) { e.preventDefault(); e.stopPropagation(); }
    if (!accOpen) { setSearchOpen(false); setIsMenuOpen(false); }
    setAccOpen(v => !v);
  };

  const hoverOpenGroup = (name: string) => {
    if (groupTimer.current) clearTimeout(groupTimer.current);
    setOpenGroup(name);
  };

  const hoverCloseGroup = () => {
    groupTimer.current = setTimeout(() => setOpenGroup(null), 180);
  };

  const accountLabel = user ? (user.display_name || user.username) : guestName;

  return (
    <>
      {/* Global navigation loader — green when navigating between pages */}
      <div
        className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[60] flex items-center justify-center p-4 rounded-full bg-black/90 border backdrop-blur-md shadow-[0_0_20px_rgba(52,211,153,0.3)] transition-all duration-300 ${
          isNavigating
            ? 'translate-y-0 opacity-100 border-emerald-400/60 text-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.4)]'
            : 'translate-y-10 opacity-0 pointer-events-none border-neon-blue/50 text-neon-blue'
        }`}
      >
        <svg
          className="w-8 h-8 animate-pulse text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.8)]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path d="M13 5l7 7-7 7M5 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <nav className={`fixed z-50 transition-all duration-500 ease-out ${
          floating
            ? 'top-3 inset-x-3 rounded-2xl bg-black/60 backdrop-blur-2xl border border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.6)]'
            : `top-0 left-0 w-full ${scrolled ? 'bg-black/92 backdrop-blur-2xl border-b border-white/10' : 'bg-transparent'} ${isZoomWarning ? 'mt-8' : 'mt-0'}`
        }`}>

        {/* Animated gradient separator under the header */}
        <div className={`${floating ? 'hidden' : ''} absolute bottom-0 left-0 w-full h-[2px] animate-gradient-x bg-[length:200%_auto] bg-gradient-to-r from-neon-blue via-neon-purple to-neon-blue shadow-[0_0_10px_rgba(61,106,223,0.3)]`} />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={`flex items-center justify-between ${floating ? 'h-14' : 'h-16'} gap-3`}>
            <Link href="/" className="hidden lg:flex items-center gap-2 group shrink-0 active:scale-95 transition-all duration-300">
              <CdnImage
                src="projects/ciszukoantony/content/logos/images/outline/isotype/gradient/color/ciszuko_logo_isotipo_outline_degradado_zwhite_ccolor.png"
                alt="Ciszuko" width={28} height={25}
                data-logo-white="true"
                className="drop-shadow-brand group-hover:drop-shadow-[0_0_15px_rgba(61,106,223,0.8)] transition-all duration-300"
              />
              <CdnImage
                src="projects/ciszukoantony/content/logos/images/outline/logotype/gradient/color/ciszuko_logotipo_outline_degradado_color_full.png"
                alt={dict.nav.founderName} width={120} height={28}
                className="hidden sm:block group-hover:drop-shadow-[0_0_15px_rgba(61,106,223,0.8)] transition-all duration-300"
              />
              <CdnImage
                src="projects/ciszukoantony/content/logos/images/samples/circle/circle_1_yt.png"
                alt={dict.nav.youtubeAlt} width={34} height={34}
                className="hidden sm:block rounded-full ring-2 ring-brand/40 shadow-[0_0_15px_rgba(167,139,250,0.35)] shrink-0"
              />
            </Link>

            <div className="hidden lg:block w-px h-7 bg-gradient-to-b from-transparent via-white/20 to-transparent mx-1 shrink-0" />

            <div className="hidden lg:flex items-center gap-1 flex-1 overflow-visible min-w-0">
               {NAV_MAIN.map((item) => {
                 if ('items' in item) {
                   const group = item as NavGroup;
                   const isOpen = openGroup === group.name;
                   const groupActive = group.items.some((sub) => isActive(sub.href));
                   const activeItem = group.items.find((sub) => isActive(sub.href));
                   const groupHref = activeItem?.href ?? group.href ?? group.items[0].href;
                   const headerInner = (
                     <>
                       <span className="opacity-80 shrink-0">{group.icon}</span>
                       <span className={navLabelCls(groupHref)}>{groupTitle(group.name)}</span>
                       <span className={`opacity-70 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>{I.chevronDown}</span>
                     </>
                   );
                   const subCls = (active: boolean) =>
                     `flex items-center gap-3 px-4 py-2 text-sm font-header font-bold transition-all cursor-pointer ${
                       active ? 'text-neon-blue bg-neon-blue/5 hover:text-white' : 'text-white hover:text-neon-blue hover:bg-white/5'
                     }`;
                   return (
                     <div key={group.name} className="relative flex" data-nav-group={group.name}
                       onMouseEnter={() => hoverOpenGroup(group.name)}
                       onMouseLeave={hoverCloseGroup}>
                         {group.href ? (
                           <Link href={group.href} className={navLinkCls(groupHref)}>{headerInner}</Link>
                         ) : (
                           <button onClick={() => setOpenGroup(isOpen ? null : group.name)} className={navLinkCls(groupHref)}>
                             {headerInner}
                           </button>
                         )}
                       {isOpen && (
                         <div className="absolute top-full left-0 pt-2 w-56 z-50 animate-fade-in-down origin-top drop-shadow-[0_20px_30px_rgba(0,0,0,0.8)]">
                           <div className="bg-[#0a0a14]/98 backdrop-blur-2xl border border-white/10 rounded-xl py-2 shadow-2xl max-h-[70vh] overflow-y-auto">
                             <div className="px-4 py-2 text-xs font-black text-neon-blue/80 uppercase tracking-widest">{groupTitle(group.name)}</div>
                             <div className="h-px bg-white/10 mx-2" />
                             {group.items.map((sub) =>
                               sub
        .external ? (
                                 <a key={sub.href} href={sub.href} target="_blank" rel="noopener noreferrer"
                                   onClick={() => setOpenGroup(null)} className={subCls(false)}>
                                   <span className="opacity-70 w-4 h-4 shrink-0">{sub.icon}</span>{itemLabel(sub)}
                                 </a>
                               ) : (
                                 <Link key={sub.href} href={sub.href} prefetch={false} onClick={() => setOpenGroup(null)} className={subCls(isActive(sub.href))}>
                                   <span className="opacity-70 w-4 h-4 shrink-0">{sub.icon}</span>{itemLabel(sub)}
                                 </Link>
                               ),
                             )}
                           </div>
                         </div>
                       )}
                     </div>
                   );
                 }
                const link = item as NavItem;
                const active = isActive(link.href);
                const { name } = link;
                // hideCls por enlace (en la config) para no desbordar el header.
                const responsiveClass = active ? 'flex' : (link.hideCls ?? 'flex');
                return (
                  <Link key={link.href} href={link.href} className={`${navLinkCls(link.href)} ${responsiveClass}`}>
                    <span className="opacity-80 shrink-0">{link.icon}</span>
                    <span className={navLabelCls(link.href)}>{pageLabel(link.href)}</span>
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-2 ml-auto shrink-0 min-w-fit">
              {/* Search toggle */}
              <button ref={searchToggleRef} onClick={toggleSearch}
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition-all cursor-pointer shadow-sm active:scale-95 hover:shadow-[0_0_10px_rgba(61,106,223,0.25)] ${
                  searchOpen ? 'bg-neon-blue border-neon-blue text-white' : 'bg-white/5 border-white/20 text-white hover:border-neon-blue'
                }`}
                title="Search">
                {searchOpen ? I.close : I.search}
              </button>

              {/* Hamburger contextual toggle (always visible) */}
              <button onClick={() => { setSearchOpen(false); setAccOpen(false); setSidebarView('main'); setIsMenuOpen(!isMenuOpen); }}
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition-all cursor-pointer shadow-sm active:scale-95 hover:shadow-[0_0_10px_rgba(61,106,223,0.25)] ${
                  isMenuOpen ? 'bg-neon-blue border-neon-blue text-white' : 'bg-white/5 border-white/20 text-white hover:border-neon-blue'
                }`}
                title="Menu">
                {isMenuOpen ? I.close : I.menu}
              </button>

              {/* Account button + dropdown (CISZU ID auth + preferencias) */}
              <div className="relative" ref={accRef}>
                <button onClick={toggleAcceder}
                  className={`flex items-center gap-2 pl-2.5 pr-3 h-11 lg:h-10 rounded-full border transition-all cursor-pointer shadow-sm active:scale-95 hover:shadow-[0_0_15px_rgba(255,51,204,0.4)] ${
                    accOpen
                      ? 'bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink border-transparent text-white'
                      : 'bg-gradient-to-r from-neon-blue/20 via-[#6600ff]/20 to-neon-pink/20 border-white/20 text-white hover:border-neon-pink opacity-90 hover:opacity-100'
                  }`}
                  title={user ? `Account: ${accountLabel}` : `Guest: ${accountLabel}`}>
                  {user ? (
                    <span className="relative shrink-0">
                      {user.avatar_url ? (
                        <ProfileAvatar
                          src={user.avatar_url}
                          alt={user.display_name || user.username || ''}
                          className="w-6 h-6 rounded-full object-cover ring-2 ring-neon-blue/60 text-neon-blue"
                          fallback={<GuestIcon className="w-4 h-4" />}
                        />
                      ) : (
                        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-neon-blue to-[#6600ff] flex items-center justify-center text-white font-header font-black text-xs">
                          {(user.display_name || user.username || 'U').charAt(0).toUpperCase()}
                        </span>
                      )}
                      <PresenceBadge userId={user.id} website="ciszukoantony" size={11} className="absolute -bottom-0.5 -left-0.5" />
                    </span>
                  ) : (
                    <span className="text-white/80 shrink-0"><GuestIcon className="w-5 h-5" /></span>
                  )}
                  <span className="hidden min-[900px]:block max-w-[120px] truncate text-xs font-header font-bold">
                    {user ? (user.display_name || user.username) : (guestName || 'Guest')}
                  </span>
                </button>
                {accOpen && (
                  <div className="absolute right-0 top-full pt-3 w-72 max-w-[calc(100vw-2rem)] z-50 origin-top">
                    <AuthMenu onClose={() => setAccOpen(false)} />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Full-width search bar with suggestions grid */}
        {searchOpen && (
          <div ref={searchRef} className="border-t border-white/5 bg-[#070712]/95 backdrop-blur-2xl">
            <div className="max-w-3xl mx-auto px-4 py-3">
              <SiteSearch
                autoFocus
                pages={SEARCH_INDEX.map((p) => ({
                  href: p.href,
                  label: p.title,
                  category: searchCategoryOf(p.href),
                  keywords: p.keywords,
                }))}
                categories={['Portfolio', 'Información', 'Legal', 'General']}
                searchUsers={searchUsers}
                placeholder={dict.nav.search}
                pagesLabel="Páginas"
                emptyLabel={dict.nav.noResults + ' ' + searchQuery.trim()}
              />
            </div>
          </div>
        )}
      {/* Aviso de sanciones */}
      <SanctionNotice
        supabase={supabase}
        site="ciszukoantony"
        siteName="Ciszuko Antony"
        profileUrl={(u) => '/profile/@' + encodeURIComponent(u)}
      />
      </nav>

      {/* Slide-right contextual menu (sidebar) */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-[100] pointer-events-none">
          <div className="absolute top-[64px] right-0 w-[20rem] max-w-[92vw] h-[calc(100dvh-64px)] bg-[#05050a]/95 backdrop-blur-3xl shadow-[-20px_0_50px_rgba(0,0,0,0.5)] flex flex-col pointer-events-auto animate-slide-in-right">
            {/* Animated left divider to match the header */}
            <div className="absolute left-0 top-0 w-[1px] h-full bg-gradient-to-b from-transparent via-neon-blue/60 to-transparent shadow-[0_0_15px_rgba(61,106,223,0.5)] z-10" />

            {/* Header: Theme toggle | MENU | Language | Close */}
            <div className="flex items-center justify-between px-5 pt-6 pb-5 border-b border-white/5 shrink-0">
              <button onClick={toggleTheme}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 cursor-pointer shadow-md border group ${
                  theme === 'dark' ? 'bg-white border-gray-100 hover:scale-110' : 'bg-yellow-400 border-yellow-500 hover:scale-110'
                }`}
                title={dict.common[theme === 'dark' ? 'lightMode' : 'darkMode']}>
                {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
              </button>

              <h2 className="text-neon-blue text-base font-header font-black tracking-widest drop-shadow-[0_0_8px_rgba(61,106,223,0.8)]">
                {sidebarView === 'main' ? dict.nav.menu : dict.nav.languages}
              </h2>

              <button
                onClick={() => setSidebarView(sidebarView === 'main' ? 'lang' : 'main')}
                className="group flex items-center gap-3 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full transition-all duration-300 shadow-lg cursor-pointer"
                title={dict.common.changeLanguage}
              >
                <svg className={`w-5 h-5 transition-transform duration-500 ${sidebarView === 'lang' ? 'rotate-90 text-neon-blue' : 'group-hover:rotate-12 text-white/70'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10" />
                  <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
                <div className="w-6 h-6 rounded-full overflow-hidden border border-white/20 shadow-[0_0_10px_rgba(255,255,255,0.1)] shrink-0 transition-transform duration-300 group-hover:scale-110 [&>svg]:w-6 [&>svg]:h-6">
                  {(LANGUAGE_OPTIONS.find(l => l.code === currentLangCode) || LANGUAGE_OPTIONS[0]).flag}
                </div>
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-1">
              {sidebarView === 'main' ? (
                <>
              <div className="mb-4">
                <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{dict.nav.navigation}</p>
                {ALL_PAGES.map((link) => (
                  <Link key={link.href} href={link.href} onClick={() => setIsMenuOpen(false)}
                    className={`flex justify-start items-center px-4 py-3 rounded-2xl transition-all font-header font-bold text-[15px] group mb-1 active:scale-95 border ${
                      isActive(link.href)
                        ? 'border-neon-blue bg-neon-blue/20 shadow-[0_0_15px_rgba(61,106,223,0.3)] text-neon-blue hover:text-white'
                        : 'border-transparent text-gray-300 hover:text-neon-blue hover:bg-white/5 hover:border-white/10'
                    }`}>
                    <div className="flex items-center gap-4">
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                        isActive(link.href) ? 'bg-neon-cyan/20 text-neon-blue shadow-[0_0_10px_rgba(61,106,223,0.3)]' : 'bg-black/40 text-gray-500 group-hover:text-neon-blue group-hover:bg-neon-blue/10'
                      }`}>{link.icon}</span>
                      <span>{pageLabel(link.href)}</span>
                    </div>
                  </Link>
                ))}
              </div>

              <div className="h-px bg-white/10 my-4" />
              <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-3">{dict.nav.account}</p>
              {user ? (
                <>
                <Link href="/settings"
                  className="mb-2 w-full flex items-center justify-center gap-2 py-3 bg-white/5 border border-white/10 text-white/80 rounded-xl font-header font-bold hover:bg-white/10 hover:text-white text-xs transition-all">
                  {dict.nav.accountSettings}
                </Link>
                <button onClick={async () => { const { supabase } = await import('@/config/supabase'); await supabase.auth.signOut(); window.location.href = '/'; }}
                  className="w-full flex items-center justify-center gap-2 py-3 bg-neon-pink/10 border border-neon-pink/30 text-neon-pink rounded-xl font-header font-bold hover:bg-neon-pink/20 hover:text-white text-xs shadow-[0_4px_15px_rgba(255,51,204,0.1)] transition-all">
                  <SignOutIcon /> {dict.nav.signOut} ({user.display_name || user.username})
                </button>
                </>
              ) : (
                <Link href="/login"
                  className="w-full flex items-center justify-center gap-2 py-3 bg-neon-blue/10 border border-neon-blue/30 text-neon-blue rounded-xl font-header font-bold hover:bg-neon-blue/20 hover:text-white text-xs shadow-[0_4px_15px_rgba(61,106,223,0.1)] transition-all">
                  <UserIcon /> {dict.nav.getStarted}
                </Link>
              )}

              <div className="h-px bg-white/10 my-4" />
              <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-3">{dict.nav.social}</p>
              <div className="flex flex-wrap justify-center gap-3">
                {SOCIALS.slice(0, 8).map((s) => (
                  <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer"
                    className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-gray-400 hover:text-neon-blue hover:border-neon-blue/50 hover:shadow-[0_0_12px_rgba(61,106,223,0.4)] hover:scale-110 transition-all"
                    title={s.name}>
                    {s.icon}
                  </a>
                ))}
              </div>
              </>
              ) : (
                <div className="grid grid-cols-1 gap-1 animate-fade-in-up pb-10">
                  {LANGUAGE_OPTIONS.map((l) => {
                    const blocked = !isLangAvailable(l.code);
                    return (
                      <button
                        key={l.code}
                        onClick={() => handleLangSelect(l.code)}
                        className={`flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-header font-bold transition-all cursor-pointer group border ${
                          currentLangCode === l.code
                            ? 'bg-neon-blue/20 text-neon-blue border-neon-blue/30'
                            : blocked
                              ? 'text-gray-400 opacity-50 saturate-50 hover:opacity-90 hover:bg-white/5 border-transparent'
                              : 'text-gray-400 hover:text-white hover:bg-white/5 border-transparent'
                        }`}
                      >
                        <span className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-white/10 shrink-0 transition-transform duration-300 group-hover:scale-110 [&>svg]:w-6 [&>svg]:h-6">
                          {l.flag}
                        </span>
                        <span className="flex-1 text-left">{l.label}</span>
                        {blocked && (
                          <span className="text-[9px] font-black uppercase tracking-widest text-white/30 bg-white/5 border border-white/10 rounded-full px-2 py-0.5 shrink-0">
                            {dict.nav.unavailable}
                          </span>
                        )}
                        {currentLangCode === l.code && (
                          <svg className="w-4 h-4 text-neon-blue" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}>
                            <path d="M20 6L9 17l-5-5" />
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
    </>
  );
}
