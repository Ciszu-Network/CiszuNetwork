'use client';

import { pluralizeCount } from '@/lib/plural';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Icon,
  PresenceBadge,
  ProfileAvatar,
  ProfileFrame,
  ProfileName,
  SocialIcon,
} from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store/useAppStore';
import { nextRankForLevel, rankForLevel } from '@/lib/ranks';
import { TwangiesIcon } from '@/components/icons/MuzicBrandIcons';
import ProfileCustomizeModal from '@/components/profile/ProfileCustomizeModal';
import { PROFILE_COSMETIC_EVENT, type ProfileCosmeticPatch } from '@/lib/profileCosmeticSync';

interface PlayProfileModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAccount: () => void;
  onOpenInventory: () => void;
  onOpenMissions?: () => void;
  onOpenPass?: () => void;
  onOpenShop?: () => void;
  onOpenLeaderboard?: () => void;
  onOpenSocial?: () => void;
}

const ROLE_LABELS: Record<string, { label: string; className: string }> = {
  owner: { label: 'OWNER', className: 'border-purple-400/60 bg-purple-500/25 text-purple-100' },
  admin: { label: 'ADMIN', className: 'border-fuchsia-400/60 bg-fuchsia-400/20 text-fuchsia-100' },
  mod: { label: 'MOD', className: 'border-orange-400/60 bg-orange-400/20 text-orange-100' },
  modder: { label: 'MOD', className: 'border-orange-400/60 bg-orange-400/20 text-orange-100' },
  staff: { label: 'STAFF', className: 'border-emerald-400/60 bg-emerald-400/20 text-emerald-100' },
  vip: { label: 'VIP', className: 'border-amber-300/60 bg-amber-300/20 text-amber-100' },
};

const SOCIAL_META: Record<string, { label: string; platform?: 'youtube' | 'x' | 'twitch' | 'instagram' | 'github' | 'discord'; className: string }> = {
  website: { label: 'Web', className: 'border-sky-400/40 bg-sky-400/10 text-sky-200' },
  x: { label: 'X', platform: 'x', className: 'border-white/25 bg-white/10 text-white' },
  youtube: { label: 'YouTube', platform: 'youtube', className: 'border-red-500/45 bg-red-500/10 text-red-200' },
  twitch: { label: 'Twitch', platform: 'twitch', className: 'border-violet-500/45 bg-violet-500/10 text-violet-200' },
  instagram: { label: 'Instagram', platform: 'instagram', className: 'border-pink-500/45 bg-pink-500/10 text-pink-200' },
  github: { label: 'GitHub', platform: 'github', className: 'border-slate-400/40 bg-slate-400/10 text-slate-100' },
  discord: { label: 'Discord', platform: 'discord', className: 'border-indigo-400/45 bg-indigo-500/10 text-indigo-200' },
};

interface ProfileBadge {
  id: string;
  name: string;
  title?: string;
  description?: string;
  icon?: string;
  level: number;
  maxLevel?: number;
  style?: string;
  obtainedAt?: string | null;
}

export default function PlayProfileModal({
  open,
  onClose,
  onOpenAccount,
  onOpenInventory,
  onOpenMissions,
  onOpenPass,
  onOpenShop,
  onOpenLeaderboard,
  onOpenSocial,
}: PlayProfileModalProps) {
  const user = useAppStore((state: { user: { id: string; username?: string | null; display_name?: string | null; avatar_url?: string | null } | null }) => state.user);
  const setUser = useAppStore((state: { setUser: (value: any) => void }) => state.setUser);
  const [profile, setProfile] = useState<any>(null);
  const [role, setRole] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [verified, setVerified] = useState(false);
  const [badges, setBadges] = useState<ProfileBadge[]>([]);
  const [socialStats, setSocialStats] = useState<{ followers: number; following: number }>({ followers: 0, following: 0 });
  const [loading, setLoading] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    if (!open || !user?.id) return;
    let alive = true;
    setLoading(true);
    supabase
      .from('profiles')
      .select('id,username,display_name,avatar_url,banner_url,banner_opacity,banner_zoom,bio,country,languages,role,created_at,level,xp,historical_xp,historical_level,high_score,games_played,accuracy,rank,total_playtime_minutes,tracks_created,wins,losses,max_multiplier,email_verified,label_skin,label_skin_animated,profile_frame,equipped_title,social_links,dm_privacy')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }: { data: any }) => { if (alive) setProfile(data ?? null); })
      .catch(() => undefined)
      .finally(() => { if (alive) setLoading(false); });
    const publicDb = supabase.schema('public') as any;
    publicDb.from('user_roles').select('role').eq('user_id', user.id).eq('website', 'muzicmania').maybeSingle()
      .then((result: any) => { if (alive) setRole(result?.data?.role ? String(result.data.role).toLowerCase() : null); })
      .catch(() => undefined);
    fetch(`/api/profile/tags?userId=${encodeURIComponent(user.id)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: any) => { if (alive) setTags((payload?.tags ?? []).map((entry: any) => String(entry.tag ?? '').toLowerCase())); })
      .catch(() => undefined);
    fetch(`/api/profile/verification?userId=${encodeURIComponent(user.id)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: any) => { if (alive) setVerified(Boolean(payload?.verified)); })
      .catch(() => undefined);
    fetch(`/api/badges/${encodeURIComponent(user.id)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: any) => {
        if (!alive) return;
        const list = Array.isArray(payload?.badges) ? payload.badges : [];
        setBadges(list);
      })
      .catch(() => undefined);
    fetch(`/api/follow?user=${encodeURIComponent(user.id)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: any) => { if (alive && payload) setSocialStats({ followers: Number(payload.followers ?? 0), following: Number(payload.following ?? 0) }); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [open, user?.id]);

  useEffect(() => {
    const onCosmetic = (event: Event) => {
      const detail = (event as CustomEvent<ProfileCosmeticPatch>).detail;
      if (!detail) return;
      setProfile((current: any) => {
        if (!current) return current;
        return {
          ...current,
          ...(detail.profile_frame !== undefined ? { profile_frame: detail.profile_frame || 'default' } : {}),
          ...(detail.equipped_title !== undefined ? { equipped_title: detail.equipped_title } : {}),
          ...(detail.label_skin !== undefined ? { label_skin: detail.label_skin } : {}),
          ...(detail.label_skin_animated !== undefined ? { label_skin_animated: detail.label_skin_animated } : {}),
        };
      });
    };
    window.addEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
    return () => window.removeEventListener(PROFILE_COSMETIC_EVENT, onCosmetic as EventListener);
  }, []);

  const handleSaved = useCallback((patch: Record<string, unknown>) => {
    setProfile((current: any) => ({ ...(current ?? {}), ...patch }));
    if (user && (typeof patch.display_name === 'string' || typeof patch.avatar_url === 'string')) {
      setUser({
        ...user,
        ...(typeof patch.display_name === 'string' ? { display_name: patch.display_name } : {}),
        ...(typeof patch.avatar_url === 'string' ? { avatar_url: patch.avatar_url } : {}),
      });
    }
  }, [setUser, user]);

  const sortedBadges = useMemo(() => {
    return [...badges].sort((a, b) => {
      const aObtained = Number(a.level ?? 0) > 0;
      const bObtained = Number(b.level ?? 0) > 0;
      if (aObtained !== bObtained) return aObtained ? -1 : 1;
      const aProgress = Number(a.level ?? 0) / Math.max(1, Number(a.maxLevel ?? 1));
      const bProgress = Number(b.level ?? 0) / Math.max(1, Number(b.maxLevel ?? 1));
      return bProgress - aProgress;
    });
  }, [badges]);

  if (!open || !user) return null;
  const level = Number(profile?.level ?? 1);
  const rank = rankForLevel(level);
  const nextRank = nextRankForLevel(level);
  const roleInfo = role ? ROLE_LABELS[role] ?? null : null;
  const isStaff = Boolean(role && ['owner', 'admin', 'mod', 'modder', 'staff'].includes(role));
  const socialLinks = (profile?.social_links && typeof profile.social_links === 'object'
    ? Object.entries(profile.social_links as Record<string, unknown>).filter(([, value]) => typeof value === 'string' && value.length > 0)
    : []) as Array<[string, string]>;
  const obtainedBadges = sortedBadges.filter((badge) => Number(badge.level ?? 0) > 0);
  const socialRole = profile?.role ? String(profile.role).toLowerCase() : role;
  const highScore = Number(profile?.high_score ?? 0);
  const accuracy = Number(profile?.accuracy ?? 0);
  const hours = Math.round(Number(profile?.total_playtime_minutes ?? 0) / 60 * 10) / 10;

  return (
    <>
      <div className="fixed inset-0 z-[170] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Perfil" onClick={onClose}>
        <div
          className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-[2rem] border border-white/10 bg-[#07070d] p-5 shadow-2xl custom-scrollbar md:p-7"
          onClick={(event: React.MouseEvent) => event.stopPropagation()}
        >
          <button type="button" onClick={onClose} aria-label="Cerrar perfil" className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-black/50 text-white/55 hover:text-white">
            <Icon name="close" size={15} />
          </button>
          {loading && !profile ? (
            <p className="py-12 text-center text-[10px] font-black uppercase tracking-widest text-white/40">Cargando perfil…</p>
          ) : (
            <>
              <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-neon-cyan/10 via-transparent to-neon-purple/15 p-5">
                {profile?.banner_url && (
                  <img src={profile.banner_url} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ opacity: Math.max(0, Math.min(1, Number(profile.banner_opacity ?? 0.3))), transform: `scale(${Math.max(1, Math.min(3, Number(profile.banner_zoom ?? 1)))}` }} />
                )}
                <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                  <div className="relative shrink-0">
                    <ProfileFrame frame={profile?.profile_frame ?? 'default'} padding={4}>
                      <div className="grid h-20 w-20 place-items-center overflow-hidden rounded-full bg-black">
                        {profile?.avatar_url ? (
                          <ProfileAvatar src={profile.avatar_url} alt={profile?.display_name ?? ''} className="h-full w-full object-cover text-neon-cyan" />
                        ) : (
                          <span className="font-header text-2xl font-black text-neon-cyan">{(profile?.display_name || user.username || '?').charAt(0).toUpperCase()}</span>
                        )}
                      </div>
                    </ProfileFrame>
                    <PresenceBadge userId={user.id} website="muzicmania" size={18} className="absolute bottom-0 right-0" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <ProfileName
                      name={profile?.display_name || user.display_name || user.username || ''}
                      skin={profile?.label_skin}
                      title={profile?.equipped_title}
                      animated={Boolean(profile?.label_skin_animated)}
                      as="h2"
                      className="truncate font-header text-3xl font-black italic tracking-tight"
                    />
                    <p className="mt-0.5 text-xs font-black uppercase tracking-widest text-neon-cyan">@{profile?.username || user.username}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                      {roleInfo && (
                        <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${roleInfo.className}`}>
                          <Icon name="crown" size={11} /> {roleInfo.label}
                        </span>
                      )}
                      {isStaff && role !== 'staff' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-400/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                          <Icon name="shield" size={11} /> STAFF
                        </span>
                      )}
                      {tags.includes('official') && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/45 bg-sky-400/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-sky-100">
                          <Icon name="shield" size={11} /> OFICIAL
                        </span>
                      )}
                      {verified && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-400/15 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-200">
                          <Icon name="verified" size={11} /> VERIFICADO
                        </span>
                      )}
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${rank.border} ${rank.color}`}>
                        {rank.name} · LV {level}
                      </span>
                    </div>
                  </div>
                </div>
                <p className="relative mt-3 rounded-xl border border-white/10 bg-black/30 p-3 text-xs leading-relaxed text-white/70">
                  {profile?.bio?.trim() || 'Este usuario aún no ha escrito una biografía.'}
                </p>
                <div className="relative mt-3 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/45">
                  {profile?.country && <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">País: {profile.country}</span>}
                  {Array.isArray(profile?.languages) && profile.languages.length > 0 && (
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">Idiomas: {(profile.languages as string[]).join(', ')}</span>
                  )}
                  {profile?.created_at && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
                      <Icon name="calendar" size={10} /> Miembro desde {new Date(profile.created_at).toLocaleDateString('es-VE', { month: 'short', year: 'numeric' })}
                    </span>
                  )}
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1">{pluralizeCount(socialStats.followers, 'seguidor', 'seguidores')} · {pluralizeCount(socialStats.following, 'siguiendo', 'siguiendo')}</span>
                </div>
                {socialLinks.length > 0 && (
                  <div className="relative mt-3 flex flex-wrap gap-1.5">
                    {socialLinks.map(([key, url]) => {
                      const meta = SOCIAL_META[key] ?? { label: key, className: 'border-white/15 bg-white/5 text-white/70' };
                      return (
                        <a
                          key={key}
                          href={url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest transition hover:brightness-125 ${meta.className}`}
                        >
                          {meta.platform ? <SocialIcon platform={meta.platform} size={11} colored={false} /> : <Icon name="globe" size={11} />}
                          {meta.label}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ['XP', Number(profile?.xp ?? 0).toLocaleString('es-VE')],
                  ['Récord', highScore.toLocaleString('es-VE')],
                  ['Partidas', Number(profile?.games_played ?? 0).toLocaleString('es-VE')],
                  ['Precisión', `${accuracy.toFixed(1)}%`],
                  ['Victorias', Number(profile?.wins ?? 0).toLocaleString('es-VE')],
                  ['Derrotas', Number(profile?.losses ?? 0).toLocaleString('es-VE')],
                  ['Tiempo jugado', `${hours} h`],
                  ['Niveles creados', Number(profile?.tracks_created ?? 0).toLocaleString('es-VE')],
                  ['Multiplicador máx.', `x${Number(profile?.max_multiplier ?? 1)}`],
                  ['XP histórico', Number(profile?.historical_xp ?? 0).toLocaleString('es-VE')],
                  ['Nivel histórico', Number(profile?.historical_level ?? 0).toLocaleString('es-VE')],
                  ['Logros', `${obtainedBadges.length}/${badges.length}`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
                    <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{label}</p>
                    <p className="mt-1 font-header text-base font-black text-white">{value}</p>
                  </div>
                ))}
              </div>
              {nextRank && (
                <p className="mt-2 text-center text-[8px] font-black uppercase tracking-widest text-white/35">Siguiente rango: {nextRank.name} (LV {nextRank.minLevel})</p>
              )}

              <section className="mt-5 rounded-2xl border border-white/10 bg-black/30 p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[8px] font-black uppercase tracking-[0.25em] text-neon-cyan">Logros y medallas</p>
                    <h3 className="font-header text-lg font-black uppercase italic tracking-tight text-white">Insignias de {profile?.display_name || user.username}</h3>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/50">
                    {obtainedBadges.length} obtenidos
                  </span>
                </div>
                {sortedBadges.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 p-4 text-center text-[9px] font-black uppercase tracking-widest text-white/30">Aún no hay insignias cargadas.</p>
                ) : (
                  <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 custom-scrollbar">
                    {sortedBadges.slice(0, 18).map((badge) => {
                      const obtained = Number(badge.level ?? 0) > 0;
                      return (
                        <div key={badge.id} className={`flex items-center gap-3 rounded-xl border p-2.5 ${obtained ? 'border-amber-300/30 bg-amber-300/[0.06]' : 'border-white/5 bg-white/[0.02] opacity-55'}`}>
                          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${obtained ? 'border-amber-300/40 bg-amber-300/15 text-amber-200' : 'border-white/10 bg-white/5 text-white/30'}`}>
                            <Icon name={badge.icon || 'medal'} size={18} />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[10px] font-black uppercase tracking-wider text-white">{badge.title || badge.name}</span>
                            <span className="block truncate text-[8px] font-bold uppercase tracking-widest text-white/40">{badge.description || 'Logro de MuzicMania'}</span>
                          </span>
                          <span className="shrink-0 rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[8px] font-black text-white/70">
                            {obtained ? `LV ${badge.level}` : 'Bloqueado'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
                >
                  <Icon name="edit" size={13} /> Editar perfil
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenInventory(); }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-yellow-300/35 bg-yellow-300/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-yellow-200 transition hover:bg-yellow-300/20"
                >
                  <Icon name="box-archive" size={13} /> Inventario
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenAccount(); }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:text-white"
                >
                  <Icon name="settings" size={13} /> Cuenta y seguridad
                </button>
                {onOpenMissions && (
                  <button type="button" onClick={() => { onClose(); onOpenMissions(); }} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/20">
                    <Icon name="check" size={13} /> Misiones
                  </button>
                )}
                {onOpenPass && (
                  <button type="button" onClick={() => { onClose(); onOpenPass(); }} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-300/35 bg-cyan-300/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-300/20">
                    <Icon name="ticket" size={13} /> Pase de temporada
                  </button>
                )}
                {onOpenShop && (
                  <button type="button" onClick={() => { onClose(); onOpenShop(); }} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20">
                    <TwangiesIcon size={13} /> Twangies
                  </button>
                )}
                {onOpenLeaderboard && (
                  <button type="button" onClick={() => { onClose(); onOpenLeaderboard(); }} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-300/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-300/20">
                    <Icon name="trophy" size={13} /> Leaderboard
                  </button>
                )}
                {onOpenSocial && (
                  <button type="button" onClick={() => { onClose(); onOpenSocial(); }} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-300/35 bg-violet-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-violet-100 transition hover:bg-violet-400/20">
                    <Icon name="users" size={13} /> VibeWave
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      {customizeOpen && profile && (
        <ProfileCustomizeModal
          open={customizeOpen}
          profile={profile}
          onClose={() => setCustomizeOpen(false)}
          onSaved={(patch) => handleSaved(patch)}
        />
      )}
    </>
  );
}
