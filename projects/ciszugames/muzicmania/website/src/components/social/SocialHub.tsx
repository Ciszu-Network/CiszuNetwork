'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Icon, PresenceControl, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store/useAppStore';
import { isUiSoundEnabled, playUiChime, setUiSoundEnabled } from '@/lib/uiSound';
import {
  ActionMenu,
  Avatar,
  PaginatedPeople,
  SocialNotice,
  MutedIcon,
  SendIcon,
  SoundIcon,
  authToken,
  buildPersonActions,
  canMessagePerson,
  personLabel,
  personName,
  presenceLabel,
  socialAction,
  socialApiFetch,
  useSocialData,
  type ChatMessageRow,
  type GroupInfo,
  type SocialConfirmRequest,
  type SocialPerson,
  type SocialPromptRequest,
} from './socialShared';
import { ConfirmDialog, PromptDialog } from '@/components/shared/StudioControls';

type TabId = 'global' | 'blog' | 'friends' | 'followers' | 'following' | 'groups';
type ActiveChat =
  | { kind: 'global' }
  | { kind: 'blog' }
  | { kind: 'dm'; person: SocialPerson }
  | { kind: 'group'; group: GroupInfo };

const TABS: Array<{ id: TabId; label: string; icon: string }> = [
  { id: 'global', label: 'Global', icon: 'globe' },
  { id: 'blog', label: 'Blog', icon: 'comment' },
  { id: 'friends', label: 'Amigos', icon: 'people' },
  { id: 'followers', label: 'Seguidores', icon: 'person' },
  { id: 'following', label: 'Seguidos', icon: 'heart' },
  { id: 'groups', label: 'Grupos', icon: 'group' },
];

const EMOJIS = ['😀', '😂', '😍', '🔥', '🎵', '👏', '💜', '😎', '😭', '🤝', '✨', '🎮', '👋', '🎉'];

function timeLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
}

function dayKey(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function dayLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (dayKey(value) === dayKey(today.toISOString())) return 'Hoy';
  if (dayKey(value) === dayKey(yesterday.toISOString())) return 'Ayer';
  return date.toLocaleDateString('es-VE', { day: '2-digit', month: 'short', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

function chatKeyFor(chat: ActiveChat | null): string {
  if (!chat) return '';
  if (chat.kind === 'dm') return `dm:${chat.person.id}`;
  if (chat.kind === 'group') return `group:${chat.group.id}`;
  return chat.kind;
}

function chatTitle(chat: ActiveChat): string {
  if (chat.kind === 'dm') return personLabel(chat.person);
  if (chat.kind === 'group') return chat.group.name;
  if (chat.kind === 'blog') return 'Blog de MuzicMania';
  return 'Chat global';
}

export default function SocialHub({ userId, fullPage = false }: { userId: string | null; fullPage?: boolean }) {
  const { toast } = useToast();
  const storeUser = useAppStore((state: { user: { id: string; username: string; display_name: string; avatar_url?: string } | null }) => state.user);
  const [open, setOpen] = useState(fullPage);
  const [tab, setTab] = useState<TabId>('global');
  const [activeChat, setActiveChat] = useState<ActiveChat | null>({ kind: 'global' });
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [pending, setPending] = useState<ChatMessageRow[]>([]);
  const [draft, setDraft] = useState('');
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [canSend, setCanSend] = useState(true);
  const [notices, setNotices] = useState<Array<{ kind: string; message: string }>>([]);
  const [listNotice, setListNotice] = useState('');
  const [reconnectKey, setReconnectKey] = useState(0);
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'error' | 'offline'>('connecting');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [mutedChats, setMutedChats] = useState<Set<string>>(() => new Set(['global']));
  const [rulesHidden, setRulesHidden] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [privacy, setPrivacy] = useState<{ show_online_status: boolean; show_last_seen: boolean; dm_privacy: string } | null>(null);
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [cardPerson, setCardPerson] = useState<SocialPerson | null>(null);
  const [cardNotice, setCardNotice] = useState('');
  const [groupFormOpen, setGroupFormOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMemberIds, setGroupMemberIds] = useState<string[]>([]);
  const [groupBusy, setGroupBusy] = useState(false);
  const [groupError, setGroupError] = useState('');
  const [floatDate, setFloatDate] = useState('');
  const [floatVisible, setFloatVisible] = useState(false);
  const [promptRequest, setPromptRequest] = useState<SocialPromptRequest | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<SocialConfirmRequest | null>(null);
  const [leaveGroupTarget, setLeaveGroupTarget] = useState<GroupInfo | null>(null);
  const [dialogBusy, setDialogBusy] = useState(false);
  const channelInstanceRef = useRef('');
  if (!channelInstanceRef.current) {
    channelInstanceRef.current = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  const panelRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const floatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRef = useRef(open);
  const activeChatRef = useRef<ActiveChat | null>(activeChat);
  const soundRef = useRef(soundEnabled);
  const mutedRef = useRef(mutedChats);
  const dataRef = useRef<SocialPerson[]>([]);
  const groupsRef = useRef<GroupInfo[]>([]);

  const { data, groups, setGroups, refresh } = useSocialData(Boolean(userId), open ? 180_000 : 0);
  const loadRef = useRef<() => void>(() => undefined);
  const refreshRef = useRef(refresh);
  openRef.current = open;
  activeChatRef.current = activeChat;
  soundRef.current = soundEnabled;
  mutedRef.current = mutedChats;
  refreshRef.current = refresh;

  const allPeople = useMemo(() => {
    const map = new Map<string, SocialPerson>();
    for (const person of [...data.followers, ...data.following, ...data.friends, ...data.blocked]) {
      if (person?.id) map.set(person.id, { ...map.get(person.id), ...person });
    }
    return map;
  }, [data.blocked, data.followers, data.following, data.friends]);
  dataRef.current = Array.from(allPeople.values());
  groupsRef.current = groups;

  const findPerson = useCallback((id: string): SocialPerson | undefined => allPeople.get(id), [allPeople]);
  const totalUnread = data.unread.dm + data.unread.global + data.unread.blog + data.unread.groups;
  const myProfile = useMemo<Pick<SocialPerson, 'id' | 'username' | 'display_name' | 'avatar_url'>>(
    () => ({
      id: userId ?? '',
      username: storeUser?.username ?? null,
      display_name: storeUser?.display_name ?? null,
      avatar_url: storeUser?.avatar_url ?? null,
    }),
    [storeUser?.avatar_url, storeUser?.display_name, storeUser?.username, userId],
  );

  /* ── Preferencias locales ──────────────────────────────────────────── */
  useEffect(() => {
    setSoundEnabled(isUiSoundEnabled());
    try {
      const raw = window.localStorage.getItem('muzic-muted-chats');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setMutedChats(new Set(parsed.map(String)));
      } else {
        setMutedChats(new Set(['global']));
      }
      setRulesHidden(window.localStorage.getItem('muzic-chat-rules-dismissed') === '1');
      const savedPos = window.localStorage.getItem('muzic-messaging-pos');
      if (savedPos) {
        const parsed = JSON.parse(savedPos) as { x?: number; y?: number };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') setPos({ x: parsed.x, y: parsed.y });
      }
    } catch {
      /* sin storage */
    }
  }, []);

  useEffect(() => {
    if (fullPage && !open) setOpen(true);
  }, [fullPage, open]);

  /* ── Carga de conversación ─────────────────────────────────────────── */
  const loadMessages = useCallback(
    async (silent = false) => {
      const chat = activeChatRef.current;
      if (!userId || !chat) return;
      if (!silent) setLoading(true);
      setError('');
      try {
        let url = '/api/chat?scope=global';
        if (chat.kind === 'blog') url = '/api/chat?scope=blog';
        if (chat.kind === 'dm') url = `/api/chat?scope=dm&with=${encodeURIComponent(chat.person.id)}`;
        if (chat.kind === 'group') url = `/api/chat?scope=group&group_id=${encodeURIComponent(chat.group.id)}`;
        const response = await socialApiFetch(url, { cache: 'no-store' });
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
          messages?: ChatMessageRow[];
          can_send?: boolean;
          notices?: Array<{ kind: string; message: string }>;
          target?: SocialPerson | null;
          group?: GroupInfo | null;
        };
        if (!response.ok) throw new Error(body.error === 'forbidden' ? 'No tienes acceso a esta conversación.' : body.error || 'No se pudo cargar la conversación.');
        setMessages(Array.isArray(body.messages) ? body.messages : []);
        setCanSend(body.can_send !== false);
        setNotices(Array.isArray(body.notices) ? body.notices : []);
        if (chat.kind === 'dm' && body.target) {
          setActiveChat((current) => {
            if (!current || current.kind !== 'dm' || current.person.id !== chat.person.id) return current;
            if (!findPerson(chat.person.id)) return { kind: 'dm', person: { ...current.person, ...body.target } };
            return current;
          });
        }
        if (chat.kind === 'group' && body.group) {
          setActiveChat((current) =>
            current && current.kind === 'group' && current.group.id === chat.group.id
              ? { kind: 'group', group: { ...current.group, ...body.group } }
              : current,
          );
        }
        if (!silent) setConnection((current) => (current === 'offline' ? current : 'connected'));
        try {
          const patchBody = chat.kind === 'dm'
            ? { scope: 'dm', with: chat.person.id }
            : chat.kind === 'group'
              ? { scope: 'group', group_id: chat.group.id }
              : { scope: chat.kind };
          await socialApiFetch('/api/chat', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(patchBody),
          });
          void refresh();
        } catch {
          /* marcar leído es best-effort */
        }
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : 'Error de conexión en la mensajería.';
        setError(message);
        if (message.toLowerCase().includes('conexión') || message === 'Failed to fetch') setConnection('offline');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [findPerson, refresh, userId],
  );
  loadRef.current = () => void loadMessages(true);

  const chatKey = chatKeyFor(activeChat);

  useEffect(() => {
    if (!open || !userId || !activeChat) {
      if (!activeChat) setMessages([]);
      return;
    }
    setPending([]);
    setNotices([]);
    setEmojiOpen(false);
    void loadMessages();
  }, [chatKey, open, reconnectKey, userId]);

  /* ── Realtime + conexión ───────────────────────────────────────────── */
  useEffect(() => {
    if (!userId) return;
    const onOnline = () => {
      setConnection('connected');
      setReconnectKey((value) => value + 1);
      void refreshRef.current();
    };
    const onOffline = () => setConnection('offline');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) setConnection('offline');

    const channel = supabase
      .channel(`messaging-v2-${userId}-${reconnectKey}-${channelInstanceRef.current}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'muzicmania', table: 'chat_messages' }, (payload: { new: Record<string, any> }) => {
        const row = payload.new as ChatMessageRow;
        if (!row || row.sender_id === userId) return;
        const chat = activeChatRef.current;
        const key = row.scope === 'group' && row.group_id ? `group:${row.group_id}` : row.scope === 'dm' ? 'dm' : row.scope;
        let matches = false;
        if (chat) {
          if (chat.kind === 'dm' && row.scope === 'dm' && (row.sender_id === chat.person.id || row.recipient_id === chat.person.id)) matches = true;
          if (chat.kind === 'group' && row.scope === 'group' && row.group_id === chat.group.id) matches = true;
          if (chat.kind === 'global' && row.scope === 'global') matches = true;
          if (chat.kind === 'blog' && row.scope === 'blog') matches = true;
        }
        if (row.scope === 'group' && row.group_id && !groupsRef.current.some((group) => group.id === row.group_id) && !matches) return;
        if (row.scope === 'dm' && row.recipient_id !== userId && !matches) return;

        if (matches && openRef.current) {
          loadRef.current();
        } else {
          void refreshRef.current();
        }

        // Sonido: silenciado si el chat global (por defecto) o el usuario/chat está silenciado.
        const incomingKey = row.scope === 'dm' ? `dm:${row.sender_id}` : row.scope === 'group' ? `group:${row.group_id}` : row.scope;
        let muted = !soundRef.current || mutedRef.current.has(incomingKey) || mutedRef.current.has(key);
        if (!muted && row.scope === 'dm') {
          const sender = dataRef.current.find((person) => person.id === row.sender_id);
          if (sender?.muted) muted = true;
        }
        if (!muted) playUiChime(row.scope === 'dm' ? 'message' : 'notification');
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'muzicmania', table: 'chat_messages' }, (payload: { new: Record<string, any> }) => {
        const row = payload.new as ChatMessageRow;
        if (row.scope === 'dm' && row.sender_id === userId) {
          setMessages((current) => current.map((message) => (String(message.id) === String(row.id) ? { ...message, read_at: row.read_at ?? null } : message)));
        }
      })
      .subscribe((status: string) => {
        if (status === 'SUBSCRIBED') setConnection('connected');
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setConnection((current) => (current === 'offline' ? current : 'error'));
        } else setConnection((current) => (current === 'connected' ? current : 'connecting'));
      });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      void supabase.removeChannel(channel);
    };
  }, [reconnectKey, userId]);

  /* ── Eventos globales ──────────────────────────────────────────────── */
  const openDm = useCallback((person: SocialPerson, fromTab?: TabId) => {
    if (!person?.id) return;
    setOpen(true);
    setActiveChat({
      kind: 'dm',
      person: {
        id: person.id,
        username: person.username ?? null,
        display_name: person.display_name ?? null,
        avatar_url: person.avatar_url ?? null,
        nickname: person.nickname ?? null,
        dm_privacy: person.dm_privacy,
        is_friend: person.is_friend,
        blocked: person.blocked,
      },
    });
    if (fromTab) setTab(fromTab);
    else setTab((current) => (current === 'global' || current === 'blog' || current === 'groups' ? 'friends' : current));
  }, []);

  const openGroup = useCallback((group: GroupInfo) => {
    setOpen(true);
    setTab('groups');
    setActiveChat({ kind: 'group', group });
  }, []);

  useEffect(() => {
    if (!userId) return;
    const onOpenDm = (event: Event) => {
      const detail = (event as CustomEvent<Partial<SocialPerson>>).detail;
      if (!detail?.id) return;
      openDm({
        id: detail.id,
        username: detail.username ?? null,
        display_name: detail.display_name ?? null,
        avatar_url: detail.avatar_url ?? null,
        nickname: detail.nickname ?? null,
      });
    };
    const onOpenChat = () => setOpen(true);
    const onOpenGroup = (event: Event) => {
      const detail = (event as CustomEvent<GroupInfo>).detail;
      if (detail?.id) openGroup(detail);
    };
    window.addEventListener('muzic-open-dm', onOpenDm);
    window.addEventListener('muzic-open-chat', onOpenChat);
    window.addEventListener('muzic-open-group', onOpenGroup);
    return () => {
      window.removeEventListener('muzic-open-dm', onOpenDm);
      window.removeEventListener('muzic-open-chat', onOpenChat);
      window.removeEventListener('muzic-open-group', onOpenGroup);
    };
  }, [openDm, openGroup, userId]);

  useEffect(() => {
    if (!userId || !fullPage || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const withId = params.get('with');
    const groupId = params.get('group');
    if (withId) {
      const known = findPerson(withId);
      if (known) openDm(known, 'friends');
      else {
        void socialApiFetch(`/api/chat?scope=dm&with=${encodeURIComponent(withId)}`, { cache: 'no-store' })
          .then((response) => response.json())
          .then((body: { target?: SocialPerson | null }) => {
            if (body.target?.id) openDm({ ...body.target, id: body.target.id }, 'friends');
          })
          .catch(() => undefined);
      }
    } else if (groupId) {
      const group = groups.find((item) => item.id === groupId);
      if (group) openGroup(group);
    }
  }, [fullPage, groups.length, userId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, pending.length, chatKey, open]);

  useEffect(() => {
    if (!settingsOpen || !userId) return;
    let alive = true;
    (async () => {
      try {
        const response = await socialApiFetch('/api/profile/settings', { cache: 'no-store' });
        const body = (await response.json().catch(() => ({}))) as {
          profile?: { show_online_status?: boolean; show_last_seen?: boolean; dm_privacy?: string };
        };
        if (!alive || !body.profile) return;
        setPrivacy({
          show_online_status: body.profile.show_online_status !== false,
          show_last_seen: body.profile.show_last_seen !== false,
          dm_privacy: body.profile.dm_privacy || 'everyone',
        });
      } catch {
        /* sin sesión */
      }
    })();
    return () => {
      alive = false;
    };
  }, [settingsOpen, userId]);

  /* ── Acciones ──────────────────────────────────────────────────────── */
  const toggleMuteChat = (key: string) => {
    setMutedChats((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      try {
        window.localStorage.setItem('muzic-muted-chats', JSON.stringify(Array.from(next)));
      } catch {
        /* sin storage */
      }
      return next;
    });
  };

  const dismissRules = () => {
    setRulesHidden(true);
    try {
      window.localStorage.setItem('muzic-chat-rules-dismissed', '1');
    } catch {
      /* sin storage */
    }
  };

  const toggleSound = () => {
    setSoundEnabled((value) => {
      const next = !value;
      setUiSoundEnabled(next);
      return next;
    });
  };

  const patchPrivacy = async (patch: Partial<{ show_online_status: boolean; show_last_seen: boolean; dm_privacy: string }>) => {
    setPrivacyBusy(true);
    try {
      const response = await socialApiFetch('/api/profile/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (response.ok) {
        setPrivacy((current) => (current ? { ...current, ...patch } : current));
        void refresh();
      }
    } finally {
      setPrivacyBusy(false);
    }
  };

  const sendContent = async (rawContent: string, existing?: ChatMessageRow) => {
    const content = rawContent.trim();
    const chat = activeChatRef.current;
    if (!content || !chat || !userId || !canSend) return;
    const clientId = existing?._clientId ?? `c-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    if (!existing) {
      const optimistic: ChatMessageRow = {
        id: `local-${clientId}`,
        scope: chat.kind === 'dm' ? 'dm' : chat.kind,
        sender_id: userId,
        content,
        created_at: new Date().toISOString(),
        client_id: clientId,
        sender: { id: userId, username: myProfile.username, display_name: myProfile.display_name, avatar_url: myProfile.avatar_url },
        _status: 'sending',
        _clientId: clientId,
      };
      setPending((current) => [...current, optimistic]);
    } else {
      setPending((current) => current.map((item) => (item._clientId === clientId ? { ...item, _status: 'sending', _error: undefined } : item)));
    }
    setError('');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await socialApiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: chat.kind,
          content,
          client_id: clientId,
          ...(chat.kind === 'dm' ? { to: chat.person.id } : {}),
          ...(chat.kind === 'group' ? { group_id: chat.group.id } : {}),
        }),
        signal: controller.signal,
      });
      const body = (await response.json().catch(() => ({}))) as {
        message?: ChatMessageRow | string;
        error?: string;
        moderation?: { censored?: boolean; action?: string; message?: string; reason?: string; categories?: string[]; expiresAt?: string | null; appealable?: boolean } | null;
      };
      if (!response.ok || !body.message || typeof body.message === 'string') {
        const reason = (typeof body.message === 'string' ? body.message : '') || body.error || 'No se pudo enviar el mensaje.';
        setPending((current) => current.map((item) => (item._clientId === clientId ? { ...item, _status: 'failed', _error: reason } : item)));
        setError(`No enviado: ${reason}`);
        if (response.status === 403 || response.status === 422) toast(reason, 'error');
        return;
      }
      const sentMessage = body.message as ChatMessageRow;
      setPending((current) => current.filter((item) => item._clientId !== clientId));
      setMessages((current) => (current.some((message) => String(message.id) === String(sentMessage.id)) ? current : [...current, sentMessage]));
      if (body.moderation?.censored) toast('Automod censuró palabras ofensivas de tu mensaje.', 'info');
      if (body.moderation?.action && body.moderation.action !== 'none') {
        toast(body.moderation.message || `Automod aplicó una sanción: ${body.moderation.action}.`, 'error');
      }
      if (soundRef.current) playUiChime('sent', 0.05);
      void refresh();
    } catch (cause) {
      const aborted = cause instanceof DOMException && cause.name === 'AbortError';
      setPending((current) =>
        current.map((item) =>
          item._clientId === clientId
            ? {
                ...item,
                _status: 'not_arrived',
                _error: aborted ? 'El mensaje no llegó: tiempo de espera agotado.' : 'Sin conexión: el mensaje no llegó.',
              }
            : item,
        ),
      );
      setError(aborted ? 'El mensaje no llegó a tiempo. Puedes reintentar.' : 'Sin conexión. El mensaje no llegó; revisa tu red y reintenta.');
    } finally {
      clearTimeout(timer);
    }
  };

  const send = () => {
    const content = draft.trim();
    if (!content) return;
    setDraft('');
    void sendContent(content);
  };

  const handleChanged = useCallback(async () => {
    await refresh();
    if (activeChatRef.current) void loadMessages(true);
  }, [loadMessages, refresh]);

  const createGroup = async () => {
    const name = groupName.trim();
    if (!name) {
      setGroupError('Ponle un nombre al grupo.');
      return;
    }
    if (groupMemberIds.length === 0) {
      setGroupError('Elige al menos un integrante.');
      return;
    }
    if (groupMemberIds.length > 3) {
      setGroupError('El grupo admite como máximo 4 integrantes (tú + 3).');
      return;
    }
    setGroupBusy(true);
    setGroupError('');
    try {
      const response = await socialApiFetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, memberIds: groupMemberIds }),
      });
      const body = (await response.json().catch(() => ({}))) as { group?: GroupInfo; groups?: GroupInfo[]; error?: string };
      if (!response.ok || !body.group) throw new Error(body.error || 'No se pudo crear el grupo.');
      if (Array.isArray(body.groups)) setGroups(body.groups);
      setGroupName('');
      setGroupMemberIds([]);
      setGroupFormOpen(false);
      openGroup(body.group);
      void refresh();
    } catch (cause) {
      setGroupError(cause instanceof Error ? cause.message : 'No se pudo crear el grupo.');
    } finally {
      setGroupBusy(false);
    }
  };

  const leaveGroup = async (group: GroupInfo) => {
    setDialogBusy(true);
    try {
      const response = await socialApiFetch('/api/groups', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupId: group.id }),
      });
      const body = (await response.json().catch(() => ({}))) as { groups?: GroupInfo[]; error?: string };
      if (!response.ok) throw new Error(body.error || 'No se pudo salir del grupo.');
      if (Array.isArray(body.groups)) setGroups(body.groups);
      if (activeChatRef.current?.kind === 'group' && activeChatRef.current.group.id === group.id) setActiveChat(null);
      setListNotice('Saliste del grupo.');
      setLeaveGroupTarget(null);
      void refresh();
    } catch (cause) {
      setListNotice(cause instanceof Error ? cause.message : 'No se pudo salir del grupo.');
    } finally {
      setDialogBusy(false);
    }
  };

  const submitPersonPrompt = async (value: string) => {
    if (!promptRequest) return;
    setDialogBusy(true);
    try {
      if (promptRequest.kind === 'nickname') {
        await socialAction(promptRequest.person.id, 'nickname', value);
        setListNotice(value.trim() ? 'Apodo guardado.' : 'Apodo eliminado.');
      } else {
        await socialAction(promptRequest.person.id, 'report', value);
        setListNotice('Reporte enviado al equipo de moderación.');
      }
      setPromptRequest(null);
      setCardNotice('');
      await handleChanged();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo completar la acción.';
      setCardNotice(message);
      setListNotice(message);
      toast(message, 'error');
    } finally {
      setDialogBusy(false);
    }
  };

  const submitPersonConfirm = async () => {
    if (!confirmRequest) return;
    setDialogBusy(true);
    try {
      await socialAction(confirmRequest.person.id, 'block');
      setListNotice('Usuario bloqueado.');
      toast('Usuario bloqueado.', 'success');
      setConfirmRequest(null);
      await handleChanged();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'No se pudo bloquear.';
      setListNotice(message);
      toast(message, 'error');
    } finally {
      setDialogBusy(false);
    }
  };

  const updateTab = (next: TabId) => {
    setTab(next);
    setListNotice('');
    if (next === 'global' || next === 'blog') setActiveChat({ kind: next });
    else setActiveChat(null);
  };

  /* ── Drag del panel ────────────────────────────────────────────────── */
  const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (fullPage) return;
    if ((event.target as HTMLElement).closest('button, a, input, select, textarea')) return;
    const panel = panelRef.current;
    if (!panel) return;
    const rect = panel.getBoundingClientRect();
    const startX = event.clientX;
    const startY = event.clientY;
    const originX = rect.left;
    const originY = rect.top;
    const width = rect.width;
    const height = rect.height;
    let moved = false;
    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      const maxX = Math.max(8, window.innerWidth - Math.min(width, window.innerWidth - 16) - 8);
      const maxY = Math.max(8, window.innerHeight - 72);
      const maxPanelX = Math.max(8, window.innerWidth - width - 8);
      const x = Math.min(Math.max(8, originX + dx), Math.max(8, Math.min(maxX, maxPanelX)));
      const y = Math.min(Math.max(8, originY + dy), maxY);
      setPos({ x, y });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        const rectNow = panel.getBoundingClientRect();
        try {
          window.localStorage.setItem('muzic-messaging-pos', JSON.stringify({ x: rectNow.left, y: rectNow.top }));
        } catch {
          /* sin storage */
        }
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    event.preventDefault();
  };

  /* ── Derivados ─────────────────────────────────────────────────────── */
  const activePerson = activeChat?.kind === 'dm' ? findPerson(activeChat.person.id) ?? activeChat.person : null;
  const activePersonFromChat = activeChat?.kind === 'dm' ? activeChat.person : null;
  const mergedDmPerson: SocialPerson | null = activePersonFromChat
    ? { ...activePersonFromChat, ...(activePerson ?? {}) }
    : null;
  const currentChatKey = chatKey;
  const chatMuted = currentChatKey
    ? mutedChats.has(currentChatKey) || Boolean(mergedDmPerson?.muted)
    : false;
  const allMessages = useMemo(() => [...messages, ...pending], [messages, pending]);
  const card = cardPerson ? findPerson(cardPerson.id) ?? cardPerson : null;

  const cardActions = card
    ? buildPersonActions({
        person: card,
        onOpenChat: (person) => {
          setCardPerson(null);
          openDm(person);
        },
        onChanged: async () => {
          await handleChanged();
        },
        onNotice: setCardNotice,
        onPrompt: setPromptRequest,
        onConfirm: setConfirmRequest,
      }).filter((item) => item.label !== 'Enviar mensaje')
    : [];

  const scrollMessages = () => {
    const container = scrollRef.current;
    if (!container) return;
    if (container.scrollTop < 8) {
      setFloatVisible(false);
      return;
    }
    const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-msg-date]'));
    const containerTop = container.getBoundingClientRect().top;
    const topNode = nodes.find((node) => node.getBoundingClientRect().bottom > containerTop + 8) ?? nodes[nodes.length - 1];
    if (topNode?.dataset.msgDate) {
      setFloatDate(topNode.dataset.msgDate);
      setFloatVisible(true);
      if (floatTimer.current) clearTimeout(floatTimer.current);
      floatTimer.current = setTimeout(() => setFloatVisible(false), 1400);
    }
  };

  if (!userId) return null;

  const renderMessageStatus = (message: ChatMessageRow, mine: boolean) => {
    if (!mine) return null;
    if (message._status === 'sending') return <span className="text-white/40">Enviando…</span>;
    if (message._status === 'failed' || message._status === 'not_arrived') {
      return (
        <span className="inline-flex items-center gap-1 text-rose-300">
          {message._status === 'failed' ? 'No enviado' : 'No llegado'}
          {message._error && <span title={message._error}>ⓘ</span>}
          <button
            type="button"
            onClick={() => void sendContent(message.content, message)}
            className="rounded border border-rose-300/40 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-rose-100 hover:bg-rose-400/20"
          >
            Reintentar
          </button>
        </span>
      );
    }
    if (activeChat?.kind === 'dm') return <span className={message.read_at ? 'text-neon-cyan' : 'text-white/35'}>{message.read_at ? 'Visto' : 'No visto'}</span>;
    return <span className="text-white/35">Enviado</span>;
  };

  const renderChat = () => {
    if (!activeChat) return null;
    const isDm = activeChat.kind === 'dm';
    const isListChat = tab === 'friends' || tab === 'followers' || tab === 'following' || tab === 'groups';
    const headerPerson = mergedDmPerson;
    const dmActions = headerPerson
      ? buildPersonActions({
          person: headerPerson,
          onOpenChat: (person) => openDm(person, tab),
          onChanged: handleChanged,
          onNotice: setListNotice,
          onPrompt: setPromptRequest,
          onConfirm: setConfirmRequest,
        })
      : [];
    const groupActions = activeChat.kind === 'group'
      ? [
          {
            label: 'Copiar enlace del grupo',
            onSelect: async () => {
              try {
                await navigator.clipboard.writeText(`${window.location.origin}/messages?group=${activeChat.group.id}`);
                setListNotice('Enlace del grupo copiado.');
              } catch {
                setListNotice('No se pudo copiar el enlace.');
              }
            },
          },
          {
            label: 'Salir del grupo',
            danger: true,
            onSelect: () => setLeaveGroupTarget((activeChat as { kind: 'group'; group: GroupInfo }).group),
          },
        ]
      : [];
    const showAvatarPerMessage = !isDm;

    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2.5 border-b border-white/10 bg-white/[0.025] px-3 py-2.5">
          {isListChat && (
            <button
              type="button"
              onClick={() => setActiveChat(null)}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/60 hover:text-white"
              aria-label="Volver a la lista"
              title="Volver"
            >
              ←
            </button>
          )}
          {isDm && headerPerson ? (
            <button type="button" onClick={() => setCardPerson(headerPerson)} title="Ver opciones de perfil">
              <Avatar person={headerPerson} size={40} showPresence />
            </button>
          ) : activeChat.kind === 'group' ? (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan">
              <Icon name="group" size={18} />
            </span>
          ) : (
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border ${activeChat.kind === 'blog' ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan'}`}>
              <Icon name={activeChat.kind === 'blog' ? 'comment' : 'globe'} size={18} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate font-header text-sm font-black uppercase italic tracking-tight text-white">{chatTitle(activeChat)}</h3>
              {isDm && headerPerson?.nickname && <span className="truncate text-[10px] font-bold text-neon-cyan">({headerPerson.nickname})</span>}
              {isDm && headerPerson && !canMessagePerson(headerPerson) && (
                <span className="rounded-full border border-rose-400/30 bg-rose-400/10 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-rose-300">Sin mensajes</span>
              )}
            </div>
            <p className="truncate text-[9px] font-bold uppercase tracking-widest text-white/40">
              {isDm && headerPerson ? (
                <>
                  @{headerPerson.username || 'usuario'} · {presenceLabel(headerPerson)}
                  {headerPerson.show_last_seen !== false && headerPerson.last_seen_at && headerPerson.status === 'offline' ? ' · Última conexión ' : ''}
                </>
              ) : activeChat.kind === 'group' ? (
                <>Grupo · {activeChat.group.member_ids?.length ?? activeChat.group.members?.length ?? 1} integrante(s) · máx. 4</>
              ) : activeChat.kind === 'blog' ? (
                <>Solo el staff puede publicar en el blog</>
              ) : (
                <>Canal público de la comunidad · sonido silenciado por defecto</>
              )}
            </p>
          </div>
          {activeChat.kind !== 'dm' && (activeChat.kind === 'global' || activeChat.kind === 'blog' || activeChat.kind === 'group') && (
            <button
              type="button"
              onClick={() => toggleMuteChat(currentChatKey)}
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition ${chatMuted ? 'border-amber-400/40 bg-amber-400/10 text-amber-300' : 'border-white/10 bg-white/5 text-white/60 hover:text-white'}`}
              title={chatMuted ? 'Reactivar sonido de este chat' : 'Silenciar este chat'}
              aria-label={chatMuted ? 'Reactivar sonido' : 'Silenciar chat'}
            >
              {chatMuted ? <MutedIcon /> : <SoundIcon />}
            </button>
          )}
          {isDm && headerPerson && (
            <button
              type="button"
              onClick={() => toggleMuteChat(currentChatKey)}
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border transition ${chatMuted ? 'border-amber-400/40 bg-amber-400/10 text-amber-300' : 'border-white/10 bg-white/5 text-white/60 hover:text-white'}`}
              title={chatMuted ? 'Activar sonido de este chat' : 'Silenciar este chat'}
              aria-label={chatMuted ? 'Activar sonido' : 'Silenciar chat'}
            >
              {chatMuted ? <MutedIcon /> : <SoundIcon />}
            </button>
          )}
          {isDm && headerPerson && <ActionMenu items={dmActions} />}
          {activeChat.kind === 'group' && <ActionMenu items={groupActions} />}
        </div>

        {!rulesHidden && (
          <div className="flex items-start gap-2 border-b border-white/5 bg-white/[0.015] px-3 py-2 text-[8px] leading-relaxed text-white/40">
            <span className="mt-0.5 shrink-0 text-neon-cyan"><Icon name="security" size={11} /></span>
            <p className="min-w-0 flex-1">
              Reglas: respeto, sin spam ni contenido ilegal. Los mensajes viajan cifrados en tránsito (TLS).
              <Link href="/rules" className="ml-1 inline-flex items-center gap-1 align-middle font-black uppercase tracking-widest text-neon-cyan hover:underline">
                <Icon name="info" size={10} /> Reglas
              </Link>
            </p>
            <button type="button" onClick={dismissRules} className="shrink-0 text-white/35 hover:text-white" aria-label="Ocultar aviso de reglas">
              <Icon name="close" size={11} />
            </button>
          </div>
        )}

        <div className="relative min-h-0 flex-1">
          <div
            ref={scrollRef}
            onScroll={scrollMessages}
            className="messaging-scroll h-full space-y-1.5 overflow-y-auto px-3 py-3"
          >
            {isDm && (
              <div className="mx-auto mb-2 max-w-md rounded-xl border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-2 text-center text-[8px] font-bold uppercase tracking-widest text-cyan-200/70">
                🔒 Los mensajes de este chat viajan cifrados en tránsito. Solo tú y {headerPerson ? personName(headerPerson) : 'el destinatario'} pueden leerlos.
              </div>
            )}
            {notices.map((notice, index) => (
              <div key={`${notice.kind}-${index}`} className="mx-auto max-w-md rounded-xl border border-amber-400/25 bg-amber-400/[0.08] px-3 py-2 text-center text-[9px] font-bold text-amber-200">
                {notice.message}
              </div>
            ))}
            {loading && allMessages.length === 0 ? (
              <p className="py-10 text-center text-[9px] font-bold uppercase tracking-widest text-white/30">Cargando conversación…</p>
            ) : allMessages.length === 0 ? (
              <div className="grid place-items-center gap-3 py-10 text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30">
                  {isDm && headerPerson ? `Aún no hay mensajes con ${personName(headerPerson)}.` : 'Sin mensajes aún. Rompe el hielo.'}
                </p>
                {isDm && headerPerson && canSend && (
                  <div className="rounded-2xl border border-neon-cyan/25 bg-neon-cyan/[0.06] px-4 py-3">
                    <p className="font-header text-sm font-black uppercase italic text-white">Di hola a {personName(headerPerson)}</p>
                    <p className="mt-1 text-[9px] text-white/45">Envía un saludo rápido para iniciar la conversación.</p>
                    <button
                      type="button"
                      onClick={() => void sendContent('👋 ¡Hola!')}
                      className="mt-2.5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-black"
                    >
                      👋 Saludar
                    </button>
                  </div>
                )}
              </div>
            ) : (
              allMessages.map((message, index) => {
                const mine = message.sender_id === userId;
                const previous = allMessages[index - 1];
                const prevDay = previous ? dayKey(previous.created_at) : '';
                const currentDay = dayKey(message.created_at);
                const prevTime = previous ? Date.parse(previous.created_at) : 0;
                const currentTime = Date.parse(message.created_at);
                const showDate = previous ? prevDay !== currentDay : true;
                const showTimeSeparator = Boolean(previous) && !showDate && Number.isFinite(currentTime) && Number.isFinite(prevTime) && currentTime - prevTime > 10 * 60_000;
                const isSystem = message.message_type === 'system' || !message.sender_id;
                const senderProfile: SocialPerson | undefined = message.sender
                  ? { ...message.sender, ...(findPerson(message.sender_id ?? '') ?? {}) }
                  : findPerson(message.sender_id ?? '');
                const author = senderProfile?.display_name || senderProfile?.username || (mine ? 'Tú' : 'Usuario');
                const nickname = senderProfile?.nickname;
                const staff = Boolean(message.sender?.is_staff);
                const avatarPerson: SocialPerson = senderProfile ?? myProfile;
                const avatarNode = (
                  <Avatar person={avatarPerson} size={26} />
                );

                return (
                  <React.Fragment key={`${message.id}-${message._clientId ?? ''}`}>
                    {showDate && (
                      <div className="flex items-center gap-2 py-1" data-msg-date={dayLabel(message.created_at)}>
                        <span className="h-px flex-1 bg-white/10" />
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[7px] font-black uppercase tracking-widest text-white/40">{dayLabel(message.created_at)}</span>
                        <span className="h-px flex-1 bg-white/10" />
                      </div>
                    )}
                    {showTimeSeparator && (
                      <div className="flex items-center gap-2 py-1">
                        <span className="h-px flex-1 bg-white/[0.07]" />
                        <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[7px] font-bold uppercase tracking-widest text-white/30">{timeLabel(message.created_at)}</span>
                        <span className="h-px flex-1 bg-white/[0.07]" />
                      </div>
                    )}
                    {isSystem ? (
                      <div className="my-1 flex justify-center px-2">
                        <span className="max-w-[92%] rounded-full border border-orange-400/25 bg-orange-400/[0.07] px-3 py-1 text-center text-[8px] font-bold uppercase tracking-widest text-orange-200/80">
                          {message.content}
                        </span>
                      </div>
                    ) : (
                    <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {showAvatarPerMessage && !mine && (
                        <button type="button" onClick={() => setCardPerson(avatarPerson)} className="shrink-0" title={`Opciones de ${author}`}>
                          {avatarNode}
                        </button>
                      )}
                      <div className={`max-w-[80%] rounded-2xl px-3 py-2 ${staff && !mine ? '' : mine ? 'bg-neon-cyan/[0.14] text-white' : 'bg-white/[0.06] text-white/90'}`} style={staff && !mine ? { background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)' } : undefined}>
                        {!mine && !isDm && (
                          <p className="mb-0.5 flex flex-wrap items-center gap-1.5 text-left text-[8px] font-black uppercase tracking-widest">
                            <span style={{ color: staff ? '#34d399' : '#67e8f9' }}>{author}</span>
                            {nickname && <span className="text-[8px] font-bold text-neon-cyan/80">({nickname})</span>}
                            {staff && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-emerald-400/40 bg-emerald-400/10 px-1 text-[6px] text-emerald-300">
                                <Icon name="security" size={7} /> STAFF
                              </span>
                            )}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words text-[11px] leading-relaxed">{message.content}</p>
                        <div className="mt-1 flex items-center justify-end gap-1.5 text-[7px] text-white/30">
                          <span>{timeLabel(message.created_at)}</span>
                          {renderMessageStatus(message, mine)}
                        </div>
                      </div>
                      {showAvatarPerMessage && mine && (
                        <span className="shrink-0" title="Tú">{avatarNode}</span>
                      )}
                    </div>
                    )}
                  </React.Fragment>
                );
              })
            )}
            <div ref={endRef} />
          </div>
          <div className={`pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 transition-all duration-200 ${floatVisible && floatDate ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}>
            <span className="rounded-full border border-white/15 bg-black/80 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-white/70 backdrop-blur-md">{floatDate || 'Hoy'}</span>
          </div>
        </div>

        {error && (
          <div className="flex items-center justify-between gap-2 border-t border-rose-400/20 bg-rose-500/10 px-3 py-2 text-[9px] font-bold text-rose-200">
            <span className="min-w-0 flex-1 truncate" title={error}>{error}</span>
            <button type="button" onClick={() => { setError(''); setReconnectKey((value) => value + 1); void loadMessages(); void refresh(); }} className="shrink-0 rounded-lg border border-rose-300/40 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-rose-100">Recargar</button>
          </div>
        )}

        <div className="relative border-t border-white/10 p-2.5">
          <div className="flex items-center gap-2">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setEmojiOpen((value) => !value)}
                className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-black/40 text-sm text-white/70 hover:border-neon-cyan/50"
                aria-label="Emojis"
              >
                😀
              </button>
              {emojiOpen && (
                <div className="absolute bottom-11 left-0 z-20 grid w-52 grid-cols-6 gap-1 rounded-xl border border-white/15 bg-[#0b0b14] p-2 shadow-xl">
                  {EMOJIS.map((emoji) => (
                    <button key={emoji} type="button" onClick={() => { setDraft((value) => `${value}${emoji}`); setEmojiOpen(false); }} className="rounded-lg p-1 text-base hover:bg-white/10">
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(); } }}
              maxLength={1000}
              disabled={!canSend}
              placeholder={
                !canSend
                  ? activeChat.kind === 'blog'
                    ? 'Solo staff puede escribir en el blog'
                    : 'No puedes enviar mensajes a este usuario'
                  : isDm && headerPerson
                    ? `Mensaje para ${personName(headerPerson)}…`
                    : activeChat.kind === 'group'
                      ? `Mensaje para ${activeChat.group.name}…`
                      : activeChat.kind === 'blog'
                        ? 'Escribe en el blog…'
                        : 'Mensaje global…'
              }
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/50 disabled:opacity-40"
            />
            <button
              type="button"
              onClick={send}
              disabled={!draft.trim() || !canSend}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-neon-cyan px-3.5 py-2.5 text-[8px] font-black uppercase tracking-widest text-black transition hover:scale-[1.02] disabled:opacity-40"
            >
              <SendIcon className="h-3.5 w-3.5" /> Enviar
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderLists = () => {
    const openChat = (person: SocialPerson) => {
      if (!canMessagePerson(person)) {
        setListNotice(person.blocked ? 'Este usuario está bloqueado.' : 'Este usuario restringió sus mensajes directos.');
        return;
      }
      openDm(person, tab);
    };
    const onBlocked = (person: SocialPerson) => {
      if (!person.blocked) void handleChanged();
    };

    if (tab === 'friends') {
      return (
        <div className="messaging-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <SocialNotice message={listNotice} />
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-header text-xs font-black uppercase tracking-widest text-white">Tus amigos ({data.friends.length})</p>
              <p className="text-[9px] text-white/35">Paginación de 5 por página · inicia un mensaje directo desde cualquier amigo.</p>
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setSettingsOpen(true)} className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55 hover:text-white">Gestionar amistades</button>
              <Link href="/social" className="rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan">VibeWave</Link>
            </div>
          </div>
          <PaginatedPeople people={data.friends} onOpenChat={openChat} onChanged={handleChanged} onNotice={setListNotice} onBlocked={onBlocked} emptyText="Todavía no tienes amigos. Búscalos en VibeWave." />
        </div>
      );
    }
    if (tab === 'followers' || tab === 'following') {
      const people = tab === 'followers' ? data.followers : data.following;
      return (
        <div className="messaging-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <SocialNotice message={listNotice} />
          <div className="mb-2.5">
            <p className="font-header text-xs font-black uppercase tracking-widest text-white">{tab === 'followers' ? `Seguidores (${data.followers.length})` : `Seguidos (${data.following.length})`}</p>
            <p className="text-[9px] text-white/35">Misma lista y acciones; podrás chatear según la configuración de mensajes directos de cada usuario.</p>
          </div>
          <PaginatedPeople
            people={people}
            onOpenChat={openChat}
            onChanged={handleChanged}
            onNotice={setListNotice}
            onBlocked={onBlocked}
            emptyText={tab === 'followers' ? 'Nadie te sigue todavía.' : 'Aún no sigues a nadie.'}
          />
        </div>
      );
    }
    if (tab === 'groups') {
      return (
        <div className="messaging-scroll min-h-0 flex-1 overflow-y-auto p-3">
          <SocialNotice message={listNotice || groupError} />
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-header text-xs font-black uppercase tracking-widest text-white">Grupos ({groups.length})</p>
              <p className="text-[9px] text-white/35">Máximo 4 integrantes por grupo (tú + 3). Los avatares se muestran por mensaje.</p>
            </div>
            <button
              type="button"
              onClick={() => { setGroupFormOpen((value) => !value); setGroupError(''); }}
              className="rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black"
            >
              {groupFormOpen ? 'Cerrar' : '+ Nuevo grupo'}
            </button>
          </div>

          {groupFormOpen && (
            <div className="mb-3 space-y-3 rounded-2xl border border-neon-cyan/25 bg-neon-cyan/[0.04] p-3">
              <div>
                <label className="text-[8px] font-black uppercase tracking-widest text-white/45">Nombre del grupo</label>
                <input
                  value={groupName}
                  onChange={(event) => { setGroupName(event.target.value); setGroupError(''); }}
                  maxLength={60}
                  placeholder="Ej. Squad de ritmo"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none focus:border-neon-cyan/50"
                />
              </div>
              <div>
                <p className="mb-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">Integrantes ({groupMemberIds.length}/3 además de ti)</p>
                {data.friends.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 p-3 text-center text-[9px] text-white/30">Necesitas amigos para crear un grupo.</p>
                ) : (
                  <div className="messaging-scroll grid max-h-40 gap-1 overflow-y-auto pr-1">
                    {data.friends.map((person) => {
                      const selected = groupMemberIds.includes(person.id);
                      return (
                        <button
                          key={person.id}
                          type="button"
                          onClick={() => {
                            setGroupError('');
                            if (selected) setGroupMemberIds((ids) => ids.filter((id) => id !== person.id));
                            else if (groupMemberIds.length >= 3) setGroupError('El grupo admite como máximo 4 integrantes (tú + 3).');
                            else setGroupMemberIds((ids) => [...ids, person.id]);
                          }}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${selected ? 'border-neon-cyan/50 bg-neon-cyan/10' : 'border-white/[0.07] bg-white/[0.02]'}`}
                        >
                          <span className={`grid h-4 w-4 place-items-center rounded border ${selected ? 'border-neon-cyan bg-neon-cyan text-black' : 'border-white/20'}`}>{selected ? '✓' : ''}</span>
                          <Avatar person={person} size={26} />
                          <span className="min-w-0 flex-1 truncate text-[10px] font-bold text-white">{personLabel(person)}</span>
                          <span className="truncate text-[8px] text-white/35">@{person.username}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => void createGroup()}
                disabled={groupBusy}
                className="rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black disabled:opacity-50"
              >
                {groupBusy ? 'Creando…' : 'Crear grupo'}
              </button>
            </div>
          )}

          {groups.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 py-8 text-center text-[10px] font-bold uppercase tracking-widest text-white/30">Sin grupos todavía. Crea uno con hasta 4 integrantes.</p>
          ) : (
            <div className="space-y-1.5">
              {groups.map((group) => {
                const unread = data.unread.group_unread?.[group.id] ?? 0;
                const members = group.members ?? [];
                return (
                  <div key={group.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-2.5 transition hover:border-neon-cyan/30 hover:bg-white/[0.05]">
                    <button type="button" onClick={() => openGroup(group)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full border border-neon-cyan/25 bg-gradient-to-br from-cyan-400/20 to-fuchsia-500/20 text-neon-cyan">
                        <Icon name="group" size={19} />
                        {unread > 0 && <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[7px] font-black text-white">{unread > 9 ? '9+' : unread}</span>}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-white">{group.name}</span>
                        <span className="block truncate text-[9px] text-white/35">
                          {members.length > 0 ? members.map((member) => member.display_name || member.username || 'Usuario').join(', ') : `${group.member_ids?.length ?? 0} integrantes`}
                        </span>
                        {group.last_message && <span className="block truncate text-[9px] text-white/45">{group.last_message}</span>}
                      </span>
                    </button>
                    <ActionMenu
                      items={[
                        { label: 'Abrir chat', onSelect: () => openGroup(group) },
                        { label: 'Salir del grupo', danger: true, onSelect: () => setLeaveGroupTarget(group) },
                      ]}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }
    return null;
  };

  const panelBody = (
    <>
      <div
        onPointerDown={startDrag}
        className={`flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3 py-2.5 ${fullPage ? '' : 'cursor-grab active:cursor-grabbing select-none'}`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-neon-cyan/35 bg-neon-cyan/10 text-neon-cyan">
            <Icon name="message" size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate font-header text-base font-black uppercase italic tracking-tight text-white">Mensajería</h2>
              <span className="rounded-full border border-white/10 bg-white/5 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/40">VibeWave</span>
              {connection === 'connecting' && <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400" title="Conectando" />}
              {connection === 'connected' && <span className="h-2 w-2 rounded-full bg-emerald-400" title="Conectado" />}
              {(connection === 'error' || connection === 'offline') && <span className="h-2 w-2 rounded-full bg-rose-500" title="Sin conexión" />}
            </div>
            <p className="truncate text-[8px] font-bold uppercase tracking-[0.25em] text-white/35">Mensajes directos, grupos, global y blog</p>
          </div>
        </div>
        <div className="relative flex shrink-0 items-center gap-1.5">
          {!fullPage && (
            <button
              type="button"
              onClick={() => window.open('/messages', '_blank', 'noopener,noreferrer')}
              className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/60 transition hover:border-neon-cyan/40 hover:text-white sm:inline-flex"
              title="Abrir en una página completa"
            >
              <Icon name="external" size={12} /> Página completa
            </button>
          )}
          <button
            type="button"
            onClick={() => setSettingsOpen((value) => !value)}
            className={`grid h-9 w-9 place-items-center rounded-xl border transition ${settingsOpen ? 'border-neon-cyan/50 bg-neon-cyan/15 text-neon-cyan' : 'border-white/10 bg-white/5 text-white/60 hover:text-white'}`}
            title="Configuración rápida"
            aria-label="Configuración rápida"
          >
            <Icon name="settings" size={15} />
          </button>
          {!fullPage && (
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/5 text-white/50 transition hover:border-rose-400/40 hover:text-rose-300"
              aria-label="Cerrar mensajería"
              title="Cerrar"
            >
              <Icon name="close" size={15} />
            </button>
          )}

          {settingsOpen && (
            <div className="absolute right-0 top-11 z-[70] max-h-[72vh] w-[min(90vw,21rem)] overflow-y-auto rounded-2xl border border-white/15 bg-[#0b0b16] p-3 text-left shadow-[0_30px_70px_-20px_rgba(0,0,0,0.95)] messaging-scroll">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-[8px] font-black uppercase tracking-[0.25em] text-neon-cyan">Configuración rápida</p>
                <button type="button" onClick={() => setSettingsOpen(false)} className="text-white/40 hover:text-white" aria-label="Cerrar configuración"><Icon name="close" size={12} /></button>
              </div>

              <div className="space-y-2.5">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="mb-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">Estado</p>
                  <div className="messaging-settings-presence">
                    <PresenceControl getToken={authToken} website="muzicmania" />
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="mb-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">Privacidad de conexión</p>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-[10px] font-bold text-white/70">
                    Mostrar estado de conexión
                    <input
                      type="checkbox"
                      disabled={privacyBusy || !privacy}
                      checked={privacy?.show_online_status !== false}
                      onChange={(event) => void patchPrivacy({ show_online_status: event.target.checked })}
                      className="h-4 w-4 accent-cyan-400"
                    />
                  </label>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-[10px] font-bold text-white/70">
                    Mostrar última conexión
                    <input
                      type="checkbox"
                      disabled={privacyBusy || !privacy}
                      checked={privacy?.show_last_seen !== false}
                      onChange={(event) => void patchPrivacy({ show_last_seen: event.target.checked })}
                      className="h-4 w-4 accent-cyan-400"
                    />
                  </label>
                  <Link href="/settings" onClick={() => setSettingsOpen(false)} className="mt-1 inline-flex text-[8px] font-black uppercase tracking-widest text-neon-cyan hover:underline">Más privacidad en ajustes →</Link>
                </div>

                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5">
                  <p className="mb-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">Mensajería</p>
                  <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-[10px] font-bold text-white/70">
                    Sonido de mensajes y notificaciones
                    <input type="checkbox" checked={soundEnabled} onChange={toggleSound} className="h-4 w-4 accent-cyan-400" />
                  </label>
                  <button
                    type="button"
                    onClick={() => { setTab('friends'); setActiveChat(null); setSettingsOpen(false); }}
                    className="mt-1 flex w-full items-center justify-between rounded-lg px-1.5 py-1.5 text-[10px] font-bold text-white/70 hover:bg-white/5 hover:text-white"
                  >
                    Gestionar amistades <span className="text-white/30">→</span>
                  </button>
                  <Link
                    href="/social"
                    onClick={() => setSettingsOpen(false)}
                    className="flex w-full items-center justify-between rounded-lg px-1.5 py-1.5 text-[10px] font-bold text-white/70 hover:bg-white/5 hover:text-white"
                  >
                    Abrir VibeWave (amigos y grupos) <span className="text-white/30">→</span>
                  </Link>
                  {!fullPage && (
                    <button
                      type="button"
                      onClick={() => { setSettingsOpen(false); window.open('/messages', '_blank', 'noopener,noreferrer'); }}
                      className="flex w-full items-center justify-between rounded-lg px-1.5 py-1.5 text-[10px] font-bold text-white/70 hover:bg-white/5 hover:text-white"
                    >
                      Abrir en página completa <span className="text-white/30">↗</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { setSettingsOpen(false); setReconnectKey((value) => value + 1); void loadMessages(); void refresh(); }}
                    className="flex w-full items-center justify-between rounded-lg px-1.5 py-1.5 text-[10px] font-bold text-white/70 hover:bg-white/5 hover:text-white"
                  >
                    Recargar mensajería <span className="text-white/30">↻</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 gap-1 overflow-x-auto border-b border-white/10 bg-black/20 px-2 py-1.5 messaging-scroll">
        {TABS.map((item) => {
          const badge = item.id === 'global' ? data.unread.global : item.id === 'blog' ? data.unread.blog : item.id === 'friends' ? data.unread.dm : item.id === 'groups' ? data.unread.groups : 0;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => updateTab(item.id)}
              className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-[9px] font-black uppercase tracking-widest transition ${
                active
                  ? 'border-neon-cyan/45 bg-neon-cyan/15 text-neon-cyan'
                  : 'border-transparent text-white/40 hover:border-white/10 hover:bg-white/[0.04] hover:text-white/75'
              }`}
            >
              <Icon name={item.icon} size={13} />
              {item.label}
              {item.id === 'global' && mutedChats.has('global') && <MutedIcon className="h-3 w-3 text-amber-300/80" />}
              {badge > 0 && (
                <span className="ml-0.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[7px] font-black text-white">
                  {badge > 99 ? '99+' : badge}
                </span>
              )}
              {badge === 0 && item.id === 'friends' && data.friends.some((person) => person.unread) && <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />}
            </button>
          );
        })}
      </div>

      {(connection === 'error' || connection === 'offline') && (
        <div className="flex items-center justify-between gap-2 border-b border-rose-400/20 bg-rose-500/10 px-3 py-2 text-[9px] font-bold text-rose-200">
          <span className="truncate">{connection === 'offline' ? 'Sin conexión a internet. Los mensajes pueden no llegar.' : 'Se perdió la conexión en tiempo real con la mensajería.'}</span>
          <button type="button" onClick={() => { setReconnectKey((value) => value + 1); void loadMessages(); void refresh(); }} className="shrink-0 rounded-lg border border-rose-300/40 px-2.5 py-1 text-[8px] font-black uppercase tracking-widest text-rose-100">Recargar</button>
        </div>
      )}

      {activeChat ? renderChat() : renderLists()}
    </>
  );

  const modals = (
    <>
      {card && (
        <div className="fixed inset-0 z-[1900] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm" onClick={() => { setCardPerson(null); setCardNotice(''); }}>
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#0b0b16] p-4 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start gap-3">
              <Avatar person={card} size={54} showPresence />
              <div className="min-w-0 flex-1">
                <p className="truncate font-header text-base font-black uppercase italic text-white">{personLabel(card)}</p>
                <p className="truncate text-[10px] text-white/40">@{card.username || 'usuario'} · {presenceLabel(card)}</p>
                {card.deleted_at && <p className="mt-1 text-[9px] font-bold text-rose-300">Cuenta eliminada</p>}
              </div>
              <button type="button" onClick={() => { setCardPerson(null); setCardNotice(''); }} className="text-white/40 hover:text-white" aria-label="Cerrar"><Icon name="close" size={14} /></button>
            </div>
            {cardNotice && <p className="mt-2 rounded-lg border border-neon-cyan/25 bg-neon-cyan/10 px-2.5 py-1.5 text-[9px] font-bold text-neon-cyan">{cardNotice}</p>}
            <div className="mt-3 grid grid-cols-2 gap-1.5">
              {canMessagePerson(card) && (
                <button
                  type="button"
                  onClick={() => { const target = card; setCardPerson(null); setCardNotice(''); openDm(target); }}
                  className="col-span-2 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-3 py-2.5 text-[9px] font-black uppercase tracking-widest text-black"
                >
                  <SendIcon className="h-3.5 w-3.5" /> Enviar mensaje
                </button>
              )}
              <Link
                href={card.username ? `/profile/@${encodeURIComponent(card.username)}` : '/social'}
                onClick={() => { setCardPerson(null); setCardNotice(''); }}
                className="col-span-2 rounded-xl border border-white/15 px-3 py-2 text-center text-[9px] font-black uppercase tracking-widest text-white/70 hover:border-neon-cyan/40 hover:text-white"
              >
                Ver perfil
              </Link>
              {cardActions.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void item.onSelect()}
                  className={`rounded-xl border px-2.5 py-2 text-left text-[9px] font-bold transition ${item.danger ? 'border-rose-400/25 text-rose-300 hover:bg-rose-500/10' : 'border-white/10 text-white/65 hover:border-white/25 hover:text-white'}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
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
        onConfirm={submitPersonPrompt}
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
        onConfirm={submitPersonConfirm}
      />
      <ConfirmDialog
        open={Boolean(leaveGroupTarget)}
        title={leaveGroupTarget ? `¿Salir del grupo "${leaveGroupTarget.name}"?` : '¿Salir del grupo?'}
        description="Dejarás de recibir mensajes de este grupo."
        confirmLabel="Sí, salir del grupo"
        tone="danger"
        icon="logout"
        busy={dialogBusy}
        onCancel={() => { if (!dialogBusy) setLeaveGroupTarget(null); }}
        onConfirm={() => { if (leaveGroupTarget) void leaveGroup(leaveGroupTarget); }}
      />
    </>
  );

  if (fullPage) {
    return (
      <div className="relative z-[1600] flex h-[calc(100vh-9.5rem)] min-h-[34rem] w-full flex-col overflow-hidden rounded-3xl border border-white/12 bg-[#07070d]/95 text-white shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)]">
        <style>{panelStyles}</style>
        {panelBody}
        {modals}
      </div>
    );
  }

  return (
    <>
      <style>{panelStyles}</style>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`relative flex h-9 w-9 items-center justify-center rounded-full border transition-all ${
          open ? 'border-neon-cyan bg-neon-cyan text-black' : 'border-white/20 bg-white/5 text-white hover:border-neon-cyan'
        }`}
        title="Mensajería"
        aria-label="Mensajería"
      >
        <Icon name="message" size={17} />
        {totalUnread > 0 && (
          <>
            <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[8px] font-black text-white shadow-[0_0_10px_rgba(244,63,94,0.9)]">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
            <span className="absolute right-0 top-0 h-2.5 w-2.5 animate-ping rounded-full bg-rose-500/60" aria-hidden />
          </>
        )}
      </button>

      {open && (() => {
        const panel = (
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Mensajería"
            className={`fixed z-[1600] flex h-[min(88vh,46rem)] w-[min(96vw,58rem)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#07070d]/98 text-white shadow-[0_40px_120px_-24px_rgba(0,0,0,0.95)] backdrop-blur-2xl ${pos ? '' : 'right-3 top-[72px] sm:right-4'}`}
            style={pos ? { left: pos.x, top: pos.y } : undefined}
          >
            {panelBody}
            {modals}
          </div>
        );
        // Portal al body: escapa del stacking context del navbar y queda por
        // encima de anuncios, banners, "próximo anuncio" y avisos globales.
        return typeof document !== 'undefined' ? createPortal(panel, document.body) : panel;
      })()}
    </>
  );
}

const panelStyles = `
  .messaging-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
  .messaging-scroll::-webkit-scrollbar-track { background: rgba(255,255,255,0.03); border-radius: 9999px; }
  .messaging-scroll::-webkit-scrollbar-thumb { background: linear-gradient(180deg, rgba(34,211,238,0.55), rgba(255,51,204,0.5)); border-radius: 9999px; }
  .messaging-scroll { scrollbar-width: thin; scrollbar-color: rgba(34,211,238,0.5) rgba(255,255,255,0.03); }
  .messaging-settings-presence > div { border: 0 !important; background: transparent !important; padding: 0 !important; }
  .messaging-settings-presence p { color: rgba(255,255,255,0.6) !important; }
  .messaging-settings-presence button { color: rgba(255,255,255,0.65); }
`;
