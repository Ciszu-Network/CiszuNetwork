import { readAccountPresence, updateAccountPresence } from '@ciszunetwork/utils/presence-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return readAccountPresence(request, 'ciszunetwork');
}

export async function PUT(request: Request) {
  return updateAccountPresence(request, 'ciszunetwork');
}
