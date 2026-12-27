'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Icon,
  PresenceBadge,
  ProfileAvatar,
  ProfileFrame,
  ProfileName,
  useToast,
} from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store/useAppStore';
import { nextRankForLevel, rankForLevel } from '@/lib/ranks';
import ProfileCustomizeModal from '@/components/profile/ProfileCustomizeModal';

interface PlayProfileModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAccount: () => void;
  onOpenInventory: () => void;
}

const ROLE_LABELS: Record<string, { label: string; className: string }> = {
  owner: { label: 'OWNER', className: 'border-purple-400/50 bg-purple-500/15 text-purple-200' },
  admin: { label: 'ADMIN', className: 'border-fuchsia-400/50 bg-fuchsia-400/10 text-fuchsia-200' },
  mod: { label: 'MOD', className: 'border-orange-400/50 bg-orange-400/10 text-orange-200' },
  staff: { label: 'STAFF', className: 'border-emerald-400/50 bg-emerald-400/10 text-emerald-300' },
  vip: { label: 'VIP', className: 'border-amber-300/50 bg-amber-300/10 text-amber-200' },
};

export default function PlayProfileModal({ open, onClose, onOpenAccount, onOpenInventory }: PlayProfileModalProps) {
  const user = useAppStore((state: { user: { id: string; username?: string | null; display_name?: string | null; avatar_url?: string | null } | null }) => state.user);
  const setUser = useAppStore((state: { setUser: (value: any) => void }) => state.setUser);
  const { toast } = useToast();
  const [profile, setProfile] = useState<any>(null);
  const [role, setRole] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [verified, setVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    if (!open || !user?.id) return;
    let alive = true;
    setLoading(true);
    supabase
      .from('profiles')
      .select('id,username,display_name,avatar_url,banner_url,bio,country,role,created_at,level,xp,high_score,games_played,accuracy,label_skin,label_skin_animated,profile_frame,equipped_title,social_links,dm_privacy')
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
    return () => { alive = false; };
  }, [open, user?.id]);

  const handleSaved = useCallback((patch: Record<string, unknown>) => {
    setProfile((current: any) => ({ ...(current ?? {}), ...patch }));
    if (user && (typeof patch.display_name === 'string' || typeof patch.avatar_url === 'string')) {
      setUser({
        ...user,
        ...(typeof patch.display_name === 'string' ? { display_name: patch.display_name } : {}),
        ...(typeof patch.avatar_url === 'string' ? { avatar_url: patch.avatar_url } : {}),
      });
    }
    toast('Perfil actualizado.', 'success');
  }, [setUser, toast, user]);

  if (!open || !user) return null;
  const level = Number(profile?.level ?? 1);
  const rank = rankForLevel(level);
  const nextRank = nextRankForLevel(level);
  const roleInfo = role ? ROLE_LABELS[role] ?? null : null;
  const isStaff = Boolean(role && ['owner', 'admin', 'mod', 'modder', 'staff'].includes(role));

  return (
    <>
      <div className="fixed inset-0 z-[170] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Perfil" onClick={onClose}>
        <div
          className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-white/10 bg-[#07070d] p-5 shadow-2xl custom-scrollbar md:p-7"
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
                <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                  <div className="relative shrink-0">
                    <ProfileFrame frame={profile?.profile_frame ?? 'muzicmania'} padding={4}>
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
                          <Icon name="shield" size={11} /> {roleInfo.label}
                        </span>
                      )}
                      {isStaff && role !== 'staff' && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                          <Icon name="shield-check" size={11} /> STAFF
                        </span>
                      )}
                      {tags.includes('official') && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-sky-200">
                          <Icon name="shield" size={11} /> OFICIAL
                        </span>
                      )}
                      {verified && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                          <Icon name="verified" size={11} /> VERIFICADO
                        </span>
                      )}
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[8px] font-black uppercase tracking-widest ${rank.border} ${rank.color}`}>
                        {rank.name} · LV {level}
                      </span>
                    </div>
                  </div>
                </div>
                {profile?.bio && <p className="mt-3 rounded-xl border border-white/10 bg-black/25 p-3 text-xs leading-relaxed text-white/60">{profile.bio}</p>}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ['XP', Number(profile?.xp ?? 0).toLocaleString('es-VE')],
                  ['Récord', Number(profile?.high_score ?? 0).toLocaleString('es-VE')],
                  ['Partidas', Number(profile?.games_played ?? 0).toLocaleString('es-VE')],
                  ['Precisión', `${Number(profile?.accuracy ?? 0)}%`],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center">
                    <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{label}</p>
                    <p className="mt-1 font-header text-base font-black text-white">{value}</p>
                  </div>
                ))}
              </div>
              {nextRank && (
                <p className="mt-2 text-center text-[8px] font-black uppercase tracking-widest text-white/30">Siguiente rango: {nextRank.name} (LV {nextRank.minLevel})</p>
              )}

              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomizeOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
                >
                  <Icon name="edit" size={13} /> Editar perfil
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenInventory(); }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-yellow-300/35 bg-yellow-300/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-yellow-200 transition hover:bg-yellow-300/20"
                >
                  <Icon name="backpack" size={13} /> Inventario
                </button>
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenAccount(); }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:text-white"
                >
                  <Icon name="settings" size={13} /> Cuenta y seguridad
                </button>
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
          onSaved={(patch) => { setCustomizeOpen(false); handleSaved(patch); }}
        />
      )}
    </>
  );
}
