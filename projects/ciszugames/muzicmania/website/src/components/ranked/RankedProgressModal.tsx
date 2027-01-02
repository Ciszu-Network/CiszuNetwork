'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import {
  RANKED_DIVISIONS,
  RANKED_FORMATS,
  buildRankedAggregates,
  divisionMeta,
  formatForMode,
  isUnrankedProfile,
  stateFromPoints,
  type RankedProfileRow,
  type RankedStyle,
} from '@/lib/ranked/rankedSystem';

export interface RankedOverview {
  seasonKey: string;
  rows: RankedProfileRow[];
  byMode: ReturnType<typeof buildRankedAggregates>['byMode'];
  byStyle: Record<RankedStyle, { points: number; matches: number; wins: number; losses: number }>;
  global: ReturnType<typeof buildRankedAggregates>['global'];
  emblem: { mode: string; division: string; tier: number; unranked: boolean; label: string } | null;
  isUnranked: boolean;
  sanction?: { blocked: boolean; bannedUntil: string | null; permanent: boolean; reason: string; strikes: number };
}

export async function fetchRankedOverview(): Promise<RankedOverview | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    const response = await fetch('/api/ranked/profile', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) return null;
    return (await response.json()) as RankedOverview;
  } catch {
    return null;
  }
}

export function RankedEmblemBadge({
  division,
  tier,
  mode,
  unranked,
  size = 'md',
}: {
  division?: string | null;
  tier?: number | null;
  mode?: string | null;
  unranked?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const meta = divisionMeta(division);
  const tierRoman = tier === 2 ? 'II' : tier === 3 ? 'III' : 'I';
  const iconSize = size === 'lg' ? 24 : size === 'sm' ? 12 : 16;
  const box = size === 'lg' ? 'h-16 w-16 rounded-2xl' : size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-11 w-11 rounded-xl';
  const text = size === 'lg' ? 'text-base' : size === 'sm' ? 'text-[8px]' : 'text-[10px]';
  return (
    <div className="inline-flex items-center gap-2">
      <span
        className={`relative grid ${box} shrink-0 place-items-center border-2 text-white shadow-lg`}
        style={{
          borderColor: `${meta.color}aa`,
          backgroundImage: `linear-gradient(135deg, ${meta.color}44, ${meta.color2}66)`,
          boxShadow: `0 0 22px -6px ${meta.color}99`,
        }}
      >
        <Icon name={unranked ? 'lock' : meta.icon} size={iconSize} />
        <span className="absolute -bottom-1.5 -right-1.5 rounded-md border border-white/15 bg-black px-1 py-0.5 text-[7px] font-black leading-none text-white">
          {unranked ? '?' : tierRoman}
        </span>
      </span>
      <span className="min-w-0">
        <span className={`block truncate font-header ${text} font-black uppercase italic tracking-tight text-white`}>
          {unranked ? 'Unranked' : meta.label}
        </span>
        <span className="block text-[7px] font-black uppercase tracking-widest" style={{ color: meta.color }}>
          {unranked ? 'Juega tu primera ranked' : `${meta.label} ${tierRoman}`}
          {mode ? ` · ${formatForMode(mode).label}` : ''}
        </span>
      </span>
    </div>
  );
}

export default function RankedProgressModal({
  open,
  onClose,
  onOverviewChange,
}: {
  open: boolean;
  onClose: () => void;
  onOverviewChange?: (overview: RankedOverview | null) => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [overview, setOverview] = useState<RankedOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const data = await fetchRankedOverview();
    setOverview(data);
    onOverviewChange?.(data);
    setLoading(false);
  }, []);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!open) return;
    setError('');
    void load();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, load, onClose]);

  if (!open || !mounted) return null;

  const globalState = overview?.global?.state ?? stateFromPoints(0);
  const meta = divisionMeta(globalState.division.id);
  const anyUnranked = !overview || overview.isUnranked;

  const chooseEmblem = async (mode: string | null) => {
    setSaving(true);
    setError('');
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { setError('Inicia sesión para configurar tu emblema.'); return; }
      const response = await fetch('/api/ranked/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ emblem_mode: mode }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; emblem?: RankedOverview['emblem'] };
      if (!response.ok) throw new Error(body.error === 'not_played' ? 'Aún no has jugado ese modo en ranked.' : (body.error || 'No se pudo guardar el emblema.'));
      setOverview((current) => current ? { ...current, emblem: body.emblem ?? null } : current);
      onOverviewChange?.(overview ? { ...overview, emblem: body.emblem ?? null } : overview);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el emblema.');
    } finally {
      setSaving(false);
    }
  };

  const content = (
    <div
      className="fixed inset-0 z-[265] flex items-center justify-center bg-black/85 p-3 backdrop-blur-md sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Progreso ranked"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[2rem] border bg-[#080a13] shadow-2xl"
        style={{ borderColor: `${meta.color}55`, boxShadow: `0 30px 120px -40px ${meta.color}88` }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative shrink-0 overflow-hidden border-b border-white/10 p-5">
          <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 15% 10%, ${meta.color}33, transparent 45%), linear-gradient(120deg, ${meta.color2}22, transparent 60%)` }} />
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <RankedEmblemBadge
                division={overview?.emblem?.division ?? globalState.division.id}
                tier={overview?.emblem?.tier ?? globalState.tier}
                mode={overview?.emblem?.mode}
                unranked={anyUnranked}
                size="lg"
              />
              <div>
                <p className="text-[8px] font-black uppercase tracking-[0.3em]" style={{ color: meta.color }}>Temporada {overview?.seasonKey ?? '—'}</p>
                <h3 className="font-header text-2xl font-black uppercase italic tracking-tight text-white sm:text-3xl">Progreso Ranked</h3>
                <p className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-white/40">
                  {anyUnranked ? 'Unranked · tu primera partida ranked te asigna tus primeros puntos y el primer tier' : `${globalState.tierLabel} · ${globalState.points} copas`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:text-white"
              >
                <Icon name="refresh" size={11} /> Actualizar
              </button>
              <button type="button" onClick={onClose} aria-label="Cerrar progreso ranked" className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/5 text-white/55 transition hover:text-white">
                <Icon name="close" size={14} />
              </button>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 custom-scrollbar">
          {loading ? (
            <div className="space-y-3">
              <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
              <div className="h-40 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />
            </div>
          ) : !overview ? (
            <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
              <p className="text-sm font-bold text-white/55">Inicia sesión para ver tu progreso ranked.</p>
            </div>
          ) : (
            <>
              {overview.sanction?.blocked && (
                <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-3.5">
                  <p className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-rose-200">
                    <Icon name="warning" size={12} /> Ranked bloqueado{overview.sanction.permanent ? ' permanentemente' : ` hasta ${overview.sanction.bannedUntil ?? 'nuevo aviso'}`}
                  </p>
                  <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-rose-100/70">{overview.sanction.reason || 'Sanción activa de anti-cheat.'}</p>
                </div>
              )}

              {/* Barra de progreso con color de división */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/70">
                    <Icon name={meta.icon} size={13} /> {globalState.tierLabel}
                  </p>
                  <p className="text-[8px] font-black uppercase tracking-widest text-white/45">
                    {anyUnranked ? 'Sin colocar' : `${globalState.points} copas`}
                    {!anyUnranked && globalState.nextDivisionAt ? ` · siguiente división ${globalState.nextDivisionAt}` : ''}
                  </p>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full border border-white/10 bg-black/60">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${anyUnranked ? 4 : Math.max(4, globalState.progress)}%`,
                      backgroundImage: `linear-gradient(90deg, ${meta.color}, ${meta.color2})`,
                      boxShadow: `0 0 18px ${meta.color}aa`,
                    }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[7px] font-black uppercase tracking-widest text-white/30">
                  <span>Piso de división: {meta.minPoints} copas</span>
                  <span>{globalState.progress}% del tier</span>
                  <span>{globalState.nextDivisionAt ? `${globalState.nextDivisionAt} copas` : 'Cima Muzicmaniático'}</span>
                </div>
                <p className="mt-2 text-[7px] font-bold uppercase tracking-widest text-white/30">
                  Al bajar nunca pierdes el piso de tu división. Perder resta copas variables según división y tier.
                </p>
              </div>

              {/* Roadmap de divisiones */}
              <div>
                <p className="mb-2 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/45">
                  <Icon name="flag" size={11} className="text-cyan-300" /> Roadmap de divisiones · 3 tiers por división
                </p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {RANKED_DIVISIONS.map((division, index) => {
                    const active = division.id === globalState.division.id && !anyUnranked;
                    const reached = !anyUnranked && globalState.points >= division.minPoints;
                    return (
                      <div
                        key={division.id}
                        className={`relative overflow-hidden rounded-2xl border p-3 transition ${active ? 'bg-white/[0.06]' : 'border-white/10 bg-black/35'}`}
                        style={active ? { borderColor: `${division.color}aa`, boxShadow: `0 0 22px -10px ${division.color}` } : undefined}
                      >
                        <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: reached ? `linear-gradient(120deg, ${division.color}22, transparent 70%)` : undefined }} />
                        <div className="relative flex items-center gap-2">
                          <span
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-white"
                            style={{ borderColor: `${division.color}88`, backgroundImage: `linear-gradient(135deg, ${division.color}44, ${division.color2}66)`, opacity: reached || active ? 1 : 0.45 }}
                          >
                            <Icon name={division.icon} size={15} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-header text-[11px] font-black uppercase italic text-white">{division.label}</p>
                            <p className="text-[7px] font-black uppercase tracking-widest" style={{ color: division.color }}>
                              {division.minPoints} copas · Tier {active ? globalState.tier : 'I-III'}
                            </p>
                          </div>
                          {active && <span className="rounded-full border border-white/15 bg-black/50 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-white">Actual</span>}
                        </div>
                        <p className="relative mt-1.5 flex flex-wrap items-center gap-1 text-[7px] font-bold uppercase tracking-widest text-white/35">
                          <span className="inline-flex items-center gap-1"><Icon name="star" size={8} /> +{division.rewardXp || 250} XP pase</span>
                          <span className="inline-flex items-center gap-1"><Icon name="gift" size={8} /> +{division.rewardBeatz || 0} Beatz</span>
                        </p>
                        <div className="relative mt-1.5 flex gap-1">
                          {[1, 2, 3].map((tierNum) => {
                            const activeTier = active && globalState.tier === tierNum;
                            return (
                              <span
                                key={tierNum}
                                className="flex-1 rounded-md border py-1 text-center text-[7px] font-black"
                                style={{
                                  borderColor: activeTier ? division.color : 'rgba(255,255,255,0.08)',
                                  backgroundColor: activeTier ? `${division.color}33` : 'rgba(0,0,0,0.25)',
                                  color: activeTier ? '#fff' : 'rgba(255,255,255,0.35)',
                                }}
                              >
                                {tierNum === 1 ? 'I' : tierNum === 2 ? 'II' : 'III'}
                              </span>
                            );
                          })}
                        </div>
                        <span className="pointer-events-none absolute right-2 top-2 text-[7px] font-black text-white/15">{String(index + 1).padStart(2, '0')}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Estadísticas por modo y emblema */}
              <div>
                <p className="mb-2 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/45">
                  <Icon name="gamepad" size={11} className="text-fuchsia-300" /> Ranked por modo · elige tu emblema
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {RANKED_FORMATS.map((format) => {
                    const aggregate = overview.byMode[format.id];
                    const row = overview.rows.find((entry) => formatForMode(entry.mode_key).id === format.id);
                    const unranked = !row || isUnrankedProfile(row);
                    const state = row ? stateFromPoints(Number(row.points ?? 0)) : stateFromPoints(0);
                    const division = state.division;
                    const emblemActive = (overview.emblem?.mode ?? null) === format.id;
                    return (
                      <div key={format.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-black/40 text-white/70">
                              <Icon name={format.icon} size={15} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate font-header text-[11px] font-black uppercase italic text-white">{format.label}</p>
                              <p className="text-[7px] font-black uppercase tracking-widest" style={{ color: unranked ? '#94a3b8' : division.color }}>
                                {unranked ? 'Unranked' : state.tierLabel} · {format.style.toUpperCase()}
                              </p>
                            </div>
                          </div>
                          {unranked ? (
                            <span className="rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/35">Sin jugar</span>
                          ) : (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void chooseEmblem(emblemActive ? null : format.id)}
                              className={`shrink-0 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                                emblemActive ? 'border-cyan-300/55 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/5 text-white/50 hover:text-white'
                              }`}
                            >
                              <span className="inline-flex items-center gap-1"><Icon name={emblemActive ? 'check' : 'medal'} size={9} /> {emblemActive ? 'Emblema activo' : 'Usar emblema'}</span>
                            </button>
                          )}
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/50">
                          <div className="h-full rounded-full" style={{ width: `${unranked ? 0 : Math.max(4, state.progress)}%`, backgroundImage: `linear-gradient(90deg, ${division.color}, ${division.color2})` }} />
                        </div>
                        <div className="mt-2 grid grid-cols-4 gap-1 text-center">
                          {[
                            ['Copas', unranked ? '—' : String(row?.points ?? aggregate?.state.points ?? 0)],
                            ['Partidas', String(row?.matches ?? 0)],
                            ['Victorias', String(row?.wins ?? 0)],
                            ['Derrotas', String(row?.losses ?? 0)],
                          ].map(([label, value]) => (
                            <div key={label} className="rounded-lg border border-white/5 bg-black/30 px-1 py-1.5">
                              <p className="text-[6px] font-black uppercase tracking-widest text-white/30">{label}</p>
                              <p className="font-header text-[11px] font-black text-white">{value}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/35 p-3 text-[8px] font-bold uppercase leading-relaxed tracking-widest text-white/40">
                <p className="mb-1 inline-flex items-center gap-1.5 font-black text-white/65"><Icon name="info" size={11} /> Reglas ranked</p>
                • Al entrar online eliges Casual o Ranked. Casual no otorga copas ni emblema, pero da Beatz al ganar.<br />
                • Ranked se reinicia cada temporada y es un sistema aparte por modo (PVP / TEAM / FFA).<br />
                • Empate = 0 beneficios y 0 pérdida. Desconexión: victoria al rival tras 10s casual / 20s ranked.<br />
                • En equipo la recompensa se reparte entre compañeros al ganar; al perder el doble se reparte.<br />
                • Subir tier da XP directo al pase; subir división da XP + Beatz crecientes; Muzicmaniático asegura al menos la mitad del pase.
              </div>
            </>
          )}
          {error && <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-[9px] font-bold uppercase tracking-widest text-rose-200">{error}</p>}
        </div>
      </div>
    </div>
  );
  return createPortal(content, document.body);
}
