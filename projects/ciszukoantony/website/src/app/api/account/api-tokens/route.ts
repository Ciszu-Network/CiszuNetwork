import { createApiTokenHandlers } from '@ciszunetwork/utils/api-token-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const handlers = createApiTokenHandlers('ciszukoantony');

export async function GET(request: Request) {
  return handlers.list(request);
}

export async function POST(request: Request) {
  return handlers.create(request);
}
