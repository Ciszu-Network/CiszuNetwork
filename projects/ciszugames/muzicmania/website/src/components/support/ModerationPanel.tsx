'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';

interface DetectionRow {
  id: string;
  user_id: string | null;
  scope: string;
  chat_key?: string | null;
  content?: string | null;
  censored_content?: string | null;
  matched_terms?: string[] | null;
  categories?: string[] | null;
  severity?: string | null;
  weight?: number | null;
  action?: string | null;
  created_at: string;
  user?: { username?: string | null; display_name?: string | null } | null;
}

interface ArchiveRow {
  id: number;
  message_id: number;
  scope: string;
  sender_username?: string | null;
  sender_display_name?: string | null;
  content: string;
  message_type?: string | null;
  created_at: string;
  deleted_at?: string | null;
  deleted_reason?: string | null;
}

const ACTIONS = [
  ['warn', 'Aviso'],
  ['mute', 'Silenciar cuenta (global)'],
  ['mute_chat', 'Silenciar en chat (scope)'],
  ['unmute_chat', 'Quitar silencio de chat'],
  ['room_kick', 'Expulsar de sala'],
  ['ban', 'Banear'],
  ['unban', 'Quitar ban'],
  ['unmute', 'Quitar silencio global'],
] as const;

const SCOPES = [
  ['global', 'Chat global'],
  ['room', 'Sala actual (o todas las salas si no hay roomId)'],
  ['group', 'Grupos'],
  ['dm', 'Mensajes directos'],
  ['blog', 'Blog'],
  ['all', 'Todos los chats'],
] as const;

function authHeaders(extra: Record<string, string> = {}) {
  return (async () => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    return {
      ...extra,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  })();
}

function elevation(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem('ciszu-staff-elevation:muzicmania') ?? '';
  } catch {
    return '';
  }
}

export default function ModerationPanel() {
  const { toast } = useToast();
  const [target, setTarget] = useState('');
  const [action, setAction] = useState('warn');
  const [reason, setReason] = useState('');
  const [hours, setHours] = useState('24');
  const [scope, setScope] = useState('global');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [view, setView] = useState<'detections' | 'archive'>('detections');
  const [query, setQuery] = useState('');
  const [detections, setDetections] = useState<DetectionRow[]>([]);
  const [archive, setArchive] = useState<ArchiveRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ view, limit: '80' });
      if (query.trim()) params.set('q', query.trim());
      const headers = await authHeaders();
      const response = await fetch(`/api/moderation/automod?${params.toString()}`, { headers, cache: 'no-store' });
      const data = (await response.json().catch(() => ({}))) as { detections?: DetectionRow[]; archive?: ArchiveRow[]; error?: string };
      if (!response.ok) throw new Error(data.error || 'No se pudo cargar Automod.');
      setDetections(Array.isArray(data.detections) ? data.detections : []);
      setArchive(Array.isArray(data.archive) ? data.archive : []);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo cargar Automod.', 'error');
    } finally {
      setLoading(false);
    }
  }, [view, query, toast]);

  useEffect(() => { void load(); }, [load]);

  const submit = async () => {
    if (!target.trim()) {
      setMessage('Indica el @usuario o UUID objetivo.');
      return;
    }
    if ((action === 'ban' || action === 'mute' || action === 'mute_chat' || action === 'room_kick' || action === 'warn') && reason.trim().length < 3) {
      setMessage('El motivo es obligatorio para esta acción.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const headers = await authHeaders({ 'Content-Type': 'application/json', 'x-staff-elevation': elevation() });
      const response = await fetch('/api/moderation/action', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action,
          targetId: target.trim(),
          reason: reason.trim(),
          hours: ['ban', 'mute', 'mute_chat'].includes(action) && hours ? Number(hours) : 0,
          scope: action === 'mute_chat' || action === 'unmute_chat' ? scope : undefined,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string; moderation?: { message?: string } };
      if (response.status === 401 && data.error === 'step_up_required') {
        setMessage('Necesitas step-up: genera una clave en la devcon y verifícala en Configuración de cuenta.');
        return;
      }
      if (!response.ok || data.success !== true) {
        setMessage(data.message ?? data.error ?? 'La acción falló.');
        return;
      }
      toast(data.moderation?.message ?? `Acción aplicada: ${action}.`, 'success');
      setReason('');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Error al aplicar la acción.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5 rounded-[2rem] border border-orange-400/25 bg-doc-dark p-5 md:p-6" data-testid="automod-panel">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-header text-2xl font-black uppercase italic tracking-tighter text-orange-300">Automod y moderación</h2>
          <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">
            Sanciones manuales (aviso, mute por chat, expulsión de sala, ban) y auditoría del bot Automod. Requiere step-up.
          </p>
        </div>
        <span className="rounded-full border border-orange-400/25 bg-orange-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-orange-300">Staff · auditado</span>
      </div>

      <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-4">
        <input value={target} onChange={(e) => setTarget(e.target.value)} placeholder="@usuario o UUID" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-[11px] text-white outline-none focus:border-orange-400/50" />
        <select value={action} onChange={(e) => setAction(e.target.value)} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-[10px] font-bold uppercase text-white outline-none">
          {ACTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select value={hours} onChange={(e) => setHours(e.target.value)} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-[10px] font-bold uppercase text-white outline-none">
          <option value="1">1 hora</option>
          <option value="6">6 horas</option>
          <option value="24">24 horas</option>
          <option value="168">7 días</option>
          <option value="720">30 días</option>
          <option value="">Permanente</option>
        </select>
        {(action === 'mute_chat' || action === 'unmute_chat') && (
          <select value={scope} onChange={(e) => setScope(e.target.value)} className="rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-[10px] font-bold uppercase text-white outline-none">
            {SCOPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        )}
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo de la acción (obligatorio)" className="rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-[11px] text-white outline-none focus:border-orange-400/50 md:col-span-2 lg:col-span-3" />
        <button type="button" disabled={busy} onClick={() => void submit()} className="rounded-xl bg-orange-400 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-40">
          {busy ? 'Aplicando…' : 'Aplicar acción'}
        </button>
      </div>
      {message && <p className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-[10px] font-bold text-rose-200">{message}</p>}

      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
        <button type="button" onClick={() => setView('detections')} className={`rounded-lg px-3 py-2 text-[8px] font-black uppercase tracking-widest ${view === 'detections' ? 'bg-orange-400 text-black' : 'bg-white/5 text-white/45'}`}>Detecciones</button>
        <button type="button" onClick={() => setView('archive')} className={`rounded-lg px-3 py-2 text-[8px] font-black uppercase tracking-widest ${view === 'archive' ? 'bg-orange-400 text-black' : 'bg-white/5 text-white/45'}`}>Archivo de chats</button>
        <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void load(); }} placeholder="Buscar texto/usuario/scope…" className="min-w-[12rem] flex-1 rounded-lg border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none" />
        <button type="button" onClick={() => void load()} className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/60">Actualizar</button>
      </div>

      {loading ? (
        <p className="py-8 text-center text-[9px] font-black uppercase tracking-widest text-white/30">Cargando registro…</p>
      ) : view === 'detections' ? (
        detections.length === 0 ? <p className="py-8 text-center text-[9px] font-black uppercase tracking-widest text-white/30">Sin detecciones de Automod.</p> : (
          <div className="space-y-2">
            {detections.map((row) => (
              <article key={row.id} className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest">
                  <span className="text-orange-300">{row.action || 'none'}</span>
                  <span className="text-white/35">{row.scope}</span>
                  <span className="text-white/35">{row.severity}</span>
                  <span className="text-white/35">peso {row.weight ?? 0}</span>
                  <span className="text-white/25">{new Date(row.created_at).toLocaleString('es-VE')}</span>
                  <span className="text-white/45">{row.user?.username ? `@${row.user.username}` : row.user_id ?? 'sistema'}</span>
                </div>
                <p className="mt-1.5 text-[11px] font-bold text-white/75">{row.content || '(sin contenido)'}</p>
                {row.censored_content && row.censored_content !== row.content && <p className="mt-1 text-[10px] text-white/45">Mostrado: {row.censored_content}</p>}
                <p className="mt-1 text-[9px] uppercase tracking-widest text-white/30">Categorías: {(row.categories ?? []).join(', ') || '—'} · Términos: {(row.matched_terms ?? []).slice(0, 8).join(', ') || '—'}</p>
              </article>
            ))}
          </div>
        )
      ) : archive.length === 0 ? <p className="py-8 text-center text-[9px] font-black uppercase tracking-widest text-white/30">Sin mensajes en el archivo.</p> : (
        <div className="space-y-2">
          {archive.map((row) => (
            <article key={row.id} className="rounded-xl border border-white/10 bg-black/30 p-3">
              <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest">
                <span className="text-neon-cyan">{row.scope}</span>
                <span className="text-white/45">{row.sender_username ? `@${row.sender_username}` : 'sistema'}</span>
                <span className="text-white/25">{new Date(row.created_at).toLocaleString('es-VE')}</span>
                {row.deleted_at && <span className="text-rose-300">borrado {row.deleted_reason ? `· ${row.deleted_reason}` : ''}</span>}
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-[11px] font-bold text-white/75">{row.content}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
