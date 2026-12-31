import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import registryData from '@/data/downloads-registry.json';

const VALID_ARCH = new Set(['x64', 'arm64']);

interface RegistryEntry {
  launcherVersion: string;
  gameVersion: string;
  channel: string;
  os: string;
  arch: string;
  format?: string;
  fileName: string;
  path: string;
  releaseTag?: string;
  remoteFileName?: string;
}

function readRegistry(): RegistryEntry[] {
  return Array.isArray(registryData) ? (registryData as RegistryEntry[]) : [];
}

function selectEntry(entries: RegistryEntry[], arch: string, version?: string, channel?: string) {
  return entries
    .filter((entry) => {
      if (entry.os !== 'macos' || entry.arch !== arch) return false;
      if ((entry.format || 'dmg').toLowerCase() !== 'dmg') return false;
      if (version && entry.launcherVersion !== version) return false;
      if (channel && entry.channel !== channel) return false;
      return true;
    })
    .sort((a, b) => {
      const byVersion = b.launcherVersion.localeCompare(a.launcherVersion, undefined, { numeric: true });
      if (byVersion !== 0) return byVersion;
      if (a.channel !== b.channel) {
        if (a.channel === 'release') return -1;
        if (b.channel === 'release') return 1;
        if (a.channel === 'beta') return -1;
        if (b.channel === 'beta') return 1;
      }
      return 0;
    })[0];
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const arch = (searchParams.get('arch') || 'x64').toLowerCase();
    const version = searchParams.get('version') || undefined;
    const channel = searchParams.get('channel') || undefined;
    if (!VALID_ARCH.has(arch)) {
      return NextResponse.json({ error: `Arquitectura macOS no válida: ${arch}` }, { status: 404 });
    }
    const entry = selectEntry(readRegistry(), arch, version, channel);
    if (!entry) {
      return NextResponse.json({ error: `Todavía no hay un DMG macOS (${arch}) publicado.` }, { status: 404 });
    }
    if (entry.releaseTag) {
      const releaseUrl = `https://github.com/Ciszu-Network/CiszuNetwork/releases/download/${encodeURIComponent(entry.releaseTag)}/${encodeURIComponent(entry.remoteFileName || entry.fileName)}`;
      const redirect = NextResponse.redirect(releaseUrl, 307);
      redirect.headers.set('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
      return redirect;
    }
    const publicPath = path.join(process.cwd(), 'public', 'downloads', entry.path);
    if (fs.existsSync(publicPath)) {
      const fileBuffer = fs.readFileSync(publicPath);
      return new NextResponse(fileBuffer, {
        headers: {
          'Content-Disposition': `attachment; filename="${entry.fileName}"`,
          'Content-Type': 'application/octet-stream',
          'Cache-Control': 'public, s-maxage=3600',
        },
      });
    }
    return NextResponse.json({ error: 'El DMG macOS no está disponible.' }, { status: 404 });
  } catch {
    return NextResponse.json({ error: 'No se pudo procesar la descarga macOS' }, { status: 500 });
  }
}
