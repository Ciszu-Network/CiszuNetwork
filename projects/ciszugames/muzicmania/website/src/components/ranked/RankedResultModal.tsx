'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '@ciszu/ui';
import { divisionMeta, formatForMode } from '@/lib/ranked/rankedSystem';
import { RankedEmblemBadge } from './RankedProgressModal';

export interface RankedUiResult {
  kind: 'ranked' | 'casual';
  roomId?: string;
  tie?: boolean;
  flagged?: boolean;
  modeKey?: string;
  byUser?: Record<string, {
    user_id: string;
    won: boolean;
    delta: number;
    pointsBefore: number;
    pointsAfter: number;
    divisionBefore: string;
    divisionAfter: string;
    tierBefore: number;
    tierAfter: number;
    xp: number;
    beatz: number;
    promotedTier: boolean;
    promotedDivision: boolean;
    placement: boolean;
    compensated?: boolean;
    sanctioned?: boolean;
    unrankedBefore?: boolean;
  }>;
  sanction?: { user_id: string; strikes: number; banned_until: string | null; permanently_banned: boolean; message: string } | null;
  casualWinners?: string[];
}

export default function RankedResultModal({
  result,
  userId,
  onClose,
  onOpenRoadmap,
}: {
  result: RankedUiResult | null;
  userId: string | null;
  onClose: () => void;
  onOpenRoadmap?: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    if (!result) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [result, onClose]);
  if (!result || !mounted) return null;

  const mine = userId && result.byUser ? result.byUser[userId] : null;
  const wronged = Boolean(mine?.compensated);
  if (result.kind === 'casual') {
    const won = Boolean(userId && result.casualWinners?.includes(userId));
    return createPortal(
      <div className="fixed inset-0 z-[270] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Resultado casual" onClick={onClose}>
        <div className="w-full max-w-md rounded-[2rem] border border-emerald-400/35 bg-[#080b12] p-6 text-center shadow-2xl" onClick={(event) => event.stopPropagation()}>
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-emerald-400/35 bg-emerald-400/10 text-emerald-300">
            <Icon name={result.tie ? 'target' : won ? 'trophy' : 'heart'} size={24} />
          </span>
          <p className="mt-3 text-[8px] font-black uppercase tracking-[0.3em] text-emerald-300">Partida casual</p>
          <h3 className="mt-1 font-header text-2xl font-black uppercase italic text-white">{result.tie ? '¡Empate!' : won ? '¡Victoria!' : 'Partida terminada'}</h3>
          <p className="mt-2 text-[9px] font-bold uppercase tracking-widest text-white/45">
            {result.tie ? 'Sin beneficios ni pérdidas: nadie suma Beatz.' : won ? 'Ganaste en casual: +10 Beatz acreditados.' : 'Casual no resta puntos ranked ni emblema.'}
          </p>
          {result.casualWinners && result.casualWinners.length > 0 && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-amber-200">
              <Icon name="gift" size={11} /> Ganadores: {result.casualWinners.length}
            </p>
          )}
          <button type="button" onClick={onClose} className="mt-5 w-full rounded-xl border border-emerald-400/40 bg-emerald-400/15 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-emerald-100 hover:bg-emerald-400/25">
            Continuar
          </button>
        </div>
      </div>,
      document.body,
    );
  }

  const format = formatForMode(result.modeKey);
  const beforeMeta = divisionMeta(mine?.divisionBefore);
  const afterMeta = divisionMeta(mine?.divisionAfter);
  const sanctionedMe = Boolean(mine?.sanctioned);

  return createPortal(
    <div className="fixed inset-0 z-[270] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Recompensa ranked" onClick={onClose}>
      <div
        className="w-full max-w-lg overflow-hidden rounded-[2rem] border bg-[#080b12] shadow-2xl"
        style={{ borderColor: `${afterMeta.color}66`, boxShadow: `0 30px 120px -40px ${afterMeta.color}aa` }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="relative overflow-hidden p-5">
          <div className="pointer-events-none absolute inset-0 opacity-70" style={{ background: `radial-gradient(circle at 15% 0%, ${afterMeta.color}44, transparent 48%), linear-gradient(120deg, ${afterMeta.color2}22, transparent 65%)` }} />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-200"><Icon name="trophy" size={11} /> Recompensa ranked · {format.label}</p>
              <h3 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white sm:text-3xl">
                {result.tie ? 'Empate sin cambios' : result.flagged ? 'Partida sancionada' : sanctionedMe ? 'Sanción anti-cheat' : mine?.compensated ? '¡Compensación de victoria!' : mine?.won ? '¡Victoria ranked!' : mine ? 'Derrota ranked' : 'Resultado ranked'}
              </h3>
            </div>
            <button type="button" onClick={onClose} aria-label="Cerrar recompensa ranked" className="grid h-8 w-8 place-items-center rounded-full border border-white/10 bg-black/35 text-white/55 hover:text-white">
              <Icon name="close" size={13} />
            </button>
          </div>
        </div>

        <div className="space-y-3 p-5 pt-0">
          {result.tie ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center">
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/55">Empate = 0 beneficios y sin pérdida de copas. No se otorga XP ni Beatz.</p>
            </div>
          ) : mine ? (
            <>
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-center justify-between gap-3">
                  <RankedEmblemBadge
                    division={mine.divisionAfter}
                    tier={mine.tierAfter}
                    mode={result.modeKey}
                    unranked={false}
                    size="lg"
                  />
                  <div className="text-right">
                    <p className="text-[7px] font-black uppercase tracking-widest text-white/35">{mine.placement ? 'Colocación inicial' : 'Cambio de copas'}</p>
                    <p className={`font-header text-3xl font-black ${mine.delta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {mine.delta > 0 ? '+' : ''}{mine.delta}
                    </p>
                    <p className="text-[8px] font-black uppercase tracking-widest text-white/35">{mine.pointsBefore} → {mine.pointsAfter} copas</p>
                  </div>
                </div>
                {(mine.promotedTier || mine.promotedDivision) && (
                  <div className="mt-3 space-y-1 rounded-xl border border-amber-300/30 bg-amber-400/[0.08] p-2.5">
                    {mine.promotedDivision && (
                      <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200">
                        <Icon name="crown" size={11} /> ¡Subiste a la división {afterMeta.label} ({beforeMeta.label} → {afterMeta.label})!
                      </p>
                    )}
                    {mine.promotedTier && !mine.promotedDivision && (
                      <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-amber-200">
                        <Icon name="star" size={11} /> ¡Subiste al tier {mine.tierAfter === 2 ? 'II' : 'III'} de {afterMeta.label}!
                      </p>
                    )}
                  </div>
                )}
                {mine.compensated && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                    <Icon name="shield" size={11} /> Compensación por rival tramposo: puntos y victoria acreditados como si hubieras ganado.
                  </p>
                )}
                {sanctionedMe && (
                  <p className="mt-2 text-[8px] font-black uppercase tracking-widest text-rose-300">
                    Progreso reciente removido por anti-cheat. {result.sanction?.permanently_banned ? 'Ban permanente del ranked.' : `Sanción activa hasta ${result.sanction?.banned_until ?? 'nuevo aviso'}.`}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-cyan-300/25 bg-cyan-400/[0.06] p-3 text-center">
                  <p className="inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-cyan-200/70"><Icon name="star" size={10} /> XP al pase</p>
                  <p className="mt-0.5 font-header text-2xl font-black text-cyan-100">+{mine.xp.toLocaleString('es-VE')}</p>
                  <p className="text-[7px] font-bold uppercase tracking-widest text-white/35">Subir tier otorga 400 XP directo</p>
                </div>
                <div className="rounded-2xl border border-amber-300/25 bg-amber-400/[0.06] p-3 text-center">
                  <p className="inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-amber-200/70"><Icon name="heart" size={10} /> Beatz</p>
                  <p className="mt-0.5 font-header text-2xl font-black text-amber-100">+{mine.beatz.toLocaleString('es-VE')}</p>
                  <p className="text-[7px] font-bold uppercase tracking-widest text-white/35">Recompensa por subir división</p>
                </div>
              </div>
              <p className="text-center text-[7px] font-bold uppercase tracking-widest text-white/30">
                {mine.won ? 'Ranked otorga recompensa x2. ' : ''}Perder resta copas variables según división y tier, sin bajar del piso de tu división.
              </p>
            </>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-[9px] font-bold uppercase tracking-widest text-white/55">Resultado ranked registrado para los jugadores de la sala.</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {onOpenRoadmap && (
              <button
                type="button"
                onClick={() => { onClose(); onOpenRoadmap(); }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-white/60 transition hover:text-white"
              >
                <Icon name="chart-bar" size={11} /> Ver roadmap ranked
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-black transition hover:brightness-110"
              style={{ backgroundImage: `linear-gradient(135deg, ${afterMeta.color}, #ffffff)` }}
            >
              <Icon name="check" size={11} /> Continuar
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
