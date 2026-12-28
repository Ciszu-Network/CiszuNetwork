import { NextRequest, NextResponse } from 'next/server';
import mobileDownloads from '@/data/mobile-downloads.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const format = (request.nextUrl.searchParams.get('format') || 'appstore').toLowerCase();
  const data = mobileDownloads.ios;
  if (format === 'appstore') {
    if (!data.appStore.available || !data.appStore.url) {
      return NextResponse.json({ error: 'La ficha de App Store aún no está publicada.' }, { status: 404 });
    }
    return NextResponse.redirect(data.appStore.url, 307);
  }
  return NextResponse.json({ error: 'Formato iOS no soportado. Usa appstore.' }, { status: 400 });
}
