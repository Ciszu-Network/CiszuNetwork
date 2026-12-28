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

export async function GET(request: NextRequest) {
  const platformParam = (request.nextUrl.searchParams.get('platform') || 'android').toLowerCase();
  const platform = platformParam === 'ios' ? 'ios' : 'android';
  const latest = platformPayload(platform);
  return NextResponse.json({
    platform,
    generatedAt: mobileDownloads.generatedAt,
    latest,
    android: platformPayload('android'),
    ios: platformPayload('ios'),
  }, { headers: { 'Cache-Control': 'no-store' } });
}
