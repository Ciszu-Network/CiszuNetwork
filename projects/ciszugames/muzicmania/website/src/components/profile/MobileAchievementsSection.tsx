'use client';

import React, { useEffect, useState } from 'react';
import { detectUaPlatform } from '@ciszu/ui';

interface MobileAchievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  level: number;
  maxLevel: number;
  unlocked: boolean;
  unlockedAt: string | null;
  platformId: string;
}

interface ResponsePayload {
  achievements?: MobileAchievement[];
  private?: boolean;
  platform?: 'android' | 'ios';
  platformService?: string;
  total?: number;
  unlocked?: number;
}

/**
 * Logros de los servicios del sistema (Google Play Games en Android y Game
 * Center en iOS) vinculados a los badges de MuzicMania. Cualquier visitante del
 * perfil puede verlos si el perfil es público.
 */
export default function MobileAchievementsSection({ userId }: { userId: string }) {
  const [platform, setPlatform] = useState<'android' | 'ios'>('android');
  const [payload, setPayload] = useState<ResponsePayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const detected = detectUaPlatform().platform;
      if (detected === 'ios') setPlatform('ios');
    } catch { /* noop */ }
  }, []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`/api/mobile/achievements?userId=${encodeURIComponent(userId)}&platform=${platform}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ResponsePayload | null) => {
        if (alive) setPayload(data);
      })
      .catch(() => { if (alive) setPayload(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [userId, platform]);

  const list = Array.isArray(payload?.achievements) ? payload.achievements : [];
  const unlocked = list.filter((item) => item.unlocked);
  const serviceName = platform === 'ios' ? 'Game Center' : 'Google Play Games';

  return (
    <section className="rounded-[2.5rem] border border-white/10 bg-white/[0.03] p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-header text-2xl font-black uppercase italic tracking-tighter text-cyan-300">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2z" />
            </svg>
            Logros en {serviceName}
          </h2>
          <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/40">
            Sincronizados con los logros del sistema del teléfono · visibles en el perfil público
          </p>
        </div>
        <div className="flex overflow-hidden rounded-xl border border-white/10">
          <button
            type="button"
            onClick={() => setPlatform('android')}
            className={`px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${platform === 'android' ? 'bg-cyan-400/20 text-cyan-100' : 'text-white/35 hover:text-white'}`}
          >
            Google Play Games
          </button>
          <button
            type="button"
            onClick={() => setPlatform('ios')}
            className={`px-3 py-2 text-[8px] font-black uppercase tracking-widest transition ${platform === 'ios' ? 'bg-fuchsia-400/20 text-fuchsia-100' : 'text-white/35 hover:text-white'}`}
          >
            Game Center
          </button>
        </div>
      </div>

      {loading ? (
        <p className="py-8 text-center text-[10px] font-black uppercase tracking-widest text-white/35">Cargando logros del dispositivo…</p>
      ) : payload?.private ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-5 text-center text-[10px] font-black uppercase tracking-widest text-white/35">
          Este perfil es privado; sus logros no son visibles públicamente.
        </p>
      ) : list.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-5 text-center text-[10px] font-black uppercase tracking-widest text-white/35">
          Aún no hay logros sincronizados con {serviceName}.
        </p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-white/45">
            <span className="rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-1 text-emerald-200">{unlocked.length} desbloqueados</span>
            <span className="rounded-full border border-white/10 bg-black/30 px-3 py-1">{list.length} totales</span>
            <span className="rounded-full border border-cyan-300/25 bg-cyan-400/10 px-3 py-1 text-cyan-200">ID: {platform === 'ios' ? 'Game Center' : 'Play Games'}</span>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((item) => (
              <article
                key={`${platform}-${item.id}`}
                className={`flex items-start gap-3 rounded-2xl border p-3 ${item.unlocked ? 'border-emerald-300/25 bg-emerald-400/[0.06]' : 'border-white/10 bg-black/25 opacity-65'}`}
              >
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border ${item.unlocked ? 'border-emerald-300/35 bg-emerald-400/15 text-emerald-200' : 'border-white/10 bg-white/5 text-white/35'}`}>
                  <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2l2.2 4.6L19 8.2l-3.5 3.4.8 4.9L12 14.2 7.7 16.5l.8-4.9L5 8.2l4.8-.6L12 2z" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <h3 className="truncate font-header text-xs font-black uppercase tracking-tight text-white">{item.name}</h3>
                  <p className="mt-0.5 line-clamp-2 text-[9px] font-bold leading-relaxed text-white/45">{item.description}</p>
                  <p className="mt-1.5 text-[7px] font-black uppercase tracking-widest text-white/30">
                    {item.unlocked ? `Desbloqueado${item.unlockedAt ? ` · ${new Date(item.unlockedAt).toLocaleDateString('es-VE')}` : ''}` : 'Bloqueado'} · {item.platformId}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
