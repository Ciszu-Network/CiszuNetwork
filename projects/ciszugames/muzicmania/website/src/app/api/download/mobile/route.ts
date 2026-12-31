import { NextRequest, NextResponse } from 'next/server';
import mobileDownloads from '@/data/mobile-downloads.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function platformPayload(platform: 'android' | 'ios') {
  if (platform === 'android') {
    const data = mobileDownloads.android;
    const directAvailable = Boolean(data.direct?.available && data.direct?.url);
    const playAvailable = Boolean(data.play?.available && data.play?.url);
    const available = directAvailable || playAvailable;
    return {
      platform: 'android',
      version: data.version,
      versionCode: data.versionCode,
      channel: data.channel,
      buildDate: data.buildDate,
      minSdk: data.minSdk,
      targetSdk: data.targetSdk,
      requirement: data.requirement,
      architectures: data.architectures,
      status: data.status,
      notes: data.notes,
      changelogUrl: data.changelogUrl,
      releaseTag: data.releaseTag,
      available,
      direct: data.direct,
      directs: (data as unknown as { directs?: unknown }).directs ?? null,
      play: data.play,
      storeUrl: playAvailable ? data.play.url : '',
      artifact: {
        type: directAvailable ? 'apk' : playAvailable ? 'play' : 'apk',
        available: directAvailable || playAvailable,
        url: directAvailable ? data.direct.url : '',
      },
      storeAvailable: playAvailable,
      apkAvailable: directAvailable,
    };
  }
  const data = mobileDownloads.ios;
  const appStoreAvailable = Boolean(data.appStore?.available && data.appStore?.url);
  return {
    platform: 'ios',
    version: data.version,
    buildNumber: data.buildNumber,
    channel: data.channel,
    buildDate: data.buildDate,
    minIos: data.minIos,
    requirement: data.requirement,
    architectures: data.architectures,
    status: data.status,
    notes: data.notes,
    changelogUrl: data.changelogUrl,
    releaseTag: data.releaseTag,
    available: appStoreAvailable,
    appStore: data.appStore,
    direct: { available: false, url: '' },
    play: { available: false, url: '' },
    storeUrl: appStoreAvailable ? data.appStore.url : '',
    artifact: {
      type: 'appstore',
      available: appStoreAvailable,
      url: appStoreAvailable ? data.appStore.url : '',
    },
    storeAvailable: appStoreAvailable,
    apkAvailable: false,
  };
}

function semverParts(value: string): [number, number, number, string] {
  const text = String(value || '').slice(0, 64).toLowerCase();
  let index = 0;
  while (index < text.length) {
    const code = text.charCodeAt(index);
    if (code >= 48 && code <= 57) break;
    index += 1;
  }
  const readNumber = (): number | null => {
    const start = index;
    while (index < text.length) {
      const code = text.charCodeAt(index);
      if (code < 48 || code > 57) break;
      index += 1;
    }
    if (index === start || index - start > 6) return null;
    return Number(text.slice(start, index));
  };
  const major = readNumber();
  if (major === null || text.charAt(index) !== '.') return [0, 0, 0, ''];
  index += 1;
  const minor = readNumber();
  if (minor === null || text.charAt(index) !== '.') return [0, 0, 0, ''];
  index += 1;
  const patch = readNumber();
  if (patch === null) return [0, 0, 0, ''];
  let suffix = '';
  if (text.charAt(index) === '-') {
    index += 1;
    const start = index;
    while (index < text.length) {
      const code = text.charCodeAt(index);
      const digit = code >= 48 && code <= 57;
      const letter = code >= 97 && code <= 122;
      if (!digit && !letter && code !== 46) break;
      index += 1;
    }
    suffix = text.slice(start, index);
  }
  return [major, minor, patch, suffix];
}

function compareSemver(left: string, right: string): number {
  const a = semverParts(left);
  const b = semverParts(right);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] > b[index] ? 1 : -1;
  }
  if (a[3] === b[3]) return 0;
  if (!a[3]) return 1;
  if (!b[3]) return -1;
  return a[3].localeCompare(b[3]);
}

export async function GET(request: NextRequest) {
  const platformParam = (request.nextUrl.searchParams.get('platform') || 'android').toLowerCase();
  const platform = platformParam === 'ios' ? 'ios' : 'android';
  const installedVersion = (request.nextUrl.searchParams.get('version') || '').trim();
  const installedVersionCode = Number(request.nextUrl.searchParams.get('versionCode') || 0);
  const latest = platformPayload(platform);
  const versionIsNewer = Boolean(installedVersion) && compareSemver(String(latest.version || ''), installedVersion) > 0;
  const codeIsNewer = Number(latest.versionCode || 0) > 0
    && Number.isFinite(installedVersionCode)
    && installedVersionCode > 0
    && Number(latest.versionCode || 0) > installedVersionCode;
  return NextResponse.json({
    platform,
    generatedAt: mobileDownloads.generatedAt,
    currentVersion: installedVersion || null,
    currentVersionCode: installedVersionCode > 0 ? installedVersionCode : null,
    updateAvailable: Boolean(versionIsNewer || codeIsNewer),
    mandatory: Boolean(versionIsNewer || codeIsNewer),
    latest,
    android: platformPayload('android'),
    ios: platformPayload('ios'),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
