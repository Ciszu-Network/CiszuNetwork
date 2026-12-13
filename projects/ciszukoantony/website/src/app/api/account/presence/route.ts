import { readAccountPresence, updateAccountPresence } from '@ciszunetwork/utils/presence-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return readAccountPresence(request, 'ciszukoantony');
}

export async function PUT(request: Request) {
  return updateAccountPresence(request, 'ciszukoantony');
}
