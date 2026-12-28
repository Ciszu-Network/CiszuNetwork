'use client';

/**
 * ApiTokensSection — gestión de API tokens personales desde Seguridad de la cuenta.
 *
 * Se muestra en las 4 webs dentro de `AccountSettingsPanel` (y en la pestaña
 * Seguridad de MuzicMania). Cada token pertenece solo a esta web (`site`),
 * se muestra completo UNA vez al crearlo y siempre exige 2FA al crearse.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AccountSettingsSupabase } from './AccountSettingsPanel';
import { SmartSaveConfirmModal } from '../smartSave/SmartSave';

interface TokenScope {
  id: string;
  label: string;
  description: string;
  group: string;
}

interface TokenRow {
  id: string;
  website: string;
  name: string;
  description: string;
  token_prefix: string;
  scopes: string[];
  expires_at: string | null;
  paused_at: string | null;
  revoked_at: string | null;
  last_used_at: string | null;
  last_used_ip: string | null;
  use_count: number;
  created_mfa_type: string | null;
  created_at: string;
  updated_at: string;
  status: 'active' | 'paused' | 'expired' | 'revoked';
}

interface TokenEvent {
  id: number;
  token_id?: string;
  token_name: string;
  token_prefix: string;
  action: string;
  ip?: string | null;
  created_at: string;
}

interface TokenListPayload {
  success?: boolean;
  error?: string;
  prefix?: string;
  scopes?: TokenScope[];
  expiries?: Array<{ id: string; label: string }>;
  tokens?: TokenRow[];
  events?: TokenEvent[];
}

export interface ApiTokensSectionProps {
  supabase: AccountSettingsSupabase;
  site: string;
  siteName?: string;
  apiBase?: string;
}

const box = 'rounded-2xl border border-border bg-card p-5';
const input =
  'w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-ink outline-none transition focus:border-neon-blue';
const primary =
  'inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink px-4 py-2 font-header text-[10px] font-black uppercase tracking-widest text-white transition-transform hover:scale-[1.02] active:scale-95 disabled:opacity-50';
const ghost =
  'inline-flex items-center justify-center rounded-xl border border-border px-3 py-2 font-header text-[9px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-50';
const smallBtn =
  'rounded-lg border border-border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-muted transition hover:text-ink disabled:opacity-40';

const STATUS_LABEL: Record<TokenRow['status'], string> = {
  active: 'Activo',
  paused: 'Pausado',
  expired: 'Expirado',
  revoked: 'Revocado',
};

const STATUS_STYLE: Record<TokenRow['status'], string> = {
  active: 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300',
  paused: 'border-amber-400/40 bg-amber-400/10 text-amber-300',
  expired: 'border-rose-400/35 bg-rose-400/10 text-rose-300',
  revoked: 'border-white/15 bg-white/5 text-muted',
};

const ACTION_LABEL: Record<string, string> = {
  created: 'creado',
  paused: 'pausado',
  resumed: 'reanudado',
  renewed: 'renovado',
  updated: 'editado',
  update: 'editado',
  rollback: 'rollback',
  deleted: 'eliminado',
};

function fmtDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}

function scopesLabel(scopes: string[], catalog: TokenScope[]) {
  if (scopes.includes('all')) return ['Todo'];
  return scopes.map((id) => catalog.find((scope) => scope.id === id)?.label ?? id);
}

export default function ApiTokensSection({
  supabase,
  site,
  siteName = 'CISZU ID',
  apiBase = '/api/account/api-tokens',
}: ApiTokensSectionProps) {
  const [data, setData] = useState<TokenListPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmTokenAction, setConfirmTokenAction] = useState<{ kind: 'rollback' | 'delete'; token: TokenRow } | null>(null);

  // Crear
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [expiresIn, setExpiresIn] = useState('1d');
  const [selectedScopes, setSelectedScopes] = useState<Set<string>>(() => new Set());
  const [allScopes, setAllScopes] = useState(false);
  const [mfaMethods, setMfaMethods] = useState<string[]>([]);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaMethod, setMfaMethod] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaChallengeId, setMfaChallengeId] = useState('');
  const [mfaHint, setMfaHint] = useState('');
  const [mfaSending, setMfaSending] = useState(false);
  const [createError, setCreateError] = useState('');

  // Token recién creado (se muestra una sola vez)
  const [createdToken, setCreatedToken] = useState<{ token: string; tokenInfo: TokenRow } | null>(null);
  const [copied, setCopied] = useState(false);

  // Renovar
  const [renewToken, setRenewToken] = useState<TokenRow | null>(null);
  const [renewExpiry, setRenewExpiry] = useState('7d');

  // Editar
  const [editToken, setEditToken] = useState<TokenRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editScopes, setEditScopes] = useState<Set<string>>(() => new Set());
  const [editAll, setEditAll] = useState(false);

  const authHeaders = useCallback(async (json = false): Promise<Record<string, string>> => {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error('Sesión no disponible. Vuelve a iniciar sesión.');
    return {
      ...(json ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
    };
  }, [supabase]);

  const apiCall = useCallback(async (path = '', init: RequestInit = {}) => {
    const headers = await authHeaders(Boolean(init.body));
    const res = await fetch(`${apiBase}${path}`, { ...init, headers: { ...headers, ...(init.headers || {}) } });
    const payload = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok || payload.success === false) {
      const err = new Error(String(payload.detail || payload.error || `HTTP ${res.status}`)) as Error & { code?: string };
      err.code = String(payload.error || `http_${res.status}`);
      throw err;
    }
    return payload;
  }, [apiBase, authHeaders]);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const payload = (await apiCall()) as TokenListPayload;
      setData(payload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los API tokens.');
    } finally {
      setLoading(false);
    }
  }, [apiCall]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const catalog = useMemo(() => (data?.scopes ?? []).filter((scope) => scope.id !== 'all'), [data?.scopes]);
  const allDefinition = useMemo(() => (data?.scopes ?? []).find((scope) => scope.id === 'all'), [data?.scopes]);
  const expiries = data?.expiries ?? [
    { id: '1d', label: '1 día' },
    { id: '7d', label: '7 días' },
    { id: '30d', label: '30 días' },
    { id: '90d', label: '90 días' },
    { id: '365d', label: '1 año' },
    { id: 'never', label: 'Nunca (requiere 2FA)' },
  ];

  const loadMfaMethods = useCallback(async () => {
    setMfaLoading(true);
    setMfaLoading(true);
    try {
      const headers = await authHeaders();
      const res = await fetch('/api/auth/mfa/status', { headers });
      const payload = (await res.json().catch(() => ({}))) as {
        available?: string[];
        recoveryRemaining?: number;
        factors?: Array<{ type?: string; label?: string }>;
      };
      const available = Array.isArray(payload.available) ? payload.available : [];
      const methods: string[] = [];
      for (const method of ['email', 'totp', 'sms']) {
        if (available.includes(method)) methods.push(method);
      }
      const hasAnyFactor = available.length > 0 || (payload.factors?.length ?? 0) > 0;
      if (hasAnyFactor && Number(payload.recoveryRemaining ?? 0) > 0) methods.push('recovery');
      if (hasAnyFactor && !methods.includes('recovery')) methods.push('recovery');
      setMfaMethods(methods);
      setMfaMethod((current) => (current && methods.includes(current) ? current : methods[0] ?? ''));
    } catch {
      setMfaMethods([]);
    } finally {
      setMfaLoading(false);
    }
  }, [authHeaders]);

  const openCreate = () => {
    setName('');
    setDescription('');
    setExpiresIn('1d');
    setSelectedScopes(new Set());
    setAllScopes(false);
    setMfaMethod('');
    setMfaCode('');
    setMfaChallengeId('');
    setMfaHint('');
    setCreateError('');
    setCreateOpen(true);
    void loadMfaMethods();
  };

  const sendMfaCode = async () => {
    if (!mfaMethod) return;
    setMfaSending(true);
    setCreateError('');
    setMfaHint('');
    setMfaChallengeId('');
    try {
      const headers = await authHeaders(true);
      if (mfaMethod === 'email') {
        const res = await fetch('/api/auth/2fa/generate', { method: 'POST', headers });
        const payload = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
        if (!res.ok || payload.success === false) throw new Error(payload.message || payload.error || 'No se pudo enviar el código al correo.');
        setMfaHint('Código enviado a tu correo. Revisa tu bandeja de entrada.');
      } else if (mfaMethod === 'sms') {
        const res = await fetch('/api/auth/mfa/sms/challenge', { method: 'POST', headers });
        const payload = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; challengeId?: string; phoneHint?: string };
        if (!res.ok || payload.success === false || !payload.challengeId) throw new Error(payload.error || 'No se pudo enviar el SMS.');
        setMfaChallengeId(payload.challengeId);
        setMfaHint(`Código enviado al teléfono ${payload.phoneHint || ''}.`);
      }
    } catch (cause) {
      setCreateError(cause instanceof Error ? cause.message : 'No se pudo enviar el código 2FA.');
    } finally {
      setMfaSending(false);
    }
  };

  const submitCreate = async () => {
    setCreateError('');
    if (!name.trim()) return setCreateError('Ponle un nombre al token.');
    const scopes = allScopes ? ['all'] : Array.from(selectedScopes);
    if (scopes.length === 0) return setCreateError('Selecciona al menos un alcance o marca «Todo».');
    if (!mfaMethod) return setCreateError('Activa y elige un método de verificación en dos pasos.');
    if (!mfaCode.trim()) return setCreateError('Introduce el código 2FA.');
    setBusy('create');
    try {
      const payload = await apiCall('', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          scopes,
          expires_in: expiresIn,
          mfa_type: mfaMethod,
          mfa_code: mfaCode.trim(),
          mfa_challenge_id: mfaChallengeId || undefined,
        }),
      });
      setCreateOpen(false);
      setCreatedToken({ token: String(payload.token), tokenInfo: payload.tokenInfo as TokenRow });
      setCopied(false);
      setMessage('Token creado. Cópialo ahora: no se volverá a mostrar.');
      await refresh();
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      const map: Record<string, string> = {
        mfa_invalid: 'Código 2FA incorrecto o caducado.',
        mfa_required: 'Verificación 2FA obligatoria.',
        mfa_not_configured: 'Activa un método de verificación en dos pasos (correo/OTP, TOTP, SMS o passkey) antes de crear API tokens.',
        mfa_not_available: 'Ese método 2FA no está disponible en tu cuenta.',
        invalid_scopes: 'Alcance inválido.',
        invalid_expiry: 'Expiración inválida.',
        token_limit_reached: 'Llegaste al límite de tokens activos.',
      };
      setCreateError(map[code || ''] || (cause instanceof Error ? cause.message : 'No se pudo crear el token.'));
    } finally {
      setBusy(null);
    }
  };

  const toggleScope = (id: string) => {
    setSelectedScopes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyCreated = async () => {
    if (!createdToken) return;
    try {
      await navigator.clipboard.writeText(createdToken.token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCreateError('No se pudo copiar al portapapeles; selecciónalo manualmente.');
    }
  };

  const pauseResume = async (token: TokenRow) => {
      setBusy(`toggle:${token.id}`);
      setError(null);
      setMessage(null);
      try {
        await apiCall(`/${token.id}`, { method: 'PATCH', body: JSON.stringify({ action: token.paused_at ? 'resume' : 'pause' }) });
        setMessage(token.paused_at ? 'Token reanudado.' : 'Token pausado.');
        await refresh();
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el token.');
      } finally {
        setBusy(null);
      }
  };

  const rollback = async (token: TokenRow) => {
    setBusy(`rollback:${token.id}`);
    setError(null);
    setMessage(null);
    try {
      await apiCall(`/${token.id}`, { method: 'PATCH', body: JSON.stringify({ action: 'rollback' }) });
      setMessage('Último cambio revertido.');
      await refresh();
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      setError(code === 'nothing_to_rollback' ? 'No hay cambios previos para revertir.' : (cause instanceof Error ? cause.message : 'No se pudo hacer rollback.'));
    } finally {
      setBusy(null);
    }
  };

  const deleteToken = async (token: TokenRow) => {
    setBusy(`delete:${token.id}`);
    setError(null);
    setMessage(null);
    try {
      await apiCall(`/${token.id}`, { method: 'DELETE' });
      setMessage('Token eliminado.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo eliminar el token.');
    } finally {
      setBusy(null);
    }
  };

  const submitRenew = async () => {
    if (!renewToken) return;
    setError(null);
    if (renewExpiry === 'never') {
      if (mfaMethods.length === 0) return setError('Activa un método 2FA antes de renovar a «Nunca».');
      if (!mfaMethod || !mfaCode.trim()) return setError('Verifica 2FA para renovar este token como «Nunca».');
    }
    setBusy(`renew:${renewToken.id}`);
    try {
      await apiCall(`/${renewToken.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          action: 'renew',
          expires_in: renewExpiry,
          ...(renewExpiry === 'never'
            ? { mfa_type: mfaMethod, mfa_code: mfaCode.trim(), mfa_challenge_id: mfaChallengeId || undefined }
            : {}),
        }),
      });
      setRenewToken(null);
      setMfaCode('');
      setMfaChallengeId('');
      setMessage('Token renovado.');
      await refresh();
    } catch (cause) {
      const code = (cause as { code?: string }).code;
      const map: Record<string, string> = {
        mfa_invalid: 'Código 2FA incorrecto o caducado.',
        mfa_required: 'Verificación 2FA obligatoria para renovar a «Nunca».',
        mfa_not_configured: 'Activa un método 2FA (correo/OTP, TOTP o SMS) antes de renovar a «Nunca».',
        mfa_not_available: 'Ese método 2FA no está disponible en tu cuenta.',
      };
      setError(map[code || ''] || (cause instanceof Error ? cause.message : 'No se pudo renovar el token.'));
    } finally {
      setBusy(null);
    }
  };

  const openRenew = (token: TokenRow) => {
    setRenewToken(token);
    setRenewExpiry('7d');
    setMfaMethod('');
    setMfaCode('');
    setMfaChallengeId('');
    setMfaHint('');
    void loadMfaMethods();
  };

  const openEdit = (token: TokenRow) => {
    setEditToken(token);
    setEditName(token.name);
    setEditDescription(token.description || '');
    const isAll = token.scopes.includes('all');
    setEditAll(isAll);
    setEditScopes(new Set(isAll ? [] : token.scopes));
  };

  const submitEdit = async () => {
    if (!editToken) return;
    setBusy(`edit:${editToken.id}`);
    setError(null);
    try {
      const scopes = editAll ? ['all'] : Array.from(editScopes);
      if (!editName.trim()) throw new Error('El nombre es obligatorio.');
      if (scopes.length === 0) throw new Error('Selecciona al menos un alcance.');
      await apiCall(`/${editToken.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ action: 'update', name: editName.trim(), description: editDescription.trim(), scopes }),
      });
      setEditToken(null);
      setMessage('Token actualizado.');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el token.');
    } finally {
      setBusy(null);
    }
  };

  const tokens = data?.tokens ?? [];
  const events = data?.events ?? [];

  return (
    <section className={box} data-testid="api-tokens-section">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">API tokens · {siteName}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Tokens personales para usar las APIs de <strong className="text-ink">{siteName}</strong> sin exponer tu contraseña ni tu sesión.
            Cada token solo funciona en esta web. El valor completo se muestra una sola vez.
          </p>
        </div>
        <button type="button" className={primary} onClick={openCreate}>
          + Crear token
        </button>
      </div>

      {data?.prefix && (
        <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted">
          Prefijo de esta web: <span className="text-ink">{data.prefix}-</span> · Formato <span className="text-ink">czak&lt;letra&gt;-...</span>
        </p>
      )}
      {error && <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/5 px-3 py-2 text-xs font-bold text-rose-300">{error}</p>}
      {message && <p className="mt-3 rounded-xl border border-emerald-400/25 bg-emerald-400/5 px-3 py-2 text-xs font-bold text-emerald-300">{message}</p>}

      <details className="mt-4 rounded-xl border border-border bg-surface/50 p-3">
        <summary className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-ink">Guía de uso</summary>
        <div className="mt-3 space-y-2 text-[11px] leading-relaxed text-muted">
          <p>Envía el token en la cabecera <code className="rounded bg-black/30 px-1 text-ink">Authorization: Bearer czak...-...</code> contra las APIs de esta web.</p>
          <pre className="overflow-x-auto rounded-xl border border-border bg-black/40 p-3 text-[10px] text-emerald-200">{`curl -H "Authorization: Bearer ${data?.prefix || 'czakm'}-..." \\\n  ${typeof window !== 'undefined' ? window.location.origin : ''}/api/albums`}</pre>
          <ul className="list-disc space-y-1 pl-5">
            <li>El token solo sirve en <strong className="text-ink">{siteName}</strong>; en otra web del ecosistema es rechazado.</li>
            <li>Los alcances limitan qué acciones puede hacer. «Todo» no permite jugar, reclamar recompensas, comprar ni gestionar tu cuenta.</li>
            <li>Al crear un token siempre se exige 2FA. La expiración por defecto es 1 día; «Nunca» solo se permite tras verificar 2FA.</li>
            <li>El valor completo no vuelve a mostrarse: cópialo y guárdalo en un lugar seguro. Si se pierde, elimina el token y crea otro.</li>
            <li>Puedes pausarlo, renovarlo (extender su expiración), revertir su último cambio (rollback), editarlo o eliminarlo.</li>
          </ul>
        </div>
      </details>

      {loading ? (
        <p className="mt-4 text-xs text-muted">Cargando tokens…</p>
      ) : tokens.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">Aún no tienes API tokens en {siteName}.</p>
      ) : (
        <div className="mt-4 space-y-2">
          {tokens.map((token) => (
            <article key={token.id} className="rounded-xl border border-border bg-surface/40 p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-ink">{token.name}</p>
                    <span className={`rounded-full border px-2 py-0.5 text-[8px] font-black uppercase tracking-widest ${STATUS_STYLE[token.status]}`}>{STATUS_LABEL[token.status]}</span>
                  </div>
                  {token.description && <p className="mt-0.5 text-[11px] text-muted">{token.description}</p>}
                  <p className="mt-1 text-[10px] font-mono text-muted">{token.token_prefix}…</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={smallBtn} disabled={busy !== null || token.status === 'expired'} onClick={() => void pauseResume(token)}>
                    {token.paused_at ? 'Reanudar' : 'Pausar'}
                  </button>
                  <button type="button" className={smallBtn} disabled={busy !== null || token.status === 'expired'} onClick={() => openRenew(token)}>
                    Renovar
                  </button>
                  <button type="button" className={smallBtn} disabled={busy !== null} onClick={() => setConfirmTokenAction({ kind: 'rollback', token })}>
                    Rollback
                  </button>
                  <button type="button" className={smallBtn} disabled={busy !== null} onClick={() => openEdit(token)}>
                    Editar
                  </button>
                  <button type="button" className={`${smallBtn} !text-rose-300`} disabled={busy !== null} onClick={() => setConfirmTokenAction({ kind: 'delete', token })}>
                    Eliminar
                  </button>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {scopesLabel(token.scopes, catalog).map((label) => (
                  <span key={label} className="rounded-full border border-border bg-black/20 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-muted">{label}</span>
                ))}
              </div>
              <p className="mt-2 text-[9px] font-bold uppercase tracking-widest text-muted">
                Creado: {fmtDate(token.created_at)} · Expira: {token.expires_at ? fmtDate(token.expires_at) : 'Nunca (con 2FA)'} · Último uso: {token.last_used_at ? fmtDate(token.last_used_at) : 'Nunca'} · Usos: {token.use_count}
              </p>
            </article>
          ))}
        </div>
      )}

      {events.length > 0 && (
        <details className="mt-4 rounded-xl border border-border bg-surface/40 p-3">
          <summary className="cursor-pointer text-[10px] font-black uppercase tracking-widest text-ink">Historial de tokens ({events.length})</summary>
          <div className="mt-2 space-y-1.5">
            {events.map((event) => (
              <div key={event.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 px-2.5 py-1.5 text-[10px] text-muted">
                <span>
                  <strong className="text-ink">{event.token_name || event.token_prefix}</strong> · {ACTION_LABEL[event.action] || event.action}
                  {event.ip ? ` · ${event.ip}` : ''}
                </span>
                <span>{fmtDate(event.created_at)}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* Modal crear token */}
      {createOpen && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Crear API token" onClick={() => setCreateOpen(false)}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.25em] text-brand-300">API tokens · {siteName}</p>
                <h3 className="font-header text-xl font-black uppercase tracking-widest text-ink">Crear token</h3>
              </div>
              <button type="button" className={ghost} onClick={() => setCreateOpen(false)}>Cerrar</button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-muted">Nombre *</span>
                <input className={input} value={name} onChange={(event) => setName(event.target.value)} maxLength={80} placeholder="Ej. CI automática / Script de subida" />
              </label>
              <label className="block">
                <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-muted">Expiración</span>
                <select className={input} value={expiresIn} onChange={(event) => setExpiresIn(event.target.value)}>
                  {expiries.map((option) => (
                    <option key={option.id} value={option.id}>{option.label}{option.id === '1d' ? ' (por defecto)' : ''}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="mt-3 block">
              <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-muted">Descripción</span>
              <textarea className={`${input} resize-none`} rows={2} value={description} onChange={(event) => setDescription(event.target.value)} maxLength={300} placeholder="¿Para qué lo vas a usar?" />
            </label>

            <div className="mt-4 rounded-2xl border border-border bg-surface/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-ink">Alcances</p>
                <label className="flex items-center gap-2 text-[10px] font-bold text-ink">
                  <input type="checkbox" checked={allScopes} onChange={(event) => { setAllScopes(event.target.checked); if (event.target.checked) setSelectedScopes(new Set()); }} />
                  Todo
                </label>
              </div>
              {allDefinition && <p className="mt-1 text-[9px] leading-relaxed text-muted">{allDefinition.description}</p>}
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {catalog.map((scope) => (
                  <label key={scope.id} className={`flex items-start gap-2 rounded-lg border border-border/70 px-2.5 py-2 ${allScopes ? 'opacity-50' : 'cursor-pointer hover:border-neon-blue/50'}`}>
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      disabled={allScopes}
                      checked={allScopes || selectedScopes.has(scope.id)}
                      onChange={() => toggleScope(scope.id)}
                    />
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold text-ink">{scope.label}</span>
                      <span className="block text-[9px] leading-snug text-muted">{scope.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-3">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">Verificación 2FA obligatoria</p>
              {mfaLoading ? (
                <p className="mt-2 text-xs text-muted">Comprobando métodos 2FA…</p>
              ) : mfaMethods.length === 0 ? (
                <div className="mt-2 space-y-2 text-xs leading-relaxed text-amber-100/80">
                  <p>
                    No tienes un método 2FA activo en esta cuenta. El <strong>correo (OTP)</strong> cuenta como 2FA:
                    actívalo en Seguridad → <strong>Activar OTP</strong>, confirma el primer código que llegue a tu email y
                    quedará guardado en esta cuenta. También puedes usar TOTP, SMS o códigos de recuperación.
                  </p>
                  <a href="/settings?tab=security" className="inline-flex rounded-lg border border-amber-300/45 bg-amber-300/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-amber-100 transition hover:bg-amber-300/20">
                    Activar verificación en dos pasos
                  </a>
                </div>
              ) : (
                <>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {mfaMethods.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => { setMfaMethod(method); setMfaCode(''); setMfaChallengeId(''); setMfaHint(''); }}
                        className={`rounded-lg border px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest transition ${mfaMethod === method ? 'border-neon-blue/60 bg-neon-blue/15 text-ink' : 'border-border text-muted hover:text-ink'}`}
                      >
                        {method === 'email' ? 'Correo' : method === 'totp' ? 'App TOTP' : method === 'sms' ? 'SMS' : 'Código recuperación'}
                      </button>
                    ))}
                  </div>
                  {(mfaMethod === 'email' || mfaMethod === 'sms') && (
                    <button type="button" className={`${ghost} mt-2`} disabled={mfaSending} onClick={() => void sendMfaCode()}>
                      {mfaSending ? 'Enviando…' : mfaMethod === 'email' ? 'Enviar código al correo' : 'Enviar código SMS'}
                    </button>
                  )}
                  {mfaHint && <p className="mt-1.5 text-[10px] font-bold text-emerald-300">{mfaHint}</p>}
                  <input
                    className={`${input} mt-2 text-center tracking-[0.3em]`}
                    value={mfaCode}
                    onChange={(event) => setMfaCode(event.target.value.toUpperCase())}
                    maxLength={mfaMethod === 'recovery' ? 11 : 6}
                    placeholder={mfaMethod === 'recovery' ? 'XXXXX-XXXXX' : '000000'}
                    inputMode={mfaMethod === 'recovery' ? 'text' : 'numeric'}
                  />
                  <p className="mt-1 text-[9px] text-muted">
                    {mfaMethod === 'email' && 'Pide el código con el botón de arriba y escríbelo aquí.'}
                    {mfaMethod === 'totp' && 'Código actual de tu app autenticadora.'}
                    {mfaMethod === 'sms' && 'Envía el SMS y escribe el código recibido.'}
                    {mfaMethod === 'recovery' && 'Usa un código de recuperación sin usar.'}
                  </p>
                </>
              )}
            </div>

            {createError && <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/5 px-3 py-2 text-xs font-bold text-rose-300">{createError}</p>}
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setCreateOpen(false)}>Cancelar</button>
              <button type="button" className={primary} disabled={busy === 'create' || mfaMethods.length === 0} onClick={() => void submitCreate()}>
                {busy === 'create' ? 'Creando…' : 'Verificar 2FA y crear token'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal token recién creado (única vez) */}
      {createdToken && (
        <div className="fixed inset-0 z-[270] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Token creado">
          <div className="w-full max-w-xl rounded-3xl border border-emerald-400/35 bg-card p-5 shadow-2xl">
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-emerald-300">Token creado</p>
            <h3 className="mt-1 font-header text-lg font-black uppercase tracking-widest text-ink">{createdToken.tokenInfo?.name}</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Copia este token ahora. Por seguridad <strong className="text-ink">no volverá a mostrarse</strong> cuando cierres este modal.
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-border bg-black/40 p-3">
              <code className="min-w-0 flex-1 break-all text-xs text-emerald-200">{createdToken.token}</code>
              <button type="button" className={primary} onClick={() => void copyCreated()}>
                {copied ? '¡Copiado!' : 'Copiar'}
              </button>
            </div>
            <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted">
              Expira: {createdToken.tokenInfo?.expires_at ? fmtDate(createdToken.tokenInfo.expires_at) : 'Nunca (verificado con 2FA)'} · Alcances: {scopesLabel(createdToken.tokenInfo?.scopes ?? [], catalog).join(', ')}
            </p>
            <div className="mt-4 flex justify-end">
              <button type="button" className={primary} onClick={() => { setCreatedToken(null); setCopied(false); }}>
                Ya lo copié, cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal renovar */}
      {renewToken && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" onClick={() => setRenewToken(null)}>
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <h3 className="font-header text-lg font-black uppercase tracking-widest text-ink">Renovar token</h3>
            <p className="mt-1 text-xs text-muted">«{renewToken.name}» ({renewToken.token_prefix}…). Renovar extiende la expiración sin cambiar el valor del token.</p>
            <label className="mt-3 block">
              <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-muted">Nueva duración</span>
              <select className={input} value={renewExpiry} onChange={(event) => setRenewExpiry(event.target.value)}>
                {expiries.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>
            </label>
            {renewExpiry === 'never' && (
              <div className="mt-3 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-3">
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-200">Verificación 2FA obligatoria para «Nunca»</p>
                {mfaLoading ? (
                  <p className="mt-2 text-xs text-muted">Comprobando métodos 2FA…</p>
                ) : mfaMethods.length === 0 ? (
                  <p className="mt-2 text-xs text-amber-100/80">No tienes un método 2FA activo. Elige una duración con fecha o activa 2FA en Seguridad.</p>
                ) : (
                  <>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {mfaMethods.map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => { setMfaMethod(method); setMfaCode(''); setMfaChallengeId(''); setMfaHint(''); }}
                          className={`rounded-lg border px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest transition ${mfaMethod === method ? 'border-neon-blue/60 bg-neon-blue/15 text-ink' : 'border-border text-muted hover:text-ink'}`}
                        >
                          {method === 'email' ? 'Correo' : method === 'totp' ? 'App TOTP' : method === 'sms' ? 'SMS' : 'Código recuperación'}
                        </button>
                      ))}
                    </div>
                    {(mfaMethod === 'email' || mfaMethod === 'sms') && (
                      <button type="button" className={`${ghost} mt-2`} disabled={mfaSending} onClick={() => void sendMfaCode()}>
                        {mfaSending ? 'Enviando…' : mfaMethod === 'email' ? 'Enviar código al correo' : 'Enviar código SMS'}
                      </button>
                    )}
                    {mfaHint && <p className="mt-1.5 text-[10px] font-bold text-emerald-300">{mfaHint}</p>}
                    <input
                      className={`${input} mt-2 text-center tracking-[0.3em]`}
                      value={mfaCode}
                      onChange={(event) => setMfaCode(event.target.value.toUpperCase())}
                      maxLength={mfaMethod === 'recovery' ? 11 : 6}
                      placeholder={mfaMethod === 'recovery' ? 'XXXXX-XXXXX' : '000000'}
                      inputMode={mfaMethod === 'recovery' ? 'text' : 'numeric'}
                    />
                  </>
                )}
              </div>
            )}
            {error && <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-400/5 px-3 py-2 text-xs font-bold text-rose-300">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setRenewToken(null)}>Cancelar</button>
              <button type="button" className={primary} disabled={busy !== null} onClick={() => void submitRenew()}>Renovar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal editar */}
      {editToken && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md" role="dialog" aria-modal="true" onClick={() => setEditToken(null)}>
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-border bg-card p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <h3 className="font-header text-lg font-black uppercase tracking-widest text-ink">Editar token</h3>
            <p className="mt-1 text-xs text-muted">Cambia nombre, descripción o alcances de «{editToken.token_prefix}…». El valor del token no cambia.</p>
            <label className="mt-3 block">
              <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-muted">Nombre</span>
              <input className={input} value={editName} onChange={(event) => setEditName(event.target.value)} maxLength={80} />
            </label>
            <label className="mt-3 block">
              <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-muted">Descripción</span>
              <textarea className={`${input} resize-none`} rows={2} value={editDescription} onChange={(event) => setEditDescription(event.target.value)} maxLength={300} />
            </label>
            <div className="mt-3 rounded-2xl border border-border bg-surface/40 p-3">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-widest text-ink">Alcances</p>
                <label className="flex items-center gap-2 text-[10px] font-bold text-ink">
                  <input type="checkbox" checked={editAll} onChange={(event) => { setEditAll(event.target.checked); if (event.target.checked) setEditScopes(new Set()); }} />
                  Todo
                </label>
              </div>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {catalog.map((scope) => (
                  <label key={scope.id} className={`flex items-start gap-2 rounded-lg border border-border/70 px-2.5 py-2 ${editAll ? 'opacity-50' : 'cursor-pointer'}`}>
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      disabled={editAll}
                      checked={editAll || editScopes.has(scope.id)}
                      onChange={() => setEditScopes((prev) => { const next = new Set(prev); if (next.has(scope.id)) next.delete(scope.id); else next.add(scope.id); return next; })}
                    />
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold text-ink">{scope.label}</span>
                      <span className="block text-[9px] leading-snug text-muted">{scope.description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={ghost} onClick={() => setEditToken(null)}>Cancelar</button>
              <button type="button" className={primary} disabled={busy !== null} onClick={() => void submitEdit()}>Guardar cambios</button>
            </div>
          </div>
        </div>
      )}

      <SmartSaveConfirmModal
        open={Boolean(confirmTokenAction)}
        title={confirmTokenAction?.kind === 'delete' ? 'Eliminar API token' : 'Revertir último cambio del token'}
        description={
          confirmTokenAction?.kind === 'delete'
            ? `¿Eliminar definitivamente el token «${confirmTokenAction.token.name}»? Las integraciones que lo usen dejarán de funcionar.`
            : `¿Revertir el último cambio del token «${confirmTokenAction?.token.name ?? ''}»?`
        }
        confirmLabel={confirmTokenAction?.kind === 'delete' ? 'Eliminar token' : 'Revertir'}
        danger={confirmTokenAction?.kind === 'delete'}
        busy={busy !== null}
        onCancel={() => setConfirmTokenAction(null)}
        onConfirm={() => {
          const action = confirmTokenAction;
          setConfirmTokenAction(null);
          if (!action) return;
          if (action.kind === 'delete') void deleteToken(action.token);
          else void rollback(action.token);
        }}
      />
    </section>
  );
}
