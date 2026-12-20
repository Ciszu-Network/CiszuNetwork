import { NextResponse } from 'next/server';
import { clearSession, getSessionData, publicOriginFromRequest } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  const session = await getSessionData();
  if (session) {
    await logAudit({ event: 'logout', actorId: session.id, actorName: session.name });
  }
  await clearSession();
  // Al cerrar sesión (manual o automática) SIEMPRE se vuelve al home de la web
  // en el mismo host público que atendió la petición (fachada/Worker).
  return NextResponse.redirect(new URL('/', publicOriginFromRequest(request)));
}
