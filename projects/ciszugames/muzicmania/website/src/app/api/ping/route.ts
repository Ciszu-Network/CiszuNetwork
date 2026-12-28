import { NextResponse } from 'next/server';

const CACHE = { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' };

export async function HEAD() {
  return new NextResponse(null, { status: 200, headers: CACHE });
}

export async function GET() {
  return NextResponse.json({ status: 'ok' }, { headers: CACHE });
}
