'use client';

import React from 'react';

export interface ProfileTitleDef {
  id: string;
  label: string;
  colors: string[];
  style: 'outline' | 'gradient' | 'neon' | 'gold' | 'solid' | 'rainbow';
  seasonal?: boolean;
  month?: number;
  /** Etiqueta visible de animación (algunos estilos son animados por diseño). */
  animated?: boolean;
  /** Obtenido por rango staff o racha (no se compra en tienda). */
  earned?: 'staff' | 'streak' | string;
  staffRank?: string;
  minStreak?: number;
  isDefault?: boolean;
}

/**
 * Títulos de perfil comprables en Twangies o desbloqueables en el pase/evento.
 * El usuario equipa uno a la vez; el servidor guarda su `asset_key` en
 * `profiles.equipped_title` (y `user_inventory.equipped_slot = 'title'`).
 */
const EXTRA_LABEL_TITLES: ProfileTitleDef[] = [
  { id: 'title_x_carmesi_pulso', label: 'Pulso Carmesí', colors: ["#ff8fa3","#e11d48","#7f1d1d"], style: 'gradient' },
  { id: 'title_x_coral_pulso', label: 'Pulso Coral', colors: ["#ffd6c2","#fb7185","#f97316"], style: 'gradient' },
  { id: 'title_x_ambar_pulso', label: 'Pulso Ámbar', colors: ["#fff3c4","#f59e0b","#b45309"], style: 'gradient' },
  { id: 'title_x_oro_pulso', label: 'Pulso Oro', colors: ["#fff7cc","#facc15","#a16207"], style: 'gradient' },
  { id: 'title_x_esmeralda_pulso', label: 'Pulso Esmeralda', colors: ["#d1fae5","#34d399","#047857"], style: 'gradient' },
  { id: 'title_x_turquesa_pulso', label: 'Pulso Turquesa', colors: ["#ccfbf1","#2dd4bf","#0f766e"], style: 'gradient' },
  { id: 'title_x_cian_pulso', label: 'Pulso Cian', colors: ["#cffafe","#22d3ee","#0e7490"], style: 'gradient' },
  { id: 'title_x_azul_pulso', label: 'Pulso Azul', colors: ["#dbeafe","#60a5fa","#1d4ed8"], style: 'gradient' },
  { id: 'title_x_indigo_pulso', label: 'Pulso Índigo', colors: ["#e0e7ff","#818cf8","#4338ca"], style: 'gradient' },
  { id: 'title_x_violeta_pulso', label: 'Pulso Violeta', colors: ["#ede9fe","#a855f7","#6b21a8"], style: 'gradient' },
  { id: 'title_x_magenta_pulso', label: 'Pulso Magenta', colors: ["#fae8ff","#e879f9","#a21caf"], style: 'gradient' },
  { id: 'title_x_rosa_pulso', label: 'Pulso Rosa', colors: ["#fce7f3","#f472b6","#9d174d"], style: 'gradient' },
  { id: 'title_x_blanco_pulso', label: 'Pulso Blanco', colors: ["#ffffff","#e2e8f0","#94a3b8"], style: 'gradient' },
  { id: 'title_x_obsidiana_pulso', label: 'Pulso Obsidiana', colors: ["#f4f4f5","#52525b","#18181b"], style: 'gradient' },
  { id: 'title_x_carmesi_aurora', label: 'Aurora Carmesí', colors: ["#ff8fa3","#e11d48","#7f1d1d"], style: 'outline' },
  { id: 'title_x_coral_aurora', label: 'Aurora Coral', colors: ["#ffd6c2","#fb7185","#f97316"], style: 'outline' },
  { id: 'title_x_ambar_aurora', label: 'Aurora Ámbar', colors: ["#fff3c4","#f59e0b","#b45309"], style: 'outline' },
  { id: 'title_x_oro_aurora', label: 'Aurora Oro', colors: ["#fff7cc","#facc15","#a16207"], style: 'outline' },
  { id: 'title_x_esmeralda_aurora', label: 'Aurora Esmeralda', colors: ["#d1fae5","#34d399","#047857"], style: 'outline' },
  { id: 'title_x_turquesa_aurora', label: 'Aurora Turquesa', colors: ["#ccfbf1","#2dd4bf","#0f766e"], style: 'outline' },
  { id: 'title_x_cian_aurora', label: 'Aurora Cian', colors: ["#cffafe","#22d3ee","#0e7490"], style: 'outline' },
  { id: 'title_x_azul_aurora', label: 'Aurora Azul', colors: ["#dbeafe","#60a5fa","#1d4ed8"], style: 'outline' },
  { id: 'title_x_indigo_aurora', label: 'Aurora Índigo', colors: ["#e0e7ff","#818cf8","#4338ca"], style: 'outline' },
  { id: 'title_x_violeta_aurora', label: 'Aurora Violeta', colors: ["#ede9fe","#a855f7","#6b21a8"], style: 'outline' },
  { id: 'title_x_magenta_aurora', label: 'Aurora Magenta', colors: ["#fae8ff","#e879f9","#a21caf"], style: 'outline' },
  { id: 'title_x_rosa_aurora', label: 'Aurora Rosa', colors: ["#fce7f3","#f472b6","#9d174d"], style: 'outline' },
  { id: 'title_x_blanco_aurora', label: 'Aurora Blanco', colors: ["#ffffff","#e2e8f0","#94a3b8"], style: 'outline' },
  { id: 'title_x_obsidiana_aurora', label: 'Aurora Obsidiana', colors: ["#f4f4f5","#52525b","#18181b"], style: 'outline' },
  { id: 'title_x_carmesi_neon', label: 'Neón Carmesí', colors: ["#ff8fa3","#e11d48","#7f1d1d"], style: 'neon' },
  { id: 'title_x_coral_neon', label: 'Neón Coral', colors: ["#ffd6c2","#fb7185","#f97316"], style: 'neon' },
  { id: 'title_x_ambar_neon', label: 'Neón Ámbar', colors: ["#fff3c4","#f59e0b","#b45309"], style: 'neon' },
  { id: 'title_x_oro_neon', label: 'Neón Oro', colors: ["#fff7cc","#facc15","#a16207"], style: 'neon' },
  { id: 'title_x_esmeralda_neon', label: 'Neón Esmeralda', colors: ["#d1fae5","#34d399","#047857"], style: 'neon' },
  { id: 'title_x_turquesa_neon', label: 'Neón Turquesa', colors: ["#ccfbf1","#2dd4bf","#0f766e"], style: 'neon' },
  { id: 'title_x_cian_neon', label: 'Neón Cian', colors: ["#cffafe","#22d3ee","#0e7490"], style: 'neon' },
  { id: 'title_x_azul_neon', label: 'Neón Azul', colors: ["#dbeafe","#60a5fa","#1d4ed8"], style: 'neon' },
  { id: 'title_x_indigo_neon', label: 'Neón Índigo', colors: ["#e0e7ff","#818cf8","#4338ca"], style: 'neon' },
  { id: 'title_x_violeta_neon', label: 'Neón Violeta', colors: ["#ede9fe","#a855f7","#6b21a8"], style: 'neon' },
  { id: 'title_x_magenta_neon', label: 'Neón Magenta', colors: ["#fae8ff","#e879f9","#a21caf"], style: 'neon' },
  { id: 'title_x_rosa_neon', label: 'Neón Rosa', colors: ["#fce7f3","#f472b6","#9d174d"], style: 'neon' },
  { id: 'title_x_blanco_neon', label: 'Neón Blanco', colors: ["#ffffff","#e2e8f0","#94a3b8"], style: 'neon' },
  { id: 'title_x_obsidiana_neon', label: 'Neón Obsidiana', colors: ["#f4f4f5","#52525b","#18181b"], style: 'neon' },
  { id: 'title_x_carmesi_corona', label: 'Corona Carmesí', colors: ["#ff8fa3","#e11d48","#7f1d1d"], style: 'gold' },
  { id: 'title_x_coral_corona', label: 'Corona Coral', colors: ["#ffd6c2","#fb7185","#f97316"], style: 'gold' },
  { id: 'title_x_ambar_corona', label: 'Corona Ámbar', colors: ["#fff3c4","#f59e0b","#b45309"], style: 'gold' },
  { id: 'title_x_oro_corona', label: 'Corona Oro', colors: ["#fff7cc","#facc15","#a16207"], style: 'gold' },
  { id: 'title_x_esmeralda_corona', label: 'Corona Esmeralda', colors: ["#d1fae5","#34d399","#047857"], style: 'gold' },
  { id: 'title_x_turquesa_corona', label: 'Corona Turquesa', colors: ["#ccfbf1","#2dd4bf","#0f766e"], style: 'gold' },
  { id: 'title_x_cian_corona', label: 'Corona Cian', colors: ["#cffafe","#22d3ee","#0e7490"], style: 'gold' },
  { id: 'title_x_azul_corona', label: 'Corona Azul', colors: ["#dbeafe","#60a5fa","#1d4ed8"], style: 'gold' },
];

const BASE_TITLES: ProfileTitleDef[] = [
  { id: 'title_rookie', label: 'Aprendiz del Ritmo', colors: ['#cbd5e1', '#94a3b8'], style: 'outline' },
  { id: 'title_combo_hunter', label: 'Cazador de Combos', colors: ['#67e8f9', '#0ea5e9'], style: 'gradient' },
  { id: 'title_neon_legend', label: 'Leyenda Neón', colors: ['#00f0ff', '#ff33cc'], style: 'neon' },
  { id: 'title_flow_master', label: 'Maestro del Flow', colors: ['#c084fc', '#f472b6'], style: 'gradient' },
  { id: 'title_record_breaker', label: 'Rompe Récords', colors: ['#fde047', '#f97316'], style: 'gold' },
  { id: 'title_prism_guardian', label: 'Guardián del Prisma', colors: ['#67e8f9', '#f0abfc', '#bef264'], style: 'gradient' },
  { id: 'title_crystal_soul', label: 'Alma de Cristal', colors: ['#bae6fd', '#a5b4fc'], style: 'outline' },
  { id: 'title_crimson_fury', label: 'Furia Carmesí', colors: ['#fb7185', '#e11d48'], style: 'neon' },
  { id: 'title_star_chronicler', label: 'Cronista Estelar', colors: ['#fde68a', '#818cf8'], style: 'gradient' },
  { id: 'title_melody_architect', label: 'Arquitecto de Melodías', colors: ['#34d399', '#06b6d4'], style: 'gradient' },
  { id: 'title_celestial_choreographer', label: 'Coreógrafo Celestial', colors: ['#f0abfc', '#67e8f9', '#fef08a'], style: 'neon' },
  { id: 'title_tempo_titan', label: 'Titán del Tempo', colors: ['#fb923c', '#ef4444'], style: 'gold' },
  { id: 'title_infinite_prelude', label: 'Preludio Infinito', colors: ['#818cf8', '#38bdf8'], style: 'gradient' },
  { id: 'title_digital_virtuoso', label: 'Virtuoso Digital', colors: ['#22ff88', '#00d4ff'], style: 'neon' },
  { id: 'title_beat_emperor', label: 'Emperador del Beat', colors: ['#fde047', '#a855f7', '#f43f5e'], style: 'gold' },
  { id: 'title_sonic_traveler', label: 'Viajero Sónico', colors: ['#38bdf8', '#8b5cf6'], style: 'gradient' },
  { id: 'title_midnight_echo', label: 'Eco de Medianoche', colors: ['#a5b4fc', '#64748b'], style: 'outline' },
  { id: 'title_rhythm_forger', label: 'Forjador de Ritmo', colors: ['#f97316', '#facc15'], style: 'gold' },
  { id: 'title_golden_dawn', label: 'Amanecer Dorado', colors: ['#fef08a', '#fb923c', '#f472b6'], style: 'gold' },
  { id: 'title_absolute_void', label: 'Vacío Absoluto', colors: ['#c084fc', '#7c3aed', '#e0e7ff'], style: 'neon' },
  ...EXTRA_LABEL_TITLES,
];

interface SeasonalTitleSeed {
  month: number;
  slug: string;
  colors: string[];
  a: string;
  b: string;
}

export const SEASONAL_TITLE_SEEDS: SeasonalTitleSeed[] = [
  { month: 1, slug: 'new_year', colors: ['#facc15', '#38bdf8', '#f472b6'], a: 'January Resolution', b: 'New Year Legend' },
  { month: 2, slug: 'valentine', colors: ['#fb7185', '#f472b6'], a: 'Rhythm Cupid', b: 'Eternal Love' },
  { month: 3, slug: 'spring', colors: ['#86efac', '#f9a8d4', '#fef08a'], a: 'First Bloom', b: 'Eternal Garden' },
  { month: 4, slug: 'easter', colors: ['#fde68a', '#c4b5fd'], a: 'Egg Hunter', b: 'Golden Bunny' },
  { month: 5, slug: 'flowers', colors: ['#f472b6', '#fb923c'], a: 'For You', b: 'Garden Queen' },
  { month: 6, slug: 'summer', colors: ['#38bdf8', '#fde047'], a: 'Summer King', b: 'Summer Light' },
  { month: 7, slug: 'beach', colors: ['#22d3ee', '#f9a8d4', '#fde047'], a: 'Sea Soul', b: 'Beach Treasure' },
  { month: 8, slug: 'festival', colors: ['#c084fc', '#fb923c'], a: 'Festival Soul', b: 'Headliner' },
  { month: 9, slug: 'school', colors: ['#f59e0b', '#22d3ee'], a: 'Honor Student', b: 'Master of Rhythm' },
  { month: 10, slug: 'halloween', colors: ['#fb923c', '#a855f7', '#facc15'], a: 'Trick or Treat', b: 'Night King' },
  { month: 11, slug: 'autumn', colors: ['#d97706', '#f59e0b'], a: 'November Breeze', b: 'Golden Harvest' },
  { month: 12, slug: 'christmas', colors: ['#ef4444', '#22c55e', '#fef08a'], a: 'Christmas Spirit', b: 'Christmas Legend' },
];

const SEASONAL_TITLES: ProfileTitleDef[] = SEASONAL_TITLE_SEEDS.flatMap((seed) => [
  { id: `title_${seed.slug}_a`, label: seed.a, colors: seed.colors, style: 'gradient' as const, seasonal: true, month: seed.month },
  { id: `title_${seed.slug}_b`, label: seed.b, colors: seed.colors, style: 'gold' as const, seasonal: true, month: seed.month },
]);

export const DEFAULT_LABEL_SKIN_ID = 'default';

/** Skins de nombre (label skins) por rango staff. Se otorgan al validar step-up. */
export const STAFF_LABEL_SKINS: ProfileTitleDef[] = [
  { id: 'title_staff_staff', label: 'Staff · Pulso Esmeralda', colors: ['#6ee7b7', '#10b981', '#22d3ee'], style: 'neon', earned: 'staff', staffRank: 'staff', animated: false },
  { id: 'title_staff_mod', label: 'Mod · Guardián Carmesí', colors: ['#fde68a', '#fb923c', '#ef4444'], style: 'gradient', earned: 'staff', staffRank: 'mod', animated: false },
  { id: 'title_staff_admin', label: 'Admin · Corona Cósmica', colors: ['#f0abfc', '#a855f7', '#22d3ee'], style: 'gradient', earned: 'staff', staffRank: 'admin', animated: true },
  { id: 'title_staff_owner', label: 'Owner · Arcoíris', colors: ['#ff0040', '#ff8c00', '#ffe600', '#22d3ee', '#7c3aed', '#ff33cc'], style: 'rainbow', earned: 'staff', staffRank: 'owner', animated: true },
];

/** Skins de nombre de racha (1–1000). No se venden: se desbloquean jugando. */
export const STREAK_LABEL_SKINS: ProfileTitleDef[] = [
  { id: 'title_streak_1', label: 'Racha · Amarillo', colors: ['#fde047', '#facc15'], style: 'solid', earned: 'streak', minStreak: 1, animated: false },
  { id: 'title_streak_10', label: 'Racha · Rojo', colors: ['#ff5a5a', '#ef4444'], style: 'solid', earned: 'streak', minStreak: 10, animated: false },
  { id: 'title_streak_25', label: 'Racha · Naranja', colors: ['#fb923c', '#f97316'], style: 'solid', earned: 'streak', minStreak: 25, animated: false },
  { id: 'title_streak_50', label: 'Racha · Rosa', colors: ['#f472b6', '#ec4899'], style: 'solid', earned: 'streak', minStreak: 50, animated: false },
  { id: 'title_streak_100', label: 'Racha · Verde', colors: ['#4ade80', '#22c55e'], style: 'solid', earned: 'streak', minStreak: 100, animated: false },
  { id: 'title_streak_200', label: 'Racha · Cian', colors: ['#22d3ee', '#06b6d4'], style: 'solid', earned: 'streak', minStreak: 200, animated: false },
  { id: 'title_streak_350', label: 'Racha · Azul', colors: ['#60a5fa', '#3b82f6', '#22d3ee'], style: 'gradient', earned: 'streak', minStreak: 350, animated: true },
  { id: 'title_streak_600', label: 'Racha · Índigo', colors: ['#818cf8', '#6366f1', '#a855f7'], style: 'gradient', earned: 'streak', minStreak: 600, animated: true },
  { id: 'title_streak_1000', label: 'Racha · Morado', colors: ['#c084fc', '#a855f7', '#7c3aed'], style: 'gradient', earned: 'streak', minStreak: 1000, animated: true },
];

export const EARNED_LABEL_SKINS: ProfileTitleDef[] = [...STAFF_LABEL_SKINS, ...STREAK_LABEL_SKINS];

export const PROFILE_TITLES: ProfileTitleDef[] = [...BASE_TITLES, ...SEASONAL_TITLES, ...EARNED_LABEL_SKINS];

export type ProfileTitleId = string;
export type ProfileTitleStyle = ProfileTitleDef['style'];

export function getProfileTitle(title?: string | null): ProfileTitleDef | undefined {
  if (!title) return undefined;
  return PROFILE_TITLES.find((entry) => entry.id === title);
}

export interface ProfileTitleProps {
  title?: string | null;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

/** Insignia de título del perfil. Si el título no existe no renderiza nada. */
export function ProfileTitle({ title, className = '', size = 'md' }: ProfileTitleProps) {
  const entry = getProfileTitle(title);
  if (!entry) return null;
  const [c1, c2, c3 = c1] = entry.colors;
  const gradient = `linear-gradient(110deg, ${c1}, ${c2}, ${c3})`;
  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-[7px]' : size === 'lg' ? 'px-3.5 py-1.5 text-[11px]' : 'px-2.5 py-1 text-[8px]';
  const base = `inline-flex max-w-full items-center gap-1.5 rounded-full border font-header font-black uppercase italic tracking-widest ${sizeClass} ${className}`;

  if (entry.style === 'outline') {
    return (
      <span
        className={base}
        style={{ color: c1, borderColor: `${c2}88`, backgroundColor: `${c2}12` }}
        data-profile-title={entry.id}
      >
        <span aria-hidden="true">✦</span>
        <span className="truncate">{entry.label}</span>
      </span>
    );
  }

  if (entry.style === 'neon') {
    return (
      <span
        className={base}
        style={{
          color: '#fff',
          borderColor: `${c2}aa`,
          backgroundColor: `${c2}22`,
          textShadow: `0 0 7px ${c1}, 0 0 14px ${c2}`,
          boxShadow: `inset 0 0 16px -8px ${c1}, 0 0 18px -10px ${c2}`,
        }}
        data-profile-title={entry.id}
      >
        <span aria-hidden="true" style={{ color: c1 }}>◆</span>
        <span className="truncate">{entry.label}</span>
      </span>
    );
  }

  if (entry.style === 'solid') {
    return (
      <span
        className={base}
        style={{ color: c1, borderColor: `${c2}88`, backgroundColor: `${c2}14`, textShadow: `0 0 10px ${c2}55` }}
        data-profile-title={entry.id}
      >
        <span aria-hidden="true" style={{ color: c1 }}>●</span>
        <span className="truncate">{entry.label}</span>
      </span>
    );
  }

  if (entry.style === 'rainbow') {
    return (
      <span
        className={base}
        style={{
          borderColor: 'rgba(255,255,255,0.35)',
          backgroundColor: 'rgba(255,255,255,0.06)',
        }}
        data-profile-title={entry.id}
      >
        <span aria-hidden="true">✦</span>
        <span
          className="truncate"
          style={{
            backgroundImage: 'linear-gradient(90deg,#ff0040,#ff8c00,#ffe600,#22d3ee,#7c3aed,#ff33cc,#ff0040)',
            backgroundSize: '200% auto',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
            animation: entry.animated ? 'ciszu-label-rainbow 6s linear infinite' : undefined,
          }}
        >
          {entry.label}
        </span>
      </span>
    );
  }

  return (
    <span
      className={base}
      style={{
        borderColor: `${c2}88`,
        backgroundColor: `${c2}14`,
        boxShadow: entry.style === 'gold' ? `0 0 20px -10px ${c1}` : undefined,
      }}
      data-profile-title={entry.id}
    >
      <span aria-hidden="true" style={{ color: c1 }}>{entry.style === 'gold' ? '♛' : '✦'}</span>
      <span
        className="truncate"
        style={{
          backgroundImage: gradient,
          backgroundSize: '200% auto',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
          color: 'transparent',
          filter: `drop-shadow(0 0 4px ${c2}66)`,
        }}
      >
        {entry.label}
      </span>
    </span>
  );
}
