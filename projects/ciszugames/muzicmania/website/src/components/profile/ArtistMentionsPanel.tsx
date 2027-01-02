'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Icon, useToast } from '@ciszu/ui';
import { supabase } from '@/config/supabase';

interface MentionRow {
  id: string;
  level_id: string;
  status: 'pending' | 'accepted' | 'ignored' | 'revoked';
  created_at: string;
  responded_at?: string | null;
  level?: { id: string; title: string; cover_url?: string | null; artist?: string } | null;
  album_name?: string | null;
  publisher?: { username?: string | null; display_name?: string | null; avatar_url?: string | null } | null;
}

export default function ArtistMentionsPanel() {
  const { toast } = useToast();
  const [mentions, setMentions] = useState<MentionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { setMentions([]); return; }
      const response = await fetch('/api/artist-mentions', { cache: 'no-store', headers: { Authorization: `Bearer ${token}` } });
      if (!response.ok) return;
      const body = await response.json() as { mentions?: MentionRow[] };
      setMentions(Array.isArray(body.mentions) ? body.mentions : []);
    } catch { /* noop */ } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const respond = async (id: string, action: 'accept' | 'reject' | 'ignore') => {
    setBusy(id);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) { toast('Inicia sesión para responder menciones.', 'error'); return; }
      const response = await fetch('/api/artist-mentions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, action }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; status?: string };
      if (!response.ok) {
        toast(body.error === 'mention_expired' ? 'La mención expiró y se perdió.' : body.error === 'already_answered' ? 'Esta mención ya fue respondida.' : 'No se pudo responder la mención.', 'error');
        await load();
        return;
      }
      toast(action === 'accept' ? 'Mención aceptada: tu crédito de artista ya es visible.' : 'Mención rechazada.', action === 'accept' ? 'success' : 'info');
      await load();
    } catch {
      toast('No se pudo responder la mención.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const pending = mentions.filter((row) => row.status === 'pending');
  const answered = mentions.filter((row) => row.status !== 'pending');
  if (!loading && mentions.length === 0) return null;

  return (
    <section id="artist-mentions" className="rounded-[2rem] border border-fuchsia-300/25 bg-fuchsia-500/[0.04] p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[8px] font-black uppercase tracking-[0.3em] text-fuchsia-300/80">Créditos de artista</p>
          <h3 className="font-header text-xl font-black uppercase italic tracking-tight text-white">Menciones de artista</h3>
          <p className="mt-0.5 text-[8px] font-bold uppercase tracking-widest text-white/35">Acepta o rechaza el crédito. Si ignoras una solicitud, se pierde automáticamente a los 7 días.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-300/35 bg-fuchsia-400/10 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-fuchsia-100">
          <Icon name="music" size={11} /> {pending.length} pendiente(s)
        </span>
      </div>

      {loading ? (
        <div className="mt-3 h-20 animate-pulse rounded-2xl border border-white/10 bg-white/[0.03]" />
      ) : (
        <div className="mt-4 space-y-2">
          {pending.map((mention) => (
            <div key={mention.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-fuchsia-300/30 bg-black/40 p-3">
              <span className="relative block h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white/5">
                {mention.level?.cover_url ? <img src={mention.level.cover_url} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-white/30"><Icon name="music" size={17} /></span>}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-header text-sm font-black uppercase italic text-white">{mention.level?.title || 'Nivel'}</p>
                <p className="text-[8px] font-bold uppercase tracking-widest text-white/40">
                  Publicador: {mention.publisher?.display_name || mention.publisher?.username || 'Comunidad'}
                  {mention.album_name ? ` · ${mention.album_name}` : ''} · {new Date(mention.created_at).toLocaleDateString('es-VE')}
                </p>
                <p className="mt-0.5 text-[7px] font-bold uppercase tracking-widest text-amber-300/80">Acepta para que el nivel cuente en tus niveles como artista (requiere publicador verificado).</p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy === mention.id}
                  onClick={() => void respond(mention.id, 'accept')}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-emerald-200 transition hover:bg-emerald-400/20 disabled:opacity-40"
                >
                  <Icon name="check" size={11} /> Aceptar
                </button>
                <button
                  type="button"
                  disabled={busy === mention.id}
                  onClick={() => void respond(mention.id, 'reject')}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-40"
                >
                  <Icon name="close" size={11} /> Rechazar
                </button>
                <button
                  type="button"
                  disabled={busy === mention.id}
                  onClick={() => void respond(mention.id, 'ignore')}
                  className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/45 transition hover:text-white disabled:opacity-40"
                >
                  <Icon name="clock" size={11} /> Ignorar
                </button>
              </div>
            </div>
          ))}
          {answered.length > 0 && (
            <details className="rounded-2xl border border-white/10 bg-black/30 p-3">
              <summary className="cursor-pointer text-[8px] font-black uppercase tracking-widest text-white/45">Historial de menciones ({answered.length})</summary>
              <div className="mt-2 space-y-1.5">
                {answered.map((mention) => (
                  <div key={mention.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-[9px] font-bold uppercase tracking-wider text-white/60">{mention.level?.title || 'Nivel'} · {mention.publisher?.display_name || mention.publisher?.username || 'Comunidad'}</span>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[6px] font-black uppercase tracking-widest ${
                      mention.status === 'accepted' ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : mention.status === 'pending' ? 'border-amber-300/30 bg-amber-400/10 text-amber-200' : 'border-rose-400/25 bg-rose-500/10 text-rose-300'
                    }`}>
                      {mention.status === 'accepted' ? 'Aceptada' : mention.status === 'pending' ? 'Pendiente' : 'Ignorada / perdida'}
                    </span>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
