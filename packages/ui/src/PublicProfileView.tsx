'use client';

import { useState } from 'react';
import { Icon } from './Icon';
import { PresenceBadge } from './PresenceBadge';
import { ProfileFrame } from './ProfileFrame';
import { ProfileName } from './ProfileName';
import { GuestAvatarIcon } from './ProfileAvatar';
import { countryByCode } from './countries';

export interface PublicProfileData {
  id: string;
  username?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bio?: string | null;
  country?: string | null;
  languages?: string[] | null;
  role?: string | null;
  createdAt?: string | null;
  emailVerified?: boolean | null;
  labelSkin?: string | null;
  labelSkinAnimated?: boolean | null;
  profileFrame?: string | null;
  equippedTitle?: string | null;
  socialLinks?: Record<string, string> | null;
  /** Cuenta validada con código de creador de contenido (etiqueta CC). */
  creatorContent?: boolean;
}

export interface PublicProfileViewProps {
  profile: PublicProfileData;
  siteName: string;
  backHref?: string;
  backLabel?: string;
  publicLabel?: string;
  description?: string;
  accentTextClass?: string;
  accentBorderClass?: string;
  glowClass?: string;
  isPrivate?: boolean;
  presenceSite?: string;
  creatorContent?: boolean;
  accountTags?: string[];
  isBot?: boolean;
}

const ACCOUNT_TAG_STYLES: Record<string, { label: string; className: string; icon: string }> = {
  official: { label: 'VERIFICADO OFICIAL', className: 'border-emerald-300/50 bg-gradient-to-r from-sky-500/25 via-emerald-400/20 to-cyan-400/20 text-emerald-100', icon: 'verified' },
  verified: { label: 'VERIFICADO', className: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300', icon: 'verified' },
  levelpublisher: { label: 'PUBLICADOR DE NIVELES', className: 'border-cyan-300/45 bg-gradient-to-r from-cyan-400/20 to-blue-500/10 text-cyan-100', icon: 'rocket' },
  authorartist: { label: 'ARTISTA / AUTOR', className: 'border-fuchsia-300/45 bg-gradient-to-r from-fuchsia-400/20 to-purple-500/10 text-fuchsia-100', icon: 'palette' },
  premium: { label: 'PREMIUM', className: 'border-fuchsia-300/50 bg-gradient-to-r from-blue-500/30 via-purple-500/30 to-fuchsia-500/30 text-fuchsia-50', icon: 'star' },
  beta_tester: { label: 'BETA TESTER', className: 'border-sky-300/40 bg-sky-400/10 text-sky-200', icon: 'shield' },
  anticheat: { label: 'ANTICHEAT', className: 'border-orange-400/40 bg-orange-500/10 text-orange-200', icon: 'shield' },
  automod: { label: 'AUTOMOD', className: 'border-violet-400/45 bg-violet-500/15 text-violet-200', icon: 'shield' },
};

const LANGUAGE_LABELS: Record<string, string> = {
  es: 'Español', en: 'English', pt: 'Português', fr: 'Français', de: 'Deutsch', it: 'Italiano',
  ja: '日本語', ko: '한국어', zh: '中文', ru: 'Русский', ar: 'العربية', hi: 'हिन्दी',
};

export function PublicProfileView({
  profile,
  siteName,
  backHref = '/',
  backLabel = 'Volver al inicio',
  publicLabel = 'Perfil público',
  description,
  accentTextClass = 'text-neon-blue',
  accentBorderClass = 'border-neon-blue/30',
  glowClass = 'bg-neon-blue/10',
  isPrivate = false,
  presenceSite = 'muzicmania',
  creatorContent = false,
  accountTags = [],
  isBot: isBotProp = false,
}: PublicProfileViewProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const displayName = profile.displayName?.trim() || profile.username || 'Usuario';
  const initial = displayName.charAt(0).toUpperCase();
  const role = (profile.role ?? '').toLowerCase();
  const isBot = isBotProp || role === 'bot';
  const roleStyle = role === 'owner'
    ? 'border-purple-400/45 bg-purple-500/15 text-purple-200'
    : role === 'admin'
      ? 'border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200'
      : role === 'mod'
        ? 'border-orange-400/40 bg-orange-400/10 text-orange-200'
        : role === 'bot'
          ? 'border-violet-400/45 bg-violet-500/15 text-violet-200'
          : 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200';
  const isStaff = !isBot && ['owner', 'admin', 'mod', 'staff'].includes(role);
  const isVip = !isBot && (['owner', 'admin', 'vip', 'premium', 'business'].includes(role) || accountTags.some((tag) => String(tag).toLowerCase() === 'premium'));
  const isOfficial = accountTags.some((tag) => String(tag).toLowerCase() === 'official');
  const showVerified = isOfficial || accountTags.some((tag) => String(tag).toLowerCase() === 'verified') || Boolean(profile.emailVerified);
  const isNew = !isBot && Boolean(profile.createdAt) && Date.now() - Date.parse(profile.createdAt as string) < 3 * 24 * 60 * 60 * 1000;
  const languages = isBot ? [] : (Array.isArray(profile.languages) ? profile.languages : []);
  const country = isBot ? null : countryByCode(profile.country);
  const bioText = profile.bio?.trim() || (isBot ? 'Cuenta bot oficial.' : `I'm using ${siteName}`);
  const publicTagKeys = Array.from(new Set(accountTags.map((tag) => String(tag).toLowerCase()))).filter((tag) => Boolean(ACCOUNT_TAG_STYLES[tag]) && !['official', 'verified', 'premium'].includes(tag));
  const socialLinks = profile.socialLinks && typeof profile.socialLinks === 'object'
    ? Object.entries(profile.socialLinks).filter(([, value]) => typeof value === 'string' && value.length > 0)
    : [];

  const copyUsername = async () => {
    if (!profile.username) return;
    try {
      await navigator.clipboard.writeText(profile.username);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard bloqueado */
    }
  };

  if (isPrivate) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-20">
        <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center shadow-2xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-neon-blue/40 bg-neon-blue/10 text-neon-blue">
            <Icon name="lock" size={26} />
          </div>
          <h1 className="mt-4 font-header text-xl font-black uppercase tracking-widest text-white">
            Perfil privado
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-white/50">
            Este usuario decidió mantener su perfil privado. No puedes ver su información, actividad ni logros.
          </p>
          <a
            href={backHref}
            className="mt-6 inline-flex items-center justify-center rounded-xl border border-white/15 px-5 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-white transition hover:border-neon-blue/60"
          >
            {backLabel}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-16">
      <a
        href={backHref}
        className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-white/50 transition hover:text-white"
      >
        <Icon name="home" size={14} />
        {backLabel}
      </a>

      <section
        className={
          'relative mt-6 overflow-hidden rounded-3xl border bg-white/[0.04] p-8 text-center shadow-2xl sm:p-12 ' +
          accentBorderClass
        }
      >
        {profile.bannerUrl && !isBot && <img src={profile.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <div className={'pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl ' + glowClass} />
        <div className="relative flex flex-col items-center gap-4">
          <div className="relative">
            <ProfileFrame frame={isBot ? 'muzicmania' : (profile.profileFrame ?? 'muzicmania')} padding={4}>
              <div className="relative h-28 w-28 overflow-hidden rounded-full bg-white/5">
                {profile.avatarUrl && !avatarFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt={displayName}
                    className="h-full w-full object-cover"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : avatarFailed ? (
                  <span className={'flex h-full w-full items-center justify-center ' + accentTextClass}>
                    <GuestAvatarIcon className="h-14 w-14" />
                  </span>
                ) : (
                  <span className={'flex h-full w-full items-center justify-center text-4xl font-black ' + accentTextClass}>
                    {initial}
                  </span>
                )}
              </div>
            </ProfileFrame>
            {!isBot && <PresenceBadge userId={profile.id} website={presenceSite} size={24} className="absolute bottom-0 right-0 z-10" />}
          </div>

          <div className="w-full">
            <p className={'text-[10px] font-black uppercase tracking-[0.3em] ' + accentTextClass}>{publicLabel}</p>
            <ProfileName
              name={displayName}
              skin={isBot ? null : profile.labelSkin}
              title={isBot ? null : profile.equippedTitle}
              animated={!isBot && Boolean(profile.labelSkinAnimated)}
              as="h1"
              className="mt-1 text-3xl font-black tracking-tight text-white sm:text-4xl"
            />
            {profile.username && (
              <div className="mt-1 flex items-center justify-center gap-2">
                <p className="text-sm font-semibold text-white/50 normal-case">@{profile.username}</p>
                <button
                  type="button"
                  onClick={() => void copyUsername()}
                  className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-white/45 transition hover:border-white/30 hover:text-white"
                  aria-label="Copiar nombre de usuario"
                  title={copied ? 'Copiado' : 'Copiar usuario'}
                >
                  <Icon name={copied ? 'check' : 'copy'} size={12} />
                </button>
              </div>
            )}

            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {['owner', 'admin', 'mod', 'bot', 'staff'].includes(role) && (
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${roleStyle}`}>
                  <Icon name={role === 'owner' ? 'crown' : 'shield'} size={10} />
                  {role.toUpperCase()}
                </span>
              )}
              {!isBot && (profile.creatorContent || creatorContent) && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/50 bg-gradient-to-r from-amber-300/20 via-yellow-300/15 to-purple-400/20 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-amber-100">
                  <Icon name="star" size={10} /> CREATOR CONTENT (CC)
                </span>
              )}
              {publicTagKeys.map((key) => (
                <span key={key} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${ACCOUNT_TAG_STYLES[key].className}`}>
                  <Icon name={ACCOUNT_TAG_STYLES[key].icon} size={10} /> {ACCOUNT_TAG_STYLES[key].label}
                </span>
              ))}
              {isStaff && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                  <Icon name="shield" size={10} /> STAFF
                </span>
              )}
              {isVip && (
                <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/50 bg-gradient-to-r from-blue-500/35 via-purple-500/35 to-fuchsia-500/35 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-fuchsia-50">
                  <Icon name="star" size={10} /> PREMIUM
                </span>
              )}
              {showVerified && (
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${isOfficial ? ACCOUNT_TAG_STYLES.official.className : ACCOUNT_TAG_STYLES.verified.className}`}>
                  <Icon name="verified" size={10} /> {isOfficial ? 'VERIFICADO OFICIAL' : 'VERIFICADO'}
                </span>
              )}
              {isNew && <span className="rounded-full border border-lime-400/40 bg-lime-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-lime-300">NUEVO</span>}
              {country && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/55">
                  <span aria-hidden="true">{country.flag}</span> {country.name}
                </span>
              )}
            </div>

            {languages.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-sky-300/70">
                  <Icon name="globe" size={10} /> IDIOMAS
                </span>
                {languages.map((language) => (
                  <span key={language} className="rounded-full border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-sky-200">
                    {LANGUAGE_LABELS[language] ?? language}
                  </span>
                ))}
              </div>
            )}

            <p className="mx-auto mt-3 max-w-sm whitespace-pre-line rounded-xl border border-white/10 bg-white/5 p-3 text-xs font-semibold leading-relaxed text-white/45">
              {bioText}
            </p>

            {isBot && (
              <p className="mx-auto mt-3 max-w-sm rounded-xl border border-violet-400/30 bg-violet-500/10 p-3 text-[8px] font-black uppercase tracking-widest leading-relaxed text-violet-200">
                Cuenta bot oficial · perfil básico sin seguidores, logros ni denuncias
              </p>
            )}

            {!isBot && (
              <div className="mt-3 flex flex-wrap justify-center gap-2 text-[8px] font-bold uppercase tracking-widest text-white/40">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/5 bg-white/5 px-3 py-1.5">
                  <Icon name="calendar" size={12} className={accentTextClass} />
                  Miembro desde {profile.createdAt ? new Date(profile.createdAt).getFullYear() : '-'}
                </span>
              </div>
            )}

            {!isBot && (
              <div className="mt-3 rounded-xl border border-white/10 bg-black/20 p-2.5 text-left">
                <p className="mb-1.5 text-[7px] font-black uppercase tracking-[0.25em] text-white/30">Redes sociales</p>
                {socialLinks.length > 0 ? (
                  <div className="flex flex-wrap justify-center gap-1.5">
                    {socialLinks.map(([key, url]) => (
                      <a key={key} href={url} target="_blank" rel="noreferrer noopener" className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/55 transition hover:text-white">
                        {key === 'website' ? 'Web' : key}
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-[8px] font-bold uppercase tracking-widest text-white/25">Sin redes vinculadas.</p>
                )}
              </div>
            )}
          </div>

          <span
            className={
              'inline-flex items-center gap-2 rounded-full border bg-black/20 px-3 py-1 text-[10px] font-bold uppercase tracking-widest ' +
              accentBorderClass +
              ' ' +
              accentTextClass
            }
          >
            <Icon name="verified" size={12} />
            CISZU ID · {siteName}
          </span>
          {description && <p className="max-w-sm text-[9px] font-bold uppercase tracking-widest text-white/25">{description}</p>}
        </div>
      </section>
    </div>
  );
}

export default PublicProfileView;
