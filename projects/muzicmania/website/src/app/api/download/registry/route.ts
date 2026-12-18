import { NextResponse } from 'next/server';
import registry from '@/data/downloads-registry.json';

export async function GET() {
  const releases = Array.isArray(registry) ? registry : [];
  return NextResponse.json(releases, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
}
