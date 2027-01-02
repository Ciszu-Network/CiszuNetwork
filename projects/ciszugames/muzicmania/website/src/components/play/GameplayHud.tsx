'use client';

import React from 'react';
import { motion } from 'framer-motion';
import type { HudConfig, HudPanelId } from '@/types/level';
import { getAccuracyColor, getComboColor, getKpsColor, getMistakesColor, getScoreGradient } from '@/hooks/useGameEngine';

export interface GameplayHudState {
  score: number;
  maxCombo: number;
  combo: number;
  kps: number;
  mistakes: number;
  accuracy: number;
  progress: number;
  notesHit: number;
  totalNotes: number;
  life: number;
  timeRemaining: number;
  trackDuration: number;
  hits: {
    perfect: number;
    great: number;
    good: number;
    meh: number;
    bad: number;
    veryBad: number;
    miss: number;
  };
}

export interface GameplayHudLabels {
  nowPlaying: string;
  authorLabel: string;
  uploadedByLabel: string;
  accuracy: string;
  personalRecord: string;
  arrowsUnit?: string;
}

const DEFAULT_LABELS: GameplayHudLabels = {
  nowPlaying: 'REPRODUCIENDO',
  authorLabel: 'AUTOR',
  uploadedByLabel: 'PUBLICADO POR',
  accuracy: 'PRECISIÓN',
  personalRecord: 'RÉCORD PERSONAL',
  arrowsUnit: 'Arrows Scale',
};

const HUD_PATHS: Record<string, React.ReactNode> = {
  stats: <><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></>,
  zap: <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z" />,
  target: <><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>,
  circleX: <><circle cx="12" cy="12" r="10" /><line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" /></>,
  star: <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />,
  heart: <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />,
  flame: <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.5 4 6.5 2 2 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" />,
  about: <><circle cx="12" cy="12" r="10" /><line x1="12" y1="16" x2="12" y2="12" /><line x1="12" y1="8" x2="12.01" y2="8" /></>,
  trophy: <><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.97.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2z" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></>,
  music: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></>,
  person: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
};

function HudIcon({ name, className = 'w-full h-full', filled = false }: { name: keyof typeof HUD_PATHS; className?: string; filled?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill={filled ? 'currentColor' : 'none'} stroke={filled ? 'none' : 'currentColor'} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {HUD_PATHS[name]}
    </svg>
  );
}

function formatHudTime(time: number): string {
  const safe = Math.max(0, Number(time) || 0);
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export interface GameplayHudProps {
  gameState: GameplayHudState;
  trackName: string;
  coverUrl: string;
  discUrl: string;
  author: React.ReactNode;
  uploader?: React.ReactNode;
  onOpenTrack?: () => void;
  isPlaying?: boolean;
  isPaused?: boolean;
  recordScore?: number;
  phoneMode?: boolean;
  labels?: Partial<GameplayHudLabels>;
  panels?: HudConfig['panels'];
  selectable?: boolean;
  selectedPanel?: HudPanelId | null;
  onSelectPanel?: (panel: HudPanelId) => void;
  hideMobile?: boolean;
  /** Estilo de transformación/opacidad global del HUD (lo aplica el motor en gameplay). */
  className?: string;
  style?: React.CSSProperties;
}

export default function GameplayHud({
  gameState,
  trackName,
  coverUrl,
  discUrl,
  author,
  uploader,
  onOpenTrack,
  isPlaying = false,
  isPaused = false,
  recordScore = 0,
  phoneMode = false,
  labels,
  panels,
  selectable = false,
  selectedPanel = null,
  onSelectPanel,
  hideMobile = false,
  className = '',
  style,
}: GameplayHudProps) {
  const text = { ...DEFAULT_LABELS, ...(labels ?? {}) };
  const panelStyle = (id: HudPanelId): React.CSSProperties => {
    const cfg = panels?.[id];
    const opacity = cfg?.opacity ?? 1;
    const x = cfg?.x ?? 0;
    const y = cfg?.y ?? 0;
    const scale = cfg?.scale ?? 1;
    const rotation = cfg?.rotation ?? 0;
    return {
      opacity: Math.max(0, Math.min(1, opacity)),
      transform: `translate(${x}px, ${y}px) rotate(${rotation}deg) scale(${scale})`,
      transformOrigin: 'center center',
      ...(selectable
        ? {
          pointerEvents: 'auto' as const,
          cursor: 'pointer',
          outline: selectedPanel === id ? '2px solid #22d3ee' : undefined,
          outlineOffset: selectedPanel === id ? '3px' : undefined,
          borderRadius: selectedPanel === id ? 10 : undefined,
        }
        : {}),
    };
  };
  const Panel = ({ id, children, className: panelClassName = '' }: { id: HudPanelId; children: React.ReactNode; className?: string }) => (
    <div
      data-hud-panel={id}
      className={panelClassName}
      style={panelStyle(id)}
      onClick={selectable ? (event) => { event.stopPropagation(); onSelectPanel?.(id); } : undefined}
    >
      {children}
    </div>
  );
  const active = isPlaying && !isPaused;
  const hitRows = [
    { label: 'Perfect', val: gameState.hits.perfect, color: 'text-neon-cyan', icon: <HudIcon name="star" filled /> },
    { label: 'Great', val: gameState.hits.great, color: 'text-neon-purple', icon: <HudIcon name="zap" /> },
    { label: 'Good', val: gameState.hits.good, color: 'text-neon-green', icon: <HudIcon name="heart" /> },
    { label: 'Meh', val: gameState.hits.meh, color: 'text-yellow-400', icon: <HudIcon name="target" /> },
    { label: 'Bad', val: gameState.hits.bad, color: 'text-orange-500', icon: <HudIcon name="flame" /> },
    { label: 'Very Bad', val: gameState.hits.veryBad, color: 'text-red-400', icon: <HudIcon name="circleX" /> },
    { label: 'Miss', val: gameState.hits.miss, color: 'text-red-500', icon: <HudIcon name="about" /> },
  ];
  const progressGradient = getScoreGradient(gameState.progress);
  const elapsed = Math.max(0, gameState.trackDuration - gameState.timeRemaining);

  return (
    <div data-play-hud="root" className={`pointer-events-none absolute inset-0 ${className}`} style={style}>
      {/* HUD Izquierdo - Dock Flotante */}
      <div className={`${phoneMode ? 'hidden ' : ''}absolute left-6 top-6 bottom-20 flex flex-col justify-between w-64 pointer-events-none z-20`}>
        <div className="bg-black/70 backdrop-blur-md border border-white/10 p-5 rounded-[2rem] space-y-4 shadow-xl">
          <Panel id="song">
            <div className="flex items-center gap-3 pointer-events-auto">
              <div className="w-14 h-14 shrink-0 relative group/disc cursor-pointer" onClick={onOpenTrack}>
                <img src={discUrl} alt={`Disco de ${trackName}`} className={`absolute inset-0 w-full h-full -translate-y-2 z-0 transition-all duration-500 ease-out group-hover/disc:-translate-y-4 group-hover/disc:z-20 ${active ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
                <img src={coverUrl} alt={`Carátula de ${trackName}`} className="absolute inset-0 w-full h-full object-cover rounded-xl transition-all duration-500 ease-out z-10 shadow-lg group-hover/disc:opacity-15" />
              </div>
              <div className="min-w-0">
                <div className="text-[7px] text-neon-cyan font-black uppercase tracking-[0.2em]">{text.nowPlaying}</div>
                <div className="text-white font-header font-black text-xs uppercase italic tracking-wider truncate leading-tight flex items-center gap-1.5 cursor-pointer hover:text-neon-cyan" onClick={onOpenTrack}>
                  <span className="w-3 h-3 shrink-0 text-neon-cyan"><HudIcon name="music" /></span>
                  {trackName}
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1">
                  <span className="w-2.5 h-2.5 shrink-0 text-gray-500"><HudIcon name="person" /></span>
                  <span className="text-gray-400 font-black uppercase text-[8px] tracking-wider">{text.authorLabel}</span>
                  <span className="text-white text-[8px] tracking-wider">{author}</span>
                </div>
                {uploader && (
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="w-2.5 h-2.5 shrink-0 text-gray-500"><HudIcon name="person" /></span>
                    <span className="text-gray-400 font-black uppercase text-[8px] tracking-wider">{text.uploadedByLabel}</span>
                    <span className="text-white text-[8px] tracking-wider">{uploader}</span>
                  </div>
                )}
              </div>
            </div>
          </Panel>
          <div className="h-px bg-white/10" />
          <Panel id="score">
            <div>
              <div className="text-[8px] uppercase text-white/70 font-black tracking-widest mb-0.5 flex items-center gap-1.5">
                <div className="w-3 h-3 text-neon-cyan"><HudIcon name="stats" /></div>
                Partitura
              </div>
              <div className="text-2xl font-header font-black text-white">{gameState.score.toLocaleString()}</div>
            </div>
          </Panel>
          <Panel id="combo">
            <div>
              <div className="text-[8px] uppercase text-white/70 font-black tracking-widest mb-0.5 flex items-center gap-1.5">
                <div className="w-3 h-3 text-neon-pink"><HudIcon name="zap" /></div>
                Combo
              </div>
              <div className="text-3xl font-header font-black transition-colors" style={{ color: gameState.combo > 0 ? getComboColor(gameState.combo) : '#ffffff' }}>
                {gameState.combo}x
              </div>
              {gameState.combo > 10 && (
                <div className="h-1 mt-1 rounded-full transition-all" style={{ background: getComboColor(gameState.combo), width: `${Math.min(gameState.combo, 100)}%` }} />
              )}
            </div>
          </Panel>
          <Panel id="maxCombo">
            <div>
              <div className="text-[8px] uppercase text-white/70 font-black tracking-widest mb-0.5 flex items-center gap-1.5">
                <div className="w-3 h-3 text-neon-pink"><HudIcon name="zap" /></div>
                Combo
              </div>
              <div className="text-md font-header font-black text-neon-purple">{gameState.maxCombo}x</div>
            </div>
          </Panel>
        </div>

        <div className="bg-black/70 backdrop-blur-md border border-white/10 p-4 rounded-3xl flex justify-between items-center shadow-xl">
          <Panel id="kps">
            <div>
              <div className="text-[8px] uppercase text-white/70 font-black tracking-widest flex items-center gap-1">
                <div className="w-2.5 h-2.5 text-neon-green"><HudIcon name="target" /></div>
                KPS
              </div>
              <div className="text-lg font-header font-black transition-colors" style={{ color: getKpsColor(gameState.kps) }}>{gameState.kps}</div>
            </div>
          </Panel>
          <div className="h-8 w-px bg-white/10" />
          <Panel id="mistakes">
            <div className="text-right">
              <div className="text-[8px] uppercase text-white/70 font-black tracking-widest flex items-center gap-1 justify-end">
                <div className="w-2.5 h-2.5 text-red-400"><HudIcon name="circleX" /></div>
                Mistakes
              </div>
              <div className="text-lg font-header font-black transition-colors" style={{ color: getMistakesColor(gameState.mistakes) }}>{gameState.mistakes}</div>
            </div>
          </Panel>
        </div>
      </div>

      {/* HUD Derecho - Dock Flotante */}
      <div className={`${phoneMode ? 'hidden ' : ''}absolute right-6 top-6 bottom-20 flex flex-col justify-between w-64 pointer-events-none z-20`}>
        <div className="bg-black/70 backdrop-blur-md border border-white/10 p-5 rounded-[2rem] space-y-4 shadow-xl">
          <Panel id="accuracy">
            <div>
              <div className="text-[8px] uppercase text-white/70 font-black tracking-widest mb-0.5 flex items-center gap-1.5">
                <div className="w-3 h-3 text-neon-cyan"><HudIcon name="target" /></div>
                {text.accuracy}
              </div>
              <div className="text-3xl font-header font-black transition-colors" style={{ color: getAccuracyColor(gameState.accuracy) }}>{gameState.accuracy}%</div>
            </div>
          </Panel>
          <div className="h-px bg-white/10" />
          <Panel id="hits">
            <div className="space-y-1">
              {hitRows.map((h) => (
                <div key={h.label} className="flex justify-between text-[10px] font-bold items-center">
                  <span className="text-gray-400 flex items-center gap-1">
                    <div className={`w-2.5 h-2.5 ${h.color}`}>{h.icon}</div>
                    {h.label}
                  </span>
                  <span className={h.color}>{h.val}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="bg-black/70 backdrop-blur-md border border-white/10 p-4 rounded-3xl space-y-2 shadow-xl">
          <Panel id="progress">
            <div>
              <div className="text-[8px] uppercase text-white/70 font-black tracking-widest mb-0.5 flex items-center gap-1.5">
                <div className="w-3 h-3 text-neon-purple"><HudIcon name="stats" /></div>
                Progreso
              </div>
              <div className="flex items-center justify-between">
                <motion.div
                  className="text-md font-header font-black tabular-nums"
                  style={{ color: gameState.progress >= 95 ? '#68cfff' : gameState.progress >= 75 ? '#00ff88' : gameState.progress >= 50 ? '#ffd900' : gameState.progress >= 25 ? '#ff6600' : '#ff2244' }}
                  animate={gameState.progress >= 95 ? { scale: [1, 1.08, 1], textShadow: ['0 0 0 rgba(104,207,255,0)', '0 0 20px rgba(104,207,255,0.6)', '0 0 0 rgba(104,207,255,0)'] } : {}}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                >
                  {gameState.progress}%
                </motion.div>
                <div className="text-[10px] font-bold text-white/60">{gameState.notesHit} / {gameState.totalNotes} {text.arrowsUnit}</div>
              </div>
              <div className="h-3 bg-white/10 rounded-full mt-1.5 overflow-hidden relative">
                {[20, 40, 60, 80].map((t) => (
                  <div key={t} className="absolute top-0 bottom-0 w-px bg-white/20 z-10" style={{ left: `${t}%` }} />
                ))}
                <motion.div
                  className="h-full rounded-full relative"
                  style={{
                    width: `${gameState.progress}%`,
                    background: `linear-gradient(90deg, ${progressGradient.join(', ')})`,
                    backgroundSize: '200% 100%',
                    boxShadow: gameState.progress >= 80 ? `0 0 12px ${progressGradient[0]}80, 0 0 30px ${progressGradient[0]}40` : 'none',
                  }}
                  animate={{
                    backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
                    boxShadow: gameState.progress >= 80
                      ? [
                        `0 0 12px ${progressGradient[0]}80, 0 0 30px ${progressGradient[0]}40`,
                        `0 0 18px ${progressGradient[0]}b0, 0 0 45px ${progressGradient[0]}60`,
                        `0 0 12px ${progressGradient[0]}80, 0 0 30px ${progressGradient[0]}40`,
                      ]
                      : 'none',
                  }}
                  transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
                />
                {gameState.progress > 0 && (
                  <motion.div
                    className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full pointer-events-none"
                    style={{
                      left: `${gameState.progress}%`,
                      marginLeft: -4,
                      background: progressGradient[progressGradient.length - 1] || '#68cfff',
                      boxShadow: `0 0 8px ${progressGradient[0]}cc`,
                    }}
                    animate={{ scale: [1, 1.5, 1], opacity: [0.7, 1, 0.7] }}
                    transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                )}
              </div>
            </div>
          </Panel>
          {recordScore > 0 && (
            <>
              <div className="h-px bg-white/10" />
              <Panel id="record">
                <div>
                  <div className="text-[8px] uppercase text-yellow-500 font-black tracking-widest flex items-center gap-1.5">
                    <div className="w-3 h-3 text-yellow-500"><HudIcon name="trophy" /></div>
                    {text.personalRecord}
                  </div>
                  <div className="text-md font-header font-black text-white">{recordScore.toLocaleString()}</div>
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>

      {/* HUD Móvil */}
      {!hideMobile && (
        <div data-play-hud="mobile" className={`${phoneMode ? '' : 'md:hidden '}absolute top-4 left-4 flex gap-6 pointer-events-none z-30`}>
          <div className="flex flex-col drop-shadow-md">
            <span className="text-[9px] uppercase text-neon-cyan font-black tracking-widest">Partitura</span>
            <span className="text-lg font-header font-black text-white">{gameState.score.toLocaleString()}</span>
          </div>
          <div className="flex flex-col drop-shadow-md">
            <span className="text-[9px] uppercase text-neon-purple font-black tracking-widest">Combo</span>
            <span className={`text-lg font-header font-black ${gameState.combo > 50 ? 'text-neon-pink animate-pulse' : 'text-white'}`}>{gameState.combo}x</span>
          </div>
        </div>
      )}

      {/* Barra de Vida */}
      <Panel id="life" className={`absolute ${phoneMode ? 'bottom-28' : 'bottom-8'} left-0 right-0 z-20 px-4 ${gameState.life <= 20 ? 'animate-glitch' : ''}`}>
        <div className="flex items-center gap-2">
          <div className={`w-4 h-4 text-red-400 shrink-0 drop-shadow-[0_0_6px_rgba(248,113,113,0.8)] ${gameState.life <= 20 ? 'animate-glitch' : ''}`}>
            <HudIcon name="heart" filled />
          </div>
          <div className="flex-1 h-2.5 bg-white/10 rounded-full overflow-hidden shadow-[0_0_12px_rgba(0,0,0,0.5)]" style={{ boxShadow: gameState.life <= 20 ? '0 0 12px rgba(255,0,0,0.6), 0 0 4px rgba(255,0,0,0.4) inset' : '' }}>
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${gameState.life}%`,
                background: `linear-gradient(90deg, #ff2244 0%, #ff6600 ${100 - gameState.life * 0.6}%, #ffd900 ${100 - gameState.life * 0.3}%, #00ff88 100%)`,
                boxShadow: `0 0 8px ${gameState.life <= 20 ? 'rgba(255,0,0,0.8)' : gameState.life <= 50 ? 'rgba(255,100,0,0.4)' : 'rgba(0,255,136,0.3)'}`,
              }}
            />
          </div>
          <span className="text-[8px] font-black tabular-nums text-gray-300 w-8 text-right">{gameState.life}%</span>
        </div>
      </Panel>

      {/* Barra de duración (abajo) */}
      <Panel id="tempo" className="absolute bottom-0 left-0 right-0 z-20 bg-white/5 backdrop-blur-xl border-t border-white/10 px-4 py-1.5">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-gray-400">
            <div className="w-3 h-3"><HudIcon name="clock" /></div>
            <span className="text-[8px] font-black uppercase tracking-widest text-white/40">Tempo</span>
            <span className="text-[9px] font-black uppercase tracking-widest tabular-nums">{formatHudTime(elapsed)}</span>
          </div>
          <div className="flex-1 h-3 bg-white/10 rounded-full overflow-hidden border border-white/5">
            <div className="h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-purple transition-all duration-200" style={{ width: `${gameState.trackDuration > 0 ? Math.min(100, Math.max(0, (elapsed / gameState.trackDuration) * 100)) : 0}%` }} />
          </div>
          <span className="text-[9px] font-black uppercase tracking-widest text-gray-400 tabular-nums">-{formatHudTime(gameState.timeRemaining)}</span>
        </div>
      </Panel>
    </div>
  );
}
