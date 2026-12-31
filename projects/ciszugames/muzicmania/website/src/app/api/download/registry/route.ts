import { NextResponse } from 'next/server';
import registry from '@/data/downloads-registry.json';
import mobileDownloads from '@/data/mobile-downloads.json';

function mobileEntries() {
  const changeLog = mobileDownloads.android.changelogUrl;
  const tag = mobileDownloads.android.releaseTag;
  const android = mobileDownloads.android;
  const ios = mobileDownloads.ios;
  const entries: Record<string, unknown>[] = [];
  const directs = (android as unknown as {
    directs?: Record<string, { available?: boolean; url?: string; fileName?: string; size?: number; sha256?: string; abi?: string; label?: string }>;
  }).directs;
  const variants: Array<[string, { available?: boolean; url?: string; fileName?: string; size?: number; sha256?: string; abi?: string; label?: string }]> =
    directs && Object.keys(directs).length > 0
      ? Object.entries(directs)
      : [['arm64', { ...android.direct, abi: 'arm64-v8a', label: 'ARM64' }]];
  for (const [key, variant] of variants) {
    entries.push({
      launcherVersion: android.version,
      mobileVersion: android.version,
      gameVersion: '1.0.0-beta',
      channel: android.channel,
      os: 'android',
      osLabel: `Android · ${variant.label || key}`,
      arch: key,
      format: 'apk',
      fileName: variant.fileName || `MuzicMania Android ${key}`,
      path: '',
      size: variant.size || 0,
      sha256: variant.sha256 || '',
      buildDate: android.buildDate,
      changelogUrl: changeLog,
      releaseTag: tag,
      available: Boolean(variant.available && variant.url),
      downloadUrl: variant.url || '',
      status: variant.available ? 'supported' : 'planned',
      storeUrl: android.play.url,
      storeAvailable: Boolean(android.play.available),
    });
  }
  entries.push({
    launcherVersion: android.version,
    mobileVersion: android.version,
    gameVersion: '1.0.0-beta',
    channel: android.channel,
    os: 'android',
    osLabel: 'Android',
    arch: 'arm64',
    format: 'play',
    fileName: 'Google Play',
    path: '',
    size: 0,
    sha256: '',
    buildDate: android.buildDate,
    changelogUrl: changeLog,
    releaseTag: tag,
    available: Boolean(android.play.available),
    downloadUrl: android.play.available ? android.play.url : '',
    status: android.play.available ? 'supported' : 'planned',
    storeUrl: android.play.url,
    storeAvailable: Boolean(android.play.available),
  });
  entries.push({
    launcherVersion: ios.version,
    mobileVersion: ios.version,
    gameVersion: '1.0.0-beta',
    channel: ios.channel,
    os: 'ios',
    osLabel: 'iOS',
    arch: 'arm64',
    format: 'appstore',
    fileName: 'App Store',
    path: '',
    size: 0,
    sha256: '',
    buildDate: ios.buildDate,
    changelogUrl: ios.changelogUrl,
    releaseTag: ios.releaseTag,
    available: Boolean(ios.appStore.available),
    downloadUrl: ios.appStore.available ? ios.appStore.url : '',
    status: ios.appStore.available ? 'supported' : 'planned',
    storeUrl: ios.appStore.url,
    storeAvailable: Boolean(ios.appStore.available),
  });
  return entries;
}

export async function GET() {
  const base = Array.isArray(registry) ? registry : [];
  return NextResponse.json([...mobileEntries(), ...base], {
    headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
