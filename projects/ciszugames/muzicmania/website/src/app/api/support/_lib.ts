import { adminClient, authenticate } from '../auth/2fa/_lib';
import { isUserDnd } from '@ciszunetwork/utils/presence';

export const STAFF_ROLES = new Set(['owner', 'admin', 'mod', 'bot']);
export const ACTIVE_TICKET_STATUSES = new Set(['pending', 'open', 'in_progress']);
export const TICKET_STATUSES = ['pending', 'open', 'in_progress', 'closed', 'cancelled'] as const;
export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'critical'] as const;
export const REPORT_STATUSES = ['pending', 'reviewing', 'resolved', 'dismissed', 'escalated'] as const;
export const REPORT_REASONS = ['spam', 'harassment', 'hate', 'nudity', 'impersonation', 'cheating', 'scam', 'copyright', 'stolen_content', 'other'] as const;

export interface AuthedRequestUser {
  userId: string;
  email: string;
}

export type StaffRole = 'owner' | 'admin' | 'mod' | 'bot';

export function adminDb() {
  return adminClient() as any;
}

export async function userFrom(req: Request): Promise<AuthedRequestUser | null> {
  const user = await authenticate(req);
  return user ? { userId: user.userId, email: user.email } : null;
}

export async function staffRoleOf(userId: string): Promise<StaffRole | null> {
  const admin = adminDb();
  const { data } = await admin
    .schema('public')
    .from('user_roles')
    .select('role')
    .eq('user_id', userId)
    .eq('website', 'muzicmania')
    .maybeSingle();
  const role = typeof data?.role === 'string' ? data.role : null;
  return role && STAFF_ROLES.has(role) ? (role as StaffRole) : null;
}

export async function requireStaff(req: Request): Promise<{ user: AuthedRequestUser; role: StaffRole } | null> {
  const user = await userFrom(req);
  if (!user) return null;
  const role = await staffRoleOf(user.userId);
  return role ? { user, role } : null;
}

export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || req.headers.get('x-real-ip')
    || 'unknown';
}

export function ticketRef(id: string): string {
  return `MZM-${String(id).replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

export function profileLabel(profile: { username?: string | null; display_name?: string | null } | null | undefined, fallback = 'Usuario'): string {
  if (!profile) return fallback;
  if (profile.display_name && profile.username) return `${profile.display_name} (@${profile.username})`;
  if (profile.username) return `@${profile.username}`;
  if (profile.display_name) return profile.display_name;
  return fallback;
}

export async function notifyUser(
  userId: string,
  input: { kind?: string; title: string; body: string; href?: string; metadata?: Record<string, unknown> },
): Promise<void> {
  if (!userId) return;
  const admin = adminDb();
  if (await isUserDnd(admin, userId, 'muzicmania')) return;
  await admin.schema('muzicmania').from('notifications').insert({
    user_id: userId,
    kind: input.kind ?? 'support',
    title: input.title,
    body: input.body,
    href: input.href ?? '/support',
    metadata: input.metadata ?? {},
  });
  void import('@/lib/mobilePush')
    .then(({ sendMobilePush }) =>
      sendMobilePush(admin as never, userId, {
        title: input.title,
        body: input.body,
        href: input.href ?? '/support',
        kind: input.kind ?? 'support',
      }),
    )
    .catch(() => undefined);
}

export async function notifyStaff(input: { title: string; body: string; href?: string; metadata?: Record<string, unknown> }): Promise<void> {
  const admin = adminDb();
  const { data } = await admin
    .schema('public')
    .from('user_roles')
    .select('user_id')
    .eq('website', 'muzicmania')
    .in('role', ['owner', 'admin', 'mod']);
  const ids = Array.from(new Set(((data ?? []) as Array<{ user_id?: string }>).map((row) => row.user_id).filter(Boolean))) as string[];
  if (ids.length === 0) return;
  const allowed: string[] = [];
  for (const userId of ids) {
    if (!(await isUserDnd(admin, userId, 'muzicmania'))) allowed.push(userId);
  }
  if (allowed.length === 0) return;
  await admin.schema('muzicmania').from('notifications').insert(
    allowed.map((userId) => ({
      user_id: userId,
      kind: 'support',
      title: input.title,
      body: input.body,
      href: input.href ?? '/support?tab=staff',
      metadata: input.metadata ?? {},
    })),
  );
  void import('@/lib/mobilePush')
    .then(({ sendMobilePush }) =>
      Promise.all(
        allowed.map((userId) =>
          sendMobilePush(admin as never, userId, {
            title: input.title,
            body: input.body,
            href: input.href ?? '/support?tab=staff',
            kind: 'support',
          }),
        ),
      ),
    )
    .catch(() => undefined);
}

export async function getTicket(id: string) {
  const admin = adminDb();
  const { data, error } = await admin
    .schema('muzicmania')
    .from('tickets')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data as Record<string, any> | null;
}

/** Perfil público mínimo para pintar emisor/receptor. */
export async function profilesById(ids: Array<string | null | undefined>) {
  const unique = Array.from(new Set(ids.filter((id): id is string => Boolean(id))));
  if (unique.length === 0) return new Map<string, Record<string, any>>();
  const admin = adminDb();
  const { data } = await admin
    .schema('muzicmania')
    .from('profiles')
    .select('id,username,display_name,avatar_url,level,role')
    .in('id', unique);
  return new Map(((data ?? []) as Array<Record<string, any>>).map((row) => [String(row.id), row]));
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
