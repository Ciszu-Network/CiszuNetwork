/**
 * Cuentas bot oficiales del ecosistema: public.user_roles.role = 'bot' en
 * cualquier website. Las cuentas de testing NO son bots.
 */
export async function isBotAccount(
  admin: any,
  userId: string | null | undefined,
): Promise<boolean> {
  if (!userId || !/^[0-9a-f-]{36}$/i.test(userId)) return false;
  try {
    const { data } = await admin
      .schema('public')
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'bot')
      .limit(1);
    return Array.isArray(data) && data.length > 0;
  } catch {
    return false;
  }
}

export async function botAccountIdSet(admin: any, userIds: string[]): Promise<Set<string>> {
  const ids = Array.from(new Set(userIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id))));
  if (ids.length === 0) return new Set();
  try {
    const { data } = await admin
      .schema('public')
      .from('user_roles')
      .select('user_id,role')
      .in('user_id', ids)
      .eq('role', 'bot');
    return new Set(((data ?? []) as Array<{ user_id?: string }>).map((row) => String(row.user_id)));
  } catch {
    return new Set();
  }
}

export const BOT_ACCOUNT_MESSAGE = 'Las cuentas bot oficiales no admiten interacciones.';
