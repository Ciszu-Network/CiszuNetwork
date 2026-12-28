import { readPresence } from '@ciszunetwork/utils/presence-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return readPresence(request);
}
