import { useState, useCallback, useRef, useEffect, RefObject } from 'react';
import { LevelConfig, ChartData, ChartNote, LevelEvent, ArrowSkinId, NoteTriggerEvent } from '@/types/level';
import { useEventsEngine, EventsState } from './useEventsEngine';
import { getArrowSkin, getArrowTrailSkin, ArrowSkin, ArrowState } from '@/lib/arrowSkins';
import { getTailSkin } from '@/lib/tailSkins';
import { defaultSkinLoadout, paletteById, resolvePaletteColor, tailAssetId, type SkinLoadout, type SkinPalette } from '@/lib/skinPalettes';
import { getParticleSkin, ensureParticleSkin, ParticleSkin, ParticleSprite } from '@/lib/particleSkins';
import { useAppStore } from '@/store/useAppStore';
import { createTrackAudio } from '@/utils/musicAssets';
import {
  EMPTY_RUNTIME_STATS,
  combineFilters,
  evaluateAutoEvents,
  resolveColumnStatesWithEvents,
  resolveElementRuntime,
  resolveHudState,
  targetEffectFromEvents,
  type RuntimeStats,
} from '@/lib/sceneRuntime';
import { applySceneMaskClip, drawSceneElement } from '@/lib/canvasSceneRenderer';

function gfxAllows(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== 'off';
  } catch {
    return true;
  }
}


export interface GameNote {
  time: number;
  lane: number;
  type: 'tap' | 'hold' | 'mine';
  hit?: boolean;
  missed?: boolean;
  active?: boolean;
  y?: number;
  id: string;
  endTime?: number;
  hitEvents?: NoteTriggerEvent[];
  missEvents?: NoteTriggerEvent[];
  skin?: string;
  /** Hold en curso (cabeza acertada y dedo/puntero still pressed). */
  holding?: boolean;
  /** Hold ya resuelto (completado o fallado) para no contarlo dos veces. */
  holdResolved?: boolean;
  /** El jugador soltó la tecla antes de completar el trazo. */
  earlyReleased?: boolean;
}

export type JudgmentKey = 'perfect' | 'great' | 'good' | 'meh' | 'bad' | 'veryBad' | 'miss';

export interface GameState {
  isPlaying: boolean;
  isGameOver: boolean;
  isPaused: boolean;
  score: number;
  maxPotentialScore: number;
  combo: number;
  maxCombo: number;
  accuracy: number;
  kps: number;
  mistakes: number;
  progress: number;
  notesHit: number;
  totalNotes: number;
  timeRemaining: number;
  trackDuration: number;
  life: number;
  deaths: number;
  hits: Record<JudgmentKey, number>;
}

export const GAME_CONFIG = {
  lanes: 4,
  hitZoneY: 780,
  scrollSpeed: 480,
  inputBufferMs: 30,
  laneColors: ['#ff33cc', '#68cfff', '#b400ff', '#59b4ff'],
  missFadeDuration: 200,
};

export const HIT_TOLERANCES = {
  perfect: 45,
  great: 80,
  good: 120,
  meh: 165,
  bad: 215,
  veryBad: 265,
  miss: 320,
};

/** Margen para dar por completado un hold si se suelta justo al final del trazo. */
export const HOLD_RELEASE_GRACE = 0.08;

export const SCORE_VALUES: Record<JudgmentKey, number> = {
  perfect: 300,
  great: 200,
  good: 100,
  meh: 50,
  bad: 10,
  veryBad: -50,
  miss: -100,
};

export const JUDGMENT_COLORS: Record<JudgmentKey, string> = {
  perfect: '#68cfff',
  great: '#b400ff',
  good: '#00ff88',
  meh: '#ffd900',
  bad: '#ff6600',
  veryBad: '#ff2244',
  miss: '#ff4444',
};

export const JUDGMENT_LABELS: Record<JudgmentKey, string> = {
  perfect: 'PERFECT',
  great: 'GREAT',
  good: 'GOOD',
  meh: 'MEH',
  bad: 'BAD',
  veryBad: 'VERY BAD',
  miss: 'MISS',
};

export const CHORD_NAMES: Record<number, string> = {
  2: 'DUET',
  3: 'TRIPLE',
  4: 'RAINBOW MAX',
};

function hslToString(h: number, s: number, l: number): string {
  return `hsl(${h}, ${s}%, ${l}%)`;
}

export function getComboColor(combo: number): string {
  if (combo >= 1000) return hslToString((Date.now() / 10) % 360, 100, 65);
  if (combo >= 500) return hslToString(280 + (combo - 500) * 0.2, 100, 60);
  if (combo >= 250) return hslToString(220 + (combo - 250) * 0.3, 100, 55);
  if (combo >= 100) return hslToString(180 + (combo - 100) * 0.4, 90, 50);
  if (combo >= 50) return hslToString(140 + (combo - 50) * 0.8, 80, 50);
  if (combo >= 10) return hslToString(100 + combo * 0.6, 70, 50);
  return '#ffffff';
}

export function getKpsColor(kps: number): string {
  if (kps >= 15) return hslToString((Date.now() / 15) % 360, 100, 65);
  if (kps >= 12) return '#ff8800';
  if (kps >= 10) return '#ffcc00';
  if (kps >= 7) return '#b400ff';
  if (kps >= 5) return '#68cfff';
  return '#888888';
}

export function getMistakesColor(mistakes: number): string {
  const t = Math.min(1, mistakes / 200);
  const r = 255;
  const g = Math.round(255 * (1 - t));
  const b = Math.round(255 * (1 - t));
  return `rgb(${r}, ${g}, ${b})`;
}

export function getAccuracyColor(accuracy: number): string {
  if (accuracy >= 99) return hslToString((Date.now() / 20) % 360, 100, 65);
  if (accuracy >= 95) return '#68cfff';
  if (accuracy >= 85) return '#00ff88';
  if (accuracy >= 70) return '#ffd900';
  if (accuracy >= 50) return '#ff6600';
  return '#ff2244';
}

export function getScoreGradient(progress: number): string[] {
  if (progress >= 95) return ['#68cfff', '#b400ff', '#ff33cc'];
  if (progress >= 75) return ['#00ff88', '#68cfff'];
  if (progress >= 50) return ['#ffd900', '#ff6600'];
  if (progress >= 25) return ['#ff6600', '#ff2244'];
  return ['#ff2244', '#ff4444'];
}

export function getJudgmentFromTime(timeDistMs: number): JudgmentKey {
  if (timeDistMs <= HIT_TOLERANCES.perfect) return 'perfect';
  if (timeDistMs <= HIT_TOLERANCES.great) return 'great';
  if (timeDistMs <= HIT_TOLERANCES.good) return 'good';
  if (timeDistMs <= HIT_TOLERANCES.meh) return 'meh';
  if (timeDistMs <= HIT_TOLERANCES.bad) return 'bad';
  if (timeDistMs <= HIT_TOLERANCES.veryBad) return 'veryBad';
  return 'miss';
}

let sharedAudioCtx: AudioContext | null = null;
function getSharedAudioCtx(): AudioContext | null {
  try {
    if (!sharedAudioCtx) {
      const Ctor = window.AudioContext || (window as any).webkitAudioContext;
      sharedAudioCtx = new Ctor();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playHitSound(sfxVol: number = 100): void {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return;
    const vol = Math.max(0, Math.min(1, sfxVol / 100));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1760, ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.2 * vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01 * vol, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.08);
  } catch {}
}

function createMissSound(sfxVol: number = 100): HTMLAudioElement | null {
  try {
    const ctx = getSharedAudioCtx();
    if (!ctx) return null;
    const vol = Math.max(0, Math.min(1, sfxVol / 100));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.3 * vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01 * vol, ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
    return null;
  } catch {
    return null;
  }
}

export function calculateMaxPotentialScore(notes: GameNote[]): number {
  if (notes.length === 0) return 0;
  const sorted = [...notes].sort((a, b) => a.time - b.time);
  let combo = 0;
  let total = 0;
  let i = 0;
  while (i < sorted.length) {
    const groupTime = sorted[i].time;
    let count = 0;
    while (i + count < sorted.length && Math.abs(sorted[i + count].time - groupTime) < 0.01) {
      count++;
    }
    const flowMul = count >= 4 ? 4 : count >= 3 ? 3 : count >= 2 ? 2 : 1;
    const bonus = Math.floor(combo / 10) * 10;
    const noteScore = (SCORE_VALUES.perfect + bonus) * flowMul;
    total += noteScore * count;
    combo += count;
    i += count;
  }
  return total;
}

export const useGameEngine = (
  canvasRef: RefObject<HTMLCanvasElement | null>,
  levelConfig: LevelConfig | null,
  chartData: ChartData | null,
  eventsData: LevelEvent[],
  audioVolume: number = 1
) => {
  const [gameState, setGameState] = useState<GameState>({
    isPlaying: false, isPaused: false, isGameOver: false,
    score: 0, maxPotentialScore: 0,
    combo: 0, maxCombo: 0, accuracy: 100,
    kps: 0, mistakes: 0, progress: 0, notesHit: 0, totalNotes: 0,
    timeRemaining: 0, trackDuration: 0,
    life: 100, deaths: 0,
    hits: { perfect: 0, great: 0, good: 0, meh: 0, bad: 0, veryBad: 0, miss: 0 },
  });

  const gameStateRef = useRef<GameState>({
    isPlaying: false, isPaused: false, isGameOver: false,
    score: 0, maxPotentialScore: 0,
    combo: 0, maxCombo: 0, accuracy: 100,
    kps: 0, mistakes: 0, progress: 0, notesHit: 0, totalNotes: 0,
    timeRemaining: 0, trackDuration: 0,
    life: 100, deaths: 0,
    hits: { perfect: 0, great: 0, good: 0, meh: 0, bad: 0, veryBad: 0, miss: 0 },
  });
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  const notesRef = useRef<GameNote[]>([]);
  const animationFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);
  const totalPausedRef = useRef<number>(0);
  const inputBufferRef = useRef<{ lane: number; timestamp: number }[]>([]);
  const pressedLanesRef = useRef<boolean[]>([false, false, false, false]);
  const activeHoldsRef = useRef<GameNote[]>([]);
  const kpsWindowRef = useRef<number[]>([]);
  const laneFlashRef = useRef<number[]>([0, 0, 0, 0]);
  const chordFlashRef = useRef<{ name: string; time: number } | null>(null);
  const judgmentFlashRef = useRef<{ text: string; color: string; time: number; lane: number; timeDistMs?: number } | null>(null);
  const pressEffectRef = useRef<Array<{ lane: number; time: number }> | null>(null);
  const selectedArrowSkinRef = useRef<ArrowSkinId>('default');
  const selectedParticleSkinRef = useRef<string>('default');
  const loadoutRef = useRef<SkinLoadout>(defaultSkinLoadout());
  const palettesRef = useRef<SkinPalette[]>([]);
  const currentSkinRef = useRef<ArrowSkin>(getArrowSkin('default'));
  const trailSkinRef = useRef<ArrowSkin>(getArrowTrailSkin(getArrowSkin('default')));
  const particleSkinRef = useRef<ParticleSkin>(ensureParticleSkin(getParticleSkin('default')));
  const missAnimRef = useRef<Array<{ note: GameNote; startTime: number; failed?: boolean }>>([]);
  const pendingMissCountRef = useRef(0);
  const particlesRef = useRef<ParticleSprite[]>([]);
  const showHitZonesRef = useRef(false);
  const showEarlyLateRef = useRef(true);
  const msPrecisionRef = useRef(false);
  const scrollSpeedRef = useRef(GAME_CONFIG.scrollSpeed);
  const backgroundImagesRef = useRef<Map<string, { img: HTMLImageElement | null; failed: boolean }>>(new Map());
  const backgroundCacheRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const elementImagesRef = useRef<Map<string, HTMLImageElement | 'error'>>(new Map());
  const lastHudKeyRef = useRef('');
  const pauseCountRef = useRef(0);
  const runtimeStatsRef = useRef<RuntimeStats>({ ...EMPTY_RUNTIME_STATS });
  const hitStreakRef = useRef(0);
  const failStreakRef = useRef(0);
  const chartDataRef = useRef<ChartData | null>(chartData);
  chartDataRef.current = chartData;
  const sortedEventsListRef = useRef<LevelEvent[]>([]);
  sortedEventsListRef.current = [...eventsData].sort((a, b) => a.time - b.time);
  const allNotesPassedAtRef = useRef<number | null>(null);
  const beatStartAtRef = useRef<number>(0);
  const audioOffsetRef = useRef(0);
  const invincibleRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioDurationRef = useRef<number>(0);
  const elapsedAtLastFrameRef = useRef(0);
  // Retry pendiente de play() (canplay o timeout de 6s) de startGame: si la
  // partida termina antes de que el audio cargue, hay que CANCELARLO, si no
  // dispara play() unos segundos después y la música del nivel suena por
  // detrás de la pantalla de resultados (bug: música tras perder/ganar).
  const audioRetryTimerRef = useRef<number | null>(null);
  const audioCanPlayHandlerRef = useRef<(() => void) | null>(null);

  const cancelPendingAudioPlay = useCallback(() => {
    if (audioRetryTimerRef.current) {
      clearTimeout(audioRetryTimerRef.current);
      audioRetryTimerRef.current = null;
    }
    if (audioCanPlayHandlerRef.current && audioRef.current) {
      audioRef.current.removeEventListener('canplay', audioCanPlayHandlerRef.current);
    }
    audioCanPlayHandlerRef.current = null;
  }, []);

  const isPlayingRef = useRef<boolean>(false);
  const isPausedRef = useRef<boolean>(false);
  const isGameOverRef = useRef<boolean>(false);
  const lastTimeRemainingRef = useRef<number>(-1);
  const notesHitRef = useRef(0);
  const notesPctRef = useRef(0);

  const { eventsStateRef, processEvents, triggerEvents, resetEvents } = useEventsEngine(
    eventsData,
    levelConfig?.bpm ?? 120,
    canvasRef,
    undefined,
    (skinId) => {
      const skin = getArrowSkin(skinId);
      currentSkinRef.current = skin;
      trailSkinRef.current = getArrowTrailSkin(skin);
    },
    levelConfig?.trackSpeed ?? 1,
    () => runtimeStatsRef.current,
  );

  const totalNotesRef = useRef(0);

  const remainingNotesRef = useRef(0);
  const nextScanIdxRef = useRef(0);
  const scanStartIdxRef = useRef(0);
  const drawStartIdxRef = useRef(0);
  const notesByLaneRef = useRef<GameNote[][]>([[], [], [], []]);
  const lanePtrRef = useRef<number[]>([0, 0, 0, 0]);

  useEffect(() => {
    if (!levelConfig || typeof window === 'undefined') return;
    // Crea el audio con FALLBACK: CDN primero, y si no carga, public/music (local).
    // Así la música SIEMPRE se reproduce aunque el CDN de assets esté caído o
    // el servidor local (8788) no esté activo.
    const trackId = levelConfig.id || (levelConfig.files.audio.split('/').pop() || '').replace(/\.(ogg|mp3|opus)$/, '');
    const { audio } = createTrackAudio(trackId, { volume: audioVolume, preload: 'auto', audioUrl: levelConfig.files.audio });
    audio.addEventListener('loadedmetadata', () => {
      if (audio.duration && isFinite(audio.duration)) {
        audioDurationRef.current = audio.duration;
      }
    });
    audioRef.current = audio;
    return () => {
      cancelPendingAudioPlay();
      audio.pause();
      audio.src = '';
      audioRef.current = null;
    };
  }, [levelConfig?.files.audio, cancelPendingAudioPlay]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = Math.max(0, Math.min(1, audioVolume));
    }
  }, [audioVolume]);

  const getElapsed = useCallback(() => {
    const offset = (audioOffsetRef.current ?? 0) / 1000;
    // Si el audio está reproduciéndose, usa su tiempo (precisión con la música).
    if (audioRef.current && audioRef.current.currentTime > 0) return audioRef.current.currentTime + offset;
    // FALLBACK: si el audio no carga/no avanza (p. ej. CDN lento o bloqueado),
    // el juego avanza con un reloj interno para que el charteo (flechas) siempre
    // funcione y se pueda jugar/terminar el nivel. Sin esto el juego se congela.
    const base = startTimeRef.current > 0 ? startTimeRef.current : 0;
    if (base > 0) {
      const wall = (Date.now() - base) / 1000 - totalPausedRef.current / 1000;
      return wall > 0 ? wall + offset : 0;
    }
    return 0;
  }, []);

  const registerHitGroup = useCallback((judgments: JudgmentKey[], hitCount: number) => {
    const badCount = judgments.filter((judg) => ['meh', 'bad', 'veryBad', 'miss'].includes(judg)).length;
    const goodCount = judgments.filter((judg) => !['meh', 'bad', 'veryBad', 'miss'].includes(judg)).length;
    if (badCount > 0) {
      failStreakRef.current += badCount;
      hitStreakRef.current = 0;
    } else if (goodCount > 0) {
      hitStreakRef.current += goodCount;
      failStreakRef.current = 0;
    }
    let hitCountInGroup = 0;
    setGameState(prev => {
      let newScore = prev.score;
      const newHits = { ...prev.hits };

      let groupMistakes = 0;
      let hasComboBreak = false;
      let lifeDelta = 0;

      judgments.forEach(judg => {
        newHits[judg]++;
        const base = SCORE_VALUES[judg];

        if (['meh', 'bad', 'veryBad', 'miss'].includes(judg)) {
          groupMistakes++;
          hasComboBreak = true;
        }

        if (judg === 'perfect') lifeDelta += 3;
        else if (judg === 'great') lifeDelta += 1;
        else if (judg === 'good') lifeDelta += 0;
        else if (judg === 'meh') lifeDelta -= 1;
        else if (judg === 'bad') lifeDelta -= 2;
        else if (judg === 'veryBad') lifeDelta -= 4;
        else if (judg === 'miss') lifeDelta -= 6;

        const bonus = hasComboBreak ? 0 : Math.floor(prev.combo / 10) * 10;
        const flowMultiplier = hitCount >= 4 ? 4 : hitCount >= 3 ? 3 : hitCount >= 2 ? 2 : 1;
        const raw = (base + (hasComboBreak ? 0 : bonus)) * flowMultiplier;
        newScore += raw;
        if (judg !== 'miss') hitCountInGroup++;
      });

      const newLife = invincibleRef.current
        ? Math.max(1, Math.min(100, prev.life + Math.max(0, lifeDelta)) )
        : Math.max(0, Math.min(100, prev.life + lifeDelta));
      const newDeaths = newLife <= 0 && prev.life > 0 ? prev.deaths + 1 : prev.deaths;

      const newCombo = hasComboBreak ? 0 : prev.combo + hitCount;
      const newMaxCombo = Math.max(prev.maxCombo, newCombo);
      const newMistakes = prev.mistakes + groupMistakes;

      const total = Object.values(newHits).reduce((a, b) => a + b, 0);
      const weightMap: Record<JudgmentKey, number> = { perfect: 1, great: 0.8, good: 0.6, meh: 0.4, bad: 0.2, veryBad: 0.1, miss: 0 };
      const totalWeight = Object.entries(newHits).reduce((sum, [k, c]) => sum + c * (weightMap[k as JudgmentKey] ?? 0), 0);
      const newAcc = total > 0 ? Math.max(0, Math.round((totalWeight / total) * 1000) / 10) : 100;

      const elapsed = getElapsed();
      notesHitRef.current += hitCountInGroup;
      const totalNotes = totalNotesRef.current;
      const rawProgress = totalNotes > 0 ? Math.min(100, Math.round((notesHitRef.current / totalNotes) * 100)) : 0;
      if (rawProgress > notesPctRef.current) notesPctRef.current = rawProgress;
      const newProgress = Math.max(prev.progress, notesPctRef.current);
      const duration = audioDurationRef.current > 0 ? audioDurationRef.current : (levelConfig?.durationSec ?? 240);
      const newTimeRemaining = Math.max(0, duration - elapsed);

      const now = Date.now();
      kpsWindowRef.current.push(now);
      kpsWindowRef.current = kpsWindowRef.current.filter(t => now - t < 1000);
      const newKps = kpsWindowRef.current.length;

      const allNotesPassed = remainingNotesRef.current <= 0 && activeHoldsRef.current.length === 0;
      const endDelaySec = Math.max(1, Math.min(8, Number(levelConfig?.endDelaySec) || 2.3));
      if (allNotesPassed && allNotesPassedAtRef.current === null) allNotesPassedAtRef.current = elapsed;
      const chartDone = allNotesPassed && allNotesPassedAtRef.current !== null && elapsed >= allNotesPassedAtRef.current + endDelaySec;
      const isGameOver = (newLife <= 0) || chartDone;

      if (isGameOver) {
        isPlayingRef.current = false;
        isGameOverRef.current = true;
      }

      return {
        ...prev,
        score: newScore,
        maxPotentialScore: prev.maxPotentialScore,
        combo: newCombo,
        maxCombo: newMaxCombo,
        hits: newHits,
        accuracy: newAcc,
        flowMultiplier: hasComboBreak ? 1 : (hitCount >= 4 ? 4 : hitCount >= 3 ? 3 : hitCount >= 2 ? 2 : 1),
        mistakes: newMistakes,
        kps: newKps,
        life: newLife,
        deaths: newDeaths,
        progress: newProgress,
        notesHit: notesHitRef.current,
        totalNotes: totalNotesRef.current,
        timeRemaining: Math.round(newTimeRemaining * 10) / 10,
        isPlaying: isGameOver ? false : prev.isPlaying,
        isGameOver,
      };
    });
  }, [getElapsed, levelConfig?.durationSec]);

  const resolveLaneArrow = useCallback((lane: number) => {
    const cfg = loadoutRef.current.lanes[lane];
    const arrowId = cfg?.arrow && cfg.arrow !== 'default' ? cfg.arrow : currentSkinRef.current.id;
    return { skin: getArrowSkin(arrowId), palette: paletteById(palettesRef.current, cfg?.arrowPaletteId) };
  }, []);

  const resolveLaneTail = useCallback((lane: number) => {
    const cfg = loadoutRef.current.lanes[lane];
    let tailId = cfg?.tail || 'default_tail';
    if (tailId === 'default_tail' && (!cfg || cfg.arrow === 'default') && currentSkinRef.current.id !== 'default') {
      const derived = tailAssetId(currentSkinRef.current.id);
      if (derived) tailId = derived;
    }
    return { tail: getTailSkin(tailId), palette: paletteById(palettesRef.current, cfg?.tailPaletteId) };
  }, []);

  const resolveLaneParticle = useCallback((lane: number) => {
    const cfg = loadoutRef.current.lanes[lane];
    const explicit = typeof cfg?.particle === 'string' && cfg.particle.trim() ? cfg.particle.trim() : '';
    const particleId = explicit || selectedParticleSkinRef.current;
    return {
      skin: ensureParticleSkin(getParticleSkin(particleId)),
      palette: paletteById(palettesRef.current, cfg?.particlePaletteId ?? null),
    };
  }, []);

  const draw = useCallback(() => {
    if (!isPlayingRef.current || isPausedRef.current || isGameOverRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Detect misses BEFORE setGameState to avoid nested setState calls
    const elapsed = getElapsed();

    // Activate notes entering the window (monotonic pointer; notes sorted by time)
    const notes = notesRef.current;
    const total = notes.length;
    let nextScan = nextScanIdxRef.current;
    while (nextScan < total && notes[nextScan].time <= elapsed + 2.5) {
      notes[nextScan].active = true;
      nextScan++;
    }
    nextScanIdxRef.current = nextScan;

    // Miss detection: only scan the bounded window between the pointers
    let hasMiss = false;
    for (let i = scanStartIdxRef.current; i < nextScan; i++) {
      const note = notes[i];
      if (note.hit || note.missed) continue;
      const timeToHit = note.time - elapsed;
      const missMs = timeToHit * 1000;
      if (timeToHit < 0 && Math.abs(missMs) > HIT_TOLERANCES.miss) {
        note.missed = true;
        note.hit = true;
        remainingNotesRef.current--;
        triggerEvents(note.missEvents, elapsed);
        const hitZone = GAME_CONFIG.hitZoneY;
        const effectiveScrollSpeed = scrollSpeedRef.current * (levelConfig?.complexitySpeed ?? 1) * (eventsStateRef.current?.currentSpeed ?? 1);
        note.y = hitZone - timeToHit * effectiveScrollSpeed;
        missAnimRef.current.push({ note: { ...note }, startTime: Date.now(), failed: true });
        hasMiss = true;
        // Un hold que nunca se presiona desaparece y cuenta como 2 misses.
        pendingMissCountRef.current += note.type === 'hold' && note.endTime ? 2 : 1;
      }
    }
    let scanStart = scanStartIdxRef.current;
    while (scanStart < nextScan && (notes[scanStart].hit || notes[scanStart].missed)) scanStart++;
    scanStartIdxRef.current = scanStart;

    if (hasMiss) {
      const count = pendingMissCountRef.current;
      pendingMissCountRef.current = 0;
      const judgments: JudgmentKey[] = [];
      for (let i = 0; i < count; i++) judgments.push('miss');
      registerHitGroup(judgments, count);
    }

    // Resolución de holds activos:
    // - mantener hasta completar el trazo => buena (sin miss).
    // - soltar antes de completar => 1 miss (quita menos vida que 2 misses).
    const activeHolds = activeHoldsRef.current;
    if (activeHolds.length > 0) {
      for (let i = activeHolds.length - 1; i >= 0; i--) {
        const hold = activeHolds[i];
        if (!hold.holding || hold.holdResolved) {
          activeHolds.splice(i, 1);
          continue;
        }
        const end = hold.endTime ?? hold.time;
        const laneDown = pressedLanesRef.current[hold.lane] === true;
        if (elapsed >= end - HOLD_RELEASE_GRACE) {
          hold.holding = false;
          hold.holdResolved = true;
          remainingNotesRef.current = Math.max(0, remainingNotesRef.current - 1);
          activeHolds.splice(i, 1);
          hold.y = GAME_CONFIG.hitZoneY;
          missAnimRef.current.push({ note: { ...hold }, startTime: Date.now(), failed: false });
          judgmentFlashRef.current = {
            text: 'GOOD',
            color: JUDGMENT_COLORS.good,
            time: Date.now(),
            lane: hold.lane,
          };
        } else if (!laneDown || hold.earlyReleased) {
          hold.holding = false;
          hold.holdResolved = true;
          hold.missed = true;
          hold.earlyReleased = false;
          remainingNotesRef.current = Math.max(0, remainingNotesRef.current - 1);
          triggerEvents(hold.missEvents, elapsed);
          const effectiveScrollSpeed = scrollSpeedRef.current * (levelConfig?.complexitySpeed ?? 1) * (eventsStateRef.current?.currentSpeed ?? 1);
          hold.y = GAME_CONFIG.hitZoneY;
          void effectiveScrollSpeed;
          missAnimRef.current.push({ note: { ...hold }, startTime: Date.now(), failed: true });
          activeHolds.splice(i, 1);
          registerHitGroup(['miss'], 1);
        }
      }
    }

    const W = canvas.width;
    const H = canvas.height;
    const playfieldWidth = 640;
    const laneW = playfieldWidth / 4;
    const startX = (W - playfieldWidth) / 2;
    const hitZone = GAME_CONFIG.hitZoneY;
    const now = Date.now();

    elapsedAtLastFrameRef.current = elapsed;

      processEvents(elapsed);
      const evState = eventsStateRef.current;
      const effectiveScrollSpeed = scrollSpeedRef.current * (levelConfig?.complexitySpeed ?? 1) * evState.currentSpeed;
      const scene = chartDataRef.current?.scene;
      const sceneElements = chartDataRef.current?.elements ?? [];
      const currentBpm = evState.currentBpm || levelConfig?.bpm || 120;
      const gs = gameStateRef.current;
      const runtimeStats: RuntimeStats = {
        pauses: pauseCountRef.current,
        misses: gs.mistakes,
        hits: gs.notesHit,
        combo: gs.combo,
        life: gs.life,
        accuracy: gs.accuracy,
        score: gs.score,
        failStreak: failStreakRef.current,
        hitStreak: hitStreakRef.current,
        elapsed,
      };
      runtimeStatsRef.current = runtimeStats;
      const autoRuntime = evaluateAutoEvents(scene?.automation, notesRef.current, elapsed, currentBpm);
      const eventList = sortedEventsListRef.current;
      const columns = resolveColumnStatesWithEvents(scene, eventList, notesRef.current, elapsed, currentBpm, runtimeStats);
      const hudRuntime = resolveHudState(scene, elapsed, eventList, currentBpm, runtimeStats);
      const bgEffect = targetEffectFromEvents(eventList, { kind: 'background' }, elapsed, currentBpm, runtimeStats);
      const arrowsEffect = targetEffectFromEvents(eventList, { kind: 'arrows' }, elapsed, currentBpm, runtimeStats);
      const layerById = new Map((scene?.layers ?? []).map((layer) => [layer.id, layer]));

      // Velocidad del audio/canción (track): independiente de la velocidad de caída.
      if (audioRef.current) {
        const targetRate = Math.max(0.5, Math.min(2, Number(evState.currentTrackSpeed) || Number(levelConfig?.trackSpeed) || 1));
        if (Math.abs(audioRef.current.playbackRate - targetRate) > 0.002 && audioRef.current.readyState >= 1) {
          try { audioRef.current.playbackRate = targetRate; } catch { /* noop */ }
        }
      }

      const canvasEl = canvasRef.current;
      const beatHz = Math.max(0.5, currentBpm / 60);
      const pulseActive = gfxAllows('graphics_pulse') && (evState.pulseUntil > elapsed || autoRuntime.pulse > 0.001);
      const pulseRemain = pulseActive ? Math.max(0, Math.min(1, (evState.pulseUntil - elapsed) / 0.35)) : 0;
      const pulseWave = 0.5 + 0.5 * Math.sin(elapsed * beatHz * Math.PI * 2);
      const eventPulse = evState.pulseUntil > elapsed ? Math.min(1, evState.pulseIntensity) * Math.max(0.15, pulseRemain) : 0;
      const pulseStrength = pulseActive ? Math.max(eventPulse, Math.min(1, autoRuntime.pulse * 0.75)) : 0;
      const bounceEventActive = evState.bounceUntil > elapsed;
      const bounceRemain = bounceEventActive ? Math.max(0, Math.min(1, (evState.bounceUntil - elapsed) / 0.45)) : 0;
      const eventBounce = bounceEventActive ? Math.min(1, evState.bounceIntensity) * bounceRemain : 0;
      const bounceActive = bounceEventActive || autoRuntime.bounce > 0.001;
      const bounceIntensity = bounceActive ? Math.max(eventBounce, Math.min(1.4, autoRuntime.bounce * 0.85)) : 0;
      const bounceWave = Math.sin(elapsed * beatHz * Math.PI * 2);
      const bounceTarget = evState.bounceTarget || 'all';
      const pulseTarget = evState.pulseTarget || 'all';
      const flashActive = gfxAllows('graphics_flashes') && Boolean(evState.flashColor) && evState.flashUntil > elapsed;
      const flashDuration = Math.max(0.05, Number(evState.flashDuration) || 0.35);
      const flashRemain = flashActive ? Math.max(0, Math.min(1, (evState.flashUntil - elapsed) / flashDuration)) : 0;
      const flashTarget = evState.flashTarget || 'all';
      const flashColor = evState.flashColor || '#ffffff';
      const pulseFilter = pulseActive
        ? `saturate(${(1 + pulseStrength * (0.35 + pulseWave * 0.55)).toFixed(3)}) contrast(${(1 + pulseStrength * (0.15 + pulseWave * 0.22)).toFixed(3)}) brightness(${(1 + pulseStrength * (0.05 + pulseWave * 0.2)).toFixed(3)})`
        : '';
      const flashFilter = flashActive
        ? `brightness(${(1 + flashRemain * 0.65).toFixed(3)}) saturate(${(1 + flashRemain * 0.25).toFixed(3)})`
        : '';
      const arrowsFilter = combineFilters(
        pulseTarget === 'arrows' ? pulseFilter : '',
        flashTarget === 'arrows' ? flashFilter : '',
        arrowsEffect.filterCss,
      );
      const backgroundFilter = combineFilters(
        pulseTarget === 'background' ? pulseFilter : '',
        bgEffect.filterCss,
      );
      if (canvasEl && canvasEl.style.filter) canvasEl.style.filter = '';
      const applyBounceTransform = () => {
        if (!bounceActive || bounceIntensity <= 0) return;
        const sx = 1 + bounceWave * 0.06 * bounceIntensity;
        const sy = 1 - bounceWave * 0.045 * bounceIntensity;
        ctx.translate(W / 2, H / 2);
        ctx.scale(sx, sy);
        ctx.translate(-W / 2, -H / 2);
      };
      const drawFlashWash = (x: number, y: number, width: number, height: number, scale = 0.55) => {
        if (!flashActive) return;
        ctx.save();
        ctx.filter = 'none';
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = flashRemain * scale;
        const gx = x + width / 2;
        const gy = y + height * 0.28;
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, Math.max(width, height) * 0.9);
        g.addColorStop(0, flashColor);
        g.addColorStop(0.55, flashColor);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, width, height);
        ctx.restore();
      };
      const isHudSceneElement = (element: NonNullable<typeof sceneElements>[number]) => element.system === 'hud' || element.layerId === 'layer_hud' || layerById.get(element.layerId ?? '')?.kind === 'hud';
      const chartOrder = layerById.get('layer_chart')?.order ?? 0;
      const layerOrderOfElement = (element: NonNullable<typeof sceneElements>[number]) => element.layerId ? (layerById.get(element.layerId)?.order ?? 0) : -1;
      const sortedSceneElements = [...sceneElements].sort((a, b) => a.zIndex - b.zIndex);
      const backSceneElements = sortedSceneElements.filter((element) => !isHudSceneElement(element) && layerOrderOfElement(element) < chartOrder);
      const frontSceneElements = sortedSceneElements.filter((element) => !isHudSceneElement(element) && layerOrderOfElement(element) >= chartOrder);
      const hudSceneElements = sortedSceneElements.filter(isHudSceneElement);
      const drawRuntimeSceneElement = (element: NonNullable<typeof sceneElements>[number]) => {
        const elementLayer = element.layerId ? layerById.get(element.layerId) : undefined;
        if (elementLayer?.mask === true) return;
        const runtime = resolveElementRuntime(element, scene, eventList, elapsed, currentBpm, runtimeStats);
        if (!runtime.resolved.visible || !runtime.group.visible || !runtime.layerVisible) return;
        const opacityMul = runtime.group.opacity * runtime.effect.opacityMul * runtime.layerOpacity;
        if (opacityMul <= 0.001) return;
        ctx.save();
        ctx.scale(W / 1280, H / 720);
        const drawOpts = {
          images: elementImagesRef.current,
          opacityMul,
          scaleMul: runtime.group.scale * runtime.effect.scaleMul,
          rotationAdd: runtime.group.rotation + runtime.effect.rotationAdd,
          xAdd: runtime.group.x + runtime.effect.xAdd,
          yAdd: runtime.group.y + runtime.effect.yAdd,
          filterCss: combineFilters(runtime.group.filterCss, runtime.effect.filterCss, runtime.layerFilter),
          blendMode: runtime.layerBlend ?? null,
        };
        drawSceneElement(ctx, element, runtime.resolved, drawOpts);
        if (runtime.effect.flashAlpha > 0.02 && runtime.effect.flashColor) {
          drawSceneElement(ctx, element, runtime.resolved, {
            ...drawOpts,
            colorOverride: runtime.effect.flashColor,
            opacityMul: opacityMul * Math.min(0.85, runtime.effect.flashAlpha),
          });
        }
        ctx.restore();
      };
      const BG_THEMES: Record<string, [string, string, string]> = {
        aurora: ['#062033', '#0b1b3d', '#180a38'],
        sunset: ['#2a1206', '#24101c', '#2a0820'],
        ocean: ['#041a2a', '#061830', '#081a34'],
        galaxy: ['#100a2e', '#15103a', '#290b37'],
        toxic: ['#071a10', '#0a160c', '#132004'],
        crimson: ['#25060b', '#190810', '#1a0514'],
        neon: ['#06152e', '#070b2e', '#1b0733'],
      };
      const paintBackground = (rawValue: string, alpha: number) => {
        if (alpha <= 0.001) return;
        const rawBackground = rawValue.trim();
        const cacheKey = `${W}x${H}:${levelConfig?.id ?? ''}:${rawBackground}`;
        let cached = backgroundCacheRef.current.get(cacheKey);
        if (!cached) {
          const off = document.createElement('canvas');
          off.width = W;
          off.height = H;
          const octx = off.getContext('2d');
          if (!octx) return;
          const isHexBackground = /^#[0-9a-fA-F]{3,8}$/.test(rawBackground);
          const isThemeBackground = rawBackground.toLowerCase() in BG_THEMES;
          const isImageBackground = /^https?:\/\//i.test(rawBackground) || rawBackground.startsWith('data:image/') || rawBackground.startsWith('/');
          let drewImage = false;
          if (isImageBackground) {
            const cache = backgroundImagesRef.current;
            let entry = cache.get(rawBackground);
            if (!entry) {
              const img = new Image();
              img.decoding = 'async';
              const nextEntry: { img: HTMLImageElement | null; failed: boolean } = { img: null, failed: false };
              cache.set(rawBackground, nextEntry);
              img.onload = () => { nextEntry.img = img; backgroundCacheRef.current.delete(cacheKey); };
              img.onerror = () => { nextEntry.failed = true; nextEntry.img = null; backgroundCacheRef.current.delete(cacheKey); };
              img.src = rawBackground;
              entry = nextEntry;
            }
            const backgroundImage = entry.img;
            if (backgroundImage && backgroundImage.complete && backgroundImage.naturalWidth > 0) {
              const imgRatio = backgroundImage.naturalWidth / backgroundImage.naturalHeight;
              const canvasRatio = W / H;
              let drawW = W, drawH = H, drawX = 0, drawY = 0;
              if (imgRatio > canvasRatio) { drawW = H * imgRatio; drawX = (W - drawW) / 2; }
              else { drawH = W / imgRatio; drawY = (H - drawH) / 2; }
              octx.save();
              octx.globalAlpha = 0.82;
              octx.drawImage(backgroundImage, drawX, drawY, drawW, drawH);
              octx.restore();
              const vignette = octx.createLinearGradient(0, 0, 0, H);
              vignette.addColorStop(0, 'rgba(4,6,18,0.42)');
              vignette.addColorStop(0.45, 'rgba(4,6,18,0.22)');
              vignette.addColorStop(1, 'rgba(2,4,12,0.86)');
              octx.fillStyle = vignette;
              octx.fillRect(0, 0, W, H);
              octx.fillStyle = 'rgba(255,255,255,0.03)';
              octx.fillRect(0, 0, W, H * 0.02);
              drewImage = true;
            }
          }
          if (!drewImage) {
            const theme = isThemeBackground ? BG_THEMES[rawBackground.toLowerCase()] : null;
            if (theme) {
              const g = octx.createLinearGradient(0, 0, W, H);
              g.addColorStop(0, theme[0]);
              g.addColorStop(0.55, theme[1]);
              g.addColorStop(1, theme[2]);
              octx.fillStyle = g;
              octx.fillRect(0, 0, W, H);
              const glow = octx.createRadialGradient(W * 0.5, H * 0.38, 20, W * 0.5, H * 0.38, W * 0.7);
              glow.addColorStop(0, 'rgba(104,207,255,0.14)');
              glow.addColorStop(0.55, 'rgba(189,0,255,0.07)');
              glow.addColorStop(1, 'rgba(0,0,0,0.5)');
              octx.fillStyle = glow;
              octx.fillRect(0, 0, W, H);
            } else {
              const bgColor = isHexBackground ? rawBackground : (levelConfig?.colors.background ?? '#000a1a');
              const bg = octx.createLinearGradient(0, 0, 0, H);
              bg.addColorStop(0, bgColor);
              bg.addColorStop(1, '#000000');
              octx.fillStyle = bg;
              octx.fillRect(0, 0, W, H);
            }
          }
          cached = off;
          backgroundCacheRef.current.set(cacheKey, off);
          if (backgroundCacheRef.current.size > 6) {
            const firstKey = backgroundCacheRef.current.keys().next().value;
            if (firstKey) backgroundCacheRef.current.delete(firstKey);
          }
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.drawImage(cached, 0, 0);
        ctx.restore();
      };
      const currentBgRaw = (evState.background || levelConfig?.backgroundUrl || '').trim();
      const prevBgRaw = (evState.backgroundPrev ?? levelConfig?.backgroundUrl ?? '').trim();
      const fadeSince = evState.backgroundChangedAt >= 0 ? elapsed - evState.backgroundChangedAt : Infinity;
      const fadeIn = Math.max(0, evState.backgroundFadeIn);
      const fadeOut = Math.max(0, evState.backgroundFadeOut);
      const inAlpha = fadeIn <= 0 ? 1 : Math.max(0, Math.min(1, fadeSince / fadeIn));
      const outAlpha = fadeOut <= 0 ? 0 : Math.max(0, 1 - Math.max(0, fadeSince / fadeOut));
      const isBgTransitioning = evState.backgroundChangedAt >= 0 && fadeSince < Math.max(fadeIn, fadeOut);
      ctx.save();
      if (bounceActive && (bounceTarget === 'all' || bounceTarget === 'background')) applyBounceTransform();
      ctx.fillStyle = '#02030a';
      ctx.fillRect(0, 0, W, H);
      if (backgroundFilter) ctx.filter = backgroundFilter;
      if (isBgTransitioning && prevBgRaw && prevBgRaw !== currentBgRaw && outAlpha > 0) {
        paintBackground(prevBgRaw, outAlpha);
        paintBackground(currentBgRaw, Math.max(0.001, inAlpha));
      } else {
        paintBackground(currentBgRaw, 1);
      }
      if (backgroundFilter) ctx.filter = 'none';
      if (pulseActive && pulseTarget === 'background') {
        ctx.save();
        ctx.globalAlpha = pulseStrength * (0.08 + pulseWave * 0.12);
        ctx.fillStyle = levelConfig?.colors.primary ?? '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      if (flashActive && flashTarget === 'background') {
        drawFlashWash(0, 0, W, H, 0.55);
      }
      if (bgEffect.flashAlpha > 0 && bgEffect.flashColor) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.85, bgEffect.flashAlpha);
        ctx.fillStyle = bgEffect.flashColor;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      ctx.restore();
      const maskBack = applySceneMaskClip(ctx, scene, sortedSceneElements, elapsed);
      for (const element of backSceneElements) drawRuntimeSceneElement(element);
      if (maskBack) ctx.restore();

      ctx.save();
      if (bounceActive && (bounceTarget === 'all' || bounceTarget === 'arrows')) applyBounceTransform();
      if (arrowsFilter) ctx.filter = arrowsFilter;
      const holdingLanes = new Set(activeHoldsRef.current.filter((hold) => hold.holding && !hold.holdResolved).map((hold) => hold.lane));
      const spectrumOpacity = Math.max(0.001, ...columns.map((col) => col.opacity));
      ctx.save();
      ctx.globalAlpha = spectrumOpacity;
      for (let i = 0; i <= 4; i++) {
        const x = startX + i * laneW;
        ctx.strokeStyle = i === 0 || i === 4 ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)';
        ctx.lineWidth = i === 0 || i === 4 ? 3 : 1.5;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      ctx.restore();

      const comboColor = getComboColor(gameStateRef.current.combo);

      if (showHitZonesRef.current) {
        const zones = [
          { ms: HIT_TOLERANCES.perfect, color: 'rgba(104,207,255,0.08)' },
          { ms: HIT_TOLERANCES.great, color: 'rgba(180,0,255,0.06)' },
          { ms: HIT_TOLERANCES.good, color: 'rgba(0,255,136,0.05)' },
          { ms: HIT_TOLERANCES.meh, color: 'rgba(255,217,0,0.04)' },
          { ms: HIT_TOLERANCES.bad, color: 'rgba(255,102,0,0.03)' },
          { ms: HIT_TOLERANCES.veryBad, color: 'rgba(255,34,68,0.03)' },
        ];
        zones.forEach(zone => {
          const px = (zone.ms / 1000) * effectiveScrollSpeed;
          ctx.fillStyle = zone.color;
          ctx.fillRect(startX, hitZone - px, playfieldWidth, px * 2);
        });
      }

      for (let i = 0; i < 4; i++) {
        const col = columns[i];
        if (!col || !col.visible || col.opacity <= 0.01) continue;
        const cx = startX + i * laneW + laneW / 2 + col.offsetX * (W / 1280);
        const receptorY = hitZone + col.offsetY * (H / 720);
        const flash = laneFlashRef.current[i];
        const timeSince = now - flash;
        const alpha = timeSince < 120 ? 1 - timeSince / 120 : 0;
        const laneColor = col.color || GAME_CONFIG.laneColors[i];

        const laneArrow = resolveLaneArrow(i);
        const isHeldLane = holdingLanes.has(i);
        const holdBlink = 0.5 + 0.5 * Math.sin(now / 55);
        const holdScale = isHeldLane ? 1 + 0.14 * holdBlink : 1;
        ctx.save();
        ctx.translate(cx, receptorY);
        ctx.rotate((col.rotation * Math.PI) / 180);
        ctx.scale(col.scale, col.scale);
        if (col.filterCss) ctx.filter = col.filterCss;
        if (isHeldLane) {
          ctx.shadowBlur = 24;
          ctx.shadowColor = laneColor;
          ctx.globalAlpha = (0.66 + holdBlink * 0.3) * col.opacity;
          laneArrow.skin.drawArrow(ctx, 0, 0, 50 * holdScale, i, laneColor, 'press', laneArrow.palette);
        } else {
          ctx.globalAlpha = (0.25 + alpha * 0.6) * col.opacity;
          laneArrow.skin.drawArrow(ctx, 0, 0, 48, i, laneColor, alpha > 0 ? 'press' : 'normal', laneArrow.palette);
        }
        ctx.restore();

        if (showHitZonesRef.current) {
          const zones = [
            { ms: HIT_TOLERANCES.perfect, c: '#68cfff' },
            { ms: HIT_TOLERANCES.great, c: '#b400ff' },
            { ms: HIT_TOLERANCES.good, c: '#00ff88' },
            { ms: HIT_TOLERANCES.meh, c: '#ffd900' },
            { ms: HIT_TOLERANCES.bad, c: '#ff6600' },
            { ms: HIT_TOLERANCES.veryBad, c: '#ff2244' },
          ];
          zones.forEach(zone => {
            const px = (zone.ms / 1000) * effectiveScrollSpeed * col.speed;
            ctx.strokeStyle = zone.c + '22';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.arc(cx, receptorY, px, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          });
        }
      }

      ctx.save();
      ctx.globalAlpha = spectrumOpacity;
      ctx.strokeStyle = comboColor + '99';
      ctx.lineWidth = 3;
      ctx.shadowBlur = 15;
      ctx.shadowColor = comboColor;
      ctx.beginPath(); ctx.moveTo(startX, hitZone); ctx.lineTo(startX + playfieldWidth, hitZone); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.restore();

      const missAnimDuration = Math.max(GAME_CONFIG.missFadeDuration, 620);
      missAnimRef.current = missAnimRef.current.filter(m => now - m.startTime < missAnimDuration);
      missAnimRef.current.forEach(m => {
        const age = now - m.startTime;
        const progress = Math.max(0, Math.min(1, age / missAnimDuration));
        const alpha = Math.max(0, 1 - progress);
        const col = columns[m.note.lane] ?? columns[0];
        if (!col || !col.visible || col.opacity <= 0.01) return;
        const color = col.color || GAME_CONFIG.laneColors[m.note.lane];
        const isFailed = Boolean(m.failed);
        const shrink = Math.max(0.28, (isFailed ? 0.72 : 1) - progress * (isFailed ? 0.38 : 0.62));
        const cx = startX + m.note.lane * laneW + laneW / 2 + col.offsetX * (W / 1280);
        const ny = (m.note.y ?? hitZone) + (isFailed ? 0 : progress * 26) + col.offsetY * (H / 720);
        const laneArrow = resolveLaneArrow(m.note.lane);
        ctx.save();
        ctx.translate(cx, ny);
        ctx.rotate((col.rotation * Math.PI) / 180);
        ctx.scale(col.scale, col.scale);
        if (isFailed) ctx.filter = combineFilters('saturate(0.22) brightness(0.55)', col.filterCss);
        else if (col.filterCss) ctx.filter = col.filterCss;
        ctx.globalAlpha = alpha * (isFailed ? 0.68 : 0.86) * col.opacity;
        if (isFailed && m.note.type === 'hold' && m.note.endTime) {
          const laneTail = resolveLaneTail(m.note.lane);
          const trailH = Math.max(0, Math.min(130, (m.note.endTime - m.note.time) * 46) * (1 - progress * 0.35));
          if (trailH > 2) {
            ctx.save();
            ctx.globalAlpha = alpha * 0.5 * col.opacity;
            laneTail.tail.drawHoldTrail(ctx, -15, -trailH, 30, trailH, color, laneTail.palette);
            ctx.fillStyle = '#0b0b12';
            ctx.fillRect(-15, -trailH, 30, trailH);
            ctx.restore();
          }
        }
        laneArrow.skin.drawArrow(ctx, 0, 0, 50 * shrink, m.note.lane, color, isFailed ? 'fail' : 'press', laneArrow.palette);
        ctx.filter = 'none';
        if (isFailed) {
          ctx.globalAlpha = Math.max(0, alpha - 0.15) * 0.55 * col.opacity;
          ctx.fillStyle = '#ff4444';
          ctx.font = 'bold 24px "Rajdhani", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('MISS', 0, -45);
        }
        ctx.restore();
      });

      // Draw only notes in the bounded active window (monotonic pointers)
      for (let ni = drawStartIdxRef.current; ni < nextScan; ni++) {
        const note = notes[ni];
        if (!note.active) continue;
        const col = columns[note.lane] ?? columns[0];
        if (!col || !col.visible || col.opacity <= 0.01) continue;
        const laneSpeed = effectiveScrollSpeed * col.speed;
        const colOffsetX = col.offsetX * (W / 1280);
        const colOffsetY = col.offsetY * (H / 720);

        const holdingNow = Boolean(note.type === 'hold' && note.endTime && note.hit && !note.missed && note.holding && !note.holdResolved);
        const isCurrentlyHolding = Boolean(note.type === 'hold' && note.hit && !note.missed && note.holding && note.endTime && elapsed < note.endTime);

        if ((note.hit && !isCurrentlyHolding && !holdingNow) || note.missed) continue;

        const timeToHit = note.time - elapsed;
        note.y = hitZone - timeToHit * laneSpeed;

        if (note.y === undefined) continue;
        if (note.y > H + 120) continue;

        const color = col.color || GAME_CONFIG.laneColors[note.lane];
        const cx = startX + note.lane * laneW + laneW / 2 + colOffsetX;

        if (note.type === 'hold' && note.endTime) {
          const receptorY = hitZone + colOffsetY;
          const headY = holdingNow ? receptorY : note.y;
          const tailEndY = holdingNow
            ? receptorY - Math.max(4, Math.max(0, note.endTime - elapsed) * laneSpeed)
            : receptorY - (note.endTime - elapsed) * laneSpeed;
          if (holdingNow || tailEndY < headY) {
            const laneTail = resolveLaneTail(note.lane);
            const trailTop = Math.min(headY - 4, tailEndY);
            const trailHeight = Math.max(4, headY - trailTop);
            ctx.save();
            if (col.filterCss) ctx.filter = col.filterCss;
            ctx.globalAlpha = col.opacity;
            if (holdingNow) {
              const holdBlink = 0.5 + 0.5 * Math.sin(now / 55);
              ctx.shadowBlur = 20;
              ctx.shadowColor = color;
              ctx.globalAlpha = (0.86 + holdBlink * 0.14) * col.opacity;
            }
            laneTail.tail.drawHoldTrail(ctx, cx - 18, trailTop, 36, trailHeight, color, laneTail.palette);
            ctx.globalAlpha = (holdingNow ? 0.95 : 0.9) * col.opacity;
            ctx.fillStyle = color;
            ctx.fillRect(cx - 18, trailTop - 4, 36, 8);
            ctx.restore();
          }
          if (holdingNow) {
            const laneArrow = resolveLaneArrow(note.lane);
            const noteSkin = note.skin ? getArrowSkin(note.skin) : laneArrow.skin;
            const holdBlink = 0.5 + 0.5 * Math.sin(now / 55);
            ctx.save();
            ctx.translate(cx, hitZone + colOffsetY);
            ctx.rotate((col.rotation * Math.PI) / 180);
            ctx.scale(col.scale, col.scale);
            if (col.filterCss) ctx.filter = col.filterCss;
            ctx.shadowBlur = 24;
            ctx.shadowColor = color;
            ctx.globalAlpha = 0.94 * col.opacity;
            noteSkin.drawArrow(ctx, 0, 0, 50 * (1 + 0.14 * holdBlink), note.lane, color, 'press', laneArrow.palette);
            ctx.restore();
            continue;
          }
        }

        if (note.hit) continue;

        const passedMs = timeToHit < 0 ? -timeToHit * 1000 : 0;
        const passProgress = Math.min(1, passedMs / Math.max(1, HIT_TOLERANCES.miss));
        const fadeAlpha = passProgress > 0 ? Math.max(0.16, 0.9 * (1 - passProgress * 0.72)) : 1;
        const passScale = 1 - passProgress * 0.4;
        const laneArrow = resolveLaneArrow(note.lane);
        const noteSkin = note.skin ? getArrowSkin(note.skin) : laneArrow.skin;
        ctx.save();
        ctx.translate(cx, note.y + colOffsetY);
        ctx.rotate((col.rotation * Math.PI) / 180);
        ctx.scale(col.scale, col.scale);
        ctx.globalAlpha = fadeAlpha * col.opacity;
        const passFilter = passProgress > 0 ? combineFilters('saturate(0.25) brightness(0.55)', col.filterCss) : col.filterCss;
        if (passFilter) ctx.filter = passFilter;
        noteSkin.drawArrow(ctx, 0, 0, 50 * passScale, note.lane, color, 'normal', laneArrow.palette);
        ctx.restore();
      }
      let drawStart = drawStartIdxRef.current;
      while (drawStart < nextScan) {
        const n = notes[drawStart];
        const isHolding = n.type === 'hold' && n.holding && n.endTime && elapsed < n.endTime;
        if (n.missed || (n.hit && !isHolding)) drawStart++;
        else break;
      }
      drawStartIdxRef.current = drawStart;

      particlesRef.current = particlesRef.current.filter(p => p.life > 0).map(p =>
        particleSkinRef.current.updateParticle(p, 16)
      );
      particlesRef.current.forEach(p => {
        particleSkinRef.current.renderParticle(ctx, p);
      });

      if (judgmentFlashRef.current) {
        const { text, color, time, lane, timeDistMs } = judgmentFlashRef.current;
        const age = now - time;
        const cx = startX + lane * laneW + laneW / 2;
        if (age < 600) {
          const alpha = age < 100 ? age / 100 : 1 - (age - 100) / 500;
          const yOff = hitZone - 80 - age * 0.1;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = text === 'PERFECT'
            ? hslToString((now / 8) % 360, 100, 65)
            : color;
          ctx.font = `bold 36px "Rajdhani", sans-serif`;
          ctx.textAlign = 'center';
          ctx.shadowBlur = 20;
          ctx.shadowColor = text === 'PERFECT' ? '#68cfff' : color;
          ctx.fillText(text, cx, yOff);

          // Regular early/late text (when MS precision is off)
          if (showEarlyLateRef.current && timeDistMs !== undefined && !msPrecisionRef.current) {
            ctx.font = `bold 18px "Rajdhani", sans-serif`;
            const earlyLateText = timeDistMs > 0 ? 'LATE' : 'EARLY';
            ctx.fillStyle = text === 'PERFECT' ? '#ffffff' : color;
            ctx.fillText(earlyLateText, cx - 70, yOff + 28);
          }
          ctx.shadowBlur = 0;
          ctx.restore();
        }

        // MS precision: persist 3s, auto-hide on next judgment
        if (showEarlyLateRef.current && timeDistMs !== undefined && msPrecisionRef.current && age < 3000) {
          const msAlpha = age < 3000 ? Math.min(1, 1 - (age - 2500) / 500) : 0;
          if (msAlpha > 0) {
            ctx.save();
            ctx.globalAlpha = msAlpha;
            ctx.font = `bold 18px "Rajdhani", sans-serif`;
            ctx.textAlign = 'center';
            const msVal = (timeDistMs / 1000).toFixed(2);
            const sign = timeDistMs >= 0 ? '+' : '';
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 3;
            ctx.strokeText(`${sign}${msVal}ms  ${timeDistMs > 0 ? 'LATE' : 'EARLY'}`, cx, hitZone - 80 + 80);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(`${sign}${msVal}ms  ${timeDistMs > 0 ? 'LATE' : 'EARLY'}`, cx, hitZone - 80 + 80);
            ctx.restore();
          }
        }

        // Cleanup: clear ref when all components have expired
        const msExpired = !(showEarlyLateRef.current && msPrecisionRef.current) || age >= 3000;
        if (age >= 600 && msExpired) {
          judgmentFlashRef.current = null;
        }
      }

      if (chordFlashRef.current) {
        const { name, time } = chordFlashRef.current;
        const age = now - time;
        if (age < 800) {
          const alpha = age < 200 ? age / 200 : 1 - (age - 200) / 600;
          const primaryColor = levelConfig?.colors.primary ?? '#68cfff';
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = `bold italic 48px "Rajdhani", sans-serif`;
          ctx.textAlign = 'center';
          ctx.shadowBlur = 25;
          ctx.shadowColor = primaryColor;
          ctx.fillStyle = name === 'RAINBOW MAX'
            ? hslToString((now / 10) % 360, 100, 65)
            : primaryColor;
          ctx.fillText(name, W / 2, hitZone - 180);
          ctx.shadowBlur = 0;
          ctx.restore();
        } else {
          chordFlashRef.current = null;
        }
      }

      if (pressEffectRef.current) {
        pressEffectRef.current = pressEffectRef.current.filter(p => now - p.time < 200);
        pressEffectRef.current.forEach(p => {
          const age = now - p.time;
          const alpha = 1 - age / 200;
          const cx = startX + p.lane * laneW + laneW / 2;
          const radius = 20 + age * 0.8;
          ctx.save();
          ctx.globalAlpha = alpha * 0.4;
          ctx.strokeStyle = GAME_CONFIG.laneColors[p.lane];
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(cx, hitZone, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.save();
          ctx.globalAlpha = alpha * 0.2;
          ctx.fillStyle = GAME_CONFIG.laneColors[p.lane];
          ctx.beginPath();
          ctx.arc(cx, hitZone, radius * 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      if (flashActive && flashTarget === 'arrows') {
        drawFlashWash(startX - 12, 0, playfieldWidth + 24, H, 0.4);
      }
      ctx.restore();
      const maskFront = applySceneMaskClip(ctx, scene, sortedSceneElements, elapsed);
      for (const element of frontSceneElements) drawRuntimeSceneElement(element);
      if (maskFront) ctx.restore();

      // Flash / pulso / personaje de eventos del chart y de flechas concretas.
      if (flashActive && flashTarget === 'all') {
        drawFlashWash(0, 0, W, H, 0.55);
      }
      if (pulseActive && pulseTarget === 'all') {
        const pulseColor = levelConfig?.colors.primary ?? '#ffffff';
        const overlayAlpha = pulseStrength * (0.08 + pulseWave * 0.12);
        ctx.save();
        ctx.globalAlpha = overlayAlpha;
        ctx.fillStyle = pulseColor;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      if (autoRuntime.flashAlpha > 0 && autoRuntime.flashColor) {
        ctx.save();
        ctx.filter = 'none';
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = Math.min(0.75, autoRuntime.flashAlpha);
        ctx.fillStyle = autoRuntime.flashColor;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      const maskHud = applySceneMaskClip(ctx, scene, sortedSceneElements, elapsed);
      for (const element of hudSceneElements) drawRuntimeSceneElement(element);
      if (maskHud) ctx.restore();

      // HUD / GUI: transformaciones y opacidad configurables sin verse afectado por eventos salvo alcance explícito.
      if (typeof document !== 'undefined') {
        const autoHudFilter = combineFilters(
          autoRuntime.pulse > 0.001 ? pulseFilter : '',
          autoRuntime.flashAlpha > 0.02 ? flashFilter : '',
        );
        const hudScale = hudRuntime.scale * (1 + Math.max(0, autoRuntime.bounce) * 0.02);
        const hudFilter = combineFilters(hudRuntime.filterCss, autoHudFilter);
        const hudStyle = `${hudRuntime.visible ? 1 : 0}|${hudRuntime.x.toFixed(2)}|${hudRuntime.y.toFixed(2)}|${hudScale.toFixed(3)}|${hudRuntime.rotation.toFixed(2)}|${hudRuntime.opacity.toFixed(3)}|${hudFilter}`;
        if (hudStyle !== lastHudKeyRef.current) {
          lastHudKeyRef.current = hudStyle;
          const transform = `translate(${hudRuntime.x.toFixed(2)}px, ${hudRuntime.y.toFixed(2)}px) rotate(${hudRuntime.rotation.toFixed(2)}deg) scale(${hudScale.toFixed(3)})`;
          document.querySelectorAll<HTMLElement>('[data-play-hud]').forEach((node) => {
            node.style.transform = transform;
            node.style.opacity = hudRuntime.visible ? String(hudRuntime.opacity) : '0';
            node.style.filter = hudFilter || '';
            node.style.visibility = hudRuntime.visible ? '' : 'hidden';
            node.style.transformOrigin = 'center center';
          });
        }
      }

      // Comprobación dinámica de fin de juego y tiempo restante
      const duration = audioDurationRef.current > 0 ? audioDurationRef.current : (levelConfig?.durationSec ?? 240);
      const newTimeRemaining = Math.max(0, duration - elapsed);
      const allNotesPassed = remainingNotesRef.current <= 0 && activeHoldsRef.current.length === 0;
      const endDelaySec = Math.max(1, Math.min(8, Number(levelConfig?.endDelaySec) || 2.3));
      if (allNotesPassed && allNotesPassedAtRef.current === null) allNotesPassedAtRef.current = elapsed;
      const chartDone = allNotesPassed && allNotesPassedAtRef.current !== null && elapsed >= allNotesPassedAtRef.current + endDelaySec;
      const isGameOver = (gameStateRef.current.life <= 0) || chartDone;

      if (isGameOver) {
        isPlayingRef.current = false;
        isGameOverRef.current = true;
        backgroundImagesRef.current.clear();
        backgroundCacheRef.current.clear();
        elementImagesRef.current.clear();
        if (audioRef.current) {
          audioRef.current.pause();
        }
        setGameState(state => ({
          ...state,
          isGameOver: true,
          isPlaying: false,
          timeRemaining: 0, trackDuration: duration
        }));
      } else {
        const roundedTimeRemaining = Math.round(newTimeRemaining * 10) / 10;
        if (roundedTimeRemaining !== lastTimeRemainingRef.current) {
          lastTimeRemainingRef.current = roundedTimeRemaining;
          setGameState(state => ({
            ...state,
            timeRemaining: roundedTimeRemaining
          }));
        }
      }

    if (isPlayingRef.current && !isPausedRef.current && !isGameOverRef.current) {
      animationFrameRef.current = requestAnimationFrame(draw);
    }
  }, [canvasRef, levelConfig, registerHitGroup, eventsStateRef, processEvents, triggerEvents, getElapsed, resolveLaneArrow, resolveLaneTail]);

  const processInputBuffer = useCallback(() => {
    const inputs = [...inputBufferRef.current];
    inputBufferRef.current = [];
    if (inputs.length === 0) return;

    const judgments: JudgmentKey[] = [];
    let hitCount = 0;
    let bestJudgment: JudgmentKey = 'miss';
    let lastTimeDist = 0;
    const now = Date.now();
    const currentElapsed = getElapsed();

    inputs.forEach(input => {
      const inputAge = (now - input.timestamp) / 1000;
      const elapsedAtPress = currentElapsed - inputAge;

      let closest: GameNote | null = null;
      let bestDist = Infinity;

      // Per-lane sorted scan, bounded to the tolerance window (±265ms + margin)
      const laneNotes = notesByLaneRef.current[input.lane] ?? [];
      const windowStart = elapsedAtPress - HIT_TOLERANCES.veryBad / 1000;
      const windowEnd = elapsedAtPress + HIT_TOLERANCES.veryBad / 1000;
      for (let i = lanePtrRef.current[input.lane]; i < laneNotes.length; i++) {
        const note = laneNotes[i];
        const t = note.time;
        if (note.hit || note.missed || t < windowStart) {
          lanePtrRef.current[input.lane] = i + 1;
          continue;
        }
        if (!note.active) continue;
        if (t > windowEnd) break;
        const diffMs = (note.time - elapsedAtPress) * 1000;
        const absDist = Math.abs(diffMs);
        if (absDist < bestDist) {
          bestDist = absDist;
          lastTimeDist = diffMs;
          closest = note;
        }
      }

      if (closest && bestDist < Infinity) {
        const judg = getJudgmentFromTime(Math.abs(lastTimeDist));
        (closest as GameNote).hit = true;
        if (closest.type === 'hold' && closest.endTime) {
          closest.holding = true;
          closest.holdResolved = false;
          closest.earlyReleased = !pressedLanesRef.current[input.lane];
          activeHoldsRef.current.push(closest);
        } else {
          remainingNotesRef.current--;
          const failedHit = judg === 'meh' || judg === 'bad' || judg === 'veryBad';
          closest.y = GAME_CONFIG.hitZoneY;
          missAnimRef.current.push({ note: { ...closest }, startTime: Date.now(), failed: failedHit });
        }
        triggerEvents(closest.hitEvents, elapsedAtPress);
        laneFlashRef.current = [...laneFlashRef.current];
        laneFlashRef.current[input.lane] = Date.now();

        if (pressEffectRef.current) {
          pressEffectRef.current.push({ lane: input.lane, time: Date.now() });
        }

        if (judg === 'perfect' && gfxAllows('graphics_particles')) {
          const playfieldWidth = 640;
          const laneW = playfieldWidth / 4;
          const startX = ((canvasRef.current?.width ?? 1920) - playfieldWidth) / 2;
          const cx = startX + input.lane * laneW + laneW / 2;
          const laneParticle = resolveLaneParticle(input.lane);
          const spawned = laneParticle.skin.spawnParticles(cx, GAME_CONFIG.hitZoneY, 'perfect');
          if (laneParticle.palette) {
            for (const particle of spawned) {
              particle.color = resolvePaletteColor(particle.color, laneParticle.palette);
            }
          }
          particlesRef.current.push(...spawned);
        }

        judgments.push(judg);
        hitCount++;
        if (judg !== 'miss') {
          bestJudgment = judg;
        }
      } else {
        judgments.push('miss');
        hitCount++;
      }
    });

    if (judgments.length > 0) {
      const hasHit = judgments.some(j => j !== 'miss');
      const showJudg = judgments.find(j => j !== 'miss') || 'miss';
      const isPerf = showJudg === 'perfect';

      judgmentFlashRef.current = {
        text: isPerf ? 'PERFECT' : JUDGMENT_LABELS[showJudg],
        color: isPerf ? '#68cfff' : JUDGMENT_COLORS[showJudg],
        time: Date.now(),
        lane: inputs[0].lane,
        timeDistMs: lastTimeDist,
      };

      if (hitCount >= 2 && CHORD_NAMES[hitCount]) {
        chordFlashRef.current = { name: CHORD_NAMES[hitCount], time: Date.now() };
      }

      if (!hasHit) {
        try { createMissSound(useAppStore.getState().sfxVol); } catch {}
      } else if (useAppStore.getState().hitSound) {
        try { playHitSound(useAppStore.getState().sfxVol); } catch {}
      }

      registerHitGroup(judgments, hitCount);
    }
  }, [registerHitGroup, canvasRef, getElapsed, triggerEvents, resolveLaneParticle]);

  const handleInput = useCallback((lane: number) => {
    if (!isPlayingRef.current || isPausedRef.current || isGameOverRef.current) return;
    pressedLanesRef.current[lane] = true;
    inputBufferRef.current.push({ lane, timestamp: Date.now() });
    setTimeout(processInputBuffer, GAME_CONFIG.inputBufferMs);
  }, [processInputBuffer]);

  const handleRelease = useCallback((lane: number) => {
    pressedLanesRef.current[lane] = false;
    if (!isPlayingRef.current || isGameOverRef.current) return;
    const elapsed = getElapsed();
    for (const hold of activeHoldsRef.current) {
      if (!hold.holding || hold.holdResolved || hold.lane !== lane) continue;
      const end = hold.endTime ?? hold.time;
      if (elapsed < end - HOLD_RELEASE_GRACE) hold.earlyReleased = true;
    }
  }, [getElapsed]);

  const togglePause = useCallback(() => {
    setGameState(prev => {
      if (!isPlayingRef.current) return prev;
      const nowPaused = !prev.isPaused;
      isPausedRef.current = nowPaused;
      if (nowPaused) {
        pauseCountRef.current += 1;
        if (audioRef.current) audioRef.current.pause();
        pausedTimeRef.current = Date.now();
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      } else {
        if (audioRef.current) audioRef.current.play().catch(e => console.warn('Audio play failed:', e));
        totalPausedRef.current += Date.now() - pausedTimeRef.current;
        animationFrameRef.current = requestAnimationFrame(draw);
      }
      return { ...prev, isPaused: nowPaused };
    });
  }, [draw]);

  const setShowHitZones = useCallback((show: boolean) => {
    showHitZonesRef.current = show;
  }, []);

  const setShowEarlyLate = useCallback((show: boolean) => {
    showEarlyLateRef.current = show;
  }, []);

  const startGame = useCallback((notes: GameNote[]) => {
    isPlayingRef.current = true;
    isPausedRef.current = false;
    allNotesPassedAtRef.current = null;
    if (canvasRef.current) canvasRef.current.style.filter = '';
    isGameOverRef.current = false;
    lastTimeRemainingRef.current = -1;
    allNotesPassedAtRef.current = null;
    beatStartAtRef.current = performance.now();

    if (audioRef.current) {
      const a = audioRef.current;
      a.currentTime = 0;
      a.playbackRate = Math.max(0.5, Math.min(2, Number(levelConfig?.trackSpeed) || 1));
      cancelPendingAudioPlay();
      const tryPlay = () => {
        // Nunca reproducir si la partida ya terminó/paró: un play() tardío
        // (canplay del CDN lento) sonaría detrás de la pantalla de resultados.
        if (!isPlayingRef.current || isGameOverRef.current) return;
        a.play().catch((e) => console.error('Error playing audio:', e));
      };
      // Si el audio aún no tiene datos decodificables, esperar a `canplay`
      // (max ~6s) y reintentar. Sin esto, si el .ogg tarda en cargar (CDN lento
      // o fallback), el play() falla y el charteo no avanza (currentTime=0).
      // El retry queda registrado para cancelarlo en stopGame si la partida
      // termina antes (ver cancelPendingAudioPlay).
      if (a.readyState >= 3) {
        tryPlay();
      } else {
        const onCan = () => { audioCanPlayHandlerRef.current = null; a.removeEventListener('canplay', onCan); tryPlay(); };
        audioCanPlayHandlerRef.current = onCan;
        a.addEventListener('canplay', onCan);
        audioRetryTimerRef.current = window.setTimeout(() => {
          audioRetryTimerRef.current = null;
          a.removeEventListener('canplay', onCan);
          audioCanPlayHandlerRef.current = null;
          tryPlay();
        }, 6000);
      }
    }

    const sortedNotes = [...notes].sort((a, b) => a.time - b.time);
    notesRef.current = sortedNotes;
    totalNotesRef.current = sortedNotes.length;
    remainingNotesRef.current = sortedNotes.length;
    nextScanIdxRef.current = 0;
    scanStartIdxRef.current = 0;
    drawStartIdxRef.current = 0;
    notesByLaneRef.current = [[], [], [], []];
    for (const n of sortedNotes) {
      if (n.lane >= 0 && n.lane < 4) notesByLaneRef.current[n.lane].push(n);
    }
    lanePtrRef.current = [0, 0, 0, 0];
    startTimeRef.current = Date.now();
    totalPausedRef.current = 0;
    inputBufferRef.current = [];
    pressedLanesRef.current = [false, false, false, false];
    activeHoldsRef.current = [];
    kpsWindowRef.current = [];
    laneFlashRef.current = [0, 0, 0, 0];
    chordFlashRef.current = null;
    judgmentFlashRef.current = null;
    pressEffectRef.current = [];
    particlesRef.current = [];
    missAnimRef.current = [];
    pauseCountRef.current = 0;
    hitStreakRef.current = 0;
    failStreakRef.current = 0;
    lastHudKeyRef.current = '';
    elementImagesRef.current.clear();
    notesHitRef.current = 0;
    notesPctRef.current = 0;
    resetEvents();
    const arrowSkin = getArrowSkin(selectedArrowSkinRef.current);
    currentSkinRef.current = arrowSkin;
    trailSkinRef.current = getArrowTrailSkin(arrowSkin);
    particleSkinRef.current = ensureParticleSkin(getParticleSkin(selectedParticleSkinRef.current));
    const trackDuration = audioDurationRef.current > 0 ? audioDurationRef.current : (levelConfig?.durationSec ?? 0);
    setGameState({
      isPlaying: true, isPaused: false, isGameOver: false,
      score: 0, maxPotentialScore: calculateMaxPotentialScore(notes),
      combo: 0, maxCombo: 0,
      accuracy: 100, kps: 0, mistakes: 0, progress: 0, notesHit: 0, totalNotes: notes.length,
      timeRemaining: trackDuration,
      life: 100, deaths: 0, trackDuration,
      hits: { perfect: 0, great: 0, good: 0, meh: 0, bad: 0, veryBad: 0, miss: 0 },
    });
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = requestAnimationFrame(draw);
  }, [draw, resetEvents, levelConfig?.durationSec]);

  const stopGame = useCallback(() => {
    isPlayingRef.current = false;
    isPausedRef.current = false;
    isGameOverRef.current = false;
    pressedLanesRef.current = [false, false, false, false];
    activeHoldsRef.current = [];
    // Cancela el retry pendiente de play() (canplay/timeout): si no, la música
    // del nivel se reanuda sola unos segundos después de perder/ganar.
    cancelPendingAudioPlay();
    if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
    }
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    // Clear the canvas
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.style.filter = '';
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    allNotesPassedAtRef.current = null;
    backgroundImagesRef.current.clear();
    backgroundCacheRef.current.clear();
    elementImagesRef.current.clear();
    lastHudKeyRef.current = '';
    if (typeof document !== 'undefined') {
      document.querySelectorAll<HTMLElement>('[data-play-hud]').forEach((node) => {
        node.style.transform = '';
        node.style.opacity = '';
        node.style.filter = '';
        node.style.visibility = '';
      });
    }
    setGameState(prev => ({ ...prev, isPlaying: false, isPaused: false, isGameOver: false }));
  }, [canvasRef, cancelPendingAudioPlay]);

  const setArrowSkin = useCallback((id: ArrowSkinId) => {
    selectedArrowSkinRef.current = id;
    currentSkinRef.current = getArrowSkin(id);
    trailSkinRef.current = getArrowTrailSkin(currentSkinRef.current);
  }, []);

  const setSkinLoadout = useCallback((loadout: SkinLoadout, palettes: SkinPalette[]) => {
    loadoutRef.current = loadout;
    palettesRef.current = palettes;
  }, []);

  const setParticleSkin = useCallback((id: string) => {
    selectedParticleSkinRef.current = id;
  }, []);

  const setScrollSpeed = useCallback((speed: number) => {
    scrollSpeedRef.current = Math.max(100, Math.min(1200, speed));
  }, []);

  const setInvincible = useCallback((value: boolean) => {
    invincibleRef.current = value;
  }, []);

  const setDebugScore = useCallback((value: number) => {
    const next = Math.max(0, Math.floor(value));
    gameStateRef.current = { ...gameStateRef.current, score: next };
    setGameState(prev => ({ ...prev, score: next }));
  }, []);

  const setAudioOffset = useCallback((offsetMs: number) => {
    audioOffsetRef.current = Math.max(-500, Math.min(500, offsetMs));
  }, []);

  const setMsPrecision = useCallback((show: boolean) => {
    msPrecisionRef.current = show;
  }, []);

  return { gameState, startGame, stopGame, togglePause, handleInput, handleRelease, setShowHitZones, setShowEarlyLate, setMsPrecision, setArrowSkin, setSkinLoadout, setParticleSkin, setScrollSpeed, setAudioOffset, setInvincible, setDebugScore };
};
