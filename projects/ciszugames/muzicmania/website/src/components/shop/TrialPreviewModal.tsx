'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { ShopItem } from '@/lib/economy/types';
import { getArrowSkinVisual } from '@/lib/arrowSkins';
import { getParticleSkinVisual } from '@/lib/particleSkins';
import { CosmeticVisual, COSMETIC_CATEGORY_META, cosmeticColors } from '@/components/cosmetics/CosmeticVisual';
import { RarityBadge, type InteractionKind } from './ShopBits';
import {
  CategoryIcon,
  CheckIcon,
  ClockIcon,
  CurrencyIcon,
  PlayIcon,
  RarityIcon,
  ShopItemActionsMenu,
  ShopModalShell,
  TicketIcon,
  TrialCountdown,
  formatCountdown,
  useNow,
  type SeasonMeta,
} from './ShopUi';

type ArrowState = 'hit' | 'hold' | 'fail';

const DEFAULT_KEYS: [string, string, string, string] = ['KeyA', 'KeyS', 'KeyW', 'KeyD'];
const ARROW_KEYS: [string, string, string, string] = ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'];
const LANE_LABELS = ['Izquierda', 'Abajo', 'Arriba', 'Derecha'];

function keyLabel(code: string): string {
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowRight') return '→';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowDown') return '↓';
  if (code === 'Space') return 'Espacio';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code.replace(/^Numpad/, 'Num');
}

function readAccountKeys(): [string, string, string, string] {
  if (typeof window === 'undefined') return DEFAULT_KEYS;
  try {
    const mode = window.localStorage.getItem('input_mode');
    if (mode === 'arrows') return ARROW_KEYS;
    if (mode === 'wasd') return DEFAULT_KEYS;
    const raw = window.localStorage.getItem('custom_keys');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === 4 && parsed.every((key) => typeof key === 'string')) {
        return parsed as [string, string, string, string];
      }
    }
  } catch {
    /* storage no disponible */
  }
  return DEFAULT_KEYS;
}

function arrowPath(shape: string): string {
  if (shape === 'wing') return 'M0 -14 L12 -1 L8 1 L4 0 L4 13 L-4 13 L-4 0 L-8 1 L-12 -1 Z';
  if (shape === 'diamond') return 'M0 -14 L8 -2 L3 14 L0 9 L-3 14 L-8 -2 Z';
  if (shape === 'shard') return 'M0 -14 L7 -3 L4 0 L6 13 L2 9 L0 13 L-2 9 L-6 13 L-4 0 L-7 -3 Z';
  if (shape === 'rounded') return 'M0 -14 Q11 -3 9 4 Q8 8 4 6 L4 13 Q0 15 -4 13 L-4 6 Q-8 8 -9 4 Q-11 -3 0 -14 Z';
  if (shape === 'star') {
    const points: string[] = [];
    for (let i = 0; i < 16; i += 1) {
      const angle = (Math.PI / 8) * i - Math.PI / 2;
      const radius = i % 2 === 0 ? 14 : 9;
      const x = (Math.cos(angle) * radius).toFixed(2);
      const y = (Math.sin(angle) * radius + 1).toFixed(2);
      points.push(`${i === 0 ? 'M' : 'L'}${x} ${y}`);
    }
    return `${points.join(' ')} Z`;
  }
  return 'M0 -13 L12 6 L4.5 6 L4.5 14 L-4.5 14 L-4.5 6 L-12 6 Z';
}

const ARROW_ROTATIONS = [-90, 180, 0, 90];

function ArrowPreviewStage({ item }: { item: ShopItem }) {
  const [keys, setKeys] = useState<[string, string, string, string]>(DEFAULT_KEYS);
  const [mode, setMode] = useState<'arrows' | 'wasd' | 'custom'>('wasd');
  const [activeLane, setActiveLane] = useState(0);
  const [state, setState] = useState<ArrowState>('hit');
  const [burstKey, setBurstKey] = useState(0);
  const [auto, setAuto] = useState(true);
  const stateRef = useRef<ArrowState>('hit');
  const laneRef = useRef(0);
  const visual = useMemo(() => getArrowSkinVisual(item.asset_key), [item.asset_key]);
  const colors = visual.colors.length >= 3 ? visual.colors : cosmeticColors(item);
  const [c1, c2 = c1, c3 = c1] = colors;
  const shapePath = arrowPath(visual.shape);

  useEffect(() => {
    setKeys(readAccountKeys());
    try {
      const savedMode = window.localStorage.getItem('input_mode');
      setMode(savedMode === 'arrows' ? 'arrows' : savedMode === 'custom' ? 'custom' : 'wasd');
    } catch { /* noop */ }
  }, []);

  const trigger = (lane: number, next: ArrowState) => {
    laneRef.current = lane;
    stateRef.current = next;
    setActiveLane(lane);
    setState(next);
    setBurstKey((value) => value + 1);
  };

  useEffect(() => {
    if (!auto) return;
    const sequence: Array<{ lane: number; state: ArrowState }> = [
      { lane: 0, state: 'hit' },
      { lane: 2, state: 'hold' },
      { lane: 1, state: 'hit' },
      { lane: 3, state: 'fail' },
      { lane: 0, state: 'hold' },
      { lane: 3, state: 'hit' },
    ];
    let index = 0;
    const timer = window.setInterval(() => {
      const step = sequence[index % sequence.length];
      trigger(step.lane, step.state);
      index += 1;
    }, 1400);
    return () => window.clearInterval(timer);
  }, [auto]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const lane = keys.indexOf(event.code);
      if (lane < 0) return;
      event.preventDefault();
      setAuto(false);
      if (laneRef.current === lane && stateRef.current !== 'fail') {
        trigger(lane, stateRef.current === 'hit' ? 'hold' : 'hit');
      } else {
        trigger(lane, 'fail');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [keys]);

  const stateColor = state === 'hit' ? '#34d399' : state === 'hold' ? '#fbbf24' : '#fb7185';
  const stateLabel = state === 'hit' ? '¡Acierto!' : state === 'hold' ? 'Mantener' : 'Fallar';

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050c] p-3">
      <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: `radial-gradient(circle at 50% 85%, ${stateColor}33, transparent 55%)` }} />
      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/65">
          <CategoryIcon category="arrow_skin" size={11} /> Vista previa reactiva · {mode === 'arrows' ? 'Flechas' : mode === 'custom' ? 'Teclas personalizadas' : 'WASD'}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[8px] font-black uppercase tracking-widest" style={{ borderColor: `${stateColor}88`, backgroundColor: `${stateColor}22`, color: stateColor }}>
          {state === 'hit' ? '★' : state === 'hold' ? <ClockIcon size={10} /> : '✕'} {stateLabel}
        </span>
      </div>

      <div className="relative mt-3 grid grid-cols-4 gap-2">
        {LANE_LABELS.map((laneLabel, lane) => {
          const isActive = activeLane === lane;
          const isTarget = isActive && state !== 'fail';
          const arrowColor = state === 'fail' && isActive ? '#fb7185' : c1;
          return (
            <button
              key={laneLabel}
              type="button"
              onClick={() => {
                setAuto(false);
                trigger(lane, 'hit');
              }}
              className="group relative flex h-44 flex-col items-center justify-end overflow-hidden rounded-xl border bg-black/40 pb-2 transition"
              style={{
                borderColor: isActive ? `${stateColor}88` : 'rgba(255,255,255,0.08)',
                boxShadow: isActive ? `0 0 22px -8px ${stateColor}` : undefined,
              }}
              aria-label={`Probar carril ${laneLabel}`}
            >
              <div className="absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
              {auto && (
                <span
                  key={`${burstKey}-${lane}`}
                  className="absolute left-1/2 top-0 -translate-x-1/2"
                  style={{ animation: isActive ? 'trialNoteFall 1.15s ease-in forwards' : undefined, opacity: isActive ? 1 : 0 }}
                >
                  <svg viewBox="0 0 32 32" width="28" height="28" style={{ filter: `drop-shadow(0 0 7px ${c1})` }}>
                    <g transform={`translate(16 16) rotate(${ARROW_ROTATIONS[lane]}) scale(.92)`}>
                      <path d={shapePath} fill={c1} stroke={c3} strokeWidth="1.4" opacity=".95" />
                    </g>
                  </svg>
                </span>
              )}
              <span className="absolute top-2 text-[7px] font-black uppercase tracking-widest text-white/25">{laneLabel}</span>
              <div
                className={`relative grid h-14 w-14 place-items-center rounded-xl border transition-all ${isTarget && state === 'hold' ? 'scale-110 animate-pulse' : ''} ${state === 'fail' && isActive ? 'opacity-50' : ''}`}
                style={{
                  borderColor: isActive ? `${stateColor}aa` : 'rgba(255,255,255,0.15)',
                  backgroundColor: isActive ? `${stateColor}1a` : 'rgba(255,255,255,0.03)',
                  boxShadow: isActive ? `0 0 20px -4px ${stateColor}` : undefined,
                }}
              >
                <svg viewBox="0 0 32 32" width="38" height="38" style={{ filter: `drop-shadow(0 0 5px ${arrowColor})`, transform: state === 'hit' && isActive ? 'scale(1.1)' : undefined }}>
                  <g transform={`translate(16 16) rotate(${ARROW_ROTATIONS[lane]})`}>
                    <path d={shapePath} fill={state === 'fail' && isActive ? 'rgba(251,113,133,0.25)' : `url(#trialArrow-${lane})`} stroke={state === 'fail' && isActive ? '#fb7185' : c1} strokeWidth="1.5" />
                    <defs>
                      <linearGradient id={`trialArrow-${lane}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor={c1} />
                        <stop offset="55%" stopColor={c2} />
                        <stop offset="100%" stopColor={c3} />
                      </linearGradient>
                    </defs>
                  </g>
                </svg>
                {state === 'fail' && isActive && (
                  <svg viewBox="0 0 24 24" width="26" height="26" className="absolute text-rose-300"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                )}
                {state === 'hold' && isActive && (
                  <span className="absolute -bottom-1.5 rounded-full border border-amber-300/60 bg-amber-400/25 px-1 text-[6px] font-black uppercase tracking-widest text-amber-100">hold</span>
                )}
              </div>
              <span className="relative mt-2 rounded-md border border-white/15 bg-black/70 px-2 py-0.5 font-mono text-[8px] font-black text-white/80">
                {keyLabel(keys[lane] ?? DEFAULT_KEYS[lane])}
              </span>
              {isActive && state === 'hit' && (
                <span key={`burst-${burstKey}`} className="pointer-events-none absolute inset-0" style={{ animation: 'trialBurst 0.6s ease-out forwards' }}>
                  {[0, 1, 2, 3, 4, 5].map((dot) => (
                    <span
                      key={dot}
                      className="absolute left-1/2 top-[62%] h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: dot % 2 === 0 ? c2 : c3,
                        transform: `rotate(${dot * 60}deg) translateY(-22px)`,
                        opacity: 0.85,
                      }}
                    />
                  ))}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="relative mt-3 flex flex-wrap items-center justify-center gap-1.5">
        {([
          { id: 'hit' as const, label: 'Acierto' },
          { id: 'hold' as const, label: 'Mantener' },
          { id: 'fail' as const, label: 'Fallar' },
        ]).map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setAuto(false);
              trigger(0, option.id);
            }}
            className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest transition ${
              state === option.id ? 'border-white/40 bg-white/10 text-white' : 'border-white/10 bg-white/[0.03] text-white/40 hover:text-white'
            }`}
          >
            {option.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setAuto((value) => !value)}
          className={`rounded-lg border px-2.5 py-1 text-[7px] font-black uppercase tracking-widest transition ${
            auto ? 'border-cyan-300/45 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/[0.03] text-white/45 hover:text-white'
          }`}
        >
          Auto {auto ? 'ON' : 'OFF'}
        </button>
      </div>
      <p className="relative mt-2 text-center text-[8px] font-bold uppercase tracking-widest text-white/30">
        Pulsa tus teclas configuradas ({keys.map(keyLabel).join(' ')}) o toca los carriles para probar los estados
      </p>
    </div>
  );
}

function ParticlePreviewStage({ item }: { item: ShopItem }) {
  const [particlesOn, setParticlesOn] = useState(true);
  const [animated, setAnimated] = useState(true);
  const [burst, setBurst] = useState(0);
  const visual = useMemo(() => getParticleSkinVisual(item.asset_key), [item.asset_key]);
  const colors = visual.colors.length > 0 ? visual.colors : cosmeticColors(item);
  const shape = String(item.metadata?.shape ?? visual.shape ?? 'circle');
  const dots = useMemo(
    () => Array.from({ length: 22 }, (_, index) => ({
      id: index,
      x: (index * 37 + 11) % 96 + 2,
      y: (index * 53 + 17) % 84 + 6,
      size: 4 + ((index * 7) % 7),
      color: colors[index % colors.length],
      delay: (index % 7) * 0.18,
      shape: index % 4 === 0 ? 'spark' : shape,
      rotate: (index * 29) % 360,
    })),
    [colors, shape],
  );

  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050c] p-3">
      <div className="pointer-events-none absolute inset-0 opacity-60" style={{ background: `radial-gradient(circle at 30% 25%, ${colors[0]}33, transparent 50%), radial-gradient(circle at 75% 70%, ${colors[1 % colors.length]}2e, transparent 50%)` }} />
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/65">
          <CategoryIcon category="particle_skin" size={11} /> Partículas · {shape}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setParticlesOn((value) => !value)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${particlesOn ? 'border-emerald-300/45 bg-emerald-400/15 text-emerald-100' : 'border-white/10 bg-white/[0.03] text-white/40'}`}
          >
            {particlesOn && <CheckIcon size={10} />} Partículas
          </button>
          <button
            type="button"
            onClick={() => setAnimated((value) => !value)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${animated ? 'border-cyan-300/45 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/[0.03] text-white/40'}`}
          >
            {animated ? 'Animated ON' : 'Animated OFF'}
          </button>
          <button
            type="button"
            onClick={() => setBurst((value) => value + 1)}
            className="rounded-lg border border-fuchsia-300/40 bg-fuchsia-400/15 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-fuchsia-100"
          >
            Acierto ✦
          </button>
        </div>
      </div>
      <div className="relative mt-2 h-56 overflow-hidden rounded-xl border border-white/10 bg-black/40">
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-white/10 to-transparent" />
        {particlesOn && dots.map((dot) => (
          <span
            key={`${burst}-${dot.id}`}
            className="absolute"
            style={{
              left: `${dot.x}%`,
              top: `${dot.y}%`,
              color: dot.color,
              animation: animated ? `trialParticleFloat 2.6s ease-in-out ${dot.delay}s infinite alternate` : undefined,
              transform: `rotate(${dot.rotate}deg)`,
            }}
          >
            <ParticleShape shape={dot.shape} size={dot.size} color={dot.color} />
          </span>
        ))}
        {!particlesOn && (
          <p className="absolute inset-0 grid place-items-center text-[9px] font-black uppercase tracking-widest text-white/30">Partículas desactivadas</p>
        )}
      </div>
    </div>
  );
}

function ParticleShape({ shape, size, color }: { shape: string; size: number; color: string }) {
  if (shape === 'star' || shape === 'spark') {
    return (
      <svg viewBox="0 0 24 24" width={size * 2} height={size * 2} style={{ filter: `drop-shadow(0 0 5px ${color})` }}>
        <path d="M12 2l2.4 6.4L21 11l-6.6 2.6L12 20l-2.4-6.4L3 11l6.6-2.6L12 2Z" fill={color} />
      </svg>
    );
  }
  if (shape === 'diamond') {
    return (
      <svg viewBox="0 0 24 24" width={size * 2} height={size * 2} style={{ filter: `drop-shadow(0 0 5px ${color})` }}>
        <path d="M12 2 20 12 12 22 4 12 12 2Z" fill={color} />
      </svg>
    );
  }
  if (shape === 'confetti') {
    return <span className="block rounded-[2px]" style={{ width: size * 2, height: size * 0.9, backgroundColor: color, boxShadow: `0 0 5px ${color}` }} />;
  }
  return <span className="block rounded-full" style={{ width: size * 1.5, height: size * 1.5, backgroundColor: color, boxShadow: `0 0 6px ${color}` }} />;
}

function CharacterPreviewStage({ item }: { item: ShopItem }) {
  const [animated, setAnimated] = useState(true);
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050c] p-3">
      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/65">
          <CategoryIcon category="character_skin" size={11} /> Personaje · vista previa
        </span>
        <button
          type="button"
          onClick={() => setAnimated((value) => !value)}
          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest transition ${animated ? 'border-cyan-300/45 bg-cyan-400/15 text-cyan-100' : 'border-white/10 bg-white/[0.03] text-white/40'}`}
        >
          {animated ? 'Animated ON' : 'Animated OFF'}
        </button>
      </div>
      <div className="relative mt-2 grid h-56 place-items-center overflow-hidden rounded-xl border border-white/10 bg-black/40">
        <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: `radial-gradient(circle at 50% 70%, ${cosmeticColors(item)[0]}33, transparent 55%)` }} />
        <div className={`relative h-44 w-56 ${animated ? 'trial-character-bob' : ''}`}>
          <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
        </div>
      </div>
    </div>
  );
}

export default function TrialPreviewModal({
  item,
  season,
  freeAvailable,
  tickets,
  hours,
  trialExpiresAt,
  boosterCount = 0,
  busy = false,
  interactionBusy = false,
  onClaim,
  onGrantTicket,
  onToggleInteraction,
  onOpenInfo,
  onClose,
}: {
  item: ShopItem;
  season?: SeasonMeta | null;
  freeAvailable: boolean;
  tickets: number;
  hours: number;
  trialExpiresAt?: string | null;
  boosterCount?: number;
  busy?: boolean;
  interactionBusy?: boolean;
  onClaim: (tickets: number) => void;
  onGrantTicket: () => void;
  onToggleInteraction?: (item: ShopItem, kind: InteractionKind) => void;
  onOpenInfo?: () => void;
  onClose: () => void;
}) {
  const now = useNow(1000);
  const maxTickets = Math.max(0, Math.min(100, tickets));
  const [useTickets, setUseTickets] = useState(0);
  useEffect(() => {
    setUseTickets((current) => Math.min(current, maxTickets));
  }, [maxTickets]);
  const permanentOwned = Boolean(item.permanent_owned ?? (item.owned && !item.is_trial));
  const active = Boolean(trialExpiresAt && Date.parse(trialExpiresAt) > now);
  const remaining = trialExpiresAt ? Date.parse(trialExpiresAt) - now : 0;
  const categoryMeta = COSMETIC_CATEGORY_META[item.category] ?? { label: item.category, color: '#94a3b8' };
  const canFreeClaim = freeAvailable && item.trial_free !== false && !permanentOwned;
  const canUseTickets = !permanentOwned && useTickets > 0 && useTickets <= maxTickets;
  const canGrant = !permanentOwned && boosterCount > 0;
  const preview = item.category === 'arrow_skin'
    ? <ArrowPreviewStage item={item} />
    : item.category === 'particle_skin'
      ? <ParticlePreviewStage item={item} />
      : item.category === 'character_skin'
        ? <CharacterPreviewStage item={item} />
        : (
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050c] p-3">
            <div className="relative flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/50 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/65">
                <CategoryIcon category={item.category} size={11} /> Vista previa
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-100">
                <ClockIcon size={10} /> Prueba activa
              </span>
            </div>
            <div className="relative mt-2 grid h-56 place-items-center overflow-hidden rounded-xl border border-white/10 bg-black/40">
              <div className="pointer-events-none absolute inset-0 opacity-50" style={{ background: `radial-gradient(circle at 50% 70%, ${cosmeticColors(item)[0]}33, transparent 55%)` }} />
              <div className="relative h-44 w-56">
                <CosmeticVisual item={{ ...item, metadata: item.metadata ?? null }} />
              </div>
            </div>
          </div>
        );
  return (
    <ShopModalShell onClose={onClose} maxWidth="max-w-3xl" ariaLabel={`Probar ${item.name}`} zIndex={360}>
      <style>{`
        @keyframes trialNoteFall {
          0% { transform: translate(-50%, -8px) scale(.82); opacity: 0; }
          15% { opacity: 1; }
          82% { transform: translate(-50%, 96px) scale(.95); opacity: 1; }
          100% { transform: translate(-50%, 110px) scale(1.04); opacity: 0; }
        }
        @keyframes trialBurst {
          0% { opacity: 1; transform: scale(.35); }
          100% { opacity: 0; transform: scale(1.6); }
        }
        @keyframes trialParticleFloat {
          0% { transform: translate3d(0, 8px, 0) rotate(0deg) scale(.85); opacity: .55; }
          100% { transform: translate3d(6px, -14px, 0) rotate(25deg) scale(1.15); opacity: 1; }
        }
        @keyframes trial-character-bob {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-7px) scale(1.03); }
        }
        .trial-character-bob { animation: trial-character-bob 2.4s ease-in-out infinite; }
      `}</style>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.3em] text-cyan-300">
            <PlayIcon size={11} /> Probar artículo · vista previa reactiva
          </p>
          <h3 className="mt-1 truncate font-header text-2xl font-black uppercase italic leading-none text-white">{item.name}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <RarityBadge rarity={item.rarity} size="md" />
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[8px] font-black uppercase tracking-widest"
              style={{ color: categoryMeta.color, borderColor: `${categoryMeta.color}66`, backgroundColor: `${categoryMeta.color}1a` }}
            >
              <CategoryIcon category={item.category} size={11} /> {categoryMeta.label}
            </span>
            {active && trialExpiresAt && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/45 bg-cyan-400/15 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-100">
                <ClockIcon size={11} /> Prueba activa · {formatCountdown(remaining)}
              </span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenInfo && <ShopItemActionsMenu item={item} onInfo={onOpenInfo} />}
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full border border-white/10 text-white/50 hover:bg-white/10 hover:text-white" aria-label="Cerrar">✕</button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_0.9fr]">
        <div className="min-w-0 space-y-3">
          {preview}
          <p className="text-[10px] leading-relaxed text-white/45">{item.description}</p>
          {onToggleInteraction && (
            <div className="flex items-center justify-center">
              <div className="scale-95">
                {item.category !== 'booster' && (
                  <button
                    type="button"
                    onClick={() => onToggleInteraction(item, 'wish')}
                    disabled={interactionBusy || permanentOwned}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-35 ${
                      item.is_wished ? 'border-fuchsia-300/60 bg-fuchsia-500/25 text-fuchsia-100' : 'border-white/10 bg-white/[0.03] text-white/45 hover:text-white'
                    }`}
                  >
                    <RarityIcon rarity="legendary" size={11} /> {item.is_wished ? 'En deseados' : 'Añadir a deseados'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.25em] text-fuchsia-300">Prueba limitada</p>
            <p className="mt-1 text-[10px] leading-relaxed text-white/50">
              {permanentOwned
                ? 'Ya posees este artículo de forma permanente.'
                : `Prueba gratis de ${hours} h una vez por artículo. Los tickets de prueba son acumulables hasta 100 por artículo y cada uno suma ${hours} h.`}
            </p>
          </div>

          {!permanentOwned && (
            <>
              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <div className="flex items-center justify-between gap-2 text-[9px] font-black uppercase tracking-widest">
                  <span className="inline-flex items-center gap-1.5 text-white/55"><PlayIcon size={11} /> Prueba gratis</span>
                  {canFreeClaim ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-2 py-0.5 text-emerald-200"><CheckIcon size={10} /> Disponible</span>
                  ) : (
                    <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-white/35">Usada</span>
                  )}
                </div>
                {freeAvailable && item.trial_free !== false && (
                  <button
                    type="button"
                    disabled={busy || !canFreeClaim}
                    onClick={() => onClaim(0)}
                    className="mt-2.5 w-full rounded-xl border border-emerald-300/45 bg-gradient-to-r from-emerald-400/25 via-cyan-400/15 to-fuchsia-400/15 py-2.5 text-[9px] font-black uppercase tracking-widest text-emerald-50 transition hover:brightness-110 disabled:opacity-40"
                  >
                    {busy ? 'Activando…' : active ? `Añadir prueba gratis · +${hours} h` : `Iniciar prueba gratis · ${hours} h`}
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-white/10 bg-black/35 p-3">
                <div className="flex items-center justify-between gap-2 text-[9px] font-black uppercase tracking-widest">
                  <span className="inline-flex items-center gap-1.5 text-white/55"><TicketIcon size={12} /> Tickets de prueba</span>
                  <span className="rounded-full border border-fuchsia-300/35 bg-fuchsia-400/10 px-2 py-0.5 text-fuchsia-100">{maxTickets} / 100</span>
                </div>
                {maxTickets > 0 ? (
                  <>
                    <div className="mt-2.5 flex items-center justify-center gap-2">
                      <button type="button" onClick={() => setUseTickets((value) => Math.max(1, value - 1))} disabled={busy || useTickets <= 1} className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/5 text-lg font-black text-white transition hover:bg-white/10 disabled:opacity-30" aria-label="Restar ticket">−</button>
                      <span className="min-w-12 text-center font-header text-2xl font-black text-white">{Math.max(1, Math.min(maxTickets, useTickets || 1))}</span>
                      <button type="button" onClick={() => setUseTickets((value) => Math.min(maxTickets, Math.max(1, value) + 1))} disabled={busy || useTickets >= maxTickets} className="grid h-9 w-9 place-items-center rounded-xl border border-white/15 bg-white/5 text-lg font-black text-white transition hover:bg-white/10 disabled:opacity-30" aria-label="Sumar ticket">+</button>
                      <button type="button" onClick={() => setUseTickets(maxTickets)} disabled={busy} className="rounded-lg border border-white/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white/55 hover:text-white disabled:opacity-35">Todos</button>
                    </div>
                    <p className="mt-1.5 text-center text-[8px] font-bold uppercase tracking-widest text-white/35">
                      +{(Math.max(1, Math.min(maxTickets, useTickets || 1)) * hours)} h de prueba
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        const count = Math.max(1, Math.min(maxTickets, useTickets || 1));
                        onClaim(count);
                      }}
                      className="mt-2 w-full rounded-xl border border-fuchsia-300/45 bg-fuchsia-500/20 py-2.5 text-[9px] font-black uppercase tracking-widest text-fuchsia-50 transition hover:bg-fuchsia-500/30 disabled:opacity-40"
                    >
                      {busy ? 'Aplicando…' : `Usar ${Math.max(1, Math.min(maxTickets, useTickets || 1))} ticket(s) · +${Math.max(1, Math.min(maxTickets, useTickets || 1)) * hours} h`}
                    </button>
                  </>
                ) : (
                  <p className="mt-2 text-[9px] font-bold uppercase tracking-widest text-white/35">No tienes tickets para este artículo.</p>
                )}
                {canGrant && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onGrantTicket}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-cyan-300/40 bg-cyan-400/10 py-2 text-[8px] font-black uppercase tracking-widest text-cyan-100 transition hover:bg-cyan-400/20 disabled:opacity-40"
                  >
                    <TicketIcon size={12} /> Convertir Ticket de Prueba en +1 ticket ({boosterCount})
                  </button>
                )}
              </div>

              {active && trialExpiresAt && (
                <div className="rounded-xl border border-cyan-300/25 bg-cyan-400/[0.06] p-3">
                  <TrialCountdown expiresAt={trialExpiresAt} />
                  <p className="mt-1.5 text-[8px] font-bold uppercase tracking-widest text-white/40">
                    Expira el {new Date(trialExpiresAt).toLocaleString('es-VE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              )}
              {season && (
                <p className="flex items-center justify-center gap-1.5 text-[8px] font-bold uppercase tracking-widest text-white/30">
                  <CurrencyIcon currency="COINS" season={season} size={11} /> También puedes comprarlo con {season.currencyName}
                </p>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-white/15 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/55 transition hover:text-white"
          >
            Cerrar vista previa
          </button>
        </div>
      </div>
    </ShopModalShell>
  );
}
