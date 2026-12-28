import { NextRequest, NextResponse } from 'next/server';
import mobileDownloads from '@/data/mobile-downloads.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const format = (request.nextUrl.searchParams.get('format') || 'apk').toLowerCase();
  const data = mobileDownloads.android;
  if (format === 'play') {
    if (!data.play.available || !data.play.url) {
      return NextResponse.json({ error: 'La ficha de Google Play aún no está publicada.' }, { status: 404 });
    }
    return NextResponse.redirect(new URL(data.play.url, request.url), 307);
  }
  if (format === 'apk') {
    const direct = data.direct;
    if (!direct.available || !direct.url) {
      return NextResponse.json({ error: 'El APK directo de Android aún no está disponible para descarga pública.' }, { status: 404 });
    }
    const headers: Record<string, string> = { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' };
    if (direct.fileName) headers['Content-Disposition'] = `attachment; filename="${direct.fileName}"`;
    return NextResponse.redirect(new URL(direct.url, request.url), 307);
  }
  return NextResponse.json({ error: 'Formato Android no soportado. Usa apk o play.' }, { status: 400 });
}
