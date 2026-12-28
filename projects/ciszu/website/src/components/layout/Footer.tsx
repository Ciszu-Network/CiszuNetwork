'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import Image from 'next/image';
import { assetResolver } from '@ciszunetwork/cdn';
import { ScrollNavButton, useToast, SocialIcon, SeasonLogo, SeasonDivider, useSeason } from '@ciszu/ui';
import { useAppStore } from '@/store';
import { getDict } from '@/lib/i18n';
import { CISZU_NETWORK, CISZUKO_ANTONY, EXTERNAL_LINKS, GITHUB_REPO } from '@/config/site';
import {
  Globe,
  ExternalLink,
  HelpCircle,
  FileText,
  LifeBuoy,
  Users,
  Home,
  Info,
  Mail,
  Music,
  User,
  Download,
  Heart,
  GraduationCap,
  Gamepad2,
  Bot,
  History,
  Star,
  BarChart3,
  MessageSquare,
  Building,
  LayoutGrid,
  BookOpen,
  Shield,
  Scale,
  Lock,
  Sparkles,
  Compass,
  Cpu,
  Triangle,
  Atom,
  FileCode,
  Wind,
  Database,
  Cloud,
  Hexagon,
  Package,
  ScrollText,
  Award,
} from 'lucide-react';

interface FooterLink { name: string; href: string; icon: React.ReactNode; }
interface FooterColumn {
  title: string;
  icon: React.ReactNode;
  accent: keyof typeof SECTION_ACCENTS;
  links: FooterLink[];
}

/**
 * Acentos por sección del footer.
 *
 * Antes TODOS los iconos de enlace usaban `text-brand-light/70` sin importar la
 * sección: el footer se veía monocromo y el icono no se distinguía del texto.
 * Ahora cada columna tiene su acento, y todos los tonos usados existen en el
 * bloque claro de `globals.scss` (`.light .text-neon-*`), así que siguen siendo
 * legibles en modo claro y oscuro.
 */
const SECTION_ACCENTS = {
  brand: {
    heading: 'text-brand-light',
    dot: 'bg-brand-light',
    active: 'border-brand-light bg-brand-light/15 text-brand-light',
    hover:
      'hover:border-brand-light hover:bg-brand-light/10 hover:text-brand-light hover:shadow-[0_0_10px_rgba(58,107,240,0.25)]',
  },
  cyan: {
    heading: 'text-neon-cyan',
    dot: 'bg-neon-cyan',
    active: 'border-neon-cyan bg-neon-cyan/15 text-neon-cyan',
    hover:
      'hover:border-neon-cyan hover:bg-neon-cyan/10 hover:text-neon-cyan hover:shadow-[0_0_10px_rgba(104,207,255,0.25)]',
  },
  pink: {
    heading: 'text-neon-pink',
    dot: 'bg-neon-pink',
    active: 'border-neon-pink bg-neon-pink/15 text-neon-pink',
    hover:
      'hover:border-neon-pink hover:bg-neon-pink/10 hover:text-neon-pink hover:shadow-[0_0_10px_rgba(255,51,204,0.25)]',
  },
  yellow: {
    heading: 'text-neon-yellow',
    dot: 'bg-neon-yellow',
    active: 'border-neon-yellow bg-neon-yellow/15 text-neon-yellow',
    hover:
      'hover:border-neon-yellow hover:bg-neon-yellow/10 hover:text-neon-yellow hover:shadow-[0_0_10px_rgba(255,217,0,0.25)]',
  },
  green: {
    heading: 'text-neon-green',
    dot: 'bg-neon-green',
    active: 'border-neon-green bg-neon-green/15 text-neon-green',
    hover:
      'hover:border-neon-green hover:bg-neon-green/10 hover:text-neon-green hover:shadow-[0_0_10px_rgba(0,255,136,0.25)]',
  },
} as const;

const FOOTER_SECTIONS = (dict: Record<string, any>): FooterColumn[] => [
  {
    title: dict.footer.brand,
    icon: <Building className="w-4 h-4" />,
    accent: 'brand',
    links: [
      { name: dict.nav.home, href: '/', icon: <Home className="w-4 h-4" /> },
      { name: dict.nav.about, href: '/about', icon: <Info className="w-4 h-4" /> },
      { name: dict.nav.team, href: '/team', icon: <Users className="w-4 h-4" /> },
      { name: 'Servicios', href: '/services', icon: <Sparkles className="w-4 h-4" /> },
      { name: dict.nav.contact, href: '/contact', icon: <Mail className="w-4 h-4" /> },
    ],
  },
  {
    title: dict.footer.explore,
    icon: <Compass className="w-4 h-4" />,
    accent: 'cyan',
    links: [
      { name: dict.nav.faq, href: '/faq', icon: <HelpCircle className="w-4 h-4" /> },
      { name: dict.nav.support, href: '/support', icon: <LifeBuoy className="w-4 h-4" /> },
      { name: dict.nav.documentation, href: '/documentation', icon: <FileText className="w-4 h-4" /> },
      { name: dict.nav.help, href: '/help', icon: <BookOpen className="w-4 h-4" /> },
      { name: dict.nav.changelog, href: '/changelog', icon: <History className="w-4 h-4" /> },
      { name: dict.nav.reviews, href: '/reviews', icon: <Star className="w-4 h-4" /> },
      { name: dict.nav.stats, href: '/stats', icon: <BarChart3 className="w-4 h-4" /> },
      { name: dict.nav.courses, href: '/courses', icon: <GraduationCap className="w-4 h-4" /> },
      { name: dict.nav.forum, href: '/forum', icon: <MessageSquare className="w-4 h-4" /> },
      { name: dict.nav.download, href: '/downloads', icon: <Download className="w-4 h-4" /> },
      { name: dict.nav.donate, href: '/donate', icon: <Heart className="w-4 h-4" /> },
    ],
  },
  {
    title: dict.footer.projects,
    icon: <LayoutGrid className="w-4 h-4" />,
    accent: 'pink',
    links: [
      { name: dict.nav.projects, href: '/projects', icon: <LayoutGrid className="w-4 h-4" /> },
      { name: 'CiszuMods', href: '/projects/ciszumods', icon: <Sparkles className="w-4 h-4" /> },
      { name: 'Ciszugames', href: '/projects/ciszugames', icon: <Gamepad2 className="w-4 h-4" /> },
      { name: 'Ciszugamens', href: '/projects/ciszugamens', icon: <Gamepad2 className="w-4 h-4" /> },
      { name: dict.nav.ciszubot, href: '/projects/ciszubot', icon: <Bot className="w-4 h-4" /> },
      { name: dict.nav.muzicmania, href: EXTERNAL_LINKS.muzicmania, icon: <Music className="w-4 h-4" /> },
      { name: dict.nav.ciszuNetwork, href: '/projects/ciszunetwork', icon: <Building className="w-4 h-4" /> },
      { name: dict.nav.ciszukoAntony, href: EXTERNAL_LINKS.ciszukoantony, icon: <User className="w-4 h-4" /> },
    ],
  },
  {
    title: dict.footer.legal,
    icon: <Scale className="w-4 h-4" />,
    accent: 'yellow',
    links: [
      { name: 'Guidelines', href: '/guidelines', icon: <ScrollText className="w-4 h-4" /> },
      { name: 'Rules', href: '/rules', icon: <Shield className="w-4 h-4" /> },
      { name: 'License', href: '/license', icon: <Scale className="w-4 h-4" /> },
      { name: 'Policy', href: '/policy', icon: <Lock className="w-4 h-4" /> },
      { name: 'Credits', href: '/credits', icon: <Award className="w-4 h-4" /> },
    ],
  },
  {
    title: dict.footer.technology,
    icon: <Cpu className="w-4 h-4" />,
    accent: 'green',
    links: [
      { name: 'Next.js', href: 'https://nextjs.org', icon: <Triangle className="w-4 h-4" /> },
      { name: 'React', href: 'https://react.dev', icon: <Atom className="w-4 h-4" /> },
      { name: 'TypeScript', href: 'https://www.typescriptlang.org', icon: <FileCode className="w-4 h-4" /> },
      { name: 'Tailwind CSS', href: 'https://tailwindcss.com', icon: <Wind className="w-4 h-4" /> },
      { name: 'Supabase', href: 'https://supabase.com', icon: <Database className="w-4 h-4" /> },
      { name: 'Vercel', href: 'https://vercel.com', icon: <Cloud className="w-4 h-4" /> },
      { name: 'Node.js', href: 'https://nodejs.org', icon: <Hexagon className="w-4 h-4" /> },
      { name: 'pnpm', href: 'https://pnpm.io', icon: <Package className="w-4 h-4" /> },
    ],
  },
];

const SOCIAL_ITEMS = [
  { platform: 'youtube' as const, url: CISZU_NETWORK.social.youtube },
  { platform: 'facebook' as const, url: CISZU_NETWORK.social.facebook },
  { platform: 'instagram' as const, url: CISZU_NETWORK.social.instagram },
  { platform: 'x' as const, url: CISZU_NETWORK.social.x },
  { platform: 'github' as const, url: CISZU_NETWORK.social.github },
  { platform: 'discord' as const, url: CISZU_NETWORK.social.discord },
  { platform: 'tiktok' as const, url: CISZU_NETWORK.social.tiktok },
];

/**
 * Color de marca por red social, aplicado por defecto y con glow al hover.
 */
const SOCIAL_STYLES: Record<string, string> = {
  youtube: 'text-[#FF0000] border-[#FF0000]/40 hover:border-[#FF0000] hover:text-[#FF0000] hover:shadow-[0_0_15px_rgba(255,0,0,0.5)]',
  facebook: 'text-[#1877F2] border-[#1877F2]/40 hover:border-[#1877F2] hover:text-[#1877F2] hover:shadow-[0_0_15px_rgba(24,119,242,0.5)]',
  instagram: 'text-[#E4405F] border-[#E4405F]/40 hover:border-[#E4405F] hover:text-[#E4405F] hover:shadow-[0_0_15px_rgba(228,64,95,0.5)]',
  x: 'text-[#74A9FF] border-[#74A9FF]/40 hover:border-[#74A9FF] hover:text-[#74A9FF] hover:shadow-[0_0_15px_rgba(74,125,255,0.5)]',
  github: 'text-[#74A9FF] border-[#74A9FF]/40 hover:border-[#74A9FF] hover:text-[#74A9FF] hover:shadow-[0_0_15px_rgba(74,125,255,0.5)]',
  discord: 'text-[#5865F2] border-[#5865F2]/40 hover:border-[#5865F2] hover:text-[#5865F2] hover:shadow-[0_0_15px_rgba(88,101,242,0.5)]',
  tiktok: 'text-[#00F2FE] border-[#00F2FE]/40 hover:border-[#00F2FE] hover:text-[#00F2FE] hover:shadow-[0_0_15px_rgba(0,242,254,0.5)]',
};

const IcoPhone = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2}>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 13a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.6 2.18h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);
const IcoDiscord = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor">
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057c.002.022.013.043.03.053a19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

export const Footer = () => {
  const { season, decorationsOn } = useSeason();
  const { theme, setTheme, language, setIsMenuOpen, setSidebarView } = useAppStore();
  // Mismo patrón que Navbar: idioma del store hidratado en cliente (LangSync).
  const dict = getDict(language);
  const { toast } = useToast();
  const pathname = usePathname();

  const isActive = (href: string) => pathname === href;

  return (
    <footer className="relative bg-black border-t-2 border-brand/20 pt-12 pb-6 px-4 md:px-8 overflow-hidden z-30">
      {/* Animated separator line Top of Footer */}
      <SeasonDivider season={season} decorationsOn={decorationsOn} className="absolute top-0 left-0 w-full h-[2px] animate-gradient-x bg-[length:200%_auto] bg-gradient-to-r from-brand-light via-brand-accent to-brand-light shadow-[0_0_15px_rgba(58,107,240,0.45)]" />

      {/* Floating scroll arrows */}
      <ScrollNavButton accent="#3a6bf0" accentAlt="#4a7dff" />

      <div className="max-w-screen-xl mx-auto">
        {/* Main Footer Layout Container */}
        <div className="flex flex-col xl:flex-row gap-6 mb-8 bg-[#050505] border border-white/5 p-6 lg:p-8 rounded-[2rem] shadow-[0_0_50px_rgba(0,0,0,0.5)]">

          {/* LEFT: Brand & Community */}
          <div className="flex flex-col items-center text-center xl:w-2/5 border-b xl:border-b-0 xl:border-r border-white/10 pb-8 xl:pb-0 xl:pr-10">
            <Link href="/" className="flex flex-col items-center gap-4 cursor-pointer group hover:scale-105 active:scale-95 transition-all duration-300 mb-6">
              <SeasonLogo
                brand="ciszu"
                kind="isotipo"
                alt={CISZU_NETWORK.name}
                width={72}
                height={72}
                className="drop-shadow-brand group-hover:drop-shadow-[0_0_25px_rgba(58,107,240,0.9)] transition-all duration-300"
              />
              <SeasonLogo
                brand="ciszu"
                kind="logotipo"
                variant="simple"
                alt={CISZU_NETWORK.name}
                width={200}
                height={68}
                className="group-hover:drop-shadow-[0_0_20px_rgba(58,107,240,0.7)] transition-all duration-300"
              />
              <Image
                data-logo-white="true"
                src={assetResolver.resolve('projects/ciszu/content/logos/images/outline/tagline/tagline_white.svg') + '?v=2'}
                alt={CISZU_NETWORK.tagline}
                width={220}
                height={17}
                className="opacity-80 group-hover:opacity-100 transition-opacity duration-300"
              />
            </Link>

            {/* Social icons with hover glow */}
             <div className="flex flex-wrap justify-center gap-3 mb-8">
               {SOCIAL_ITEMS.map((s) => (
                 <a
                   key={s.platform}
                   href={s.url}
                   target="_blank"
                   rel="noopener noreferrer"
                   title={s.platform}
                   className={`w-10 h-10 rounded-full bg-white/5 border flex items-center justify-center transition-all duration-300 hover:scale-110 ${SOCIAL_STYLES[s.platform]}`}
                 >
                   <SocialIcon platform={s.platform} size={18} colored={true} />
                 </a>
               ))}
             </div>

            {/* Open source repository */}
            <a
              href={GITHUB_REPO}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center justify-center gap-3 w-full max-w-3xl mb-4 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-brand-light text-white hover:text-brand-light px-5 py-3 rounded-2xl transition-all duration-300 shadow-lg"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.873.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
              <span className="text-sm font-bold tracking-wide">{dict.footer.openSource} · {dict.footer.githubRepo}</span>
              <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
            </a>

            {/* Community connectors (WhatsApp & Discord) */}
            <div className="flex flex-col sm:flex-row items-stretch gap-4 w-full max-w-3xl">
              <a
                href={`https://wa.me/${CISZU_NETWORK.phone.replace(/\D/g, '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 group flex items-center gap-3 bg-[#25D366]/10 border border-[#25D366]/40 text-[#25D366] hover:bg-gradient-to-r hover:from-[#25D366]/70 hover:to-[#128C7E]/80 px-5 py-3.5 rounded-2xl transition-all duration-300 hover:text-white shadow-lg shadow-[#25D366]/10 hover:shadow-[0_0_25px_#25D366] hover:scale-[1.02]"
              >
                <IcoPhone />
                <div className="flex flex-col items-start gap-0.5">
                  <span className="text-[10px] font-black uppercase tracking-widest opacity-80 group-hover:opacity-100">
                    {dict.footer.whatsappDirect}
                  </span>
                  <span className="text-sm font-bold tracking-tight leading-none group-hover:text-white">{CISZU_NETWORK.phone}</span>
                </div>
              </a>

              <div className="hidden sm:block w-[1px] bg-white/10 self-stretch my-2" />

              <a
                href={CISZU_NETWORK.social.discord}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 group flex items-center justify-center gap-4 bg-[#5865F2]/10 border border-[#5865F2]/40 text-[#5865F2] hover:bg-gradient-to-tr hover:from-[#5865F2] hover:to-[#7289da] hover:text-white px-6 py-3.5 rounded-2xl transition-all shadow-lg active:scale-95"
              >
                <div className="flex items-center gap-2 transform group-hover:scale-110 transition-transform">
                  <Image
                    src={assetResolver.resolve('projects/ciszugamens/content/logos/images/outline/isotype/gradient/color/ciszugamens_logo_isotipo_degradado_outline_color_cpurple_zblue.svg')}
                    alt="Ciszugamens"
                    width={24}
                    height={24}
                    className="w-6 h-6 object-contain"
                  />
                  <IcoDiscord />
                </div>
                <div className="flex flex-col items-start leading-none">
                  <span className="font-header font-black tracking-tighter text-base uppercase italic">Ciszugamens</span>
                  <span className="text-[9px] font-bold uppercase tracking-widest opacity-80">{dict.footer.discordServer}</span>
                </div>
              </a>
            </div>
          </div>

          {/* RIGHT: Footer Nav Layout */}
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 text-center sm:text-left content-start">
            {FOOTER_SECTIONS(dict).map((section) => {
              const accent = SECTION_ACCENTS[section.accent];
              return (
                <div key={section.title} className="flex flex-col items-center sm:items-start">
                  <span className={`flex items-center gap-2 ${accent.heading} text-[10px] font-black uppercase tracking-[0.3em] mb-4`}>
                    <span className={`inline-flex ${accent.heading}`} aria-hidden="true">{section.icon}</span>
                    {section.title}
                  </span>
                  <div className="flex flex-col gap-1.5 w-full">
                    {section.links.map((link) => {
                      const external = link.href.startsWith('http');
                      const active = !external && isActive(link.href);
                      const className = `group flex items-center justify-center sm:justify-start gap-3 px-4 py-1.5 rounded-lg border font-header text-sm font-bold transition-all duration-300 cursor-pointer hover:-translate-y-0.5 active:scale-95 ${
                        active
                          ? `${accent.active} hover:text-white`
                          : `border-transparent text-white ${accent.hover}`
                      }`;
                      const content = (
                        <>
                          <span className={`shrink-0 ${accent.heading} opacity-80 transition-opacity duration-300 group-hover:opacity-100`}>
                            {link.icon}
                          </span>
                          <span className="tracking-wide">{link.name}</span>
                          {external && <ExternalLink className="w-3 h-3 opacity-50 shrink-0" />}
                        </>
                      );
                      return external ? (
                        <a key={link.name} href={link.href} target="_blank" rel="noopener noreferrer" className={className}>
                          {content}
                        </a>
                      ) : (
                        <Link key={link.name} href={link.href} prefetch={link.href === '/' ? undefined : false} className={className}>
                          {content}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Global Controls & Bottom Bar */}
        <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent my-8" />

        {/* MINI NAVBAR inferior: fila de enlaces rápidos (estilo footer de ciszubot/muzicmania) */}
        <nav aria-label={dict.footer.legal} className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 mb-6">
          {FOOTER_SECTIONS(dict).find(s => s.title === dict.footer.legal)?.links.map((link) => {
            const external = link.href.startsWith('http');
            const active = !external && isActive(link.href);
            return (
              <Link
                key={link.name}
                href={link.href}
                prefetch={false}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold uppercase tracking-widest transition-all duration-300 ${
                  active
                    ? 'border-brand-light/60 bg-brand-light/15 text-brand-light'
                    : 'border-transparent text-white/70 hover:border-brand-light/40 hover:bg-brand-light/10 hover:text-brand-light'
                }`}
              >
                <span className="text-brand-light shrink-0">{link.icon}</span>
                {link.name}
              </Link>
            );
          })}
        </nav>

        <div className="flex flex-col items-center justify-center gap-6 pb-6 text-center">

          {/* Theme + Language triggers */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                const next = theme === 'dark' ? 'light' : 'dark';
                toast(next === 'dark' ? 'Modo oscuro activado' : 'Modo claro activado', 'info');
                setTheme(next);
              }}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all duration-500 cursor-pointer border group ${
                theme === 'dark' ? 'bg-[#0a0a14]/98 border-white/10 hover:rotate-12' : 'bg-yellow-400 border-yellow-500 hover:scale-110'
              }`}
              aria-label={dict.common.toggleTheme}
              title={dict.common.toggleTheme}
            >
              {theme === 'dark' ? (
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

            <button
              onClick={() => { setIsMenuOpen(true); setSidebarView('lang'); }}
              className="group flex items-center gap-3 px-3 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-full transition-all duration-300 shadow-lg cursor-pointer"
              title="Idioma"
            >
              <Globe className="w-5 h-5 transition-transform duration-500 group-hover:rotate-12 text-white/70" />
              <span className="text-gray-400 group-hover:text-white uppercase tracking-widest text-xs font-bold">LANG</span>
            </button>
          </div>

          {/* Copyright */}
          <div className="text-center space-y-2">
            <p className="text-white text-[10px] sm:text-[11px] font-bold uppercase tracking-widest leading-loose">
              <span className="text-brand-light">&copy;</span>{' '}
              2024-{new Date().getFullYear()}{' '}
              <a href={EXTERNAL_LINKS.ciszunetwork} target="_blank" rel="noopener noreferrer"
                className="text-brand-light font-black transition-colors cursor-pointer hover:drop-shadow-[0_0_10px_rgba(58,107,240,0.8)]">
                {CISZU_NETWORK.name.toUpperCase()}
              </a>{' '}
              &amp; TODOS LOS DERECHOS RESERVADOS.
            </p>
            <p className="text-white text-[10px] sm:text-[11px] font-bold uppercase tracking-widest leading-loose">
              {(language === 'es-latam' || language === 'es-es') ? (
                <>Hecho con amor por{' '}
                  <a href={CISZUKO_ANTONY.portfolio} target="_blank" rel="noopener noreferrer"
                    className="text-brand-accent font-black transition-colors cursor-pointer hover:drop-shadow-[0_0_10px_rgba(14,185,220,0.8)]">
                    {CISZUKO_ANTONY.name.toUpperCase()}
                  </a>
                  {' '}&middot; respaldado por{' '}
                  <a href={EXTERNAL_LINKS.ciszunetwork} target="_blank" rel="noopener noreferrer"
                    className="text-brand-light font-black transition-colors cursor-pointer hover:drop-shadow-[0_0_10px_rgba(58,107,240,0.8)]">
                    {CISZU_NETWORK.name.toUpperCase()}
                  </a>
                </>
              ) : (
                <>Made with love by{' '}
                  <a href={CISZUKO_ANTONY.portfolio} target="_blank" rel="noopener noreferrer"
                    className="text-brand-accent font-black transition-colors cursor-pointer hover:drop-shadow-[0_0_10px_rgba(14,185,220,0.8)]">
                    {CISZUKO_ANTONY.name.toUpperCase()}
                  </a>
                  {' '}&middot; backed by{' '}
                  <a href={EXTERNAL_LINKS.ciszunetwork} target="_blank" rel="noopener noreferrer"
                    className="text-brand-light font-black transition-colors cursor-pointer hover:drop-shadow-[0_0_10px_rgba(58,107,240,0.8)]">
                    {CISZU_NETWORK.name.toUpperCase()}
                  </a>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
