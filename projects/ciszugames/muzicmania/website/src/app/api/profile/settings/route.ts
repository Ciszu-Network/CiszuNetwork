import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createRateLimiter, parseJsonBody, firstZodMessage } from '@ciszunetwork/utils';
import { adminClient, authenticate } from '../../auth/2fa/_lib';
import { isForbiddenUrl } from '@/lib/automod';
import { checkContentGuard, moderateContentForContext } from '@/lib/automodServer';
import { isBotAccount } from '@/lib/botAccounts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const limiter = createRateLimiter({ windowMs: 60_000, max: 30 });

const LANGUAGES = ['es', 'en', 'pt', 'fr', 'de', 'it', 'ja', 'ko', 'zh', 'ru', 'ar', 'hi'] as const;
const safeText = (max: number) => z.string().trim().max(max).refine(
  (value) => !/[<>\u0000-\u001F]/.test(value),
  'invalid_characters',
);
const httpsUrl = z.string().trim().max(500).refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}, 'invalid_url');
const nullableUrl = z.union([httpsUrl, z.literal(''), z.null()]).optional();
const labelSkin = z.union([
  z.string().regex(/^#[0-9a-fA-F]{6}$/),
  z.literal('rainbow'),
  z.literal(''),
  z.null(),
]).optional();
const FREE_PROFILE_FRAMES = new Set([
  'default',
  'muzicmania',
  'aurora',
  'sunset',
  'ocean',
  'ember',
  'prism',
  'monochrome',
  'royal',
]);
const socialLink = z.union([httpsUrl, z.literal(''), z.null()]).optional();
const socialLinks = z.object({
  website: socialLink,
  x: socialLink,
  youtube: socialLink,
  twitch: socialLink,
  instagram: socialLink,
  github: socialLink,
  discord: socialLink,
}).partial().optional();

const schema = z.object({
  display_name: safeText(40).min(1).optional(),
  bio: safeText(160).optional(),
  banner_url: nullableUrl,
  banner_opacity: z.number().min(0).max(1).optional(),
  banner_zoom: z.number().min(1).max(3).optional(),
  avatar_url: nullableUrl,
  country: z.union([z.string().regex(/^[A-Z]{2}$/), z.literal(''), z.null()]).optional(),
  languages: z.array(z.enum(LANGUAGES)).max(10).optional(),
  label_skin: labelSkin,
  label_skin_animated: z.boolean().optional(),
  profile_frame: z.string().trim().min(1).max(60).optional(),
  equipped_title: z.union([z.string().trim().max(60), z.literal(''), z.null()]).optional(),
  social_links: socialLinks,
  dm_privacy: z.enum(['everyone', 'friends', 'nobody']).optional(),
  show_online_status: z.boolean().optional(),
  show_last_seen: z.boolean().optional(),
  season_decorations: z.boolean().optional(),
  agenda_preferences: z.object({
    disabled_ids: z.array(z.string().trim().max(100)).max(200).optional(),
    disabled_systems: z.array(z.enum(['season', 'pass', 'event', 'decoration'])).max(4).optional(),
  }).optional(),
});

function normalizeUrl(value: string | null | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

export async function GET(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden personalizar su perfil.' }, { status: 403 });
  }
  const { data, error } = await admin.schema('muzicmania').from('profiles')
    .select('display_name,bio,banner_url,banner_opacity,banner_zoom,avatar_url,country,languages,role,created_at,email_verified,label_skin,label_skin_animated,profile_frame,equipped_title,social_links,dm_privacy,show_online_status,show_last_seen,season_decorations,agenda_preferences')
    .eq('id', user.userId).maybeSingle();
  if (error) return NextResponse.json({ error: 'profile_load_failed' }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'not_found' }, { status: 404 });
  return NextResponse.json({ profile: data }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(req: NextRequest) {
  const user = await authenticate(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!limiter.allow(ip).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const parsed = await parseJsonBody(req, schema);
  if (!parsed.success) return NextResponse.json({ error: 'invalid_body', issue: firstZodMessage(parsed.error) }, { status: 400 });

  const admin = adminClient() as any;
  if (await isBotAccount(admin, user.userId)) {
    return NextResponse.json({ error: 'bot_account_restricted', message: 'Las cuentas bot no pueden personalizar su perfil.' }, { status: 403 });
  }
  const guard = await checkContentGuard(admin, user.userId);
  if (!guard.ok) {
    return NextResponse.json({ error: 'automod_restricted', message: guard.message, sanction: guard.sanction ?? null }, { status: 403 });
  }
  const checks: Array<{ field: string; content: string; context: 'profile_name' | 'profile_bio' | 'profile_link' }> = [];
  if (parsed.data.display_name !== undefined) checks.push({ field: 'display_name', content: parsed.data.display_name, context: 'profile_name' });
  if (parsed.data.bio !== undefined) checks.push({ field: 'bio', content: parsed.data.bio, context: 'profile_bio' });
  if (parsed.data.avatar_url) checks.push({ field: 'avatar_url', content: parsed.data.avatar_url, context: 'profile_link' });
  if (parsed.data.banner_url) checks.push({ field: 'banner_url', content: parsed.data.banner_url, context: 'profile_link' });
  if (parsed.data.social_links) {
    for (const [key, value] of Object.entries(parsed.data.social_links)) {
      if (typeof value === 'string' && value.length > 0) checks.push({ field: `social_links.${key}`, content: value, context: 'profile_link' });
    }
  }
  for (const check of checks) {
    const result = await moderateContentForContext(admin, { userId: user.userId, content: check.content, context: check.context });
    if (!result.ok) {
      return NextResponse.json(
        { error: 'automod_blocked', field: check.field, issue: result.message, message: result.message, categories: result.categories ?? [], moderation: result.moderation ?? null },
        { status: 422 },
      );
    }
  }
  if (parsed.data.avatar_url && isForbiddenUrl(parsed.data.avatar_url)) {
    return NextResponse.json({ error: 'forbidden_link', field: 'avatar_url', message: 'Automod bloqueó este enlace de imagen.' }, { status: 422 });
  }
  if (parsed.data.banner_url && isForbiddenUrl(parsed.data.banner_url)) {
    return NextResponse.json({ error: 'forbidden_link', field: 'banner_url', message: 'Automod bloqueó este enlace de imagen.' }, { status: 422 });
  }
  const update: Record<string, unknown> = {};
  if (parsed.data.display_name !== undefined) update.display_name = parsed.data.display_name;
  if (parsed.data.bio !== undefined) update.bio = parsed.data.bio;
  if (parsed.data.banner_url !== undefined) update.banner_url = normalizeUrl(parsed.data.banner_url);
  if (parsed.data.banner_opacity !== undefined) update.banner_opacity = parsed.data.banner_opacity;
  if (parsed.data.banner_zoom !== undefined) update.banner_zoom = parsed.data.banner_zoom;
  if (parsed.data.avatar_url !== undefined) update.avatar_url = normalizeUrl(parsed.data.avatar_url);
  if (parsed.data.country !== undefined) update.country = parsed.data.country || null;
  if (parsed.data.languages !== undefined) update.languages = Array.from(new Set(parsed.data.languages));
  if (parsed.data.label_skin !== undefined) {
    const nextLabelSkin: string | null = parsed.data.label_skin || null;
    if (nextLabelSkin === 'rainbow') {
      let allowed = false;
      try {
        const { data: roleRow } = await admin.schema('public').from('user_roles')
          .select('role').eq('user_id', user.userId).eq('website', 'muzicmania').maybeSingle();
        allowed = String(roleRow?.role ?? '').toLowerCase() === 'owner';
      } catch { allowed = false; }
      if (!allowed) {
        try {
          const { data: ownedRainbow } = await admin.schema('muzicmania').from('user_inventory')
            .select('item_id, shop_items!inner(category, asset_key)')
            .eq('user_id', user.userId)
            .eq('shop_items.category', 'title')
            .eq('shop_items.asset_key', 'title_staff_owner')
            .maybeSingle();
          allowed = Boolean(ownedRainbow);
        } catch { allowed = false; }
      }
      if (!allowed) {
        return NextResponse.json({ error: 'label_skin_not_owned', message: 'La skin rainbow es un cosmético de rango Owner.' }, { status: 403 });
      }
    }
    update.label_skin = nextLabelSkin;
  }
  if (parsed.data.label_skin_animated !== undefined) update.label_skin_animated = parsed.data.label_skin_animated;
  if (parsed.data.dm_privacy !== undefined) update.dm_privacy = parsed.data.dm_privacy;
  if (parsed.data.show_online_status !== undefined) update.show_online_status = parsed.data.show_online_status;
  if (parsed.data.show_last_seen !== undefined) update.show_last_seen = parsed.data.show_last_seen;
  if (parsed.data.season_decorations !== undefined) update.season_decorations = parsed.data.season_decorations;
  if (parsed.data.agenda_preferences !== undefined) {
    update.agenda_preferences = {
      disabled_ids: Array.from(new Set(parsed.data.agenda_preferences.disabled_ids ?? [])).slice(0, 200),
      disabled_systems: Array.from(new Set(parsed.data.agenda_preferences.disabled_systems ?? [])),
    };
  }
  if (parsed.data.social_links !== undefined) {
    const clean = Object.fromEntries(
      Object.entries(parsed.data.social_links).filter(([, value]) => typeof value === 'string' && value.length > 0),
    );
    update.social_links = clean;
  }

  // Marcos premium y títulos: solo pueden equiparse si están en el inventario.
  type InventoryJoinRow = {
    item_id: string;
    equipped_slot: string | null;
    shop_items?: { category?: string; asset_key?: string } | null;
  };
  let inventoryRows: InventoryJoinRow[] | null = null;
  const loadInventory = async () => {
    if (inventoryRows) return inventoryRows;
    const { data: rows, error: invError } = await admin
      .schema('muzicmania')
      .from('user_inventory')
      .select('item_id,equipped_slot,shop_items(id,category,asset_key)')
      .eq('user_id', user.userId);
    if (invError) throw new Error('inventory_lookup_failed');
    inventoryRows = (rows ?? []) as unknown as InventoryJoinRow[];
    return inventoryRows;
  };
  try {
    if (parsed.data.profile_frame !== undefined) {
      const frame = parsed.data.profile_frame || 'default';
      if (!FREE_PROFILE_FRAMES.has(frame)) {
        const rows = await loadInventory();
        const owned = rows.find((row) => row.shop_items?.category === 'profile_frame' && row.shop_items?.asset_key === frame);
        if (!owned) {
          return NextResponse.json({ error: 'frame_not_owned', message: 'Ese marco no está en tu inventario. Cómpralo en Twangies.' }, { status: 403 });
        }
        const frameRows = rows.filter((row) => row.shop_items?.category === 'profile_frame' && row.equipped_slot);
        for (const row of frameRows) {
          await admin.schema('muzicmania').from('user_inventory')
            .update({ equipped_slot: null }).eq('user_id', user.userId).eq('item_id', row.item_id);
        }
        await admin.schema('muzicmania').from('user_inventory')
          .update({ equipped_slot: 'profile_frame' }).eq('user_id', user.userId).eq('item_id', owned.item_id);
      } else {
        // Marco gratuito: desequipa cualquier marco premium del inventario.
        const rows = await loadInventory();
        const frameRows = rows.filter((row) => row.shop_items?.category === 'profile_frame' && row.equipped_slot);
        for (const row of frameRows) {
          await admin.schema('muzicmania').from('user_inventory')
            .update({ equipped_slot: null }).eq('user_id', user.userId).eq('item_id', row.item_id);
        }
      }
      update.profile_frame = frame || 'default';
    }

    if (parsed.data.equipped_title !== undefined) {
      const rawTitle = parsed.data.equipped_title;
      const rawTrimmed = typeof rawTitle === 'string' ? rawTitle.trim() : '';
      const title = rawTrimmed === 'default' ? '' : rawTrimmed;
      const rows = await loadInventory();
      const titleRows = rows.filter((row) => row.shop_items?.category === 'title' && row.equipped_slot);
      for (const row of titleRows) {
        await admin.schema('muzicmania').from('user_inventory')
          .update({ equipped_slot: null }).eq('user_id', user.userId).eq('item_id', row.item_id);
      }
      if (title) {
        const owned = rows.find((row) => row.shop_items?.category === 'title' && row.shop_items?.asset_key === title);
        if (!owned) {
          return NextResponse.json({ error: 'title_not_owned', message: 'Ese título no está en tu inventario. Cómpralo en Twangies.' }, { status: 403 });
        }
        await admin.schema('muzicmania').from('user_inventory')
          .update({ equipped_slot: 'title' }).eq('user_id', user.userId).eq('item_id', owned.item_id);
        update.equipped_title = title;
        update.label_skin = null;
      } else {
        update.equipped_title = null;
      }
    }
  } catch {
    return NextResponse.json({ error: 'cosmetic_sync_failed' }, { status: 500 });
  }

  if (Object.keys(update).length === 0) return NextResponse.json({ error: 'empty_update' }, { status: 400 });

  const { data, error } = await admin.schema('muzicmania').from('profiles')
    .update(update).eq('id', user.userId)
    .select('display_name,bio,banner_url,banner_opacity,banner_zoom,avatar_url,country,languages,role,created_at,email_verified,label_skin,label_skin_animated,profile_frame,equipped_title,social_links,dm_privacy,show_online_status,show_last_seen,season_decorations,agenda_preferences')
    .maybeSingle();
  if (error) return NextResponse.json({ error: 'profile_update_failed' }, { status: 500 });
  return NextResponse.json({ profile: data });
}
