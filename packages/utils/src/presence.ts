export type PresenceStatus = 'active' | 'dnd' | 'offline';
export type PresenceDevice = 'desktop' | 'mobile' | 'tablet' | 'other';
export type PresenceClient = 'web' | 'launcher' | 'mobile';

export interface PresenceRow {
  user_id: string;
  website: string;
  client: PresenceClient;
  status: PresenceStatus;
  device: PresenceDevice;
  updated_at: string;
}

export interface EffectivePresence {
  status: PresenceStatus;
  device: PresenceDevice;
  client: PresenceClient;
  website: string;
  updated_at: string | null;
  private: boolean;
}

function normalizeStatus(value: unknown): PresenceStatus {
  return value === 'dnd' || value === 'offline' ? value : 'active';
}

function normalizeDevice(value: unknown): PresenceDevice {
  return value === 'mobile' || value === 'tablet' || value === 'other' ? value : 'desktop';
}

function normalizeClient(value: unknown): PresenceClient {
  return value === 'launcher' ? 'launcher' : value === 'mobile' ? 'mobile' : 'web';
}

async function isPrivateAccount(admin: any, userId: string): Promise<boolean> {
  const { data } = await admin
    .schema('public')
    .from('account_privacy')
    .select('visibility')
    .eq('user_id', userId)
    .maybeSingle();
  return String((data as { visibility?: string } | null)?.visibility ?? '').toLowerCase() === 'private';
}

/** Filas de presencia del usuario en un servicio, con la privacidad aplicada. */
export async function presenceForUser(
  admin: any,
  userId: string,
  website: string,
): Promise<EffectivePresence[]> {
  const [rowsRes, privateAccount] = await Promise.all([
    admin
      .schema('public')
      .from('user_presence')
      .select('user_id,website,client,status,device,updated_at')
      .eq('user_id', userId)
      .eq('website', website)
      .order('updated_at', { ascending: false }),
    isPrivateAccount(admin, userId),
  ]);

  const rows = (rowsRes.data ?? []) as PresenceRow[];
  if (rows.length === 0) {
    return [{
      status: privateAccount ? 'offline' : 'active',
      device: 'desktop',
      client: 'web',
      website,
      updated_at: null,
      private: privateAccount,
    }];
  }

  return rows.map((row) => ({
    status: privateAccount ? 'offline' : normalizeStatus(row.status),
    device: normalizeDevice(row.device),
    client: normalizeClient(row.client),
    website: row.website,
    updated_at: row.updated_at ?? null,
    private: privateAccount,
  }));
}

export async function presenceBatch(
  admin: any,
  userIds: string[],
  website: string,
): Promise<Record<string, EffectivePresence>> {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  if (unique.length === 0) return {};
  const { data } = await admin
    .schema('public')
    .from('user_presence')
    .select('user_id,website,client,status,device,updated_at')
    .in('user_id', unique)
    .eq('website', website)
    .order('updated_at', { ascending: false });

  const { data: privacy } = await admin
    .schema('public')
    .from('account_privacy')
    .select('user_id,visibility')
    .in('user_id', unique);
  const privateIds = new Set(
    ((privacy ?? []) as Array<{ user_id?: string; visibility?: string }>)
      .filter((row) => String(row.visibility ?? '').toLowerCase() === 'private')
      .map((row) => String(row.user_id)),
  );

  const out: Record<string, EffectivePresence> = {};
  for (const row of (data ?? []) as PresenceRow[]) {
    if (out[row.user_id]) continue;
    const isPrivate = privateIds.has(row.user_id);
    out[row.user_id] = {
      status: isPrivate ? 'offline' : normalizeStatus(row.status),
      device: normalizeDevice(row.device),
      client: normalizeClient(row.client),
      website: row.website,
      updated_at: row.updated_at ?? null,
      private: isPrivate,
    };
  }
  for (const userId of unique) {
    if (!out[userId]) {
      out[userId] = {
        status: privateIds.has(userId) ? 'offline' : 'active',
        device: 'desktop',
        client: 'web',
        website,
        updated_at: null,
        private: privateIds.has(userId),
      };
    }
  }
  return out;
}

export async function upsertPresence(
  admin: any,
  input: {
    userId: string;
    website: string;
    client: PresenceClient;
    status: PresenceStatus;
    device: PresenceDevice;
  },
): Promise<EffectivePresence> {
  const privateAccount = await isPrivateAccount(admin, input.userId);
  const status: PresenceStatus = privateAccount ? 'offline' : input.status;
  const { error } = await admin
    .schema('public')
    .from('user_presence')
    .upsert({
      user_id: input.userId,
      website: input.website,
      client: input.client,
      status,
      device: input.device,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id,website,client' });
  if (error) throw new Error(error.message);
  return {
    status,
    device: input.device,
    client: input.client,
    website: input.website,
    updated_at: new Date().toISOString(),
    private: privateAccount,
  };
}

export async function isUserDnd(admin: any, userId: string, website: string): Promise<boolean> {
  const rows = await presenceForUser(admin, userId, website);
  return rows.some((row) => row.status === 'dnd');
}

export async function isUserOffline(admin: any, userId: string, website: string): Promise<boolean> {
  const rows = await presenceForUser(admin, userId, website);
  return rows.every((row) => row.status === 'offline');
}
