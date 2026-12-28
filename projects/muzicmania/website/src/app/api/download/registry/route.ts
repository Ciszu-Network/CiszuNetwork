import { NextResponse } from 'next/server';
import registry from '@/data/downloads-registry.json';
import mobileDownloads from '@/data/mobile-downloads.json';

function mobileEntries() {
  const changeLog = mobileDownloads.android.changelogUrl;
  const tag = mobileDownloads.android.releaseTag;
  const android = mobileDownloads.android;
  const ios = mobileDownloads.ios;
  const entries: Record<string, unknown>[] = [];
  entries.push({
    launcherVersion: android.version,
    mobileVersion: android.version,
    gameVersion: '1.0.0-beta',
    channel: android.channel,
    os: 'android',
    osLabel: 'Android',
    arch: 'arm64',
    format: 'apk',
    fileName: android.direct.fileName,
    path: '',
    size: android.direct.size,
    sha256: android.direct.sha256,
    buildDate: android.buildDate,
    changelogUrl: changeLog,
    releaseTag: tag,
    available: Boolean(android.direct.available && android.direct.url),
    downloadUrl: android.direct.url || '',
    status: android.direct.available ? 'supported' : 'planned',
    storeUrl: android.play.url,
    storeAvailable: Boolean(android.play.available),
  });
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
