'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Icon, isPlayOverlayTarget, useOverlayPortalTarget } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { isUiSoundEnabled, playUiChime } from '@/lib/uiSound';
import {
  BroomIcon,
  NotificationKindIcon,
  notificationItemFromMetadata,
  notificationKindVisual,
} from './notificationVisuals';
import { InventoryItemInfoModal } from '@/components/shop/ShopModals';
import type { ShopItem } from '@/lib/economy/types';

interface NotificationRow {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  metadata: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}

interface FriendRequest {
  id: string;
  sender_id: string;
  status: string;
  created_at: string;
  sender?: { username: string; display_name: string; avatar_url: string | null } | null;
}

const FILTERS: Array<[string, string]> = [
  ['all', 'Todas'],
  ['achievement', 'Logros'],
  ['social', 'Social'],
  ['friend', 'Amistad'],
  ['commerce', 'Compras'],
  ['security', 'Seguridad'],
  ['system', 'Sistema'],
  ['support', 'Soporte'],
];

async function apiFetch(input: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return fetch(input, {
    ...init,
    cache: 'no-store',
    headers: {
      ...(init.headers ?? {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
}

function timeAgo(value: string) {
  const diff = Date.now() - Date.parse(value);
  if (!Number.isFinite(diff)) return '';
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Ahora';
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

export default function NotificationBell({ userId, compact = false }: { userId: string | null; compact?: boolean }) {
  const router = useRouter();
  const portalTarget = useOverlayPortalTarget();
  const inPlayTree = isPlayOverlayTarget(portalTarget);
  const channelSuffixRef = useRef<string>(Math.random().toString(36).slice(2, 10));
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [unread, setUnread] = useState(0);
  const [kind, setKind] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [detailItem, setDetailItem] = useState<ShopItem | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const panelContentRef = useRef<HTMLDivElement | null>(null);
  const previousUnreadRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '50', kind });
      if (query.trim()) params.set('search', query.trim());
      const response = await apiFetch(`/api/notifications?${params}`);
      if (!response.ok) return;
      const data = await response.json();
      const nextUnread = Number(data.unread ?? 0);
      if (previousUnreadRef.current !== null && nextUnread > previousUnreadRef.current && isUiSoundEnabled()) {
        playUiChime('notification');
      }
      previousUnreadRef.current = nextUnread;
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
      setUnread(nextUnread);
      setRequests(Array.isArray(data.friendRequests) ? data.friendRequests : []);
    } finally {
      setLoading(false);
    }
  }, [kind, query, userId]);

  useEffect(() => {
    if (!userId) return;
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 300_000);
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    const onRefresh = () => { void load(); };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('muzic:notifications-refresh', onRefresh);
    window.addEventListener('ciszu:notifications-refresh', onRefresh);
    const channel = supabase
      .channel(`notifications-${userId}-${channelSuffixRef.current}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'muzicmania', table: 'notifications', filter: `user_id=eq.${userId}` }, () => {
        void load();
      })
      .subscribe();
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('muzic:notifications-refresh', onRefresh);
      window.removeEventListener('ciszu:notifications-refresh', onRefresh);
      void supabase.removeChannel(channel);
    };
  }, [load, userId]);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (panelContentRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!userId) return null;

  const markRead = async (ids?: string[]) => {
    const targetIds = ids?.length ? new Set(ids) : null;
    const unreadTargets = targetIds
      ? items.filter((row) => targetIds.has(row.id) && !row.read_at).length
      : items.filter((row) => !row.read_at).length;
    const response = await apiFetch('/api/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ids?.length ? { ids } : { all: true }),
    });
    if (!response.ok) return;
    const now = new Date().toISOString();
    setItems((rows) => rows.map((row) => (ids?.length ? (targetIds?.has(row.id) ? { ...row, read_at: row.read_at ?? now } : row) : { ...row, read_at: row.read_at ?? now })));
    setUnread((value) => (ids?.length ? Math.max(0, value - unreadTargets) : 0));
  };

  const openItem = async (item: NotificationRow) => {
    if (!item.read_at) await markRead([item.id]);
    const grantedItem = notificationItemFromMetadata(item.metadata);
    if (grantedItem) {
      setDetailItem(grantedItem);
      setOpen(false);
      return;
    }
    if (item.href) {
      if (inPlayTree) {
        const bridge = (window as unknown as { __muzicOpenViewer?: (url: string, title?: string) => void }).__muzicOpenViewer;
        if (typeof bridge === 'function') bridge(item.href, item.title || 'Notificación');
        else router.push(item.href);
      } else {
        router.push(item.href);
      }
    }
    setOpen(false);
  };

  const openPlayOrNavigate = (href: string, title: string) => {
    if (inPlayTree) {
      const bridge = (window as unknown as { __muzicOpenViewer?: (url: string, title?: string) => void }).__muzicOpenViewer;
      if (typeof bridge === 'function') {
        bridge(href, title);
        return;
      }
    }
    router.push(href);
  };

  const resolveFriend = async (request: FriendRequest, action: 'accept' | 'reject') => {
    const response = await apiFetch('/api/friends', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: request.id, action }),
    });
    if (response.ok) {
      setRequests((list) => list.filter((row) => row.id !== request.id));
      await load();
    }
  };

  const visibleRequests = kind === 'all' || kind === 'friend' ? requests : [];

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className={`relative flex ${compact ? 'h-7 w-7' : 'h-9 w-9'} items-center justify-center rounded-full border transition-all active:scale-95 ${open ? 'border-neon-cyan bg-neon-cyan text-black' : 'border-white/20 bg-white/5 text-white hover:border-neon-cyan'}`}
        title="Timbre"
        aria-label="Timbre"
      >
        <Icon name="bell" size={compact ? 14 : 17} />
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid min-h-4 min-w-4 place-items-center rounded-full bg-neon-pink px-1 text-[8px] font-black text-white shadow-lg">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (() => {
        const target = portalTarget ?? (typeof document !== 'undefined' ? document.body : null);
        if (!target) return null;
        const panel = (
        <div
          ref={panelContentRef}
          className={`fixed ${inPlayTree ? 'right-2 top-3 sm:right-4' : 'right-2 top-[68px] sm:right-4'} z-[1500] flex h-[min(84vh,46rem)] w-[min(96vw,36rem)] flex-col overflow-hidden overflow-x-hidden rounded-3xl border border-white/15 bg-[#07070d]/98 shadow-[0_28px_90px_rgba(0,0,0,0.65)] backdrop-blur-2xl`}
          style={{ zIndex: 1500 }}
        >
          <div className="flex items-start justify-between gap-3 border-b border-white/10 px-4 py-3">
            <div className="min-w-0">
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-neon-cyan">Actividad de la cuenta</p>
              <p className="mt-1 flex items-center gap-2 font-header text-lg font-black uppercase italic leading-none text-white">
                Notificaciones
                {unread > 0 && (
                  <span className="rounded-full border border-neon-pink/40 bg-neon-pink/15 px-2 py-0.5 text-[8px] font-black not-italic text-neon-pink">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg text-white/40 hover:bg-white/5 hover:text-white" aria-label="Cerrar">✕</button>
          </div>

          <div className="border-b border-white/10 p-3">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar en tus notificaciones…"
              className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-[11px] text-white outline-none placeholder:text-white/25 focus:border-neon-cyan/50"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              {FILTERS.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setKind(value)}
                  className={`rounded-lg px-2.5 py-1.5 text-[7px] font-black uppercase tracking-widest transition ${
                    kind === value ? 'bg-neon-cyan text-black' : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-2">
            {visibleRequests.map((request) => (
              <div key={request.id} className="mb-2 rounded-2xl border border-neon-pink/25 bg-gradient-to-br from-neon-pink/[0.08] to-transparent p-3">
                <div className="flex items-start gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/15 text-fuchsia-300">
                    <Icon name="people" size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[7px] font-black uppercase tracking-[0.2em] text-fuchsia-300">Solicitud de amistad</p>
                    <p className="mt-1 text-[11px] font-bold text-white">
                      {request.sender?.display_name || request.sender?.username || 'Un jugador'} quiere conectar contigo.
                    </p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => void resolveFriend(request, 'accept')} className="rounded-lg bg-emerald-300 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-black">Aceptar</button>
                      <button type="button" onClick={() => void resolveFriend(request, 'reject')} className="rounded-lg border border-white/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55">Rechazar</button>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {loading && items.length === 0 ? (
              <p className="py-12 text-center text-[9px] uppercase tracking-widest text-white/25">Cargando actividad…</p>
            ) : items.length === 0 ? (
              <p className="py-12 text-center text-[9px] uppercase tracking-widest text-white/25">Sin notificaciones en este filtro.</p>
            ) : items.map((item) => {
              const visual = notificationKindVisual(item.kind);
              return (
                <article
                  key={item.id}
                  className={`mb-2 rounded-2xl border p-3 transition-colors ${
                    item.read_at
                      ? 'border-white/5 bg-white/[0.02]'
                      : 'border-neon-cyan/25 bg-gradient-to-br from-neon-cyan/[0.08] to-transparent'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <NotificationKindIcon kind={item.kind} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full border px-1.5 py-0.5 text-[6.5px] font-black uppercase tracking-widest ${visual.pill}`}>
                          {visual.label}
                        </span>
                        <span className="ml-auto shrink-0 text-[8px] text-white/30">{timeAgo(item.created_at)}</span>
                      </div>
                      <p className="mt-1 text-[11px] font-black leading-snug text-white break-words">{item.title}</p>
                      <p className="mt-1 text-[10px] leading-relaxed text-white/50 break-words">{item.body}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openItem(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-neon-cyan/35 bg-neon-cyan/10 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
                        >
                          <Icon name="arrow-right" size={11} /> Ver
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(item.read_at)}
                          onClick={() => void markRead([item.id])}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:border-emerald-300/40 hover:text-emerald-200 disabled:cursor-default disabled:opacity-50"
                        >
                          <Icon name="check" size={11} /> {item.read_at ? 'Leído' : 'Marcar como leído'}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-white/10 p-3">
            <button
              type="button"
              onClick={() => void markRead()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
            >
              <BroomIcon size={13} /> Marcar todo leído
            </button>
            {inPlayTree ? (
              <button
                type="button"
                onClick={() => { setOpen(false); openPlayOrNavigate('/notifications', 'Notificaciones'); }}
                className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/30 hover:text-white"
              >
                Ver todas
              </button>
            ) : (
              <Link href="/notifications" onClick={() => setOpen(false)} className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/70 transition hover:border-white/30 hover:text-white">
                Ver todas
              </Link>
            )}
          </div>
        </div>
        );
        return createPortal(panel, target);
      })()}
      {detailItem && (
        <InventoryItemInfoModal
          item={detailItem}
          onClose={() => setDetailItem(null)}
          onOpenInShop={(item) => {
            setDetailItem(null);
            openPlayOrNavigate(`/shop?item=${encodeURIComponent(item.slug)}`, 'Twangies');
          }}
        />
      )}
    </div>
  );
}
