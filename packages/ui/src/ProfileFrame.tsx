'use client';

import React from 'react';

export interface ProfileFrameDef {
  id: string;
  label: string;
  premium: boolean;
  gradient: string;
  colors?: string[];
  seasonal?: boolean;
  month?: number;
  /** Marco predeterminado global (blanco). Siempre primero y disponible para todos. */
  isDefault?: boolean;
  /** Marco obtenido por rango staff (no se compra en tienda). */
  earned?: 'staff' | string;
  staffRank?: string;
}

/**
 * Marco del avatar: degradado configurable por el usuario.
 * El valor se guarda en `profiles.profile_frame` (muzicmania) y se comparte
 * con las tarjetas de perfil para que el marco sea consistente.
 *
 * - Los 8 marcos base son gratuitos.
 * - Los marcos `premium` se compran en Twangies (shop_items.category = profile_frame)
 *   o se obtienen en el pase/evento de temporada; el servidor valida propiedad.
 * - Los marcos `seasonal` (24, 2 por temporada mensual) solo están disponibles
 *   en la tienda durante su temporada.
 */
const EXTRA_PROFILE_FRAMES: ProfileFrameDef[] = [
  { id: 'frame_x_carmesi_anillo', label: 'Anillo Carmesí', premium: true, colors: ["#ff8fa3","#e11d48","#7f1d1d"], gradient: 'conic-gradient(from 0deg,#ff8fa3,#e11d48,#7f1d1d,#ff8fa3)' },
  { id: 'frame_x_coral_anillo', label: 'Anillo Coral', premium: true, colors: ["#ffd6c2","#fb7185","#f97316"], gradient: 'conic-gradient(from 23deg,#ffd6c2,#fb7185,#f97316,#ffd6c2)' },
  { id: 'frame_x_ambar_anillo', label: 'Anillo Ámbar', premium: true, colors: ["#fff3c4","#f59e0b","#b45309"], gradient: 'conic-gradient(from 46deg,#fff3c4,#f59e0b,#b45309,#fff3c4)' },
  { id: 'frame_x_oro_anillo', label: 'Anillo Oro', premium: true, colors: ["#fff7cc","#facc15","#a16207"], gradient: 'conic-gradient(from 69deg,#fff7cc,#facc15,#a16207,#fff7cc)' },
  { id: 'frame_x_esmeralda_anillo', label: 'Anillo Esmeralda', premium: true, colors: ["#d1fae5","#34d399","#047857"], gradient: 'conic-gradient(from 92deg,#d1fae5,#34d399,#047857,#d1fae5)' },
  { id: 'frame_x_turquesa_anillo', label: 'Anillo Turquesa', premium: true, colors: ["#ccfbf1","#2dd4bf","#0f766e"], gradient: 'conic-gradient(from 115deg,#ccfbf1,#2dd4bf,#0f766e,#ccfbf1)' },
  { id: 'frame_x_cian_anillo', label: 'Anillo Cian', premium: true, colors: ["#cffafe","#22d3ee","#0e7490"], gradient: 'conic-gradient(from 138deg,#cffafe,#22d3ee,#0e7490,#cffafe)' },
  { id: 'frame_x_azul_anillo', label: 'Anillo Azul', premium: true, colors: ["#dbeafe","#60a5fa","#1d4ed8"], gradient: 'conic-gradient(from 161deg,#dbeafe,#60a5fa,#1d4ed8,#dbeafe)' },
  { id: 'frame_x_indigo_anillo', label: 'Anillo Índigo', premium: true, colors: ["#e0e7ff","#818cf8","#4338ca"], gradient: 'conic-gradient(from 184deg,#e0e7ff,#818cf8,#4338ca,#e0e7ff)' },
  { id: 'frame_x_violeta_anillo', label: 'Anillo Violeta', premium: true, colors: ["#ede9fe","#a855f7","#6b21a8"], gradient: 'conic-gradient(from 207deg,#ede9fe,#a855f7,#6b21a8,#ede9fe)' },
  { id: 'frame_x_magenta_anillo', label: 'Anillo Magenta', premium: true, colors: ["#fae8ff","#e879f9","#a21caf"], gradient: 'conic-gradient(from 230deg,#fae8ff,#e879f9,#a21caf,#fae8ff)' },
  { id: 'frame_x_rosa_anillo', label: 'Anillo Rosa', premium: true, colors: ["#fce7f3","#f472b6","#9d174d"], gradient: 'conic-gradient(from 253deg,#fce7f3,#f472b6,#9d174d,#fce7f3)' },
  { id: 'frame_x_blanco_anillo', label: 'Anillo Blanco', premium: true, colors: ["#ffffff","#e2e8f0","#94a3b8"], gradient: 'conic-gradient(from 276deg,#ffffff,#e2e8f0,#94a3b8,#ffffff)' },
  { id: 'frame_x_obsidiana_anillo', label: 'Anillo Obsidiana', premium: true, colors: ["#f4f4f5","#52525b","#18181b"], gradient: 'conic-gradient(from 299deg,#f4f4f5,#52525b,#18181b,#f4f4f5)' },
  { id: 'frame_x_carmesi_prisma', label: 'Prisma Carmesí', premium: true, colors: ["#ff8fa3","#e11d48","#7f1d1d"], gradient: 'linear-gradient(58deg,#7f1d1d,#ff8fa3,#e11d48,#ff8fa3)' },
  { id: 'frame_x_coral_prisma', label: 'Prisma Coral', premium: true, colors: ["#ffd6c2","#fb7185","#f97316"], gradient: 'linear-gradient(75deg,#f97316,#ffd6c2,#fb7185,#ffd6c2)' },
  { id: 'frame_x_ambar_prisma', label: 'Prisma Ámbar', premium: true, colors: ["#fff3c4","#f59e0b","#b45309"], gradient: 'linear-gradient(92deg,#b45309,#fff3c4,#f59e0b,#fff3c4)' },
  { id: 'frame_x_oro_prisma', label: 'Prisma Oro', premium: true, colors: ["#fff7cc","#facc15","#a16207"], gradient: 'linear-gradient(109deg,#a16207,#fff7cc,#facc15,#fff7cc)' },
  { id: 'frame_x_esmeralda_prisma', label: 'Prisma Esmeralda', premium: true, colors: ["#d1fae5","#34d399","#047857"], gradient: 'linear-gradient(126deg,#047857,#d1fae5,#34d399,#d1fae5)' },
  { id: 'frame_x_turquesa_prisma', label: 'Prisma Turquesa', premium: true, colors: ["#ccfbf1","#2dd4bf","#0f766e"], gradient: 'linear-gradient(143deg,#0f766e,#ccfbf1,#2dd4bf,#ccfbf1)' },
  { id: 'frame_x_cian_prisma', label: 'Prisma Cian', premium: true, colors: ["#cffafe","#22d3ee","#0e7490"], gradient: 'linear-gradient(160deg,#0e7490,#cffafe,#22d3ee,#cffafe)' },
  { id: 'frame_x_azul_prisma', label: 'Prisma Azul', premium: true, colors: ["#dbeafe","#60a5fa","#1d4ed8"], gradient: 'linear-gradient(177deg,#1d4ed8,#dbeafe,#60a5fa,#dbeafe)' },
  { id: 'frame_x_indigo_prisma', label: 'Prisma Índigo', premium: true, colors: ["#e0e7ff","#818cf8","#4338ca"], gradient: 'linear-gradient(14deg,#4338ca,#e0e7ff,#818cf8,#e0e7ff)' },
  { id: 'frame_x_violeta_prisma', label: 'Prisma Violeta', premium: true, colors: ["#ede9fe","#a855f7","#6b21a8"], gradient: 'linear-gradient(31deg,#6b21a8,#ede9fe,#a855f7,#ede9fe)' },
  { id: 'frame_x_magenta_prisma', label: 'Prisma Magenta', premium: true, colors: ["#fae8ff","#e879f9","#a21caf"], gradient: 'linear-gradient(48deg,#a21caf,#fae8ff,#e879f9,#fae8ff)' },
  { id: 'frame_x_rosa_prisma', label: 'Prisma Rosa', premium: true, colors: ["#fce7f3","#f472b6","#9d174d"], gradient: 'linear-gradient(65deg,#9d174d,#fce7f3,#f472b6,#fce7f3)' },
  { id: 'frame_x_blanco_prisma', label: 'Prisma Blanco', premium: true, colors: ["#ffffff","#e2e8f0","#94a3b8"], gradient: 'linear-gradient(82deg,#94a3b8,#ffffff,#e2e8f0,#ffffff)' },
  { id: 'frame_x_obsidiana_prisma', label: 'Prisma Obsidiana', premium: true, colors: ["#f4f4f5","#52525b","#18181b"], gradient: 'linear-gradient(99deg,#18181b,#f4f4f5,#52525b,#f4f4f5)' },
  { id: 'frame_x_carmesi_onda', label: 'Onda Carmesí', premium: true, colors: ["#ff8fa3","#e11d48","#7f1d1d"], gradient: 'conic-gradient(from 284deg,#ff8fa3,#e11d48,#7f1d1d,#ff8fa3)' },
  { id: 'frame_x_coral_onda', label: 'Onda Coral', premium: true, colors: ["#ffd6c2","#fb7185","#f97316"], gradient: 'conic-gradient(from 307deg,#ffd6c2,#fb7185,#f97316,#ffd6c2)' },
  { id: 'frame_x_ambar_onda', label: 'Onda Ámbar', premium: true, colors: ["#fff3c4","#f59e0b","#b45309"], gradient: 'conic-gradient(from 330deg,#fff3c4,#f59e0b,#b45309,#fff3c4)' },
  { id: 'frame_x_oro_onda', label: 'Onda Oro', premium: true, colors: ["#fff7cc","#facc15","#a16207"], gradient: 'conic-gradient(from 353deg,#fff7cc,#facc15,#a16207,#fff7cc)' },
  { id: 'frame_x_esmeralda_onda', label: 'Onda Esmeralda', premium: true, colors: ["#d1fae5","#34d399","#047857"], gradient: 'conic-gradient(from 16deg,#d1fae5,#34d399,#047857,#d1fae5)' },
  { id: 'frame_x_turquesa_onda', label: 'Onda Turquesa', premium: true, colors: ["#ccfbf1","#2dd4bf","#0f766e"], gradient: 'conic-gradient(from 39deg,#ccfbf1,#2dd4bf,#0f766e,#ccfbf1)' },
  { id: 'frame_x_cian_onda', label: 'Onda Cian', premium: true, colors: ["#cffafe","#22d3ee","#0e7490"], gradient: 'conic-gradient(from 62deg,#cffafe,#22d3ee,#0e7490,#cffafe)' },
  { id: 'frame_x_azul_onda', label: 'Onda Azul', premium: true, colors: ["#dbeafe","#60a5fa","#1d4ed8"], gradient: 'conic-gradient(from 85deg,#dbeafe,#60a5fa,#1d4ed8,#dbeafe)' },
  { id: 'frame_x_indigo_onda', label: 'Onda Índigo', premium: true, colors: ["#e0e7ff","#818cf8","#4338ca"], gradient: 'conic-gradient(from 108deg,#e0e7ff,#818cf8,#4338ca,#e0e7ff)' },
  { id: 'frame_x_violeta_onda', label: 'Onda Violeta', premium: true, colors: ["#ede9fe","#a855f7","#6b21a8"], gradient: 'conic-gradient(from 131deg,#ede9fe,#a855f7,#6b21a8,#ede9fe)' },
  { id: 'frame_x_magenta_onda', label: 'Onda Magenta', premium: true, colors: ["#fae8ff","#e879f9","#a21caf"], gradient: 'conic-gradient(from 154deg,#fae8ff,#e879f9,#a21caf,#fae8ff)' },
  { id: 'frame_x_rosa_onda', label: 'Onda Rosa', premium: true, colors: ["#fce7f3","#f472b6","#9d174d"], gradient: 'conic-gradient(from 177deg,#fce7f3,#f472b6,#9d174d,#fce7f3)' },
  { id: 'frame_x_blanco_onda', label: 'Onda Blanco', premium: true, colors: ["#ffffff","#e2e8f0","#94a3b8"], gradient: 'conic-gradient(from 200deg,#ffffff,#e2e8f0,#94a3b8,#ffffff)' },
  { id: 'frame_x_obsidiana_onda', label: 'Onda Obsidiana', premium: true, colors: ["#f4f4f5","#52525b","#18181b"], gradient: 'conic-gradient(from 223deg,#f4f4f5,#52525b,#18181b,#f4f4f5)' },
  { id: 'frame_x_carmesi_estela', label: 'Estela Carmesí', premium: true, colors: ["#ff8fa3","#e11d48","#7f1d1d"], gradient: 'linear-gradient(174deg,#7f1d1d,#ff8fa3,#e11d48,#ff8fa3)' },
  { id: 'frame_x_coral_estela', label: 'Estela Coral', premium: true, colors: ["#ffd6c2","#fb7185","#f97316"], gradient: 'linear-gradient(11deg,#f97316,#ffd6c2,#fb7185,#ffd6c2)' },
  { id: 'frame_x_ambar_estela', label: 'Estela Ámbar', premium: true, colors: ["#fff3c4","#f59e0b","#b45309"], gradient: 'linear-gradient(28deg,#b45309,#fff3c4,#f59e0b,#fff3c4)' },
  { id: 'frame_x_oro_estela', label: 'Estela Oro', premium: true, colors: ["#fff7cc","#facc15","#a16207"], gradient: 'linear-gradient(45deg,#a16207,#fff7cc,#facc15,#fff7cc)' },
  { id: 'frame_x_esmeralda_estela', label: 'Estela Esmeralda', premium: true, colors: ["#d1fae5","#34d399","#047857"], gradient: 'linear-gradient(62deg,#047857,#d1fae5,#34d399,#d1fae5)' },
  { id: 'frame_x_turquesa_estela', label: 'Estela Turquesa', premium: true, colors: ["#ccfbf1","#2dd4bf","#0f766e"], gradient: 'linear-gradient(79deg,#0f766e,#ccfbf1,#2dd4bf,#ccfbf1)' },
  { id: 'frame_x_cian_estela', label: 'Estela Cian', premium: true, colors: ["#cffafe","#22d3ee","#0e7490"], gradient: 'linear-gradient(96deg,#0e7490,#cffafe,#22d3ee,#cffafe)' },
  { id: 'frame_x_azul_estela', label: 'Estela Azul', premium: true, colors: ["#dbeafe","#60a5fa","#1d4ed8"], gradient: 'linear-gradient(113deg,#1d4ed8,#dbeafe,#60a5fa,#dbeafe)' },
];

const BASE_FRAMES: ProfileFrameDef[] = [
  { id: 'default', label: 'Predeterminado', premium: false, isDefault: true, colors: ['#ffffff', '#e5e7eb', '#ffffff'], gradient: 'linear-gradient(135deg,#ffffff,#e5e7eb,#ffffff)' },
  { id: 'muzicmania', label: 'MuzicMania', premium: false, gradient: 'linear-gradient(135deg,#00f0ff,#7c3aed,#ff33cc)' },
  { id: 'aurora', label: 'Aurora', premium: false, gradient: 'linear-gradient(135deg,#6ee7b7,#22d3ee,#8b5cf6)' },
  { id: 'sunset', label: 'Atardecer', premium: false, gradient: 'linear-gradient(135deg,#fcd34d,#f97316,#f43f5e)' },
  { id: 'ocean', label: 'Océano', premium: false, gradient: 'linear-gradient(135deg,#7dd3fc,#3b82f6,#2dd4bf)' },
  { id: 'ember', label: 'Brasa', premium: false, gradient: 'linear-gradient(135deg,#fde047,#f97316,#dc2626)' },
  { id: 'prism', label: 'Prisma', premium: false, gradient: 'linear-gradient(135deg,#e879f9,#67e8f9,#bef264)' },
  { id: 'monochrome', label: 'Monocromo', premium: false, gradient: 'linear-gradient(135deg,#ffffff,#a1a1aa,#3f3f46)' },
  { id: 'royal', label: 'Royal', premium: false, gradient: 'linear-gradient(135deg,#fcd34d,#a855f7,#d946ef)' },

  // ── Marcos extra de catálogo (50) ────────────────────────────────────────
  ...EXTRA_PROFILE_FRAMES,

  // ── Marcos premium de Twangies (20) ──────────────────────────────────────
  { id: 'neon_pulse', label: 'Pulso Neón', premium: true, colors: ['#00f0ff', '#ff33cc', '#7c3aed'], gradient: 'conic-gradient(from 210deg,#00f0ff,#7c3aed,#ff33cc,#00f0ff)' },
  { id: 'cyber_blossom', label: 'Flor Ciber', premium: true, colors: ['#ff5ec4', '#c084fc', '#22d3ee'], gradient: 'conic-gradient(from 45deg,#ff5ec4,#c084fc,#22d3ee,#ff5ec4)' },
  { id: 'golden_crown', label: 'Corona Dorada', premium: true, colors: ['#fde047', '#f59e0b', '#b45309'], gradient: 'linear-gradient(135deg,#fff7cc,#fde047,#f59e0b,#b45309,#fde047)' },
  { id: 'frostbite', label: 'Escarcha', premium: true, colors: ['#e0f2fe', '#38bdf8', '#1d4ed8'], gradient: 'linear-gradient(135deg,#f8fdff,#7dd3fc,#2563eb,#e0f2fe)' },
  { id: 'inferno', label: 'Infierno', premium: true, colors: ['#fef08a', '#f97316', '#b91c1c'], gradient: 'conic-gradient(from 20deg,#fef08a,#f97316,#b91c1c,#fb923c,#fef08a)' },
  { id: 'galaxy', label: 'Galaxia', premium: true, colors: ['#1e1b4b', '#7c3aed', '#f472b6'], gradient: 'conic-gradient(from 150deg,#1e1b4b,#4338ca,#a855f7,#f472b6,#1e1b4b)' },
  { id: 'vaporwave', label: 'Vaporwave', premium: true, colors: ['#ff71ce', '#01cdfe', '#05ffa1'], gradient: 'linear-gradient(135deg,#ff71ce,#b967ff,#01cdfe,#05ffa1)' },
  { id: 'emerald_glow', label: 'Esmeralda', premium: true, colors: ['#6ee7b7', '#10b981', '#065f46'], gradient: 'linear-gradient(135deg,#d1fae5,#34d399,#047857,#064e3b)' },
  { id: 'sakura_dream', label: 'Sueño Sakura', premium: true, colors: ['#fbcfe8', '#f472b6', '#be185d'], gradient: 'linear-gradient(135deg,#fff1f2,#fbcfe8,#f472b6,#9d174d)' },
  { id: 'midnight_royal', label: 'Medianoche Real', premium: true, colors: ['#312e81', '#6366f1', '#a5b4fc'], gradient: 'conic-gradient(from 300deg,#1e1b4b,#4f46e5,#a5b4fc,#312e81)' },
  { id: 'hologram', label: 'Holograma', premium: true, colors: ['#a5f3fc', '#c4b5fd', '#f0abfc'], gradient: 'conic-gradient(from 0deg,#a5f3fc,#f0abfc,#c4b5fd,#fef08a,#a5f3fc)' },
  { id: 'crimson_fury', label: 'Furia Carmesí', premium: true, colors: ['#fecdd3', '#f43f5e', '#7f1d1d'], gradient: 'linear-gradient(135deg,#fff1f2,#fb7185,#e11d48,#7f1d1d)' },
  { id: 'solar_flare', label: 'Llamarada Solar', premium: true, colors: ['#fff7cc', '#facc15', '#fb923c'], gradient: 'conic-gradient(from 90deg,#fff7cc,#fde047,#fb923c,#f97316,#fff7cc)' },
  { id: 'lunar_eclipse', label: 'Eclipse Lunar', premium: true, colors: ['#e2e8f0', '#64748b', '#0f172a'], gradient: 'linear-gradient(135deg,#f8fafc,#cbd5e1,#475569,#0f172a)' },
  { id: 'celestial', label: 'Celestial', premium: true, colors: ['#fef3c7', '#93c5fd', '#c4b5fd'], gradient: 'conic-gradient(from 120deg,#fef3c7,#93c5fd,#c4b5fd,#fbcfe8,#fef3c7)' },
  { id: 'retro_arcade', label: 'Arcade Retro', premium: true, colors: ['#22ff88', '#00d4ff', '#ff33cc'], gradient: 'conic-gradient(from 180deg,#22ff88,#00d4ff,#7c3aed,#ff33cc,#22ff88)' },
  { id: 'toxic', label: 'Tóxico', premium: true, colors: ['#bef264', '#84cc16', '#166534'], gradient: 'linear-gradient(135deg,#ecfccb,#a3e635,#4d7c0f,#14532d)' },
  { id: 'oceanic', label: 'Abisal', premium: true, colors: ['#67e8f9', '#0ea5e9', '#1e3a8a'], gradient: 'linear-gradient(135deg,#cffafe,#22d3ee,#0284c7,#172554)' },
  { id: 'amethyst', label: 'Amatista', premium: true, colors: ['#ede9fe', '#a855f7', '#4c1d95'], gradient: 'linear-gradient(135deg,#f5f3ff,#c4b5fd,#8b5cf6,#3b0764)' },
  { id: 'obsidian', label: 'Obsidiana', premium: true, colors: ['#52525b', '#18181b', '#f4f4f5'], gradient: 'conic-gradient(from 60deg,#f4f4f5,#52525b,#09090b,#71717a,#f4f4f5)' },

  // ── Marcos de rango staff (se otorgan con el primer step-up, no se venden) ──
  { id: 'staff_staff', label: 'Marco Staff', premium: true, earned: 'staff', staffRank: 'staff', colors: ['#6ee7b7', '#10b981', '#22d3ee'], gradient: 'linear-gradient(135deg,#a7f3d0,#10b981,#0e7490)' },
  { id: 'staff_mod', label: 'Marco Moderador', premium: true, earned: 'staff', staffRank: 'mod', colors: ['#fde68a', '#fb923c', '#ef4444'], gradient: 'linear-gradient(135deg,#fef3c7,#fb923c,#dc2626)' },
  { id: 'staff_admin', label: 'Marco Admin', premium: true, earned: 'staff', staffRank: 'admin', colors: ['#f0abfc', '#a855f7', '#22d3ee'], gradient: 'conic-gradient(from 120deg,#f0abfc,#a855f7,#22d3ee,#f0abfc)' },
  { id: 'staff_owner', label: 'Marco Owner', premium: true, earned: 'staff', staffRank: 'owner', colors: ['#ff0040', '#ffe600', '#22d3ee', '#a855f7'], gradient: 'conic-gradient(from 0deg,#ff0040,#ff8c00,#ffe600,#22d3ee,#7c3aed,#ff33cc,#ff0040)' },
];

interface SeasonalFrameSeed {
  month: number;
  slug: string;
  colors: [string, string, string];
  a: string;
  b: string;
}

export const SEASONAL_FRAME_SEEDS: SeasonalFrameSeed[] = [
  { month: 1, slug: 'new_year', colors: ['#facc15', '#38bdf8', '#f472b6'], a: 'Golden Bell Frame', b: 'Midnight Sky Frame' },
  { month: 2, slug: 'valentine', colors: ['#fb7185', '#f472b6', '#fecdd3'], a: 'Crystal Heart Frame', b: 'Eternal Rose Frame' },
  { month: 3, slug: 'spring', colors: ['#86efac', '#f9a8d4', '#fef08a'], a: 'Wind Petal Frame', b: 'Secret Garden Frame' },
  { month: 4, slug: 'easter', colors: ['#fde68a', '#c4b5fd', '#86efac'], a: 'Rainbow Egg Frame', b: 'Easter Nest Frame' },
  { month: 5, slug: 'flowers', colors: ['#f472b6', '#fb923c', '#fef08a'], a: 'May Bouquet Frame', b: 'Golden Garden Frame' },
  { month: 6, slug: 'summer', colors: ['#38bdf8', '#fde047', '#fb7185'], a: 'June Wave Frame', b: 'Tropical Sunset Frame' },
  { month: 7, slug: 'beach', colors: ['#22d3ee', '#f9a8d4', '#fde047'], a: 'Starfish Frame', b: 'Pacific Pearl Frame' },
  { month: 8, slug: 'festival', colors: ['#c084fc', '#fb923c', '#22d3ee'], a: 'Backstage VIP Frame', b: 'Stage Lights Frame' },
  { month: 9, slug: 'school', colors: ['#f59e0b', '#22d3ee', '#f472b6'], a: 'Notebook Frame', b: 'Schoolyard Frame' },
  { month: 10, slug: 'halloween', colors: ['#fb923c', '#a855f7', '#facc15'], a: 'Carved Pumpkin Frame', b: 'Bat Night Frame' },
  { month: 11, slug: 'autumn', colors: ['#d97706', '#f59e0b', '#fef3c7'], a: 'Amber Leaf Frame', b: 'Autumn Lantern Frame' },
  { month: 12, slug: 'christmas', colors: ['#ef4444', '#22c55e', '#fef08a'], a: 'Christmas Snowflake Frame', b: 'Golden Sleigh Frame' },
];

const SEASONAL_FRAMES: ProfileFrameDef[] = SEASONAL_FRAME_SEEDS.flatMap((seed) => {
  const [c1, c2, c3] = seed.colors;
  return [
    {
      id: `frame_${seed.slug}_a`,
      label: seed.a,
      premium: true,
      seasonal: true,
      month: seed.month,
      colors: seed.colors,
      gradient: `conic-gradient(from 40deg,${c1},${c2},${c3},${c1})`,
    },
    {
      id: `frame_${seed.slug}_b`,
      label: seed.b,
      premium: true,
      seasonal: true,
      month: seed.month,
      colors: seed.colors,
      gradient: `linear-gradient(135deg,${c3},${c1},${c2},${c1},${c3})`,
    },
  ];
});

export const PROFILE_FRAMES: ProfileFrameDef[] = [...BASE_FRAMES, ...SEASONAL_FRAMES];

export type ProfileFrameId = string;

/** Marcos con brillo animado sutil (siempre premium). */
export const ANIMATED_PROFILE_FRAMES = new Set<string>([
  'neon_pulse',
  'cyber_blossom',
  'galaxy',
  'hologram',
  'celestial',
  'retro_arcade',
  'staff_admin',
  'staff_owner',
  ...SEASONAL_FRAME_SEEDS.map((seed) => `frame_${seed.slug}_b`),
  'frame_x_carmesi_anillo',
  'frame_x_azul_anillo',
  'frame_x_carmesi_prisma',
  'frame_x_azul_prisma',
  'frame_x_carmesi_onda',
  'frame_x_azul_onda',
  'frame_x_carmesi_estela',
  'frame_x_azul_estela',
]);

export const DEFAULT_PROFILE_FRAME_ID = 'default';

export function profileFrameEntry(frame?: string | null): ProfileFrameDef | undefined {
  return PROFILE_FRAMES.find((entry) => entry.id === frame);
}

export function profileFrameGradient(frame?: string | null): string {
  return profileFrameEntry(frame)?.gradient ?? PROFILE_FRAMES[0].gradient;
}

export function isPremiumProfileFrame(frame?: string | null): boolean {
  return Boolean(profileFrameEntry(frame)?.premium);
}

export interface ProfileFrameProps {
  frame?: string | null;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  padding?: number;
}

const FRAME_KEYFRAMES = `
@keyframes ciszu-profile-frame-glow {
  0%, 100% { filter: drop-shadow(0 0 3px rgba(255,255,255,0.18)) saturate(1); }
  50% { filter: drop-shadow(0 0 9px rgba(255,255,255,0.45)) saturate(1.25); }
}
`;

/** Anillo degradado alrededor de un avatar; el hijo conserva su propio tamaño. */
export function ProfileFrame({
  frame,
  children,
  className = '',
  innerClassName = '',
  padding = 3,
}: ProfileFrameProps) {
  const entry = profileFrameEntry(frame);
  const resolvedFrame = entry ? entry.id : DEFAULT_PROFILE_FRAME_ID;
  const animated = ANIMATED_PROFILE_FRAMES.has(resolvedFrame);
  return (
    <span
      className={`relative inline-flex shrink-0 rounded-full ${className}`}
      style={{
        padding,
        backgroundImage: entry?.gradient ?? PROFILE_FRAMES[0].gradient,
        animation: animated ? 'ciszu-profile-frame-glow 2.8s ease-in-out infinite' : undefined,
      }}
      data-profile-frame={resolvedFrame}
      data-premium-frame={entry?.premium ? 'true' : undefined}
      data-default-frame={entry?.isDefault ? 'true' : undefined}
      data-seasonal-frame={entry?.seasonal ? String(entry.month ?? '') : undefined}
    >
      {animated && <style>{FRAME_KEYFRAMES}</style>}
      <span className={`block overflow-hidden rounded-full bg-black ${innerClassName}`}>{children}</span>
    </span>
  );
}
