'use client';

import React from 'react';

export interface PublicProfileLookup {
  id: string;
  username?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
  banner_opacity?: number | null;
  banner_zoom?: number | null;
  bio?: string | null;
  country?: string | null;
  role?: string | null;
  verified?: boolean;
  level?: number | null;
  xp?: number | null;
  high_score?: number | null;
  games_played?: number | null;
  accuracy?: number | null;
  total_playtime_minutes?: number | null;
  tracks_created?: number | null;
  profile_frame?: string | null;
  equipped_title?: string | null;
  created_at?: string | null;
}

interface PlayPublicProfileModalProps {
  open: boolean;
  loading?: boolean;
  profile: PublicProfileLookup | null;
  fallbackName?: string;
  onClose: () => void;
  onOpenFull: (profile: PublicProfileLookup) => void;
}

const ROLE_LABEL: Record<string, { label: string; className: string }> = {
  owner: { label: 'OWNER', className: 'border-purple-400/50 bg-purple-500/20 text-purple-100' },
  admin: { label: 'ADMIN', className: 'border-fuchsia-400/50 bg-fuchsia-400/20 text-fuchsia-100' },
  mod: { label: 'MOD', className: 'border-orange-400/50 bg-orange-400/20 text-orange-100' },
  modder: { label: 'MOD', className: 'border-orange-400/50 bg-orange-400/20 text-orange-100' },
  staff: { label: 'STAFF', className: 'border-emerald-400/50 bg-emerald-400/20 text-emerald-100' },
  vip: { label: 'VIP', className: 'border-amber-300/50 bg-amber-300/20 text-amber-100' },
};

function formatNumber(value: unknown): string {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(n).toLocaleString() : '0';
}

export default function PlayPublicProfileModal({
  open,
  loading = false,
  profile,
  fallbackName = '',
  onClose,
  onOpenFull,
}: PlayPublicProfileModalProps) {
  if (!open) return null;
  const name = profile?.display_name || profile?.username || fallbackName || 'Perfil';
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  const role = profile?.role ? ROLE_LABEL[String(profile.role).toLowerCase()] ?? null : null;
  const level = Math.max(1, Number(profile?.level ?? 1) || 1);
  const minutes = Number(profile?.total_playtime_minutes ?? 0) || 0;
  const hours = Math.round((minutes / 60) * 10) / 10;

  return (
    <div
      className="fixed inset-0 z-[320] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={`Perfil de ${name}`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-white/12 bg-[#080b14] shadow-[0_24px_80px_rgba(0,0,0,0.75)]"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-20 grid h-8 w-8 place-items-center rounded-full border border-white/15 bg-black/45 text-white/70 transition hover:bg-black/70 hover:text-white"
          aria-label="Cerrar perfil"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2}><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>

        <div className="relative h-28 overflow-hidden bg-gradient-to-br from-neon-cyan/30 via-neon-blue/20 to-neon-purple/30">
          {profile?.banner_url ? (
            <img src={profile.banner_url} alt="" className="h-full w-full object-cover" style={{ opacity: Math.max(0, Math.min(1, Number(profile.banner_opacity ?? 0.3))), transform: `scale(${Math.max(1, Math.min(3, Number(profile.banner_zoom ?? 1)))}` }} />
          ) : (
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(0,212,255,0.4),transparent_55%),radial-gradient(circle_at_80%_30%,rgba(189,0,255,0.35),transparent_55%)]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#080b14] via-transparent to-transparent" />
        </div>

        <div className="relative -mt-10 px-5 pb-5">
          <div className="flex items-end justify-between gap-3">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-white/20 bg-black/70 shadow-xl">
              {!loading && profile?.avatar_url ? (
                <img src={profile.avatar_url} alt={name} className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full w-full place-items-center bg-gradient-to-br from-neon-cyan/25 to-neon-purple/25 text-2xl font-black text-white">{initial}</div>
              )}
            </div>
            <div className="mb-1 flex flex-wrap items-center justify-end gap-1.5">
              {role && <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${role.className}`}>{role.label}</span>}
              {profile?.verified && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-400/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-sky-200">
                  <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="currentColor"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" /></svg>
                  Verificado
                </span>
              )}
            </div>
          </div>

          {loading ? (
            <div className="mt-4 space-y-2">
              <div className="h-5 w-2/3 animate-pulse rounded-lg bg-white/10" />
              <div className="h-3 w-1/2 animate-pulse rounded-lg bg-white/5" />
              <div className="mt-4 h-16 animate-pulse rounded-2xl bg-white/5" />
            </div>
          ) : (
            <>
              <div className="mt-3 min-w-0">
                <h3 className="truncate text-xl font-header font-black uppercase italic tracking-tight text-white">{name}</h3>
                {profile?.username && <p className="truncate text-[10px] font-bold uppercase tracking-widest text-white/40">@{profile.username}</p>}
              </div>
              <p className="mt-2 line-clamp-3 min-h-[2.2rem] text-[11px] leading-relaxed text-white/55">
                {profile?.bio || 'Sin biografía pública.'}
              </p>
              <div className="mt-3 grid grid-cols-3 gap-1.5">
                <div className="rounded-xl border border-white/8 bg-white/[0.04] px-2 py-2 text-center">
                  <div className="text-[7px] font-black uppercase tracking-widest text-white/35">Nivel</div>
                  <div className="text-sm font-header font-black text-white">{level}</div>
                </div>
                <div className="rounded-xl border border-white/8 bg-white/[0.04] px-2 py-2 text-center">
                  <div className="text-[7px] font-black uppercase tracking-widest text-white/35">Melodevyls</div>
                  <div className="text-sm font-header font-black text-white">{formatNumber(profile?.tracks_created)}</div>
                </div>
                <div className="rounded-xl border border-white/8 bg-white/[0.04] px-2 py-2 text-center">
                  <div className="text-[7px] font-black uppercase tracking-widest text-white/35">Partidas</div>
                  <div className="text-sm font-header font-black text-white">{formatNumber(profile?.games_played)}</div>
                </div>
              </div>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                <div className="rounded-xl border border-white/8 bg-white/[0.04] px-2 py-2 text-center">
                  <div className="text-[7px] font-black uppercase tracking-widest text-white/35">Partitura alta</div>
                  <div className="text-xs font-header font-black text-neon-cyan">{formatNumber(profile?.high_score)}</div>
                </div>
                <div className="rounded-xl border border-white/8 bg-white/[0.04] px-2 py-2 text-center">
                  <div className="text-[7px] font-black uppercase tracking-widest text-white/35">Precisión / horas</div>
                  <div className="text-xs font-header font-black text-neon-cyan">{Number(profile?.accuracy ?? 0).toFixed(1)}% · {hours}h</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => profile && onOpenFull(profile)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20"
              >
                Abrir perfil completo
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
