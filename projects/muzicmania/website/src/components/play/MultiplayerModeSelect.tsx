'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Icon } from '@ciszu/ui';

type LocalSettings = {
  player1?: string;
  player2?: string;
  j1Keys?: string[];
  j2Keys?: string[];
  [key: string]: unknown;
};

const STORE_KEY = 'muzicmania.local.v1';
const DEFAULT_J1 = ['arrowleft', 'arrowdown', 'arrowup', 'arrowright'];
const DEFAULT_J2 = ['d', 'f', 'j', 'k'];
const KEY_LABEL: Record<string, string> = { arrowleft: '←', arrowdown: '↓', arrowup: '↑', arrowright: '→' };

function readSettings(): LocalSettings {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    return parsed && typeof parsed === 'object' ? parsed.settings || {} : {};
  } catch {
    return {};
  }
}

function writeSettings(patch: LocalSettings) {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || 'null') || { levels: [], settings: {}, createdAt: Date.now() };
    parsed.settings = { ...(parsed.settings || {}), ...patch };
    localStorage.setItem(STORE_KEY, JSON.stringify(parsed));
  } catch {}
}

function keyLabel(value: string) {
  return KEY_LABEL[value] || value.toUpperCase();
}

function decodeKey(value: string) {
  const raw = value.trim().toLowerCase();
  return KEY_LABEL[raw] ? raw : ({ '←': 'arrowleft', '↓': 'arrowdown', '↑': 'arrowup', '→': 'arrowright' }[raw] || raw);
}

export default function MultiplayerModeSelect({
  onOnline,
  onBack,
}: {
  onOnline: () => void;
  onBack: () => void;
}) {
  const initial = useMemo(readSettings, []);
  const [active, setActive] = useState<'select' | 'local'>('select');
  const [player1, setPlayer1] = useState(initial.player1 || '');
  const [player2, setPlayer2] = useState(initial.player2 || '');
  const [j1, setJ1] = useState<string[]>(initial.j1Keys?.length === 4 ? initial.j1Keys : DEFAULT_J1);
  const [j2, setJ2] = useState<string[]>(initial.j2Keys?.length === 4 ? initial.j2Keys : DEFAULT_J2);

  const save = (patch: LocalSettings) => writeSettings(patch);
  const updateKey = (player: 'j1' | 'j2', index: number, value: string) => {
    const next = (player === 'j1' ? [...j1] : [...j2]);
    next[index] = decodeKey(value) || (player === 'j1' ? DEFAULT_J1[index] : DEFAULT_J2[index]);
    if (player === 'j1') setJ1(next); else setJ2(next);
    save(player === 'j1' ? { j1Keys: next } : { j2Keys: next });
  };

  return (
    <div className="w-full max-w-5xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black uppercase tracking-widest text-white/60 transition hover:bg-white/10 hover:text-white">
          <Icon name="chevronRight" size={13} className="rotate-180" /> Volver al hub
        </button>
        <span className="rounded-full border border-neon-pink/30 bg-neon-pink/10 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-neon-pink">Multijugador</span>
      </div>

      <div className="mb-5 text-center">
        <h2 className="font-header text-3xl font-black uppercase tracking-tighter text-white sm:text-5xl">Elige cómo competir</h2>
        <p className="mx-auto mt-2 max-w-xl text-xs text-white/40">1 vs 1 local en el mismo equipo o salas online con 1v1, duos y tríos.</p>
      </div>

      {active === 'select' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setActive('local')}
            className="group relative overflow-hidden rounded-3xl border border-neon-cyan/25 bg-gradient-to-br from-neon-cyan/10 via-black/60 to-black/80 p-6 text-left transition hover:-translate-y-1 hover:border-neon-cyan/60"
          >
            <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-neon-cyan/10 text-neon-cyan">
              <Icon name="monitor" size={26} />
            </span>
            <h3 className="font-header text-2xl font-black uppercase text-white">1 vs 1 local</h3>
            <p className="mt-2 text-xs leading-relaxed text-white/45">Dos jugadores en el mismo equipo. J1 y J2 con controles y nombres configurables, guardados solo en este dispositivo.</p>
            <span className="mt-4 inline-flex rounded-full border border-neon-cyan/30 bg-neon-cyan/10 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-neon-cyan">Mismo equipo</span>
          </button>

          <button
            type="button"
            onClick={onOnline}
            className="group relative overflow-hidden rounded-3xl border border-neon-pink/25 bg-gradient-to-br from-neon-pink/10 via-black/60 to-black/80 p-6 text-left transition hover:-translate-y-1 hover:border-neon-pink/60"
          >
            <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-neon-pink/10 text-neon-pink">
              <Icon name="signal" size={26} />
            </span>
            <h3 className="font-header text-2xl font-black uppercase text-white">Salas online</h3>
            <p className="mt-2 text-xs leading-relaxed text-white/45">Crea o únete a salas con 1 vs 1, duos 2v2 y tríos 3v3. Chat, listas y estado en vivo.</p>
            <span className="mt-4 inline-flex rounded-full border border-neon-pink/30 bg-neon-pink/10 px-3 py-1 text-[8px] font-black uppercase tracking-widest text-neon-pink">Internet</span>
          </button>
        </div>
      ) : (
        <div className="rounded-3xl border border-neon-cyan/20 bg-black/45 p-5 sm:p-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[8px] font-black uppercase tracking-[0.25em] text-neon-cyan">Multijugador local</p>
              <h3 className="font-header text-3xl font-black uppercase tracking-tighter text-white">1 vs 1 en el mismo equipo</h3>
            </div>
            <button type="button" onClick={() => setActive('select')} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[8px] font-black uppercase tracking-widest text-white/50 hover:text-white">Cambiar modo</button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="mb-2 text-[8px] font-black uppercase tracking-widest text-white/35">Jugador 1</p>
              <input
                value={player1}
                onChange={(event) => { setPlayer1(event.target.value); save({ player1: event.target.value.slice(0, 24) }); }}
                placeholder="Invitado"
                maxLength={24}
                className="mb-3 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-neon-cyan/60"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {j1.map((key, index) => (
                  <input key={`j1-${index}`} value={keyLabel(key)} onChange={(event) => updateKey('j1', index, event.target.value)} maxLength={12} className="rounded-lg border border-white/10 bg-black/40 px-1 py-1.5 text-center text-[10px] text-white outline-none focus:border-neon-cyan/60" />
                ))}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <p className="mb-2 text-[8px] font-black uppercase tracking-widest text-white/35">Jugador 2</p>
              <input
                value={player2}
                onChange={(event) => { setPlayer2(event.target.value); save({ player2: event.target.value.slice(0, 24) }); }}
                placeholder="Invitado J2"
                maxLength={24}
                className="mb-3 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-neon-pink/60"
              />
              <div className="grid grid-cols-4 gap-1.5">
                {j2.map((key, index) => (
                  <input key={`j2-${index}`} value={keyLabel(key)} onChange={(event) => updateKey('j2', index, event.target.value)} maxLength={12} className="rounded-lg border border-white/10 bg-black/40 px-1 py-1.5 text-center text-[10px] text-white outline-none focus:border-neon-pink/60" />
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.025] p-4">
            <p className="max-w-xl text-[11px] leading-relaxed text-white/45">
              El 1 vs 1 local se juega desde el launcher de MuzicMania, en Modo offline → Multijugador. Los nombres y controles guardados aquí se comparten con el launcher.
            </p>
            <Link href="/download" className="inline-flex items-center gap-2 rounded-xl border border-neon-cyan/40 bg-neon-cyan/10 px-4 py-2.5 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan/20">
              <Icon name="download" size={14} /> Abrir launcher
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
