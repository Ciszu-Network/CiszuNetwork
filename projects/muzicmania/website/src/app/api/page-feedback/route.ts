import { pageFeedbackGet, pageFeedbackPost } from '@ciszunetwork/utils/page-feedback';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = pageFeedbackGet('muzicmania');
export const POST = pageFeedbackPost('muzicmania');
