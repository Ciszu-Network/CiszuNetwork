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
      volume: (get().musicVol || 100) / 100,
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
      // Cambio de pista sobre el mismo AudioContext/analyser: pausar y desconectar
      // la fuente anterior, crear el nuevo audio con fallback y reconectar.
      const oldAudio = state.audioInstance;
      if (oldAudio) {
        try { oldAudio.pause(); } catch { /* noop */ }
        oldAudio.src = '';
      }
      try { state.audioSource?.disconnect(); } catch { /* noop */ }

      const { audio } = createTrackAudio(target, {
        volume: (state.musicVol || 100) / 100,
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
    if (!audio.paused && !audio.ended) {
      set({ isMusicPlaying: true });
      return;
    }
    const tryPlay = () => {
      if (get().audioInstance !== audio) return;
      audio.play().then(() => {
        set({ isMusicPlaying: true });
      }).catch(() => {
        console.log('Autoplay blocked or audio error');
        set({ isMusicPlaying: false });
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
    if (audioInstance) {
      audioInstance.pause();
      set({ isMusicPlaying: false });
    }
  },

  setMusicVol: (val: number) => {
    if (typeof window !== 'undefined') localStorage.setItem('audio_music_vol', String(val));
    set({ musicVol: val });
    const { audioInstance } = get();
    if (audioInstance) audioInstance.volume = val / 100;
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
    const { audioInstance, musicVol } = get();
    if (audioInstance) audioInstance.volume = (musicVol || 100) / 100;
  }
}));
