'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import { supabase } from '@/config/supabase';
import { useAppStore } from '@/store';

interface Person {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
}

interface FriendRequest {
  id: string;
  status: 'pending' | 'accepted' | 'rejected';
  created_at: string;
  user: Person | null;
}

interface FriendData {
  received: FriendRequest[];
  sent: FriendRequest[];
}

export default function SocialPage() {
  const user = useAppStore((state: { user: { id: string } | null }) => state.user);
  const [data, setData] = useState<FriendData>({ received: [], sent: [] });
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const call = useCallback(async (init?: RequestInit) => {
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) throw new Error('Inicia sesión para gestionar tus amigos.');
    const response = await fetch('/api/friends', {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init?.headers ?? {}),
      },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'No se pudo completar la acción.');
    return body;
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const body = (await call()) as FriendData;
      setData({ received: body.received ?? [], sent: body.sent ?? [] });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Error cargando amigos.');
    } finally {
      setLoading(false);
    }
  }, [call]);

  useEffect(() => {
    void load();
  }, [load]);

  const addFriend = async () => {
    if (!username.trim() || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await call({ method: 'POST', body: JSON.stringify({ username: username.trim() }) });
      setUsername('');
      setMessage('Solicitud enviada.');
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo enviar la solicitud.');
    } finally {
      setBusy(false);
    }
  };

  const resolve = async (id: string, action: 'accept' | 'reject') => {
    setBusy(true);
    setMessage('');
    try {
      await call({ method: 'PATCH', body: JSON.stringify({ id, action }) });
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'No se pudo responder.');
    } finally {
      setBusy(false);
    }
  };

  const friends = [...data.received, ...data.sent].filter(
    (request, index, all) =>
      request.status === 'accepted' &&
      all.findIndex((item) => item.user?.id === request.user?.id) === index,
  );
  const received = data.received.filter((request) => request.status === 'pending');
  const sent = data.sent.filter((request) => request.status === 'pending');

  if (!user) {
    return (
      <MainLayout>
        <div className="mx-auto max-w-md px-4 py-24 text-center">
          <p className="text-sm text-muted">Inicia sesión para ver tus amigos.</p>
          <Link href="/login" className="mt-4 inline-flex rounded-xl bg-neon-blue px-5 py-2.5 font-header text-xs font-black uppercase tracking-widest text-black">
            Iniciar sesión
          </Link>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="mx-auto max-w-3xl px-4 py-16 space-y-6">
        <header>
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-neon-cyan">Comunidad</p>
          <h1 className="mt-2 font-header text-3xl font-black uppercase tracking-widest text-white">Social</h1>
          <p className="mt-1 text-sm text-muted">Amigos, seguidores y bloqueados en un solo lugar.</p>
          <div className="mt-4 flex flex-wrap gap-2 text-[10px] font-black uppercase tracking-widest">
            <span className="rounded-full border border-neon-cyan/40 bg-neon-cyan/10 px-3 py-1.5 text-neon-cyan">Amigos</span>
            <span className="rounded-full border border-white/10 px-3 py-1.5 text-white/35">Seguidores</span>
            <span className="rounded-full border border-white/10 px-3 py-1.5 text-white/35">Bloqueados</span>
          </div>
        </header>

        <div className="flex flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-4 sm:flex-row">
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') void addFriend();
            }}
            placeholder="@usuario"
            className="flex-1 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white outline-none focus:border-neon-cyan"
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

        {message && <p className="text-xs font-bold text-neon-cyan">{message}</p>}
        {loading && <p className="text-xs text-muted">Cargando…</p>}

        <section className="space-y-3">
          <h2 className="font-header text-xs font-black uppercase tracking-widest text-white">
            Solicitudes recibidas ({received.length})
          </h2>
          {received.length === 0 && <p className="text-xs text-muted">No tienes solicitudes pendientes.</p>}
          {received.map((request) => (
            <div key={request.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
              <Avatar person={request.user} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{request.user?.display_name || request.user?.username || 'Usuario'}</p>
                <p className="truncate text-[10px] text-white/40">@{request.user?.username}</p>
              </div>
              <button type="button" onClick={() => void resolve(request.id, 'accept')} disabled={busy} className="rounded-lg bg-emerald-400/15 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-300">
                Aceptar
              </button>
              <button type="button" onClick={() => void resolve(request.id, 'reject')} disabled={busy} className="rounded-lg bg-red-400/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-red-300">
                Rechazar
              </button>
            </div>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="font-header text-xs font-black uppercase tracking-widest text-white">
            Amigos ({friends.length})
          </h2>
          {friends.length === 0 && <p className="text-xs text-muted">Todavía no tienes amigos aceptados.</p>}
          {friends.map((request) => (
            <Link key={request.id} href={`/profile/@${request.user?.username}`} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 hover:border-neon-cyan/50">
              <Avatar person={request.user} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{request.user?.display_name || request.user?.username}</p>
                <p className="truncate text-[10px] text-white/40">@{request.user?.username}</p>
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-neon-cyan">Ver perfil</span>
            </Link>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="font-header text-xs font-black uppercase tracking-widest text-white">
            Enviadas ({sent.length})
          </h2>
          {sent.map((request) => (
            <div key={request.id} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3">
              <Avatar person={request.user} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">{request.user?.display_name || request.user?.username}</p>
                <p className="truncate text-[10px] text-white/40">Pendiente de respuesta</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </MainLayout>
  );
}

function Avatar({ person }: { person: Person | null }) {
  if (person?.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={person.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />;
  }
  return (
    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-neon-cyan/15 font-header text-sm font-black text-neon-cyan">
      {(person?.display_name || person?.username || '?').charAt(0).toUpperCase()}
    </span>
  );
}
