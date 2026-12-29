'use client';

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Icon, useZoomStatus, publishHeaderMode, useToast, LANGUAGE_OPTIONS, isLangAvailable, getLangLabel, LANG_BLOCKED_MESSAGE, markVoluntaryReload, SeasonLogo, SeasonDivider, useSeason } from '@ciszu/ui'
import { Menu, X, Search, ChevronDown } from 'lucide-react'
import { useAppStore, type AppUser } from '@/store';

type TimeoutRef = React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
import { supabase } from '@/config/supabase';
import { getGuestName, getGuestId } from '@/lib/guest';
import { applySiteLang, getDict } from '@/lib/i18n';
import { syncPreferencesToProfile, updatePreferences, loadPreferences } from '@/lib/preferences';
import PreferencesPanel from '@/components/layout/PreferencesPanel';
import { PreferencesModal, SanctionNotice, PresenceBadge, ProfileAvatar } from '@ciszu/ui';
import type { Dict, Lang } from '@/lib/i18n';
import { useClientI18n } from '@/hooks/useClientI18n';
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

// Header = solo lo esencial. TODO lo demás se indexa en el desplegable
// "Information" (un único punto de entrada) para no duplicar enlaces en el
// header ni desbordar el ancho disponible a zoom 100%.
// Navegación primaria del header: producto + secciones vivas del sitio.
// Estadísticas vive dentro de "Information" para aligerar el header; el resto
// del desplegable queda para lo institucional (about, team, help, faq,
// contacto, soporte, documentación y legal).
const NAV_PAGES: { href: string; key: keyof Dict['nav']; icon: string }[] = [
  { href: '/', key: 'home', icon: 'home' },
  { href: '/commands', key: 'commands', icon: 'gamepad' },
  { href: '/explore', key: 'explore', icon: 'globe' },
  { href: '/changelog', key: 'changelog', icon: 'history' },
  { href: '/reviews', key: 'reviews', icon: 'star' },
  { href: '/downloads', key: 'downloads', icon: 'download' },
  { href: '/feedback', key: 'feedback', icon: 'message' },
];

// Cada enlace de Information usa un icono descriptivo y distinto entre sí
// (sin info/info, help/help, file-text/file-text, lock/lock).
const INFO_PAGES: { href: string; key: keyof Dict['nav']; icon: string }[] = [
  { href: '/information', key: 'information', icon: 'info' },
  { href: '/stats', key: 'stats', icon: 'chart-bar' },
  { href: '/donate', key: 'donate', icon: 'heart' },
  { href: '/documentation', key: 'documentation', icon: 'file-text' },
  { href: '/help', key: 'help', icon: 'help' },
  { href: '/faq', key: 'faq', icon: 'circle-question' },
  { href: '/support', key: 'support', icon: 'life-ring' },
  { href: '/contact', key: 'contact', icon: 'mail' },
  { href: '/about', key: 'about', icon: 'flag' },
  { href: '/team', key: 'team', icon: 'users' },
  { href: '/credits', key: 'credits', icon: 'medal' },
  { href: '/guidelines', key: 'guidelines', icon: 'policies' },
  { href: '/rules', key: 'rules', icon: 'shield' },
  { href: '/license', key: 'license', icon: 'certificates' },
  { href: '/policy', key: 'policy', icon: 'lock' },
  { href: '/privacy', key: 'privacidad', icon: 'eye-off' },
  { href: '/terms', key: 'terminos', icon: 'terms' },
];


// Clases responsive por índice de NAV_PAGES: el link activo siempre visible; el
// resto aparece progresivamente. El desplegable Information NUNCA se oculta
// (es el índice del sitio). Los enlaces ocultos siguen en el menú lateral y la
// búsqueda global.
const NAV_HIDE_CLS: string[] = [
  'flex',
  'flex',
  'hidden min-[860px]:flex',
  'hidden min-[960px]:flex',
  'hidden min-[1060px]:flex',
  'hidden min-[1160px]:flex',
  'hidden min-[1260px]:flex',
];

const searchCategoryOf = (href: string): string => {
  if (['/commands', '/stats', '/changelog', '/invite', '/explore', '/downloads', '/dashboard'].includes(href)) return 'Bot';
  if (['/support', '/contact', '/feedback', '/faq', '/help', '/forum'].includes(href)) return 'Soporte';
  if (['/rules', '/terms', '/privacy', '/policy', '/license', '/guidelines'].includes(href)) return 'Legal';
  return 'Información';
};

const SEARCH_PAGES: { href: string; labelKey: string; icon: string; keywords: string[] }[] = [
  { href: '/', labelKey: 'home', icon: 'home', keywords: ['inicio', 'home', 'main'] },
  { href: '/commands', labelKey: 'commands', icon: 'gamepad', keywords: ['comandos', 'commands', 'bot', 'slash'] },
  { href: '/stats', labelKey: 'stats', icon: 'chart-bar', keywords: ['estadisticas', 'stats', 'uptime', 'online', 'status'] },
  { href: '/changelog', labelKey: 'changelog', icon: 'history', keywords: ['cambios', 'updates', 'actualizaciones', 'historial'] },
  { href: '/reviews', labelKey: 'reviews', icon: 'star', keywords: ['reseñas', 'reviews', 'opiniones', 'feedback'] },
  { href: '/forum', labelKey: 'forum', icon: 'comment', keywords: ['foro', 'forum', 'comunidad', 'community'] },
  { href: '/support', labelKey: 'support', icon: 'life-ring', keywords: ['soporte', 'support', 'ayuda', 'help'] },
  { href: '/contact', labelKey: 'contact', icon: 'mail', keywords: ['contacto', 'contact', 'email', 'mensaje'] },
  { href: '/downloads', labelKey: 'downloads', icon: 'download', keywords: ['descargas', 'downloads', 'app', 'exe'] },
  { href: '/feedback', labelKey: 'feedback', icon: 'message', keywords: ['feedback', 'reporte', 'report', 'problema'] },
  { href: '/donate', labelKey: 'donate', icon: 'heart', keywords: ['donar', 'donate', 'apoyo', 'support'] },
  { href: '/information', labelKey: 'information', icon: 'info', keywords: ['informacion', 'information', 'acerca', 'about'] },
  { href: '/documentation', labelKey: 'documentation', icon: 'file-text', keywords: ['documentacion', 'docs', 'documentation'] },
  { href: '/about', labelKey: 'about', icon: 'flag', keywords: ['about', 'sobre', 'nosotros'] },
  { href: '/team', labelKey: 'team', icon: 'users', keywords: ['equipo', 'team', 'staff'] },
  { href: '/help', labelKey: 'help', icon: 'help', keywords: ['ayuda', 'help', 'faq', 'preguntas'] },
  { href: '/faq', labelKey: 'faq', icon: 'circle-question', keywords: ['faq', 'preguntas', 'frecuentes'] },
  { href: '/dashboard', labelKey: 'dashboard', icon: 'server', keywords: ['panel', 'dashboard', 'config', 'admin'] },
  { href: '/invite', labelKey: 'invite', icon: 'discord', keywords: ['invitar', 'invite', 'añadir', 'add', 'discord', 'bot'] },
  { href: '/explore', labelKey: 'explore', icon: 'globe', keywords: ['explorar', 'explore', 'top.gg', 'topgg', 'disboard', 'listas', 'directorios'] },
  { href: '/credits', labelKey: 'credits', icon: 'medal', keywords: ['creditos', 'credits', 'autores', 'tecnologias', 'proyectos'] },
  { href: '/guidelines', labelKey: 'guidelines', icon: 'policies', keywords: ['lineamientos', 'guidelines', 'estandares', 'integracion'] },
  { href: '/rules', labelKey: 'rules', icon: 'shield', keywords: ['reglas', 'rules', 'convivencia', 'normas'] },
  { href: '/license', labelKey: 'license', icon: 'certificates', keywords: ['licencia', 'license', 'mit', 'propiedad'] },
  { href: '/policy', labelKey: 'policy', icon: 'lock', keywords: ['politica', 'policy', 'datos', 'cookies', 'anuncios'] },
  { href: '/privacy', labelKey: 'privacidad', icon: 'eye-off', keywords: ['privacidad', 'privacy'] },
  { href: '/terms', labelKey: 'terminos', icon: 'terms', keywords: ['terminos', 'terms', 'legal'] },
];

// LANGS: lista canónica compartida (@ciszu/ui). Los 4 idiomas de producción
// (es-latam, es-es, en-us, en-uk) son INDIVIDUALES entre sí; el resto está
// bloqueado (atenuado + toast de error al hacer click).

const IcoUser = ({ className = 'w-[20px] h-[20px]' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
  </svg>
);

function cleanHandle(value?: string | null): string {
  return (value ?? '').trim().replace(/^@+/, '');
}

function combineIdentityName(display?: string | null, username?: string | null): string {
  const name = (display ?? '').trim();
  const handle = cleanHandle(username);
  if (name && handle && name.toLowerCase() !== handle.toLowerCase()) return `${name} (@${handle})`;
  if (name) return name;
  return handle ? `@${handle}` : '';
}

/** Identidad visible del header: prioriza Discord (display + username) y nunca muestra el email. */
function identityFor(user: AppUser): { primary: string; secondary: string } {
  const discord = user.discord;
  if (discord) {
    const primary = combineIdentityName(discord.display_name || discord.name, discord.username);
    if (user.provider === 'ciszu') {
      const ciszuHandle = cleanHandle(user.username);
      const ciszuName = (user.display_name ?? '').trim();
      const ciszuLabel = ciszuHandle ? `@${ciszuHandle}` : (ciszuName || 'CISZU ID');
      return { primary, secondary: `Discord · CISZU ID: ${ciszuLabel}` };
    }
    return { primary, secondary: 'Discord' };
  }
  if (user.provider === 'discord') {
    return {
      primary: combineIdentityName(user.display_name || user.name, user.username),
      secondary: 'Discord',
    };
  }
  const handle = cleanHandle(user.username);
  const display = (user.display_name ?? '').trim();
  return {
    primary: display || (handle ? `@${handle}` : ''),
    secondary: handle ? `CISZU ID: @${handle}` : 'CISZU ID',
  };
}

function discordDefaultAvatar(id: string): string {
  const numeric = Number(id);
  const index = Number.isFinite(numeric) ? Math.abs(Math.trunc(numeric)) % 5 : 0;
  return `https://cdn.discordapp.com/embed/avatars/${index}.png`;
}

function avatarFor(user: AppUser): string | null {
  if (user.avatar && /^https?:\/\//i.test(user.avatar)) return user.avatar;
  if (user.discord?.avatar && /^https?:\/\//i.test(user.discord.avatar)) return user.discord.avatar;
  if (user.provider === 'discord') return discordDefaultAvatar(user.discord?.id ?? user.id);
  return null;
}

const IconChart = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} className="w-4 h-4">
    <path d="M12 20V10" />
    <path d="M18 20V4" />
    <path d="M6 20V14" />
  </svg>
);



const IconHeart = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="w-4 h-4">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);

const renderIcon = (name: string, size: number) => {
  if (name === 'chart-bar') return <IconChart />;
  if (name === 'heart') return <IconHeart />;
  if (name === 'life-ring') return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} className="shrink-0"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="4"/><line x1="12" y1="2" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="22"/><line x1="2" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="22" y2="12"/></svg>;
  return <Icon name={name} size={size} className="shrink-0" />;
};

interface NavbarProps {
  account?: { id: string; name: string | null; avatar: string | null; username?: string | null } | null;
}

export default function Navbar({ account }: NavbarProps) {
  const { season, decorationsOn } = useSeason();
  const { lang, dict } = useClientI18n();
  const router = useRouter();
  const pathname = usePathname();
  const { isMenuOpen, setIsMenuOpen, sidebarView, setSidebarView, user, setUser, isHydrated } = useAppStore();
  const isPremiumUser = Boolean(user && ['vip', 'premium', 'owner', 'admin'].includes(String((user as { role?: string }).role || '').toLowerCase()));
  const { toast } = useToast();
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [, setInviteOpen] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [isNavigating, setIsNavigating] = useState(false);
  const [mounted, setMounted] = useState(false);
  const firstRender = useRef(true);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef<HTMLDivElement | null>(null);
  const searchToggleRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const authRef = useRef<HTMLDivElement | null>(null);
  const inviteRef = useRef<HTMLDivElement | null>(null);

  // Usuario activo: prioridad al store sincronizado (CISZU ID o Discord vía
  // AuthProvider); antes de la hidratación fallback a la sesión Discord SSR.
  const activeUser: AppUser | null =
    user ?? (isHydrated ? null : account ? { ...account, username: account.username ?? undefined, display_name: account.username ?? undefined, email: null, provider: 'discord' as const } : null);
  const activeUserId = activeUser?.id ?? null;
  const activeIdentity = activeUser ? identityFor(activeUser) : null;
  const activeAvatar = activeUser ? avatarFor(activeUser) : null;

  const suggestions = query.trim().length > 0
    ? SEARCH_PAGES.filter(
        (p) =>
          dict.nav[p.labelKey as keyof typeof dict.nav].toLowerCase().includes(query.toLowerCase()) ||
          p.href.toLowerCase().includes(query.toLowerCase()) ||
          p.keywords.some((k) => k.includes(query.toLowerCase()))
      )
    : [];

  const hoverOpen = (s: (v: string | null) => void, t: TimeoutRef, name: string) => {
    if (t.current) clearTimeout(t.current);
    s(name);
  };

  const hoverClose = (s: (v: string | null) => void, t: TimeoutRef) => {
    t.current = setTimeout(() => s(null), 180);
  };

  useEffect(() => {
    // Re-aplicar tema tras la hidratación: themeScript añade la clase 'dark'
    // al <html> ANTES de hidratar, pero React resetea el className del <html>
    // al hidratar y la borra (el tema visual retrocedería al claro aunque el
    // guardado sea oscuro). Se re-aplica desde las preferencias persistidas.
    const prefs = loadPreferences();
    document.documentElement.classList.toggle('dark', prefs.theme === 'dark');
    setIsDark(prefs.theme === 'dark');
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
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

  // Clear navigation loader once the route change completed
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setIsNavigating(false);
  }, [pathname]);

  // Close search/menu on route change
  useEffect(() => {
    setSearchOpen(false);
    setQuery('');
    setAuthOpen(false);
    setInviteOpen(false);
    setIsMenuOpen(false);
    setSidebarView('main');
  }, [pathname]);

  // Focus the search input when opening
  useEffect(() => {
    if (searchOpen) setTimeout(() => inputRef.current?.focus(), 50);
  }, [searchOpen]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        if (searchToggleRef.current && searchToggleRef.current.contains(e.target as Node)) {
          return;
        }
        setSearchOpen(false);
      }
      const target = e.target as Node;
      if (authRef.current && !authRef.current.contains(target)) setAuthOpen(false);
      if (inviteRef.current && !inviteRef.current.contains(target)) setInviteOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // Global click interceptor: show loader when navigating between internal pages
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

  // Recarga diferida: se muestra el toast (azul) y la página se recarga ~1.8s
  // después para que el aviso sea visible. (Requirement: cambiar idioma/tema
  // siempre recarga la página + toast del sistema de notif.)
  const scheduleReload = () => {
    window.setTimeout(() => {
      // Recarga VOLUNTARIA (tema/idioma) → el AdBlockerGuard respeta la elección
      // del usuario y no vuelve a mostrar el aviso antiadblock.
      markVoluntaryReload();
      window.location.reload();
    }, 1800);
  };

  const setTheme = () => {
    const root = document.documentElement;
    const isDarkNow = root.classList.contains('dark');
    const next = isDarkNow ? 'light' : 'dark';
    root.classList.toggle('dark', next === 'dark');
    setIsDark(next === 'dark');
    const prefs = updatePreferences({ theme: next });
    if (activeUserId) void syncPreferencesToProfile(activeUserId, prefs);
    toast(next === 'dark' ? dict.nav.themeDarkOn : dict.nav.themeLightOn, 'info');
    scheduleReload();
  };

  const setLang = (code: Lang) => {
    const prefs = updatePreferences({ lang: code });
    if (activeUserId) void syncPreferencesToProfile(activeUserId, prefs);
    // Cambio inmediato en toda la UI cliente + refresco del árbol servidor.
    applySiteLang(code);
    const nextDict = getDict(code);
    toast(nextDict.nav.langChanged.replace('{lang}', getLangLabel(code)), 'info');
    router.refresh();
  };

  const handleSignOut = async () => {
    if (activeUser?.provider === 'ciszu') {
      await supabase.auth.signOut();
      setUser(null);
      window.location.href = '/';
    } else {
      window.location.href = '/api/auth/logout';
    }
  };

  const currentLangCode = lang;

  const handleLangSelect = (code: string) => {
    // Los 4 idiomas son individuales: se guarda el código exacto.
    if (code === 'es-latam' || code === 'es-es' || code === 'en-us' || code === 'en-uk') {
      if (lang !== code) setLang(code);
    } else {
      toast(LANG_BLOCKED_MESSAGE, 'error');
    }
  };

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const linkCls = (href: string) =>
    `relative group flex items-center gap-0 hover:gap-1.5 px-3 py-1.5 rounded-lg font-header font-bold text-sm transition-all duration-300 border cursor-pointer hover:-translate-y-0.5 active:scale-95 ${
      isActive(href)
        ? 'border-neon-blue bg-neon-blue/15 shadow-[0_0_15px_rgba(0,212,255,0.3)] text-neon-blue gap-1.5 -translate-y-0.5 hover:text-ink'
        : 'border-transparent text-muted hover:text-neon-blue hover:border-neon-blue/40 hover:bg-neon-blue/10 hover:shadow-[0_0_10px_rgba(0,212,255,0.2)]'
    }`;

  // Como en MuzicMania: el texto del enlace activo queda en flujo; el resto se
  // muestra como tooltip absoluto al hover para no ensanchar el header ni
  // colisionar con los botones de la derecha (Invitar, Telegram, WhatsApp...).
  const navLabelCls = (href: string) => {
    const active = isActive(href);
    return `whitespace-nowrap transition-all duration-300 ${
      active
        ? 'opacity-100 ml-1.5 inline'
        : 'opacity-0 group-hover:opacity-100 absolute top-full left-1/2 -translate-x-1/2 mt-2 px-3 py-1.5 bg-[#0a0a14]/98 backdrop-blur-2xl border border-white/10 rounded-lg text-xs font-bold pointer-events-none z-50 shadow-xl'
    }`;
  };

  const infoGroupActive = INFO_PAGES.some((sub) => isActive(sub.href));
  const infoActiveHref = infoGroupActive
    ? INFO_PAGES.find((sub) => isActive(sub.href))?.href ?? INFO_PAGES[0].href
    : INFO_PAGES[0].href;

  return (
    <>
      {/* Loader de navegación global — aparece al navegar entre páginas */}
      <div
        className={`fixed bottom-8 left-1/2 -translate-x-1/2 z-[60] flex items-center justify-center p-4 rounded-full bg-bg/90 border backdrop-blur-md shadow-[0_0_20px_rgba(0,212,255,0.3)] transition-all duration-300 ${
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

      <nav data-muzic-header="1" className={`fixed z-50 transform-gpu will-change-transform [backface-visibility:hidden] transition-all duration-500 ease-out ${
          floating
            ? 'top-3 inset-x-3 rounded-2xl bg-bg/60 backdrop-blur-2xl border border-border/80 shadow-[0_10px_40px_rgba(0,0,0,0.55)]'
            : `top-0 left-0 w-full bg-bg/85 backdrop-blur-2xl border-b border-border ${isZoomWarning ? 'mt-8' : 'mt-0'}`
        }`}>
        <SeasonDivider
          season={season}
          decorationsOn={decorationsOn}
          className={`${floating ? 'hidden' : ''} absolute bottom-0 left-0 w-full h-[2px] bg-[length:200%_auto] animate-gradient-x transition-colors duration-500 ${
            isNavigating
              ? 'bg-gradient-to-r from-emerald-400 via-green-500 to-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.5)]'
              : 'bg-gradient-to-r from-neon-blue via-neon-purple to-neon-blue shadow-[0_0_10px_rgba(0,212,255,0.3)]'
          }`}
        />
      <div className="max-w-screen-xl mx-auto px-4">
        <div className={`flex items-center ${floating ? 'h-14' : 'h-[64px]'} gap-3`}>
          <Link href="/" className="hidden lg:flex items-center gap-2.5 shrink-0 group cursor-pointer">
            <SeasonLogo
              brand="ciszubot"
              kind="isotipo"
              variant="circle"
              alt="CiszuBot"
              width={36}
              height={36}
              className="group-hover:drop-shadow-[0_0_15px_rgba(0,212,255,0.8)] transition-all duration-300"
              fetchPriority="high"
            />
            <SeasonLogo
              brand="ciszubot"
              kind="logotipo"
              variant="full"
              alt="CiszuBot"
              width={150}
              height={30}
              className="hidden xl:block h-[30px] w-auto group-hover:drop-shadow-[0_0_15px_rgba(0,212,255,0.8)] transition-all duration-300"
              fetchPriority="high"
            />
          </Link>

          <div className="hidden lg:block w-px h-7 bg-gradient-to-b from-transparent via-white/20 to-transparent mx-1 shrink-0" />
          <div className="hidden lg:flex items-center gap-1 flex-1 min-w-0 overflow-visible">
            {NAV_PAGES.map((link, idx) => {
              const active = isActive(link.href);
              const responsiveClass = active ? 'flex' : (NAV_HIDE_CLS[idx] ?? 'flex');
              return (
                <Link key={link.href} href={link.href} className={
                  `${linkCls(link.href)} ${responsiveClass} relative group flex-shrink-0`
                }>
                  <span className="shrink-0">{renderIcon(link.icon, 16)}</span>
                  <span className="sr-only">{dict.nav[link.key]}</span>
                  <span className={navLabelCls(link.href)}>
                    {dict.nav[link.key]}
                  </span>
                </Link>
              );
            })}
            {!isPremiumUser && (
              <Link
                href={user ? '/premium' : '/login?next=/premium'}
                aria-label={user ? (lang.startsWith('en') ? 'Get Premium' : 'Obtén premium') : (lang.startsWith('en') ? 'Sign in for Premium' : 'Accede para premium')}
                title={user ? (lang.startsWith('en') ? 'Get Premium' : 'Obtén premium') : (lang.startsWith('en') ? 'Sign in for Premium' : 'Accede para premium')}
                className="ml-0.5 flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-fuchsia-300/40 bg-gradient-to-r from-amber-300/15 via-fuchsia-400/15 to-purple-500/15 px-2.5 text-[10px] font-black uppercase tracking-wider text-fuchsia-100 shadow-[0_0_18px_-6px_rgba(217,70,239,0.7)] transition hover:border-fuchsia-200/70 hover:bg-fuchsia-400/20"
              >
                <span className="flex h-3 w-3 shrink-0 items-center justify-center">{renderIcon('sparkles', 12)}</span>
                <span>Premium</span>
              </Link>
            )}
            <div
              className={
                // El desplegable Information SIEMPRE visible: es el índice
                // completo del sitio, no un extra responsive.
                'relative z-40 shrink-0 flex'
              }
              onMouseEnter={() => hoverOpen(setOpenDropdown, dropdownTimer, 'Information')}
              onMouseLeave={() => hoverClose(setOpenDropdown, dropdownTimer)}
            >
              <Link
                href="/information"
                className={linkCls(infoActiveHref)}
              >
                <span className="flex items-center justify-center shrink-0"><Icon name="info" size={16} /></span>
                <span className={navLabelCls(infoActiveHref)}>{dict.nav.information}</span>
                <ChevronDown className={
                  `w-3 h-3 transition-transform duration-200 ${openDropdown === 'Information' ? 'rotate-180' : ''}`
                } />
              </Link>                {openDropdown === 'Information' && (
                <div className="absolute top-full left-0 pt-2 w-56 z-50 animate-fade-in-down origin-top drop-shadow-2xl">
                  <div className="bg-[#0a0a14]/98 backdrop-blur-2xl border border-border rounded-xl py-2 shadow-2xl max-h-[70vh] overflow-y-auto">
                    <div className="px-4 py-2 text-xs font-black text-neon-blue/80 uppercase tracking-widest">{dict.nav.information}</div>
                    <div className="h-px bg-white/10 mx-2" />
                    {INFO_PAGES.map((sub) => (
                      <Link
                        key={sub.href}
                        href={sub.href}
                        prefetch={false}
                        onClick={() => setOpenDropdown(null)}
                        className={
                          `flex items-center gap-3 px-4 py-2 text-sm font-header font-bold transition-all cursor-pointer ${
                            isActive(sub.href) ? 'text-neon-blue bg-neon-blue/5 hover:text-white' : 'text-ink hover:text-neon-blue hover:bg-white/5'
                          }`
                        }
                      >
                        <span className="shrink-0 text-neon-blue/80">{renderIcon(sub.icon, 16)}</span>
                        {dict.nav[sub.key]}
                      </Link>
                    ))}
                  </div>
                </div>
                )}
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto shrink-0">
            {/* Invitar — botón compacto: navega a la página /discord (flujo exclusivo) */}
            <Link
              href="/discord"
              onClick={() => { setAuthOpen(false); setSearchOpen(false); setIsMenuOpen(false); setInviteOpen(false); }}
              className="hidden lg:flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 font-header text-[11px] font-bold text-white shadow-md transition-all duration-300 cursor-pointer group bg-gradient-to-r from-[#5865F2] via-[#5865F2] to-[#4752c4] hover:scale-105 hover:shadow-[0_10px_28px_-8px_rgba(88,101,242,0.8)] active:scale-95"
              aria-label={dict.nav.invite}
              title={dict.nav.invite}
            >
              <Icon name="discord" size={14} className="shrink-0 [&>g]:fill-current" />
              <span>{lang.startsWith('en') ? 'Invite' : 'Invitar'}</span>
            </Link>
            <Link
              href="/invite/telegram"
              className="hidden lg:flex h-11 w-11 items-center justify-center rounded-full border border-[#229ED9]/40 bg-[#229ED9]/10 text-[#229ED9] transition-all hover:scale-105 hover:bg-[#229ED9]/20 active:scale-95"
              aria-label={dict.nav.telegramInvite}
              title={dict.nav.telegramInvite}
            >
              <Icon name="telegram" style="brand" size={18} />
            </Link>
            <Link
              href="/invite/whatsapp"
              className="hidden lg:flex h-11 w-11 items-center justify-center rounded-full border border-[#25D366]/40 bg-[#25D366]/10 text-[#25D366] transition-all hover:scale-105 hover:bg-[#25D366]/20 active:scale-95"
              aria-label={dict.nav.whatsappInvite}
              title={dict.nav.whatsappInvite}
            >
              <Icon name="whatsapp" style="brand" size={18} />
            </Link>

            {/* Buscador — toggle (panel full-width bajo el nav) */}
            <div className="relative">
              <button
                ref={searchToggleRef}
                onClick={() => { setSearchOpen(v => !v); setIsMenuOpen(false); setAuthOpen(false); setInviteOpen(false); }}
                className={`flex h-11 w-11 items-center justify-center rounded-full border transition-all duration-300 cursor-pointer shadow-sm active:scale-95 hover:shadow-[0_0_10px_rgba(0,212,255,0.25)] ${
                  searchOpen
                    ? 'bg-neon-blue border-neon-blue text-black'
                    : 'bg-card border-border text-ink hover:border-neon-blue'
                }`}
                aria-label={dict.nav.search}
                title={dict.nav.search}
              >
                {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
              </button>
            </div>

            <button
              onClick={() => { setIsMenuOpen(!isMenuOpen); setSearchOpen(false); setAuthOpen(false); setInviteOpen(false); if (!isMenuOpen) setSidebarView('main'); }}
              className={`flex h-11 w-11 items-center justify-center rounded-full border transition-all duration-300 cursor-pointer shadow-sm active:scale-95 ${
                isMenuOpen
                  ? 'bg-neon-blue border-neon-blue text-black'
                  : 'bg-card border-border text-ink hover:border-neon-blue'
              }`}
              aria-label={dict.nav.menu}
            >
              {isMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5 stroke-[2.5]" />}
            </button>

            {/* Cuenta / Login — botón AUTH (sesión, invitado y preferencias) — va DESPUÉS del botón de menú */}
            <div className="relative" ref={authRef}>
              {activeUser ? (
                <button
                  onClick={() => { setAuthOpen(!authOpen); setSearchOpen(false); setInviteOpen(false); setIsMenuOpen(false); }}
                  className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-card p-1 pr-2.5 transition hover:border-[#5865F2] hover:bg-muted/15 cursor-pointer"
                  aria-label={dict.nav.account}
                  aria-expanded={authOpen}
                >
                  <span className="relative shrink-0">
                    <ProfileAvatar
                      src={activeAvatar}
                      alt=""
                      className="h-7 w-7 rounded-full object-cover"
                      fallback={<IcoUser className="h-4 w-4 text-faint" />}
                    />
                    <PresenceBadge userId={activeUser.id} website="ciszubot" size={11} className="absolute -bottom-0.5 -left-0.5" />
                  </span>
                  <span className="hidden lg:block max-w-[150px] truncate text-xs font-bold text-ink/85">
                    {activeIdentity?.primary || dict.nav.account}
                  </span>
                  <Icon name="arrow-right" size={12} className={`text-muted transition-transform ${authOpen ? 'rotate-90' : '-rotate-90'}`} />
                </button>
              ) : (
                <button
                  onClick={() => { setAuthOpen(!authOpen); setSearchOpen(false); setInviteOpen(false); setIsMenuOpen(false); }}
                  className={`flex min-h-11 items-center gap-1.5 rounded-full border transition-all duration-300 cursor-pointer py-1 pl-1.5 pr-2.5 shadow-sm ${
                    authOpen
                      ? 'bg-[#5865F2]/15 border-[#5865F2] text-[#5865F2]'
                      : 'bg-card border-border text-ink hover:border-[#5865F2] hover:shadow-[0_0_10px_rgba(88,101,242,0.25)]'
                  }`}
                  aria-label={dict.nav.account}
                  aria-expanded={authOpen}
                  title={mounted ? getGuestName() : 'Guest'}
                >
                  <span className="h-6 w-6 rounded-full flex items-center justify-center bg-muted/15 text-faint">
                    <IcoUser />
                  </span>
                  <span className="hidden lg:block max-w-[110px] truncate text-xs font-bold text-ink/85">
                    {mounted ? getGuestName() : 'Guest'}
                  </span>
                  <Icon name="arrow-right" size={12} className={`text-muted transition-transform ${authOpen ? 'rotate-90' : '-rotate-90'}`} />
                </button>
              )}

              {authOpen && (
                <div className="absolute right-0 top-12 w-72 overflow-hidden rounded-xl border border-white/10 bg-[#0a0a14]/98 shadow-2xl animate-fade-in-down max-h-[calc(100vh-90px)] overflow-y-auto">
                  {activeUser ? (
                    <div className="border-b border-border px-4 py-3">
                      <div className="flex items-center gap-3">
                        <ProfileAvatar
                          src={activeAvatar}
                          alt=""
                          className="h-10 w-10 rounded-full object-cover"
                          fallback={<IcoUser className="h-5 w-5 text-faint" />}
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{activeIdentity?.primary || dict.nav.account}</p>
                          <p className="truncate text-[11px] text-muted">{activeIdentity?.secondary ?? ''}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-col gap-1">
                        <Link
                          href="/dashboard"
                          prefetch={false}
                          onClick={() => setAuthOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink/85 transition hover:bg-muted/15 hover:text-neon-blue"
                        >
                          <Icon name="server" size={15} /> {dict.nav.dashboardControl}
                        </Link>
                        <Link
                          href={activeUser.provider === 'discord' ? '/login?next=%2Fsettings' : '/settings'}
                          prefetch={false}
                          onClick={() => setAuthOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink/85 transition hover:bg-muted/15 hover:text-neon-blue"
                        >
                          <Icon name="settings" size={15} /> {dict.nav.settings}
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setPrefsOpen(true);
                            setAuthOpen(false);
                          }}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-ink/85 transition hover:bg-muted/15 hover:text-neon-blue text-left cursor-pointer"
                        >
                          <Icon name="palette" size={15} /> {dict.nav.localPreferences}
                        </button>
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-red-400 transition hover:bg-muted/15 text-left cursor-pointer"
                        >
                          <Icon name="close" size={15} /> {dict.nav.signOut}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="border-b border-border px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="h-10 w-10 rounded-full flex items-center justify-center bg-muted/15 text-faint shrink-0">
                          <IcoUser />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">{mounted ? getGuestName() : 'Guest'}</p>
                          <p className="truncate font-mono text-[11px] text-muted">{mounted ? getGuestId() : '@guest'}</p>
                          <p className="text-[11px] text-muted">{dict.nav.guestNotice}</p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-col gap-1.5">
                        <Link
                          href="/login"
                          onClick={() => setAuthOpen(false)}
                          className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-ink/85 border border-border transition hover:border-neon-blue hover:text-neon-blue"
                        >
                          {dict.nav.signIn}
                        </Link>
                        <Link
                          href="/register"
                          onClick={() => setAuthOpen(false)}
                          className="flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-bold text-ink/85 border border-border transition hover:border-neon-blue hover:text-neon-blue"
                        >
                          {dict.nav.signUp}
                        </Link>
                        <a
                          href="/api/auth/discord"
                          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-bold bg-[#5865F2] text-white transition hover:bg-[#4752c4] active:scale-95"
                        >
                          <Icon name="discord" size={16} className="[&>g]:fill-current" />
                          {dict.nav.continueDiscord}
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setPrefsOpen(true);
                            setAuthOpen(false);
                          }}
                          className="mt-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-bold text-ink/85 border border-border bg-card transition hover:border-neon-blue hover:text-neon-blue cursor-pointer"
                        >
                          <Icon name="palette" size={15} /> {dict.nav.localPreferences}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <PreferencesModal open={prefsOpen} onOpenChange={setPrefsOpen} title={dict.nav.localPreferences} contentClassName="border border-white/10 bg-[#0a0a14]/98">
        <PreferencesPanel
          lang={lang}
          isDark={isDark}
          userId={activeUserId}
          onSetLang={setLang}
          onToggleTheme={setTheme}
        />
      </PreferencesModal>

      {searchOpen && (
        <div ref={searchRef} className="absolute left-0 right-0 top-[64px] border-b border-border bg-[#0a0a14]/95 backdrop-blur-2xl shadow-2xl animate-fade-in-down">
          <div className="max-w-screen-xl mx-auto px-4 py-4">
            <SiteSearch
              autoFocus
              pages={SEARCH_PAGES.map((p) => ({
                href: p.href,
                label: dict.nav[p.labelKey as keyof typeof dict.nav],
                icon: p.icon,
                category: lang.startsWith('en')
                  ? ({ Bot: 'Bot', Soporte: 'Support', Legal: 'Legal', 'Información': 'Information' }[searchCategoryOf(p.href)] ?? searchCategoryOf(p.href))
                  : searchCategoryOf(p.href),
                keywords: p.keywords,
              }))}
              categories={lang.startsWith('en') ? ['Bot', 'Support', 'Legal', 'Information'] : ['Bot', 'Soporte', 'Legal', 'Información']}
              searchUsers={searchUsers}
              placeholder={dict.nav.search}
              pagesLabel={lang.startsWith('en') ? 'Pages' : 'Páginas'}
              emptyLabel={dict.nav.searchHint}
            />
          </div>
        </div>
      )}

      {/* Aviso de sanciones */}
      <SanctionNotice
        supabase={supabase}
        site="ciszubot"
        siteName="CiszuBot"
        profileUrl={(u) => '/profile/@' + encodeURIComponent(u)}
      />
      </nav>

    {isMenuOpen && (
      <div className="fixed inset-0 z-[100] pointer-events-none">
        <div className="absolute top-[64px] right-0 w-[20rem] max-w-[92vw] h-[calc(100dvh-64px)] bg-[#05050a]/95 backdrop-blur-3xl shadow-[-20px_0_50px_rgba(0,0,0,0.5)] flex flex-col pointer-events-auto animate-slide-right-fade">
          <div className="absolute left-0 top-0 w-[1px] h-full bg-gradient-to-b from-transparent via-neon-blue/50 to-transparent shadow-[0_0_15px_rgba(0,212,255,0.4)] z-10" />

          <div className="flex items-center justify-between px-5 pt-8 pb-6 border-b border-white/5 shrink-0 gap-3">
            <button
              onClick={setTheme}
                className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all duration-500 cursor-pointer border group ${
                  isDark ? 'bg-[#0a0a14]/98 border-white/10 hover:rotate-12' : 'bg-yellow-400 border-yellow-500 hover:scale-110'
                }`}
              aria-label={dict.nav.toggleTheme}
              title={dict.nav.toggleTheme}
            >
              {isDark ? (
                <svg className="w-5 h-5 text-ink transition-transform duration-500 group-hover:rotate-12" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-ink transition-transform duration-500 group-hover:rotate-90" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={1}>
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 1v3m0 16v3M4.22 4.22l2.12 2.12m11.32 11.32l2.12 2.12M1 12h3m16 0h3M4.22 19.78l2.12-2.12M19.78 4.22l-2.12 2.12" strokeLinecap="round" />
                </svg>
              )}
            </button>

            <h2 className="text-neon-blue text-base font-header font-black tracking-widest drop-shadow-[0_0_8px_rgba(0,212,255,0.5)]">
              {sidebarView === 'main' ? dict.nav.menu : dict.nav.languages}
            </h2>

            <button
              onClick={() => setSidebarView(sidebarView === 'main' ? 'lang' : 'main')}
              className="group flex items-center gap-3 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full transition-all duration-300 shadow-lg cursor-pointer"
              title={dict.nav.languages}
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

          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-1">
            {sidebarView === 'main' ? (
              <>
                <div className="mb-4">
                  <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{dict.nav.navigation}</p>
                  {NAV_PAGES.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => { setIsMenuOpen(false); setSidebarView('main'); }}
                      className={`flex justify-start items-center px-4 py-3 rounded-2xl transition-all font-header font-bold text-[15px] group mb-1 active:scale-95 border ${
                        isActive(link.href)
                          ? 'border-neon-blue bg-neon-blue/20 shadow-[0_0_15px_rgba(0,212,255,0.3)] text-neon-blue hover:text-white'
                          : 'border-transparent text-gray-300 hover:text-neon-blue hover:bg-white/5 hover:border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                          isActive(link.href) ? 'bg-neon-blue/20 text-neon-blue shadow-[0_0_10px_rgba(0,212,255,0.3)]' : 'bg-black/40 text-gray-500 group-hover:text-neon-blue group-hover:bg-neon-blue/10'
                        }`}>
                          <Icon name={link.icon} size={16} />
                        </span>
                        <span>{dict.nav[link.key]}</span>
                      </div>
                    </Link>
                  ))}

                  <div className="h-px bg-white/10 my-4" />
                  <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-2">{dict.nav.information}
                  </p>
                  {INFO_PAGES.map((link) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      prefetch={false}
                      onClick={() => { setIsMenuOpen(false); setSidebarView('main'); }}
                      className={`flex justify-start items-center px-4 py-3 rounded-2xl transition-all font-header font-bold text-[15px] group mb-1 active:scale-95 border ${
                        isActive(link.href)
                          ? 'border-neon-blue bg-neon-blue/20 shadow-[0_0_15px_rgba(0,212,255,0.3)] text-neon-blue hover:text-white'
                          : 'border-transparent text-gray-300 hover:text-neon-blue hover:bg-white/5 hover:border-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                          isActive(link.href) ? 'bg-neon-blue/20 text-neon-blue shadow-[0_0_10px_rgba(0,212,255,0.3)]' : 'bg-black/40 text-gray-500 group-hover:text-neon-blue group-hover:bg-neon-blue/10'
                        }`}>
                          <Icon name={link.icon} size={16} />
                        </span>
                        <span>{dict.nav[link.key]}</span>
                      </div>
                    </Link>
                  ))}
                </div>

                <div className="h-px bg-white/10 my-4" />
                <p className="px-4 text-[10px] font-black text-white/30 uppercase tracking-[0.2em] mb-3">{dict.nav.accountSection}</p>
                {activeUser ? (
                  <Link
                    href="/dashboard"
                    prefetch={false}
                    onClick={() => { setIsMenuOpen(false); setSidebarView('main'); }}
                    className="w-full flex items-center justify-center gap-2 py-3 bg-neon-blue/10 border border-neon-blue/30 text-neon-blue rounded-xl font-header font-bold hover:bg-neon-blue/20 hover:text-white text-xs shadow-[0_4px_15px_rgba(0,212,255,0.1)] transition-all"
                  >
                    <Icon name="server" size={16} className="[&>g]:fill-current" />
                    <span>{dict.nav.dashboard}</span>
                  </Link>
                ) : (
                  <a
                    href="/api/auth/discord"
                    className="w-full flex items-center justify-center gap-2 py-3 bg-[#5865F2] text-white rounded-xl font-header font-bold hover:bg-[#4752c4] text-xs transition-all"
                  >
                    <Icon name="discord" size={16} className="[&>g]:fill-current" />
                    <span>{dict.nav.signInDiscord}</span>
                  </a>
                )}

                <div className="h-px bg-white/10 my-4" />
                <Link
                  href="/discord"
                  onClick={() => { setIsMenuOpen(false); setSidebarView('main'); }}
                  className="flex items-center justify-center gap-2 w-full py-3 bg-[#5865F2] text-white rounded-xl font-header font-bold text-sm shadow-[0_4px_15px_rgba(88,101,242,0.25)] hover:bg-[#4752c4] transition-all"
                >
                  <Icon name="discord" size={16} className="[&>g]:fill-current" />
                  <span>{dict.nav.invite}</span>
                </Link>
                <Link
                  href="/invite/telegram"
                  onClick={() => { setIsMenuOpen(false); setSidebarView('main'); }}
                  className="mt-2 flex items-center justify-center gap-2 w-full py-3 border border-[#229ED9]/40 bg-[#229ED9]/10 text-[#229ED9] rounded-xl font-header font-bold text-sm transition-all hover:bg-[#229ED9]/20"
                >
                  <Icon name="telegram" size={16} />
                  <span>{dict.nav.telegramInvite}</span>
                </Link>
                <Link
                  href="/invite/whatsapp"
                  onClick={() => { setIsMenuOpen(false); setSidebarView('main'); }}
                  className="mt-2 flex items-center justify-center gap-2 w-full py-3 border border-[#25D366]/40 bg-[#25D366]/10 text-[#25D366] rounded-xl font-header font-bold text-sm transition-all hover:bg-[#25D366]/20"
                >
                  <Icon name="whatsapp" size={16} />
                  <span>{dict.nav.whatsappInvite}</span>
                </Link>
              </>
            ) : (
              <div className="grid grid-cols-1 gap-1 animate-fade-in-up pb-10">
                {LANGUAGE_OPTIONS.map((l) => {
                  const active = currentLangCode === l.code;
                  return (
                    <button
                      key={l.code}
                      onClick={() => handleLangSelect(l.code)}
                      className={`flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-header font-bold transition-all group border ${
                        active
                          ? 'bg-neon-blue/20 text-neon-blue border-neon-blue/30'
                          : l.available
                            ? 'text-gray-400 hover:text-white hover:bg-white/5 border-transparent cursor-pointer'
                            : 'text-gray-600 opacity-50 saturate-50 hover:opacity-90 hover:text-white/70 hover:bg-white/5 border-transparent cursor-pointer'
                      }`}
                    >
                      <span className="w-6 h-6 rounded-full overflow-hidden ring-1 ring-white/10 shrink-0 transition-transform duration-300 group-hover:scale-110 [&>svg]:w-6 [&>svg]:h-6">
                        {l.flag}
                      </span>
                      <span className="flex-1 text-left">{l.label}</span>
                      {!l.available && (
                        <span className="text-[9px] font-black uppercase tracking-widest text-white/30 bg-white/5 border border-white/10 rounded-full px-2 py-0.5 shrink-0">
                          {dict.nav.unavailable}
                        </span>
                      )}
                      {active && (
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
