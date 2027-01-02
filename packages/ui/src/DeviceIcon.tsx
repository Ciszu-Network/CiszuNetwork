'use client';

import React from 'react';

export type DeviceKind = 'windows' | 'apple' | 'android' | 'linux' | 'other' | 'desktop' | 'mobile' | 'tablet';

export function detectDeviceKind(label: string): DeviceKind {
  const value = String(label ?? '').toLowerCase();
  if (/windows|win32|win64/.test(value)) return 'windows';
  if (/iphone|ipad|ipod|mac|macos|os x|safari/.test(value)) return 'apple';
  if (/android/.test(value)) return 'android';
  if (/linux|ubuntu|fedora|debian|arch/.test(value)) return 'linux';
  if (/tablet/.test(value)) return 'tablet';
  if (/mobile|phone/.test(value)) return 'mobile';
  if (/desktop|pc/.test(value)) return 'desktop';
  return 'other';
}

/** Iconos oficiales simplificados para sistemas operativos/dispositivos en etiquetas de soporte. */
export function DeviceIcon({ device, size = 14, className = '' }: { device: string; size?: number; className?: string }) {
  const kind = detectDeviceKind(device);
  if (kind === 'windows') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor" aria-hidden="true">
        <path d="M3 5.5 10.5 4.4v7.1H3V5.5Zm8.4-1.2L21 3v8.5h-9.6V4.3ZM3 12.5h7.5v7.1L3 18.5v-6Zm8.4 0H21V21l-9.6-1.4v-7.1Z" />
      </svg>
    );
  }
  if (kind === 'apple') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor" aria-hidden="true">
        <path d="M16.5 12.5c0-2.4 2-3.6 2.1-3.7-1.2-1.7-3-1.9-3.6-2-1.5-.2-3 .9-3.8.9-.8 0-2-1-3.4-1-1.7 0-3.4 1-4.3 2.5-1.8 3.2-.5 8 1.3 10.6.9 1.3 1.9 2.7 3.3 2.6 1.3-.1 1.8-.8 3.4-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.2-2.6 1-1.5 1.4-3 1.5-3.1-.1 0-2.9-1.1-3.1-4.2ZM14 4.9c.7-.9 1.2-2.1 1.1-3.3-1 .1-2.3.7-3 1.6-.7.8-1.3 2-1.1 3.2 1.1.1 2.3-.6 3-1.5Z" />
      </svg>
    );
  }
  if (kind === 'android') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor" aria-hidden="true">
        <path d="M6.4 7.8 5.1 5.6c-.2-.3.1-.6.4-.4l1.4 2.2a8.7 8.7 0 0 1 10.2 0l1.4-2.2c.3-.2.6.1.4.4l-1.3 2.2A7.4 7.4 0 0 1 20 13H4a7.4 7.4 0 0 1 2.4-5.2ZM8.2 10.7a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8Zm7.6 0a.9.9 0 1 0 0-1.8.9.9 0 0 0 0 1.8ZM4 14h16v5.5A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5V14Zm-2.5 0A1.5 1.5 0 0 1 3 15.5v3a1.5 1.5 0 0 1-3 0v-3A1.5 1.5 0 0 1 1.5 14Zm21 0a1.5 1.5 0 0 1 1.5 1.5v3a1.5 1.5 0 0 1-3 0v-3a1.5 1.5 0 0 1 1.5-1.5Z" />
      </svg>
    );
  }
  if (kind === 'linux') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="currentColor" aria-hidden="true">
        <path d="M12 2c2.4 0 4.2 2 4.2 4.7 0 1.8.7 2.6 1.7 4.1 1.3 1.9 2.1 3.4 2.1 5.4 0 2.3-1.5 4.1-3.2 4.8-.5.2-.8-.1-1-.3-1.1-.5-2.3-.7-3.8-.7s-2.7.2-3.8.7c-.2.2-.5.5-1 .3C5.5 20.3 4 18.5 4 16.2c0-2 .8-3.5 2.1-5.4 1-1.5 1.7-2.3 1.7-4.1C7.8 4 9.6 2 12 2Zm-1.5 6.1a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm3 0a1 1 0 1 0 0-2 1 1 0 0 0 0 2Zm-1.5 1.3c-.8 0-1.5.7-1.5 1.5 0 .4.3.5.6.3.3-.1.6-.2.9-.2s.6.1.9.2c.3.2.6.1.6-.3 0-.8-.7-1.5-1.5-1.5Z" />
      </svg>
    );
  }
  if (kind === 'mobile') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <rect x="6" y="2" width="12" height="20" rx="2" /><path d="M11 18h2" />
      </svg>
    );
  }
  if (kind === 'tablet') {
    return (
      <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" /><path d="M12 17h.01" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" />
    </svg>
  );
}

export default DeviceIcon;
