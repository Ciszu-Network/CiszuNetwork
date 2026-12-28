/**
 * Detección y puente del runtime móvil (MuzicMania Mobile, Tauri v2 Android/iOS).
 *
 * La app móvil abre la web con `/mobile-bootstrap`, que guarda la marca
 * `muzic_mobile_runtime` en localStorage y define `window.__MUZIC_MOBILE__`.
 * Un navegador normal en teléfono NO es app móvil: solo activa el modo
 * responsive y los avisos de descarga.
 */

export type MobilePlatform = 'android' | 'ios' | 'desktop' | 'unknown';
export type MobileDeviceType = 'mobile' | 'tablet' | 'desktop';

export interface MobileAppRuntime {
  active: boolean;
  platform: MobilePlatform;
  deviceType: MobileDeviceType;
  version: string;
  model: string;
  osVersion: string;
  deviceId: string;
  safeAreaTop: number;
  safeAreaBottom: number;
  hasNotch: boolean;
}

const RUNTIME_KEY = 'muzic_mobile_runtime';
const DEVICE_KEY = 'muzic_mobile_device_id';

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getMobileDeviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    const existing = window.localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const generated = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `mz-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(DEVICE_KEY, generated);
    return generated;
  } catch {
    return '';
  }
}

function safeArea(edge: 'top' | 'bottom'): number {
  if (typeof document === 'undefined') return 0;
  try {
    const probe = document.createElement('div');
    probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;height:env(safe-area-inset-${edge},0px);width:0;`;
    document.body.appendChild(probe);
    const value = probe.getBoundingClientRect().height || 0;
    probe.remove();
    return Math.round(value);
  } catch {
    return 0;
  }
}

export function detectUaPlatform(ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): {
  platform: MobilePlatform;
  deviceType: MobileDeviceType;
  isMobileBrowser: boolean;
} {
  const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isIphone = /iPhone|iPod/i.test(ua);
  const isTablet = isIpad || (/Android/i.test(ua) && !/Mobile/i.test(ua));
  const platform: MobilePlatform = isIphone || isIpad ? 'ios' : isAndroid ? 'android' : 'desktop';
  const deviceType: MobileDeviceType = isTablet ? 'tablet' : isIphone || /Mobile/i.test(ua) ? 'mobile' : 'desktop';
  const isMobileBrowser = platform !== 'desktop' || deviceType !== 'desktop';
  return { platform, deviceType, isMobileBrowser };
}

export function getMobileAppRuntime(): MobileAppRuntime {
  const base = {
    active: false,
    platform: 'unknown' as MobilePlatform,
    deviceType: 'desktop' as MobileDeviceType,
    version: '',
    model: '',
    osVersion: '',
    deviceId: '',
    safeAreaTop: 0,
    safeAreaBottom: 0,
    hasNotch: false,
  };
  if (typeof window === 'undefined') return base;
  const runtimeWindow = window as unknown as {
    __MUZIC_MOBILE__?: Partial<MobileAppRuntime> & { device?: { platform?: string; model?: string; osVersion?: string; isTablet?: boolean } };
  };
  let stored: Partial<MobileAppRuntime> | null = null;
  try {
    const raw = window.localStorage.getItem(RUNTIME_KEY);
    if (raw) stored = JSON.parse(raw) as Partial<MobileAppRuntime>;
  } catch {
    stored = null;
  }
  const injected = runtimeWindow.__MUZIC_MOBILE__ || null;
  if (!stored && !injected) return base;
  const device = injected?.device || null;
  const ua = detectUaPlatform();
  const platform = ((stored?.platform || injected?.platform || device?.platform || ua.platform) as MobilePlatform) || 'unknown';
  const deviceType = ((stored?.deviceType || injected?.deviceType || (device?.isTablet ? 'tablet' : ua.deviceType)) as MobileDeviceType) || 'mobile';
  const safeTop = safeArea('top');
  const safeBottom = safeArea('bottom');
  return {
    active: true,
    platform: platform === 'desktop' ? 'unknown' : platform,
    deviceType,
    version: String(stored?.version || injected?.version || ''),
    model: String(stored?.model || device?.model || ''),
    osVersion: String(stored?.osVersion || device?.osVersion || ''),
    deviceId: stored?.deviceId || getMobileDeviceId(),
    safeAreaTop: safeTop,
    safeAreaBottom: safeBottom,
    hasNotch: safeTop > 24 || safeBottom > 20,
  };
}

export function isMobileApp(): boolean {
  return getMobileAppRuntime().active;
}

export function isMobileBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  if (isMobileApp()) return false;
  const ua = detectUaPlatform();
  if (ua.isMobileBrowser) return true;
  try {
    return window.matchMedia('(pointer: coarse)').matches && window.innerWidth <= 1024;
  } catch {
    return window.innerWidth <= 768;
  }
}

type NativeInvoke = <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;

function nativeInvoke(): NativeInvoke | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    __TAURI__?: { core?: { invoke?: NativeInvoke } };
    __TAURI_INTERNALS__?: { invoke?: NativeInvoke };
  };
  if (w.__TAURI__?.core?.invoke) return w.__TAURI__.core.invoke.bind(w.__TAURI__.core);
  if (w.__TAURI_INTERNALS__?.invoke) return w.__TAURI_INTERNALS__.invoke.bind(w.__TAURI_INTERNALS__);
  return null;
}

export async function invokeMobileNative<T = unknown>(cmd: string, args: Record<string, unknown> = {}): Promise<T | null> {
  const fn = nativeInvoke();
  if (!fn) return null;
  try {
    return await fn<T>(cmd, args);
  } catch {
    return null;
  }
}

export interface MobileBrowserDetail {
  url: string;
  title?: string;
}

/** Abre una URL dentro de la app: navegador in-app nativo o overlay web. */
export function openInAppBrowser(url: string, title?: string): boolean {
  if (typeof window === 'undefined') return false;
  const detail: MobileBrowserDetail = { url, title };
  // Si existe host de navegador in-app en la página, lo usa primero.
  const event = new CustomEvent<MobileBrowserDetail>('ciszu:in-app-browser', { detail, cancelable: true });
  const notCancelled = window.dispatchEvent(event);
  if (!notCancelled) return true;
  const target = url;
  if (isMobileApp()) {
    void invokeMobileNative('mobile_open_in_app_browser', { url: target }).then((result) => {
      if (!result) window.open(target, '_blank', 'noopener,noreferrer');
    });
    return true;
  }
  window.open(target, '_blank', 'noopener,noreferrer');
  return true;
}

export interface SharePayload {
  title?: string;
  text: string;
  url?: string;
}

export async function shareContent(payload: SharePayload): Promise<'native' | 'web' | 'copied' | 'failed'> {
  if (typeof window === 'undefined') return 'failed';
  const native = await invokeMobileNative('mobile_share', {
    title: payload.title || '',
    text: payload.text,
    url: payload.url || '',
  });
  if (native) return 'native';
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: payload.title, text: payload.text, url: payload.url });
      return 'web';
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return 'web';
  }
  try {
    await navigator.clipboard.writeText(payload.url || payload.text);
    return 'copied';
  } catch {
    return 'failed';
  }
}

export async function requestNativeReview(): Promise<boolean> {
  const result = await invokeMobileNative<{ requested?: boolean }>('mobile_request_review', {});
  if (result && result.requested) return true;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ciszu:request-review'));
  }
  return false;
}

export function getMobileAppVersionLabel(): string {
  const runtime = getMobileAppRuntime();
  if (!runtime.active) return '';
  return `MuzicMania Mobile ${runtime.version || '1.0.0-beta'} · ${runtime.platform === 'ios' ? 'iOS' : runtime.platform === 'android' ? 'Android' : 'Móvil'}`;
}
