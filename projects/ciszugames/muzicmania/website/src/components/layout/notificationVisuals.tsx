import type { ReactNode } from 'react';
import { Icon } from '@ciszu/ui';
import type { ShopItem } from '@/lib/economy/types';

export interface NotificationKindVisual {
  label: string;
  icon: string;
  tile: string;
  pill: string;
}

const META: Record<string, NotificationKindVisual> = {
  achievement: {
    label: 'Logros',
    icon: 'star',
    tile: 'border-amber-300/35 bg-amber-400/15 text-amber-300',
    pill: 'border-amber-300/35 bg-amber-400/10 text-amber-200',
  },
  social: {
    label: 'Social',
    icon: 'people',
    tile: 'border-cyan-300/35 bg-cyan-400/15 text-cyan-300',
    pill: 'border-cyan-300/35 bg-cyan-400/10 text-cyan-200',
  },
  friend: {
    label: 'Amistad',
    icon: 'people',
    tile: 'border-fuchsia-300/35 bg-fuchsia-400/15 text-fuchsia-300',
    pill: 'border-fuchsia-300/35 bg-fuchsia-400/10 text-fuchsia-200',
  },
  commerce: {
    label: 'Compras',
    icon: 'money',
    tile: 'border-violet-300/35 bg-violet-400/15 text-violet-300',
    pill: 'border-violet-300/35 bg-violet-400/10 text-violet-200',
  },
  security: {
    label: 'Seguridad',
    icon: 'security',
    tile: 'border-rose-300/35 bg-rose-400/15 text-rose-300',
    pill: 'border-rose-300/35 bg-rose-400/10 text-rose-200',
  },
  support: {
    label: 'Soporte',
    icon: 'message',
    tile: 'border-sky-300/35 bg-sky-400/15 text-sky-300',
    pill: 'border-sky-300/35 bg-sky-400/10 text-sky-200',
  },
  system: {
    label: 'Sistema',
    icon: 'bell',
    tile: 'border-cyan-300/35 bg-cyan-400/15 text-cyan-300',
    pill: 'border-cyan-300/35 bg-cyan-400/10 text-cyan-200',
  },
  update: {
    label: 'Actualizaciones',
    icon: 'download',
    tile: 'border-orange-300/35 bg-orange-400/15 text-orange-300',
    pill: 'border-orange-300/35 bg-orange-400/10 text-orange-200',
  },
  error: {
    label: 'Errores',
    icon: 'security',
    tile: 'border-rose-300/35 bg-rose-400/15 text-rose-300',
    pill: 'border-rose-300/35 bg-rose-400/10 text-rose-200',
  },
  account: {
    label: 'Cuenta',
    icon: 'user',
    tile: 'border-emerald-300/35 bg-emerald-400/15 text-emerald-300',
    pill: 'border-emerald-300/35 bg-emerald-400/10 text-emerald-200',
  },
};

export function notificationKindVisual(kind: string): NotificationKindVisual {
  return META[kind] ?? META.system;
}

export function NotificationKindIcon({ kind, size = 15 }: { kind: string; size?: number }): ReactNode {
  const visual = notificationKindVisual(kind);
  return (
    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${visual.tile}`}>
      <Icon name={visual.icon} size={size} />
    </span>
  );
}

export function BroomIcon({ size = 13, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m14.5 3.5 6 6" />
      <path d="M12.5 6.5 17.5 11.5 9 20H4l-1.5 1.5V17l9.5-9.5Z" />
      <path d="m9 10 5 5M6.5 17 9 14.5" />
    </svg>
  );
}

/** Reconstruye el artículo de una notificación de obtención para abrir su detalle. */
export function notificationItemFromMetadata(metadata: Record<string, unknown> | null | undefined): ShopItem | null {
  if (!metadata) return null;
  const slug = typeof metadata.item_slug === 'string' ? metadata.item_slug : (typeof metadata.itemSlug === 'string' ? metadata.itemSlug : '');
  const name = typeof metadata.item_name === 'string' ? metadata.item_name : (typeof metadata.name === 'string' ? metadata.name : '');
  if (!slug || !name) return null;
  const categoryRaw = typeof metadata.category === 'string' ? metadata.category : 'title';
  const rarityRaw = typeof metadata.rarity === 'string' ? metadata.rarity : 'common';
  const validCategory = ['arrow_skin', 'particle_skin', 'character_skin', 'profile_banner', 'profile_frame', 'title', 'bundle', 'booster'].includes(categoryRaw) ? categoryRaw : 'title';
  const validRarity = ['common', 'rare', 'epic', 'legendary'].includes(rarityRaw) ? rarityRaw : 'common';
  return {
    id: typeof metadata.item_id === 'string' ? metadata.item_id : slug,
    slug,
    name,
    description: typeof metadata.description === 'string' ? metadata.description : '',
    category: validCategory as ShopItem['category'],
    rarity: validRarity as ShopItem['rarity'],
    price_points: 0,
    asset_key: typeof metadata.asset_key === 'string' ? metadata.asset_key : slug,
    metadata: (metadata.metadata && typeof metadata.metadata === 'object' ? metadata.metadata as Record<string, unknown> : null),
    owned: true,
    permanent_owned: true,
    equippedSlot: null,
  };
}
