'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { IconSelect } from './IconSelect';
import { useToast } from './Toast';
import ProfileAvatar from './ProfileAvatar';

export interface SupportProfile {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

export interface SupportMessage {
  id: string;
  ticket_id: string;
  author_id: string | null;
  author_role: 'user' | 'staff' | 'system';
  author_name: string | null;
  body: string;
  is_internal: boolean;
  created_at: string;
  author?: SupportProfile | null;
}

export interface SupportTicket {
  id: string;
  ref: string;
  user_id: string;
  subject: string;
  username: string | null;
  display_name: string | null;
  email: string | null;
  region: string | null;
  contact_type: string | null;
  category: string | null;
  sub_category: string | null;
  message: string | null;
  status: string;
  priority: string;
  assigned_to: string | null;
  user_unread: boolean;
  staff_unread: boolean;
  user_unread_count?: number;
  staff_unread_count?: number;
  created_at: string;
  updated_at: string;
  last_message_at: string;
  message_count: number;
  last_message: SupportMessage | null;
  reporter?: SupportProfile | null;
}

export interface SupportInboxProps {
  currentUserId: string | null;
  getToken: () => Promise<string | null>;
  refreshKey?: number;
  apiBase?: string;
  profileHref?: (username: string) => string;
  onNewTicket?: () => void;
  className?: string;
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pendiente',
  open: 'Abierto',
  in_progress: 'En revision',
  closed: 'Cerrado',
  cancelled: 'Cancelado',
};

const PRIORITY_LABEL: Record<string, string> = {
  low: 'Baja',
  normal: 'Normal',
  high: 'Alta',
  critical: 'Critica',
};

const STAFF_GREENS = ['#34d399', '#10b981', '#22c55e', '#4ade80', '#16a34a', '#059669', '#5eead4'];

function staffGreen(id: string | null | undefined): string {
  const key = String(id || 'staff');
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  return STAFF_GREENS[hash % STAFF_GREENS.length];
}

function statusColor(status: string) {
  if (status === 'pending') return 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300';
  if (status === 'open') return 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300';
  if (status === 'in_progress') return 'border-amber-400/30 bg-amber-400/10 text-amber-300';
  return 'border-white/10 bg-white/5 text-white/50';
}

function priorityColor(priority: string) {
  if (priority === 'critical') return 'border-pink-400/40 bg-pink-400/10 text-pink-300';
  if (priority === 'high') return 'border-purple-400/40 bg-purple-400/10 text-purple-300';
  if (priority === 'low') return 'border-white/10 bg-white/5 text-white/40';
  return 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300';
}

function statusIcon(status: string): 'clock' | 'message-square' | 'refresh' | 'check' {
  if (status === 'pending') return 'clock';
  if (status === 'open') return 'message-square';
  if (status === 'in_progress') return 'refresh';
  return 'check';
}

function priorityIcon(priority: string): 'flame' | 'bolt' | 'clock' | 'arrow-back' {
  if (priority === 'critical') return 'flame';
  if (priority === 'high') return 'bolt';
  if (priority === 'low') return 'arrow-back';
  return 'clock';
}

function defaultProfileHref(username: string) {
  return `https://muzicmania.ciszu.run.place/profile/@${encodeURIComponent(username)}`;
}

async function apiRequest<T>(url: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(String((data as { message?: string; error?: string })?.message ?? (data as { error?: string })?.error ?? 'request_failed')) as Error & { code?: string; status?: number };
    error.code = (data as { error?: string })?.error;
    error.status = response.status;
    throw error;
  }
  return data as T;
}

export function SupportInbox({
  currentUserId,
  getToken,
  refreshKey = 0,
  apiBase = '/api/support/tickets',
  profileHref = defaultProfileHref,
  onNewTicket,
  className = '',
}: SupportInboxProps) {
  const { toast } = useToast();
  const [scope, setScope] = useState<'mine' | 'staff'>('mine');
  const [staffAvailable, setStaffAvailable] = useState(false);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [staffTickets, setStaffTickets] = useState<SupportTicket[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [internalRefresh, setInternalRefresh] = useState(0);

  const load = useCallback(async (which: 'mine' | 'staff', silent = false) => {
    if (!currentUserId) {
      setLoading(false);
      return;
    }
    if (!silent) setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const params = new URLSearchParams({ scope: which });
      if (which === 'staff' && statusFilter) params.set('status', statusFilter);
      if (which === 'staff' && search.trim()) params.set('q', search.trim());
      const data = await apiRequest<{ tickets: SupportTicket[]; staff?: boolean }>(`${apiBase}?${params.toString()}`, token);
      if (which === 'staff') {
        setStaffTickets(Array.isArray(data.tickets) ? data.tickets : []);
        setStaffAvailable(true);
      } else {
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
      }
    } catch (cause) {
      const err = cause as Error & { code?: string; status?: number };
      if (which === 'staff' && (err.status === 403 || err.code === 'forbidden')) {
        setStaffAvailable(false);
        if (scope === 'staff') setScope('mine');
        return;
      }
      if (!silent) setError(err.message || 'No se pudieron cargar los tickets.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [apiBase, currentUserId, getToken, scope, search, statusFilter]);

  useEffect(() => {
    void load('mine');
    void load('staff', true);
  }, [load, refreshKey, internalRefresh]);

  useEffect(() => {
    if (scope === 'staff') void load('staff');
  }, [load, scope]);

  const activeTickets = useMemo(() => tickets.filter((ticket) => ['pending', 'open', 'in_progress'].includes(ticket.status)).length, [tickets]);
  const staffUnread = useMemo(() => staffTickets.filter((ticket) => ticket.staff_unread).length, [staffTickets]);
  const list = scope === 'staff' ? staffTickets : tickets;

  const refresh = () => setInternalRefresh((value) => value + 1);

  if (!currentUserId) {
    return (
      <div className={`rounded-3xl border border-white/10 bg-[#0b0b14] p-10 text-center ${className}`}>
        <Icon name="lock" size={28} className="mx-auto text-white/30" />
        <p className="mt-4 text-[11px] font-black uppercase tracking-widest text-white/50">Inicia sesion para ver tus tickets y chatear con soporte.</p>
      </div>
    );
  }

  if (selectedTicket) {
    return (
      <SupportThread
        ticketId={selectedTicket}
        currentUserId={currentUserId}
        getToken={getToken}
        apiBase={apiBase}
        profileHref={profileHref}
        onBack={() => { setSelectedTicket(null); refresh(); }}
        onChanged={refresh}
        onHistory={staffAvailable ? (username) => { setSelectedTicket(null); setScope('staff'); setSearch(username); } : undefined}
      />
    );
  }

  return (
    <div className={`space-y-5 ${className}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white">
            {scope === 'staff' ? 'Panel staff' : 'Mis tickets'}
          </h2>
          <p className="text-[9px] font-bold uppercase tracking-widest text-gray-500">
            {scope === 'staff' ? 'Bandeja de soporte de toda la web.' : 'Hilos privados con el equipo de soporte.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNewTicket && (
            <button type="button" onClick={onNewTicket} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black">
              <Icon name="add" size={12} /> Nuevo ticket
            </button>
          )}
          {staffAvailable && (
            <button
              type="button"
              onClick={() => { setScope(scope === 'staff' ? 'mine' : 'staff'); setSelectedTicket(null); }}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[9px] font-black uppercase tracking-widest ${scope === 'staff' ? 'bg-emerald-400 text-black' : 'border border-emerald-400/30 bg-emerald-400/10 text-emerald-300'}`}
            >
              <Icon name="security" size={12} />
              {scope === 'staff' ? 'Mis tickets' : 'Panel staff'}
              {scope !== 'staff' && staffUnread > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[8px] text-white">{staffUnread}</span>}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[190px] flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-2">
          <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-widest text-gray-400">
            <span>{scope === 'staff' ? 'Tickets en bandeja' : 'Tickets activos'}</span>
            <span>{scope === 'staff' ? staffTickets.length : `${activeTickets}/3`}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className={`h-full rounded-full transition-all ${scope === 'staff' ? 'bg-emerald-400' : activeTickets >= 3 ? 'bg-red-500' : 'bg-cyan-400'}`}
              style={{ width: scope === 'staff' ? '100%' : `${Math.min(100, (activeTickets / 3) * 100)}%` }}
            />
          </div>
        </div>
        {scope === 'staff' && (
          <>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar @usuario, asunto o tipo..."
              className="min-w-[180px] flex-1 rounded-xl border border-white/10 bg-black/50 px-4 py-2.5 text-[11px] font-bold text-white outline-none placeholder:text-white/25 focus:border-emerald-400/40"
            />
            <IconSelect
              value={statusFilter}
              options={[
                { value: '', label: 'Todos', icon: <Icon name="message-square" size={11} /> },
                { value: 'pending', label: 'Pendientes', icon: <Icon name="clock" size={11} /> },
                { value: 'open', label: 'Abiertos', icon: <Icon name="message-square" size={11} /> },
                { value: 'in_progress', label: 'En revisión', icon: <Icon name="refresh" size={11} /> },
                { value: 'closed', label: 'Cerrados', icon: <Icon name="check" size={11} /> },
              ]}
              onChange={setStatusFilter}
              ariaLabel="Filtrar tickets por estado"
              portal
              buttonClassName="!rounded-xl !border-white/10 !bg-black/60 !px-3 !py-2.5 !text-[9px] !text-white"
            />
            <button type="button" onClick={() => void load('staff')} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70">
              <Icon name="search" size={12} /> Filtrar
            </button>
          </>
        )}
      </div>

      {error && <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-[10px] font-bold text-red-200">{error}</p>}

      {loading ? (
        <div className="flex min-h-[220px] items-center justify-center rounded-3xl border border-white/10 bg-[#0b0b14]">
          <span className="h-9 w-9 animate-spin rounded-full border-4 border-cyan-400/20 border-t-cyan-400" />
        </div>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-[#0b0b14] p-10 text-center">
          <Icon name="message-square" size={26} className="mx-auto text-white/20" />
          <p className="mt-4 font-header text-xl font-black uppercase italic text-white">{scope === 'staff' ? 'Sin tickets en la bandeja' : 'Aun no tienes tickets'}</p>
          <p className="mt-2 text-[9px] font-bold uppercase tracking-widest text-gray-500">Cuando abras uno aparecera aqui con su chat.</p>
          {onNewTicket && scope !== 'staff' && (
            <button type="button" onClick={onNewTicket} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-black">
              <Icon name="add" size={12} /> Crear el primero
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((ticket) => {
            const unreadCount = scope === 'staff' ? ticket.staff_unread_count : ticket.user_unread_count;
            const unreadFlag = scope === 'staff' ? ticket.staff_unread : ticket.user_unread;
            return (
              <article key={ticket.id} className="rounded-2xl border border-white/10 bg-[#0b0b14] p-5 text-white transition-colors hover:border-cyan-400/30">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-cyan-300"><Icon name="file-text" size={9} /> {ticket.ref}</span>
                    <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${statusColor(ticket.status)}`}>
                      <Icon name={statusIcon(ticket.status)} size={9} /> {STATUS_LABEL[ticket.status] ?? ticket.status}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${priorityColor(ticket.priority)}`}>
                      <Icon name={priorityIcon(ticket.priority)} size={9} /> {PRIORITY_LABEL[ticket.priority] ?? ticket.priority}
                    </span>
                    {unreadFlag && (
                      <span className="inline-flex items-center gap-1 rounded-lg border border-red-400/40 bg-red-400/10 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-widest text-red-300">
                        <Icon name="bell" size={9} /> {Math.max(1, unreadCount ?? 1)}
                      </span>
                    )}
                  </div>
                  <span className="text-[8px] font-bold uppercase tracking-widest text-gray-500">{new Date(ticket.last_message_at ?? ticket.created_at).toLocaleString()}</span>
                </div>
                <h3 className="mt-2 truncate font-header text-lg font-black uppercase italic text-white">{ticket.subject || `${ticket.contact_type ?? 'Soporte'} · ${ticket.category ?? 'General'}`}</h3>
                <p className="mt-1 line-clamp-2 text-[11px] italic text-white/60">
                  {ticket.last_message?.is_internal ? 'Nota interna: ' : ''}{ticket.last_message?.body ?? ticket.message ?? 'Sin mensajes.'}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-[8px] font-bold uppercase tracking-widest text-gray-500">
                  {scope === 'staff' && <span>{ticket.reporter?.display_name ?? ticket.display_name ?? 'Usuario'} {ticket.username ? `(@${ticket.username})` : ''}</span>}
                  <span>{ticket.message_count} mensajes</span>
                  {ticket.contact_type && <span>{ticket.contact_type}</span>}
                  {ticket.category && <span>{ticket.category}</span>}
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setSelectedTicket(ticket.id)} className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black">
                    <Icon name="message-square" size={11} /> Abrir chat
                  </button>
                  {scope === 'staff' && ticket.username && (
                    <button type="button" onClick={() => { setSearch(ticket.username ?? ''); void load('staff'); }} className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60">
                      <Icon name="history" size={11} /> Historial
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SupportThread({
  ticketId,
  currentUserId,
  getToken,
  apiBase,
  profileHref,
  onBack,
  onChanged,
  onHistory,
}: {
  ticketId: string;
  currentUserId: string;
  getToken: () => Promise<string | null>;
  apiBase: string;
  profileHref: (username: string) => string;
  onBack: () => void;
  onChanged: () => void;
  onHistory?: (username: string) => void;
}) {
  const { toast } = useToast();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [staffControls, setStaffControls] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const aliveRef = useRef(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const token = await getToken();
      const data = await apiRequest<{ ticket: SupportTicket; messages: SupportMessage[]; staff: boolean }>(`${apiBase}/${ticketId}`, token);
      if (!aliveRef.current) return;
      setTicket(data.ticket);
      setMessages(data.messages);
      setStaffControls(data.staff);
    } catch (cause) {
      if (!silent) toast(cause instanceof Error ? cause.message : 'No se pudo cargar el ticket.', 'error');
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [apiBase, getToken, ticketId, toast]);

  useEffect(() => {
    aliveRef.current = true;
    void load(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, 60_000);
    return () => {
      aliveRef.current = false;
      window.clearInterval(timer);
    };
  }, [load]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const send = async () => {
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      const token = await getToken();
      const data = await apiRequest<{ message: SupportMessage }>(`${apiBase}/${ticketId}/messages`, token, {
        method: 'POST',
        body: JSON.stringify({ body: text, internal: staffControls && internal }),
      });
      setMessages((prev) => [...prev, data.message]);
      setBody('');
      setInternal(false);
      onChanged();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo enviar el mensaje.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const patch = async (values: Record<string, unknown>) => {
    setBusy(true);
    try {
      const token = await getToken();
      await apiRequest(`${apiBase}/${ticketId}`, token, { method: 'PATCH', body: JSON.stringify(values) });
      toast('Ticket actualizado.', 'success');
      await load(true);
      onChanged();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo actualizar.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('¿Eliminar este ticket y todo su historial? Esta accion no se puede deshacer.')) return;
    setBusy(true);
    try {
      const token = await getToken();
      await apiRequest(`${apiBase}/${ticketId}`, token, { method: 'DELETE' });
      toast('Ticket eliminado.', 'success');
      onChanged();
      onBack();
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo eliminar.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const downloadTranscript = () => {
    if (!ticket) return;
    const lines = [
      `Ticket: ${ticket.ref}`,
      `Asunto: ${ticket.subject}`,
      `Estado: ${ticket.status} · Prioridad: ${ticket.priority}`,
      `Emisor: ${ticket.reporter?.display_name || ticket.display_name || '—'} (@${ticket.username || '—'})`,
      `Creado: ${ticket.created_at}`,
      '',
      ...messages.map((message) => {
        const author = message.author?.username ? `@${message.author.username}` : (message.author_name || message.author_role);
        return `[${new Date(message.created_at).toLocaleString()}] ${message.author_role === 'staff' ? 'STAFF ' : ''}${author}${message.is_internal ? ' (nota interna)' : ''}:\n${message.body}\n`;
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${ticket.ref || 'ticket'}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    toast('Transcripcion descargada.', 'success');
  };

  if (loading && !ticket) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center gap-4 rounded-3xl border border-white/10 bg-[#0b0b14]">
        <span className="h-9 w-9 animate-spin rounded-full border-4 border-cyan-400/20 border-t-cyan-400" />
        <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500">Abriendo hilo privado...</span>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="rounded-3xl border border-white/10 bg-[#0b0b14] p-10 text-center">
        <p className="text-sm font-black uppercase tracking-widest text-white/60">Ticket no disponible.</p>
        <button type="button" onClick={onBack} className="mt-5 rounded-xl border border-white/10 px-5 py-2 text-[9px] font-black uppercase tracking-widest text-white">Volver</button>
      </div>
    );
  }

  const closed = ticket.status === 'closed' || ticket.status === 'cancelled';

  return (
    <div className={expanded
      ? 'fixed inset-3 z-[250] flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b14] text-white shadow-2xl'
      : 'overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b14] text-white shadow-2xl'}>
      <div className="border-b border-white/10 p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                <Icon name="arrow-back" size={11} /> Volver
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-cyan-300"><Icon name="file-text" size={11} /> {ticket.ref}</span>
              <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest ${statusColor(ticket.status)}`}>
                <Icon name={statusIcon(ticket.status)} size={11} /> {STATUS_LABEL[ticket.status] ?? ticket.status}
              </span>
              <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest ${priorityColor(ticket.priority)}`}>
                <Icon name={priorityIcon(ticket.priority)} size={11} /> {PRIORITY_LABEL[ticket.priority] ?? ticket.priority}
              </span>
              {staffControls && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                  <Icon name="security" size={11} /> Modo staff
                </span>
              )}
            </div>
            <h2 className="truncate font-header text-xl font-black uppercase italic tracking-tight text-white md:text-2xl">{ticket.subject}</h2>
            <div className="flex flex-wrap gap-3 text-[9px] font-bold uppercase tracking-widest text-gray-500">
              <span>{ticket.reporter?.display_name ?? ticket.display_name ?? '—'} {ticket.username ? `(@${ticket.username})` : ''}</span>
              {ticket.contact_type && <span>{ticket.contact_type}</span>}
              {ticket.category && <span>{ticket.category} / {ticket.sub_category}</span>}
              <span>{new Date(ticket.created_at).toLocaleString()}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setExpanded((value) => !value)} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
              {expanded ? (
                <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2}><path d="M9 3H5a2 2 0 0 0-2 2v4M15 3h4a2 2 0 0 1 2 2v4M9 21H5a2 2 0 0 1-2-2v-4M15 21h4a2 2 0 0 0 2-2v-4" /></svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2}><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M8 21H5a2 2 0 0 1-2-2v-3M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
              )}
              {expanded ? 'Restaurar' : 'Maximizar'}
            </button>
            <button type="button" onClick={downloadTranscript} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
              <Icon name="download" size={12} /> Descargar
            </button>
            {staffControls && (
              <button type="button" disabled={busy || ticket.assigned_to === currentUserId} onClick={() => void patch({ assigned_to: currentUserId })} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-emerald-300 disabled:opacity-40">
                <Icon name={ticket.assigned_to === currentUserId ? 'check' : 'person'} size={12} />
                {ticket.assigned_to === currentUserId ? 'Asignado' : 'Asignarme'}
              </button>
            )}
            {staffControls && ticket.username && onHistory && (
              <button type="button" onClick={() => onHistory(ticket.username ?? '')} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                <Icon name="history" size={12} /> Historial
              </button>
            )}
            {staffControls ? (
              <>
                <IconSelect
                  value={ticket.status}
                  options={[
                    { value: 'pending', label: 'Pendiente', icon: <Icon name="clock" size={11} /> },
                    { value: 'open', label: 'Abierto', icon: <Icon name="message-square" size={11} /> },
                    { value: 'in_progress', label: 'En revisión', icon: <Icon name="refresh" size={11} /> },
                    { value: 'closed', label: 'Cerrado', icon: <Icon name="check" size={11} /> },
                    { value: 'cancelled', label: 'Cancelado', icon: <Icon name="close" size={11} /> },
                  ]}
                  onChange={(value) => { if (!busy) void patch({ status: value }); }}
                  ariaLabel="Estado del ticket"
                  disabled={busy}
                  portal
                  buttonClassName="!rounded-lg !border-white/10 !bg-black/60 !px-2 !py-1.5 !text-[9px] !text-white"
                />
                <IconSelect
                  value={ticket.priority}
                  options={[
                    { value: 'low', label: 'Baja', icon: <Icon name="arrow-back" size={11} /> },
                    { value: 'normal', label: 'Normal', icon: <Icon name="clock" size={11} /> },
                    { value: 'high', label: 'Alta', icon: <Icon name="bolt" size={11} /> },
                    { value: 'critical', label: 'Crítica', icon: <Icon name="flame" size={11} /> },
                  ]}
                  onChange={(value) => { if (!busy) void patch({ priority: value }); }}
                  ariaLabel="Prioridad del ticket"
                  disabled={busy}
                  portal
                  buttonClassName="!rounded-lg !border-white/10 !bg-black/60 !px-2 !py-1.5 !text-[9px] !text-white"
                />
              </>
            ) : !closed ? (
              <button type="button" disabled={busy} onClick={() => void patch({ status: 'closed' })} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                <Icon name="check" size={12} /> Cerrar ticket
              </button>
            ) : null}
            <button type="button" disabled={busy} onClick={() => void remove()} className="inline-flex items-center gap-1.5 rounded-lg border border-pink-400/30 bg-pink-400/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-pink-300">
              <Icon name="delete" size={12} /> Eliminar
            </button>
          </div>
        </div>
      </div>

      <div className={expanded
        ? 'min-h-0 flex-1 space-y-3 overflow-y-auto p-5 md:p-6'
        : 'max-h-[46vh] min-h-[260px] space-y-3 overflow-y-auto p-5 md:p-6'}>
        {messages.map((message) => {
          const mine = message.author_id === currentUserId;
          const staff = message.author_role === 'staff';
          const green = staffGreen(message.author_id || message.author_name);
          const betatesting = staff && message.author_id === ticket.user_id;
          const authorUsername = message.author?.username || null;
          const avatar = message.author?.avatar_url || null;
          const authorLabel = message.author?.display_name || message.author_name || (staff ? 'Staff' : 'Usuario');
          const avatarNode = avatar ? (
            <ProfileAvatar src={avatar} alt={authorLabel} className="h-full w-full object-cover text-white/60" loading="lazy" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-[11px] font-black text-white/60">{authorLabel.slice(0, 1).toUpperCase()}</span>
          );
          return (
            <div key={message.id} className={`flex min-w-0 gap-2 ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
              {authorUsername ? (
                <a href={profileHref(authorUsername)} target="_blank" rel="noreferrer" className="mt-1 h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5 transition-transform hover:scale-105" title={`Ver perfil de ${authorLabel}`}>
                  {avatarNode}
                </a>
              ) : (
                <div className="mt-1 h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5">{avatarNode}</div>
              )}
              <div
                className={`min-w-0 max-w-[85%] rounded-2xl border px-4 py-3 md:max-w-[78%] ${
                  message.is_internal ? 'border-amber-400/30 bg-amber-400/10' : staff ? '' : 'border-white/10 bg-white/5'
                }`}
                style={staff && !message.is_internal ? { borderColor: `${green}55`, background: `${green}14` } : undefined}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-gray-500">
                  {authorUsername ? (
                    <a href={profileHref(authorUsername)} target="_blank" rel="noreferrer" className="hover:underline" style={{ color: staff ? green : '#67e8f9' }}>
                      {authorLabel} · @{authorUsername}
                    </a>
                  ) : (
                    <span style={{ color: staff ? green : '#67e8f9' }}>{authorLabel}</span>
                  )}
                  {betatesting && <span className="inline-flex items-center gap-1 rounded border border-fuchsia-400/40 bg-fuchsia-400/10 px-1 text-fuchsia-300"><Icon name="certificates" size={9} /> BETATESTING</span>}
                  {staff && !betatesting && (
                    <span className="inline-flex items-center gap-1 rounded border px-1" style={{ borderColor: `${green}66`, color: green, background: `${green}14` }}>
                      <Icon name="security" size={9} /> STAFF
                    </span>
                  )}
                  {mine && <span className="rounded border border-white/15 px-1 text-white/40">TÚ</span>}
                  {message.is_internal && <span className="rounded border border-amber-400/30 px-1 text-amber-300">Nota interna</span>}
                  <span className="ml-auto">{new Date(message.created_at).toLocaleString()}</span>
                </div>
                <p className="max-w-full whitespace-pre-wrap break-words text-[12px] font-medium leading-relaxed text-white/85 [overflow-wrap:anywhere]">{message.body}</p>
              </div>
            </div>
          );
        })}
        {messages.length === 0 && <p className="py-10 text-center text-[10px] font-bold uppercase tracking-widest text-gray-600">Sin mensajes.</p>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-white/10 p-5 md:p-6">
        {closed && !staffControls ? (
          <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-[10px] font-bold uppercase tracking-widest text-white/50">
            Ticket cerrado. Abre uno nuevo si necesitas seguir hablando con soporte.
          </p>
        ) : (
          <>
            <textarea
              rows={3}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                  event.preventDefault();
                  void send();
                }
              }}
              placeholder={staffControls ? 'Responde al usuario o deja una nota interna...' : 'Escribe tu respuesta...'}
              className="w-full resize-none rounded-2xl border border-white/10 bg-black/50 px-4 py-3 text-[12px] font-medium text-white outline-none placeholder:text-white/25 focus:border-cyan-400/50"
              maxLength={4000}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {staffControls && (
                  <label className="flex cursor-pointer items-center gap-2 text-[9px] font-black uppercase tracking-widest text-amber-300">
                    <input type="checkbox" checked={internal} onChange={(event) => setInternal(event.target.checked)} className="h-3.5 w-3.5 accent-amber-400" />
                    Nota interna
                  </label>
                )}
                <span className="text-[9px] font-bold uppercase tracking-widest text-gray-600">Ctrl+Enter envia</span>
              </div>
              <button
                type="button"
                onClick={() => void send()}
                disabled={busy || !body.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:scale-[1.02] disabled:opacity-40"
              >
                <Icon name={internal ? 'archive' : 'paper-plane'} size={13} />
                {busy ? 'Enviando...' : internal ? 'Guardar nota' : 'Enviar'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
