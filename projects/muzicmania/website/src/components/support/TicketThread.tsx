'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@ciszu/ui';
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
    const timer = window.setInterval(() => void load(true), 15_000);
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
    <div className="overflow-hidden rounded-[3rem] border border-white/10 bg-doc-dark shadow-2xl">
      <div className="border-b border-white/10 p-5 md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={onBack} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
                ← Volver
              </button>
              <span className="rounded-lg bg-white/5 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-neon-blue">{ticket.ref}</span>
              <span className={`rounded-lg border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest ${statusColor(ticket.status)}`}>{STATUS_LABEL[ticket.status] ?? ticket.status}</span>
              <span className={`rounded-lg border px-2.5 py-1 text-[9px] font-black uppercase tracking-widest ${priorityColor(ticket.priority)}`}>{PRIORITY_LABEL[ticket.priority] ?? ticket.priority}</span>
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
            {staffControls ? (
              <>
                <select
                  value={ticket.status}
                  disabled={busy}
                  onChange={(e) => void patch({ status: e.target.value })}
                  className="rounded-lg border border-white/10 bg-black/60 px-2 py-1.5 text-[9px] font-bold uppercase text-white"
                >
                  <option value="pending">Pendiente</option>
                  <option value="open">Abierto</option>
                  <option value="in_progress">En revision</option>
                  <option value="closed">Cerrado</option>
                  <option value="cancelled">Cancelado</option>
                </select>
                <select
                  value={ticket.priority}
                  disabled={busy}
                  onChange={(e) => void patch({ priority: e.target.value })}
                  className="rounded-lg border border-white/10 bg-black/60 px-2 py-1.5 text-[9px] font-bold uppercase text-white"
                >
                  <option value="low">Baja</option>
                  <option value="normal">Normal</option>
                  <option value="high">Alta</option>
                  <option value="critical">Critica</option>
                </select>
              </>
            ) : !closed ? (
              <button type="button" disabled={busy} onClick={() => void patch({ status: 'closed' })} className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                Cerrar ticket
              </button>
            ) : null}
            <button type="button" disabled={busy} onClick={() => void remove()} className="rounded-lg border border-neon-pink/30 bg-neon-pink/10 px-3 py-1.5 text-[9px] font-black uppercase tracking-widest text-neon-pink">
              Eliminar
            </button>
          </div>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-2 text-[9px] font-bold uppercase tracking-widest text-gray-500 md:grid-cols-3">
          <span>Emisor: {ticket.reporter?.display_name ?? ticket.display_name ?? '—'} {ticket.username ? `(@${ticket.username})` : ''}</span>
          <span>Email: {ticket.email ?? '—'}</span>
          <span>Mensajes: {messages.filter((message) => staffControls || !message.is_internal).length}</span>
        </div>
      </div>

      <div className="max-h-[46vh] min-h-[260px] space-y-3 overflow-y-auto p-5 custom-scrollbar md:p-7">
        {messages.map((message) => {
          const mine = message.author_id === currentUserId;
          const staff = message.author_role === 'staff';
          return (
            <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[92%] rounded-2xl border px-4 py-3 md:max-w-[78%] ${
                message.is_internal
                  ? 'border-amber-400/30 bg-amber-400/10'
                  : staff
                    ? 'border-emerald-400/20 bg-emerald-400/5'
                    : 'border-white/10 bg-white/5'
              }`}>
                <div className="mb-1 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-gray-500">
                  <span className={staff ? 'text-emerald-300' : 'text-neon-cyan'}>{message.author_name || (staff ? 'Staff' : 'Usuario')}</span>
                  {message.is_internal && <span className="rounded border border-amber-400/30 px-1 text-amber-300">Nota interna</span>}
                  <span>{new Date(message.created_at).toLocaleString()}</span>
                </div>
                <p className="whitespace-pre-wrap text-[12px] font-medium leading-relaxed text-white/85">{message.body}</p>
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
                className="rounded-xl bg-gradient-to-r from-neon-pink to-neon-purple px-5 py-2.5 text-[10px] font-black uppercase tracking-widest text-white transition-all hover:scale-[1.02] disabled:opacity-40"
              >
                {busy ? 'Enviando...' : internal ? 'Guardar nota' : 'Enviar'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
