'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { supabase } from '@/config/supabase';
import { Icon, PROFILE_FRAMES, PROFILE_TITLES, ProfileFrame, ProfileName, notifyLauncherProfile, useToast } from '@ciszu/ui';
import AvatarUploadModal from '@/components/profile/AvatarUploadModal';
import { useT } from '@/hooks/useT';
import { COUNTRIES } from '@/utils/countries';
import { isTrustedImageUrl } from '@/lib/trustedImageHosts';
import { useSeasonT } from '@/lib/seasonI18n';
import { useSeason } from '@/components/season/SeasonProvider';
import { useAppStore } from '@/store/useAppStore';

const LANGUAGES = [
  { code: 'es', label: 'Español' }, { code: 'en', label: 'English' },
  { code: 'pt', label: 'Português' }, { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' }, { code: 'it', label: 'Italiano' },
  { code: 'ja', label: '日本語' }, { code: 'ko', label: '한국어' },
  { code: 'zh', label: '中文' }, { code: 'ru', label: 'Русский' },
  { code: 'ar', label: 'العربية' }, { code: 'hi', label: 'हिन्दी' },
] as const;

const flagFor = (code: string) =>
  code
    .toUpperCase()
    .replace(/./g, (character) => String.fromCodePoint(127397 + character.charCodeAt(0)));

const CARD = 'rounded-2xl border border-border bg-card/80 p-5 shadow-[0_20px_60px_-40px_rgba(0,0,0,0.9)] backdrop-blur-sm sm:p-6';
const LABEL = 'text-[10px] font-black uppercase tracking-[0.2em] text-muted';
const INPUT = 'mt-1 w-full rounded-xl border border-border bg-surface px-4 py-3 text-sm font-bold text-ink outline-none transition focus:border-neon-cyan/60';

export default function MuzicmaniaProfilePanel() {
  const t = useT();
  const router = useRouter();
  const { user, setUser, isHydrated } = useAppStore();
  const { toast } = useToast();
  const { t: st } = useSeasonT();
  const seasonCtx = useSeason();

  const [profileData, setProfileData] = useState<any>(null);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [isBannerModalOpen, setIsBannerModalOpen] = useState(false);
  const [bio, setBio] = useState('');
  const [isSavingBio, setIsSavingBio] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [labelSkin, setLabelSkin] = useState('');
  const [labelAnimated, setLabelAnimated] = useState(false);
  const [profileFrame, setProfileFrame] = useState('muzicmania');
  const [equippedTitle, setEquippedTitle] = useState('');
  const [seasonDecorations, setSeasonDecorations] = useState(true);
  const [ownedFrames, setOwnedFrames] = useState<Set<string>>(() => new Set());
  const [ownedTitles, setOwnedTitles] = useState<Set<string>>(() => new Set());
  const [cosmeticsLoading, setCosmeticsLoading] = useState(false);
  const [country, setCountry] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [loadError, setLoadError] = useState('');

  const safeBannerUrl = (() => {
    try {
      const url = new URL(bannerUrl.trim());
      return url.protocol === 'https:' ? url.toString() : '';
    } catch {
      return '';
    }
  })();
  const safeAvatarUrl = (() => {
    try {
      const url = new URL(typeof profileData?.avatar_url === 'string' ? profileData.avatar_url.trim() : '');
      return url.protocol === 'https:' ? url.toString() : '';
    } catch {
      return '';
    }
  })();

  useEffect(() => {
    if (isHydrated && !user) {
      router.push('/login?redirect=/settings');
    }
  }, [user, isHydrated, router]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user?.id) return;
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url, banner_url, bio, country, languages, role, created_at, updated_at, email_verified, level, xp, high_score, games_played, accuracy, rank, birth_privacy, label_skin, label_skin_animated, profile_frame, equipped_title, social_links, dm_privacy, show_online_status, show_last_seen, season_decorations')
        .eq('id', user.id)
        .maybeSingle();
      if (error) {
        setLoadError(error.message);
        return;
      }
      if (data) {
        setLoadError('');
        setProfileData(data);
        setBio(data.bio || '');
        setDisplayName(data.display_name || '');
        setBannerUrl(data.banner_url || '');
        setLabelSkin(data.label_skin || '');
        setLabelAnimated(Boolean(data.label_skin_animated));
        setProfileFrame(data.profile_frame || 'muzicmania');
        setEquippedTitle(data.equipped_title || '');
        setSeasonDecorations(data.season_decorations !== false);
        setCountry((data.country || '').toUpperCase());
        setLanguages(Array.isArray(data.languages) ? data.languages : []);
      } else {
        setLoadError('Tu perfil no existe todavía en MuzicMania.');
      }
    };
    void fetchProfile();
  }, [user]);

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    setCosmeticsLoading(true);
    fetch(`/api/inventory/${user.id}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { inventory: [] }))
      .then((data: { inventory?: Array<{ item?: { category?: string; asset_key?: string } | null }> }) => {
        if (!alive) return;
        const frames = new Set<string>();
        const titles = new Set<string>();
        for (const row of data.inventory ?? []) {
          if (row.item?.category === 'profile_frame' && row.item.asset_key) frames.add(row.item.asset_key);
          if (row.item?.category === 'title' && row.item.asset_key) titles.add(row.item.asset_key);
        }
        setOwnedFrames(frames);
        setOwnedTitles(titles);
      })
      .catch(() => { /* sin inventario: solo marcos gratis */ })
      .finally(() => { if (alive) setCosmeticsLoading(false); });
    return () => { alive = false; };
  }, [user?.id]);

  useEffect(() => {
    if (typeof window === 'undefined' || window.parent === window) return;
    const dirty = Boolean(profileData) && (
      displayName !== (profileData.display_name || '') ||
      bio !== (profileData.bio || '') ||
      bannerUrl !== (profileData.banner_url || '') ||
      labelSkin !== (profileData.label_skin || '') ||
      labelAnimated !== Boolean(profileData.label_skin_animated) ||
      profileFrame !== (profileData.profile_frame || 'muzicmania') ||
      equippedTitle !== (profileData.equipped_title || '') ||
      country !== (profileData.country || '').toUpperCase() ||
      JSON.stringify(languages) !== JSON.stringify(Array.isArray(profileData.languages) ? profileData.languages : [])
    );
    window.parent.postMessage({ type: 'muzic-dirty', dirty }, window.location.origin);
  }, [bio, bannerUrl, country, displayName, equippedTitle, labelAnimated, labelSkin, languages, profileData, profileFrame]);

  if (!isHydrated || !user) return null;

  if (!profileData) {
    return (
      <div className={`${CARD} text-center`}>
        {loadError ? (
          <p className="text-sm text-red-300">No se pudo cargar tu perfil: {loadError}</p>
        ) : (
          <p className="text-sm text-muted">Cargando tu perfil…</p>
        )}
      </div>
    );
  }

  const saveProfile = async (patch: Record<string, unknown>, message: string) => {
    setIsSavingProfile(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const response = await fetch('/api/profile/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...(session.session?.access_token ? { Authorization: `Bearer ${session.session.access_token}` } : {}) },
        body: JSON.stringify(patch),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.issue || data.error || 'No se pudo guardar.');
      setProfileData((current: any) => ({ ...current, ...(data.profile ?? patch) }));
      if ('label_skin' in patch || 'label_skin_animated' in patch || 'profile_frame' in patch) {
        notifyLauncherProfile({
          ...('label_skin' in patch ? { label_skin: (patch.label_skin as string | null | undefined) ?? null } : {}),
          ...('label_skin_animated' in patch ? { label_skin_animated: Boolean(patch.label_skin_animated) } : {}),
          ...('profile_frame' in patch ? { profile_frame: (patch.profile_frame as string | undefined) ?? 'muzicmania' } : {}),
        });
      }
      if (patch.display_name && user) setUser({ ...user, display_name: String(patch.display_name) });
      toast(message, 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo guardar.', 'error');
      throw cause;
    } finally {
      setIsSavingProfile(false);
    }
  };

  const usingCustomColor = labelSkin.startsWith('#');
  const previewSkin = labelSkin === 'rainbow' || usingCustomColor ? labelSkin : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-header text-2xl font-black uppercase italic tracking-tighter text-neon-blue">DATOS DE CUENTA</h2>
        <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">Configuración base de tu identidad.</p>
      </div>

      <div className={CARD}>
        <label className={LABEL}>{t.pages.profileSettings.profilePic}</label>
        <div className="mt-3 flex flex-wrap items-center gap-5">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-white/20 bg-black">
            {safeAvatarUrl ? (
              <Image src={safeAvatarUrl} alt="Avatar" fill className="object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-tr from-neon-blue/20 to-neon-purple/20 font-header text-3xl font-black text-neon-cyan">
                {user.display_name?.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="max-w-xs text-[10px] font-bold uppercase tracking-widest text-muted">{t.pages.profileSettings.uploadHint}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setIsAvatarModalOpen(true)} className="rounded-xl border border-border bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-ink transition hover:bg-white/10">
                {t.pages.profileSettings.changePhoto}
              </button>
              <button type="button" onClick={() => setIsAvatarModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-4 py-2 text-[10px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black">
                <Icon name="edit" size={13} /> Editar foto
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className={CARD}>
        <div className="flex items-center justify-between gap-3">
          <label className={LABEL}>{t.pages.profileSettings.usernameLabel}</label>
          <span className="rounded-full border border-border bg-black/30 px-3 py-1 text-[9px] font-bold text-muted">{t.pages.profileSettings.usernameCooldown}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <input type="text" defaultValue={`@${user.username}`} disabled className="min-w-0 flex-1 rounded-xl border border-border bg-black/40 px-5 py-3 font-header font-bold text-ink opacity-60" />
          <button disabled className="cursor-not-allowed rounded-xl border border-neon-blue/30 bg-neon-blue/10 px-6 py-3 text-[10px] font-black uppercase tracking-widest text-neon-blue opacity-50">{t.pages.profileSettings.changeUsernameBtn}</button>
        </div>
      </div>

      <div className={CARD}>
        <div className="flex items-center justify-between gap-3">
          <label className={LABEL}>{t.pages.profileSettings.bioLabel}</label>
          <span className="text-[9px] font-bold text-muted">{bio.length}/160</span>
        </div>
        <textarea
          value={bio}
          onChange={(event) => setBio(event.target.value)}
          maxLength={160}
          placeholder={t.pages.profileSettings.phBio}
          className="mt-3 h-24 w-full resize-none rounded-xl border border-border bg-black/40 px-5 py-3 text-sm font-bold text-ink outline-none placeholder:text-muted/50"
        />
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            disabled={isSavingBio || bio === (profileData.bio || '')}
            onClick={async () => {
              setIsSavingBio(true);
              try {
                await saveProfile({ bio }, t.pages.profileSettings.toastBioSaved);
              } finally {
                setIsSavingBio(false);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-neon-blue/30 bg-neon-blue/10 px-5 py-2 text-[10px] font-black uppercase tracking-widest text-neon-blue transition hover:bg-neon-blue hover:text-black disabled:opacity-50"
          >
            <Icon name="check" size={15} /> {isSavingBio ? t.pages.profileSettings.saving : t.pages.profileSettings.saveBioBtn}
          </button>
        </div>
      </div>

      <div className={`${CARD} space-y-5`}>
        <label className={LABEL}>{t.pages.profileSettings.publicProfile}</label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-muted">
            {t.pages.profileSettings.visibleName}
            <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={40} className={INPUT} />
          </label>
          <label className="text-[9px] font-black uppercase tracking-widest text-muted">
            {t.pages.profileSettings.country}
            <select value={country} onChange={(event) => setCountry(event.target.value)} className={INPUT}>
              <option value="">{t.pages.profileSettings.noCountry}</option>
              {COUNTRIES.map((entry) => <option key={entry.code} value={entry.code.toUpperCase()}>{flagFor(entry.code)} {entry.name}</option>)}
            </select>
          </label>
        </div>

        <div className="block text-[9px] font-black uppercase tracking-widest text-muted">
          {t.pages.profileSettings.banner}
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <input value={bannerUrl} onChange={(event) => setBannerUrl(event.target.value)} maxLength={500} placeholder="https://..." className="flex-1 rounded-xl border border-border bg-black/40 px-4 py-3 text-sm font-bold text-ink outline-none focus:border-neon-cyan/60" />
            <button
              type="button"
              onClick={() => setIsBannerModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
            >
              <Icon name="camera" size={14} />
              {safeBannerUrl ? 'Editar banner' : t.pages.profileSettings.bannerUpload}
            </button>
          </div>
          <p className="mt-1 text-[9px] font-bold normal-case tracking-normal text-muted">{t.pages.profileSettings.bannerHint}</p>
          {safeBannerUrl && <img src={safeBannerUrl} alt="Banner" className="mt-2 h-28 w-full rounded-xl object-cover" />}
        </div>

        {/* Estilo de nombre: títulos + label skins unificados en un solo bloque */}
        <div className="rounded-2xl border border-border bg-black/20 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-header text-xs font-black uppercase tracking-widest text-ink">Estilo de nombre</p>
            <p className="text-[8px] font-bold uppercase tracking-widest text-muted">
              {cosmeticsLoading ? 'Cargando…' : `${ownedTitles.size} estilo(s) de nombre en inventario`}
            </p>
          </div>
          <div className="mt-3 rounded-xl border border-border bg-black/30 px-4 py-3">
            <p className={LABEL}>Vista previa</p>
            <ProfileName
              name={displayName || user.display_name || user.username || 'Tu nombre'}
              skin={previewSkin}
              title={equippedTitle || null}
              animated={labelAnimated}
              as="span"
              className="mt-1 block truncate font-header text-lg font-black italic tracking-tight text-white"
            />
          </div>

          <div className="mt-4">
            <p className={LABEL}>Títulos disponibles</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => { setEquippedTitle(''); setLabelSkin(''); }}
                className={`rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                  !equippedTitle && !previewSkin ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan' : 'border-border text-muted hover:border-white/25'
                }`}
              >
                Sin estilo
              </button>
              {PROFILE_TITLES.filter((title) => ownedTitles.has(title.id) || profileData?.equipped_title === title.id).map((title) => (
                <button
                  key={title.id}
                  type="button"
                  onClick={() => { setEquippedTitle(title.id); setLabelSkin(''); }}
                  className={`rounded-full border p-0.5 transition ${
                    equippedTitle === title.id ? 'border-neon-cyan/70 bg-neon-cyan/10 ring-2 ring-neon-cyan/25' : 'border-border hover:border-white/30'
                  }`}
                  title={`Equipar estilo ${title.label}`}
                >
                  <ProfileName name={displayName || user.display_name || user.username || 'Tu nombre'} title={title.id} animated as="span" className="block max-w-[11rem] truncate px-2 py-1 font-header text-[11px] font-black italic tracking-tight text-white" />
                </button>
              ))}
            </div>
            {!cosmeticsLoading && ownedTitles.size === 0 && (
              <p className="mt-2 text-[9px] font-bold normal-case tracking-normal text-muted">
                Aún no tienes estilos de nombre. Cómpralos en Twangies o equípalos desde tu inventario.
              </p>
            )}
          </div>

          <div className="mt-4">
            <p className={LABEL}>Skins de nombre</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => { setEquippedTitle(''); setLabelSkin(''); }}
                className={`rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                  !equippedTitle && !previewSkin ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan' : 'border-border text-muted hover:border-white/25'
                }`}
              >
                {t.pages.profileSettings.skinOff}
              </button>
              <button
                type="button"
                onClick={() => { setEquippedTitle(''); setLabelSkin('rainbow'); }}
                className={`rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                  labelSkin === 'rainbow' && !equippedTitle ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan' : 'border-border text-muted hover:border-white/25'
                }`}
              >
                {t.pages.profileSettings.skinRainbow}
              </button>
              <button
                type="button"
                onClick={() => { setEquippedTitle(''); setLabelSkin(usingCustomColor ? labelSkin : '#22d3ee'); }}
                className={`rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                  usingCustomColor && !equippedTitle ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan' : 'border-border text-muted hover:border-white/25'
                }`}
              >
                {t.pages.profileSettings.skinCustom}
              </button>
              {usingCustomColor && !equippedTitle && (
                <input
                  type="color"
                  value={labelSkin}
                  onChange={(event) => setLabelSkin(event.target.value)}
                  aria-label="Color del nombre"
                  className="h-9 w-12 cursor-pointer rounded-xl border border-border bg-black/40"
                />
              )}
            </div>
            <p className="mt-1 text-[9px] font-bold normal-case tracking-normal text-muted">{t.pages.profileSettings.skinHint}</p>
            <label className="mt-2 flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-muted">
              <input type="checkbox" checked={labelAnimated} onChange={(event) => setLabelAnimated(event.target.checked)} className="h-4 w-4 accent-cyan-400" />
              Animado
            </label>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className={LABEL}>Marco de perfil</p>
            <p className="text-[8px] font-bold uppercase tracking-widest text-muted">
              {cosmeticsLoading ? 'Cargando inventario…' : `${ownedFrames.size} premium desbloqueado(s)`}
            </p>
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
            {PROFILE_FRAMES.map((frame) => {
              const owned = !frame.premium || ownedFrames.has(frame.id) || profileData?.profile_frame === frame.id;
              return (
                <button
                  key={frame.id}
                  type="button"
                  disabled={!owned}
                  onClick={() => setProfileFrame(frame.id)}
                  title={owned ? frame.label : `${frame.label} · bloqueado (cómpralo en Twangies)`}
                  className={`relative flex flex-col items-center gap-1 rounded-xl border p-2 text-[7px] font-black uppercase tracking-widest transition ${
                    profileFrame === frame.id
                      ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan'
                      : owned
                        ? 'border-border text-muted hover:border-white/25'
                        : 'cursor-not-allowed border-border/50 text-muted/40 opacity-60'
                  }`}
                >
                  <ProfileFrame frame={frame.id} padding={2}>
                    <span className="block h-8 w-8 rounded-full bg-white/10" />
                  </ProfileFrame>
                  <span className="truncate">{frame.label}</span>
                  {!owned && <span className="absolute right-1 top-1 text-[8px]" aria-hidden="true">🔒</span>}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className={LABEL}>{t.pages.profileSettings.languages}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {LANGUAGES.map((entry) => {
              const active = languages.includes(entry.code);
              return (
                <button
                  key={entry.code}
                  type="button"
                  onClick={() => setLanguages((current) => active ? current.filter((code) => code !== entry.code) : [...current, entry.code])}
                  className={`rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest ${
                    active ? 'border-neon-cyan/50 bg-neon-cyan/10 text-neon-cyan' : 'border-border text-muted'
                  }`}
                >
                  {entry.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-black/20 p-4">
          <p className="text-[9px] font-black uppercase tracking-widest text-muted">{st('seasonalDecorations')}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-[9px] font-bold normal-case tracking-normal text-muted">{st('decorationsHint')}</p>
            <button
              type="button"
              disabled={isSavingProfile}
              onClick={() => {
                const next = !seasonDecorations;
                setSeasonDecorations(next);
                void seasonCtx.setDecorationsOn(next).then(() => {
                  toast(st(next ? 'seasonalDecorationsOn' : 'seasonalDecorationsOff'), 'success');
                });
              }}
              className={`rounded-xl border px-4 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                seasonDecorations
                  ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                  : 'border-border bg-white/5 text-muted hover:text-ink'
              }`}
            >
              {seasonDecorations ? st('seasonalDecorationsOn') : st('seasonalDecorationsOff')}
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            disabled={isSavingProfile || displayName.trim().length === 0}
            onClick={() => {
              if (bannerUrl && !isTrustedImageUrl(bannerUrl)) {
                toast(t.pages.profileSettings.toastTrustedHost, 'error');
                return;
              }
              void saveProfile({
                display_name: displayName.trim(),
                banner_url: bannerUrl || null,
                country: country || null,
                languages,
                label_skin: equippedTitle ? null : (labelSkin || null),
                label_skin_animated: labelAnimated,
                profile_frame: profileFrame,
                equipped_title: equippedTitle || null,
                season_decorations: seasonDecorations,
              }, t.pages.profileSettings.toastProfileSaved).catch(() => undefined);
            }}
            className="rounded-xl border border-neon-cyan/30 bg-neon-cyan/20 px-6 py-2.5 text-[10px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black disabled:opacity-50"
          >
            {isSavingProfile ? t.pages.profileSettings.saving : t.pages.profileSettings.saveProfileBtn}
          </button>
        </div>
      </div>

      <AvatarUploadModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        userId={user.id}
        variant="avatar"
        onUploadSuccess={(url) => {
          setProfileData({ ...profileData, avatar_url: url });
          setUser({ ...user, avatar_url: url });
          toast(t.pages.profileSettings.toastAvatarUpdated, 'success');
        }}
      />
      <AvatarUploadModal
        isOpen={isBannerModalOpen}
        onClose={() => setIsBannerModalOpen(false)}
        userId={user.id}
        variant="banner"
        onUploadSuccess={(url) => {
          setBannerUrl(url);
          setProfileData({ ...profileData, banner_url: url });
          toast(t.pages.profileSettings.toastBannerSaved, 'success');
        }}
      />
    </div>
  );
}
