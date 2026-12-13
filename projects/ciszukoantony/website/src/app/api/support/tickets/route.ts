import { processSupport } from '@ciszunetwork/utils/support-server';
import { listSupportTickets } from '@ciszunetwork/utils/support-tickets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return listSupportTickets(request, 'ciszukoantony');
}

export async function POST(request: Request) {
  return processSupport(request, 'ciszukoantony');
}
