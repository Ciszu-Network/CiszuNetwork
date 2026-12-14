'use client';

import React from 'react';

/**
 * Marco del avatar: degradado configurable por el usuario.
 * El valor se guarda en `profiles.profile_frame` (muzicmania) y se comparte
 * con las tarjetas de perfil para que el marco sea consistente.
 */
export const PROFILE_FRAMES = [
  { id: 'muzicmania', label: 'MuzicMania', gradient: 'linear-gradient(135deg,#00f0ff,#7c3aed,#ff33cc)' },
  { id: 'aurora', label: 'Aurora', gradient: 'linear-gradient(135deg,#6ee7b7,#22d3ee,#8b5cf6)' },
  { id: 'sunset', label: 'Atardecer', gradient: 'linear-gradient(135deg,#fcd34d,#f97316,#f43f5e)' },
  { id: 'ocean', label: 'Océano', gradient: 'linear-gradient(135deg,#7dd3fc,#3b82f6,#2dd4bf)' },
  { id: 'ember', label: 'Brasa', gradient: 'linear-gradient(135deg,#fde047,#f97316,#dc2626)' },
  { id: 'prism', label: 'Prisma', gradient: 'linear-gradient(135deg,#e879f9,#67e8f9,#bef264)' },
  { id: 'monochrome', label: 'Monocromo', gradient: 'linear-gradient(135deg,#ffffff,#a1a1aa,#3f3f46)' },
  { id: 'royal', label: 'Royal', gradient: 'linear-gradient(135deg,#fcd34d,#a855f7,#d946ef)' },
] as const;

export type ProfileFrameId = (typeof PROFILE_FRAMES)[number]['id'];

export function profileFrameGradient(frame?: string | null): string {
  return PROFILE_FRAMES.find((entry) => entry.id === frame)?.gradient ?? PROFILE_FRAMES[0].gradient;
}

export interface ProfileFrameProps {
  frame?: string | null;
  children: React.ReactNode;
  className?: string;
  innerClassName?: string;
  padding?: number;
}

/** Anillo degradado alrededor de un avatar; el hijo conserva su propio tamaño. */
export function ProfileFrame({
  frame,
  children,
  className = '',
  innerClassName = '',
  padding = 3,
}: ProfileFrameProps) {
  return (
    <span
      className={`relative inline-flex shrink-0 rounded-full ${className}`}
      style={{ padding, backgroundImage: profileFrameGradient(frame) }}
      data-profile-frame={frame ?? 'muzicmania'}
    >
      <span className={`block overflow-hidden rounded-full bg-black ${innerClassName}`}>{children}</span>
    </span>
  );
}
