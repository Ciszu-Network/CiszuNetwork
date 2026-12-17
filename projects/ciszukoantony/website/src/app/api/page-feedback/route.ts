import { pageFeedbackGet, pageFeedbackPost } from '@ciszunetwork/utils/page-feedback';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = pageFeedbackGet('ciszukoantony');
export const POST = pageFeedbackPost('ciszukoantony');
