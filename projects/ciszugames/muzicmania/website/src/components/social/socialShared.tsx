'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/config/supabase';
import { ProfileAvatar } from '@ciszu/ui';
import { ConfirmDialog, PromptDialog } from '@/components/shared/StudioControls';
import { navigateInternal } from '@/lib/embedNav';

export interface SocialPromptRequest {
  kind: 'nickname' | 'report';
  person: SocialPerson;
  title: string;
  description?: string;
  label: string;
  initialValue?: string;
  confirmLabel: string;
}

export interface SocialConfirmRequest {
  kind: 'block';
  person: SocialPerson;
  title: string;
  description: string;
  confirmLabel: string;
}

export interface SocialPerson {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  dm_privacy?: string | null;
  deleted_at?: string | null;
  show_online_status?: boolean;
  show_last_seen?: boolean;
  online?: boolean;
  status?: 'active' | 'dnd' | 'offline';
  last_seen_at?: string | null;
  nickname?: string | null;
  muted?: boolean;
  blocked?: boolean;
  is_following?: boolean;
  follows_me?: boolean;
  is_friend?: boolean;
  unread?: number;
}

export interface SocialRequest {
  id: string;
  sender_id?: string;
  recipient_id?: string;
  status: string;
  created_at: string;
  user: Pick<SocialPerson, 'id' | 'username' | 'display_name' | 'avatar_url'> | null;
  person?: SocialPerson;
}

export interface SocialUnread {
  dm: number;
  global: number;
  blog: number;
  groups: number;
  group_unread: Record<string, number>;
  dm_unread: Record<string, number>;
}

export interface SocialData {
  friends: SocialPerson[];
  followers: SocialPerson[];
  following: SocialPerson[];
  incoming: SocialRequest[];
  outgoing: SocialRequest[];
  blocked: SocialPerson[];
  incomingCount: number;
  unread: SocialUnread;
}

export const EMPTY_SOCIAL: SocialData = {
  friends: [],
  followers: [],
  following: [],
  incoming: [],
  outgoing: [],
  blocked: [],
  incomingCount: 0,
  unread: { dm: 0, global: 0, blog: 0, groups: 0, group_unread: {}, dm_unread: {} },
};

export interface GroupInfo {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
  member_ids?: string[];
  members?: Array<Pick<SocialPerson, 'id' | 'username' | 'display_name' | 'avatar_url'>>;
  last_message?: string | null;
  last_at?: string | null;
}

export interface ChatMessageRow {
  id: string | number;
  scope: string;
  room_id?: string | null;
  group_id?: string | null;
  sender_id: string | null;
  recipient_id?: string | null;
  content: string;
  message_type?: 'user' | 'system' | string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  read_at?: string | null;
  client_id?: string | null;
  sender?: (SocialPerson & { role?: string | null; is_staff?: boolean }) | null;
  _status?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed' | 'not_arrived';
  _error?: string;
  _clientId?: string;
}

export async function authToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  } catch {
    return null;
  }
}

export async function socialApiFetch(input: string, init: RequestInit = {}) {
  const token = await authToken();
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

export async function socialAction(targetId: string, action: string, value?: string) {
  const response = await socialApiFetch('/api/social/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ targetId, action, ...(value !== undefined ? { value } : {}) }),
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string; [key: string]: unknown };
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la acción.');
  return data;
}

export function personName(person: Pick<SocialPerson, 'display_name' | 'username'> | null | undefined): string {
  if (!person) return 'Usuario';
  return person.display_name || person.username || 'Usuario';
}

export function personLabel(person: SocialPerson): string {
  const base = personName(person);
  return person.nickname ? `${base} (${person.nickname})` : base;
}

export function formatLastSeen(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  if (diff < 60_000) return 'hace un momento';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `hace ${days} d`;
  return date.toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
}

export function presenceLabel(person: SocialPerson): string {
  if (person.show_online_status === false) return 'Estado oculto';
  if (person.status === 'dnd') return 'No molestar';
  if (person.status === 'active' || person.online) return 'En línea';
  if (person.show_last_seen !== false && person.last_seen_at) return `Desconectado · Últ. conexión ${formatLastSeen(person.last_seen_at)}`;
  return 'Desconectado';
}

export function presenceDotClass(person: SocialPerson): string {
  if (person.show_online_status === false) return 'bg-slate-500';
  if (person.status === 'dnd') return 'bg-amber-400';
  if (person.status === 'active' || person.online) return 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]';
  return 'bg-slate-500';
}

export function canMessagePerson(person: SocialPerson): boolean {
  if (person.blocked) return false;
  if (person.dm_privacy === 'nobody') return false;
  if (person.dm_privacy === 'friends' && !person.is_friend) return false;
  return true;
}

export function useSocialData(enabled = true, pollMs = 0) {
  const [data, setData] = useState<SocialData>(EMPTY_SOCIAL);
  const [groups, setGroups] = useState<GroupInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const [socialRes, groupsRes] = await Promise.all([
        socialApiFetch('/api/social', { cache: 'no-store' }),
        socialApiFetch('/api/groups', { cache: 'no-store' }),
      ]);
      if (socialRes.ok) {
        const body = (await socialRes.json()) as Partial<SocialData>;
        setData({ ...EMPTY_SOCIAL, ...body, unread: { ...EMPTY_SOCIAL.unread, ...(body.unread ?? {}) } });
        setError('');
      } else if (socialRes.status === 401) {
        setData(EMPTY_SOCIAL);
      } else {
        const body = (await socialRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || 'No se pudo cargar VibeWave.');
      }
      if (groupsRes.ok) {
        const body = (await groupsRes.json()) as { groups?: GroupInfo[] };
        if (Array.isArray(body.groups)) setGroups(body.groups);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error cargando VibeWave.');
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void refresh();
    if (!enabled || pollMs <= 0) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, pollMs);
    return () => clearInterval(timer);
  }, [enabled, pollMs, refresh]);

  return { data, groups, setGroups, loading, error, refresh };
}

export async function exportChat(person: SocialPerson) {
  const response = await socialApiFetch(`/api/chat?scope=dm&with=${encodeURIComponent(person.id)}`, { cache: 'no-store' });
  const body = (await response.json().catch(() => ({}))) as { messages?: ChatMessageRow[]; error?: string };
  if (!response.ok) throw new Error(body.error || 'No se pudo exportar el chat.');
  const lines = (body.messages ?? []).map((message) => {
    const author = message.sender_id === person.id ? personName(person) : 'Tú';
    const stamp = new Date(message.created_at).toLocaleString('es-VE');
    return `[${stamp}] ${author}: ${message.content}`;
  });
  const text = `Chat con ${personName(person)}${person.username ? ` (@${person.username})` : ''}\n\n${lines.join('\n') || 'Sin mensajes.'}\n`;
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `chat-${person.username || person.id.slice(0, 8)}.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ── Iconos inline ligeros ─────────────────────────────────────────────── */
export function SendIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" />
    </svg>
  );
}
export function MoreIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" />
    </svg>
  );
}
export function MutedIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H2v6h4l5 4V5Z" /><line x1="22" y1="9" x2="16" y2="15" /><line x1="16" y1="9" x2="22" y2="15" />
    </svg>
  );
}
export function SoundIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" />
    </svg>
  );
}
export function ImageIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="8.5" cy="9.5" r="1.5" /><path d="m21 16-5-5-9 9" />
    </svg>
  );
}

export function Avatar({
  person,
  size = 36,
  showPresence = false,
}: {
  person: Pick<SocialPerson, 'display_name' | 'username' | 'avatar_url'> & Partial<SocialPerson>;
  size?: number;
  showPresence?: boolean;
}) {
  const name = personName(person);
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {person.avatar_url ? (
        <ProfileAvatar src={person.avatar_url} alt={name} className="h-full w-full rounded-full object-cover text-neon-cyan" />
      ) : (
        <span
          className="grid h-full w-full place-items-center rounded-full bg-gradient-to-br from-cyan-400/25 to-fuchsia-500/25 font-header font-black text-neon-cyan"
          style={{ fontSize: Math.max(10, Math.round(size * 0.36)) }}
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      {showPresence && (
        <span
          className={`absolute bottom-0 right-0 rounded-full border-2 border-[#080a12] ${presenceDotClass(person as SocialPerson)}`}
          style={{ width: Math.max(9, Math.round(size * 0.3)), height: Math.max(9, Math.round(size * 0.3)) }}
          title={presenceLabel(person as SocialPerson)}
        />
      )}
    </span>
  );
}

export type MenuItem = {
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  hidden?: boolean;
  onSelect: () => void | Promise<void>;
};

export function ActionMenu({
  items,
  align = 'right',
  buttonClassName = '',
  label = 'Más opciones',
}: {
  items: MenuItem[];
  align?: 'left' | 'right';
  buttonClassName?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const visible = items.filter((item) => !item.hidden);
  return (
    <div className="relative shrink-0" ref={ref}>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          event.preventDefault();
          setOpen((value) => !value);
        }}
        aria-label={label}
        title={label}
        className={buttonClassName || 'grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/60 transition hover:border-neon-cyan/40 hover:text-white'}
      >
        <MoreIcon />
      </button>
      {open && (
        <div
          className={`absolute top-full z-[80] mt-1 max-h-80 w-56 overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0b16] p-1.5 text-left shadow-[0_24px_60px_-16px_rgba(0,0,0,0.95)] custom-scrollbar ${align === 'right' ? 'right-0' : 'left-0'}`}
          role="menu"
        >
          {visible.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              onClick={(event) => {
                event.stopPropagation();
                event.preventDefault();
                setOpen(false);
                void item.onSelect();
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[10px] font-bold transition ${
                item.danger ? 'text-rose-300 hover:bg-rose-500/10' : 'text-white/70 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              {item.icon && <span className="grid h-4 w-4 shrink-0 place-items-center opacity-70">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function buildPersonActions(options: {
  person: SocialPerson;
  onOpenChat?: (person: SocialPerson) => void;
  onBlocked?: (person: SocialPerson) => void;
  onChanged?: () => void | Promise<void>;
  onNotice?: (message: string) => void;
  onPrompt?: (request: SocialPromptRequest) => void;
  onConfirm?: (request: SocialConfirmRequest) => void;
}): MenuItem[] {
  const { person, onOpenChat, onBlocked, onChanged, onNotice, onPrompt, onConfirm } = options;
  const notify = (message: string) => {
    onNotice?.(message);
  };
  const run = async (fn: () => Promise<unknown>, success: string) => {
    try {
      await fn();
      notify(success);
      await onChanged?.();
    } catch (cause) {
      notify(cause instanceof Error ? cause.message : 'No se pudo completar la acción.');
    }
  };
  const profilePath = person.username ? `/profile/@${encodeURIComponent(person.username)}` : '/social';
  const profileLink = typeof window !== 'undefined' ? `${window.location.origin}${profilePath}` : profilePath;

  return [
    {
      label: 'Enviar mensaje',
      icon: <SendIcon className="h-3.5 w-3.5" />,
      hidden: !onOpenChat || !canMessagePerson(person),
      onSelect: () => onOpenChat?.(person),
    },
    {
      label: person.nickname ? 'Cambiar apodo' : 'Agregar apodo',
      icon: <span className="text-xs">🏷️</span>,
      onSelect: () => {
        onPrompt?.({
          kind: 'nickname',
          person,
          title: person.nickname ? 'Cambiar apodo' : 'Agregar apodo',
          description: 'Apodo visible solo para ti.',
          label: 'Apodo',
          initialValue: person.nickname ?? '',
          confirmLabel: 'Guardar apodo',
        });
      },
    },
    {
      label: person.is_following ? 'Dejar de seguir' : 'Seguir',
      icon: <span className="text-xs">{person.is_following ? '↩️' : '➕'}</span>,
      onSelect: () => void run(() => socialAction(person.id, person.is_following ? 'unfollow' : 'follow'), person.is_following ? 'Dejaste de seguir a este usuario.' : 'Ahora sigues a este usuario.'),
    },
    {
      label: person.muted ? 'Reactivar avisos' : 'Silenciar',
      icon: person.muted ? <SoundIcon /> : <MutedIcon />,
      onSelect: () => void run(() => socialAction(person.id, person.muted ? 'unmute' : 'mute'), person.muted ? 'Avisos reactivados.' : 'Usuario silenciado.'),
    },
    {
      label: 'Eliminar amigo',
      icon: <span className="text-xs">💔</span>,
      hidden: !person.is_friend,
      danger: true,
      onSelect: () => void run(() => socialAction(person.id, 'delete_friend'), 'Amistad eliminada.'),
    },
    {
      label: 'Eliminar chat',
      icon: <span className="text-xs">🗑️</span>,
      danger: true,
      onSelect: () => void run(() => socialAction(person.id, 'delete_chat'), 'Chat eliminado.'),
    },
    {
      label: 'Limpiar chat',
      icon: <span className="text-xs">🧹</span>,
      onSelect: () => void run(() => socialAction(person.id, 'clear_chat'), 'Chat limpiado.'),
    },
    {
      label: 'Exportar chat',
      icon: <span className="text-xs">⬇️</span>,
      onSelect: () => void run(() => exportChat(person), 'Chat exportado.'),
    },
    {
      label: person.blocked ? 'Desbloquear' : 'Bloquear',
      icon: <span className="text-xs">🚫</span>,
      danger: !person.blocked,
      onSelect: () => {
        if (!person.blocked) {
          onConfirm?.({
            kind: 'block',
            person,
            title: `¿Bloquear a ${personName(person)}?`,
            description: 'No podrá intercambiar mensajes contigo mientras esté bloqueado.',
            confirmLabel: 'Sí, bloquear',
          });
          return;
        }
        void socialAction(person.id, 'unblock')
          .then(async () => {
            notify('Usuario desbloqueado.');
            onBlocked?.(person);
            await onChanged?.();
          })
          .catch((cause) => notify(cause instanceof Error ? cause.message : 'No se pudo bloquear.'));
      },
    },
    {
      label: 'Reportar',
      icon: <span className="text-xs">🚩</span>,
      danger: true,
      onSelect: () => {
        onPrompt?.({
          kind: 'report',
          person,
          title: `Reportar a ${personName(person)}`,
          description: 'Cuéntanos el motivo. El equipo de moderación revisará el reporte.',
          label: 'Motivo del reporte',
          confirmLabel: 'Enviar reporte',
        });
      },
    },
    {
      label: 'Copiar usuario',
      icon: <span className="text-xs">@</span>,
      onSelect: async () => {
        try {
          await navigator.clipboard.writeText(person.username ? `@${person.username}` : person.id);
          notify('Usuario copiado.');
        } catch {
          notify('No se pudo copiar.');
        }
      },
    },
    {
      label: 'Copiar link de perfil',
      icon: <span className="text-xs">🔗</span>,
      onSelect: async () => {
        try {
          await navigator.clipboard.writeText(profileLink);
          notify('Link de perfil copiado.');
        } catch {
          notify('No se pudo copiar.');
        }
      },
    },
    {
      label: 'Ir al perfil',
      icon: <span className="text-xs">👤</span>,
      onSelect: () => {
        navigateInternal(profilePath);
      },
    },
  ];
}

export function PersonRow({
  person,
  onOpenChat,
  onChanged,
  onNotice,
  onBlocked,
}: {
  person: SocialPerson;
  onOpenChat?: (person: SocialPerson) => void;
  onChanged?: () => void | Promise<void>;
  onNotice?: (message: string) => void;
  onBlocked?: (person: SocialPerson) => void;
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [promptRequest, setPromptRequest] = useState<SocialPromptRequest | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<SocialConfirmRequest | null>(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const actions = buildPersonActions({
    person,
    onOpenChat,
    onChanged,
    onNotice,
    onBlocked,
    onPrompt: setPromptRequest,
    onConfirm: setConfirmRequest,
  });
  const profilePath = person.username ? `/profile/@${encodeURIComponent(person.username)}` : '/social';
  const submitPrompt = async (value: string) => {
    if (!promptRequest) return;
    setDialogBusy(true);
    try {
      if (promptRequest.kind === 'nickname') {
        await socialAction(promptRequest.person.id, 'nickname', value);
        onNotice?.(value.trim() ? 'Apodo guardado.' : 'Apodo eliminado.');
      } else {
        await socialAction(promptRequest.person.id, 'report', value);
        onNotice?.('Reporte enviado al equipo de moderación.');
      }
      setPromptRequest(null);
      await onChanged?.();
    } catch (cause) {
      onNotice?.(cause instanceof Error ? cause.message : 'No se pudo completar la acción.');
    } finally {
      setDialogBusy(false);
    }
  };
  const submitConfirm = async () => {
    if (!confirmRequest) return;
    setDialogBusy(true);
    try {
      await socialAction(confirmRequest.person.id, 'block');
      onNotice?.('Usuario bloqueado.');
      onBlocked?.(confirmRequest.person);
      setConfirmRequest(null);
      await onChanged?.();
    } catch (cause) {
      onNotice?.(cause instanceof Error ? cause.message : 'No se pudo bloquear.');
    } finally {
      setDialogBusy(false);
    }
  };
  return (
    <div className="relative flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-2.5 transition hover:border-neon-cyan/30 hover:bg-white/[0.05]">
      <button type="button" onClick={() => setProfileOpen((value) => !value)} className="relative shrink-0" title="Ver opciones de perfil">
        <Avatar person={person} size={42} showPresence />
        {person.unread ? (
          <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[7px] font-black text-white">
            {person.unread > 9 ? '9+' : person.unread}
          </span>
        ) : null}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href={profilePath} className="truncate text-xs font-bold text-white hover:text-neon-cyan">
            {personName(person)}
          </Link>
          {person.nickname && <span className="truncate text-[10px] font-bold text-neon-cyan/80">({person.nickname})</span>}
          {person.is_friend && <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-emerald-300">Amigos</span>}
          {person.muted && <span className="text-white/30" title="Silenciado"><MutedIcon className="h-3 w-3" /></span>}
        </div>
        <p className="truncate text-[9px] font-bold uppercase tracking-widest text-white/35">
          @{person.username || 'usuario'} · <span className={person.status === 'active' ? 'text-emerald-400/80' : person.status === 'dnd' ? 'text-amber-300/80' : 'text-white/35'}>{presenceLabel(person)}</span>
        </p>
      </div>
      {onOpenChat && canMessagePerson(person) && (
        <button
          type="button"
          onClick={() => onOpenChat(person)}
          title={`Enviar mensaje a ${personName(person)}`}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
        >
          <SendIcon className="h-3.5 w-3.5" />
        </button>
      )}
      <ActionMenu items={actions} />
      <PromptDialog
        open={Boolean(promptRequest)}
        title={promptRequest?.title ?? ''}
        description={promptRequest?.description}
        label={promptRequest?.label}
        initialValue={promptRequest?.initialValue ?? ''}
        confirmLabel={promptRequest?.confirmLabel ?? 'Guardar'}
        icon={promptRequest?.kind === 'report' ? 'flag' : 'edit'}
        tone={promptRequest?.kind === 'report' ? 'danger' : 'cyan'}
        busy={dialogBusy}
        validate={(value) => {
          if (promptRequest?.kind === 'report' && value.trim().length < 3) return 'Describe el motivo con al menos 3 caracteres.';
          return null;
        }}
        onCancel={() => { if (!dialogBusy) setPromptRequest(null); }}
        onConfirm={submitPrompt}
      />
      <ConfirmDialog
        open={Boolean(confirmRequest)}
        title={confirmRequest?.title ?? ''}
        description={confirmRequest?.description}
        confirmLabel={confirmRequest?.confirmLabel ?? 'Confirmar'}
        tone="danger"
        icon="shield"
        busy={dialogBusy}
        onCancel={() => { if (!dialogBusy) setConfirmRequest(null); }}
        onConfirm={submitConfirm}
      />
      {profileOpen && (
        <div className="absolute left-12 top-full z-40 mt-1 w-60 rounded-2xl border border-white/15 bg-[#0b0b16] p-3 shadow-2xl">
          <div className="flex items-center gap-2.5">
            <Avatar person={person} size={40} showPresence />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-white">{personName(person)}</p>
              {person.nickname && <p className="truncate text-[9px] text-neon-cyan">({person.nickname})</p>}
              <p className="truncate text-[9px] text-white/40">@{person.username || 'usuario'} · {presenceLabel(person)}</p>
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {onOpenChat && canMessagePerson(person) && (
              <button type="button" onClick={() => { setProfileOpen(false); onOpenChat(person); }} className="rounded-lg bg-neon-cyan px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-black">Enviar mensaje</button>
            )}
            <Link href={profilePath} className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/70">Ver perfil</Link>
            <button type="button" onClick={() => setProfileOpen(false)} className="ml-auto rounded-lg border border-white/10 px-2 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/40">Cerrar</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function PaginatedPeople({
  people,
  onOpenChat,
  onChanged,
  onNotice,
  onBlocked,
  emptyText = 'No hay usuarios en esta lista.',
  searchPlaceholder = 'Buscar por nombre, usuario o apodo…',
}: {
  people: SocialPerson[];
  onOpenChat?: (person: SocialPerson) => void;
  onChanged?: () => void | Promise<void>;
  onNotice?: (message: string) => void;
  onBlocked?: (person: SocialPerson) => void;
  emptyText?: string;
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const perPage = 5;

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return people;
    return people.filter((person) =>
      [person.display_name, person.username, person.nickname]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term)),
    );
  }, [people, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * perPage, safePage * perPage);

  useEffect(() => {
    setPage(1);
  }, [query, people.length]);

  useEffect(() => {
    setPageInput(String(safePage));
  }, [safePage]);

  const goTo = (next: number) => {
    const clamped = Math.min(Math.max(1, Math.trunc(next) || 1), totalPages);
    setPage(clamped);
    setPageInput(String(clamped));
  };

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/30">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
        </span>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={searchPlaceholder}
          className="w-full rounded-xl border border-white/10 bg-black/45 py-2 pl-9 pr-3 text-[11px] text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/50"
          aria-label="Buscar"
        />
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 py-7 text-center text-[10px] font-bold uppercase tracking-widest text-white/30">{emptyText}</p>
      ) : (
        <div className="space-y-1.5">
          {pageItems.map((person) => (
            <PersonRow key={person.id} person={person} onOpenChat={onOpenChat} onChanged={onChanged} onNotice={onNotice} onBlocked={onBlocked} />
          ))}
        </div>
      )}

      {filtered.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-2.5 py-2">
          <button
            type="button"
            onClick={() => goTo(safePage - 1)}
            disabled={safePage <= 1}
            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-30"
            aria-label="Página anterior"
          >
            ← Anterior
          </button>
          <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-widest text-white/40">
            <span>Página {safePage} de {totalPages}</span>
            <form
              className="flex items-center gap-1"
              onSubmit={(event) => {
                event.preventDefault();
                goTo(Number(pageInput));
              }}
            >
              <input
                type="number"
                min={1}
                max={totalPages}
                value={pageInput}
                onChange={(event) => setPageInput(event.target.value)}
                className="w-12 rounded-lg border border-white/10 bg-black/50 px-2 py-1 text-center text-[10px] font-bold text-white outline-none focus:border-neon-cyan/50"
                aria-label="Ir a la página"
              />
              <button type="submit" className="rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2 py-1 text-[8px] font-black uppercase tracking-widest text-neon-cyan">Ir</button>
            </form>
          </div>
          <button
            type="button"
            onClick={() => goTo(safePage + 1)}
            disabled={safePage >= totalPages}
            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white disabled:opacity-30"
            aria-label="Página siguiente"
          >
            Siguiente →
          </button>
        </div>
      )}
    </div>
  );
}

export function SocialNotice({ message }: { message: string }) {
  if (!message) return null;
  return <p className="rounded-xl border border-neon-cyan/25 bg-neon-cyan/10 px-3 py-2 text-[10px] font-bold text-neon-cyan">{message}</p>;
}