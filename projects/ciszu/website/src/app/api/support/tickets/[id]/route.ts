import { deleteSupportTicket, getSupportTicket, updateSupportTicket } from '@ciszunetwork/utils/support-tickets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return getSupportTicket(request, 'ciszunetwork', id);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return updateSupportTicket(request, 'ciszunetwork', id);
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return deleteSupportTicket(request, 'ciszunetwork', id);
}
