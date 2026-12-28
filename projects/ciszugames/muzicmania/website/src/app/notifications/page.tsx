'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import MainLayout from '@/components/templates/MainLayout';
import { Icon, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import { usePageTitle } from '@/lib/usePageTitle';
import {
  BroomIcon,
  NotificationKindIcon,
  notificationItemFromMetadata,
  notificationKindVisual,
} from '@/components/layout/notificationVisuals';
import { InventoryItemInfoModal } from '@/components/shop/ShopModals';
import type { ShopItem } from '@/lib/economy/types';

interface NotificationRow {
  id: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  metadata?: Record<string, unknown> | null;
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

const FILTERS = [
  ['all', 'Todas'],
  ['achievement', 'Logros'],
  ['social', 'Social'],
  ['friend', 'Amistad'],
  ['commerce', 'Compras'],
  ['security', 'Seguridad'],
  ['system', 'Sistema'],
  ['support', 'Soporte'],
] as const;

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

function dateLabel(value: string) {
  return new Date(value).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function NotificationsPage() {
  usePageTitle('NOTIFICATIONS');
  const router = useRouter();
  const { toast } = useToast();
  const [items, setItems] = useState<NotificationRow[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [kind, setKind] = useState('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [detailItem, setDetailItem] = useState<ShopItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: '100', kind });
      if (query.trim()) params.set('search', query.trim());
      const response = await apiFetch(`/api/notifications?${params}`);
      if (!response.ok) {
        setItems([]);
        return;
      }
      const data = await response.json();
      setItems(Array.isArray(data.notifications) ? data.notifications : []);
      setRequests(Array.isArray(data.friendRequests) ? data.friendRequests : []);
    } finally {
      setLoading(false);
    }
  }, [kind, query]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAll = async () => {
    const response = await apiFetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ all: true }) });
    if (!response.ok) {
      toast('No se pudieron marcar como leídas.', 'error');
      return;
    }
    const now = new Date().toISOString();
    setItems((rows) => rows.map((row) => ({ ...row, read_at: row.read_at ?? now })));
    toast('Notificaciones marcadas como leídas.', 'success');
  };

  const markRead = async (id: string) => {
    const response = await apiFetch('/api/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [id] }) });
    if (!response.ok) return;
    const now = new Date().toISOString();
    setItems((rows) => rows.map((row) => (row.id === id && !row.read_at ? { ...row, read_at: now } : row)));
  };

  const openItem = async (item: NotificationRow) => {
    if (!item.read_at) await markRead(item.id);
    const grantedItem = notificationItemFromMetadata(item.metadata);
    if (grantedItem) {
      setDetailItem(grantedItem);
      return;
    }
    if (item.href) router.push(item.href);
  };

  const resolveFriend = async (request: FriendRequest, action: 'accept' | 'reject') => {
    const response = await apiFetch('/api/friends', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: request.id, action }) });
    if (response.ok) {
      setRequests((list) => list.filter((row) => row.id !== request.id));
      await load();
    } else {
      toast('No se pudo actualizar la solicitud.', 'error');
    }
  };

  return (
    <MainLayout>
      <main className="mx-auto max-w-5xl space-y-5 px-4 pb-24 pt-10">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.35em] text-neon-cyan">ACTIVIDAD DE LA CUENTA</p>
            <h1 className="font-header text-4xl font-black uppercase tracking-tighter text-white md:text-6xl">Notificaciones</h1>
          </div>
          <button
            type="button"
            onClick={() => void markAll()}
            className="inline-flex items-center gap-2 rounded-xl border border-neon-cyan/35 bg-neon-cyan/10 px-4 py-2.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
          >
            <BroomIcon size={14} /> Marcar todo leído
          </button>
        </header>

        <section className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar en tus notificaciones…"
            className="w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-xs text-white outline-none placeholder:text-white/20 focus:border-neon-cyan/50"
          />
          <div className="mt-3 flex flex-wrap gap-1.5">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setKind(value)}
                className={`rounded-lg px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${
                  kind === value ? 'bg-neon-cyan text-black' : 'bg-white/5 text-white/40 hover:bg-white/10 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {requests.length > 0 && (kind === 'all' || kind === 'friend') && (
          <section className="space-y-2">
            <h2 className="text-[9px] font-black uppercase tracking-widest text-white/35">Solicitudes de amistad</h2>
            {requests.map((request) => (
              <div key={request.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neon-pink/25 bg-gradient-to-br from-neon-pink/[0.07] to-transparent p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-fuchsia-300/35 bg-fuchsia-400/15 text-fuchsia-300">
                    <Icon name="people" size={16} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[7px] font-black uppercase tracking-[0.2em] text-fuchsia-300">Solicitud de amistad</p>
                    <p className="mt-0.5 text-xs font-black text-white">{request.sender?.display_name || request.sender?.username || 'Un jugador'} quiere conectar contigo.</p>
                    <p className="mt-1 text-[9px] text-white/35">{dateLabel(request.created_at)}</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => void resolveFriend(request, 'accept')} className="rounded-lg bg-emerald-300 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-black">Aceptar</button>
                  <button type="button" onClick={() => void resolveFriend(request, 'reject')} className="rounded-lg border border-white/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/50">Rechazar</button>
                </div>
              </div>
            ))}
          </section>
        )}

        <section className="space-y-2">
          {loading ? (
            <p className="py-16 text-center text-[9px] uppercase tracking-widest text-white/25">Cargando actividad…</p>
          ) : items.length === 0 ? (
            <p className="py-16 text-center text-[9px] uppercase tracking-widest text-white/25">No hay notificaciones en este filtro.</p>
          ) : items.map((item) => {
            const visual = notificationKindVisual(item.kind);
            return (
              <article
                key={item.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  item.read_at
                    ? 'border-white/5 bg-white/[0.02]'
                    : 'border-neon-cyan/25 bg-gradient-to-br from-neon-cyan/[0.07] to-transparent'
                }`}
              >
                <div className="flex items-start gap-3">
                  <NotificationKindIcon kind={item.kind} size={16} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[7px] font-black uppercase tracking-widest ${visual.pill}`}>
                        {visual.label}
                      </span>
                      <span className="ml-auto shrink-0 text-[8px] text-white/30">{dateLabel(item.created_at)}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-black leading-snug text-white break-words">{item.title}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-white/50 break-words">{item.body}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void openItem(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-neon-cyan/35 bg-neon-cyan/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
                      >
                        <Icon name="arrow-right" size={12} /> Ver
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(item.read_at)}
                        onClick={() => void markRead(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/55 transition hover:border-emerald-300/40 hover:text-emerald-200 disabled:cursor-default disabled:opacity-50"
                      >
                        <Icon name="check" size={12} /> {item.read_at ? 'Leído' : 'Marcar como leído'}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        <Link href="/profile" className="inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-widest text-white/35 hover:text-neon-cyan">
          <Icon name="arrow-left" size={13} /> Volver al perfil
        </Link>
        {detailItem && (
          <InventoryItemInfoModal
            item={detailItem}
            onClose={() => setDetailItem(null)}
            onOpenInShop={(item) => {
              setDetailItem(null);
              router.push(`/shop?item=${encodeURIComponent(item.slug)}`);
            }}
          />
        )}
      </main>
    </MainLayout>
  );
}
