/**
 * Comprueba tras iniciar sesión si la cuenta está en suspensión de eliminación
 * (15 días) o eliminada. Si está pendiente, el login debe mostrar la pantalla
 * de recuperación antes de dejar entrar.
 */

export interface AccountDeletionGateSupabase {
  auth: {
    getSession(): Promise<{
      data: {
        session: {
          access_token?: string;
          user?: { email?: string | null } | null;
        } | null;
      };
    }>;
  };
}

export interface AccountDeletionGateResult {
  pending: boolean;
  deleted: boolean;
  token: string | null;
  email: string;
}

export async function checkAccountDeletionGate(
  supabase: AccountDeletionGateSupabase,
  emailFallback = '',
): Promise<AccountDeletionGateResult> {
  const empty: AccountDeletionGateResult = { pending: false, deleted: false, token: null, email: emailFallback };
  try {
    const { data } = await supabase.auth.getSession();
    const session = data?.session;
    const token = session?.access_token ?? null;
    const email = session?.user?.email ?? emailFallback;
    if (!token) return { ...empty, email };
    const res = await fetch('/api/auth/account/status', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) return { ...empty, token, email };
    const json = (await res.json().catch(() => ({}))) as {
      status?: { deletionPending?: boolean; deleted?: boolean } | null;
    };
    return {
      pending: json.status?.deletionPending === true,
      deleted: json.status?.deleted === true,
      token,
      email,
    };
  } catch {
    return empty;
  }
}
