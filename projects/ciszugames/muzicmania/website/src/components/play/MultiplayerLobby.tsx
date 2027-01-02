'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Icon, ProfileAvatar, useDebugMode, useToast } from '@ciszu/ui';
import RoomBadgeLineup from './RoomBadgeLineup';
import SadFaceIcon from './AlbumFallbackIcon';
import { PromptDialog, StudioSelect, type StudioOption } from '@/components/shared/StudioControls';
import RankedProgressModal, { RankedEmblemBadge, fetchRankedOverview, type RankedOverview } from '@/components/ranked/RankedProgressModal';
import { RANKED_FORMATS, formatForMode } from '@/lib/ranked/rankedSystem';
import { supabase } from '@/config/supabase';
import { TRACKS_DATA } from '@/data/tracks';
import { trackCover } from '@/utils/musicAssets';
import { UNDECLARED_ALBUM, UNDECLARED_UPLOADER, isUndeclaredAlbumName, resolveUploaderName } from '@/lib/levels/levelMeta';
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

type Mode = string;
type SongOrigin = 'official' | 'community';
interface SongChoice {
  kind: 'static' | 'custom';
  trackId?: string;
  id?: string;
  title: string;
  subtitle: string;
  artist?: string;
  cover?: string | null;
  album?: string;
  difficulty?: string;
  bpm?: number;
  durationSec?: number;
  plays?: number;
  origin: SongOrigin;
}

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
  ranked?: boolean;
  style?: string;
  room_rules?: Record<string, unknown> | null;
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

const MODES: { id: Mode; label: string; players: number; hint: string; icon: string; accent: string; style: string }[] = RANKED_FORMATS.map((format) => ({
  id: format.id,
  label: format.label,
  players: format.players,
  hint: format.hint,
  icon: format.icon,
  accent: format.style === 'team' ? 'text-neon-purple' : format.style === 'ffa' ? 'text-amber-300' : 'text-neon-cyan',
  style: format.style,
}));

const DIFFICULTY_LABEL: Record<string, string> = { Easy: 'Fácil', Normal: 'Normal', Hard: 'Difícil', Convert: 'Muy difícil', Expert: 'Experto', Unclassified: 'Sin clasificar' };

function songKey(song: SongChoice): string {
  return song.kind === 'static' ? `static:${song.trackId}` : `custom:${song.id}`;
}

function songOf(room: Room): SongChoice | null {
  if (room.level_id) {
    return {
      kind: 'custom', id: room.level_id, title: room.level_title ?? 'Nivel online',
      subtitle: 'Nivel de la comunidad', origin: 'community',
    };
  }
  if (room.track_id) {
    const track = TRACKS_DATA.find((item) => item.id === room.track_id);
    return track ? {
      kind: 'static', trackId: track.id, title: track.name, subtitle: track.artist, artist: track.artist, origin: 'official',
      cover: track.cover_url || trackCover(track.id), album: track.album, difficulty: track.difficulty, bpm: track.bpm, durationSec: track.duration_sec,
    } : null;
  }
  return null;
}

function enrichSong(song: SongChoice | null, songs: SongChoice[]): SongChoice | null {
  if (!song) return null;
  const found = songs.find((item) => songKey(item) === songKey(song));
  return found ? { ...song, ...found, title: found.title || song.title } : song;
}

function formatSongDuration(seconds?: number): string {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return 'Duración sin declarar';
  return `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;
}

function SongCover({ song, size = 'h-14 w-14' }: { song: SongChoice; size?: string }) {
  const [failed, setFailed] = useState(false);
  const cover = song.cover || (song.kind === 'static' && song.trackId ? trackCover(song.trackId) : '');
  const undeclared = isUndeclaredAlbumName(song.album);
  return (
    <span className={`relative block ${size} shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04]`}>
      {cover && !failed ? (
        <img src={cover} alt="" className="h-full w-full object-cover" onError={() => setFailed(true)} />
      ) : undeclared ? (
        <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/10 via-black to-neon-pink/10 text-rose-300/70">
          <SadFaceIcon size={20} />
        </span>
      ) : (
        <span className="flex h-full w-full items-center justify-center text-white/25">
          <Icon name="music" size={18} />
        </span>
      )}
    </span>
  );
}

export default function MultiplayerLobby({
  userId,
  onPlay,
  onBack,
  onStageLoader,
  initialRoomId = null,
}: {
  userId: string | null;
  initialRoomId?: string | null;
  onPlay: (payload: { level?: CustomLevelDetail; trackId?: string; roomId: string }) => boolean;
  onBack: () => void;
  onStageLoader?: <T>(title: string, subtitle: string, task: () => Promise<T>, accent?: string, variant?: 'stage' | 'mode' | 'room' | 'game' | 'results') => Promise<T>;
}) {
  const runStage = <T,>(title: string, subtitle: string, task: () => Promise<T>) => (
    onStageLoader ? onStageLoader(title, subtitle, task, '#ff33cc', 'room') : task()
  );
  const [rooms, setRooms] = useState<Room[]>([]);
  const [room, setRoom] = useState<Room | null>(null);
  const [mode, setMode] = useState<Mode>('1v1');
  const [queueType, setQueueType] = useState<'casual' | 'ranked'>('casual');
  const [rankedOpen, setRankedOpen] = useState(false);
  const [rankedOverview, setRankedOverview] = useState<RankedOverview | null>(null);
  const [autoMatching, setAutoMatching] = useState(false);
  const [albumMode, setAlbumMode] = useState(false);
  const [songs, setSongs] = useState<SongChoice[]>([]);
  const [songsLoading, setSongsLoading] = useState(true);
  const [selected, setSelected] = useState<SongChoice | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [roomPrivacy, setRoomPrivacy] = useState<'public' | 'private'>('public');
  const [privateCode, setPrivateCode] = useState('');
  const [codePromptOpen, setCodePromptOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const { toast } = useToast();
  const [chatTab, setChatTab] = useState<'match' | 'global'>('match');
  const [globalMessages, setGlobalMessages] = useState<ChatMessage[]>([]);

  // Stage de selección de canción
  const [songPickerOpen, setSongPickerOpen] = useState(false);
  const [songQuery, setSongQuery] = useState('');
  const [songOrigin, setSongOrigin] = useState<'all' | SongOrigin>('all');
  const [songDifficulty, setSongDifficulty] = useState('all');
  const [songAlbum, setSongAlbum] = useState('all');
  const [songSelectBusy, setSongSelectBusy] = useState<string | null>(null);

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

  useEffect(() => {
    if (!userId) { setRankedOverview(null); return; }
    let alive = true;
    fetchRankedOverview().then((data) => { if (alive) setRankedOverview(data); }).catch(() => undefined);
    return () => { alive = false; };
  }, [userId]);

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
    if (!initialRoomId || !userId) return;
    let alive = true;
    void (async () => {
      const result = await loadRoom(initialRoomId);
      if (!alive) return;
      if (result.room) setRoom(result.room);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [initialRoomId, userId, loadRoom]);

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
    if (!userId) { setSongsLoading(false); return; }
    let alive = true;
    setSongsLoading(true);
    Promise.all([
      apiFetch('/api/levels?scope=public', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { levels: [] })).catch(() => ({ levels: [] })),
      apiFetch('/api/levels?scope=official', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : { levels: [] })).catch(() => ({ levels: [] })),
    ]).then(([publicData, officialData]) => {
      if (!alive) return;
      const publicRows = Array.isArray((publicData as { levels?: CustomLevelSummary[] }).levels)
        ? (publicData as { levels: CustomLevelSummary[] }).levels
        : [];
      const officialRaw = (officialData as { levels?: CustomLevelSummary[] | Record<string, CustomLevelSummary> }).levels;
      const officialRows = Array.isArray(officialRaw) ? officialRaw : (officialRaw ? Object.values(officialRaw) : []);
      const mapCustom = (level: CustomLevelSummary, origin: SongOrigin): SongChoice => {
        const base = level.track_id ? TRACKS_DATA.find((item) => item.id === level.track_id) : undefined;
        const uploader = resolveUploaderName(level, UNDECLARED_UPLOADER);
        const author = level.official ? 'MuzicMania' : (level.author || uploader);
        const cover = level.cover_url || level.album?.cover_url || (base ? (base.cover_url || trackCover(base.id)) : '');
        return {
          kind: 'custom',
          id: level.id,
          title: level.title,
          subtitle: `${author} · ${DIFFICULTY_LABEL[level.difficulty] ?? level.difficulty ?? 'Sin declarar'}`,
          artist: author,
          cover: cover || null,
          album: level.album?.name || UNDECLARED_ALBUM,
          difficulty: level.difficulty,
          bpm: Number(level.bpm) || base?.bpm,
          durationSec: Number(level.duration_sec) > 0 ? Number(level.duration_sec) : base?.duration_sec,
          plays: Number(level.plays ?? 0),
          origin: level.official ? 'official' : origin,
        };
      };
      const custom = publicRows.map((level) => mapCustom(level, 'community'));
      const official = officialRows.map((level) => mapCustom(level, 'official'));
      const staticSongs: SongChoice[] = TRACKS_DATA.map((track) => ({
        kind: 'static',
        trackId: track.id,
        title: track.name,
        subtitle: `${track.artist} · ${DIFFICULTY_LABEL[track.difficulty] ?? track.difficulty}`,
        artist: track.artist,
        cover: track.cover_url || trackCover(track.id),
        album: track.album,
        difficulty: track.difficulty,
        bpm: track.bpm,
        durationSec: track.duration_sec,
        plays: track.plays,
        origin: 'official',
      }));
      const unique = [...official, ...staticSongs, ...custom].filter((song, index, list) => list.findIndex((item) => songKey(item) === songKey(song)) === index);
      setSongs(unique);
      setSelected((current) => (current ? (unique.find((item) => songKey(item) === songKey(current)) ?? current) : unique[0] ?? null));
    }).finally(() => { if (alive) setSongsLoading(false); });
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
      const loadLevel = async () => {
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
        return level;
      };
      const level = onStageLoader
        ? await onStageLoader('Iniciando partida', `${song.title} · cargando nivel de la sala…`, loadLevel, '#ff33cc', 'game')
        : await loadLevel();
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

  const createRoom = async (songOverride?: SongChoice) => {
    if (!userId) { setError('Inicia sesión para jugar online.'); return; }
    const song = songOverride ?? selected;
    if (!song) { setError('Selecciona una canción.'); return; }
    if (queueType === 'ranked' && rankedOverview?.sanction?.blocked) {
      setError(rankedOverview.sanction.permanent ? 'Estás baneado permanentemente del modo ranked.' : `Ranked bloqueado: ${rankedOverview.sanction.reason || 'sanción activa'}.`);
      return;
    }
    const albumName = song.album?.trim() || UNDECLARED_ALBUM;
    const albumSongs = [song, ...songs.filter((entry) => songKey(entry) !== songKey(song) && (entry.album?.trim() || UNDECLARED_ALBUM) === albumName)];
    if (albumMode && albumSongs.length < 2) {
      setError('El modo álbum necesita al menos 2 canciones del mismo álbum. Repetición y tracks no únicos están bloqueados en multijugador.');
      return;
    }
    setBusy(true);
    setError('');
    const task = async () => {
      try {
        const response = await apiFetch('/api/multiplayer/rooms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            ranked: queueType === 'ranked',
            rules: {
              queue: queueType,
              ...(albumMode ? {
                album_mode: true,
                album: {
                  name: albumName,
                  index: 0,
                  tracks: albumSongs.map((entry) => ({
                    kind: entry.kind,
                    ...(entry.kind === 'static' ? { trackId: entry.trackId } : { id: entry.id }),
                    title: entry.title,
                    cover: entry.cover ?? null,
                  })),
                  votes: { [userId]: true },
                },
              } : {}),
            },
            is_private: roomPrivacy === 'private',
            ...(roomPrivacy === 'private' && privateCode ? { code: privateCode } : {}),
            ...(song.kind === 'static' ? { track_id: song.trackId, level_title: song.title } : { level_id: song.id, level_title: song.title }),
          }),
        });
        const data = (await response.json().catch(() => ({}))) as { room?: Room; error?: string; room_id?: string; message?: string };
        if (!response.ok) {
          if (data.room_id) { const { room: next } = await loadRoom(data.room_id); if (next) setRoom(next); return; }
          if (data.error === 'code_taken') {
            setCodePromptOpen(true);
            throw new Error('Ese código ya está en uso. Elige otro diferente.');
          }
          throw new Error(data.message ?? data.error ?? 'No se pudo crear la sala.');
        }
        if (data.room) setRoom(data.room);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Error al crear la sala.');
      } finally {
        setBusy(false);
      }
    };
    await runStage('Creando sala', `Preparando lobby ${formatForMode(mode).label} · ${queueType === 'ranked' ? 'Ranked' : 'Casual'}…`, task);
  };

  const autoMatch = async () => {
    if (!userId || busy || autoMatching) return;
    setAutoMatching(true);
    setError('');
    try {
      const wantedRanked = queueType === 'ranked';
      const wantedFormat = formatForMode(mode).id;
      const candidates = rooms.filter((item) =>
        item.status === 'waiting'
        && item.players.length < item.max_players
        && Boolean(item.ranked) === wantedRanked
        && formatForMode(item.mode).id === wantedFormat,
      ).sort((a, b) => b.players.length - a.players.length);
      if (candidates.length > 0) {
        await joinWithCode(candidates[0].code);
        return;
      }
      const fallbackSong = selected ?? songs[0] ?? null;
      if (!fallbackSong) {
        setError('No hay canciones disponibles para la partida automática.');
        return;
      }
      if (!selected) setSelected(fallbackSong);
      await createRoom(fallbackSong);
    } finally {
      setAutoMatching(false);
    }
  };

  const joinWithCode = async (rawCode: string) => {
    if (!userId) { setError('Inicia sesión para unirte a una sala.'); return; }
    const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) { setError('Escribe un código de sala válido.'); return; }
    setBusy(true);
    setError('');
    const task = async () => {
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
    await runStage('Uniéndote a la sala', `Código ${code} · conectando con el lobby…`, task);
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
      const data = (await response.json().catch(() => ({}))) as { room?: Room; error?: string; message?: string; closed?: boolean; left?: boolean };
      if (!response.ok) {
        if (response.status === 404 || data.error === 'not_in_room' || data.error === 'not_found') {
          setRoom(null);
          setError('La sala se cerró o ya no estás en ella.');
          await loadRooms();
          return;
        }
        throw new Error((data as { message?: string }).message ?? data.error ?? 'No se pudo actualizar la sala.');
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

  const selectedSong = room ? enrichSong(songOf(room), songs) : selected;
  const me = room?.players.find((player) => player.user_id === userId);
  const isHost = room?.host_id === userId;
  const allReady = Boolean(room && room.players.length === room.max_players && room.players.every((player) => player.ready));

  const modeMeta = useMemo(() => MODES.find((item) => item.id === formatForMode(room?.mode).id) ?? null, [room?.mode]);
  const roomFormat = useMemo(() => formatForMode(room?.mode), [room?.mode]);
  const roomRules = (room?.room_rules && typeof room.room_rules === 'object') ? room.room_rules as Record<string, any> : {};
  const roomAlbum = roomRules.album_mode === true && roomRules.album && typeof roomRules.album === 'object' ? roomRules.album as {
    name?: string;
    index?: number;
    tracks?: Array<{ kind?: string; trackId?: string; id?: string; title?: string; cover?: string | null }>;
    votes?: Record<string, boolean>;
  } : null;
  const myAlbumVote = Boolean(userId && roomAlbum?.votes?.[userId]);
  const allAlbumVotes = Boolean(room && roomAlbum && room.players.every((player) => roomAlbum.votes?.[player.user_id] === true));
  const selectedAlbumSongs = selected
    ? songs.filter((entry) => (entry.album?.trim() || UNDECLARED_ALBUM) === (selected.album?.trim() || UNDECLARED_ALBUM))
    : [];

  /* ── Stage de selección de canción ────────────────────────────────── */
  const albumOptions = useMemo<StudioOption[]>(() => {
    const names = Array.from(new Set(songs.map((song) => song.album?.trim() || UNDECLARED_ALBUM))).sort((a, b) => a.localeCompare(b));
    return [
      { value: 'all', label: 'Todos los Albumony', icon: 'stack', description: 'Sin filtrar por álbum' },
      ...names.map((name) => ({
        value: name,
        label: name,
        icon: isUndeclaredAlbumName(name) ? <SadFaceIcon size={12} /> : 'stack',
        description: isUndeclaredAlbumName(name) ? 'Sin álbum declarado' : 'Albumony',
      })),
    ];
  }, [songs]);

  const difficultyOptions = useMemo<StudioOption[]>(() => [
    { value: 'all', label: 'Todas las dificultades', icon: 'sort', description: 'Sin filtrar por dificultad' },
    ...Object.entries(DIFFICULTY_LABEL).map(([value, label]) => ({
      value,
      label,
      icon: 'star',
      description: value,
      color: value === 'Easy' ? '#34d399' : value === 'Normal' ? '#38bdf8' : value === 'Hard' ? '#f97316' : '#f43f5e',
    })),
  ], []);

  const pickerSongs = useMemo(() => {
    const q = songQuery.trim().toLowerCase();
    return songs.filter((song) => {
      if (songOrigin !== 'all' && song.origin !== songOrigin) return false;
      if (songDifficulty !== 'all' && song.difficulty !== songDifficulty) return false;
      const album = song.album?.trim() || UNDECLARED_ALBUM;
      if (songAlbum !== 'all' && album !== songAlbum) return false;
      if (!q) return true;
      return [song.title, song.subtitle, song.album, song.artist, song.difficulty, song.bpm]
        .some((value) => String(value ?? '').toLowerCase().includes(q));
    });
  }, [songs, songQuery, songOrigin, songDifficulty, songAlbum]);

  const chooseSong = async (song: SongChoice) => {
    setSongSelectBusy(songKey(song));
    try {
      if (room) {
        if (!isHost || room.status !== 'waiting') return;
        await action({
          action: 'level',
          ...(song.kind === 'static' ? { track_id: song.trackId } : { level_id: song.id }),
          level_title: song.title,
        });
      } else {
        setSelected(song);
      }
      setSongPickerOpen(false);
    } finally {
      setSongSelectBusy(null);
    }
  };

  const confirmPrivateCode = (raw: string) => {
    const clean = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    setPrivateCode(clean);
    setRoomPrivacy('private');
    setCodePromptOpen(false);
    setError('');
  };

  if (songPickerOpen) {
    return (
      <div className="w-full max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSongPickerOpen(false)}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name="chevronRight" size={13} className="rotate-180" />
            {room ? 'Volver a la sala' : 'Volver al lobby'}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-1 text-[7px] font-black uppercase tracking-widest text-neon-cyan">
            <Icon name="music" size={10} /> Stage de selección
          </span>
        </div>

        <div className="mb-4 rounded-3xl border border-white/10 bg-gradient-to-br from-neon-cyan/[0.08] via-black/60 to-neon-pink/[0.08] p-5">
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-neon-cyan/80">Multijugador · Canción</p>
          <h2 className="mt-1 font-header text-3xl font-black uppercase italic tracking-tighter text-white sm:text-4xl">Elegir canción</h2>
          <p className="mt-1 max-w-2xl text-[10px] font-bold uppercase tracking-widest text-white/40">
            Explora el catálogo oficial y los Melodevyls de la comunidad. Elige una canción para la sala y pulsa «Seleccionar».
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <label className="flex min-w-[13rem] flex-1 items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2.5 focus-within:border-neon-cyan/55">
              <Icon name="search" size={13} className="shrink-0 text-white/30" />
              <input
                value={songQuery}
                onChange={(event) => setSongQuery(event.target.value)}
                placeholder="Buscar canción, artista o Albumony…"
                className="min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-white/25"
              />
              {songQuery && <button type="button" onClick={() => setSongQuery('')} className="text-white/35 hover:text-white" aria-label="Limpiar búsqueda"><Icon name="close" size={11} /></button>}
            </label>
            <StudioSelect value={songDifficulty} onChange={setSongDifficulty} options={difficultyOptions} ariaLabel="Filtrar por dificultad" buttonClassName="flex min-w-[11rem] items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2.5 text-left text-[9px] font-black uppercase tracking-widest text-white/70 outline-none hover:border-white/25 hover:text-white" />
            <StudioSelect value={songAlbum} onChange={setSongAlbum} options={albumOptions} searchable ariaLabel="Filtrar por álbum" align="right" buttonClassName="flex min-w-[11rem] max-w-[16rem] items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2.5 text-left text-[9px] font-black uppercase tracking-widest text-white/70 outline-none hover:border-white/25 hover:text-white" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-1 rounded-xl border border-white/10 bg-black/35 p-1">
            {([
              ['all', 'TODOS', 'stack'],
              ['official', 'OFICIAL', 'shield'],
              ['community', 'COMUNIDAD', 'globe'],
            ] as Array<['all' | SongOrigin, string, string]>).map(([value, label, icon]) => (
              <button
                key={value}
                type="button"
                onClick={() => setSongOrigin(value)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                  songOrigin === value
                    ? value === 'official'
                      ? 'bg-neon-purple/20 text-neon-purple'
                      : value === 'community'
                        ? 'bg-emerald-400/15 text-emerald-300'
                        : 'bg-white/10 text-white'
                    : 'text-white/35 hover:text-white'
                }`}
              >
                <Icon name={icon} size={12} /> {label}
              </button>
            ))}
            <span className="ml-auto px-2 text-[8px] font-black uppercase tracking-widest text-white/30">{pickerSongs.length} canciones</span>
          </div>
        </div>

        {songsLoading ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((item) => <div key={item} className="h-32 animate-pulse rounded-2xl border border-white/10 bg-white/[0.04]" />)}
          </div>
        ) : pickerSongs.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-white/10 bg-white/[0.02] p-10 text-center">
            <Icon name="music" size={28} className="mx-auto mb-3 text-white/20" />
            <p className="text-sm font-bold text-white/55">No hay canciones que coincidan con los filtros.</p>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {pickerSongs.map((song) => {
              const key = songKey(song);
              const isCurrent = selectedSong ? songKey(selectedSong) === key : false;
              const albumName = song.album?.trim() || UNDECLARED_ALBUM;
              const undeclared = isUndeclaredAlbumName(albumName);
              return (
                <article
                  key={key}
                  className={`rounded-2xl border p-3 transition ${isCurrent ? 'border-neon-cyan/50 bg-neon-cyan/[0.06]' : 'border-white/10 bg-black/40 hover:border-white/25'}`}
                >
                  <div className="flex gap-3">
                    <SongCover song={song} size="h-16 w-16" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate font-header text-sm font-black uppercase text-white">{song.title}</h3>
                          <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/40">{song.subtitle}</p>
                        </div>
                        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[6px] font-black uppercase tracking-widest ${song.origin === 'official' ? 'border-neon-purple/30 bg-neon-purple/10 text-neon-purple' : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'}`}>
                          {song.origin === 'official' ? 'OFICIAL' : 'COMUNIDAD'}
                        </span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        <span className={`inline-flex min-w-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-widest ${undeclared ? 'border-rose-400/25 bg-rose-400/[0.05] text-rose-200/85' : 'border-white/10 bg-black/35 text-white/55'}`}>
                          {undeclared ? <SadFaceIcon size={9} /> : <Icon name="stack" size={9} />}
                          <span className="truncate normal-case tracking-normal">{undeclared ? 'Álbum no declarado' : albumName}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/35 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-widest text-white/55">
                          <Icon name="star" size={9} /> {song.difficulty ? (DIFFICULTY_LABEL[song.difficulty] ?? song.difficulty) : 'Sin declarar'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/35 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-widest text-white/55">
                          <Icon name="timer" size={9} /> {song.bpm ? `${song.bpm} BPM` : 'BPM sin declarar'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-black/35 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-widest text-white/55">
                          <Icon name="clock" size={9} /> {formatSongDuration(song.durationSec)}
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={songSelectBusy !== null || (Boolean(room) && (!isHost || room?.status !== 'waiting'))}
                        onClick={() => void chooseSong(song)}
                        className={`mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${
                          isCurrent
                            ? 'border-neon-cyan/50 bg-neon-cyan/15 text-neon-cyan'
                            : 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20'
                        }`}
                      >
                        <Icon name={isCurrent ? 'check' : 'music'} size={11} />
                        {songSelectBusy === key ? 'Seleccionando…' : isCurrent ? 'Seleccionada · Seleccionar' : 'Seleccionar'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  if (!room) {
    return (
      <div className="w-full max-w-6xl">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:text-white">
            <Icon name="chevronRight" size={13} className="rotate-180" /> Volver al menú
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[7px] font-black uppercase tracking-widest text-emerald-300">
            <Icon name="signal" size={10} /> ONLINE · SALAS
          </span>
        </div>

        <div className="mb-4 text-center">
          <h2 className="font-header text-3xl font-black uppercase italic tracking-tighter text-white sm:text-4xl">Salas multijugador</h2>
          <p className="mx-auto mt-1 max-w-xl text-[10px] font-bold uppercase tracking-widest text-white/35">
            Elige una sala pública, entra con un código privado o crea tu propia sala.
          </p>
        </div>

        <div className="mb-4 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setQueueType('casual')}
            className={`rounded-2xl border p-3.5 text-left transition ${queueType === 'casual' ? 'border-emerald-400/55 bg-emerald-400/[0.08] shadow-[0_0_25px_-12px_rgba(52,211,153,0.8)]' : 'border-white/10 bg-black/40 hover:border-white/25'}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-header text-lg font-black uppercase italic text-white">
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-emerald-400/35 bg-emerald-400/10 text-emerald-300"><Icon name="heart" size={16} /></span>
                Casual
              </span>
              {queueType === 'casual' && <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-400/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-emerald-200"><Icon name="check" size={9} /> Seleccionado</span>}
            </div>
            <p className="mt-2 text-[8px] font-bold uppercase leading-relaxed tracking-widest text-white/40">Sin puntos ranked ni emblema evolutivo. Ganar da Beatz. Ideal para jugar con amigos.</p>
          </button>
          <button
            type="button"
            onClick={() => setQueueType('ranked')}
            className={`rounded-2xl border p-3.5 text-left transition ${queueType === 'ranked' ? 'border-fuchsia-300/60 bg-fuchsia-400/[0.08] shadow-[0_0_25px_-12px_rgba(232,121,249,0.8)]' : 'border-white/10 bg-black/40 hover:border-white/25'}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-header text-lg font-black uppercase italic text-white">
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/10 text-fuchsia-200"><Icon name="trophy" size={16} /></span>
                Ranked
              </span>
              <div className="flex items-center gap-1.5">
                {queueType === 'ranked' && <span className="inline-flex items-center gap-1 rounded-full border border-fuchsia-300/40 bg-fuchsia-400/15 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-fuchsia-100"><Icon name="check" size={9} /> Seleccionado</span>}
                <button
                  type="button"
                  onClick={(event) => { event.stopPropagation(); setRankedOpen(true); }}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[7px] font-black uppercase tracking-widest text-white/65 transition hover:text-white"
                >
                  <Icon name="chart-bar" size={9} /> Progreso
                </button>
              </div>
            </div>
            <p className="mt-2 text-[8px] font-bold uppercase leading-relaxed tracking-widest text-white/40">
              Recompensa x2, resta copas al perder, reinicia por temporada y es sistema aparte. {rankedOverview?.isUnranked !== false ? 'Empiezas como Unranked.' : ''}
            </p>
            {rankedOverview?.sanction?.blocked && (
              <p className="mt-2 inline-flex items-center gap-1 text-[7px] font-black uppercase tracking-widest text-rose-300"><Icon name="lock" size={9} /> Ranked bloqueado temporalmente</p>
            )}
            {rankedOverview && !rankedOverview.isUnranked && rankedOverview.emblem && (
              <div className="mt-2.5">
                <RankedEmblemBadge
                  division={rankedOverview.emblem.division}
                  tier={rankedOverview.emblem.tier}
                  mode={rankedOverview.emblem.mode}
                  unranked={false}
                  size="sm"
                />
              </div>
            )}
          </button>
        </div>

        <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-[12rem] flex-1 text-[8px] font-black uppercase tracking-widest text-white/45">
                  <span className="inline-flex items-center gap-1.5"><Icon name="key" size={11} /> Entrar con código de sala</span>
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
                  className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20 disabled:opacity-40"
                >
                  <Icon name="arrow-right" size={12} /> {busy ? 'Buscando…' : 'Unirse con código'}
                </button>
              </div>
              <p className="mt-2 inline-flex items-center gap-1.5 text-[8px] font-bold uppercase tracking-widest text-white/25">
                <Icon name="lock" size={10} /> Las salas privadas solo aparecen aquí al escribir su código.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-header text-lg font-black uppercase italic tracking-tight text-white">Salas públicas</h3>
                  <p className="text-[8px] font-bold uppercase tracking-widest text-white/30">Lista visible para todos los jugadores</p>
                </div>
                <button type="button" onClick={() => void loadRooms()} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-white/10">
                  <Icon name="refresh" size={11} /> Actualizar
                </button>
              </div>
              {loading ? (
                <p className="py-8 text-center text-[9px] uppercase tracking-widest text-white/25">Cargando salas…</p>
              ) : rooms.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 py-8 text-center text-[9px] font-bold uppercase tracking-widest text-white/25">
                  No hay salas públicas abiertas. Crea la primera.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {rooms.map((item) => {
                    const itemFormat = formatForMode(item.mode);
                    const itemMode = MODES.find((m) => m.id === itemFormat.id);
                    return (
                      <button key={item.id} type="button" disabled={busy || !userId} onClick={() => void join(item)} className="group rounded-xl border border-white/10 bg-white/[0.02] p-3 text-left transition hover:border-neon-cyan/45 hover:bg-neon-cyan/[0.05] disabled:opacity-45">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-header text-sm font-black uppercase text-white">
                            <Icon name={itemMode?.icon ?? 'gamepad'} size={13} className={itemMode?.accent ?? 'text-neon-cyan'} />
                            {itemMode?.label}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/40 px-2 py-0.5 text-[8px] font-black text-neon-cyan">
                            <Icon name="users" size={9} /> {item.players.length}/{item.max_players}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[6px] font-black uppercase tracking-widest ${item.ranked ? 'border-fuchsia-300/35 bg-fuchsia-400/10 text-fuchsia-200' : 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300'}`}>
                            <Icon name={item.ranked ? 'trophy' : 'heart'} size={8} /> {item.ranked ? 'Ranked' : 'Casual'}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-black/35 px-2 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/40">
                            {itemFormat.style.toUpperCase()}
                          </span>
                        </div>
                        <p className="mt-1.5 flex items-center gap-1.5 truncate text-[9px] font-bold text-white/45">
                          <Icon name="music" size={10} /> {item.level_title ?? 'Canción pendiente'}
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-white/30">
                            <Icon name={item.status === 'playing' ? 'play' : 'clock'} size={9} /> {item.status === 'playing' ? 'En partida' : 'Esperando jugadores'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest text-neon-cyan group-hover:text-white">
                            Unirse <Icon name="chevronRight" size={10} />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
              <h3 className="inline-flex items-center gap-1.5 font-header text-lg font-black uppercase italic tracking-tight text-white">
                <Icon name="add" size={15} /> Crear sala
              </h3>
              <p className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-white/30">Elige visibilidad, modo y canción · cola {queueType === 'ranked' ? 'Ranked' : 'Casual'}</p>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRoomPrivacy('public')}
                  className={`rounded-xl border p-3 text-left transition ${roomPrivacy === 'public' ? 'border-neon-cyan/60 bg-neon-cyan/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
                >
                  <span className="flex items-center gap-1.5 font-header text-xs font-black uppercase text-white"><Icon name="globe" size={13} className="text-neon-cyan" /> Pública</span>
                  <span className="mt-0.5 block text-[7px] font-bold uppercase tracking-widest text-white/35">Aparece en la lista</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodePromptOpen(true);
                    setError('');
                  }}
                  className={`rounded-xl border p-3 text-left transition ${roomPrivacy === 'private' ? 'border-amber-300/60 bg-amber-300/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
                >
                  <span className="flex items-center gap-1.5 font-header text-xs font-black uppercase text-white"><Icon name="lock" size={13} className="text-amber-300" /> Privada</span>
                  <span className="mt-0.5 block text-[7px] font-bold uppercase tracking-widest text-white/35">
                    {roomPrivacy === 'private' && privateCode ? `Código: ${privateCode}` : 'Solo con código · pulsa para definirlo'}
                  </span>
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {MODES.map((item) => (
                  <button key={item.id} type="button" onClick={() => setMode(item.id)} className={`rounded-xl border p-2.5 text-left transition ${mode === item.id ? 'border-neon-cyan/60 bg-neon-cyan/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}>
                    <span className="flex items-center gap-1.5 font-header text-sm font-black uppercase text-white">
                      <Icon name={item.icon} size={14} className={item.accent} /> {item.label}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-white/35">
                      <Icon name="users" size={9} /> {item.players} jugadores · {item.hint}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.02] p-2.5">
                <p className="mb-1.5 inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/45">
                  <Icon name="music" size={11} /> Canción
                </p>
                {selected ? (
                  <div className="flex items-center gap-2.5">
                    <SongCover song={selected} size="h-12 w-12" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-header text-xs font-black uppercase text-white">{selected.title}</p>
                      <p className="truncate text-[8px] font-bold uppercase tracking-widest text-white/40">{selected.album || UNDECLARED_ALBUM} · {selected.difficulty || 'Sin declarar'}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-[9px] font-bold uppercase tracking-widest text-white/30">Sin canción seleccionada</p>
                )}
                <button
                  type="button"
                  onClick={() => setSongPickerOpen(true)}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-neon-purple/40 bg-neon-purple/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-neon-purple transition hover:bg-neon-purple/20"
                >
                  <Icon name="music" size={12} /> {selected ? 'Cambiar canción' : 'Elegir canción'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAlbumMode((value) => !value)}
                className={`mt-3 flex w-full items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition ${albumMode ? 'border-fuchsia-300/55 bg-fuchsia-400/10' : 'border-white/10 bg-white/[0.02] hover:border-white/25'}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg border ${albumMode ? 'border-fuchsia-300/45 bg-fuchsia-400/15 text-fuchsia-100' : 'border-white/10 bg-black/30 text-white/40'}`}><Icon name="stack" size={14} /></span>
                  <span className="min-w-0">
                    <span className="block text-[8px] font-black uppercase tracking-widest text-white/75">Modo álbum {albumMode ? '· activo' : ''}</span>
                    <span className="block text-[7px] font-bold uppercase tracking-widest text-white/35">
                      {albumMode ? `${selected ? selectedAlbumSongs.length : 0} tracks en orden · todos deben aceptar · sin repetición ni tracks no únicos` : 'Jugar todos los tracks del álbum si todos aceptan'}
                    </span>
                  </span>
                </span>
                <span className={`relative h-4 w-7 shrink-0 rounded-full border transition ${albumMode ? 'border-fuchsia-300/60 bg-fuchsia-400/60' : 'border-white/15 bg-white/10'}`}>
                  <span className={`absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-white transition-all ${albumMode ? 'left-3.5' : 'left-0.5'}`} />
                </span>
              </button>

              <button
                type="button"
                disabled={busy || !userId || !selected || (queueType === 'ranked' && rankedOverview?.sanction?.blocked === true)}
                onClick={() => void createRoom()}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-emerald-300 transition hover:bg-emerald-400/20 disabled:opacity-40"
              >
                <Icon name={roomPrivacy === 'private' ? 'lock' : queueType === 'ranked' ? 'trophy' : 'globe'} size={12} />
                {busy ? 'Creando…' : `${queueType === 'ranked' ? 'Crear sala ranked' : 'Crear sala casual'} · ${formatForMode(mode).label}${roomPrivacy === 'private' ? ` privada${privateCode ? ` · ${privateCode}` : ''}` : ' pública'}`}
              </button>
              <button
                type="button"
                disabled={busy || autoMatching || !userId}
                onClick={() => void autoMatch()}
                title="Busca la mejor sala disponible según tu conexión y modo; si no hay, crea una"
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20 disabled:opacity-40"
              >
                <Icon name="bolt" size={12} /> {autoMatching ? 'Buscando mejor conexión…' : `Jugada automática · ${queueType === 'ranked' ? 'ranked' : 'casual'}`}
              </button>
              {!userId && <p className="mt-2 text-[10px] font-bold text-amber-300">Inicia sesión para crear o unirte a salas.</p>}
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/40 p-4 text-[9px] leading-relaxed text-white/40">
              <p className="mb-1.5 inline-flex items-center gap-1.5 font-black uppercase tracking-widest text-white/60"><Icon name="info" size={11} /> Cómo funciona</p>
              1. Entra a una sala pública, usa un código privado o crea la tuya.<br />
              2. Comparte el código si es privada.<br />
              3. Todos marcan listo y el host inicia.<br />
              Los modos de equipo requieren la sala completa: 2 para 1v1, 4 para dúos y 6 para tríos.
            </div>
          </div>
        </div>
        {error && <p className="mt-3 rounded-xl border border-red-400/25 bg-red-400/10 px-3 py-2 text-[10px] font-bold text-red-300">{error}</p>}
        <RankedProgressModal
          open={rankedOpen}
          onClose={() => setRankedOpen(false)}
          onOverviewChange={setRankedOverview}
        />
        <PromptDialog
          open={codePromptOpen}
          title="Código de sala privada"
          description="Elige el código que compartirás con tus amigos. Solo podrán entrar quienes lo conozcan."
          label="Código (4 a 12 letras/números)"
          initialValue={privateCode}
          placeholder="EJ. RITMO2026"
          confirmLabel="Usar este código"
          icon="lock"
          tone="amber"
          maxLength={12}
          validate={(value) => {
            const clean = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (clean.length < 4 || clean.length > 12) return 'El código debe tener entre 4 y 12 caracteres (letras y números).';
            return null;
          }}
          onCancel={() => setCodePromptOpen(false)}
          onConfirm={confirmPrivateCode}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => void action({ action: 'leave' })} className="inline-flex items-center gap-2 rounded-xl border border-red-400/20 bg-red-400/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-red-300/70">
          <Icon name="chevronRight" size={13} className="rotate-180" /> Salir de la sala
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[8px] font-black uppercase tracking-widest ${room.is_private ? 'border-amber-300/40 bg-amber-300/10 text-amber-200' : 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300'}`}>
            <Icon name={room.is_private ? 'lock' : 'globe'} size={10} />
            {room.is_private ? 'Privada · solo con código' : 'Pública'}
          </span>
          <button
            type="button"
            onClick={() => { void navigator.clipboard?.writeText(room.code).then(() => toast('Código copiado.', 'success')).catch(() => undefined); }}
            title="Copiar código de sala"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:border-neon-cyan/50 hover:text-neon-cyan"
          >
            <Icon name="copy" size={10} /> Código {room.code} · copiar
          </button>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[8px] font-black uppercase tracking-widest ${room.ranked ? 'border-fuchsia-300/40 bg-fuchsia-400/10 text-fuchsia-200' : 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300'}`}>
            <Icon name={room.ranked ? 'trophy' : 'heart'} size={10} /> {room.ranked ? 'Ranked' : 'Casual'} · {roomFormat.style.toUpperCase()}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-neon-cyan">
            <Icon name={modeMeta?.icon ?? 'gamepad'} size={10} /> {modeMeta?.label ?? ''}
          </span>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {selectedSong ? <SongCover song={selectedSong} size="h-14 w-14" /> : null}
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/35"><Icon name="music" size={10} /> Canción</p>
                <p className="truncate font-header text-lg font-black text-white">{selectedSong?.title ?? 'Sin canción'}</p>
                <p className="truncate text-[9px] text-white/35">{selectedSong?.subtitle ?? 'El host debe elegir una'}</p>
              </div>
            </div>
            {isHost && room.status === 'waiting' && (
              <button
                type="button"
                onClick={() => setSongPickerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neon-purple/40 bg-neon-purple/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-neon-purple transition hover:bg-neon-purple/20"
              >
                <Icon name="music" size={12} /> Cambiar canción
              </button>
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
                  <p className="text-[8px] font-black uppercase tracking-widest text-white/30">{roomFormat.id === '1v1' ? (player.user_id === room.host_id ? 'HOST' : 'RIVAL') : roomFormat.id === 'ffa3' || roomFormat.id === 'ffa4' ? 'JUGADOR' : `EQUIPO ${Number(player.team ?? 0) + 1}`}{player.user_id === userId ? ' · TÚ' : ''}{room.status !== 'waiting' ? ` · ${Number(player.score ?? 0).toLocaleString('es-VE')} PTS` : ''}</p>
                </div>
                {isHost && room.status === 'waiting' && roomFormat.teams.length > 1 && (
                  <div className="flex shrink-0 items-center gap-1" title="Cambiar bando/equipo">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void action({ action: 'switch_team', target_user_id: player.user_id, team: (Number(player.team ?? 0) - 1 + roomFormat.teams.length) % roomFormat.teams.length })}
                      className="grid h-6 w-6 place-items-center rounded-md border border-white/10 bg-white/5 text-white/55 hover:text-white disabled:opacity-35"
                      aria-label="Mover a equipo anterior"
                    >
                      <Icon name="chevronRight" size={10} className="rotate-180" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void action({ action: 'switch_team', target_user_id: player.user_id, team: (Number(player.team ?? 0) + 1) % roomFormat.teams.length })}
                      className="grid h-6 w-6 place-items-center rounded-md border border-white/10 bg-white/5 text-white/55 hover:text-white disabled:opacity-35"
                      aria-label="Mover a equipo siguiente"
                    >
                      <Icon name="chevronRight" size={10} />
                    </button>
                  </div>
                )}
                <span className={`inline-flex items-center gap-1 text-[8px] font-black uppercase tracking-widest ${player.ready ? 'text-emerald-300' : 'text-white/25'}`}>
                  <Icon name={player.ready ? 'check' : 'clock'} size={9} /> {player.ready ? 'LISTO' : 'ESPERA'}
                </span>
              </div>
            ))}
            {Array.from({ length: Math.max(0, room.max_players - room.players.length) }).map((_, index) => (
              <div key={`empty-${index}`} className="flex min-h-14 items-center justify-center rounded-xl border border-dashed border-white/10 text-[8px] font-black uppercase tracking-widest text-white/20">Esperando jugador</div>
            ))}
          </div>

          {roomAlbum && (
            <div className="mt-4 rounded-2xl border border-fuchsia-300/30 bg-fuchsia-500/[0.05] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-fuchsia-200"><Icon name="stack" size={11} /> Modo álbum · {roomAlbum.name || 'Álbum'}</p>
                  <p className="mt-0.5 text-[7px] font-bold uppercase tracking-widest text-white/35">
                    Track {Math.min((roomAlbum.tracks?.length ?? 1), Number(roomAlbum.index ?? 0) + 1)} de {roomAlbum.tracks?.length ?? 1} · orden único, sin repetición ni ventajas
                  </p>
                </div>
                {room.status === 'waiting' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void action({ action: 'album_vote', accept: !myAlbumVote })}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[8px] font-black uppercase tracking-widest transition disabled:opacity-40 ${myAlbumVote ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' : 'border-fuchsia-300/45 bg-fuchsia-400/10 text-fuchsia-100 hover:bg-fuchsia-400/20'}`}
                  >
                    <Icon name={myAlbumVote ? 'check' : 'lock'} size={11} /> {myAlbumVote ? 'Álbum aceptado' : 'Aceptar modo álbum'}
                  </button>
                )}
              </div>
              <div className="mt-2.5 max-h-40 space-y-1 overflow-y-auto pr-1 custom-scrollbar">
                {(roomAlbum.tracks ?? []).map((track, index) => {
                  const active = index === Number(roomAlbum.index ?? 0);
                  return (
                    <div key={`${track.kind}:${track.trackId ?? track.id ?? index}`} className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${active ? 'border-fuchsia-300/45 bg-fuchsia-400/10' : index < Number(roomAlbum.index ?? 0) ? 'border-white/5 bg-white/[0.02] opacity-50' : 'border-white/5 bg-black/30'}`}>
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md border border-white/10 bg-black/40 text-[7px] font-black text-white/50">{index + 1}</span>
                      <span className="min-w-0 flex-1 truncate text-[8px] font-bold uppercase tracking-wider text-white/70">{track.title || 'Track'}</span>
                      {active && <span className="shrink-0 rounded-full border border-fuchsia-300/30 bg-fuchsia-400/10 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-fuchsia-200">Actual</span>}
                    </div>
                  );
                })}
              </div>
              {room.status === 'waiting' && (
                <p className={`mt-2 text-[7px] font-black uppercase tracking-widest ${allAlbumVotes ? 'text-emerald-300' : 'text-amber-200/80'}`}>
                  <Icon name={allAlbumVotes ? 'shield' : 'lock'} size={9} className="mr-1 inline" />
                  {allAlbumVotes ? 'Todos aceptaron el modo álbum.' : `Falta que acepten el modo álbum (${room.players.filter((player) => roomAlbum.votes?.[player.user_id] === true).length}/${room.players.length}).`}
                </p>
              )}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {me && room.status === 'waiting' && (
              <button type="button" disabled={busy} onClick={() => void action({ action: 'ready', ready: !me.ready })} className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[9px] font-black uppercase tracking-widest ${me.ready ? 'border-amber-400/40 bg-amber-400/10 text-amber-300' : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300'}`}>
                <Icon name={me.ready ? 'close' : 'check'} size={12} /> {me.ready ? 'Quitar listo' : 'Estoy listo'}
              </button>
            )}
            {isHost && room.status === 'waiting' && (
              <button type="button" disabled={busy || !allReady || (Boolean(roomAlbum) && !allAlbumVotes)} onClick={() => void action({ action: 'start' })} className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan disabled:opacity-35">
                <Icon name="play" size={12} /> Iniciar partida {!allReady ? `(${room.players.filter((p) => p.ready).length}/${room.max_players} listos)` : Boolean(roomAlbum) && !allAlbumVotes ? '(falta aceptar álbum)' : ''}
              </button>
            )}
            {room.status === 'playing' && <span className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-emerald-300"><Icon name="play" size={11} /> {starting || startedRef.current !== room.id ? 'Iniciando partida…' : 'Partida en curso…'}</span>}
            {room.status === 'finished' && <span className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-amber-300"><Icon name="trophy" size={11} /> Resultados de la sala listos</span>}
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
                <button type="button" onClick={() => setChatTab('match')} className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${chatTab === 'match' ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-white/35 hover:text-white/60'}`}><Icon name="message" size={9} /> Sala</button>
                <button type="button" onClick={() => setChatTab('global')} className={`inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[7px] font-black uppercase tracking-widest ${chatTab === 'global' ? 'bg-neon-cyan/15 text-neon-cyan' : 'text-white/35 hover:text-white/60'}`}><Icon name="globe" size={9} /> Global</button>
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
      <RankedProgressModal open={rankedOpen} onClose={() => setRankedOpen(false)} onOverviewChange={setRankedOverview} />
    </div>
  );
}
