import { redirect } from 'next/navigation';

/**
 * La configuración de MuzicMania vuelve al panel clásico con sidebar
 * (`/settings/profile`), que es el dashboard que existía antes de las cards.
 * Las demás secciones siguen accesibles desde su sidebar y por URL directa.
 */
export default function SettingsRedirect() {
  redirect('/settings/profile');
}
