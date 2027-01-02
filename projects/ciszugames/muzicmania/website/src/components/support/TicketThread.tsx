'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon, IconSelect, ProfileAvatar, useToast } from '@ciszu/ui';
import { countryLabel } from '@/lib/countries';
import { deleteTicket, fetchTicket, sendTicketMessage, updateTicket, type SupportMessage, type SupportTicket } from '@/lib/supportApi';
import { inputClass } from './SupportField';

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

function statusColor(status: string) {
  if (status === 'pending') return 'border-neon-blue/30 bg-neon-blue/10 text-neon-blue';
  if (status === 'open') return 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300';
  if (status === 'in_progress') return 'border-amber-400/30 bg-amber-400/10 text-amber-300';
  return 'border-white/10 bg-white/5 text-white/50';
}

function priorityColor(priority: string) {
  if (priority === 'critical') return 'border-neon-pink/40 bg-neon-pink/10 text-neon-pink';
  if (priority === 'high') return 'border-purple-400/40 bg-purple-400/10 text-purple-300';
  if (priority === 'low') return 'border-white/10 bg-white/5 text-white/40';
  return 'border-neon-blue/30 bg-neon-blue/10 text-neon-blue';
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

const STAFF_GREENS = ['#34d399', '#10b981', '#22c55e', '#4ade80', '#16a34a', '#059669', '#5eead4'];

function staffGreen(id: string | null | undefined): string {
  const key = String(id || 'staff');
  let hash = 0;
  for (let index = 0; index < key.length; index += 1) hash = (hash * 31 + key.charCodeAt(index)) >>> 0;
  return STAFF_GREENS[hash % STAFF_GREENS.length];
}

export default function TicketThread({
  ticketId,
  staffMode,
  currentUserId,
  onBack,
  onChanged,
}: {
  ticketId: string;
  staffMode: boolean;
  currentUserId: string | null;
  onBack: () => void;
  onChanged: () => void;
}) {
  const { toast } = useToast();
  const [ticket, setTicket] = useState<SupportTicket | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [staffControls, setStaffControls] = useState(staffMode);
  const [expanded, setExpanded] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const aliveRef = useRef(true);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const data = await fetchTicket(ticketId);
      if (!aliveRef.current) return;
      setTicket(data.ticket);
      setMessages(data.messages);
      setStaffControls(data.staff);
    } catch (error) {
      if (!silent) toast(error instanceof Error ? error.message : 'No se pudo cargar el ticket.', 'error');
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [ticketId, toast]);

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
      const result = await sendTicketMessage(ticketId, text, staffControls && internal);
      setMessages((prev) => [...prev, result.message]);
      setBody('');
      setInternal(false);
      onChanged();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo enviar el mensaje.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const patch = async (values: Record<string, unknown>) => {
    setBusy(true);
    try {
      await updateTicket(ticketId, values);
      toast('Ticket actualizado.', 'success');
      await load(true);
      onChanged();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo actualizar.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('¿Eliminar este ticket y todo su historial? Esta accion no se puede deshacer.')) return;
    setBusy(true);
    try {
      await deleteTicket(ticketId);
      toast('Ticket eliminado.', 'success');
      onChanged();
      onBack();
    } catch (error) {
      toast(error instanceof Error ? error.message : 'No se pudo eliminar.', 'error');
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
      `Pais: ${countryLabel(ticket.region)}`,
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
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-4">
        <span className="h-10 w-10 animate-spin rounded-full border-4 border-neon-purple/20 border-t-neon-purple" />
        <span className="text-[10px] font-black uppercase tracking-[0.4em] text-gray-500">Abriendo hilo privado...</span>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="rounded-[3rem] border border-white/10 bg-doc-dark p-10 text-center">
        <p className="text-sm font-black uppercase tracking-widest text-white/60">Ticket no disponible.</p>
        <button type="button" onClick={onBack} className="mt-6 rounded-xl border border-white/10 px-5 py-2 text-[9px] font-black uppercase tracking-widest text-white">Volver</button>
      </div>
    );
  }

  const closed = ticket.status === 'closed' || ticket.status === 'cancelled';

  return (
    <div className={expanded
      ? 'fixed inset-3 z-[250] flex flex-col overflow-hidden rounded-[2rem] border border-white/10 bg-doc-dark shadow-2xl'
      : 'overflow-hidden rounded-[3rem] border border-white/10 bg-doc-dark shadow-2xl'}>
      <div className="border-b border-white/10 p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                <Icon name="arrow-back" size={11} /> Volver
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-neon-blue">
                <Icon name="file-text" size={11} /> {ticket.ref}
              </span>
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
            <h2 className="truncate text-xl font-header font-black uppercase italic tracking-tight text-white md:text-2xl">{ticket.subject}</h2>
            <div className="flex flex-wrap gap-3 text-[9px] font-bold uppercase tracking-widest text-gray-500">
              <span>{countryLabel(ticket.region)}</span>
              <span>{ticket.contact_type}</span>
              <span>{ticket.category} / {ticket.sub_category}</span>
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
            {ticket.username && (
              <Link href={`/support?tab=staff&q=${encodeURIComponent(ticket.username)}`} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                <Icon name="history" size={12} /> Historial
              </Link>
            )}
            {staffControls ? (
              <>
                <IconSelect
                  value={ticket.status}
                  options={[
                    { value: 'pending', label: 'Pendiente', icon: <Icon name="clock" size={11} /> },
                    { value: 'open', label: 'Abierto', icon: <Icon name="message" size={11} /> },
                    { value: 'in_progress', label: 'En revisión', icon: <Icon name="refresh" size={11} /> },
                    { value: 'closed', label: 'Cerrado', icon: <Icon name="check" size={11} /> },
                    { value: 'cancelled', label: 'Cancelado', icon: <Icon name="close" size={11} /> },
                  ]}
                  onChange={(value) => { if (!busy) void patch({ status: value }); }}
                  ariaLabel="Estado del ticket"
                  disabled={busy}
                  portal
                  buttonClassName="!rounded-xl !border-white/15 !bg-black/60 !px-3 !py-2 !text-[9px] !text-white"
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
                  buttonClassName="!rounded-xl !border-white/15 !bg-black/60 !px-3 !py-2 !text-[9px] !text-white"
                />
              </>
            ) : !closed ? (
              <button type="button" disabled={busy} onClick={() => void patch({ status: 'closed' })} className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                <Icon name="check" size={12} /> Cerrar ticket
              </button>
            ) : null}
            <button type="button" disabled={busy} onClick={() => void remove()} className="inline-flex items-center gap-1.5 rounded-lg border border-neon-pink/30 bg-neon-pink/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-neon-pink">
              <Icon name="delete" size={12} /> Eliminar
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 text-[9px] font-bold uppercase tracking-widest text-gray-500 md:grid-cols-3">
          <span>Emisor: {ticket.reporter?.display_name ?? ticket.display_name ?? '—'} {ticket.username ? `(@${ticket.username})` : ''}</span>
          <span>Email: {ticket.email ?? '—'}</span>
          <span>Mensajes: {messages.filter((message) => staffControls || !message.is_internal).length}</span>
        </div>
      </div>

      <div className={expanded
        ? 'min-h-0 flex-1 space-y-3 overflow-y-auto p-5 custom-scrollbar md:p-7'
        : 'max-h-[46vh] min-h-[260px] space-y-3 overflow-y-auto p-5 custom-scrollbar md:p-7'}>
        {messages.map((message) => {
          const mine = message.author_id === currentUserId;
          const staff = message.author_role === 'staff';
          const green = staffGreen(message.author_id || message.author_name);
          const betatesting = staff && message.author_id === ticket.user_id;
          const authorUsername = message.author?.username || null;
          const avatar = message.author?.avatar_url || null;
          const authorLabel = message.author?.display_name || message.author_name || (staff ? 'Staff' : 'Usuario');
          return (
            <div key={message.id} className={`flex min-w-0 gap-2 ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
              {authorUsername ? (
                <Link href={`/profile/@${encodeURIComponent(authorUsername)}`} className="mt-1 h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5 transition-transform hover:scale-105" title={`Ver perfil de ${authorLabel}`}>
                  {avatar ? (
                    <ProfileAvatar src={avatar} alt={authorLabel} className="h-full w-full object-cover text-white/60" loading="lazy" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[11px] font-black text-white/60">{authorLabel.slice(0, 1).toUpperCase()}</span>
                  )}
                </Link>
              ) : (
                <div className="mt-1 h-8 w-8 shrink-0 overflow-hidden rounded-full border border-white/10 bg-white/5">
                  {avatar ? (
                    <ProfileAvatar src={avatar} alt={authorLabel} className="h-full w-full object-cover text-white/60" loading="lazy" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[11px] font-black text-white/60">{authorLabel.slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
              )}
              <div className={`min-w-0 max-w-[85%] rounded-2xl border px-4 py-3 md:max-w-[78%] ${
                message.is_internal
                  ? 'border-amber-400/30 bg-amber-400/10'
                  : staff
                    ? ''
                    : 'border-white/10 bg-white/5'
              }`}
                style={staff && !message.is_internal ? { borderColor: `${green}55`, background: `${green}14` } : undefined}
              >
                <div className="mb-1 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-gray-500">
                  {authorUsername ? (
                    <Link href={`/profile/@${encodeURIComponent(authorUsername)}`} className="hover:underline" style={{ color: staff ? green : '#67e8f9' }}>
                      {authorLabel} · @{authorUsername}
                    </Link>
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

      <div className="border-t border-white/10 p-5 md:p-7">
        {closed && !staffControls ? (
          <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-center text-[10px] font-bold uppercase tracking-widest text-white/50">
            Ticket cerrado. Abre uno nuevo si necesitas seguir hablando con soporte.
          </p>
        ) : (
          <>
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={staffControls ? 'Responde al usuario o deja una nota interna...' : 'Escribe tu respuesta...'}
              className={`${inputClass} resize-none`}
              maxLength={4000}
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {staffControls && (
                  <label className="flex cursor-pointer items-center gap-2 text-[9px] font-black uppercase tracking-widest text-amber-300">
                    <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} className="h-3.5 w-3.5 accent-amber-400" />
                    Nota interna
                  </label>
                )}
                <span className="text-[9px] font-bold uppercase tracking-widest text-gray-600">Ctrl+Enter envia</span>
              </div>
              <button
                type="button"
                onClick={() => void send()}
                disabled={busy || !body.trim()}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-neon-pink to-neon-purple px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:scale-[1.02] disabled:opacity-40"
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
