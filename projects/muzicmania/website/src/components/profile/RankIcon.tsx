'use client';

import React from 'react';

type RankFamily = 'voice' | 'drum' | 'keys' | 'guitar' | 'baton' | 'synth' | 'note';

function familyFor(name: string): RankFamily {
  const value = name.toLowerCase();
  if (value === 'bass') return 'voice';
  if (value.includes('bass drum')) return 'drum';
  if (/(drum|timpani|snare|cymbal|gong|tambourine|marimba|vibraphone|glockenspiel|celesta|xylophone|kalimba|mbira|hang|waterphone|glass harmonica)/.test(value)) return 'drum';
  if (/(piano|organ|harpsichord|accordion)/.test(value)) return 'keys';
  if (/(guitar|acoustic|electric)/.test(value)) return 'guitar';
  if (/(baton|conductor|maestro|concertmaster|orchestra|symphony|philharmonic|ensemble|quartet|quintet|octet|chamber)/.test(value)) return 'baton';
  if (/(synth|sampler|sequencer|mixer|turntable|theremin|digital|analog|chiptune|techno|trance|house|dubstep|lo-fi)/.test(value)) return 'synth';
  if (/(a cappella|soprano|alto|tenor|baritone|mezzo|countertenor|choir|falsetto|bel canto|coloratura|aria|hymn|dirge|requiem|serenade|vocal)/.test(value)) return 'voice';
  return 'note';
}

const paths: Record<RankFamily, React.ReactNode> = {
  voice: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" /></>,
  drum: <><ellipse cx="12" cy="6" rx="8" ry="3" /><path d="M4 6v7c0 1.7 3.6 3 8 3s8-1.3 8-3V6M7 15l-2 6M17 15l2 6" /></>,
  keys: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M7 5v9M11 5v9M15 5v9M19 5v9" /></>,
  guitar: <><path d="M14 4l6 6M16 2l6 6M13 7l4 4" /><path d="M11 9a5 5 0 1 0 4 4l-4-4Z" /><path d="m6 18-2 2" /></>,
  baton: <><path d="M4 20 20 4M14 4h6v6" /><circle cx="5" cy="19" r="2" /></>,
  synth: <><path d="M3 12h3l2-6 4 12 3-9 2 3h4" /></>,
  note: <><path d="M9 18V5l10-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="16" cy="16" r="3" /></>,
};

export function RankIcon({ name, size = 14, className = '' }: { name: string; size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[familyFor(name)]}
    </svg>
  );
}
