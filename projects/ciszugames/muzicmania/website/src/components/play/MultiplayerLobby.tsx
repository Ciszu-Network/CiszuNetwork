'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon, ProfileAvatar, useDebugMode, useToast } from '@ciszu/ui';
import RoomBadgeLineup from './RoomBadgeLineup';
import { supabase } from '@/config/supabase';
import { TRACKS_DATA } from '@/data/tracks';
import type { CustomLevelDetail, CustomLevelSummary } from './LevelStudio';

let lastAccessToken = '';

async function apiFetch(input: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (token) lastAccessToken = token;
  return globalThis.fetch(input, { ...init, headers: { ...(init.headers ?? {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
}

function leaveRoomKeepalive(roomId: string) {
  if (!lastAccessToken) return;
  try {
    void fetch(`/api/multiplayer/rooms/${roomId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${lastAccessToken}` },
      body: JSON.stringify({ action: 'leave' }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    /* sin red: el timeout del servidor limpia la sala */
  }
}

type Mode = '1v1' | 'duo' | 'trio';
type SongChoice =
  | { kind: 'static'; trackId: string; title: string; subtitle: string }
  | { kind: 'custom'; id: string; title: string; subtitle: string };

interface RoomPlayer {
  user_id: string;
  slot: number;
  team: number;
  ready: boolean;
  score: number;
  profile?: { username: string | null; display_name: string | null; avatar_url: string | null } | null;
}

interface Room {
  id: string;
  code: string;
  host_id: string;
  mode: Mode;
  max_players: number;
  level_id: string | null;
  track_id: string | null;
  level_title: string | null;
  is_private?: boolean;
  status: 'waiting' | 'playing' | 'finished';
  players: RoomPlayer[];
}

interface ChatMessage {
  id: number | string;
  sender_id: string | null;
  content: string;
  message_type?: 'user' | 'system' | string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  sender?: { username: string | null; display_name: string | null; avatar_url?: string | null; role?: string | null; is_staff?: boolean } | null;
  placeholder?: boolean;
}

const MODES: { id: Mode; label: string; players: number; hint: string }[] = [
  { id: '1v1', label: '1 VS 1', players: 2, hint: 'Duelo directo' },
  { id: 'duo', label: 'DUOS 2V2', players: 4, hint: 'Dos parejas' },
  { id: 'trio', label: 'TRÍOS 3V3', players: 6, hint: 'Dos equipos de tres' },
];

function songOf(room: Room): SongChoice | null {
  if (room.level_id) return { kind: 'custom', id: room.level_id, title: room.level_title ?? 'Nivel online', subtitle: 'Nivel de la comunidad' };
  if (room.track_id) {
    const track = TRACKS_DATA.find((item) => item.id === room.track_id);
    return track ? { kind: 'static', trackId: track.id, title: track.name, subtitle: track.artist } : null;
  }
  return null;
}

export default function MultiplayerLobby({
  userId,
  onPlay,
  onBack,
}: {
  userId: string | null;
  onPlay: (payload: { level?: CustomLevelDetail; trackId?: string; roomId: string }) => boolean;
  onBack: () => void;
}) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [room, setRoom] = useState<Room | null>(null);
  const [mode, setMode] = useState<Mode>('1v1');
  const [songs, setSongs] = useState<SongChoice[]>([]);
  const [selected, setSelected] = useState<SongChoice | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [roomPrivacy, setRoomPrivacy] = useState<'public' | 'private'>('public');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const { toast } = useToast();
  const [chatTab, setChatTab] = useState<'match' | 'global'>('match');
  const [globalMessages, setGlobalMessages] = useState<ChatMessage[]>([]);
  const startedRef = useRef<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  roomRef.current = room;
  const prevUserIdRef = useRef(userId);
  const onPlayRef = useRef(onPlay);
  onPlayRef.current = onPlay;
  const startingRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const [startRetryTick, setStartRetryTick] = useState(0);
  const [starting, setStarting] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const debug = useDebugMode();
  const placeholderMessages = useMemo<ChatMessage[]>(() => {
    if (!debug.features.placeholders) return [];
    const now = new Date().toISOString();
    return [
      { id: 'debug-chat-1', sender_id: 'debug-bot', content: 'Sala de prueba activa. Este mensaje solo lo ves con debug.', created_at: now, placeholder: true, sender: { username: 'ciszubot', display_name: 'CiszukoBot' } },
      { id: 'debug-chat-2', sender_id: 'debug-rival', content: '¿Listos para el duelo? GG.', created_at: now, placeholder: true, sender: { username: 'rival_bot', display_name: 'RivalBot' } },
    ];
  }, [debug.features.placeholders]);

  const loadRooms = useCallback(async () => {
    if (!userId) return;
    try {
      const response = await apiFetch('/api/multiplayer/rooms', { cache: 'no-store' });
      if (!response.ok) return;
      const data = (await response.json()) as { rooms?: Room[] };
      setRooms(Array.isArray(data.rooms) ? data.rooms : []);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadRoom = useCallback(async (id: string) => {
    const response = await apiFetch(`/api/multiplayer/rooms/${id}`, { cache: 'no-store' });
    if (!response.ok) return { ok: false, status: response.status, room: null as Room | null };
    const data = (await response.json().catch(() => ({}))) as { room?: Room };
    return { ok: true, status: response.status, room: data.room ?? null };
  }, []);

  useEffect(() => {
    if (!userId) { setLoading(false); return; }
    void loadRooms();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadRooms();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [userId, loadRooms]);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  useEffect(() => {
    const roomId = room?.id;
    if (!roomId) return;
    let cancelled = false;
    // Polling = heartbeat: el servidor actualiza last_seen y limpia salas
    // abandonadas. Si la sala desaparece o nos sacan, volvemos a la lista.
    // En espera se refresca cada 1,5 s para que el inicio del host llegue
    // casi al instante (antes eran 10 s y parecía que no arrancaba).
    const tick = async () => {
      if (cancelled) return;
      try {
        const result = await loadRoom(roomId);
        if (cancelled) return;
        if (!result.ok) {
          if (result.status === 404 || result.status === 403 || result.status === 409) {
            setRoom(null);
            setError('La sala se cerró o ya no estás en ella.');
            await loadRooms();
          }
          return;
        }
        const next = result.room;
        if (!next) return;
        if (next.status !== 'finished' && next.players.length > 0 && userId && !next.players.some((player) => player.user_id === userId)) {
          setRoom(null);
          setError('Ya no estás en la sala (se cerró por inactividad).');
          await loadRooms();
          return;
        }
        setRoom(next);
      } catch {
        /* siguiente tick */
      }
    };
    const timer = window.setInterval(tick, room?.status === 'waiting' ? 1500 : 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [room?.id, room?.status, userId, loadRoom, loadRooms]);

  // Al salir de la página/desloguear: abandonar la sala si no estamos jugando.
  useEffect(() => {
    const leaveIfNotPlaying = () => {
      const current = roomRef.current;
      if (current && startedRef.current !== current.id && startingRef.current !== current.id) {
        roomRef.current = null;
        leaveRoomKeepalive(current.id);
      }
    };
    window.addEventListener('pagehide', leaveIfNotPlaying);
    return () => {
      window.removeEventListener('pagehide', leaveIfNotPlaying);
      leaveIfNotPlaying();
    };
  }, []);

  useEffect(() => {
    if (prevUserIdRef.current && !userId) {
      const current = roomRef.current;
      if (current) {
        roomRef.current = null;
        leaveRoomKeepalive(current.id);
      }
      setRoom(null);
      setRooms([]);
      setMessages([]);
      setLoading(false);
    }
    prevUserIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    Promise.all([
      apiFetch('/api/levels?scope=public', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { levels: [] })).catch(() => ({ levels: [] })),
      apiFetch('/api/levels?scope=official', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { levels: {} })).catch(() => ({ levels: {} })),
    ]).then(([publicData, officialData]) => {
      if (!alive) return;
      const custom = ((publicData as { levels?: CustomLevelSummary[] }).levels ?? []).map((level) => ({
        kind: 'custom' as const,
        id: level.id,
        title: level.title,
        subtitle: `${level.difficulty} · ${level.bpm} BPM`,
      }));
      const official = Object.values((officialData as { levels?: Record<string, CustomLevelSummary> }).levels ?? {}).map((level) => ({
        kind: 'custom' as const,
        id: level.id,
        title: level.title,
        subtitle: `Oficial · ${level.difficulty}`,
      }));
      const staticSongs = TRACKS_DATA.map((track) => ({
        kind: 'static' as const,
        trackId: track.id,
        title: track.name,
        subtitle: `${track.artist} · ${track.difficulty}`,
      }));
      const unique = [...staticSongs, ...official, ...custom].filter((song, index, list) => list.findIndex((item) => (item.kind === 'custom' ? item.id : item.trackId) === (song.kind === 'custom' ? song.id : song.trackId)) === index);
      setSongs(unique);
      setSelected((current) => current ?? unique[0] ?? null);
    });
    return () => { alive = false; };
  }, [userId]);

  useEffect(() => {
    if (!room) { setMessages([]); return; }
    let alive = true;
    const load = () => apiFetch(`/api/chat?scope=room&room_id=${encodeURIComponent(room.id)}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { messages: [] }))
      .then((data: { messages?: ChatMessage[] }) => { if (alive) setMessages(data.messages ?? []); })
      .catch(() => undefined);
    void load();
    const channel = supabase.channel(`room-chat-${room.id}`).on('postgres_changes', { event: 'INSERT', schema: 'muzicmania', table: 'chat_messages' }, (payload: { new: ChatMessage & { scope?: string; room_id?: string } }) => {
      if (payload.new.scope === 'room' && payload.new.room_id === room.id) void load();
    }).subscribe();
    return () => { alive = false; void supabase.removeChannel(channel); };
  }, [room?.id]);

  useEffect(() => {
    if (chatTab !== 'global') return;
    let alive = true;
    const load = () => apiFetch('/api/chat?scope=global', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { messages: [] }))
      .then((data: { messages?: ChatMessage[] }) => { if (alive) setGlobalMessages(data.messages ?? []); })
      .catch(() => undefined);
    void load();
    const channel = supabase
      .channel('lobby-global-chat')
      .on('postgres_changes', { event: 'INSERT', schema: 'muzicmania', table: 'chat_messages' }, (payload: { new: { scope?: string } }) => {
        if (payload.new?.scope === 'global') void load();
      })
      .subscribe();
    return () => {
      alive = false;
      void supabase.removeChannel(channel);
    };
  }, [chatTab]);

  useEffect(() => {
    if (!room || room.status !== 'playing' || startedRef.current === room.id) return;
    if (startingRef.current === room.id) return;
    const roomId = room.id;
    const song = songOf(room);
    if (!song) {
      setError('La sala no tiene una canción válida para iniciar.');
      return;
    }
    let cancelled = false;
    let retryTimer: number | null = null;
    startingRef.current = roomId;
    setStarting(true);
    setError('');

    const start = async () => {
      if (song.kind === 'static') {
        const ok = onPlayRef.current({ trackId: song.trackId, roomId });
        if (!cancelled) {
          startingRef.current = null;
          setStarting(false);
          if (ok) {
            startedRef.current = roomId;
          } else {
            setError('No se pudo iniciar la partida. Reintentando…');
            retryTimer = window.setTimeout(() => { if (mountedRef.current) setStartRetryTick((n) => n + 1); }, 1800);
          }
        }
        return;
      }
      // Nivel comunitario/oficial: reintenta la carga antes de rendirse.
      let level: CustomLevelDetail | null = null;
      for (let attempt = 0; attempt < 3 && !cancelled && !level; attempt += 1) {
        try {
          const response = await apiFetch(`/api/levels/${song.id}`, { cache: 'no-store' });
          if (response.ok) {
            const data = (await response.json().catch(() => null)) as { level?: CustomLevelDetail } | null;
            if (data?.level) {
              level = data.level;
              break;
            }
          }
        } catch {
          /* reintento */
        }
        if (attempt < 2) await new Promise<void>((resolve) => window.setTimeout(resolve, 500));
      }
      if (cancelled) return;
      if (!level) {
        startingRef.current = null;
        setStarting(false);
        setError('No se pudo cargar el nivel de la sala. Reintentando…');
        retryTimer = window.setTimeout(() => { if (mountedRef.current) setStartRetryTick((n) => n + 1); }, 2500);
        return;
      }
      const ok = onPlayRef.current({ level, roomId });
      startingRef.current = null;
      setStarting(false);
      if (ok) {
        startedRef.current = roomId;
      } else {
        setError('No se pudo iniciar la partida. Reintentando…');
        retryTimer = window.setTimeout(() => { if (mountedRef.current) setStartRetryTick((n) => n + 1); }, 1800);
      }
    };

    void start();
    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      if (startingRef.current === roomId) startingRef.current = null;
    };
  }, [room?.id, room?.status, startRetryTick]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, globalMessages.length, chatTab]);

  const createRoom = async () => {
    if (!userId) { setError('Inicia sesión para jugar online.'); return; }
    if (!selected) { setError('Selecciona una canción.'); return; }
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch('/api/multiplayer/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          is_private: roomPrivacy === 'private',
          ...(selected.kind === 'static' ? { track_id: selected.trackId, level_title: selected.title } : { level_id: selected.id, level_title: selected.title }),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { room?: Room; error?: string; room_id?: string };
      if (!response.ok) {
        if (data.room_id) { const { room: next } = await loadRoom(data.room_id); if (next) setRoom(next); return; }
        throw new Error(data.error ?? 'No se pudo crear la sala.');
      }
      if (data.room) setRoom(data.room);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error al crear la sala.');
    } finally {
      setBusy(false);
    }
  };

  const joinWithCode = async (rawCode: string) => {
    if (!userId) { setError('Inicia sesión para unirte a una sala.'); return; }
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) { setError('Escribe un código de sala válido.'); return; }
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch('/api/multiplayer/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = (await response.json().catch(() => ({}))) as { room?: Room; error?: string; room_id?: string };
      if (!response.ok) {
        if (data.error === 'already_in_room' && data.room_id) {
          const { room: next } = await loadRoom(data.room_id);
          if (next) { setRoom(next); setJoinCode(''); return; }
        }
        const messages: Record<string, string> = {
          room_not_found: 'No existe una sala abierta con ese código.',
          room_not_waiting: 'La sala ya inició la partida.',
          room_full: 'La sala está completa.',
        };
        throw new Error(messages[data.error ?? ''] ?? data.error ?? 'No se pudo unir a la sala.');
      }
      if (data.room) {
        setRoom(data.room);
        setJoinCode('');
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error al unirse a la sala.');
    } finally {
      setBusy(false);
    }
  };

  const joinByCode = async () => joinWithCode(joinCode);
  const join = async (target: Room) => joinWithCode(target.code);

  const action = async (body: Record<string, unknown>, target = room) => {
    if (!target) return;
    setBusy(true);
    setError('');
    try {
      const response = await apiFetch(`/api/multiplayer/rooms/${target.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await response.json().catch(() => ({}))) as { room?: Room; error?: string; closed?: boolean; left?: boolean };
      if (!response.ok) {
        if (response.status === 404 || data.error === 'not_in_room' || data.error === 'not_found') {
          setRoom(null);
          setError('La sala se cerró o ya no estás en ella.');
          await loadRooms();
          return;
        }
        throw new Error(data.error ?? 'No se pudo actualizar la sala.');
      }
      if (data.closed || data.left) { setRoom(null); await loadRooms(); return; }
      if (data.room) setRoom(data.room);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Error de sala.');
    } finally {
      setBusy(false);
    }
  };

  const sendChat = async () => {
    const content = draft.trim();
    if (!content || !room) return;
    setDraft('');
    const scope = chatTab;
    const response = await apiFetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: scope === 'global' ? 'global' : 'room', content, ...(scope === 'global' ? {} : { room_id: room.id }) }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
      const reason = data.message ?? data.error ?? 'No se pudo enviar.';
      setError(reason);
      toast(reason, 'error');
      setDraft(content);
      return;
    }
    const sent = (await response.json().catch(() => ({}))) as { moderation?: { censored?: boolean; action?: string; message?: string } | null };
    if (sent.moderation?.censored) toast('Automod censuró palabras ofensivas de tu mensaje.', 'info');
    if (sent.moderation?.action && sent.moderation.action !== 'none') {
      toast(sent.moderation.message || `Automod aplicó una sanción: ${sent.moderation.action}.`, 'error');
    }
    const load = scope === 'global'
      ? apiFetch('/api/chat?scope=global', { cache: 'no-store' }).then((r) => r.json()).then((data: { messages?: ChatMessage[] }) => setGlobalMessages(data.messages ?? []))
      : apiFetch(`/api/chat?scope=room&room_id=${room.id}`, { cache: 'no-store' }).then((r) => r.json()).then((data: { messages?: ChatMessage[] }) => setMessages(data.messages ?? []));
    await load;
  };

  const selectedSong = room ? songOf(room) : selected;
  const me = room?.players.find((player) => player.user_id === userId);
  const isHost = room?.host_id === userId;
  const allReady = Boolean(room && room.players.length === room.max_players && room.players.every((player) => player.ready));

  const modeLabel = useMemo(() => MODES.find((item) => item.id === room?.mode)?.label ?? '', [room?.mode]);

  if (!room) {
    return (
      <div className="w-full max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onBack} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 hover:text-white">
            <Icon name="chevronRight" size={13} className="rotate-180" /> Volver al menú
          </button>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-300">ONLINE · SALAS</span>
        </div>

        <div className="mb-4 text-center">
          <h2 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white sm:text-4xl">Salas multijugador</h2>
          <p className="mx-auto mt-1 max-w-xl text-[10px] font-bold uppercase tracking-widest text-white/35">
            Elige una sala pública, entra con un código privado o crea tu propia sala.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-[12rem] flex-1 text-[8px] font-black uppercase tracking-widest text-white/45">
                  Entrar con código de sala
                  <input
                    value={joinCode}
                    onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))}
                    onKeyDown={(event) => { if (event.key === 'Enter') void joinByCode(); }}
                    placeholder="CÓDIGO (EJ. ABC123)"
                    maxLength={12}
                    className="mt-1 w-full rounded-xl border border-white/10 bg-black/60 px-3 py-2.5 text-sm font-black uppercase tracking-[0.25em] text-white outline-none placeholder:text-white/20 focus:border-neon-cyan/60"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || !userId || joinCode.trim().length < 4}
                  onClick={() => void joinByCode()}
                  className="rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20 disabled:opacity-40"
                >
                  {busy ? 'Buscando…' : 'Unirse con código'}
                </button>
              </div>
              <p className="mt-2 text-[8px] font-bold uppercase tracking-widest text-white/25">
                Las salas privadas solo aparecen aquí al escribir su código.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-header text-lg font-black uppercase italic tracking-tight text-white">Salas públicas</h3>
                  <p className="text-[8px] font-bold uppercase tracking-widest text-white/30">Lista visible para todos los jugadores</p>
                </div>
                <button type="button" onClick={() => void loadRooms()} className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan hover:bg-white/10">Actualizar</button>
              </div>
              {loading ? (
                <p className="py-8 text-center text-[9px] uppercase tracking-widest text-white/25">Cargando salas…</p>
              ) : rooms.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 py-8 text-center text-[9px] font-bold uppercase tracking-widest text-white/25">
                  No hay salas públicas abiertas. Crea la primera.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {rooms.map((item) => (
                    <button key={item.id} type="button" disabled={busy || !userId} onClick={() => void join(item)} className="group rounded-xl border border-white/10 bg-white/[0.02] p-3 text-left transition hover:border-neon-cyan/45 hover:bg-neon-cyan/[0.05] disabled:opacity-45">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-header text-sm font-black uppercase text-white">{MODES.find((m) => m.id === item.mode)?.label}</span>
                        <span className="rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[8px] font-black text-neon-cyan">{item.players.length}/{item.max_players}</span>
                      </div>
                      <p className="mt-1.5 truncate text-[9px] font-bold text-white/45">{item.level_title ?? 'Canción pendiente'}</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[8px] font-black uppercase tracking-widest text-white/30">{item.status === 'playing' ? 'En partida' : 'Esperando jugadores'}</span>
                        <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-neon-cyan group-hover:text-white">
                          Unirse <Icon name="chevronRight" size={10} />
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <h3 className="font-header text-lg font-black uppercase italic tracking-tight text-white">Crear sala</h3>
              <p className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-white/30">Elige visibilidad, modo y canción</p>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRoomPrivacy('public')}
                  className={`rounded-xl border p-3 text-left transition ${roomPrivacy === 'public' ? 'border-neon-cyan/60 bg-neon-cyan/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
                >
                  <span className="block font-header text-xs font-black uppercase text-white">Pública</span>
                  <span className="mt-0.5 block text-[7px] font-bold uppercase tracking-widest text-white/35">Aparece en la lista</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRoomPrivacy('private')}
                  className={`rounded-xl border p-3 text-left transition ${roomPrivacy === 'private' ? 'border-amber-300/60 bg-amber-300/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
                >
                  <span className="block font-header text-xs font-black uppercase text-white">Privada</span>
                  <span className="mt-0.5 block text-[7px] font-bold uppercase tracking-widest text-white/35">Solo con código</span>
                </button>
              </div>

              <div className="mt-3 grid gap-2">
                {MODES.map((item) => (
                  <button key={item.id} type="button" onClick={() => setMode(item.id)} className={`rounded-xl border p-2.5 text-left transition ${mode === item.id ? 'border-neon-cyan/60 bg-neon-cyan/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}>
                    <span className="block font-header text-sm font-black text-white">{item.label}</span>
                    <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-widest text-white/35">{item.players} jugadores · {item.hint}</span>
                  </button>
                ))}
              </div>

              <label className="mt-3 block text-[8px] font-black uppercase tracking-widest text-white/40">
                Canción
                <select value={selected ? (selected.kind === 'static' ? `static:${selected.trackId}` : `custom:${selected.id}`) : ''} onChange={(event) => {
                  const [kind, id] = event.target.value.split(':');
                  const choice = songs.find((song) => (kind === 'static' && song.kind === 'static' && song.trackId === id) || (kind === 'custom' && song.kind === 'custom' && song.id === id));
                  if (choice) setSelected(choice);
                }} className="mt-1 w-full min-w-0 rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-xs text-white outline-none focus:border-neon-cyan/60">
                  {songs.map((song) => <option key={song.kind === 'static' ? `s:${song.trackId}` : `c:${song.id}`} value={song.kind === 'static' ? `static:${song.trackId}` : `custom:${song.id}`}>{song.title} · {song.subtitle}</option>)}
                </select>
              </label>

              <button type="button" disabled={busy || !userId || !selected} onClick={() => void createRoom()} className="mt-3 w-full rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20 disabled:opacity-40">
                {busy ? 'Creando…' : roomPrivacy === 'private' ? 'Crear sala privada' : 'Crear sala pública'}
              </button>
              {!userId && <p className="mt-2 text-[10px] font-bold text-amber-300">Inicia sesión para crear o unirte a salas.</p>}
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4 text-[9px] leading-relaxed text-white/40">
              <p className="mb-1.5 font-black uppercase tracking-widest text-white/60">Cómo funciona</p>
              1. Entra a una sala pública, usa un código privado o crea la tuya.<br />
              2. Comparte el código si es privada.<br />
              3. Todos marcan listo y el host inicia.<br />
              Los modos de equipo requieren la sala completa: 2 para 1v1, 4 para dúos y 6 para tríos.
            </div>
          </div>
        </div>
        {error && <p className="mt-3 rounded-xl border border-red-400/25 bg-red-400/10 px-3 py-2 text-[10px] font-bold text-red-300">{error}</p>}
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => void action({ action: 'leave' })} className="flex items-center gap-2 rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-red-300/70">
          <Icon name="chevronRight" size={13} className="rotate-180" /> Salir de la sala
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full border px-3 py-1 text-[8px] font-black uppercase tracking-widest ${room.is_private ? 'border-amber-300/40 bg-amber-300/10 text-amber-200' : 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300'}`}>
            {room.is_private ? 'Privada · solo con código' : 'Pública'}
          </span>
          <button
            type="button"
            onClick={() => { void navigator.clipboard?.writeText(room.code).then(() => toast('Código copiado.', 'success')).catch(() => undefined); }}
            title="Copiar código de sala"
            className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:border-neon-cyan/50 hover:text-neon-cyan"
          >
            Código {room.code} · copiar
          </button>
          <span className="rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-neon-cyan">{modeLabel}</span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-widest text-white/35">Canción</p>
              <p className="font-header text-lg font-black text-white">{selectedSong?.title ?? 'Sin canción'}</p>
              <p className="text-[9px] text-white/35">{selectedSong?.subtitle ?? 'El host debe elegir una'}</p>
            </div>
            {isHost && room.status === 'waiting' && (
              <select value={selectedSong ? (selectedSong.kind === 'static' ? `static:${selectedSong.trackId}` : `custom:${selectedSong.id}`) : ''} onChange={(event) => {
                const [kind, id] = event.target.value.split(':');
                const choice = songs.find((song) => (kind === 'static' && song.kind === 'static' && song.trackId === id) || (kind === 'custom' && song.kind === 'custom' && song.id === id));
                if (!choice) return;
                void action({ action: 'level', ...(choice.kind === 'static' ? { track_id: choice.trackId } : { level_id: choice.id }), level_title: choice.title });
              }} className="max-w-[15rem] rounded-xl border border-white/10 bg-black/50 px-2 py-2 text-[9px] text-white outline-none">
                {songs.map((song) => <option key={song.kind === 'static' ? `s:${song.trackId}` : `c:${song.id}`} value={song.kind === 'static' ? `static:${song.trackId}` : `custom:${song.id}`}>{song.title}</option>)}
              </select>
            )}
          </div>

          <div className="mt-3">
            <RoomBadgeLineup players={room.players} currentUserId={userId} />
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {room.players.map((player) => (
              <div key={player.user_id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-white/5 text-[10px] font-black text-white/60">{player.profile?.display_name?.charAt(0) || player.profile?.username?.charAt(0) || '?'}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[10px] font-bold text-white">{player.profile?.display_name || player.profile?.username || player.user_id.slice(0, 8)}</p>
                  <p className="text-[8px] font-black uppercase tracking-widest text-white/30">{room.mode === '1v1' ? (player.user_id === room.host_id ? 'HOST' : 'RIVAL') : `EQUIPO ${player.team + 1}`}{player.user_id === userId ? ' · TÚ' : ''}{room.status !== 'waiting' ? ` · ${Number(player.score ?? 0).toLocaleString('es-VE')} PTS` : ''}</p>
                </div>
                <span className={`text-[8px] font-black uppercase tracking-widest ${player.ready ? 'text-emerald-300' : 'text-white/25'}`}>{player.ready ? 'LISTO' : 'ESPERA'}</span>
              </div>
            ))}
            {Array.from({ length: Math.max(0, room.max_players - room.players.length) }).map((_, index) => (
              <div key={`empty-${index}`} className="flex min-h-14 items-center justify-center rounded-xl border border-dashed border-white/10 text-[8px] font-black uppercase tracking-widest text-white/20">Esperando jugador</div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {me && room.status === 'waiting' && (
              <button type="button" disabled={busy} onClick={() => void action({ action: 'ready', ready: !me.ready })} className={`rounded-xl border px-4 py-2 text-[9px] font-black uppercase tracking-widest ${me.ready ? 'border-amber-400/40 bg-amber-400/10 text-amber-300' : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'}`}>
                {me.ready ? 'Quitar listo' : 'Estoy listo'}
              </button>
            )}
            {isHost && room.status === 'waiting' && (
              <button type="button" disabled={busy || !allReady} onClick={() => void action({ action: 'start' })} className="rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan disabled:opacity-35">
                Iniciar partida {allReady ? '' : `(${room.players.filter((p) => p.ready).length}/${room.max_players} listos)`}
              </button>
            )}
            {room.status === 'playing' && <span className="text-[9px] font-black uppercase tracking-widest text-emerald-300">{starting || startedRef.current !== room.id ? 'Iniciando partida…' : 'Partida en curso…'}</span>}
            {room.status === 'finished' && <span className="text-[9px] font-black uppercase tracking-widest text-amber-300">Resultados de la sala listos</span>}
          </div>
          {error && <p className="mt-2 text-[10px] text-red-300">{error}</p>}
        </div>

        <div className="flex min-h-[26rem] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#080b12]/95 shadow-[0_0_40px_-24px_rgba(103,232,249,0.4)]">
          <div className="border-b border-white/10 bg-white/[0.02] p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex -space-x-2">
                {room.players.slice(0, 4).map((player) => {
                  const p = player.profile;
                  const label = p?.display_name || p?.username || '?';
                  return p?.avatar_url ? (
                    <ProfileAvatar key={player.user_id} src={p.avatar_url} alt={label} className="h-7 w-7 rounded-full border-2 border-[#080b12] object-cover" />
                  ) : (
                    <span key={player.user_id} className="grid h-7 w-7 place-items-center rounded-full border-2 border-[#080b12] bg-white/10 text-[9px] font-black text-white/70">{label.charAt(0).toUpperCase()}</span>
                  );
                })}
                {Array.from({ length: Math.max(0, room.max_players - room.players.length) }).slice(0, 4).map((_, index) => (
                  <span key={`ghost-${index}`} className="grid h-7 w-7 place-items-center rounded-full border-2 border-dashed border-white/15 bg-[#080b12] text-[10px] font-black text-white/25">+</span>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-black text-white">
                  {chatTab === 'global' ? 'Chat global' : `Sala ${room.code}`}
                </p>
                <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/35">
                  {chatTab === 'global'
                    ? 'Canal público del ecosistema'
                    : `Grupo de ${room.players.length}/${room.max_players} jugadores · chat temporal`}
                </p>
              </div>
              <div className="flex gap-1 rounded-lg border border-white/10 bg-black/40 p-0.5">
                <button type="button" onClick={() => setChatTab('match')} className={`rounded-md px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${chatTab === 'match' ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-white/35 hover:text-white/60'}`}>Sala</button>
                <button type="button" onClick={() => setChatTab('global')} className={`rounded-md px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${chatTab === 'global' ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-white/35 hover:text-white/60'}`}>Global</button>
              </div>
            </div>
            {chatTab === 'match' && (
              <p className="mt-2 rounded-lg border border-amber-400/15 bg-amber-400/[0.05] px-2 py-1.5 text-[7px] font-bold uppercase tracking-widest text-amber-200/60">
                Chat temporal de la sala · se elimina al cerrar la sala · Automod supervisa y archiva mensajes para moderación
              </p>
            )}
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
            {[...placeholderMessages, ...(chatTab === 'match' ? messages : globalMessages ?? [])].map((message, index, list) => {
              const mine = Boolean(userId && message.sender_id === userId);
              const isSystem = message.message_type === 'system' || !message.sender_id;
              const previous = list[index - 1];
              const previousTs = previous ? Date.parse(previous.created_at) : 0;
              const currentTs = Date.parse(message.created_at);
              const showDay = !previous || new Date(previous.created_at).toDateString() !== new Date(message.created_at).toDateString();
              const dayText = new Date(message.created_at).toLocaleDateString('es-VE', { day: '2-digit', month: 'short' });
              const timeText = new Date(message.created_at).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });
              const showTimeGap = Boolean(previous) && !showDay && Number.isFinite(currentTs) && Number.isFinite(previousTs) && currentTs - previousTs > 10 * 60_000;
              const staff = Boolean(message.sender?.is_staff);
              const username = message.sender?.username || null;
              const author = message.sender?.display_name || message.sender?.username || (isSystem ? 'Sistema' : 'Jugador');
              const avatar = message.sender?.avatar_url ? (
                <ProfileAvatar src={message.sender.avatar_url} alt={author} className="h-7 w-7 rounded-full object-cover text-white/60" />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[9px] font-black text-white/60">{author.charAt(0).toUpperCase()}</span>
              );
              return (
                <div key={`${message.id}-${index}`}>
                  {showDay && (
                    <div className="flex items-center gap-2 py-1.5">
                      <span className="h-px flex-1 bg-white/[0.07]" />
                      <span className="rounded-full border border-white/10 bg-white/[0.03] px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/35">{dayText}</span>
                      <span className="h-px flex-1 bg-white/[0.07]" />
                    </div>
                  )}
                  {showTimeGap && (
                    <div className="flex items-center gap-2 py-1">
                      <span className="h-px flex-1 bg-white/[0.05]" />
                      <span className="text-[7px] font-bold uppercase tracking-widest text-white/20">{timeText}</span>
                      <span className="h-px flex-1 bg-white/[0.05]" />
                    </div>
                  )}
                  {isSystem ? (
                    <div className="my-1 flex justify-center px-2">
                      <span className="max-w-[92%] rounded-full border border-orange-400/25 bg-orange-400/[0.07] px-3 py-1 text-center text-[8px] font-bold uppercase tracking-widest text-orange-200/80">
                        {message.content}
                      </span>
                    </div>
                  ) : (
                    <div className={`flex items-end gap-1.5 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {!mine && (username ? (
                        <Link href={`/profile/@${encodeURIComponent(username)}`} className="shrink-0" title={`Ver perfil de ${author}`}>{avatar}</Link>
                      ) : <span className="shrink-0">{avatar}</span>)}
                      <div
                        className={`max-w-[86%] rounded-2xl px-3 py-2 text-[10px] leading-relaxed ${staff ? '' : mine ? 'bg-neon-cyan/[0.14] text-white' : 'bg-white/[0.06] text-white/85'}`}
                        style={staff ? { background: 'rgba(16,185,129,0.12)', border: '1px solid rgba(16,185,129,0.35)' } : undefined}
                      >
                        {!mine && (
                          <p className="mb-0.5 flex items-center gap-1 text-[7px] font-black uppercase tracking-widest">
                            {username ? (
                              <Link href={`/profile/@${encodeURIComponent(username)}`} className="hover:underline" style={{ color: staff ? '#34d399' : '#67e8f9' }}>{author}</Link>
                            ) : (
                              <span style={{ color: staff ? '#34d399' : '#67e8f9' }}>{author}</span>
                            )}
                            {staff && <span className="inline-flex items-center gap-0.5 rounded border border-emerald-400/40 bg-emerald-400/10 px-1 text-[6px] text-emerald-300"><Icon name="security" size={6} /> STAFF</span>}
                            {message.placeholder && <span className="text-[6px] text-amber-300">BOT</span>}
                          </p>
                        )}
                        <p className="whitespace-pre-wrap break-words">{message.content}</p>
                        <div className="mt-0.5 flex items-center justify-end gap-1 text-[6px] font-bold uppercase tracking-widest text-white/25">
                          <span>{timeText}</span>
                          {mine && <span>· Tú</span>}
                        </div>
                      </div>
                      {mine && <span className="shrink-0" title="Tú">{avatar}</span>}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          <div className="border-t border-white/10 p-2">
            <div className="flex items-end gap-1.5">
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendChat(); } }}
                rows={1}
                maxLength={1000}
                placeholder={chatTab === 'global' ? 'Mensaje para el chat global…' : `Mensaje para el grupo (${room.players.length}/${room.max_players})…`}
                className="min-h-[2.25rem] min-w-0 flex-1 resize-none rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[10px] text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/50"
              />
              <button type="button" onClick={() => void sendChat()} disabled={!draft.trim()} className="inline-flex items-center gap-1 rounded-xl bg-neon-cyan px-3 py-2.5 text-[8px] font-black uppercase tracking-widest text-black disabled:opacity-40"><Icon name="paper-plane" size={10} /> Enviar</button>
            </div>
            {chatTab === 'match' && <p className="mt-1.5 px-1 text-[7px] font-bold uppercase tracking-widest text-white/20">Mensajes temporales · se archivan para moderación al cerrarse la sala</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
