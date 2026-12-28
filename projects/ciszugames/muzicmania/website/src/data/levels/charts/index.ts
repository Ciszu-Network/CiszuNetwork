// Generado por tools/music-ai/rechart-official.js — charts oficiales por complejidad.
import oled_darkness_easy from './oled_darkness/easy.json';
import oled_darkness_normal from './oled_darkness/normal.json';
import oled_darkness_hard from './oled_darkness/hard.json';
import neon_dreams_easy from './neon_dreams/easy.json';
import neon_dreams_normal from './neon_dreams/normal.json';
import neon_dreams_hard from './neon_dreams/hard.json';
import digital_soul_easy from './digital_soul/easy.json';
import digital_soul_normal from './digital_soul/normal.json';
import digital_soul_hard from './digital_soul/hard.json';
import cyber_beat_easy from './cyber_beat/easy.json';
import cyber_beat_normal from './cyber_beat/normal.json';
import cyber_beat_hard from './cyber_beat/hard.json';
import prism_overture_easy from './prism_overture/easy.json';
import prism_overture_normal from './prism_overture/normal.json';
import prism_overture_hard from './prism_overture/hard.json';
import solar_cadence_easy from './solar_cadence/easy.json';
import solar_cadence_normal from './solar_cadence/normal.json';
import solar_cadence_hard from './solar_cadence/hard.json';
import echo_chamber_easy from './echo_chamber/easy.json';
import echo_chamber_normal from './echo_chamber/normal.json';
import echo_chamber_hard from './echo_chamber/hard.json';
import rival_frequency_easy from './rival_frequency/easy.json';
import rival_frequency_normal from './rival_frequency/normal.json';
import rival_frequency_hard from './rival_frequency/hard.json';
import forge_of_beats_easy from './forge_of_beats/easy.json';
import forge_of_beats_normal from './forge_of_beats/normal.json';
import forge_of_beats_hard from './forge_of_beats/hard.json';
import bazaar_pulse_easy from './bazaar_pulse/easy.json';
import bazaar_pulse_normal from './bazaar_pulse/normal.json';
import bazaar_pulse_hard from './bazaar_pulse/hard.json';
import starfall_stage_easy from './starfall_stage/easy.json';
import starfall_stage_normal from './starfall_stage/normal.json';
import starfall_stage_hard from './starfall_stage/hard.json';
import story_lantern_easy from './story_lantern/easy.json';
import story_lantern_normal from './story_lantern/normal.json';
import story_lantern_hard from './story_lantern/hard.json';
import glass_pause_easy from './glass_pause/easy.json';
import glass_pause_normal from './glass_pause/normal.json';
import glass_pause_hard from './glass_pause/hard.json';
import tuning_lantern_easy from './tuning_lantern/easy.json';
import tuning_lantern_normal from './tuning_lantern/normal.json';
import tuning_lantern_hard from './tuning_lantern/hard.json';
import victory_horizon_easy from './victory_horizon/easy.json';
import victory_horizon_normal from './victory_horizon/normal.json';
import victory_horizon_hard from './victory_horizon/hard.json';
import silent_combo_easy from './silent_combo/easy.json';
import silent_combo_normal from './silent_combo/normal.json';
import silent_combo_hard from './silent_combo/hard.json';

export type ChartComplexity = 'easy' | 'normal' | 'hard';
export const CHART_COMPLEXITIES: Array<{ id: ChartComplexity; label: string; short: string }> = [
  { id: 'easy', label: 'Fácil', short: 'FÁCIL' },
  { id: 'normal', label: 'Normal', short: 'NORMAL' },
  { id: 'hard', label: 'Difícil', short: 'DIFÍCIL' },
];
export const OFFICIAL_CHARTS: Record<string, { easy: any; normal: any; hard: any }> = {
  'oled_darkness': { easy: oled_darkness_easy as any, normal: oled_darkness_normal as any, hard: oled_darkness_hard as any },
  'neon_dreams': { easy: neon_dreams_easy as any, normal: neon_dreams_normal as any, hard: neon_dreams_hard as any },
  'digital_soul': { easy: digital_soul_easy as any, normal: digital_soul_normal as any, hard: digital_soul_hard as any },
  'cyber_beat': { easy: cyber_beat_easy as any, normal: cyber_beat_normal as any, hard: cyber_beat_hard as any },
  'prism_overture': { easy: prism_overture_easy as any, normal: prism_overture_normal as any, hard: prism_overture_hard as any },
  'solar_cadence': { easy: solar_cadence_easy as any, normal: solar_cadence_normal as any, hard: solar_cadence_hard as any },
  'echo_chamber': { easy: echo_chamber_easy as any, normal: echo_chamber_normal as any, hard: echo_chamber_hard as any },
  'rival_frequency': { easy: rival_frequency_easy as any, normal: rival_frequency_normal as any, hard: rival_frequency_hard as any },
  'forge_of_beats': { easy: forge_of_beats_easy as any, normal: forge_of_beats_normal as any, hard: forge_of_beats_hard as any },
  'bazaar_pulse': { easy: bazaar_pulse_easy as any, normal: bazaar_pulse_normal as any, hard: bazaar_pulse_hard as any },
  'starfall_stage': { easy: starfall_stage_easy as any, normal: starfall_stage_normal as any, hard: starfall_stage_hard as any },
  'story_lantern': { easy: story_lantern_easy as any, normal: story_lantern_normal as any, hard: story_lantern_hard as any },
  'glass_pause': { easy: glass_pause_easy as any, normal: glass_pause_normal as any, hard: glass_pause_hard as any },
  'tuning_lantern': { easy: tuning_lantern_easy as any, normal: tuning_lantern_normal as any, hard: tuning_lantern_hard as any },
  'victory_horizon': { easy: victory_horizon_easy as any, normal: victory_horizon_normal as any, hard: victory_horizon_hard as any },
  'silent_combo': { easy: silent_combo_easy as any, normal: silent_combo_normal as any, hard: silent_combo_hard as any },
};
