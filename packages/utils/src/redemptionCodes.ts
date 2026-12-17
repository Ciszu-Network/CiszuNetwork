/**
 * Códigos de canjeo PROMO / CC — reglas puras y mensajes compartidos.
 *
 * Un PROMO se canjea una sola vez por cuenta y no se reinicia; puede usarse
 * como código promocional en los flujos generales.
 *
 * Un CC (Creator Content) NO es un PROMO: solo se canjea en la tienda de
 * MuzicMania, exige la etiqueta de cuenta `cc` y puede reutilizarse cada 24 h
 * contadas desde el último canje de la cuenta (cooldown rodante). Puede tener
 * cualquier recompensa válida, incluidos secretos. Los códigos de categoría
 * `creator` solo permiten un código activo por cuenta y se limpian diariamente.
 */

export type PromoWebsite = 'ciszunetwork' | 'ciszubot' | 'ciszukoantony' | 'muzicmania';
export type PromoKind = 'promo' | 'cc';
export type PromoCategory = 'discount' | 'automatic_item' | 'secret' | 'creator' | 'general';
export type PromoRewardType = 'secret' | 'beatz' | 'item' | 'discount' | 'plan' | 'creator' | 'custom';

export const PROMO_WEBSITES: PromoWebsite[] = ['ciszunetwork', 'ciszubot', 'ciszukoantony', 'muzicmania'];

export const PROMO_WEBSITE_LABELS: Record<PromoWebsite | 'all', string> = {
  all: 'Todas las webs',
  ciszunetwork: 'Ciszu Network',
  ciszubot: 'CiszuBot',
  ciszukoantony: 'Ciszuko Antony',
  muzicmania: 'MuzicMania',
};

export const PROMO_KIND_LABELS: Record<PromoKind, string> = {
  promo: 'PROMO',
  cc: 'CC',
};

export const PROMO_CATEGORY_LABELS: Record<PromoCategory, string> = {
  discount: 'Rebajas',
  automatic_item: 'Artículo automático',
  secret: 'Secretos',
  creator: 'Creador',
  general: 'General',
};

export interface PromoReward {
  type: PromoRewardType | string;
  channel?: string;
  params?: Record<string, unknown>;
}

export interface PromoCodePublic {
  id: string;
  code: string;
  kind: PromoKind;
  category: PromoCategory;
  description: string;
  scope_websites: string[];
  rewards: PromoReward[];
  starts_at: string;
  expires_at: string | null;
  validity_minutes: number | null;
  max_redemptions: number;
  per_account_limit: number;
  daily_reset: boolean;
  max_concurrent_accounts: number;
  allowed_countries: string[];
  blocked_countries: string[];
  allowed_user_ids: string[];
  blocked_user_ids: string[];
  required_tags: string[];
  creator_username: string | null;
  creator_label: string | null;
  created_by: string | null;
  created_by_email: string | null;
  created_by_label: string;
  created_by_role: string;
  created_website: string;
  created_via: string;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
  updated_by_email: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_by: string | null;
  approved_by_email: string | null;
  approved_at: string | null;
  approval_note: string | null;
  active: boolean;
  expired_at: string | null;
  expired_by: string | null;
  reactivated_at: string | null;
  reactivated_by: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
  times_redeemed: number;
}

export type PromoCodeStatus = 'pending' | 'rejected' | 'deleted' | 'expired' | 'scheduled' | 'active' | 'inactive';

export function promoCodeStatus(
  row: Pick<PromoCodePublic, 'approval_status' | 'deleted_at' | 'active' | 'expired_at' | 'expires_at' | 'starts_at'>,
  now = Date.now(),
): PromoCodeStatus {
  if (row.deleted_at) return 'deleted';
  if (row.approval_status === 'pending') return 'pending';
  if (row.approval_status === 'rejected') return 'rejected';
  if (!row.active || row.expired_at) return 'expired';
  if (row.expires_at && Date.parse(row.expires_at) <= now) return 'expired';
  if (row.starts_at && Date.parse(row.starts_at) > now) return 'scheduled';
  return 'active';
}

export function isValidPromoCode(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const code = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{2,20}$/.test(code)) return null;
  return code;
}

export function normalizePromoCategory(value: unknown): PromoCategory | null {
  if (typeof value !== 'string') return null;
  const raw = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');
  if (raw === 'rebajas' || raw === 'descuento' || raw === 'discount' || raw === 'discounts') return 'discount';
  if (
    raw === 'articulo_automatico' ||
    raw === 'automatic_item' ||
    raw === 'item_automatico' ||
    raw === 'automatic' ||
    raw === 'articulo'
  ) {
    return 'automatic_item';
  }
  if (raw === 'secretos' || raw === 'secreto' || raw === 'secret' || raw === 'secrets') return 'secret';
  if (raw === 'creator' || raw === 'creador' || raw === 'creadores') return 'creator';
  if (raw === 'general' || raw === 'normal' || raw === 'promo') return 'general';
  return null;
}

export function normalizePromoRewardType(value: unknown): PromoRewardType | null {
  if (typeof value !== 'string') return null;
  const raw = value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s-]+/g, '_');
  if (raw === 'secreto' || raw === 'secret' || raw === 'secrets') return 'secret';
  if (raw === 'beatz' || raw === 'puntos' || raw === 'points' || raw === 'beats') return 'beatz';
  if (raw === 'articulo' || raw === 'item' || raw === 'automatic_item' || raw === 'item_automatico') return 'item';
  if (raw === 'descuento' || raw === 'rebaja' || raw === 'discount') return 'discount';
  if (raw === 'plan' || raw === 'premium' || raw === 'suscripcion') return 'plan';
  if (raw === 'creador' || raw === 'creator') return 'creator';
  if (raw === 'custom' || raw === 'personalizado') return 'custom';
  return null;
}

export function normalizePromoChannel(value: unknown, fallback: string = 'all'): string | null {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string') return null;
  const raw = value.trim().toLowerCase().replace(/[\s-]+/g, '');
  if (raw === 'all' || raw === 'global' || raw === 'todas' || raw === 'todaslaswebs') return 'all';
  if (raw === 'ciszu' || raw === 'network' || raw === 'ciszunetwork') return 'ciszunetwork';
  if (raw === 'bot' || raw === 'ciszubot') return 'ciszubot';
  if (raw === 'antony' || raw === 'ciszukoantony') return 'ciszukoantony';
  if (raw === 'muzic' || raw === 'muzicmania') return 'muzicmania';
  return null;
}

const BAD_WORDS = [
  'puta', 'puto', 'putamadre', 'polla', 'pendejo', 'pendeja', 'marica', 'maricon',
  'gilipollas', 'cabron', 'cabrona', 'mierda', 'joder', 'jodete', 'coño', 'cono',
  'verga', 'chucha', 'malparido', 'hijueputa', 'hijodeputa', 'hpta', 'pirobo',
  'gonorrea', 'careverga', 'perra', 'zorra', 'imbecil', 'estupido', 'estupida',
  'tarado', 'tarada', 'subnormal', 'retrasado', 'retrasada', 'mongolo', 'mongola',
  'idiota', 'tarugo', 'pajero', 'pajera', 'cagado', 'cagada', 'culo', 'culero',
  'culera', 'tonto', 'tonta', 'boludo', 'boluda', 'pelotudo', 'pelotuda', 'forro',
  'follar', 'chinga', 'chingada', 'pinche', 'pendejada', 'webon', 'güey', 'wey',
  'ojete', 'panocha', 'concha', 'cagate', 'maldito', 'maldita',
  'fuck', 'fucking', 'fucker', 'motherfucker', 'shit', 'bitch', 'asshole',
  'bastard', 'dick', 'cunt', 'whore', 'slut', 'pussy', 'cock', 'faggot', 'fag',
  'nigger', 'nigga', 'retard', 'retarded', 'moron', 'idiot', 'stupid', 'damn',
  'bullshit', 'dumbass', 'jackass', 'douchebag', 'wanker', 'prick', 'twat',
  'bollocks', 'wank', 'screw', 'sonofabitch', 'goddamn', 'goddamnit',
];

function normalizeForBadWords(text: string): string {
  return text
    .toLowerCase()
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/7/g, 't')
    .replace(/8/g, 'b')
    .replace(/[^a-z]/g, '');
}

/** Devuelve la palabra prohibida detectada en el código, o null si está limpio. */
export function detectPromoBadWord(code: string): string | null {
  const normalized = normalizeForBadWords(code);
  if (!normalized) return null;
  for (const word of BAD_WORDS) {
    if (normalized.includes(normalizeForBadWords(word))) return word;
  }
  return null;
}

export function formatRelativeEs(iso: string | number | Date, now = Date.now()): string {
  const ts = typeof iso === 'number' ? iso : new Date(iso).getTime();
  const diffMs = Math.max(0, now - ts);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'hace un momento';
  if (minutes < 60) return `hace ${minutes} minuto${minutes === 1 ? '' : 's'}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} hora${hours === 1 ? '' : 's'}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `hace ${days} día${days === 1 ? '' : 's'}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `hace ${months} mes${months === 1 ? '' : 'es'}`;
  const years = Math.floor(months / 12);
  return `hace ${years} año${years === 1 ? '' : 's'}`;
}

export interface PromoErrorContext {
  expiresAt?: string | null;
  expiredAt?: string | null;
  startsAt?: string | null;
  timesRedeemed?: number;
  maxRedemptions?: number;
  country?: string | null;
}

export const PROMO_ERROR_MESSAGES = {
  unauthorized: 'Inicia sesión para canjear este código.',
  invalid_code: 'Código inválido o inexistente. Debe tener entre 2 y 20 caracteres (solo MAYÚSCULAS y números).',
  wrong_scope: 'Este código no puede canjearse en esta web porque su alcance está restringido a otra.',
  expired: 'Este código ya expiró.',
  not_started: 'Este código aún no está activo.',
  account_filtered:
    'Tu cuenta no cumple los filtros de este código (país, etiqueta requerida o lista de cuentas permitidas).',
  limit_reached: 'Se alcanzó el límite máximo de usuarios/canjes de este código.',
  already_redeemed: 'Ya canjeaste este código PROMO en esta cuenta; no se puede volver a usar.',
  already_has_item: 'Ya tienes este artículo exacto en tu inventario; no es necesario canjearlo de nuevo.',
  already_has_discount: 'Ya tienes activo este descuento exacto; no es necesario canjearlo de nuevo.',
  already_has_plan: 'Ya tienes activo este plan exacto; no es necesario canjearlo de nuevo.',
  daily_cooldown: 'Ya canjeaste este código CC. Podrás reutilizarlo 24 horas después de tu último canje.',
  cc_store_only: 'Los códigos CC (Creator Content) solo se canjean en la tienda de MuzicMania; no funcionan como PROMO en otros lugares.',
  creator_code_active:
    'Ya tienes un código de creador activo. Quítalo antes de agregar otro (solo se permite 1 activo por cuenta).',
  concurrency_limit: 'Se alcanzó el límite de cuentas simultáneas de este código CC. Intenta más tarde.',
  not_approved: 'Este código está pendiente de aprobación por un superior.',
  no_site: 'Debes iniciar sesión para canjear este código.',
  invalid_site: 'Web no válida.',
  successful: 'Código canjeado. Recompensa entregada automáticamente.',
} as const;

export function promoErrorMessage(code: string, ctx: PromoErrorContext = {}): string {
  if (code === 'expired') {
    const ref = ctx.expiredAt || ctx.expiresAt;
    if (ref) {
      const ts = Date.parse(ref);
      if (Number.isFinite(ts) && ts <= Date.now()) return `Este código expiró ${formatRelativeEs(ref)}.`;
    }
    return PROMO_ERROR_MESSAGES.expired;
  }
  if (code === 'limit_reached' && ctx.maxRedemptions && ctx.timesRedeemed !== undefined) {
    return `Se alcanzó el límite máximo de este código (${ctx.timesRedeemed}/${ctx.maxRedemptions} canjes usados).`;
  }
  if (code === 'not_started' && ctx.startsAt) {
    return `Este código aún no está activo; comienza el ${new Date(ctx.startsAt).toLocaleString('es-VE')}.`;
  }
  if (code in PROMO_ERROR_MESSAGES) {
    return PROMO_ERROR_MESSAGES[code as keyof typeof PROMO_ERROR_MESSAGES];
  }
  return 'No se pudo canjear el código. Intenta de nuevo más tarde.';
}

export function describePromoReward(reward: PromoReward): string {
  const type = normalizePromoRewardType(reward.type) ?? 'custom';
  const p = (reward.params ?? {}) as Record<string, unknown>;
  const channel = typeof reward.channel === 'string' ? reward.channel : 'all';
  if (type === 'secret') {
    const label = typeof p.channel_name === 'string' ? p.channel_name : typeof p.message === 'string' ? p.message : 'Secreto desbloqueado';
    return `Secreto: ${label}`;
  }
  if (type === 'beatz') {
    const amount = Number(p.amount ?? p.points ?? 0);
    return `+${amount} Beatz (vía MuzicMania)`;
  }
  if (type === 'item') {
    const name = typeof p.name === 'string' ? p.name : typeof p.item_name === 'string' ? p.item_name : typeof p.item_slug === 'string' ? p.item_slug : 'Artículo';
    return `Artículo: ${name}`;
  }
  if (type === 'discount') {
    const percent = Number(p.percent ?? p.discount_percent ?? 0);
    const linkedCode = typeof p.discount_code === 'string' ? p.discount_code : typeof p.discount_id === 'string' && !percent ? p.discount_id : '';
    if (linkedCode && percent <= 0) {
      return `Descuento particular vinculado: ${linkedCode}${typeof p.reason === 'string' && p.reason ? ` (${p.reason})` : ''}`;
    }
    return `Descuento ${percent}%${linkedCode ? ` [${linkedCode}]` : ''}${typeof p.applies_to === 'string' && p.applies_to ? ` en ${p.applies_to}` : ''}${typeof p.reason === 'string' && p.reason ? ` · ${p.reason}` : ''}`;
  }
  if (type === 'plan') {
    return `Plan ${typeof p.plan === 'string' ? p.plan : 'Premium'} (${channel === 'ciszubot' ? 'CiszuBot' : 'MuzicMania'})`;
  }
  if (type === 'creator') {
    return `Código de creador${typeof p.label === 'string' ? `: ${p.label}` : ''}`;
  }
  return `Recompensa ${type}`;
}
