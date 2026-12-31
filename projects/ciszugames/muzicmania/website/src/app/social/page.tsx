'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import { Icon } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import {
  ActionMenu,
  Avatar,
  PaginatedPeople,
  SocialNotice,
  presenceLabel,
  socialAction,
  socialApiFetch,
  useSocialData,
  type SocialPerson,
  type SocialRequest,
} from '@/components/social/socialShared';
import { navigateInternal } from '@/lib/embedNav';

type SocialTab = 'friends' | 'followers' | 'following' | 'requests' | 'blocked';

const TAB_META: Array<{ id: SocialTab; label: string; icon: string }> = [
  { id: 'friends', label: 'Amigos', icon: 'people' },
  { id: 'followers', label: 'Seguidores', icon: 'person' },
  { id: 'following', label: 'Seguidos', icon: 'heart' },
  { id: 'requests', label: 'Solicitudes', icon: 'bell' },
  { id: 'blocked', label: 'Bloqueados', icon: 'lock' },
];

export default function SocialPage() {
  const user = useAppStore((state: { user: { id: string } | null }) => state.user);
  const [tab, setTab] = useState<SocialTab>('friends');
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [tabFromQuery, setTabFromQuery] = useState(false);
  const { data, loading, error, refresh } = useSocialData(Boolean(user), 180_000);

  useEffect(() => {
    if (tabFromQuery || typeof window === 'undefined') return;
    const query = new URLSearchParams(window.location.search).get('tab');
    if (query && ['friends', 'followers', 'following', 'requests', 'blocked'].includes(query)) setTab(query as SocialTab);
    setTabFromQuery(true);
  }, [tabFromQuery]);

  const openChat = useCallback((person: SocialPerson) => {
    window.dispatchEvent(new CustomEvent('muzic-open-dm', {
      detail: {
        id: person.id,
        username: person.username,
        display_name: person.display_name,
        avatar_url: person.avatar_url,
        nickname: person.nickname,
      },
    }));
    window.dispatchEvent(new CustomEvent('muzic-open-chat'));
  }, []);

  const addFriend = async () => {
    const value = username.trim();
    if (!value || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const response = await socialApiFetch('/api/friends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: value }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        const known: Record<string, string> = {
          recipient_offline: 'Ese usuario está desconectado ahora mismo.',
          friend_request_pending: 'Ya existe una solicitud pendiente con ese usuario.',
          user_not_found: 'No se encontró ese usuario.',
        };
        throw new Error(known[body.error || ''] || body.error || 'No se pudo enviar la solicitud.');
      }
      setUsername('');
      setNotice('Solicitud de amistad enviada.');
      await refresh();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'No se pudo enviar la solicitud.');
    } finally {
      setBusy(false);
    }
  };

  const resolveRequest = async (request: SocialRequest, action: 'accept_friend' | 'reject_friend') => {
    setBusy(true);
    setNotice('');
    try {
      await socialAction(request.sender_id ?? request.user?.id ?? '', action);
      setNotice(action === 'accept_friend' ? 'Solicitud aceptada. ¡Ya son amigos!' : 'Solicitud rechazada.');
      await refresh();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'No se pudo responder la solicitud.');
    } finally {
      setBusy(false);
    }
  };

  const cancelOutgoing = async (request: SocialRequest) => {
    setBusy(true);
    setNotice('');
    try {
      await socialAction(request.recipient_id ?? request.user?.id ?? '', 'delete_friend');
      setNotice('Solicitud cancelada.');
      await refresh();
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : 'No se pudo cancelar la solicitud.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <p className="text-sm text-white/60">Inicia sesión para ver tu red social en VibeWave.</p>
          <Link href="/login?redirect=/social" className="mt-4 inline-flex rounded-xl bg-neon-cyan px-5 py-2.5 font-header text-xs font-black uppercase tracking-widest text-black">
            Iniciar sesión
          </Link>
        </div>
      </MainLayout>
    );
  }

  const counts: Record<SocialTab, number> = {
    friends: data.friends.length,
    followers: data.followers.length,
    following: data.following.length,
    requests: data.incoming.length,
    blocked: data.blocked.length,
  };
  const peopleForTab: SocialPerson[] = tab === 'friends' ? data.friends : tab === 'followers' ? data.followers : tab === 'following' ? data.following : tab === 'blocked' ? data.blocked : [];

  return (
    <MainLayout>
      <div className="mx-auto max-w-4xl space-y-5 px-4 pb-16 pt-24">
        <header className="rounded-3xl border border-white/10 bg-gradient-to-br from-cyan-500/[0.08] via-transparent to-fuchsia-500/[0.08] p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.35em] text-neon-cyan">VibeWave</p>
              <h1 className="mt-2 font-header text-3xl font-black uppercase italic tracking-tight text-white">VibeWave</h1>
              <p className="mt-1 max-w-2xl text-sm text-white/50">La red completa de MuzicMania: amigos, seguidores, grupos y mensajería en un solo ecosistema social.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent('muzic-open-chat'))}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-fuchsia-500 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-black shadow-[0_16px_36px_-18px_rgba(34,211,238,0.9)] transition hover:scale-[1.02]"
              >
                <Icon name="message" size={14} /> Abrir panel de chat
              </button>
              <Link href="/messages" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70 transition hover:border-neon-cyan/40 hover:text-white">
                <Icon name="external" size={13} /> Página completa
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-1.5">
            {TAB_META.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => { setTab(item.id); setNotice(''); }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-[9px] font-black uppercase tracking-widest transition ${
                    active ? 'border-neon-cyan/50 bg-neon-cyan/15 text-neon-cyan' : 'border-white/10 bg-white/[0.03] text-white/45 hover:border-white/20 hover:text-white/80'
                  }`}
                >
                  <Icon name={item.icon} size={14} />
                  {item.label}
                  <span className={`rounded-full px-1.5 py-0.5 text-[7px] ${active ? 'bg-neon-cyan/20 text-neon-cyan' : 'bg-white/5 text-white/35'}`}>{counts[item.id]}</span>
                </button>
              );
            })}
          </div>
        </header>

        {(notice || error) && <SocialNotice message={notice || error} />}

        {tab === 'friends' && (
          <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3 sm:flex-row">
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') void addFriend(); }}
              placeholder="Añadir amigo por @usuario"
              className="flex-1 rounded-xl border border-white/10 bg-black/45 px-4 py-2.5 text-sm text-white outline-none focus:border-neon-cyan"
            />
            <button
              type="button"
              onClick={() => void addFriend()}
              disabled={busy || !username.trim()}
              className="rounded-xl bg-neon-cyan px-5 py-2.5 font-header text-[10px] font-black uppercase tracking-widest text-black disabled:opacity-50"
            >
              Añadir amigo
            </button>
          </div>
        )}

        {loading && data.friends.length === 0 ? (
          <p className="py-10 text-center text-[10px] font-bold uppercase tracking-widest text-white/30">Cargando VibeWave…</p>
        ) : tab === 'requests' ? (
          <div className="space-y-5">
            <section>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="font-header text-xs font-black uppercase tracking-widest text-white">Solicitudes recibidas ({data.incoming.length})</h2>
                <span className="text-[9px] text-white/35">Acepta para crear amistad y notificar al remitente</span>
              </div>
              {data.incoming.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-white/10 py-7 text-center text-[10px] font-bold uppercase tracking-widest text-white/30">No tienes solicitudes pendientes.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.incoming.map((request) => {
                    const person: SocialPerson = request.person ?? {
                      id: request.sender_id ?? request.user?.id ?? '',
                      username: request.user?.username ?? null,
                      display_name: request.user?.display_name ?? null,
                      avatar_url: request.user?.avatar_url ?? null,
                    };
                    return (
                      <div key={request.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-2.5">
                        <Avatar person={person} size={40} showPresence={Boolean(request.person)} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-white">{person.display_name || person.username || 'Usuario'}</p>
                          <p className="truncate text-[9px] text-white/35">@{person.username} · {request.person ? presenceLabel(request.person) : 'Solicitud de amistad'}</p>
                        </div>
                        <button type="button" disabled={busy} onClick={() => void resolveRequest(request, 'accept_friend')} className="rounded-lg bg-emerald-400/15 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-emerald-300 disabled:opacity-40">
                          Aceptar
                        </button>
                        <button type="button" disabled={busy} onClick={() => void resolveRequest(request, 'reject_friend')} className="rounded-lg bg-rose-400/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-rose-300 disabled:opacity-40">
                          Rechazar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section>
              <h2 className="mb-2 font-header text-xs font-black uppercase tracking-widest text-white">Solicitudes enviadas ({data.outgoing.length})</h2>
              {data.outgoing.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-white/10 py-7 text-center text-[10px] font-bold uppercase tracking-widest text-white/30">No tienes solicitudes enviadas pendientes.</p>
              ) : (
                <div className="space-y-1.5">
                  {data.outgoing.map((request) => {
                    const person: SocialPerson = request.person ?? {
                      id: request.recipient_id ?? request.user?.id ?? '',
                      username: request.user?.username ?? null,
                      display_name: request.user?.display_name ?? null,
                      avatar_url: request.user?.avatar_url ?? null,
                    };
                    return (
                      <div key={request.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-2.5">
                        <Avatar person={person} size={40} showPresence={Boolean(request.person)} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-white">{person.display_name || person.username || 'Usuario'}</p>
                          <p className="truncate text-[9px] text-white/35">@{person.username} · Pendiente de respuesta</p>
                        </div>
                        <button type="button" disabled={busy} onClick={() => void cancelOutgoing(request)} className="rounded-lg border border-white/10 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/50 hover:text-white disabled:opacity-40">
                          Cancelar
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        ) : (
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-header text-xs font-black uppercase tracking-widest text-white">
                  {TAB_META.find((item) => item.id === tab)?.label} ({peopleForTab.length})
                </h2>
                <p className="text-[9px] text-white/35">5 por página · búsqueda y menú de 3 puntos con todas las acciones en cada usuario.</p>
              </div>
            </div>
            <PaginatedPeople
              key={tab}
              people={peopleForTab}
              onOpenChat={openChat}
              onChanged={refresh}
              onNotice={setNotice}
              onBlocked={() => void refresh()}
              emptyText={
                tab === 'friends'
                  ? 'Todavía no tienes amigos aceptados.'
                  : tab === 'followers'
                    ? 'Nadie te sigue todavía.'
                    : tab === 'following'
                      ? 'Aún no sigues a nadie.'
                      : 'No tienes usuarios bloqueados.'
              }
            />
          </section>
        )}

        {data.outgoing.length > 0 && tab === 'friends' && (
          <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
            <h2 className="mb-2 font-header text-xs font-black uppercase tracking-widest text-white">Solicitudes enviadas ({data.outgoing.length})</h2>
            <div className="space-y-1.5">
              {data.outgoing.map((request) => {
                const person: SocialPerson = request.person ?? {
                  id: request.recipient_id ?? request.user?.id ?? '',
                  username: request.user?.username ?? null,
                  display_name: request.user?.display_name ?? null,
                  avatar_url: request.user?.avatar_url ?? null,
                };
                return (
                  <div key={request.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-2.5">
                    <Avatar person={person} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">{person.display_name || person.username || 'Usuario'}</p>
                      <p className="truncate text-[9px] text-white/35">@{person.username} · Pendiente de respuesta</p>
                    </div>
                    <ActionMenu
                      items={[
                        { label: 'Cancelar solicitud', danger: true, onSelect: () => void cancelOutgoing(request) },
                        { label: 'Ir al perfil', onSelect: () => { navigateInternal(`/profile/@${encodeURIComponent(person.username || '')}`); } },
                      ]}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </MainLayout>
  );
}