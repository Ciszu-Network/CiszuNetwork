import { createApiTokenHandlers } from '@ciszunetwork/utils/api-token-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const handlers = createApiTokenHandlers('ciszukoantony');

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handlers.getItem(request, id);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handlers.patchItem(request, id);
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handlers.deleteItem(request, id);
}
