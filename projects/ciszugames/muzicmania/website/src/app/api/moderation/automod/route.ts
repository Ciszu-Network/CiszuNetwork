import { NextRequest, NextResponse } from 'next/server';
import { createRateLimiter } from '@ciszunetwork/utils';
import { adminDb, clientIp, requireStaff } from '../../support/_lib';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ windowMs: 60_000, max: 60 });

type Row = Record<string, any>;

/**
 * Panel staff · Automod y auditoría de chats.
 * Devuelve detecciones de Automod, archivo atemporal de mensajes (incluidos
 * mensajes borrados) y sanciones activas. Solo staff de MuzicMania.
 */
export async function GET(req: NextRequest) {
  const staff = await requireStaff(req);
  if (!staff) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  if (!limiter.allow(clientIp(req)).allowed) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });

  const url = new URL(req.url);
  const view = url.searchParams.get('view') ?? 'detections';
  const q = (url.searchParams.get('q') ?? '').trim().slice(0, 80);
  const scope = (url.searchParams.get('scope') ?? '').trim().slice(0, 40);
  const deletedOnly = url.searchParams.get('deleted') === '1';
  const limit = Math.min(150, Math.max(10, Number(url.searchParams.get('limit') ?? '60') || 60));
  const admin = adminDb();

  try {
    if (view === 'archive') {
      let query = admin.schema('muzicmania').from('chat_message_archive')
        .select('id,message_id,scope,room_id,group_id,sender_id,sender_username,sender_display_name,recipient_id,content,message_type,metadata,created_at,archived_at,edited_at,deleted_at,deleted_reason')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (scope && ['global', 'room', 'group', 'dm', 'blog'].includes(scope)) query = query.eq('scope', scope);
      if (deletedOnly) query = query.not('deleted_at', 'is', null);
      if (q) query = query.or(`content.ilike.%${q.replace(/[%_(),]/g, ' ')}%,sender_username.ilike.%${q.replace(/[%_(),]/g, ' ')}%`);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return NextResponse.json({ archive: (data ?? []) as Row[], staff: staff.role }, { headers: { 'Cache-Control': 'no-store' } });
    }

    if (view === 'sanctions') {
      const target = url.searchParams.get('target') ?? '';
      const profile = target ? await admin.schema('muzicmania').from('profiles').select('id,username,display_name').ilike('username', target.replace(/^@/, '')).maybeSingle() : { data: null };
      if (profile.data?.id) {
        const [{ data: manual }, { data: ac }] = await Promise.all([
          admin.schema('public').from('sanctions').select('*').eq('user_id', profile.data.id).order('created_at', { ascending: false }).limit(40),
          admin.schema('anticheat').from('sanctions').select('*').eq('user_id', profile.data.id).order('created_at', { ascending: false }).limit(40),
        ]);
        return NextResponse.json({ sanctions: [...((manual ?? []) as Row[]).map((r) => ({ ...r, source: 'manual' })), ...((ac ?? []) as Row[]).map((r) => ({ ...r, source: 'anticheat' }))], target: profile.data }, { headers: { 'Cache-Control': 'no-store' } });
      }
      const { data } = await admin.schema('public').from('sanctions').select('*').order('created_at', { ascending: false }).limit(limit);
      return NextResponse.json({ sanctions: (data ?? []) as Row[] }, { headers: { 'Cache-Control': 'no-store' } });
    }

    let query = admin.schema('muzicmania').from('automod_detections')
      .select('id,user_id,scope,room_id,group_id,message_id,chat_key,content,censored_content,matched_terms,categories,severity,weight,action,sanction_id,actor,metadata,created_at')
      .order('created_at', { ascending: false })
      .limit(limit);
    if (scope) query = query.ilike('scope', `%${scope.replace(/[%_]/g, '')}%`);
    if (q) query = query.or(`content.ilike.%${q.replace(/[%_(),]/g, ' ')}%,scope.ilike.%${q.replace(/[%_(),]/g, ' ')}%`);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as Row[];
    const userIds = Array.from(new Set(rows.map((row) => String(row.user_id ?? '')).filter(Boolean)));
    const { data: profiles } = userIds.length
      ? await admin.schema('muzicmania').from('profiles').select('id,username,display_name,avatar_url').in('id', userIds)
      : { data: [] };
    const profileMap = new Map(((profiles ?? []) as Row[]).map((p) => [String(p.id), p]));
    return NextResponse.json({
      detections: rows.map((row) => ({ ...row, user: profileMap.get(String(row.user_id)) ?? null })),
      staff: staff.role,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'automod_load_failed' }, { status: 500 });
  }
}
