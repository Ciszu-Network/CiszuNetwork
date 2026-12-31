/**
 * ParticleSkin = sistema de partículas visuales independiente de ArrowSkin.
 * Controla efectos como perfect burst, miss, fallo, aciertos, etc.
 * Cada skin define sus sprites (SVG/PNG), cantidad, color, velocidad, animacion.
 * Soporta sprite sheets para animaciones en loop.
 */

import { resolvePaletteColor, type SkinPalette } from '@/lib/skinPalettes';

export type ParticleShape = 'circle' | 'star' | 'diamond' | 'spark' | 'confetti';

export interface ParticleSprite {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  spriteIndex?: number;
  /** Opcionales para que update/render sean independientes de la skin. */
  lifeMs?: number;
  gravity?: number;
  shape?: ParticleShape;
}

export type ParticleSkinColorType = 'direct' | 'hsv_mixed' | 'hsv_indirect';

export interface ParticleSkinDescriptor {
  id: string;
  name: string;
  author: string;
  description: string;
  type: 'particle';
  version: string;
  format: 'svg' | 'png' | 'spritesheet' | ('svg' | 'png' | 'spritesheet')[];
  colorType: ParticleSkinColorType;
  hasParticles: boolean;
  syncColorWithArrows?: boolean;
  config: {
    perfect: ParticleEffectConfig;
    great: ParticleEffectConfig;
    miss: ParticleEffectConfig;
    fail: ParticleEffectConfig;
  };
  files: {
    sprites?: string;
    spritesPng?: string;
    spriteSheet?: string;
    spriteJson?: string;
  };
}

export interface ParticleEffectConfig {
  count: number;
  sizeMin: number;
  sizeMax: number;
  speedMin: number;
  speedMax: number;
  lifeMs: number;
  colors: string[];
  shape: ParticleShape;
  rotation: boolean;
  gravity: number;
}

export interface ParticleSkin {
  id: string;
  name: string;
  author: string;
  description: string;
  colorType: ParticleSkinColorType;
  hasParticles: boolean;
  syncColorWithArrows: boolean;
  spawnParticles: (
    x: number,
    y: number,
    effect: keyof ParticleSkinDescriptor['config'],
    color?: string
  ) => ParticleSprite[];
  updateParticle: (p: ParticleSprite, dt: number) => ParticleSprite;
  renderParticle: (ctx: CanvasRenderingContext2D, p: ParticleSprite) => void;
  descriptor?: ParticleSkinDescriptor;
}

type EffectName = keyof ParticleSkinDescriptor['config'];

function updateParticle(p: ParticleSprite, dt: number): ParticleSprite {
  const step = dt / 16.666;
  const gravity = p.gravity ?? 0.3;
  const lifeMs = p.lifeMs ?? 500;
  return {
    ...p,
    x: p.x + p.vx * step,
    y: p.y + p.vy * step,
    vy: p.vy + gravity * 0.35 * step,
    life: p.life - dt / lifeMs,
    rotation: p.rotation + p.rotationSpeed * step,
  };
}

function traceStar(ctx: CanvasRenderingContext2D, points: number, outer: number, inner: number) {
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function renderParticle(ctx: CanvasRenderingContext2D, p: ParticleSprite) {
  if (p.life <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
  ctx.fillStyle = p.color;
  ctx.shadowBlur = p.shape === 'confetti' ? 4 : 9;
  ctx.shadowColor = p.color;
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  const size = p.size * (0.35 + 0.65 * p.life);
  const shape = p.shape ?? 'circle';
  ctx.beginPath();
  if (shape === 'star') {
    traceStar(ctx, 5, size * 1.5, size * 0.62);
    ctx.fill();
  } else if (shape === 'diamond') {
    ctx.moveTo(0, -size * 1.7);
    ctx.lineTo(size * 0.85, 0);
    ctx.lineTo(0, size * 1.7);
    ctx.lineTo(-size * 0.85, 0);
    ctx.closePath();
    ctx.fill();
  } else if (shape === 'spark') {
    traceStar(ctx, 4, size * 1.8, size * 0.36);
    ctx.fill();
  } else if (shape === 'confetti') {
    ctx.fillRect(-size * 1.2, -size * 0.45, size * 2.4, size * 0.9);
  } else {
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}

interface ParticleSkinOptions {
  id: string;
  name: string;
  description: string;
  shape: ParticleShape;
  colors: string[];
  missColors?: string[];
  perfectCount?: number;
  greatCount?: number;
  missCount?: number;
  failCount?: number;
  sizeMin?: number;
  sizeMax?: number;
  speedMin?: number;
  speedMax?: number;
  lifeMs?: number;
  gravity?: number;
  rotation?: boolean;
  colorType?: ParticleSkinColorType;
  syncColorWithArrows?: boolean;
  /** Lift inicial (negativo sube). Por defecto -1.2. */
  lift?: number;
}

function makeEffectConfig(
  effect: EffectName,
  opts: ParticleSkinOptions,
  count: number,
  colors: string[],
): ParticleEffectConfig {
  const shorter = effect === 'miss' || effect === 'fail';
  return {
    count,
    sizeMin: opts.sizeMin ?? (shorter ? 1.2 : 2),
    sizeMax: opts.sizeMax ?? (shorter ? 3 : 5.5),
    speedMin: opts.speedMin ?? (shorter ? 1 : 2),
    speedMax: opts.speedMax ?? (shorter ? 3 : 5.5),
    lifeMs: opts.lifeMs ? Math.round(opts.lifeMs * (shorter ? 0.55 : 1)) : (shorter ? 320 : 650),
    colors,
    shape: opts.shape,
    rotation: opts.rotation ?? true,
    gravity: opts.gravity ?? 0.3,
  };
}

function createParticleSkin(opts: ParticleSkinOptions): ParticleSkin {
  const missColors = opts.missColors ?? ['#ff4444', '#ff6666'];
  const greatColors = opts.colors.slice(0, 2);
  const config: ParticleSkinDescriptor['config'] = {
    perfect: makeEffectConfig('perfect', opts, opts.perfectCount ?? 14, opts.colors),
    great: makeEffectConfig('great', opts, opts.greatCount ?? 7, greatColors),
    miss: makeEffectConfig('miss', opts, opts.missCount ?? 4, missColors),
    fail: makeEffectConfig('fail', opts, opts.failCount ?? 3, missColors),
  };
  const gravity = opts.gravity ?? 0.3;
  const lift = opts.lift ?? (gravity < 0 ? 0.8 : -1.2);

  const spawnParticles = (x: number, y: number, effect: EffectName, color?: string): ParticleSprite[] => {
    const cfg = config[effect] ?? config.fail;
    const particles: ParticleSprite[] = [];
    for (let i = 0; i < cfg.count; i += 1) {
      const angle = (Math.PI * 2 * i) / cfg.count + (Math.random() - 0.5) * 0.55;
      const speed = cfg.speedMin + Math.random() * Math.max(0.01, cfg.speedMax - cfg.speedMin);
      const baseColor = color && effect === 'perfect'
        ? color
        : cfg.colors[Math.floor(Math.random() * cfg.colors.length)] ?? '#ffffff';
      particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + lift * (0.5 + Math.random() * 0.7),
        life: 1,
        maxLife: 1,
        size: cfg.sizeMin + Math.random() * Math.max(0.01, cfg.sizeMax - cfg.sizeMin),
        color: baseColor,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: cfg.rotation ? (Math.random() - 0.5) * 0.32 : 0,
        lifeMs: cfg.lifeMs,
        gravity,
        shape: cfg.shape,
      });
    }
    return particles;
  };

  return {
    id: opts.id,
    name: opts.name,
    author: 'MuzicMania',
    description: opts.description,
    colorType: opts.colorType ?? 'direct',
    hasParticles: true,
    syncColorWithArrows: opts.syncColorWithArrows ?? false,
    spawnParticles,
    updateParticle,
    renderParticle,
    descriptor: {
      id: opts.id,
      name: opts.name,
      author: 'MuzicMania',
      description: opts.description,
      type: 'particle',
      version: '1.0',
      format: ['svg', 'png'],
      colorType: opts.colorType ?? 'direct',
      hasParticles: true,
      syncColorWithArrows: opts.syncColorWithArrows ?? false,
      config,
      files: {
        sprites: `/projects/muzicmania/content/particleskins/${opts.id}/particle.svg`,
        spritesPng: `/projects/muzicmania/content/particleskins/${opts.id}/particle.png`,
      },
    },
  };
}

interface SeasonalParticleSeed {
  slug: string; name: string; colors: string[]; shape: ParticleShape;
}

const SEASONAL_PARTICLE_SEEDS: SeasonalParticleSeed[] = [
  { slug: 'new_year', name: 'New Year Fireworks', colors: ['#fde047', '#f59e0b', '#38bdf8', '#ffffff'], shape: 'spark' },
  { slug: 'valentine', name: 'Valentine Hearts', colors: ['#fecdd3', '#fb7185', '#f472b6', '#ffffff'], shape: 'diamond' },
  { slug: 'spring', name: 'Light Pollen', colors: ['#dcfce7', '#86efac', '#f9a8d4', '#fef08a'], shape: 'circle' },
  { slug: 'easter', name: 'Easter Confetti', colors: ['#fde68a', '#c4b5fd', '#86efac', '#f9a8d4'], shape: 'confetti' },
  { slug: 'flowers', name: 'Floral Rain', colors: ['#fbcfe8', '#f472b6', '#fb923c', '#fef08a'], shape: 'diamond' },
  { slug: 'summer', name: 'Sun Bubbles', colors: ['#bae6fd', '#38bdf8', '#fde047', '#ffffff'], shape: 'circle' },
  { slug: 'beach', name: 'Sea Sparkles', colors: ['#cffafe', '#22d3ee', '#f9a8d4', '#fde047'], shape: 'star' },
  { slug: 'festival', name: 'Neon Confetti', colors: ['#e9d5ff', '#c084fc', '#fb923c', '#22d3ee'], shape: 'confetti' },
  { slug: 'school', name: 'Class Notes', colors: ['#fef3c7', '#f59e0b', '#22d3ee', '#f472b6'], shape: 'confetti' },
  { slug: 'halloween', name: 'Bat Swarm', colors: ['#fdba74', '#fb923c', '#a855f7', '#facc15'], shape: 'spark' },
  { slug: 'autumn', name: 'Dry Leaves', colors: ['#fef3c7', '#f59e0b', '#d97706', '#b45309'], shape: 'diamond' },
  { slug: 'christmas', name: 'Magic Snow', colors: ['#ffffff', '#bae6fd', '#ef4444', '#22c55e'], shape: 'star' },
];

const SEASONAL_PARTICLE_SKINS: Record<string, ParticleSkin> = Object.fromEntries(
  SEASONAL_PARTICLE_SEEDS.map((seed) => [
    `particle_${seed.slug}`,
    createParticleSkin({
      id: `particle_${seed.slug}`,
      name: seed.name,
      description: `Seasonal ${seed.name} particle burst.`,
      shape: seed.shape,
      colors: seed.colors,
      perfectCount: 18,
      greatCount: 9,
      sizeMin: 2,
      sizeMax: 5.6,
      speedMin: 1.8,
      speedMax: 5.8,
      lifeMs: 760,
      gravity: seed.shape === 'circle' ? 0.05 : 0.18,
    }),
  ]),
);

export const PARTICLE_SKINS: Record<string, ParticleSkin> = {
  default: createParticleSkin({
    id: 'default',
    name: 'Clásico',
    description: 'Partículas circulares con brillo neón',
    shape: 'circle',
    colors: ['#68cfff', '#b400ff', '#ff33cc', '#00ff88'],
    missColors: ['#ff4444', '#ff6666'],
    perfectCount: 12,
    greatCount: 6,
    missCount: 4,
    failCount: 3,
    sizeMin: 2,
    sizeMax: 5,
    speedMin: 2,
    speedMax: 5,
    lifeMs: 600,
    gravity: 0.3,
    colorType: 'hsv_indirect',
    syncColorWithArrows: true,
  }),
  aurora: createParticleSkin({
    id: 'aurora',
    name: 'Aurora',
    description: 'Estallido de estrellas cian, violeta y rosa.',
    shape: 'star',
    colors: ['#22d3ee', '#a855f7', '#ff33cc', '#6ee7b7'],
    missColors: ['#fb7185', '#f43f5e'],
    perfectCount: 16,
    greatCount: 8,
    sizeMin: 2.2,
    sizeMax: 6,
    speedMin: 2.2,
    speedMax: 6,
    lifeMs: 700,
    gravity: 0.16,
  }),
  ember: createParticleSkin({
    id: 'ember',
    name: 'Brasa',
    description: 'Chispas ardientes que ascienden con cada acierto.',
    shape: 'spark',
    colors: ['#fde047', '#fb923c', '#ef4444', '#fff7cc'],
    missColors: ['#f97316', '#b91c1c'],
    perfectCount: 15,
    greatCount: 7,
    sizeMin: 2,
    sizeMax: 5.5,
    speedMin: 1.5,
    speedMax: 4.5,
    lifeMs: 760,
    gravity: -0.22,
    lift: -1.8,
  }),
  frost: createParticleSkin({
    id: 'frost',
    name: 'Escarcha',
    description: 'Cristales de hielo que estallan en diamantes.',
    shape: 'diamond',
    colors: ['#ffffff', '#bae6fd', '#38bdf8', '#93c5fd'],
    missColors: ['#94a3b8', '#ef4444'],
    perfectCount: 14,
    greatCount: 7,
    sizeMin: 2,
    sizeMax: 5,
    speedMin: 2,
    speedMax: 5.2,
    lifeMs: 720,
    gravity: 0.22,
    rotation: true,
  }),
  galaxy: createParticleSkin({
    id: 'galaxy',
    name: 'Galaxia',
    description: 'Estrellas lejanas de nebulosa violeta y rosa.',
    shape: 'star',
    colors: ['#818cf8', '#c084fc', '#f472b6', '#e0e7ff'],
    missColors: ['#6d28d9', '#fb7185'],
    perfectCount: 18,
    greatCount: 9,
    sizeMin: 1.8,
    sizeMax: 5.5,
    speedMin: 1.4,
    speedMax: 4.6,
    lifeMs: 850,
    gravity: 0.06,
    lift: -0.6,
  }),
  sakura: createParticleSkin({
    id: 'sakura',
    name: 'Sakura',
    description: 'Pétalos rosados que caen suavemente.',
    shape: 'diamond',
    colors: ['#fbcfe8', '#f9a8d4', '#ffffff', '#f472b6'],
    missColors: ['#fda4af', '#e11d48'],
    perfectCount: 14,
    greatCount: 7,
    sizeMin: 2.4,
    sizeMax: 5.2,
    speedMin: 1.3,
    speedMax: 3.6,
    lifeMs: 900,
    gravity: 0.16,
    lift: -0.4,
  }),
  confetti: createParticleSkin({
    id: 'confetti',
    name: 'Confeti',
    description: 'Papelitos de colores para celebrar cada combo.',
    shape: 'confetti',
    colors: ['#ff33cc', '#22d3ee', '#facc15', '#22ff88', '#a855f7', '#fb923c'],
    missColors: ['#94a3b8', '#64748b'],
    perfectCount: 26,
    greatCount: 11,
    sizeMin: 2.4,
    sizeMax: 5.2,
    speedMin: 2.4,
    speedMax: 6.8,
    lifeMs: 900,
    gravity: 0.32,
    lift: -2.2,
    rotation: true,
  }),
  toxic: createParticleSkin({
    id: 'toxic',
    name: 'Tóxico',
    description: 'Burbujas verdes radiactivas que flotan.',
    shape: 'circle',
    colors: ['#bef264', '#84cc16', '#22c55e', '#ecfccb'],
    missColors: ['#65a30d', '#dc2626'],
    perfectCount: 14,
    greatCount: 7,
    sizeMin: 2.2,
    sizeMax: 6,
    speedMin: 1.2,
    speedMax: 3.8,
    lifeMs: 800,
    gravity: -0.16,
    lift: -1.2,
    rotation: false,
  }),
  gold: createParticleSkin({
    id: 'gold',
    name: 'Dorado',
    description: 'Destellos dorados de lujo con estrella central.',
    shape: 'star',
    colors: ['#fff7cc', '#fde047', '#f59e0b', '#fef9c3'],
    missColors: ['#d97706', '#ef4444'],
    perfectCount: 18,
    greatCount: 9,
    sizeMin: 2,
    sizeMax: 6,
    speedMin: 2,
    speedMax: 5.8,
    lifeMs: 780,
    gravity: 0.14,
    lift: -1.4,
  }),
  void: createParticleSkin({
    id: 'void',
    name: 'Vacío',
    description: 'Fragmentos oscuros con borde violeta.',
    shape: 'diamond',
    colors: ['#4c1d95', '#7c3aed', '#1e1b4b', '#c084fc'],
    missColors: ['#1e1b4b', '#7c3aed'],
    perfectCount: 16,
    greatCount: 8,
    sizeMin: 2.2,
    sizeMax: 5.8,
    speedMin: 1.8,
    speedMax: 5.2,
    lifeMs: 820,
    gravity: 0.05,
    lift: -0.5,
  }),
  prism: createParticleSkin({
    id: 'prism',
    name: 'Prisma',
    description: 'Fractales multicolores con brillo prismático.',
    shape: 'spark',
    colors: ['#67e8f9', '#f0abfc', '#fef08a', '#bef264', '#ffffff'],
    missColors: ['#c084fc', '#f43f5e'],
    perfectCount: 20,
    greatCount: 10,
    sizeMin: 2,
    sizeMax: 5.6,
    speedMin: 2,
    speedMax: 6.2,
    lifeMs: 820,
    gravity: 0.12,
    lift: -1.4,
  }),
  ...SEASONAL_PARTICLE_SKINS,
};

export const DEFAULT_PARTICLE_SKIN = 'default';

/** Skins de partículas incluidas gratis de serie. */
export const FREE_PARTICLE_SKINS = new Set<string>([DEFAULT_PARTICLE_SKIN]);

export function isParticleSkinOwned(id: string, owned: Iterable<string>): boolean {
  return FREE_PARTICLE_SKINS.has(id) || new Set(owned).has(id);
}

export function getParticleSkin(id: string): ParticleSkin {
  return PARTICLE_SKINS[id] || PARTICLE_SKINS[DEFAULT_PARTICLE_SKIN];
}

export function getParticleSkinList(): ParticleSkin[] {
  return Object.values(PARTICLE_SKINS);
}

export function ensureParticleSkin(skin: ParticleSkin): ParticleSkin {
  if (skin.hasParticles) return skin;
  return PARTICLE_SKINS[DEFAULT_PARTICLE_SKIN];
}

/** Visual real de cada partícula para previews de tienda/inventario. */
export function getParticleSkinVisual(id: string, palette?: SkinPalette | null): { colors: string[]; shape: ParticleShape } {
  const skin = PARTICLE_SKINS[id];
  const perfect = skin?.descriptor?.config?.perfect;
  if (perfect) {
    const colors = perfect.colors.map((color) => resolvePaletteColor(color, palette));
    return { colors, shape: perfect.shape };
  }
  const fallback = ['#a855f7', '#22d3ee', '#ff33cc'].map((color) => resolvePaletteColor(color, palette));
  return { colors: fallback, shape: 'circle' };
}
