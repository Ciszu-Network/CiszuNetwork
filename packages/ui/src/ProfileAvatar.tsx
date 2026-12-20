'use client';

import React, { useEffect, useState, type ReactNode } from 'react';

export interface ProfileAvatarProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src' | 'alt' | 'onError'> {
  src?: string | null;
  alt?: string;
  /** Clases aplicadas tanto a la imagen como al contenedor del icono invitado. */
  className?: string;
  /** Contenido alternativo opcional cuando no hay avatar o la imagen falla. */
  fallback?: ReactNode;
  /** Clases del icono SVG de invitado por defecto. */
  guestIconClassName?: string;
}

/** Icono de usuario invitado compartido por las 4 webs. */
export function GuestAvatarIcon({ className = 'h-[60%] w-[60%]' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
    </svg>
  );
}

/**
 * Avatar de perfil resiliente: si la URL falta o falla al cargar, muestra el
 * mismo icono de usuario invitado en lugar del icono roto del navegador.
 */
export default function ProfileAvatar({
  src,
  alt = '',
  className = '',
  fallback,
  guestIconClassName,
  ...rest
}: ProfileAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <span
        className={`inline-flex items-center justify-center overflow-hidden text-current ${className}`}
        role="img"
        aria-label={alt || 'Invitado'}
      >
        {fallback ?? <GuestAvatarIcon className={guestIconClassName} />}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
      {...rest}
    />
  );
}
