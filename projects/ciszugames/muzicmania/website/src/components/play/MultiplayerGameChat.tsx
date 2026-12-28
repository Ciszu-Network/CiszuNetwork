'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Icon, ProfileAvatar, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';

interface RoomChatMessage {
  id: number | string;
  sender_id: string | null;
  content: string;
  message_type?: string | null;
  created_at: string;
  sender?: { username: string | null; display_name: string | null; avatar_url?: string | null; is_staff?: boolean } | null;
}

async function authFetch(input: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

/**
 * Chat temporal de sala durante la partida multijugador (mismo backend
 * `/api/chat?scope=room`, Automod y archivo de moderación). Se oculta al
 * cerrarse la sala o salir de la partida.
 */
export default function MultiplayerGameChat({ roomId, userId }: { roomId: string | null; userId: string | null }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<RoomChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [unread, setUnread] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastCountRef = useRef(0);
  const openRef = useRef(false);
  openRef.current = open;

  const load = useCallback(async () => {
    if (!roomId || !userId) return;
    try {
      const response = await authFetch(`/api/chat?scope=room&room_id=${encodeURIComponent(roomId)}`, { cache: 'no-store' });
      if (!response.ok) {
        if (response.status === 403 || response.status === 404) {
          setMessages([]);
        }
        return;
      }
      const data = (await response.json().catch(() => ({}))) as { messages?: RoomChatMessage[] };
      const next = Array.isArray(data.messages) ? data.messages : [];
      setMessages(next);
      if (!openRef.current && next.length > lastCountRef.current) {
        setUnread((count) => count + Math.max(0, next.length - lastCountRef.current));
      }
      lastCountRef.current = next.length;
    } catch {
      /* siguiente tick */
    }
  }, [roomId, userId]);

  useEffect(() => {
    setMessages([]);
    setUnread(0);
    lastCountRef.current = 0;
    if (!roomId || !userId) return;
    void load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [roomId, userId, load]);

  useEffect(() => {
    if (!open) return;
    setUnread(0);
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [open, messages.length]);

  if (!roomId || !userId) return null;

  const send = async () => {
    const content = draft.trim();
    if (!content || busy) return;
    setBusy(true);
    setDraft('');
    try {
      const response = await authFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: 'room', room_id: roomId, content }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        message?: string | RoomChatMessage;
        error?: string;
        moderation?: { censored?: boolean; action?: string; message?: string } | null;
      };
      if (!response.ok || typeof data.message === 'string' || !data.message) {
        const reason = (typeof data.message === 'string' ? data.message : '') || data.error || 'No se pudo enviar.';
        toast(reason, 'error');
        setDraft(content);
        return;
      }
      if (data.moderation?.censored) toast('Automod censuró palabras ofensivas de tu mensaje.', 'info');
      if (data.moderation?.action && data.moderation.action !== 'none') {
        toast(data.moderation.message || `Automod aplicó una sanción: ${data.moderation.action}.`, 'error');
      }
      await load();
    } catch {
      toast('No se pudo enviar el mensaje.', 'error');
      setDraft(content);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-[95] flex flex-col items-end gap-2">
      {open && (
        <div className="flex h-[24rem] w-[19rem] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#080b12]/95 shadow-2xl backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 p-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-white">Chat de sala</p>
              <p className="text-[7px] font-bold uppercase tracking-widest text-white/35">Temporal · se archiva al cerrar la sala</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-white/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-white/50 hover:text-white">Cerrar</button>
          </div>
          <div ref={listRef} className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {messages.length === 0 ? (
              <p className="py-8 text-center text-[8px] font-black uppercase tracking-widest text-white/25">Sin mensajes en la sala.</p>
            ) : messages.map((message, index) => {
              const mine = message.sender_id === userId;
              const isSystem = message.message_type === 'system' || !message.sender_id;
              const author = message.sender?.display_name || message.sender?.username || 'Jugador';
              const time = new Date(message.created_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
              if (isSystem) {
                return (
                  <div key={`${message.id}-${index}`} className="flex justify-center">
                    <span className="rounded-full border border-orange-400/25 bg-orange-400/[0.07] px-2.5 py-1 text-center text-[7px] font-bold uppercase tracking-widest text-orange-200/80">{message.content}</span>
                  </div>
                );
              }
              const avatar = message.sender?.avatar_url ? (
                <ProfileAvatar src={message.sender.avatar_url} alt={author} className="h-6 w-6 rounded-full object-cover" />
              ) : (
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-[8px] font-black text-white/60">{author.charAt(0).toUpperCase()}</span>
              );
              return (
                <div key={`${message.id}-${index}`} className={`flex items-end gap-1.5 ${mine ? 'justify-end' : 'justify-start'}`}>
                  {!mine && avatar}
                  <div className={`max-w-[82%] rounded-2xl px-2.5 py-1.5 text-[10px] ${mine ? 'bg-neon-cyan/[0.14] text-white' : 'bg-white/[0.06] text-white/85'}`}>
                    {!mine && <p className="mb-0.5 text-[7px] font-black uppercase tracking-widest text-neon-cyan/80">{author}{message.sender?.is_staff ? ' · STAFF' : ''}</p>}
                    <p className="whitespace-pre-wrap break-words">{message.content}</p>
                    <p className="mt-0.5 text-right text-[6px] uppercase tracking-widest text-white/25">{time}</p>
                  </div>
                  {mine && avatar}
                </div>
              );
            })}
          </div>
          <div className="flex gap-1.5 border-t border-white/10 p-2">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void send(); } }}
              maxLength={1000}
              placeholder="Mensaje para la sala…"
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/50 px-2.5 py-2 text-[10px] text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/50"
            />
            <button type="button" disabled={busy || !draft.trim()} onClick={() => void send()} className="rounded-lg bg-neon-cyan px-2.5 py-2 text-[8px] font-black uppercase tracking-widest text-black disabled:opacity-40">
              Enviar
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex items-center gap-2 rounded-full border border-neon-cyan/40 bg-[#080b12]/95 px-3.5 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan shadow-lg backdrop-blur-md hover:bg-neon-cyan hover:text-black"
      >
        <Icon name="message-square" size={14} /> Chat de sala
        {unread > 0 && !open && (
          <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-neon-pink px-1 text-[8px] font-black text-black">{unread > 99 ? '99+' : unread}</span>
        )}
      </button>
    </div>
  );
}
