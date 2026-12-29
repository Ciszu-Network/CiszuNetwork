import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Proveedores OAuth disponibles para el login móvil.
 * No expone secretos: solo indica qué botones debe mostrar la app.
 * Google y GitHub pasan por el proxy OAuth de CISZU ID; Apple se activa con
 * NEXT_PUBLIC_APPLE_OAUTH_ENABLED=true cuando el proveedor esté configurado.
 */
export async function GET() {
  const appleEnabled =
    process.env.NEXT_PUBLIC_APPLE_OAUTH_ENABLED === 'true' ||
    Boolean(process.env.APPLE_OAUTH_CLIENT_ID);
  return NextResponse.json(
    {
      google: true,
      github: true,
      apple: appleEnabled,
      webBase: process.env.NEXT_PUBLIC_SITE_URL || '',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
