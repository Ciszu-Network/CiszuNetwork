'use client';

import { useCallback, useEffect, useState } from 'react';
import { Icon, IconSelect, useToast } from '@ciszu/ui';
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

const ACTION_META: Record<string, { label: string; icon: string; color: string }> = {
  none: { label: 'Sin acción', icon: 'eye', color: '#94a3b8' },
  warn: { label: 'Aviso', icon: 'warning', color: '#fbbf24' },
  mute: { label: 'Silenciado', icon: 'lock', color: '#fb7185' },
  mute_chat: { label: 'Silencio en chat', icon: 'message', color: '#fb7185' },
  room_kick: { label: 'Expulsado de sala', icon: 'logout', color: '#f97316' },
  ban: { label: 'Baneado', icon: 'shield', color: '#ef4444' },
  censor: { label: 'Censurado', icon: 'eye-off', color: '#a78bfa' },
};

const SEVERITY_META: Record<string, { label: string; color: string }> = {
  low: { label: 'Leve', color: '#34d399' },
  medium: { label: 'Media', color: '#fbbf24' },
  high: { label: 'Alta', color: '#fb923c' },
  critical: { label: 'Crítica', color: '#ef4444' },
};

const SCOPES: Record<string, { label: string; icon: string; color: string }> = {
  global: { label: 'Chat global', icon: 'globe', color: '#38bdf8' },
  room: { label: 'Sala', icon: 'gamepad', color: '#f472b6' },
  group: { label: 'Grupo', icon: 'users', color: '#a855f7' },
  dm: { label: 'Mensaje directo', icon: 'mail', color: '#f59e0b' },
  blog: { label: 'Blog', icon: 'edit', color: '#34d399' },
  all: { label: 'Todos los chats', icon: 'message', color: '#94a3b8' },
};

const VIEW_OPTIONS = [
  { value: 'detections' as const, label: 'Detecciones', icon: <Icon name="shield" size={12} />, hint: 'Alertas del bot Automod' },
  { value: 'archive' as const, label: 'Archivo de chats', icon: <Icon name="archive" size={12} />, hint: 'Mensajes archivados' },
];

async function authHeaders(extra: Record<string, string> = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function ModerationPanel() {
  const { toast } = useToast();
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

  const actionCounts = detections.reduce<Record<string, number>>((acc, row) => {
    const key = String(row.action || 'none');
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <section className="space-y-5 overflow-hidden rounded-[2rem] border border-orange-400/25 bg-gradient-to-br from-[#120c06] via-[#0a0a0f] to-[#0a0a0f] p-5 shadow-2xl md:p-6" data-testid="automod-panel">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-orange-400/35 bg-orange-400/10 text-orange-300 shadow-[0_0_30px_-10px_rgba(251,146,60,0.8)]">
            <Icon name="shield" size={22} />
          </span>
          <div>
            <p className="text-[8px] font-black uppercase tracking-[0.3em] text-orange-300/80">Moderación automática</p>
            <h2 className="font-header text-2xl font-black uppercase italic tracking-tighter text-orange-300 md:text-3xl">Automod</h2>
            <p className="mt-0.5 max-w-xl text-[9px] font-bold uppercase tracking-widest text-gray-500">
              Auditoría de detecciones y archivo de chats supervisado por el bot Automod. Solo lectura.
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-400/30 bg-orange-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-orange-300">
          <Icon name="lock" size={10} /> Solo automod · auditoría
        </span>
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl border border-orange-400/25 bg-orange-400/10 text-orange-300"><Icon name="warning" size={15} /></span>
          <div>
            <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Detecciones</p>
            <p className="font-header text-lg font-black text-white">{loading ? '—' : detections.length}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl border border-rose-400/25 bg-rose-500/10 text-rose-300"><Icon name="flag" size={15} /></span>
          <div>
            <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Con sanción</p>
            <p className="font-header text-lg font-black text-white">{loading ? '—' : Object.entries(actionCounts).filter(([key]) => key !== 'none').reduce((sum, [, count]) => sum + count, 0)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl border border-sky-400/25 bg-sky-400/10 text-sky-300"><Icon name="archive" size={15} /></span>
          <div>
            <p className="text-[7px] font-black uppercase tracking-widest text-white/35">Archivo</p>
            <p className="font-header text-lg font-black text-white">{loading ? '—' : archive.length}</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/40 p-2">
        <IconSelect
          value={view}
          options={VIEW_OPTIONS}
          onChange={(next) => setView(next)}
          ariaLabel="Vista de Automod"
          portal
          buttonClassName="!rounded-xl !border-white/10 !bg-black/50 !px-3 !py-2.5 !text-[9px] !text-white/80"
        />
        <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/50 px-3 py-2 focus-within:border-orange-400/50">
          <Icon name="search" size={12} className="shrink-0 text-white/35" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void load(); }} placeholder="Buscar texto, usuario o scope…" className="min-w-0 flex-1 bg-transparent text-[10px] font-bold text-white outline-none placeholder:text-white/25" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Limpiar búsqueda" className="text-white/35 hover:text-white"><Icon name="close" size={10} /></button>}
        </label>
        <button type="button" onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-xl border border-orange-400/35 bg-orange-400/10 px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-orange-200 transition hover:bg-orange-400/20">
          <Icon name="refresh" size={11} /> Actualizar
        </button>
      </div>

      {loading ? (
        <div className="flex min-h-[180px] items-center justify-center rounded-3xl border border-white/5 bg-black/30">
          <span className="h-8 w-8 animate-spin rounded-full border-4 border-orange-400/20 border-t-orange-400" />
        </div>
      ) : view === 'detections' ? (
        detections.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/10 bg-black/30 px-6 py-10 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-white/30"><Icon name="shield" size={22} /></span>
            <p className="mt-3 font-header text-lg font-black uppercase italic text-white/55">Sin detecciones de Automod</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-gray-500">Cuando el bot detecte contenido filtrado aparecerá aquí con su acción y etiquetas.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {detections.map((row) => {
              const actionKey = String(row.action || 'none');
              const action = ACTION_META[actionKey] ?? { label: actionKey, icon: 'shield', color: '#fb923c' };
              const severity = SEVERITY_META[String(row.severity || 'low')] ?? SEVERITY_META.low;
              const scope = SCOPES[String(row.scope || 'global')] ?? SCOPES.global;
              return (
                <article key={row.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                  <div className="flex flex-wrap items-center gap-1.5 border-b border-white/5 px-3 py-2.5">
                    <span className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest" style={{ borderColor: `${action.color}55`, backgroundColor: `${action.color}18`, color: action.color }}>
                      <Icon name={action.icon} size={9} /> {action.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest" style={{ borderColor: `${scope.color}45`, backgroundColor: `${scope.color}12`, color: scope.color }}>
                      <Icon name={scope.icon} size={9} /> {scope.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest" style={{ borderColor: `${severity.color}55`, backgroundColor: `${severity.color}14`, color: severity.color }}>
                      <Icon name="warning" size={9} /> Severidad {severity.label}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/50">
                      <Icon name="target" size={9} /> Peso {Number(row.weight ?? 0)}
                    </span>
                    <span className="ml-auto inline-flex items-center gap-1.5 text-[7px] font-black uppercase tracking-widest text-white/30">
                      <Icon name="clock" size={9} /> {new Date(row.created_at).toLocaleString('es-VE')}
                    </span>
                  </div>
                  <div className="space-y-2 px-3 py-3">
                    <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/55">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1"><Icon name="user" size={9} /> {row.user?.username ? `@${row.user.username}` : row.user_id ?? 'Sistema'}</span>
                      {row.user?.display_name && <span className="text-white/35">{row.user.display_name}</span>}
                    </div>
                    <p className="rounded-xl border border-white/5 bg-black/40 p-2.5 text-[11px] font-bold text-white/80">{row.content || '(sin contenido)'}</p>
                    {row.censored_content && row.censored_content !== row.content && (
                      <p className="flex items-start gap-1.5 rounded-xl border border-violet-400/20 bg-violet-500/[0.06] p-2.5 text-[10px] text-white/55">
                        <Icon name="eye-off" size={11} className="mt-0.5 shrink-0 text-violet-300" /> <span>{row.censored_content}</span>
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(row.categories ?? []).map((category) => (
                        <span key={category} className="inline-flex items-center gap-1 rounded-full border border-orange-400/30 bg-orange-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-orange-200">
                          <Icon name="flag" size={8} /> {category}
                        </span>
                      ))}
                      {(row.matched_terms ?? []).slice(0, 8).map((term) => (
                        <span key={term} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-bold text-white/45">
                          <Icon name="search" size={8} /> {term}
                        </span>
                      ))}
                      {(row.categories ?? []).length === 0 && (row.matched_terms ?? []).length === 0 && (
                        <span className="text-[7px] font-bold uppercase tracking-widest text-white/25">Sin etiquetas</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : archive.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 bg-black/30 px-6 py-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-white/10 bg-white/[0.03] text-white/30"><Icon name="archive" size={22} /></span>
          <p className="mt-3 font-header text-lg font-black uppercase italic text-white/55">Archivo vacío</p>
          <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-gray-500">Los mensajes archivados por Automod se listarán aquí.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {archive.map((row) => (
            <article key={row.id} className="rounded-2xl border border-white/10 bg-black/40 p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-cyan-300">
                  <Icon name="message" size={9} /> {SCOPES[row.scope]?.label ?? row.scope}
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/55">
                  <Icon name="user" size={9} /> {row.sender_username ? `@${row.sender_username}` : 'Sistema'}
                </span>
                {row.deleted_at && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-rose-300">
                    <Icon name="trash" size={9} /> Borrado{row.deleted_reason ? ` · ${row.deleted_reason}` : ''}
                  </span>
                )}
                <span className="ml-auto inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-white/30">
                  <Icon name="clock" size={9} /> {new Date(row.created_at).toLocaleString('es-VE')}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap rounded-xl border border-white/5 bg-black/30 p-2.5 text-[11px] font-bold text-white/75">{row.content}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
