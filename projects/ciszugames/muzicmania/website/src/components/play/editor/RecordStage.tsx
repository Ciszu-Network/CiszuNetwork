'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import type { ChartNote } from '@/types/level';
import { LANE_COLORS, LANE_GLYPHS, LANE_ROTATIONS } from '@/lib/editor/editorModel';

export interface RecordPressFeedback {
  id: number;
  lane: number;
  at: number;
}

interface RecordStageProps {
  notes: ChartNote[];
  currentTime: number;
  previewSkin?: string;
  recording: boolean;
  paused: boolean;
  presses: RecordPressFeedback[];
}

const APPROACH_SEC = 1.9;
const HIT_LINE_PCT = 84;

/**
 * Escenario de grabación: las flechas nacen arriba y caen hasta la línea de
 * acierto real del usuario. Cada tecla pulsada genera una flecha en el
 * instante exacto del audio que está sonando.
 */
export default function RecordStage({ notes, currentTime, previewSkin = 'default', recording, paused, presses }: RecordStageProps) {
  void previewSkin;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const visible = useMemo(() => {
    return notes
      .filter((note) => {
        const delta = note.time - currentTime;
        return delta >= -0.16 && delta <= APPROACH_SEC;
      })
      .slice(0, 220);
  }, [notes, currentTime]);

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const recentPresses = presses.filter((press) => now - press.at < 520);

  return (
    <div ref={containerRef} className="relative h-[480px] w-full max-w-[720px] overflow-hidden rounded-2xl border border-white/10 bg-[#03040c]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_10%,rgba(34,211,238,0.14),transparent_55%)]" />
      <div className="absolute left-4 top-3 z-10 flex items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/50">
        <span className={`h-2 w-2 rounded-full ${recording ? (paused ? 'bg-amber-300' : 'animate-pulse bg-rose-500') : 'bg-white/20'}`} />
        {recording ? (paused ? 'Grabación en pausa' : 'Grabando · las flechas caen desde arriba') : 'Modo grabación listo'}
      </div>
      <div className="absolute right-4 top-3 z-10 rounded-full border border-white/10 bg-black/50 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-white/45">
        {notes.length} flechas
      </div>
      <div className="absolute inset-x-10 top-0 bottom-0 grid grid-cols-4">
        {[0, 1, 2, 3].map((lane) => (
          <div key={lane} className="relative border-x border-white/5">
            <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/[0.04]" />
          </div>
        ))}
      </div>
      <div
        className="pointer-events-none absolute inset-x-10 z-0 h-[2px] bg-white/75 shadow-[0_0_14px_rgba(255,255,255,0.65)]"
        style={{ top: `${HIT_LINE_PCT}%` }}
      />
      <div className="pointer-events-none absolute inset-x-10 z-0 grid grid-cols-4" style={{ top: `${HIT_LINE_PCT}%` }}>
        {[0, 1, 2, 3].map((lane) => {
          const pressed = recentPresses.some((press) => press.lane === lane);
          return (
            <div key={lane} className="flex justify-center">
              <span
                className="grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full border-2 text-lg font-black"
                style={{
                  borderColor: LANE_COLORS[lane],
                  color: LANE_COLORS[lane],
                  backgroundColor: pressed ? `${LANE_COLORS[lane]}33` : 'rgba(0,0,0,0.35)',
                  boxShadow: pressed ? `0 0 24px ${LANE_COLORS[lane]}` : 'none',
                  transform: `translateY(-50%) rotate(${LANE_ROTATIONS[lane]}deg)`,
                }}
              >
                {LANE_GLYPHS[lane]}
              </span>
            </div>
          );
        })}
      </div>
      <div className="pointer-events-none absolute inset-x-10 top-0 bottom-0">
        {visible.map((note, index) => {
          const delta = note.time - currentTime;
          const progress = Math.max(0, Math.min(1.05, 1 - delta / APPROACH_SEC));
          const top = `${progress * HIT_LINE_PCT}%`;
          const lane = note.lane;
          const left = `${lane * 25 + 12.5}%`;
          const hit = delta <= 0.04;
          return (
            <span
              key={`${note.time.toFixed(3)}:${lane}:${index}`}
              className="absolute grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg text-base font-black"
              style={{
                left,
                top,
                color: note.type === 'mine' ? '#ff2244' : LANE_COLORS[lane],
                backgroundColor: note.type === 'mine' ? 'rgba(255,34,68,0.18)' : `${LANE_COLORS[lane]}22`,
                border: `1px solid ${note.type === 'mine' ? '#ff2244' : LANE_COLORS[lane]}`,
                transform: `translate(-50%, -50%) rotate(${LANE_ROTATIONS[lane]}deg) scale(${hit ? 1.15 : 0.95})`,
                opacity: delta < -0.1 ? Math.max(0, 1 + delta / 0.16) : 1,
                boxShadow: `0 0 14px ${LANE_COLORS[lane]}55`,
              }}
            >
              {note.type === 'mine' ? '✕' : LANE_GLYPHS[lane]}
            </span>
          );
        })}
      </div>
      {recentPresses.map((press) => (
        <span
          key={press.id}
          className="record-press-fall pointer-events-none absolute z-10 grid h-9 w-9 -translate-x-1/2 place-items-center rounded-xl border text-lg font-black"
          style={{
            left: `${press.lane * 25 + 12.5}%`,
            top: '8%',
            color: LANE_COLORS[press.lane],
            borderColor: LANE_COLORS[press.lane],
            backgroundColor: `${LANE_COLORS[press.lane]}22`,
            ['--record-fall' as string]: `${HIT_LINE_PCT - 8}%`,
            animationDuration: '460ms',
          }}
        >
          {LANE_GLYPHS[press.lane]}
        </span>
      ))}
      <style>{`
        @keyframes recordPressFall {
          0% { top: 8%; opacity: 0.4; transform: translate(-50%, 0) scale(1.05); }
          80% { opacity: 1; }
          100% { top: var(--record-fall); opacity: 0; transform: translate(-50%, 0) scale(0.8); }
        }
        .record-press-fall { animation-name: recordPressFall; animation-timing-function: cubic-bezier(.2,.7,.3,1); animation-fill-mode: forwards; }
      `}</style>
    </div>
  );
}
