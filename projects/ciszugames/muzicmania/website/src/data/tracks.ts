import { assetResolver } from '@ciszunetwork/cdn';

export interface Track {
  id: string;
  name: string;
  artist: string;
  album: string;
  duration: string;
  duration_sec: number;
  bpm: number;
  difficulty: 'Easy' | 'Normal' | 'Hard' | 'Convert' | 'Expert' | 'Unclassified';
  stars: number;
  plays: number;
  downloads: number;
  likes: number;
  colorKey: 'cyan' | 'purple' | 'pink' | 'blue' | 'green' | 'orange';
  bgColor: string;
  hexColor: string;
  hexColor2: string;
  grad: string;
  url: string;
  cover_url?: string;
  disc_url?: string;
  speed?: number;
  on_soundcloud: boolean;
  description: string;
  copyright: string;
  release_date: string;
  icon?: string;
  global_record_score?: number;
  global_record_user?: string;
}

export const TRACK_COLOR_MAP: Record<string, { border: string; bg: string; text: string; shadow: string; glow: string }> = {
  cyan:   { border: 'border-neon-cyan',   bg: 'bg-neon-cyan/10',   text: 'text-neon-cyan',   shadow: 'shadow-neon-cyan',   glow: 'drop-shadow-neon-cyan' },
  purple: { border: 'border-neon-purple', bg: 'bg-neon-purple/10', text: 'text-neon-purple', shadow: 'shadow-neon-purple', glow: 'drop-shadow-neon-purple' },
  pink:   { border: 'border-neon-pink',   bg: 'bg-neon-pink/10',   text: 'text-neon-pink',   shadow: 'shadow-neon-pink',   glow: 'drop-shadow-neon-pink' },
  blue:   { border: 'border-neon-blue',   bg: 'bg-neon-blue/10',   text: 'text-neon-blue',   shadow: 'shadow-neon-blue',   glow: 'drop-shadow-neon-blue' },
  green:  { border: 'border-neon-green',  bg: 'bg-neon-green/10',  text: 'text-neon-green',  shadow: 'shadow-neon-green',  glow: 'drop-shadow-neon-green' },
  orange: { border: 'border-neon-orange', bg: 'bg-neon-orange/10', text: 'text-neon-orange', shadow: 'shadow-neon-orange', glow: 'drop-shadow-neon-orange' },
};

export function getStarColor(stars: number): string {
  if (stars <= 4)  return '#00ff88';
  if (stars <= 8)  return '#ffd900';
  if (stars <= 13) return '#ff6600';
  return '#ff2244';
}

export const TRACKS_DATA: Track[] = [
  { id: 'oled_darkness', name: 'OLED Darkness', artist: 'CiszukoAntony', album: 'Genesis Neon', duration: '3:33', duration_sec: 213, bpm: 110, difficulty: 'Easy', stars: 2, plays: 750, downloads: 120, likes: 0, colorKey: 'blue', bgColor: '#000a1a', hexColor: '#59b4ff', hexColor2: '#68cfff', grad: 'from-neon-blue to-neon-cyan',     url: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/oled_darkness/oled_darkness.ogg'), description: 'Texturas atmosféricas y líneas de bajo profundas.', copyright: '© 2026 CiszukoAntony Music', release_date: '2026-01-25', icon: 'zap', global_record_score: 1250000, global_record_user: 'CiszuMaster', on_soundcloud: false },
  { id: 'neon_dreams', name: 'Neon Dreams', artist: 'CiszukoAntony', album: 'Genesis Neon', duration: '4:30', duration_sec: 270, bpm: 124, difficulty: 'Normal', stars: 5, plays: 1250, downloads: 450, likes: 0, colorKey: 'cyan', bgColor: '#00101a', hexColor: '#68cfff', hexColor2: '#4800ff', grad: 'from-neon-blue to-neon-purple',     url: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/neon_dreams/neon_dreams.ogg'), description: 'Una odisea synthwave profunda a través de una metrópolis digital.', copyright: '© 2026 CiszukoAntony Music', release_date: '2026-01-10', icon: 'music', global_record_score: 2450000, global_record_user: 'NeonRider', on_soundcloud: false },
  { id: 'digital_soul', name: 'Digital Soul', artist: 'CiszukoAntony', album: 'Genesis Neon', duration: '2:35', duration_sec: 155, bpm: 128, difficulty: 'Hard', stars: 12, plays: 980, downloads: 320, likes: 0, colorKey: 'purple', bgColor: '#0a0018', hexColor: '#b400ff', hexColor2: '#ff33cc', grad: 'from-neon-purple to-neon-pink',     url: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/digital_soul/digital_soul.ogg'), description: 'El corazón pulsante de la máquina. Melódico y emocional.', copyright: '© 2026 CiszukoAntony Music', release_date: '2026-01-15', icon: 'disc', global_record_score: 3100000, global_record_user: 'DigiGod', on_soundcloud: false },
  { id: 'cyber_beat', name: 'Cyber Beat', artist: 'CiszukoAntony', album: 'Genesis Neon', duration: '2:19', duration_sec: 139, bpm: 140, difficulty: 'Expert', stars: 18, plays: 2500, downloads: 890, likes: 0, colorKey: 'pink', bgColor: '#1a0010', hexColor: '#ff33cc', hexColor2: '#59b4ff', grad: 'from-neon-pink to-neon-blue',     url: assetResolver.resolve('projects/muzicmania/content/music/albums/genesis_neon/cyber_beat/cyber_beat.ogg'), description: 'Energía rítmica de alta precisión para máxima concentración.', copyright: '© 2026 CiszukoAntony Music', release_date: '2026-01-20', icon: 'terminal', global_record_score: 4500000, global_record_user: 'CyberPhantom', on_soundcloud: false },
  { id: 'prism_overture', name: "Prism Overture", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '1:09', duration_sec: 69, bpm: 112, difficulty: 'Normal', stars: 5, plays: 0, downloads: 0, likes: 0, colorKey: 'cyan', bgColor: '#05021a', hexColor: '#00e5ff', hexColor2: '#a855f7', grad: 'from-cyan-400 to-fuchsia-500', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/prism_overture/prism_overture.ogg'), description: "Obertura prismática del menú: arpegios luminosos y un tema heroico para abrir MuzicMania.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'music', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'solar_cadence', name: "Solar Cadence", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '1:01', duration_sec: 61, bpm: 126, difficulty: 'Normal', stars: 6, plays: 0, downloads: 0, likes: 0, colorKey: 'orange', bgColor: '#1a0b04', hexColor: '#ffd166', hexColor2: '#ff7b00', grad: 'from-amber-400 to-pink-500', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/solar_cadence/solar_cadence.ogg'), description: "Cadencia solar enérgica para elegir tu siguiente Melodevyl en solitario.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'zap', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'echo_chamber', name: "Echo Chamber", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '1:05', duration_sec: 65, bpm: 118, difficulty: 'Easy', stars: 3, plays: 0, downloads: 0, likes: 0, colorKey: 'green', bgColor: '#031317', hexColor: '#34d399', hexColor2: '#22d3ee', grad: 'from-emerald-400 to-indigo-500', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/echo_chamber/echo_chamber.ogg'), description: "Cámara de ecos para jugar en local: delays amplios y campanas cristalinas.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'monitor', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'rival_frequency', name: "Rival Frequency", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '1:10', duration_sec: 70, bpm: 138, difficulty: 'Hard', stars: 12, plays: 0, downloads: 0, likes: 0, colorKey: 'pink', bgColor: '#1a0414', hexColor: '#ff2e88', hexColor2: '#8b5cf6', grad: 'from-pink-500 to-violet-600', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/rival_frequency/rival_frequency.ogg'), description: "Frecuencia rival: pulso competitivo para salas 1v1, dúos y tríos.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'radio', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'forge_of_beats', name: "Forge of Beats", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '1:05', duration_sec: 65, bpm: 132, difficulty: 'Hard', stars: 13, plays: 0, downloads: 0, likes: 0, colorKey: 'green', bgColor: '#04140c', hexColor: '#10b981', hexColor2: '#84cc16', grad: 'from-emerald-500 to-lime-400', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/forge_of_beats/forge_of_beats.ogg'), description: "Yunque de ritmo para Rhythmor: percusión mecánica y arpegios de taller.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'customize', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'bazaar_pulse', name: "Bazaar Pulse", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '1:04', duration_sec: 64, bpm: 120, difficulty: 'Normal', stars: 7, plays: 0, downloads: 0, likes: 0, colorKey: 'orange', bgColor: '#1a1404', hexColor: '#facc15', hexColor2: '#f97316', grad: 'from-yellow-400 to-fuchsia-500', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/bazaar_pulse/bazaar_pulse.ogg'), description: "Pulso de bazar lleno de brillo y misterio para pasear por Twangies.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'store', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'starfall_stage', name: "Starfall Stage", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '1:04', duration_sec: 64, bpm: 134, difficulty: 'Hard', stars: 11, plays: 0, downloads: 0, likes: 0, colorKey: 'orange', bgColor: '#1a0808', hexColor: '#fb923c', hexColor2: '#ef4444', grad: 'from-orange-500 to-rose-500', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/starfall_stage/starfall_stage.ogg'), description: "Lluvia de estrellas y tambores épicos para los eventos de temporada.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'trophy', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'story_lantern', name: "Story Lantern", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '0:58', duration_sec: 58, bpm: 100, difficulty: 'Easy', stars: 2, plays: 0, downloads: 0, likes: 0, colorKey: 'blue', bgColor: '#0a0d1a', hexColor: '#94a3b8', hexColor2: '#a78bfa', grad: 'from-slate-400 to-sky-400', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/story_lantern/story_lantern.ogg'), description: "Linterna de historia: notas íntimas y texturas nocturnas para el modo narrativo.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'book', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'glass_pause', name: "Glass Pause", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '0:52', duration_sec: 52, bpm: 92, difficulty: 'Easy', stars: 1, plays: 0, downloads: 0, likes: 0, colorKey: 'cyan', bgColor: '#081226', hexColor: '#67e8f9', hexColor2: '#a5b4fc', grad: 'from-cyan-300 to-fuchsia-300', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/glass_pause/glass_pause.ogg'), description: "Cristal en suspensión: interludio sereno para cuando el jugador pausa.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'pause', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'tuning_lantern', name: "Tuning Lantern", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '0:53', duration_sec: 53, bpm: 108, difficulty: 'Normal', stars: 4, plays: 0, downloads: 0, likes: 0, colorKey: 'cyan', bgColor: '#0a1218', hexColor: '#5eead4', hexColor2: '#93c5fd', grad: 'from-teal-300 to-indigo-300', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/tuning_lantern/tuning_lantern.ogg'), description: "Linterna de ajustes: un taller cálido y claro para el menú de opciones.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'settings', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'victory_horizon', name: "Victory Horizon", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '0:59', duration_sec: 59, bpm: 130, difficulty: 'Hard', stars: 10, plays: 0, downloads: 0, likes: 0, colorKey: 'pink', bgColor: '#170a04', hexColor: '#fde047', hexColor2: '#fb7185', grad: 'from-yellow-300 to-purple-500', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/victory_horizon/victory_horizon.ogg'), description: "Horizonte de victoria: fanfarria synthwave para la pantalla de resultados.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'trophy', global_record_score: 0, global_record_user: '', on_soundcloud: false },
  { id: 'silent_combo', name: "Silent Combo", artist: 'CiszukoAntony', album: 'Prism Overture', duration: '0:53', duration_sec: 53, bpm: 146, difficulty: 'Expert', stars: 16, plays: 0, downloads: 0, likes: 0, colorKey: 'purple', bgColor: '#140207', hexColor: '#ef4444', hexColor2: '#7f1d1d', grad: 'from-red-500 to-purple-800', url: assetResolver.resolve('projects/muzicmania/content/music/albums/prism_overture/silent_combo/silent_combo.ogg'), description: "Combo silencioso: pulso oscuro y tenso para el final de una partida fallida.", copyright: '© 2026 CiszukoAntony Music', release_date: '2026-12-26', icon: 'circleX', global_record_score: 0, global_record_user: '', on_soundcloud: false },
];
