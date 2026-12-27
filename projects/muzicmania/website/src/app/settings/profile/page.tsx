'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import { useAppStore } from '@/store/useAppStore';
import { useRouter } from 'next/navigation';
import { supabase } from '@/config/supabase';
import { Icon, PROFILE_FRAMES, PROFILE_TITLES, ProfileFrame, ProfileTitle, notifyLauncherProfile, useToast, performLogout, ApiTokensSection } from '@ciszu/ui';
import AvatarUploadModal from '@/components/profile/AvatarUploadModal';
import Image from 'next/image';
import { usePageTitle } from '@/lib/usePageTitle';
import { useT } from '@/hooks/useT';
import { COUNTRIES } from '@/utils/countries';
import { isTrustedImageUrl } from '@/lib/trustedImageHosts';
import SettingsHeader from '@/components/layout/SettingsHeader';
import { useSeasonT } from '@/lib/seasonI18n';
import { useSeason } from '@/components/season/SeasonProvider';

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


export default function ProfileSettingsPage() {
  const t = useT();
  usePageTitle('PROFILE');
  const { user,  setUser,  isHydrated } = useAppStore();
  const { toast } = useToast();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState('account');
  const [showUUID, setShowUUID] = useState(false);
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
  const { t: st } = useSeasonT();
  const seasonCtx = useSeason();
  const [ownedFrames, setOwnedFrames] = useState<Set<string>>(() => new Set());
  const [ownedTitles, setOwnedTitles] = useState<Set<string>>(() => new Set());
  const [cosmeticsLoading, setCosmeticsLoading] = useState(false);
  const [country, setCountry] = useState('');
  const [languages, setLanguages] = useState<string[]>([]);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Solo HTTPS: evita que un banner/avatar con `javascript:`, `data:` u otro
  // esquema llegue al `<img src>` (CodeQL: XSS vía DOM).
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
      router.push('/login?redirect=/settings/profile');
    }
  }, [user, isHydrated, router]);

  useEffect(() => {
    const fetchProfile = async () => {
      if (user?.id) {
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
      }
    };
    fetchProfile();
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
      <MainLayout>
        <div className="mx-auto max-w-xl px-4 py-24 text-center">
          <h2 className="font-header text-2xl font-black uppercase tracking-widest text-white">Configuración</h2>
          {loadError ? (
            <p className="mt-4 text-sm text-red-300">
              No se pudo cargar tu perfil: {loadError}
            </p>
          ) : (
            <p className="mt-4 text-sm text-gray-400">Cargando tu perfil…</p>
          )}
        </div>
      </MainLayout>
    );
  }

  const tabs: { id: string; label: string; icon: React.ReactNode; color?: string }[] = [
    { id: 'account', label: t.pages.profileSettings.tabAccount, icon: <Icon name="user" size={16} />, color: 'text-neon-blue' },
    { id: 'privacy', label: t.pages.profileSettings.tabPrivacy, icon: <Icon name="lock" size={16} />, color: 'text-neon-purple' },
    { id: 'notifications', label: t.pages.profileSettings.notificationsTitle, icon: <Icon name="bell" size={16} />, color: 'text-yellow-400' },
    { id: 'info', label: t.pages.profileSettings.detailedInfo, icon: <Icon name="info" size={16} />, color: 'text-sky-400' },
    { id: 'help', label: t.pages.profileSettings.helpSupport, icon: <Icon name="help" size={16} />, color: 'text-emerald-400' },
    { id: 'danger', label: t.pages.profileSettings.dangerZone, icon: <Icon name="warning" size={16} />, color: 'text-red-400' },
  ];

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

  const handleLogout = async () => {
    await performLogout(supabase);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'account':
        return (
          <div className="space-y-10 relative z-10">
            <div>
              <h2 className="text-2xl font-header font-black text-neon-blue italic tracking-tighter">{t.pages.profileSettings.accountData}</h2>
              <p className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">{t.pages.profileSettings.accountDataDesc}</p>
            </div>
            
            <div className="space-y-6">
              
              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white">{t.pages.profileSettings.profilePic}</label>
                <div className="flex items-center gap-6">
                  <div className="relative w-24 h-24 rounded-full bg-black border-2 border-white/20 overflow-hidden group">
                    {safeAvatarUrl ? (
                      <Image src={safeAvatarUrl} alt="Avatar" fill className="object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-tr from-neon-blue/20 to-neon-purple/20 flex items-center justify-center text-3xl font-header font-black text-neon-cyan">
                        {user.display_name?.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <button 
                      onClick={() => setIsAvatarModalOpen(true)}
                      className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Icon name="camera" size={24} className="text-white" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest max-w-xs">
                      {t.pages.profileSettings.uploadHint}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setIsAvatarModalOpen(true)} className="px-4 py-2 bg-white/10 text-white font-bold text-xs uppercase rounded-lg border border-white/20 hover:bg-white/20 transition-all">
                        {t.pages.profileSettings.changePhoto}
                      </button>
                      <button onClick={() => setIsAvatarModalOpen(true)} className="inline-flex items-center gap-1.5 px-4 py-2 bg-neon-cyan/10 text-neon-cyan font-bold text-xs uppercase rounded-lg border border-neon-cyan/30 hover:bg-neon-cyan hover:text-black transition-all">
                        <Icon name="edit" size={13} /> Editar foto
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white">{t.pages.profileSettings.usernameLabel}</label>
                  <span className="text-[9px] font-bold text-gray-500 bg-black/50 px-3 py-1 rounded-full border border-white/10">{t.pages.profileSettings.usernameCooldown}</span>
                </div>
                <div className="flex gap-4">
                  <input type="text" defaultValue={`@${user.username}`} disabled className="w-full bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-white font-header font-bold opacity-50" />
                  <button disabled className="px-6 py-3 bg-neon-blue/20 text-neon-blue font-bold text-xs uppercase rounded-xl border border-neon-blue/30 opacity-50 cursor-not-allowed">{t.pages.profileSettings.changeUsernameBtn}</button>
                </div>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white">{t.pages.profileSettings.bioLabel}</label>
                  <span className="text-[9px] font-bold text-gray-500">{bio.length}/160</span>
                </div>
                <textarea 
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={160}
                  placeholder={t.pages.profileSettings.phBio}
                  className="w-full bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-white font-bold resize-none h-24 placeholder:text-gray-700"
                />
                <div className="flex justify-end">
                  <button 
                    disabled={isSavingBio || bio === (profileData.bio || '')}
                    onClick={async () => {
                      setIsSavingBio(true);
                      try {
                        await saveProfile({ bio }, t.pages.profileSettings.toastBioSaved);
                      } finally {
                        setIsSavingBio(false);
                      }
                    }}
                    className="px-6 py-2 bg-neon-blue/20 text-neon-blue font-bold text-xs uppercase rounded-lg border border-neon-blue/30 hover:bg-neon-blue hover:text-black transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    <Icon name="check" size={16} /> {isSavingBio ? t.pages.profileSettings.saving : t.pages.profileSettings.saveBioBtn}
                  </button>
                </div>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white">{t.pages.profileSettings.publicProfile}</label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">
                    {t.pages.profileSettings.visibleName}
                    <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={40} className="mt-1 w-full bg-black/80 border border-white/10 rounded-xl px-4 py-3 text-white font-bold" />
                  </label>
                  <label className="text-[9px] font-black uppercase tracking-widest text-gray-500">
                    {t.pages.profileSettings.country}
                    <select value={country} onChange={(event) => setCountry(event.target.value)} className="mt-1 w-full bg-black/80 border border-white/10 rounded-xl px-4 py-3 text-white font-bold">
                      <option value="">{t.pages.profileSettings.noCountry}</option>
                      {COUNTRIES.map((entry) => <option key={entry.code} value={entry.code.toUpperCase()}>{flagFor(entry.code)} {entry.name}</option>)}
                    </select>
                  </label>
                </div>
                <div className="block text-[9px] font-black uppercase tracking-widest text-gray-500">
                  {t.pages.profileSettings.banner}
                  <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                    <input value={bannerUrl} onChange={(event) => setBannerUrl(event.target.value)} maxLength={500} placeholder="https://..." className="flex-1 bg-black/80 border border-white/10 rounded-xl px-4 py-3 text-white font-bold" />
                    <button
                      type="button"
                      onClick={() => setIsBannerModalOpen(true)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-4 py-3 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
                    >
                      <Icon name="camera" size={14} />
                      {safeBannerUrl ? 'Editar banner' : t.pages.profileSettings.bannerUpload}
                    </button>
                  </div>
                  <p className="mt-1 text-[9px] font-bold normal-case tracking-normal text-gray-500">
                    {t.pages.profileSettings.bannerHint}
                  </p>
                  {safeBannerUrl && (
                    <img src={safeBannerUrl} alt="Banner" className="mt-2 h-28 w-full rounded-xl object-cover" />
                  )}
                </div>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-gray-500">{t.pages.profileSettings.labelSkin}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <select
                      value={labelSkin.startsWith('#') ? 'custom' : labelSkin}
                      onChange={(event) => setLabelSkin(event.target.value === 'custom' ? '#22d3ee' : event.target.value)}
                      className="rounded-xl border border-white/10 bg-black/80 px-4 py-3 text-white font-bold outline-none focus:border-neon-cyan/50"
                    >
                      <option value="">{t.pages.profileSettings.skinOff}</option>
                      <option value="rainbow">{t.pages.profileSettings.skinRainbow}</option>
                      <option value="custom">{t.pages.profileSettings.skinCustom}</option>
                    </select>
                    {labelSkin.startsWith('#') && (
                      <input
                        type="color"
                        value={labelSkin}
                        onChange={(event) => setLabelSkin(event.target.value)}
                        className="h-11 w-14 cursor-pointer rounded-xl border border-white/10 bg-black/80"
                      />
                    )}
                  </div>
                  <p className="mt-1 text-[9px] font-bold normal-case tracking-normal text-gray-500">
                    {t.pages.profileSettings.skinHint}
                  </p>
                  <label className="mt-2 flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-white/55">
                    <input type="checkbox" checked={labelAnimated} onChange={(event) => setLabelAnimated(event.target.checked)} className="h-4 w-4 accent-cyan-400" />
                    Animado
                  </label>
                </div>
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[9px] font-black uppercase tracking-widest text-gray-500">Marco de perfil</p>
                    <p className="text-[8px] font-bold uppercase tracking-widest text-gray-500">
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
                                ? 'border-white/10 text-white/40 hover:border-white/25'
                                : 'cursor-not-allowed border-white/5 text-white/20 opacity-60'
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
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[9px] font-black uppercase tracking-widest text-gray-500">Título de perfil</p>
                    <p className="text-[8px] font-bold uppercase tracking-widest text-gray-500">
                      {cosmeticsLoading ? 'Cargando…' : `${ownedTitles.size} título(s) en inventario`}
                    </p>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEquippedTitle('')}
                      className={`rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                        !equippedTitle ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan' : 'border-white/10 text-white/40 hover:border-white/25'
                      }`}
                    >
                      Sin título
                    </button>
                    {PROFILE_TITLES.filter((title) => ownedTitles.has(title.id) || profileData?.equipped_title === title.id).map((title) => (
                      <button
                        key={title.id}
                        type="button"
                        onClick={() => setEquippedTitle(title.id)}
                        className={`rounded-full border p-0.5 transition ${
                          equippedTitle === title.id ? 'border-neon-cyan/70 bg-neon-cyan/10 ring-2 ring-neon-cyan/25' : 'border-white/10 hover:border-white/30'
                        }`}
                        title={`Equipar ${title.label}`}
                      >
                        <ProfileTitle title={title.id} size="sm" />
                      </button>
                    ))}
                  </div>
                  {!cosmeticsLoading && ownedTitles.size === 0 && (
                    <p className="mt-2 text-[9px] font-bold normal-case tracking-normal text-gray-500">
                      Aún no tienes títulos. Cómpralos en Twangies o equípalos desde tu inventario.
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-[9px] font-black uppercase tracking-widest text-gray-500">{t.pages.profileSettings.languages}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {LANGUAGES.map((entry) => {
                      const active = languages.includes(entry.code);
                      return <button key={entry.code} type="button" onClick={() => setLanguages((current) => active ? current.filter((code) => code !== entry.code) : [...current, entry.code])} className={`rounded-full border px-3 py-1 text-[9px] font-black uppercase tracking-widest ${active ? 'border-neon-cyan/50 bg-neon-cyan/10 text-neon-cyan' : 'border-white/10 text-white/40'}`}>{entry.label}</button>;
                    })}
                  </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/30 p-4">
                  <p className="text-[9px] font-black uppercase tracking-widest text-gray-400">{st('seasonalDecorations')}</p>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-md text-[9px] font-bold normal-case tracking-normal text-gray-500">{st('decorationsHint')}</p>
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
                          : 'border-white/15 bg-white/5 text-gray-400 hover:text-white'
                      }`}
                    >
                      {seasonDecorations ? st('seasonalDecorationsOn') : st('seasonalDecorationsOff')}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="button" disabled={isSavingProfile || displayName.trim().length === 0} onClick={() => {
                    if (bannerUrl && !isTrustedImageUrl(bannerUrl)) {
                      toast(t.pages.profileSettings.toastTrustedHost, 'error');
                      return;
                    }
                    void saveProfile({ display_name: displayName.trim(), banner_url: bannerUrl || null, country: country || null, languages, label_skin: labelSkin || null, label_skin_animated: labelAnimated, profile_frame: profileFrame, equipped_title: equippedTitle || null, season_decorations: seasonDecorations }, t.pages.profileSettings.toastProfileSaved).catch(() => undefined);
                  }} className="px-6 py-2 bg-neon-cyan/20 text-neon-cyan font-bold text-xs uppercase rounded-lg border border-neon-cyan/30 hover:bg-neon-cyan hover:text-black transition-all disabled:opacity-50">{isSavingProfile ? t.pages.profileSettings.saving : t.pages.profileSettings.saveProfileBtn}</button>
                </div>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <label className="text-[10px] font-black uppercase tracking-[0.2em] text-white">{t.pages.profileSettings.emailPhone}</label>
                <div className="space-y-3">
                  <div className="flex gap-4 items-center">
                    <input type="email" defaultValue={user.email} disabled className="flex-1 bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-white font-header font-bold" />
                    <button className="px-6 py-3 bg-white/10 text-white font-bold text-xs uppercase rounded-xl border border-white/20 hover:bg-white/20 transition-all">{t.pages.profileSettings.verifyNew}</button>
                  </div>
                  <div className="flex gap-4 items-center">
                    <input type="tel" placeholder={t.pages.profileSettings.phAddPhone} disabled className="flex-1 bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-white font-header font-bold placeholder:text-gray-700" />
                    <button className="px-6 py-3 bg-white/10 text-white font-bold text-xs uppercase rounded-xl border border-white/20 hover:bg-white/20 transition-all">{t.pages.profileSettings.addBtn}</button>
                  </div>
                </div>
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

      case 'security':
        return (
          <div className="space-y-10 relative z-10">
            <div>
              <h2 className="text-2xl font-header font-black text-neon-cyan italic tracking-tighter">{t.pages.profileSettings.securityTitle}</h2>
              <p className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">{t.pages.profileSettings.secureDesc}</p>
            </div>

            <div className="space-y-6">
              <ApiTokensSection supabase={supabase as never} site="muzicmania" siteName="MuzicMania" />

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <div className="flex items-center gap-3 text-white mb-2">
                  <Icon name="key" size={20} className="text-neon-cyan" />
                  <h3 className="font-header font-black uppercase text-sm">{t.pages.profileSettings.changePassword}</h3>
                </div>
                <div className="space-y-3">
                  <input type="password" placeholder={t.pages.profileSettings.phOldPassword} className="w-full bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-white font-header font-bold" />
                  <input type="password" placeholder={t.pages.profileSettings.phNewPassword} className="w-full bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-white font-header font-bold" />
                  <input type="password" placeholder={t.pages.profileSettings.phRepeatPassword} className="w-full bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-white font-header font-bold" />
                  <button className="w-full py-3 bg-neon-cyan/20 text-neon-cyan font-bold text-xs uppercase rounded-xl border border-neon-cyan/30 hover:bg-neon-cyan hover:text-black transition-all">{t.pages.profileSettings.updatePassword}</button>
                </div>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 flex items-center justify-between">
                <div>
                  <h3 className="font-header font-black uppercase text-sm text-white mb-1">{t.pages.profileSettings.twoFactor}</h3>
                  <p className="text-[10px] text-gray-500 font-bold">{t.pages.profileSettings.twoFactorDesc}</p>
                </div>
                <button className="px-6 py-3 bg-white/10 text-white font-bold text-xs uppercase rounded-xl border border-white/20 hover:bg-white/20 transition-all">{t.pages.profileSettings.activate}</button>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-header font-black uppercase text-sm text-white">{t.pages.profileSettings.connectedDevices}</h3>
                  <button 
                    onClick={async () => {
                      await supabase.auth.signOut({ scope: 'others' });
                      toast(t.pages.profileSettings.toastSessionsClosed, 'success');
                    }}
                    className="text-[10px] font-black uppercase tracking-widest text-red-400 hover:text-red-300 hover:underline transition-all"
                  >
                    {t.pages.profileSettings.closeOtherSessions}
                  </button>
                </div>
                
                {/* Dispositivo Actual */}
                <div className="flex items-center justify-between p-4 bg-neon-cyan/10 border border-neon-cyan/20 rounded-xl relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-20 h-20 bg-neon-cyan/20 blur-2xl group-hover:bg-neon-cyan/30 transition-all" />
                  <div className="flex items-center gap-4 relative z-10">
                    <Icon name="monitor" size={32} className="text-neon-cyan drop-shadow-sm" />
                    <div>
                      <div className="text-white font-black text-sm uppercase">{t.pages.profileSettings.thisDevice}</div>
                      <div className="text-neon-cyan text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 mt-1">
                        <span className="w-2 h-2 rounded-full bg-neon-cyan animate-pulse" />
                        {t.pages.profileSettings.currentSession}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Otros dispositivos (Simulado visualmente hasta tener tracking en BD) */}
                <div className="flex items-center justify-between p-4 bg-black/50 border border-white/5 rounded-xl group hover:border-white/20 transition-all">
                  <div className="flex items-center gap-4 opacity-50 group-hover:opacity-100 transition-opacity">
                    <Icon name="smartphone" size={32} className="text-gray-500 group-hover:text-white transition-colors" />
                    <div>
                      <div className="text-gray-300 font-black text-sm uppercase">{t.pages.profileSettings.mobileDevice}</div>
                      <div className="text-gray-600 text-[10px] font-bold uppercase tracking-widest">{t.pages.profileSettings.mobileDeviceDesc}</div>
                    </div>
                  </div>
                  <button 
                    onClick={() => toast(`[SISTEMA]: ${t.pages.profileSettings.toastUseCloseAll}`)}
                    className="px-4 py-2 bg-red-500/10 text-red-400 font-bold text-[10px] uppercase rounded-lg hover:bg-red-500 hover:text-white transition-all"
                  >
                    {t.pages.profileSettings.disconnect}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );

      case 'privacy':
        return (
          <div className="space-y-10 relative z-10">
            <div>
              <h2 className="text-2xl font-header font-black text-neon-purple italic tracking-tighter">{t.pages.profileSettings.privacyTitle}</h2>
              <p className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">{t.pages.profileSettings.privacyDesc}</p>
            </div>
            <div className="space-y-4">
              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-header font-black uppercase text-sm text-white mb-1">{t.pages.profileSettings.visibilityTitle}</h3>
                    <p className="text-[10px] text-gray-500 font-bold">{t.pages.profileSettings.visibilityDesc}</p>
                  </div>
                  <select disabled className="bg-black border border-white/20 rounded-xl px-4 py-2 text-white font-header font-bold text-xs outline-none cursor-not-allowed opacity-50">
                    <option>{t.pages.profileSettings.visibilityPublic}</option>
                    <option>{t.pages.profileSettings.visibilityPrivateOpt}</option>
                  </select>
                </div>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-header font-black uppercase text-sm text-white mb-1">{t.pages.profileSettings.birthPrivacy}</h3>
                    <p className="text-[10px] text-gray-500 font-bold">{t.pages.profileSettings.birthPrivacyDesc}</p>
                  </div>
                  <select 
                    value={profileData.birth_privacy || 'private'} 
                    onChange={async (e) => {
                      const newPrivacy = e.target.value;
                      setProfileData({ ...profileData, birth_privacy: newPrivacy });
                      await supabase.from('profiles').update({ birth_privacy: newPrivacy }).eq('id', user.id);
                      toast(t.pages.profileSettings.toastPrivacyUpdated, 'success');
                    }}
                    className="bg-black border border-white/20 rounded-xl px-4 py-2 text-white font-header font-bold text-xs outline-none hover:border-white/40 focus:border-neon-purple transition-all"
                  >
                    <option value="public">{t.pages.profileSettings.publicOpt}</option>
                    <option value="friends">{t.pages.profileSettings.friendsOnly}</option>
                    <option value="private">{t.pages.profileSettings.noOne}</option>
                  </select>
                </div>
              </div>

              <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-header font-black uppercase text-sm text-white mb-1">Mostrar estado de conexión</h3>
                    <p className="text-[10px] text-gray-500 font-bold">Tus amigos y seguidores podrán ver si estás en línea o en «No molestar».</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={profileData.show_online_status !== false}
                    onChange={(e) => void saveProfile({ show_online_status: e.target.checked }, 'Privacidad de conexión actualizada.')}
                    className="h-5 w-5 accent-neon-purple"
                    aria-label="Mostrar estado de conexión"
                  />
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-header font-black uppercase text-sm text-white mb-1">Mostrar última conexión</h3>
                    <p className="text-[10px] text-gray-500 font-bold">Muestra la hora de tu última actividad en las listas y dentro del chat.</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={profileData.show_last_seen !== false}
                    onChange={(e) => void saveProfile({ show_last_seen: e.target.checked }, 'Privacidad de conexión actualizada.')}
                    className="h-5 w-5 accent-neon-purple"
                    aria-label="Mostrar última conexión"
                  />
                </div>
              </div>
            </div>
          </div>
        );

      case 'notifications':
        return (
          <div className="space-y-10 relative z-10">
            <div>
              <h2 className="text-2xl font-header font-black text-yellow-500 italic tracking-tighter">{t.pages.profileSettings.notificationsTitle}</h2>
              <p className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">{t.pages.profileSettings.communityDesc}</p>
            </div>
            <div className="space-y-2">
              {[t.pages.profileSettings.notifNews, t.pages.profileSettings.notifChallenges, t.pages.profileSettings.notifSecurity].map((item, i) => (
                <div key={i} className="flex items-center justify-between bg-white/5 p-4 rounded-xl border border-white/10">
                  <span className="text-sm font-bold text-white uppercase">{item}</span>
                  <input type="checkbox" defaultChecked className="w-5 h-5 accent-yellow-500" />
                </div>
              ))}
            </div>
          </div>
        );

      case 'info':
        return (
          <div className="space-y-10 relative z-10">
            <div>
              <h2 className="text-2xl font-header font-black text-white italic tracking-tighter">{t.pages.profileSettings.detailedInfo}</h2>
              <p className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">{t.pages.profileSettings.detailedInfoDesc}</p>
            </div>
            
            <div className="bg-white/5 p-6 rounded-2xl border border-white/10 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[9px] text-gray-500 font-black uppercase tracking-widest block mb-1">{t.pages.profileSettings.creationDate}</label>
                  <div className="text-white font-bold text-sm">
                    {profileData?.created_at
                      ? new Date(profileData.created_at).toLocaleDateString()
                      : t.pages.profileSettings.registeredBeta}
                  </div>
                </div>
                <div>
                  <label className="text-[9px] text-gray-500 font-black uppercase tracking-widest block mb-1">{t.pages.profileSettings.accountStatus}</label>
                  <div className="text-neon-green font-bold text-sm uppercase">{t.pages.profileSettings.activeVerified}</div>
                </div>
              </div>

              <div>
                <label className="text-[9px] text-gray-500 font-black uppercase tracking-widest block mb-2">{t.pages.profileSettings.uuidLabel}</label>
                <div className="flex gap-4 items-center">
                  <div className="flex-1 bg-black/80 border border-white/10 rounded-xl px-5 py-3 text-gray-400 font-mono text-sm tracking-widest">
                    {showUUID ? user.id : '••••••••-••••-••••-••••-••••••••••••'}
                  </div>
                  <button onClick={() => setShowUUID(!showUUID)} className="p-3 bg-white/10 rounded-xl hover:bg-white/20 transition-all text-white">
                    {showUUID ? <Icon name="eye-off" size={20} /> : <Icon name="eye" size={20} />}
                  </button>
                </div>
              </div>
            </div>

            <button className="w-full flex items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed border-white/20 text-white hover:border-white/50 hover:bg-white/5 transition-all">
              <Icon name="download" size={24} />
              <div>
                <div className="font-header font-black uppercase tracking-widest">{t.pages.profileSettings.requestData}</div>
                <div className="text-[10px] text-gray-400">{t.pages.profileSettings.requestDataDesc}</div>
              </div>
            </button>
          </div>
        );

      case 'help':
        return (
          <div className="space-y-10 relative z-10">
            <div>
              <h2 className="text-2xl font-header font-black text-neon-blue italic tracking-tighter">{t.pages.profileSettings.helpSupport}</h2>
              <p className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">{t.pages.profileSettings.helpSupportDesc}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[t.pages.profileSettings.helpTerms, t.pages.profileSettings.helpPrivacy, t.pages.profileSettings.helpFaq, t.pages.profileSettings.helpContact, t.pages.profileSettings.helpShortcuts, t.pages.profileSettings.helpBug].map((item, i) => (
                <button key={i} className="p-6 bg-white/5 border border-white/10 rounded-xl text-left hover:bg-white/10 hover:border-neon-blue/50 transition-all group">
                  <div className="text-white font-header font-black uppercase text-sm group-hover:text-neon-blue">{item}</div>
                  <div className="text-[10px] text-gray-500 mt-2">{t.pages.profileSettings.readArticle}</div>
                </button>
              ))}
            </div>
          </div>
        );

      case 'danger':
        return (
          <div className="space-y-10 relative z-10">
            <div>
              <h2 className="text-2xl font-header font-black text-red-500 italic tracking-tighter">{t.pages.profileSettings.dangerZone}</h2>
              <p className="text-gray-500 text-[10px] uppercase font-bold tracking-widest mt-1">{t.pages.profileSettings.dangerDesc}</p>
            </div>
            
            <div className="space-y-4">
              <div className="p-6 border border-red-500/20 bg-red-500/5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-red-400 font-header font-black uppercase">{t.pages.profileSettings.deactivate}</h3>
                  <p className="text-gray-500 text-[10px] uppercase font-bold mt-1 max-w-sm">
                    {t.pages.profileSettings.deactivateDesc}
                  </p>
                </div>
                <button className="px-6 py-3 bg-red-500/20 text-red-500 border border-red-500/30 rounded-xl font-bold text-xs uppercase hover:bg-red-500 hover:text-white transition-all whitespace-nowrap">
                  {t.pages.profileSettings.deactivateBtn}
                </button>
              </div>

              <div className="p-6 border border-red-500/50 bg-red-500/10 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-red-500 font-header font-black uppercase text-lg">{t.pages.profileSettings.deletePermanent}</h3>
                  <p className="text-gray-400 text-[10px] uppercase font-bold mt-1 max-w-sm">
                    {t.pages.profileSettings.deleteDesc}
                  </p>
                </div>
                <button className="px-6 py-3 bg-red-500 text-white font-black text-xs uppercase rounded-xl hover:bg-red-600 transition-all whitespace-nowrap shadow-[0_0_20px_rgba(239,68,68,0.4)]">
                  {t.pages.profileSettings.deleteBtn}
                </button>
              </div>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <MainLayout>
      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        <div className="absolute top-1/4 right-1/4 w-[800px] h-[800px] bg-neon-purple/5 rounded-full blur-[150px] animate-pulse" />
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-6 pt-12 pb-32 relative">
        <SettingsHeader />
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-12"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-center text-white shadow-lg">
              <Icon name="settings" size={24} />
            </div>
            <div>
              <h1 className="text-3xl md:text-5xl font-header font-black uppercase tracking-tighter text-white">
                {t.pages.profileSettings.configTitle}
              </h1>
              <p className="text-neon-cyan font-black tracking-[0.2em] uppercase text-[10px]">
                {t.pages.profileSettings.configDesc}
              </p>
            </div>
          </div>
        </motion.header>

        <div className="flex flex-col lg:flex-row gap-8 items-start">
          {/* Sidebar */}
          <aside className="w-full lg:w-72 flex flex-col gap-2 sticky top-24">
            {tabs
              .filter((tab) => tab.id !== 'danger')
              .map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-header font-bold uppercase tracking-widest text-xs transition-all group
                    ${activeTab === tab.id
                      ? `bg-white/10 text-white border border-white/20 shadow-lg ${tab.color || ''}`
                      : `bg-transparent text-gray-500 hover:bg-white/5 hover:text-white border border-transparent`
                    }
                  `}
                >
                  <div className={`${tab.color || ''} ${activeTab === tab.id ? 'scale-110' : 'group-hover:scale-110'} transition-transform`}>
                    {tab.icon}
                  </div>
                  {tab.label}
                </button>
              ))}

            {/* Seguridad: grupo único con subopciones en árbol */}
            <div className="mt-2 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.04] p-2">
              <p className="flex items-center gap-3 px-3 py-2 font-header text-xs font-black uppercase tracking-widest text-emerald-300">
                <Icon name="shield" size={16} />
                {t.pages.profileSettings.securityTitle}
              </p>
              <div className="ml-4 space-y-1 border-l border-emerald-400/20 pl-3">
                <button onClick={() => router.push('/settings/account')} className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-white/70 hover:bg-white/5 hover:text-emerald-200">
                  <Icon name="key" size={14} /> {t.pages.profileSettings.navAccountMfa}
                </button>
                <button onClick={() => router.push('/settings/security')} className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-white/70 hover:bg-white/5 hover:text-emerald-200">
                  <Icon name="monitor" size={14} /> {t.pages.profileSettings.navDevices}
                </button>
                <button onClick={() => router.push('/settings/status')} className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-widest text-white/70 hover:bg-white/5 hover:text-emerald-200">
                  <Icon name="info" size={14} /> {t.pages.profileSettings.navStatus}
                </button>
              </div>
            </div>

            <button
              onClick={() => router.push('/profile/billing')}
              className="mt-1 w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-header font-black uppercase tracking-widest text-xs bg-cyan-500/5 text-cyan-300 hover:bg-cyan-500/15 transition-all border border-cyan-500/20"
            >
              <Icon name="money" size={16} />
              {t.pages.profileSettings.billing}
            </button>

            {/* Zona de peligro: siempre de última antes de cerrar sesión */}
            <button
              onClick={() => setActiveTab('danger')}
              className={`mt-2 w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-header font-black uppercase tracking-widest text-xs border transition-all ${
                activeTab === 'danger'
                  ? 'bg-red-500/15 text-red-300 border-red-500/40'
                  : 'bg-red-500/5 text-red-400/80 border-red-500/20 hover:bg-red-500/15'
              }`}
            >
              <Icon name="warning" size={16} />
              {t.pages.profileSettings.dangerZone}
            </button>

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-4 px-6 py-4 rounded-2xl font-header font-black uppercase tracking-widest text-xs bg-red-500/5 text-red-400 hover:bg-red-500 hover:text-white transition-all shadow-lg active:scale-95 border border-red-500/20"
            >
              <Icon name="logout" size={16} />
              {t.pages.profileSettings.logoutBtn}
            </button>
          </aside>

          {/* Main Content */}
          <main className="flex-1 w-full">
            <AnimatePresence mode="wait">
              <motion.div 
                key={activeTab}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.2 }}
                className="bg-[#050505] border border-white/5 rounded-[3rem] p-6 sm:p-10 md:p-14 shadow-2xl relative overflow-hidden"
              >
                {renderContent()}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <QuickDocks />
      </div>
    </MainLayout>
  );
}
