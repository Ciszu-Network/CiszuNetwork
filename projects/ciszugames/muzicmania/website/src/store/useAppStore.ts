import { create } from 'zustand';
import { createTrackAudio } from '@/utils/musicAssets';
import { TRACKS_DATA } from '@/data/tracks';

type NavigationState = false | 'navigating' | 'refreshing';
export type SidebarView = 'main' | 'lang';

interface AppState {
  isMusicPlaying: boolean;
  currentTrack: string | null;
  isNavigating: NavigationState;
  isMenuOpen: boolean;
  sidebarView: SidebarView;
  darkMode: boolean;
  lang: string;
  // Audio Global
  audioInstance: HTMLAudioElement | null;
  audioSource: MediaElementAudioSourceNode | null;
  analyser: AnalyserNode | null;
  audioContext: AudioContext | null;
  isAudioInitialized: boolean;
  audioInfo: { name: string; artist: string } | null;
  musicVol: number;
  sfxVol: number;
  hitSound: boolean;
  
  toggleMusic: () => void;
  setTrack: (track: string) => void;
  setIsNavigating: (val: NavigationState) => void;
  setIsMenuOpen: (val: boolean) => void;
  setSidebarView: (val: SidebarView) => void;
  setDarkMode: (val: boolean) => void;
  setLang: (val: string) => void;
  user: { 
    id: string; 
    email: string; 
    username: string; 
    display_name: string; 
    avatar_url?: string;
    role?: string;
  } | null;
  setUser: (user: any | null) => void;
  premium: {
    hasPremium: boolean;
    plan: string;
    source: string;
    trialActive?: boolean;
    trialAvailable?: boolean;
    paidActive?: boolean;
    betaActive?: boolean;
  } | null;
  setPremium: (premium: any | null) => void;

  // Actions
  initializeAudio: (trackId?: string) => void;
  playGlobalMusic: (trackId?: string) => void;
  pauseGlobalMusic: () => void;
  setMusicVol: (val: number) => void;
  setSfxVol: (val: number) => void;
  setHitSound: (val: boolean) => void;
  syncGlobalVolume: () => void;
  
  hasAcceptedCookies: boolean;
  setHasAcceptedCookies: (val: boolean) => void;
  
  isCloudflareVerified: boolean;
  setIsCloudflareVerified: (val: boolean) => void;

  isHydrated: boolean;
  setIsHydrated: (val: boolean) => void;
}

/** Duración de los fundidos de la música de fondo (ms). */
const FADE_IN_MS = 900;
const FADE_OUT_MS = 650;

type FadeControl = { cancel: () => void };
const activeFades = new WeakMap<HTMLAudioElement, FadeControl>();

function targetVolume(value: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 1;
  return Math.max(0, Math.min(1, numeric / 100));
}

function cancelFade(audio: HTMLAudioElement | null | undefined): void {
  if (!audio) return;
  const active = activeFades.get(audio);
  if (active) {
    active.cancel();
    activeFades.delete(audio);
  }
}

function fadeAudio(
  audio: HTMLAudioElement,
  target: number,
  durationMs: number,
  onDone?: () => void,
): void {
  cancelFade(audio);
  const clamped = Math.max(0, Math.min(1, Number.isFinite(target) ? target : 1));
  const start = Math.max(0, Math.min(1, Number.isFinite(audio.volume) ? audio.volume : 0));
  if (
    durationMs <= 0 ||
    typeof window === 'undefined' ||
    typeof window.requestAnimationFrame !== 'function'
  ) {
    try { audio.volume = clamped; } catch { /* noop */ }
    onDone?.();
    return;
  }
  const startedAt = performance.now();
  let raf = 0;
  let cancelled = false;
  const step = (now: number) => {
    if (cancelled) return;
    const progress = Math.min(1, Math.max(0, (now - startedAt) / durationMs));
    const eased = progress * progress * (3 - 2 * progress);
    try { audio.volume = Math.max(0, Math.min(1, start + (clamped - start) * eased)); } catch { /* noop */ }
    if (progress < 1) {
      raf = window.requestAnimationFrame(step);
    } else {
      activeFades.delete(audio);
      onDone?.();
    }
  };
  raf = window.requestAnimationFrame(step);
  activeFades.set(audio, {
    cancel: () => {
      cancelled = true;
      window.cancelAnimationFrame(raf);
    },
  });
}

/**
 * Global Zustand Store para MuzicMania.
 * Gestionará estados vitales sin prop-drilling.
 */
export const useAppStore = create<AppState>((set: any, get: any) => ({
  isMusicPlaying: false,
  currentTrack: 'cyber_beat',
  isNavigating: false,
  isMenuOpen: false,
  sidebarView: 'main',
  darkMode: true,
  lang: 'es-latam',
  user: null,
  premium: null,
  audioInstance: null,
  audioSource: null,
  analyser: null,
  audioContext: null,
  isAudioInitialized: false,
  audioInfo: { name: "Cyber Beat", artist: "MuzicMania" },
  musicVol: typeof window !== 'undefined' ? Number(localStorage.getItem('audio_music_vol')) || 100 : 100,
  sfxVol: typeof window !== 'undefined' ? Number(localStorage.getItem('audio_sfx_vol')) || 100 : 100,
  hitSound: typeof window !== 'undefined' ? localStorage.getItem('audio_hit_sound') === 'true' : false,
  hasAcceptedCookies: false,
  isCloudflareVerified: false,
  isHydrated: false,

  setIsHydrated: (val: boolean) => set({ isHydrated: val }),
  setIsCloudflareVerified: (val: boolean) => set({ isCloudflareVerified: val }),
  setHasAcceptedCookies: (val: boolean) => set({ hasAcceptedCookies: val }),
  setUser: (user: any) => set({ user }),
  setPremium: (premium: any) => set({ premium }),
  toggleMusic: () => {
    const { isMusicPlaying, playGlobalMusic, pauseGlobalMusic } = get();
    if (isMusicPlaying) pauseGlobalMusic();
    else playGlobalMusic();
  },
  setTrack: (track: string) => set({ currentTrack: track }),
  setIsNavigating: (val: NavigationState) => set({ isNavigating: val }),
  setIsMenuOpen: (val: boolean) => set({ isMenuOpen: val }),
  setSidebarView: (val: SidebarView) => set({ sidebarView: val }),
  setDarkMode: (val: boolean) => {
    set({ darkMode: val });
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('light', !val);
    }
  },
  setLang: (val: string) => set({ lang: val }),

  initializeAudio: (trackId?: string) => {
    if (get().isAudioInitialized || typeof window === 'undefined') return;
    const target = trackId || get().currentTrack || 'cyber_beat';
    const info = TRACKS_DATA.find((track) => track.id === target);

    // Audio global con FALLBACK: CDN primero, public/music si falla.
    // crossOrigin 'anonymous': se enruta por Web Audio para el visualizador.
    const { audio } = createTrackAudio(target, {
      volume: 0,
      loop: true,
      preload: 'auto',
      crossOrigin: 'anonymous',
    });

    let sourceNode: MediaElementAudioSourceNode | null = null;
    const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContext) {
      const ctx = new AudioContext();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      sourceNode = source;
      set({ analyser, audioContext: ctx, audioSource: sourceNode });
    }

    set({
      audioInstance: audio,
      isAudioInitialized: true,
      currentTrack: target,
      audioInfo: { name: info?.name ?? 'MuzicMania', artist: info?.artist ?? 'CiszukoAntony' },
    });
  },

  playGlobalMusic: (trackId?: string) => {
    let state = get();
    const target = trackId || state.currentTrack || 'cyber_beat';

    if (!state.isAudioInitialized) {
      state.initializeAudio(target);
      state = get();
    } else if (state.currentTrack !== target) {
      // Cambio de pista con crossfade suave: la anterior baja poco a poco y
      // la nueva entra desde 0 (nunca aparece de golpe).
      const oldAudio = state.audioInstance;
      const oldSource = state.audioSource;
      if (oldAudio) {
        // Evita que una pausa pendiente deje sonando la pista anterior.
        fadeAudio(oldAudio, 0, FADE_OUT_MS, () => {
          try { oldAudio.pause(); } catch { /* noop */ }
          try { oldAudio.src = ''; } catch { /* noop */ }
          try { oldSource?.disconnect(); } catch { /* noop */ }
        });
      }

      const { audio } = createTrackAudio(target, {
        volume: 0,
        loop: true,
        preload: 'auto',
        crossOrigin: 'anonymous',
      });
      let sourceNode: MediaElementAudioSourceNode | null = null;
      if (state.audioContext) {
        try {
          const newSource = state.audioContext.createMediaElementSource(audio);
          if (state.analyser) newSource.connect(state.analyser);
          else newSource.connect(state.audioContext.destination);
          sourceNode = newSource;
        } catch {
          sourceNode = null;
        }
      }
      const info = TRACKS_DATA.find((track) => track.id === target);
      set({
        audioInstance: audio,
        audioSource: sourceNode,
        currentTrack: target,
        audioInfo: { name: info?.name ?? 'MuzicMania', artist: info?.artist ?? 'CiszukoAntony' },
      });
      state = get();
    }

    if (state.audioContext && state.audioContext.state === 'suspended') {
      void state.audioContext.resume();
    }

    const audio = state.audioInstance;
    if (!audio) return;
    const targetVol = targetVolume(get().musicVol);

    if (!audio.paused && !audio.ended) {
      set({ isMusicPlaying: true });
      // Si venía de un fade-out cancelado, vuelve a subir suavemente.
      if (audio.volume < targetVol - 0.01) fadeAudio(audio, targetVol, FADE_IN_MS);
      else cancelFade(audio);
      return;
    }

    const tryPlay = () => {
      if (get().audioInstance !== audio) return;
      cancelFade(audio);
      try { audio.volume = 0; } catch { /* noop */ }
      audio.play().then(() => {
        if (get().audioInstance !== audio) return;
        set({ isMusicPlaying: true });
        fadeAudio(audio, targetVolume(get().musicVol), FADE_IN_MS);
      }).catch(() => {
        console.log('Autoplay blocked or audio error');
        if (get().audioInstance === audio) set({ isMusicPlaying: false });
      });
    };
    if (audio.readyState >= 3) {
      tryPlay();
    } else {
      const onCan = () => { audio.removeEventListener('canplay', onCan); tryPlay(); };
      audio.addEventListener('canplay', onCan);
      window.setTimeout(() => { audio.removeEventListener('canplay', onCan); tryPlay(); }, 6000);
    }
  },

  pauseGlobalMusic: () => {
    const { audioInstance } = get();
    if (!audioInstance) {
      set({ isMusicPlaying: false });
      return;
    }
    set({ isMusicPlaying: false });
    fadeAudio(audioInstance, 0, FADE_OUT_MS, () => {
      if (get().audioInstance !== audioInstance || get().isMusicPlaying) return;
      try { audioInstance.pause(); } catch { /* noop */ }
    });
  },

  setMusicVol: (val: number) => {
    if (typeof window !== 'undefined') localStorage.setItem('audio_music_vol', String(val));
    set({ musicVol: val });
    const { audioInstance, isMusicPlaying } = get();
    if (audioInstance) {
      const target = targetVolume(val);
      if (isMusicPlaying) fadeAudio(audioInstance, target, 160);
      else if (!activeFades.has(audioInstance)) audioInstance.volume = target;
    }
  },

  setSfxVol: (val: number) => {
    if (typeof window !== 'undefined') localStorage.setItem('audio_sfx_vol', String(val));
    set({ sfxVol: val });
  },
  setHitSound: (val: boolean) => {
    if (typeof window !== 'undefined') localStorage.setItem('audio_hit_sound', String(val));
    set({ hitSound: val });
  },

  syncGlobalVolume: () => {
    const { audioInstance, musicVol, isMusicPlaying } = get();
    if (!audioInstance) return;
    const target = targetVolume(musicVol);
    if (isMusicPlaying) fadeAudio(audioInstance, target, 120);
    else if (!activeFades.has(audioInstance)) audioInstance.volume = target;
  },
}));
