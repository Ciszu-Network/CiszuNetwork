'use client';

import React, { useEffect, useState } from 'react';
import { Icon } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import {
  divisionMeta,
  formatForMode,
  RANKED_FORMATS,
  type RankedStyle,
} from '@/lib/ranked/rankedSystem';
import RankedProgressModal, { RankedEmblemBadge } from '@/components/ranked/RankedProgressModal';

interface PublicRankedState {
  userId: string;
  isOwner: boolean;
  seasonKey: string;
  privacy: { showStats: boolean; showModes: boolean; showStyles: boolean; showHistory: boolean };
  unranked: boolean;
  emblem: { mode: string; division: string; tier: number; unranked: boolean; label: string } | null;
  global: { points: number; matches: number; wins: number; losses: number; division: string; tier: number; label: string; progress: number; nextTierAt: number; nextDivisionAt: number | null } | null;
  byMode: Record<string, { modeKey: string; format: { id: string; label: string; style: RankedStyle }; state: { points: number; division: { id: string; label: string; color: string }; tier: number; tierLabel: string; progress: number; nextTierAt: number; nextDivisionAt: number | null }; peakPoints: number; matches: number; wins: number; losses: number; unranked: boolean }> | null;
  byStyle: Record<RankedStyle, { points: number; matches: number; wins: number; losses: number }> | null;
  history: Array<{ id: string; mode_key: string; style: string; created_at: string; won: boolean; delta: number; division_after: string | null; tier_after: number | null; tie: boolean }>;
}

const STYLE_META: Record<RankedStyle, { label: string; icon: string; color: string }> = {
  pvp: { label: 'PVP', icon: 'target', color: '#22d3ee' },
  team: { label: 'TEAM', icon: 'users', color: '#a855f7' },
  ffa: { label: 'FFA', icon: 'flame', color: '#f59e0b' },
};

export default function ProfileRankedSection({ userId, isOwnProfile }: { userId: string; isOwnProfile: boolean }) {
  const [data, setData] = useState<PublicRankedState | null>(null);
  const [loading, setLoading] = useState(true);
  const [roadmapOpen, setRoadmapOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      setLoading(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData.session?.access_token;
        const response = await fetch(`/api/ranked/public/${encodeURIComponent(userId)}`, {
          cache: 'no-store',
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (!response.ok) { if (alive) setData(null); return; }
        const body = await response.json() as PublicRankedState;
        if (alive) setData(body);
      } catch {
        if (alive) setData(null);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [userId]);

  if (loading) {
    return <div className="h-40 animate-pulse rounded-[2rem] border border-white/10 bg-white/[0.03]" />;
  }
  if (!data) return null;
  if (!data.privacy.showStats && !isOwnProfile) return null;

  const emblem = data.emblem;
  const emblemMeta = divisionMeta(emblem?.division);
  const global = data.global;
  const globalMeta = divisionMeta(global?.division);
  const seasonLabel = data.seasonKey;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300/80">Sistema competitivo separado</p>
          <h3 className="font-header text-2xl font-black uppercase italic tracking-tight text-white">Ranked · Temporada {seasonLabel}</h3>
        </div>
        {isOwnProfile && (
          <button
            type="button"
            onClick={() => setRoadmapOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-fuchsia-300/40 bg-fuchsia-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-fuchsia-100 transition hover:bg-fuchsia-400/20"
          >
            <Icon name="medal" size={12} /> Emblema y roadmap ranked
          </button>
        )}
      </div>

      {!data.privacy.showStats ? (
        <div className="rounded-[2rem] border border-white/10 bg-black/40 p-6 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/5 text-white/40"><Icon name="lock" size={20} /></span>
          <p className="mt-2 text-sm font-bold text-white/60">Las estadísticas ranked de este perfil son privadas.</p>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/30">Puedes cambiar esta visibilidad en Privacidad del perfil.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[2rem] border border-white/10 bg-black/50 shadow-2xl">
          <div className="relative p-5">
            <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 10% 0%, ${emblemMeta.color}33, transparent 45%), linear-gradient(115deg, ${emblemMeta.color2}22, transparent 65%)` }} />
            <div className="relative flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {emblem && !data.unranked ? (
                  <RankedEmblemBadge division={emblem.division} tier={emblem.tier} mode={emblem.mode} unranked={false} size="lg" />
                ) : (
                  <RankedEmblemBadge division="tierra" tier={1} mode={null} unranked size="lg" />
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { label: 'Copas', value: data.unranked || !global ? '—' : String(global.points), icon: 'trophy', color: 'text-amber-300' },
                  { label: 'Partidas', value: String(global?.matches ?? 0), icon: 'gamepad', color: 'text-cyan-300' },
                  { label: 'Victorias', value: String(global?.wins ?? 0), icon: 'check', color: 'text-emerald-300' },
                  { label: 'Winrate', value: global && global.matches > 0 ? `${Math.round((global.wins / global.matches) * 100)}%` : '—', icon: 'chart-bar', color: 'text-fuchsia-300' },
                ].map((stat) => (
                  <div key={stat.label} className="min-w-[5.2rem] rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-center">
                    <p className={`inline-flex items-center gap-1 text-[6px] font-black uppercase tracking-widest text-white/35`}><Icon name={stat.icon} size={9} className={stat.color} /> {stat.label}</p>
                    <p className="mt-0.5 font-header text-lg font-black text-white">{stat.value}</p>
                  </div>
                ))}
              </div>
            </div>
            {global && !data.unranked && (
              <div className="relative mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[7px] font-black uppercase tracking-widest text-white/40">
                  <span>{global.label}</span>
                  <span>{global.nextDivisionAt ? `Siguiente división: ${global.nextDivisionAt} copas` : 'Cima Muzicmaniático'}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full border border-white/10 bg-black/60">
                  <div className="h-full rounded-full" style={{ width: `${Math.max(4, global.progress)}%`, backgroundImage: `linear-gradient(90deg, ${globalMeta.color}, ${globalMeta.color2})`, boxShadow: `0 0 16px ${globalMeta.color}99` }} />
                </div>
              </div>
            )}
          </div>

          {(data.privacy.showModes || data.privacy.showStyles) && (
            <div className="grid gap-4 border-t border-white/10 p-5 lg:grid-cols-[1fr_16rem]">
              <div>
                {data.privacy.showModes ? (
                  <>
                    <p className="mb-2 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/45"><Icon name="gamepad" size={11} className="text-cyan-300" /> Ranked por modo</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {RANKED_FORMATS.map((format) => {
                        const entry = data.byMode?.[format.id];
                        const row = entry ?? null;
                        const meta = divisionMeta(row?.state.division.id);
                        return (
                          <div key={format.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex min-w-0 items-center gap-1.5">
                                <Icon name={format.icon} size={13} className="shrink-0 text-white/60" />
                                <span className="truncate font-header text-[11px] font-black uppercase italic text-white">{format.label}</span>
                              </span>
                              <span className="rounded-full border border-white/10 bg-black/40 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest" style={{ color: meta.color }}>{format.style.toUpperCase()}</span>
                            </div>
                            <div className="mt-2 flex items-center justify-between gap-2">
                              <span className="text-[8px] font-black uppercase tracking-widest" style={{ color: row && !row.unranked ? meta.color : '#94a3b8' }}>
                                {row && !row.unranked ? row.state.tierLabel : 'Unranked'}
                              </span>
                              <span className="font-header text-base font-black text-white">{row && !row.unranked ? `${row.state.points} copas` : '—'}</span>
                            </div>
                            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/50">
                              <div className="h-full rounded-full" style={{ width: `${row && !row.unranked ? Math.max(4, row.state.progress) : 0}%`, backgroundImage: `linear-gradient(90deg, ${meta.color}, ${meta.color2})` }} />
                            </div>
                            <p className="mt-1.5 text-[7px] font-bold uppercase tracking-widest text-white/30">
                              {row?.matches ?? 0} partidas · {row?.wins ?? 0}V / {row?.losses ?? 0}D · pico {row?.peakPoints ?? 0}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : isOwnProfile ? (
                  <p className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[8px] font-bold uppercase tracking-widest text-white/40"><Icon name="lock" size={11} /> Desglose por modos oculto en privacidad.</p>
                ) : null}
              </div>
              <div className="space-y-4">
                {data.privacy.showStyles && data.byStyle ? (
                  <div>
                    <p className="mb-2 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/45"><Icon name="target" size={11} className="text-fuchsia-300" /> Agregados por estilo</p>
                    <div className="space-y-2">
                      {(['pvp', 'team', 'ffa'] as RankedStyle[]).map((styleKey) => {
                        const style = data.byStyle![styleKey];
                        const meta = STYLE_META[styleKey];
                        return (
                          <div key={styleKey} className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-header text-[10px] font-black uppercase italic" style={{ color: meta.color }}><Icon name={meta.icon} size={11} /> {meta.label}</span>
                              <span className="font-header text-sm font-black text-white">{style.matches > 0 ? `${style.points} pts` : '—'}</span>
                            </div>
                            <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[7px] font-black uppercase tracking-widest text-white/35">
                              <span>{style.matches} part.</span>
                              <span className="text-emerald-300/80">{style.wins} V</span>
                              <span className="text-rose-300/80">{style.losses} D</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : isOwnProfile && !data.privacy.showStyles ? (
                  <p className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[8px] font-bold uppercase tracking-widest text-white/40"><Icon name="lock" size={11} /> Agregados por estilo ocultos en privacidad.</p>
                ) : null}
                {isOwnProfile && !data.privacy.showHistory && (
                  <p className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[8px] font-bold uppercase tracking-widest text-white/40"><Icon name="lock" size={11} /> Historial ranked oculto en privacidad.</p>
                )}
              </div>
            </div>
          )}

          {data.privacy.showHistory && data.history.length > 0 && (
            <div className="border-t border-white/10 p-5">
              <p className="mb-2 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/45"><Icon name="history" size={11} className="text-sky-300" /> Historial ranked reciente</p>
              <div className="space-y-1.5">
                {data.history.map((match) => {
                  const format = formatForMode(match.mode_key);
                  const meta = divisionMeta(match.division_after);
                  return (
                    <div key={match.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-3 py-2">
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg border ${match.tie ? 'border-white/15 bg-white/5 text-white/50' : match.won ? 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300' : 'border-rose-400/30 bg-rose-500/10 text-rose-300'}`}>
                        <Icon name={match.tie ? 'target' : match.won ? 'trophy' : 'close'} size={12} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[9px] font-black uppercase tracking-wider text-white/75">{format.label} · {match.tie ? 'Empate' : match.won ? 'Victoria' : 'Derrota'}</p>
                        <p className="text-[7px] font-bold uppercase tracking-widest text-white/30">{new Date(match.created_at).toLocaleDateString('es-VE')} · {match.division_after ? `${divisionMeta(match.division_after).label} ${match.tier_after === 2 ? 'II' : match.tier_after === 3 ? 'III' : 'I'}` : format.style.toUpperCase()}</p>
                      </div>
                      <span className={`font-header text-base font-black ${match.delta > 0 ? 'text-emerald-300' : match.delta < 0 ? 'text-rose-300' : 'text-white/40'}`}>
                        {match.delta > 0 ? '+' : ''}{match.delta}
                      </span>
                      <span className="hidden h-2 w-2 rounded-full sm:block" style={{ backgroundColor: meta.color }} />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {isOwnProfile && (
        <RankedProgressModal open={roadmapOpen} onClose={() => setRoadmapOpen(false)} />
      )}
    </section>
  );
}
