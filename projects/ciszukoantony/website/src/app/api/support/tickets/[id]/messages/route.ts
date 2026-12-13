import { sendSupportMessage } from '@ciszunetwork/utils/support-tickets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return sendSupportMessage(request, 'ciszukoantony', id);
}
