import { redirect } from 'next/navigation';

/** Ruta antigua: MuzicMania ahora es subproyecto de Ciszugames. */
export default function MuzicManiaLegacyPage() {
  redirect('/projects/ciszugames/muzicmania');
}
