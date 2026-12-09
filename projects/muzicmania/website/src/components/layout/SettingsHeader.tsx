'use client';

import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import { useAppStore } from '@/store';
import NotificationBell from '@/components/layout/NotificationBell';

/**
 * Cabecera mínima de las páginas de settings: campana de notificaciones de la
 * cuenta y acceso directo a la home. Se monta flotante para no romper los
 * layouts existentes.
 */
export default function SettingsHeader() {
  const { user } = useAppStore();
  return (
    <div className="absolute right-4 top-4 z-50 flex items-center gap-2">
      <NotificationBell userId={user?.id ?? null} />
      <Link
        href="/"
        title="Volver"
        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted transition-all hover:border-neon-blue/60 hover:text-ink"
      >
        <Icon name="home" size={16} />
      </Link>
    </div>
  );
}
