'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import MainLayout from '@/components/templates/MainLayout';
import { resolveAssetPath } from '@ciszunetwork/cdn';
import { FabRestore, useToast, isLauncherEntry } from '@ciszu/ui';
import InstallPdwaInline from '@/components/InstallPdwaInline';
import QuickDocks from '@/components/molecules/QuickDocks';
import { motion, AnimatePresence } from 'framer-motion';
import { useAppStore } from '@/store';
import { usePageTitle } from '@/lib/usePageTitle';
import { useT } from '@/hooks/useT';
import { openExternalOrCheckout } from '@/lib/embedNav';
// Iconos personalizados SVGs de Sistemas Operativos
const WindowsIcon = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
    <path d="M0 3.449L9.75 2.1v9.45H0V3.449zM0 12.45h9.75v9.45L0 20.551v-8.102zM10.95 1.937L24 0v11.55H10.95V1.937zM10.95 12.45H24v11.55l-13.05-1.937v-9.613z" />
  </svg>
);

const AppleIcon = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 4.17c.66-.81 1.11-1.93.99-3.06-1 .04-2.22.67-2.94 1.5-.64.74-1.2 1.88-1.05 2.99 1.11.09 2.24-.55 3-1.43z" />
  </svg>
);

const LinuxIcon = () => (
  <svg role="img" viewBox="0 0 24 24" className="w-full h-full" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M12.504 0c-.155 0-.315.008-.48.021-4.226.333-3.105 4.807-3.17 6.298-.076 1.092-.3 1.953-1.05 3.02-.885 1.051-2.127 2.75-2.716 4.521-.278.832-.41 1.684-.287 2.489a.424.424 0 00-.11.135c-.26.268-.45.6-.663.839-.199.199-.485.267-.797.4-.313.136-.658.269-.864.68-.09.189-.136.394-.132.602 0 .199.027.4.055.536.058.399.116.728.04.97-.249.68-.28 1.145-.106 1.484.174.334.535.47.94.601.81.2 1.91.135 2.774.6.926.466 1.866.67 2.616.47.526-.116.97-.464 1.208-.946.587-.003 1.23-.269 2.26-.334.699-.058 1.574.267 2.577.2.025.134.063.198.114.333l.003.003c.391.778 1.113 1.132 1.884 1.071.771-.06 1.592-.536 2.257-1.306.631-.765 1.683-1.084 2.378-1.503.348-.199.629-.469.649-.853.023-.4-.2-.811-.714-1.376v-.097l-.003-.003c-.17-.2-.25-.535-.338-.926-.085-.401-.182-.786-.492-1.046h-.003c-.059-.054-.123-.067-.188-.135a.357.357 0 00-.19-.064c.431-1.278.264-2.55-.173-3.694-.533-1.41-1.465-2.638-2.175-3.483-.796-1.005-1.576-1.957-1.56-3.368.026-2.152.236-6.133-3.544-6.139z"/>
  </svg>
);

const AndroidIcon = () => (
  <svg role="img" viewBox="0 0 24 24" className="w-full h-full" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
    <path d="M18.4395 5.5586c-.675 1.1664-1.352 2.3318-2.0274 3.498-.0366-.0155-.0742-.0286-.1113-.043-1.8249-.6957-3.484-.8-4.42-.787-1.8551.0185-3.3544.4643-4.2597.8203-.084-.1494-1.7526-3.021-2.0215-3.4864a1.1451 1.1451 0 00-.1406-.1914c-.3312-.364-.9054-.4859-1.379-.203-.475.282-.7136.9361-.3886 1.5019 1.9466 3.3696-.0966-.2158 1.9473 3.3593.0172.031-.4946.2642-1.3926 1.0177C2.8987 12.176.452 14.772 0 18.9902h24c-.119-1.1108-.3686-2.099-.7461-3.0683-.7438-1.9118-1.8435-3.2928-2.7402-4.1836a12.1048 12.1048 0 00-2.1309-1.6875c.6594-1.122 1.312-2.2559 1.9649-3.3848.2077-.3615.1886-.7956-.0079-1.1191a1.1001 1.1001 0 00-.8515-.5332c-.5225-.0536-.9392.3128-1.0488.5449zm-.0391 8.461c.3944.5926.324 1.3306-.1563 1.6503-.4799.3197-1.188.0985-1.582-.4941-.3944-.5927-.324-1.3307.1563-1.6504.4727-.315 1.1812-.1086 1.582.4941zM7.207 13.5273c.4803.3197.5506 1.0577.1563 1.6504-.394.5926-1.1038.8138-1.584.4941-.48-.3197-.5503-1.0577-.1563-1.6504.4008-.6021 1.1087-.8106 1.584-.4941z"/>
  </svg>
);

const MonitorIcon = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
    <line x1="8" y1="21" x2="16" y2="21"></line>
    <line x1="12" y1="17" x2="12" y2="21"></line>
  </svg>
);

const TerminalIcon = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="4 17 10 11 4 5"></polyline>
    <line x1="12" y1="19" x2="20" y2="19"></line>
  </svg>
);

const LayersIcon = () => (
  <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 2 7 12 12 22 7 12 2"></polygon>
    <polyline points="2 12 12 17 22 12"></polyline>
    <polyline points="2 17 12 22 22 17"></polyline>
  </svg>
);

const MobileIcon = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="5" y="2" width="14" height="20" rx="2" ry="2" />
    <line x1="12" y1="18" x2="12" y2="18" />
  </svg>
);

const WrenchIcon = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
  </svg>
);

const VersionIcon = () => (
  <svg viewBox="0 0 24 24" className="w-6 h-6 fill-none shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 18 22 12 16 6" />
    <polyline points="8 6 2 12 8 18" />
  </svg>
);

const DownloadIcon = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
    <polyline points="7 10 12 15 17 10"></polyline>
    <line x1="12" y1="15" x2="12" y2="3"></line>
  </svg>
);

const DownloadOverlay = ({ onClose }: { onClose: () => void }) => {
  const t = useT();
  return (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-[9999] bg-black/90 flex flex-col items-center justify-center gap-8"
    onClick={onClose}
  >
    <motion.div
      initial={{ scale: 0.5, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ delay: 0.2, type: 'spring', stiffness: 150 }}
      className="flex flex-col items-center gap-6"
    >
      <div className="w-24 h-24 drop-shadow-[0_0_40px_rgba(0,212,255,0.6)]">
        <img
          src={resolveAssetPath('projects/muzicmania/content/logos/images/not-outline/isotype/color/muzicmania_logo_isotipo_notoutline_color_ztransparent_cpurple.svg')}
          alt="MuzicMania"
          className="w-full h-full object-contain"
        />
      </div>
      <motion.h2
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.4 }}
        className="text-4xl md:text-6xl font-header font-black uppercase tracking-tighter bg-gradient-to-r from-neon-blue via-neon-purple to-neon-pink bg-clip-text text-transparent"
      >
        {t.pages.download.thanksTitle}
      </motion.h2>
      <motion.p
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.6 }}
        className="text-neon-cyan font-black tracking-[0.3em] uppercase text-xs"
      >
        {t.pages.download.preparing}
      </motion.p>
      <motion.p
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.8 }}
        className="text-gray-600 font-bold tracking-[0.2em] uppercase text-[10px]"
      >
        {t.pages.download.clickAnywhere}
      </motion.p>
    </motion.div>
  </motion.div>
  );
};

const InfoCard = ({ title, desc, icon, glowClass, iconClass }: { title: string; desc: string; icon: React.ReactNode; glowClass: string; iconClass: string }) => (
  <div className="bg-white/5 border border-white/10 rounded-3xl p-8 hover:border-white/20 transition-all flex gap-6 items-start relative group overflow-hidden">
    <div className={`absolute top-0 right-0 w-24 h-24 blur-xl rounded-full ${glowClass}`} />
    <div className={`w-12 h-12 rounded-2xl bg-black border border-white/10 flex items-center justify-center p-3 shrink-0 ${iconClass}`}>
      {icon}
    </div>
    <div className="space-y-2 relative z-10">
      <h3 className="font-header font-black uppercase text-sm tracking-widest text-white italic">{title}</h3>
      <p className="text-gray-400 text-xs font-bold leading-relaxed">{desc}</p>
    </div>
  </div>
);

interface ReleaseEntry {
  launcherVersion: string;
  mobileVersion?: string;
  gameVersion: string;
  channel: string;
  os: string;
  osLabel: string;
  arch: string;
  format?: string;
  status?: string;
  fileName: string;
  path: string;
  size: number;
  sha256: string;
  buildDate: string;
  changelogUrl: string;
  releaseTag: string;
  downloadUrl?: string;
  available?: boolean;
  storeUrl?: string;
  storeAvailable?: boolean;
}

interface MobileVariant {
  available?: boolean;
  url?: string;
  fileName?: string;
  size?: number;
  sha256?: string;
  abi?: string;
  label?: string;
}

interface MobilePlatformInfo {
  version: string;
  channel: string;
  requirement?: string;
  notes?: string;
  available: boolean;
  direct?: MobileVariant;
  directs?: Record<string, MobileVariant> | null;
  play?: { available: boolean; url: string };
  appStore?: { available: boolean; url: string };
  status?: string;
}

const FORMAT_META: Record<string, { label: string; distro: string; manager: string }> = {
  rpm: { label: 'RPM', distro: 'Fedora · RHEL · openSUSE', manager: 'dnf / zypper' },
  deb: { label: 'DEB', distro: 'Debian · Ubuntu · Mint', manager: 'apt' },
  appimage: { label: 'AppImage', distro: 'Universal (sin instalar)', manager: 'chmod +x' },
  flatpak: { label: 'Flatpak', distro: 'Flathub · Discover', manager: 'flatpak' },
  aur: { label: 'AUR', distro: 'Arch Linux · Manjaro', manager: 'yay / paru' },
  exe: { label: 'EXE', distro: 'Windows', manager: 'instalador' },
  msi: { label: 'MSI', distro: 'Windows', manager: 'instalador' },
  apk: { label: 'APK', distro: 'Android · instalación directa', manager: 'APK firmado' },
  aab: { label: 'AAB', distro: 'Android · Google Play', manager: 'App Bundle' },
  play: { label: 'Google Play', distro: 'Android · Play Store', manager: 'Google Play' },
  appstore: { label: 'App Store', distro: 'iOS · App Store', manager: 'App Store' },
  dmg: { label: 'DMG', distro: 'macOS · Apple Disk Image', manager: 'arrastrar a Aplicaciones' },
  pacman: { label: 'Pacman', distro: 'Arch Linux · Manjaro', manager: 'pacman -U' },
  snap: { label: 'Snap', distro: 'Ubuntu · Fedora · ChromeOS (snapd)', manager: 'snap install' },
};

const GooglePlayIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="#34A853" d="M3.6 2.3 13.4 12l-9.8 9.7c-.4-.2-.6-.7-.6-1.2V3.5c0-.5.2-1 .6-1.2Z" />
    <path fill="#4285F4" d="M3.6 2.3c.3-.2.8-.2 1.2.1l11.4 6.4-2.8 3.2L3.6 2.3Z" />
    <path fill="#FBBC04" d="M16.2 8.8 20.4 11c.8.5.8 1.5 0 2l-4.2 2.2L13.4 12l2.8-3.2Z" />
    <path fill="#EA4335" d="M3.6 21.7c.3.2.8.2 1.2-.1l11.4-6.4-2.8-3.2L3.6 21.7Z" />
  </svg>
);

const entryFormat = (entry: ReleaseEntry) =>
  (entry.format || (entry.os.startsWith('windows') ? 'exe' : '')).toLowerCase();
const isMobileOs = (os: string) => os === 'android' || os === 'ios';

const formatLabel = (entry: ReleaseEntry) => FORMAT_META[entryFormat(entry)]?.label || entryFormat(entry).toUpperCase();

export default function DownloadPage() {
  usePageTitle('DOWNLOAD');
  const t = useT();
  const {  } = useAppStore();
  const { toast } = useToast();
  const [isDownloading, setIsDownloading] = useState<string | null>(null);
  const [fromLauncher, setFromLauncher] = useState(false);
  useEffect(() => { setFromLauncher(isLauncherEntry()); }, []);
  const [releases, setReleases] = useState<ReleaseEntry[]>([]);
  const [mobileDownloads, setMobileDownloads] = useState<{ android?: MobilePlatformInfo; ios?: MobilePlatformInfo } | null>(null);
  const [releaseQuery, setReleaseQuery] = useState('');
  const [releaseChannel, setReleaseChannel] = useState('all');
  const [releaseOS, setReleaseOS] = useState('all');
  const [releaseFormat, setReleaseFormat] = useState('all');
  const [releaseArch, setReleaseArch] = useState('all');
  const [releaseSort, setReleaseSort] = useState('newest');
  const [linuxArch, setLinuxArch] = useState<'x64' | 'arm64'>('x64');

  useEffect(() => {
    let cancelled = false;
    fetch('/api/download/registry', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : []))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setReleases(data);
      })
      .catch(() => undefined);
    fetch('/api/download/mobile', { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (!cancelled && data) setMobileDownloads({ android: data.android, ios: data.ios });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const desktopReleases = releases.filter((entry) => !isMobileOs(entry.os));
  const latestBuild = desktopReleases.find((entry) => entry.channel === 'beta' && entry.status !== 'blocked_security' && entry.status !== 'blocked_support') || desktopReleases.find((entry) => entry.status === 'supported') || desktopReleases[0];
  const latestEntry = (list: ReleaseEntry[]) => list.sort((a, b) => {
    const byVersion = b.launcherVersion.localeCompare(a.launcherVersion, undefined, { numeric: true });
    return byVersion !== 0 ? byVersion : String(b.buildDate).localeCompare(String(a.buildDate));
  })[0];
  const linuxBuilds = releases.filter((entry) => entry.os === 'linux' && entry.arch === linuxArch);
  const availableLinuxArches = (['x64', 'arm64'] as const).filter((arch) =>
    releases.some((entry) => entry.os === 'linux' && entry.arch === arch && ['rpm', 'deb', 'appimage', 'flatpak', 'snap', 'pacman'].includes(entryFormat(entry))),
  );
  const latestLinuxEntry = (format: string) => latestEntry(linuxBuilds.filter((entry) => entryFormat(entry) === format));
  const linuxEntry = latestLinuxEntry('rpm') || latestLinuxEntry('deb') || latestLinuxEntry('appimage') || latestLinuxEntry('flatpak') || linuxBuilds[0];
  const macBuilds = releases.filter((entry) => entry.os === 'macos' && entryFormat(entry) === 'dmg');
  const latestMacEntry = (arch: string) => latestEntry(macBuilds.filter((entry) => entry.arch === arch));
  const macEntry = latestMacEntry('arm64') || latestMacEntry('x64');
  const winEntryFor = (os: string, arch: string) => {
    const osName = os === 'w10' ? 'windows10' : 'windows11';
    return latestEntry(releases.filter((entry) => entry.os === osName && entry.arch === arch));
  };
  const isArchAvailable = (os: string, arch: string) => Boolean(winEntryFor(os, arch));
  const releaseRows = releases
    .filter((entry) => {
      const query = releaseQuery.trim().toLowerCase();
      const format = entryFormat(entry);
      const matchesQuery = !query || [
        entry.launcherVersion,
        entry.gameVersion,
        entry.channel,
        entry.osLabel,
        entry.os,
        entry.arch,
        format,
        FORMAT_META[format]?.distro || '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(query);
      const matchesChannel = releaseChannel === 'all' || entry.channel === releaseChannel;
      const matchesOS = releaseOS === 'all'
        || (releaseOS === 'linux' ? entry.os === 'linux'
          : releaseOS === 'android' ? entry.os === 'android'
            : releaseOS === 'ios' ? entry.os === 'ios'
              : releaseOS === 'macos' ? entry.os === 'macos'
                : entry.os.startsWith('windows'));
      const matchesFormat = releaseFormat === 'all' || format === releaseFormat;
      const matchesArch = releaseArch === 'all' || entry.arch === releaseArch;
      return matchesQuery && matchesChannel && matchesOS && matchesFormat && matchesArch;
    })
    .sort((a, b) => {
      if (releaseSort === 'oldest') return String(a.buildDate).localeCompare(String(b.buildDate));
      if (releaseSort === 'version') return b.launcherVersion.localeCompare(a.launcherVersion, undefined, { numeric: true });
      return String(b.buildDate).localeCompare(String(a.buildDate));
    });

  // Allowlist: valores válidos de SO y arquitectura (vienen de botones fijos)
  const VALID_OS = new Set(['w10', 'w11']);
  const VALID_ARCH = new Set(['x86', 'x64', 'arm64']);

  const handleDownloadWindows = (e: React.MouseEvent, os: string, arch: string) => {
    e.preventDefault();
    if (!VALID_OS.has(os) || !VALID_ARCH.has(arch)) return;
    if (!isArchAvailable(os, arch)) {
      const osName = os === 'w10' ? 'Windows 10' : 'Windows 11';
      const archName = arch === 'x86' ? '32 bits' : arch === 'x64' ? '64 bits' : 'ARM64';
      toast(
        t.pages.download.notCompiledArch
          .replace('{os}', osName)
          .replace('{arch}', archName),
        'warning',
      );
      return;
    }
    setIsDownloading(`${os}-${arch}`);
    toast(t.pages.download.thanksToast, 'success');
    const url = new URL('/api/download/windows', window.location.origin);
    url.searchParams.set('os', os);
    url.searchParams.set('arch', arch);
    setTimeout(() => {
      openExternalOrCheckout(url.toString());
    }, 2000);
  };

  const handleUnsupportedOS = (os: string) => {
    toast(t.pages.download.closedBetaNotice.replace('{os}', os), 'warning');
  };

  const handleDownloadLinux = (format: string, version?: string, channel?: string) => {
    const entry = version
      ? linuxBuilds.find((item) => entryFormat(item) === format && item.launcherVersion === version && (!channel || item.channel === channel))
      : latestLinuxEntry(format);
    if (!entry) {
      toast(t.pages.download.linuxNotCompiled.replace('{format}', format.toUpperCase()), 'warning');
      return;
    }
    setIsDownloading(`linux-${format}`);
    toast(t.pages.download.thanksToast, 'success');
    const url = new URL('/api/download/linux', window.location.origin);
    url.searchParams.set('arch', entry.arch || 'x64');
    url.searchParams.set('format', format);
    url.searchParams.set('version', entry.launcherVersion);
    url.searchParams.set('channel', entry.channel);
    setTimeout(() => {
      openExternalOrCheckout(url.toString());
    }, 1200);
  };

  const downloadHref = (entry: ReleaseEntry) => {
    if (entry.os === 'android') {
      const params = new URLSearchParams({ format: 'apk', arch: entry.arch || 'arm64' });
      return entryFormat(entry) === 'play'
        ? (entry.storeUrl || 'https://play.google.com/store/apps/details?id=com.ciszunetwork.muzicmania')
        : `/api/download/android?${params.toString()}`;
    }
    if (entry.os === 'ios') {
      return entry.storeUrl || '/api/download/ios?format=appstore';
    }
    if (entry.os === 'linux') {
      const params = new URLSearchParams({
        arch: entry.arch || 'x64',
        format: entryFormat(entry),
        version: entry.launcherVersion,
        channel: entry.channel,
      });
      return `/api/download/linux?${params.toString()}`;
    }
    if (entry.os === 'macos') {
      const params = new URLSearchParams({
        arch: entry.arch || 'x64',
        version: entry.launcherVersion,
        channel: entry.channel,
      });
      return `/api/download/macos?${params.toString()}`;
    }
    const params = new URLSearchParams({
      os: entry.os === 'windows11' ? 'w11' : 'w10',
      arch: entry.arch || 'x64',
      version: entry.launcherVersion,
      channel: entry.channel,
    });
    return `/api/download/windows?${params.toString()}`;
  };

  const linuxInstallCommand = (entry?: ReleaseEntry) => {
    if (!entry) return '';
    const format = entryFormat(entry);
    if (format === 'rpm') return `sudo dnf install ./${entry.fileName}`;
    if (format === 'deb') return `sudo apt install ./${entry.fileName}`;
    if (format === 'appimage') return `chmod +x ${entry.fileName}\n./${entry.fileName}`;
    if (format === 'flatpak') return `flatpak install ./${entry.fileName}`;
    if (format === 'snap') return `sudo snap install ./${entry.fileName} --dangerous`;
    if (format === 'pacman') return `sudo pacman -U ./${entry.fileName}`;
    return '';
  };

  const handleCloseOverlay = () => {
    if (!isDownloading) return;
    setIsDownloading(null);
  };

  const sectionVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: 'easeOut' } }
  };

  const archRows: { arch: string; label: string }[] = [
    { arch: 'x86', label: 'x86 (32 bits)' },
    { arch: 'x64', label: 'x64 (64 bits)' },
    { arch: 'arm64', label: 'ARM64' },
  ];

  return (
    <MainLayout>
      <AnimatePresence>
        {isDownloading && <DownloadOverlay onClose={handleCloseOverlay} />}
      </AnimatePresence>

      <div className="fixed inset-0 pointer-events-none -z-10 overflow-hidden">
        {/* Neon Background Glows */}
        <div className="absolute top-1/4 left-1/3 w-[600px] h-[600px] bg-neon-blue/5 rounded-full blur-[180px] animate-pulse pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-neon-pink/5 rounded-full blur-[150px] animate-pulse pointer-events-none" />
      </div>

      <div className="max-w-6xl mx-auto px-6 pt-12 pb-32 space-y-24">
        
        {/* CABECERA GIGANTE */}
        <motion.header 
          id="hero"
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants} 
          className="relative space-y-8 pt-12"
        >
          <div className="flex flex-col items-center gap-1 text-center">
            <div className="flex items-center gap-6 group">
              <div className="w-12 h-12 text-neon-blue flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                  <circle cx="12" cy="3" r="1" fill="currentColor" stroke="none" />
                </svg>
              </div>
              <h1 className="text-4xl md:text-6xl lg:text-7xl font-header font-black uppercase tracking-tighter leading-none transition-all group-hover:tracking-normal bg-gradient-to-r from-neon-blue via-neon-purple to-neon-pink bg-clip-text text-transparent [-webkit-text-stroke:1px_black]">
                {t.pages.download.title}
              </h1>
            </div>
            <p className="text-neon-cyan font-black tracking-[0.5em] uppercase text-[10px] md:text-xs">
              {t.pages.download.subtitle}
            </p>
          </div>
        </motion.header>

        {/* OPCIONES DE DESCARGAS GRIDS */}
        <motion.section 
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants}
          className="grid grid-cols-1 md:grid-cols-3 gap-8"
        >
          {/* macOS y Linux van inline después de Windows, por eso col-3 */}
          {/* WINDOWS PC */}
          <div className="relative group p-1 bg-gradient-to-br from-neon-blue/30 via-transparent to-transparent rounded-[2.5rem] shadow-2xl md:col-span-3">
            <div className="absolute -inset-0.5 bg-gradient-to-r from-neon-blue to-neon-purple rounded-[2.5rem] blur opacity-10 group-hover:opacity-20 transition duration-500 pointer-events-none" />
            <div className="relative p-8 bg-[#05050a] border border-white/5 rounded-[2.5rem] flex flex-col justify-between backdrop-blur-3xl">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 text-neon-blue flex items-center justify-center p-2.5 bg-neon-blue/10 border border-neon-blue/20 rounded-2xl">
                    <WindowsIcon />
                  </div>
                  <div>
                    <h2 className="text-xl font-header font-black text-white italic uppercase tracking-tight">{t.pages.download.windowsEdition}</h2>
                    <div className="flex flex-wrap items-center gap-2 mt-1">
                      <span className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{t.pages.download.compat}</span>
                      <span className="text-[8px] font-black uppercase tracking-widest text-neon-cyan border border-neon-cyan/30 bg-neon-cyan/10 rounded px-2 py-0.5">
                        {latestBuild ? `Launcher v${latestBuild.launcherVersion} · Game v${latestBuild.gameVersion}` : 'Launcher v2.3.2 · Game v2.1.1'}
                      </span>
                      <span className="text-[8px] font-black uppercase tracking-widest text-neon-pink border border-neon-pink/30 bg-neon-pink/10 rounded px-2 py-0.5">
                        {(latestBuild?.channel || 'beta').toUpperCase()}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-gray-300 font-bold text-xs leading-relaxed">
                  {t.pages.download.nativeDesc}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {/* {t.pages.download.win10} - MSI */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="text-neon-blue shrink-0">
                        <svg viewBox="0 0 24 24" className="w-8 h-8" fill="currentColor">
                          <path d="M0 3.449L9.75 2.1v9.45H0V3.449zM0 12.45h9.75v9.45L0 20.551v-8.102zM10.95 1.937L24 0v11.55H10.95V1.937zM10.95 12.45H24v11.55l-13.05-1.937v-9.613z" />
                        </svg>
                      </div>
                      <div>
                        <h3 className="font-header font-black text-white uppercase tracking-tight text-sm italic">{t.pages.download.win10}</h3>
                        <span className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{t.pages.download.msiBtn}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {archRows.map(({ arch, label }) => {
                        const winEntry = winEntryFor('w10', arch);
                        const available = Boolean(winEntry);
                        const size = winEntry?.size ? `${(winEntry.size / 1024 / 1024).toFixed(1)} MB` : '';
                        return (
                        <div key={`w10-${arch}`} className={`flex items-center justify-between bg-black/40 border ${available ? 'border-white/5' : 'border-rose-900/30'} rounded-xl px-4 py-3`}>
                          <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            <span className={available ? 'text-white' : 'text-gray-600'}>{label}</span>
                            <span className="ml-3 text-gray-600">{size}</span>
                          </div>
                          {available ? (
                            <button
                              onClick={(e) => handleDownloadWindows(e, 'w10', arch)}
                              disabled={isDownloading !== null}
                              className="py-2 px-4 bg-neon-blue/20 text-neon-blue rounded-lg font-header font-black uppercase tracking-widest text-[10px] hover:bg-neon-blue hover:text-black transition-all flex items-center gap-1.5 cursor-pointer border border-neon-blue/30 hover:border-neon-blue disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <DownloadIcon />
                              {t.nav.download.toUpperCase()}
                            </button>
                          ) : (
                            <span className="text-[9px] font-black text-rose-700 uppercase tracking-widest">{t.pages.download.notCompiled}</span>
                          )}
                        </div>
                      )})}
                    </div>
                  </div>

                  {/* {t.pages.download.win11} - EXE */}
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="text-neon-cyan shrink-0">
                        <svg viewBox="0 0 24 24" className="w-8 h-8" fill="currentColor">
                          <rect x="1" y="1" width="10" height="10" rx="1.5" />
                          <rect x="13" y="1" width="10" height="10" rx="1.5" />
                          <rect x="1" y="13" width="10" height="10" rx="1.5" />
                          <rect x="13" y="13" width="10" height="10" rx="1.5" />
                        </svg>
                      </div>
                      <div>
                        <h3 className="font-header font-black text-white uppercase tracking-tight text-sm italic">{t.pages.download.win11}</h3>
                        <span className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{t.pages.download.exeBtn}</span>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {archRows.map(({ arch, label }) => {
                        const winEntry = winEntryFor('w11', arch);
                        const available = Boolean(winEntry);
                        const size = winEntry?.size ? `${(winEntry.size / 1024 / 1024).toFixed(1)} MB` : '';
                        return (
                        <div key={`w11-${arch}`} className={`flex items-center justify-between bg-black/40 border ${available ? 'border-white/5' : 'border-rose-900/30'} rounded-xl px-4 py-3`}>
                          <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">
                            <span className={available ? 'text-white' : 'text-gray-600'}>{label}</span>
                            <span className="ml-3 text-gray-600">{size}</span>
                          </div>
                          {available ? (
                            <button
                              onClick={(e) => handleDownloadWindows(e, 'w11', arch)}
                              disabled={isDownloading !== null}
                              className="py-2 px-4 bg-neon-cyan/20 text-neon-cyan rounded-lg font-header font-black uppercase tracking-widest text-[10px] hover:bg-neon-cyan hover:text-black transition-all flex items-center gap-1.5 cursor-pointer border border-neon-cyan/30 hover:border-neon-cyan disabled:opacity-30 disabled:cursor-not-allowed"
                            >
                              <DownloadIcon />
                              {t.nav.download.toUpperCase()}
                            </button>
                          ) : (
                            <span className="text-[9px] font-black text-rose-700 uppercase tracking-widest">{t.pages.download.notCompiled}</span>
                          )}
                        </div>
                      )})}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* MACOS PC */}
          <div className={`relative group p-1 rounded-[2.5rem] border ${macEntry ? 'bg-gradient-to-br from-white/15 via-transparent to-transparent border-white/15' : 'bg-[#05050a]/40 border-white/5'}`}>
            <div className="relative p-8 flex flex-col justify-between min-h-[420px]">
              <div className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 flex items-center justify-center p-2.5 rounded-2xl border ${macEntry ? 'text-white bg-white/10 border-white/20' : 'text-gray-500 bg-white/5 border-white/10'}`}>
                      <AppleIcon />
                    </div>
                    <div>
                      <h2 className={`text-xl font-header font-black italic uppercase tracking-tight ${macEntry ? 'text-white' : 'text-gray-400'}`}>{t.pages.download.macosEdition}</h2>
                      <span className={`text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border block mt-0.5 w-fit ${macEntry ? 'text-emerald-300 bg-emerald-400/10 border-emerald-300/30' : 'text-rose-500 bg-rose-500/10 border-rose-500/20'}`}>
                        {macEntry ? 'DISPONIBLE · BETA' : 'CERRADO'}
                      </span>
                    </div>
                  </div>
                  {macEntry && <span className="text-[8px] font-black uppercase tracking-widest text-gray-500">v{macEntry.launcherVersion} · DMG</span>}
                </div>

                <p className={`font-bold text-xs leading-relaxed ${macEntry ? 'text-gray-300' : 'text-gray-500'}`}>
                  {t.pages.download.macosDesc}
                </p>

                {macEntry ? (
                  <div className="space-y-2">
                    {(['arm64', 'x64'] as const).map((arch) => {
                      const entry = latestMacEntry(arch);
                      if (!entry) return null;
                      return (
                        <div key={`mac-${arch}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/40 px-4 py-3">
                          <div>
                            <p className="text-[10px] font-black uppercase tracking-widest text-white">{arch === 'arm64' ? 'Apple Silicon · arm64' : 'Intel · x64'}</p>
                            <p className="text-[8px] font-bold uppercase tracking-widest text-gray-500">{entry.fileName} · {(entry.size / 1024 / 1024).toFixed(1)} MB</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setIsDownloading(`macos-${arch}`);
                              toast(t.pages.download.thanksToast, 'success');
                              const url = new URL('/api/download/macos', window.location.origin);
                              url.searchParams.set('arch', arch);
                              url.searchParams.set('version', entry.launcherVersion);
                              url.searchParams.set('channel', entry.channel);
                              setTimeout(() => openExternalOrCheckout(url.toString()), 1200);
                            }}
                            className="shrink-0 rounded-lg border border-white/30 bg-white/10 px-3 py-2 font-header text-[9px] font-black uppercase tracking-widest text-white transition hover:bg-white hover:text-black"
                          >
                            Descargar DMG
                          </button>
                        </div>
                      );
                    })}
                    <p className="text-[8px] font-bold leading-relaxed text-amber-200/70">DMG sin firma/notarización de Apple (requiere Apple Developer Program para evitar avisos de Gatekeeper).</p>
                  </div>
                ) : (
                  <div className="space-y-2 text-[10px] text-gray-600 font-black uppercase tracking-widest border-t border-white/5 pt-4">
                    <div className="flex justify-between"><span>{t.pages.download.versionLabel}</span><span>{t.pages.download.versionValue}</span></div>
                    <div className="flex justify-between"><span>{t.pages.download.formatLabel}</span><span>{t.pages.download.formatMac}</span></div>
                  </div>
                )}
              </div>

              {!macEntry && (
                <div className="pt-8">
                  <button onClick={() => handleUnsupportedOS('macOS')} className="w-full py-4 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-500 rounded-xl font-header font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2">
                    <LockBadge /> {t.pages.download.joinBeta}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* LINUX PC */}
          <div className={`relative group p-1 md:col-span-2 rounded-[2.5rem] border ${linuxEntry ? 'bg-gradient-to-br from-neon-cyan/20 via-transparent to-transparent border-neon-cyan/20' : 'bg-[#05050a]/40 border-white/5'}`}>
            <div className="relative p-8 flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 flex items-center justify-center p-2.5 rounded-2xl border ${linuxEntry ? 'text-neon-cyan bg-neon-cyan/10 border-neon-cyan/20' : 'text-gray-500 bg-white/5 border-white/10'}`}>
                    <LinuxIcon />
                  </div>
                  <div>
                    <h2 className={`text-xl font-header font-black italic uppercase tracking-tight ${linuxEntry ? 'text-white' : 'text-gray-400'}`}>{t.pages.download.linuxEdition}</h2>
                    <span className={`text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded border block mt-0.5 w-fit ${linuxEntry ? 'text-neon-cyan bg-neon-cyan/10 border-neon-cyan/20' : 'text-rose-500 bg-rose-500/10 border-rose-500/20'}`}>
                      {linuxEntry ? 'DISPONIBLE' : 'CERRADO'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[8px] font-black uppercase tracking-widest text-gray-500">
                  <div className="inline-flex overflow-hidden rounded-lg border border-white/10 bg-black/40 p-0.5">
                    {availableLinuxArches.map((arch) => (
                      <button
                        key={`linux-arch-${arch}`}
                        type="button"
                        onClick={() => setLinuxArch(arch)}
                        className={`rounded-md px-2.5 py-1.5 transition ${linuxArch === arch ? 'bg-neon-cyan text-black' : 'text-gray-400 hover:text-white'}`}
                      >
                        {arch === 'arm64' ? 'ARM64 · 64 bits' : 'x86_64 · 64 bits'}
                      </button>
                    ))}
                  </div>
                  <span className="border border-white/10 rounded-lg px-2.5 py-1.5">kernel 5.15+</span>
                  <span className="border border-neon-cyan/30 text-neon-cyan rounded-lg px-2.5 py-1.5">WebKitGTK 4.1</span>
                </div>
              </div>

              <p className={`font-bold text-xs leading-relaxed ${linuxEntry ? 'text-gray-300' : 'text-gray-500'}`}>
                {t.pages.download.linuxDesc} Elige el paquete de tu distribución; todos incluyen el launcher, AppStream, iconos y licencia MIT.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(['rpm', 'deb', 'appimage', 'flatpak', 'pacman', 'snap'] as const).map((format) => {
                  const entry = latestLinuxEntry(format);
                  const available = Boolean(entry);
                  const meta = FORMAT_META[format];
                  return (
                    <div key={format} className={`rounded-2xl border p-4 flex flex-col gap-3 ${available ? 'border-white/10 bg-black/30' : 'border-white/5 bg-black/20'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className={`font-header font-black uppercase italic tracking-tight text-sm ${available ? 'text-white' : 'text-gray-500'}`}>{meta.label}</h3>
                          <p className="text-[8px] font-bold uppercase tracking-widest text-gray-500 mt-1">{meta.distro}</p>
                        </div>
                        <span className={`text-[8px] font-black uppercase tracking-widest rounded border px-2 py-0.5 ${available ? 'text-neon-cyan border-neon-cyan/30 bg-neon-cyan/10' : 'text-gray-500 border-white/10 bg-white/5'}`}>
                          {available ? `${(entry!.size / 1024 / 1024).toFixed(1)} MB` : 'No compilado'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[9px] font-bold uppercase tracking-widest text-gray-600">
                          {available ? `v${entry!.launcherVersion} · ${entry!.channel.toUpperCase()}` : meta.manager}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadLinux(format)}
                          disabled={isDownloading !== null || !available}
                          className={`px-3 py-2 rounded-lg border font-header font-black uppercase tracking-widest text-[9px] transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${available ? 'border-neon-cyan/30 bg-neon-cyan/10 text-neon-cyan hover:bg-neon-cyan hover:text-black' : 'border-white/10 bg-white/5 text-gray-500'}`}
                        >
                          Descargar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 border-t border-white/5 pt-4">
                {(['rpm', 'deb', 'appimage', 'flatpak', 'pacman', 'snap'] as const).map((format) => {
                  const entry = latestLinuxEntry(format);
                  if (!entry) return null;
                  return (
                    <div key={`cmd-${format}`} className="rounded-xl border border-white/5 bg-black/40 p-3">
                      <p className="text-[8px] font-black uppercase tracking-widest text-gray-500 mb-1.5">{FORMAT_META[format].label} · {FORMAT_META[format].manager}</p>
                      <pre className="text-[9px] leading-relaxed text-neon-cyan whitespace-pre-wrap break-all select-all">{linuxInstallCommand(entry)}</pre>
                    </div>
                  );
                })}
                <div className="rounded-xl border border-white/5 bg-black/40 p-3">
                  <p className="text-[8px] font-black uppercase tracking-widest text-gray-500 mb-1.5">Arch Linux · AUR</p>
                  <pre className="text-[9px] leading-relaxed text-gray-400 whitespace-pre-wrap break-all select-all">yay -S muzicmania{'\n'}# PKGBUILD preparado; pendiente de publicación en AUR</pre>
                </div>
              </div>

              <p className="text-[9px] font-bold text-gray-600 leading-relaxed">
                Los paquetes DEB/RPM se actualizan con el gestor del sistema. AppImage y Flatpak son portables; instala el .flatpak con <span className="font-mono">flatpak install</span>. Verifica el SHA256 en el centro de versiones antes de instalar.
              </p>
              <a href="https://ciszu-network.github.io/muzicmania-packages/" target="_blank" rel="noreferrer" className="text-[9px] font-black uppercase tracking-widest text-neon-cyan hover:text-white transition-colors">
                Repositorios DNF/APT firmados →
              </a>
            </div>
          </div>
        </motion.section>

        {/* MOBILE EDITIONS */}
        <motion.section 
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants}
          className="space-y-8"
        >
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 text-neon-pink">
                <MobileIcon />
              </div>
              <h2 className="text-2xl font-header font-black text-neon-pink italic uppercase tracking-tight">
                {t.pages.download.mobileEditions}
              </h2>
            </div>
            <div className="h-[1px] flex-grow bg-white/5" />
          </div>

          <div id="mobile" className="grid grid-cols-1 gap-6 lg:grid-cols-2 scroll-mt-28">
            {/* ANDROID */}
            {(() => {
              const android = mobileDownloads?.android;
              const variants: Array<[string, MobileVariant]> = android?.directs && Object.keys(android.directs).length > 0
                ? Object.entries(android.directs)
                : (android?.direct ? [['arm64', android.direct]] : []);
              const availableVariants = variants.filter(([, variant]) => Boolean(variant.available && variant.url));
              const directAvailable = availableVariants.length > 0;
              const playAvailable = Boolean(android?.play?.available && android?.play?.url);
              return (
                <div className="relative overflow-hidden rounded-3xl border border-emerald-400/25 bg-gradient-to-br from-emerald-500/10 via-[#05050a]/60 to-transparent p-6 sm:p-8">
                  <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-emerald-400/10 blur-2xl pointer-events-none" />
                  <div className="relative flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-400/10 p-3 text-emerald-300">
                        <AndroidIcon />
                      </div>
                      <div>
                        <h3 className="font-header text-lg font-black uppercase italic text-white">Android · MuzicMania Mobile</h3>
                        <p className="mt-1 text-[9px] font-black uppercase tracking-widest text-emerald-300">
                          {android ? `v${android.version} · ${android.channel.toUpperCase()} · APK + Google Play` : 'APK directo + Google Play'}
                        </p>
                      </div>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-[8px] font-black uppercase tracking-widest ${directAvailable || playAvailable ? 'border-emerald-300/40 bg-emerald-400/15 text-emerald-200' : 'border-amber-300/30 bg-amber-400/10 text-amber-200'}`}>
                      {directAvailable || playAvailable ? t.pages.download.availableNow : t.pages.download.comingSoonBadge}
                    </span>
                  </div>
                  <p className="relative mt-4 text-xs font-bold leading-relaxed text-gray-300">
                    Launcher móvil propio con hub, juego táctil directo, logros de Google Play Games, notificaciones y controles adaptados. {android?.notes || ''}
                  </p>
                  <p className="relative mt-2 text-[9px] font-black uppercase tracking-widest text-gray-500">
                    {android?.requirement || 'Android 8.0+ · recomendado Android 13+ · arm64/armv7/x86_64'}
                  </p>
                  <div className="relative mt-5 grid gap-2 sm:grid-cols-2">
                    {directAvailable ? availableVariants.map(([key, variant]) => (
                      <button
                        key={`android-${key}`}
                        type="button"
                        disabled={isDownloading !== null}
                        onClick={() => {
                          setIsDownloading(`android-${key}`);
                          openExternalOrCheckout(`/api/download/android?format=apk&arch=${encodeURIComponent(key)}`);
                        }}
                        className="inline-flex flex-col items-center justify-center rounded-xl border border-emerald-300/40 bg-emerald-400/15 px-4 py-3 font-header text-[10px] font-black uppercase tracking-widest text-emerald-100 transition-all hover:bg-emerald-400/25"
                      >
                        <span className="inline-flex items-center gap-2"><DownloadIcon /> APK {variant.label || key.toUpperCase()}</span>
                        <span className="mt-1 text-[8px] font-bold text-emerald-200/70">{variant.abi || key}{variant.size ? ` · ${(variant.size / 1024 / 1024).toFixed(1)} MB` : ''}</span>
                      </button>
                    )) : (
                      <button
                        type="button"
                        disabled
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3.5 font-header text-[10px] font-black uppercase tracking-widest text-gray-500"
                      >
                        <LockBadge /> {t.pages.download.mobileApkSoon}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!playAvailable}
                      onClick={() => {
                        if (!playAvailable || !android?.play?.url) return;
                        openExternalOrCheckout('/api/download/android?format=play');
                      }}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3.5 font-header text-[10px] font-black uppercase tracking-widest transition-all sm:col-span-2 ${playAvailable ? 'border-cyan-300/40 bg-cyan-400/15 text-cyan-100 hover:bg-cyan-400/25' : 'cursor-not-allowed border-white/10 bg-white/5 text-gray-500'}`}
                    >
                      {playAvailable ? <GooglePlayIcon /> : <LockBadge />}
                      {playAvailable ? t.pages.download.downloadPlay : t.pages.download.mobilePlaySoon}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* IOS */}
            {(() => {
              const ios = mobileDownloads?.ios;
              const storeAvailable = Boolean(ios?.appStore?.available && ios?.appStore?.url);
              return (
                <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] via-[#05050a]/60 to-transparent p-6 sm:p-8">
                  <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                  <div className="relative flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-white/10 p-3 text-white">
                        <AppleIcon />
                      </div>
                      <div>
                        <h3 className="font-header text-lg font-black uppercase italic text-white">iOS · MuzicMania Mobile</h3>
                        <p className="mt-1 text-[9px] font-black uppercase tracking-widest text-gray-400">
                          {ios ? `v${ios.version} · ${ios.channel.toUpperCase()} · App Store` : 'App Store'}
                        </p>
                      </div>
                    </div>
                    <span className={`rounded-full border px-3 py-1 text-[8px] font-black uppercase tracking-widest ${storeAvailable ? 'border-emerald-300/40 bg-emerald-400/15 text-emerald-200' : 'border-amber-300/30 bg-amber-400/10 text-amber-200'}`}>
                      {storeAvailable ? t.pages.download.availableNow : t.pages.download.comingSoonBadge}
                    </span>
                  </div>
                  <p className="relative mt-4 text-xs font-bold leading-relaxed text-gray-300">
                    Misma experiencia móvil en iPhone y iPad con Game Center, notificaciones, compartir nativo y navegador dentro de la app. {ios?.notes || ''}
                  </p>
                  <p className="relative mt-2 text-[9px] font-black uppercase tracking-widest text-gray-500">
                    {ios?.requirement || 'iOS 15.0+ · recomendado iOS 17+ · requiere macOS/Xcode para compilar'}
                  </p>
                  <div className="relative mt-5 grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={!storeAvailable}
                      onClick={() => {
                        if (!storeAvailable || !ios?.appStore?.url) return;
                        openExternalOrCheckout('/api/download/ios?format=appstore');
                      }}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3.5 font-header text-[10px] font-black uppercase tracking-widest transition-all ${storeAvailable ? 'border-white/40 bg-white/15 text-white hover:bg-white/25' : 'cursor-not-allowed border-white/10 bg-white/5 text-gray-500'}`}
                    >
                      {storeAvailable ? <AppleIcon /> : <LockBadge />}
                      {storeAvailable ? t.pages.download.downloadAppStore : t.pages.download.mobileAppStoreSoon}
                    </button>
                    <Link
                      href="/changelog"
                      className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-3.5 font-header text-[10px] font-black uppercase tracking-widest text-gray-300 transition-all hover:border-white/30 hover:text-white"
                    >
                      Ver cambios móviles
                    </Link>
                  </div>
                </div>
              );
            })()}
          </div>
          <p className="text-[9px] font-bold uppercase tracking-widest text-gray-600">
            Los botones se activan automáticamente cuando el APK firmado, Google Play o App Store estén publicados (registro en <span className="text-gray-400">mobile-downloads.json</span> y centro de versiones).
          </p>
        </motion.section>

        {/* BENEFICIOS DE LA VERSIÓN DE ESCRITORIO */}
        <motion.section 
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants}
          className="space-y-10"
        >
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 text-white">
                <WrenchIcon />
              </div>
              <h2 className="text-2xl md:text-3xl font-header font-black text-white italic uppercase tracking-tight">
                {t.pages.download.desktopImprovements}
              </h2>
            </div>
            <div className="h-[1px] flex-grow bg-white/5 hidden md:block" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <InfoCard 
              title={t.pages.download.prioAria} 
              desc="Al ejecutarse en un proceso aislado a través del núcleo de Tauri en Rust, MuzicMania recibe prioridad sobre otros subprocesos de Windows, garantizando cero congelamientos."
              icon={<MonitorIcon />}
              glowClass="bg-neon-blue/5 group-hover:bg-neon-blue/10"
              iconClass="text-neon-blue"
            />
            <InfoCard 
              title={t.pages.download.keyboardAria} 
              desc="Se interceptan y bloquean atajos de navegador conflictivos (F5, F11, Alt+D, Spacebar scroll). Tus controles y combos permanecen 100% seguros y estables."
              icon={<TerminalIcon />}
              glowClass="bg-neon-purple/5 group-hover:bg-neon-purple/10"
              iconClass="text-neon-purple"
            />
            <InfoCard 
              title={t.pages.download.gpuEngineAria} 
              desc="Se utiliza el SDK nativo de Windows Chromium con aceleración directa por GPU y asignación de buffer independiente para mantener frames óptimos (144 fps)."
              icon={<LayersIcon />}
              glowClass="bg-neon-pink/5 group-hover:bg-neon-pink/10"
              iconClass="text-neon-pink"
            />
          </div>
        </motion.section>

        {/* BENEFICIOS DEL LAUNCHER */}
        <motion.section
          initial="hidden"
          animate="visible"
          variants={sectionVariants}
          className="space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl md:text-3xl font-header font-black text-white italic uppercase tracking-tight">
                {fromLauncher ? 'BENEFICIOS DEL LAUNCHER' : 'POR QUÉ USAR EL LAUNCHER'}
              </h2>
              <p className="text-[9px] font-bold text-gray-500 uppercase tracking-[0.3em] mt-1">
                La versión de escritorio incluye ventajas que la web no tiene.
              </p>
            </div>
            {fromLauncher && (
              <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-emerald-300">
                Entraste desde el launcher · anuncios desactivados
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <InfoCard
              title="SIN ANUNCIOS"
              desc="El launcher desactiva los anuncios de la web al detectar que entraste desde la app. Juega sin interrupciones."
              icon={<svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/></svg>}
              glowClass="bg-emerald-400/5 group-hover:bg-emerald-400/10"
              iconClass="text-emerald-300"
            />
            <InfoCard
              title="JUEGA DENTRO DEL LAUNCHER"
              desc="MuzicMania se abre en una ventana WebView2 del launcher, con su titlebar, HUB y controles de ventana siempre visibles."
              icon={<svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/></svg>}
              glowClass="bg-neon-blue/5 group-hover:bg-neon-blue/10"
              iconClass="text-neon-blue"
            />
            <InfoCard
              title="SESIÓN CISZU ID AUTOMÁTICA"
              desc="El launcher inicia tu sesión web antes de cargar el juego: no vuelves a escribir la contraseña ni ves la pantalla de invitado."
              icon={<svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>}
              glowClass="bg-neon-purple/5 group-hover:bg-neon-purple/10"
              iconClass="text-neon-purple"
            />
            <InfoCard
              title="MODO OFFLINE"
              desc="Si no hay internet, el launcher conserva el modo offline con las pistas locales y tu cuenta de invitado."
              icon={<svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M3 3l18 18M8.5 8.5A8.5 8.5 0 0 1 21 10M3 10a8.5 8.5 0 0 1 2.2-1.5M6.5 13.5a5 5 0 0 1 5-1.3M10.5 17.5a2 2 0 0 1 1.5-.4M12 20h.01"/></svg>}
              glowClass="bg-amber-400/5 group-hover:bg-amber-400/10"
              iconClass="text-amber-300"
            />
            <InfoCard
              title="ACTUALIZACIONES FIRMADAS"
              desc="El launcher verifica el manifiesto firmado y aplica las actualizaciones sin salir de la app."
              icon={<svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>}
              glowClass="bg-neon-pink/5 group-hover:bg-neon-pink/10"
              iconClass="text-neon-pink"
            />
            <InfoCard
              title="RENDIMIENTO NATIVO"
              desc="Prioridad de proceso, atajos de teclado seguros y aceleración por GPU para mantener los frames estables."
              icon={<svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth={2}><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>}
              glowClass="bg-cyan-400/5 group-hover:bg-cyan-400/10"
              iconClass="text-cyan-300"
            />
          </div>
        </motion.section>

        {/* REQUISITOS DEL SISTEMA */}
        <motion.section 
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants}
          className="grid grid-cols-1 lg:grid-cols-2 gap-12"
        >
          <div className="bg-[#05050a]/90 border border-white/10 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden group space-y-8">
            <div className="absolute top-0 right-0 w-32 h-32 bg-neon-blue/5 blur-3xl group-hover:bg-neon-blue/10 transition-all pointer-events-none" />
            <h3 className="font-header font-black tracking-tighter text-xl text-neon-blue italic uppercase border-b border-white/5 pb-4">
              {t.pages.download.minReqs}
            </h3>
            <ul className="text-gray-400 text-xs font-bold space-y-4 uppercase tracking-wider">
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.osLabel}</span><span className="text-white">{t.pages.download.osWin10}</span></li>
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.procLabel}</span><span className="text-white">{t.pages.download.cpuMin}</span></li>
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.ramLabel}</span><span className="text-white">{t.pages.download.ram4}</span></li>
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.gpuLabel}</span><span className="text-white">{t.pages.download.gpuIntel}</span></li>
              <li className="flex justify-between pb-2"><span>{t.pages.download.diskLabel}</span><span className="text-white">{t.pages.download.disk15}</span></li>
            </ul>
          </div>

          <div className="bg-[#05050a]/90 border border-white/10 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden group space-y-8">
            <div className="absolute top-0 right-0 w-32 h-32 bg-neon-pink/5 blur-3xl group-hover:bg-neon-pink/10 transition-all pointer-events-none" />
            <h3 className="font-header font-black tracking-tighter text-xl text-neon-pink italic uppercase border-b border-white/5 pb-4">
              {t.pages.download.recoReqs}
            </h3>
            <ul className="text-gray-400 text-xs font-bold space-y-4 uppercase tracking-wider">
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.osLabel}</span><span className="text-white">{t.pages.download.osWin11}</span></li>
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.procLabel}</span><span className="text-white">{t.pages.download.cpuReco}</span></li>
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.ramLabel}</span><span className="text-white">{t.pages.download.ram8}</span></li>
              <li className="flex justify-between border-b border-white/5 pb-2"><span>{t.pages.download.refreshLabel}</span><span className="text-white">{t.pages.download.refresh144}</span></li>
              <li className="flex justify-between pb-2"><span>{t.pages.download.renderLabel}</span><span className="text-white">{t.pages.download.webview2}</span></li>
            </ul>
          </div>
        </motion.section>

        {/* LOG DE VERSIONES */}
        <motion.section 
          initial="hidden" 
          animate="visible" 
          variants={sectionVariants}
          className="space-y-8"
        >
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 text-neon-blue">
                <VersionIcon />
              </div>
              <h2 className="text-2xl font-header font-black text-white italic uppercase tracking-tight">
                {t.pages.download.versionsCenter}
              </h2>
            </div>
            <div className="h-[1px] flex-grow bg-white/5" />
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
              <input
                value={releaseQuery}
                onChange={(event) => setReleaseQuery(event.target.value)}
                placeholder="Buscar versión, distro, formato u OS..."
                className="w-full lg:col-span-2 rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-white outline-none placeholder:text-gray-600 focus:border-neon-blue"
              />
              <select
                value={releaseOS}
                onChange={(event) => setReleaseOS(event.target.value)}
                className="rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-300 outline-none focus:border-neon-blue"
              >
                <option value="all">Todos los OS</option>
                <option value="linux">Linux</option>
                <option value="windows">Windows</option>
                <option value="macos">macOS</option>
                <option value="android">Android</option>
                <option value="ios">iOS</option>
              </select>
              <select
                value={releaseFormat}
                onChange={(event) => setReleaseFormat(event.target.value)}
                className="rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-300 outline-none focus:border-neon-blue"
              >
                <option value="all">Todos los formatos</option>
                <option value="rpm">RPM</option>
                <option value="deb">DEB</option>
                <option value="appimage">AppImage</option>
                <option value="flatpak">Flatpak</option>
                <option value="snap">Snap</option>
                <option value="pacman">Pacman (Arch)</option>
                <option value="exe">EXE</option>
                <option value="msi">MSI</option>
                <option value="dmg">DMG</option>
                <option value="apk">APK</option>
                <option value="play">Google Play</option>
                <option value="appstore">App Store</option>
              </select>
              <select
                value={releaseArch}
                onChange={(event) => setReleaseArch(event.target.value)}
                className="rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-300 outline-none focus:border-neon-blue"
              >
                <option value="all">Todas las arquitecturas</option>
                <option value="x64">x86_64 / x64</option>
                <option value="arm64">ARM64 / AArch64</option>
                <option value="x86">x86 (32 bits)</option>
              </select>
              <select
                value={releaseChannel}
                onChange={(event) => setReleaseChannel(event.target.value)}
                className="rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-300 outline-none focus:border-neon-blue"
              >
                <option value="all">Todos los canales</option>
                <option value="beta">Beta</option>
                <option value="release">Release</option>
                <option value="testing">Testing</option>
              </select>
              <select
                value={releaseSort}
                onChange={(event) => setReleaseSort(event.target.value)}
                className="rounded-xl border border-white/10 bg-black/50 px-4 py-3 text-[10px] font-black uppercase tracking-widest text-gray-300 outline-none focus:border-neon-blue"
              >
                <option value="newest">Más recientes</option>
                <option value="oldest">Más antiguas</option>
                <option value="version">Versión</option>
              </select>
            </div>

            <div className="bg-white/5 border border-white/10 rounded-3xl overflow-x-auto shadow-2xl">
              <table className="w-full min-w-[1100px] text-left font-header text-[10px] text-gray-400 uppercase tracking-widest border-collapse">
                <thead>
                  <tr className="bg-black/60 text-white border-b border-white/10">
                    <th className="p-4 font-black">Launcher</th>
                    <th className="p-4 font-black">Juego</th>
                    <th className="p-4 font-black">Canal</th>
                    <th className="p-4 font-black">OS</th>
                    <th className="p-4 font-black">Formato / Distro</th>
                    <th className="p-4 font-black">Arq.</th>
                    <th className="p-4 font-black">Fecha</th>
                    <th className="p-4 font-black">Peso</th>
                    <th className="p-4 font-black">Changelog</th>
                    <th className="p-4 font-black text-right">Descargar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {releaseRows.map((entry) => {
                    const isLatest = Boolean(latestBuild && entry.launcherVersion === latestBuild.launcherVersion && entry.channel === latestBuild.channel);
                    const format = entryFormat(entry);
                    const isLinux = entry.os === 'linux';
                    return (
                      <tr key={`${entry.launcherVersion}-${entry.channel}-${entry.os}-${format}`} className="hover:bg-white/5 transition-all">
                        <td className="p-4 font-black text-white">
                          <span className="inline-flex items-center gap-2">
                            v{entry.launcherVersion}
                            {isMobileOs(entry.os) && <span className="rounded border border-fuchsia-400/40 bg-fuchsia-400/10 px-1.5 py-0.5 text-[7px] text-fuchsia-300">MÓVIL</span>}
                            {isLatest && <span className="rounded border border-neon-cyan/40 bg-neon-cyan/10 px-1.5 py-0.5 text-[7px] text-neon-cyan">LATEST</span>}
                          </span>
                        </td>
                        <td className="p-4 font-bold">v{entry.gameVersion}</td>
                        <td className="p-4 font-black">
                          <span className={entry.channel === 'beta' ? 'text-neon-pink' : entry.channel === 'release' ? 'text-emerald-400' : 'text-amber-400'}>
                            {entry.channel.toUpperCase()}
                          </span>
                          <span className={`block mt-1 text-[7px] ${entry.status === 'blocked_security' ? 'text-rose-400' : entry.status === 'blocked_support' ? 'text-amber-400' : 'text-emerald-400'}`}>
                            {entry.status === 'blocked_security' ? 'SEGURIDAD' : entry.status === 'blocked_support' ? 'SIN SOPORTE' : 'SOPORTADA'}
                          </span>
                        </td>
                        <td className="p-4 font-bold">{entry.osLabel || entry.os}</td>
                        <td className="p-4 font-bold">
                          <span className={isLinux ? 'text-neon-cyan' : 'text-neon-blue'}>{formatLabel(entry)}</span>
                          <span className="block mt-1 text-[7px] text-gray-500">{FORMAT_META[format]?.distro || '—'}</span>
                          {isMobileOs(entry.os) && entry.available === false && <span className="mt-1 block text-[7px] text-amber-400">PRÓXIMAMENTE</span>}
                        </td>
                        <td className="p-4 font-bold">{entry.arch || '—'}</td>
                        <td className="p-4 font-bold">{entry.buildDate || '—'}</td>
                        <td className="p-4 font-bold">{entry.size ? `${(entry.size / 1024 / 1024).toFixed(1)} MB` : '—'}</td>
                        <td className="p-4 font-bold">
                          {entry.changelogUrl ? (
                            <a href={entry.changelogUrl} className="text-neon-blue hover:text-neon-cyan transition-colors">Ver</a>
                          ) : '—'}
                        </td>
                        <td className="p-4 text-right">
                          {isMobileOs(entry.os) && entry.available === false ? (
                            <span className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[9px] font-black text-gray-500">
                              <LockBadge /> Próximamente
                            </span>
                          ) : (
                            <a
                              href={downloadHref(entry)}
                              target={isMobileOs(entry.os) ? '_blank' : undefined}
                              rel={isMobileOs(entry.os) ? 'noreferrer' : undefined}
                              download={isMobileOs(entry.os) ? undefined : true}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-[9px] font-black transition-all ${isMobileOs(entry.os) ? 'border-fuchsia-300/35 bg-fuchsia-400/15 text-fuchsia-100 hover:bg-fuchsia-400/25' : isLinux ? 'border-neon-cyan/30 bg-neon-cyan/15 text-neon-cyan hover:border-neon-cyan hover:bg-neon-cyan hover:text-black' : 'border-neon-blue/30 bg-neon-blue/15 text-neon-blue hover:border-neon-blue hover:bg-neon-blue hover:text-black'}`}
                              title={entry.sha256 ? `SHA256: ${entry.sha256}` : formatLabel(entry)}
                            >
                              <DownloadIcon />
                              {formatLabel(entry)}
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!releaseRows.length && (
                    <tr>
                      <td colSpan={10} className="p-8 text-center font-bold text-gray-500">
                        No hay versiones que coincidan con los filtros. El registro se genera al compilar los instaladores.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>          <div className="flex justify-end">
            <Link 
              href="/changelog" 
              className="inline-flex items-center gap-2 text-neon-blue/60 hover:text-neon-blue transition-colors font-header font-black text-xs uppercase tracking-widest"
            >
              {t.pages.play.viewFullHistory}
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Link>
          </div>
        </motion.section>

        {/* PDWA — APP DE ESCRITORIO PROGRESIVA */}
        <motion.section
          initial="hidden"
          animate="visible"
          variants={sectionVariants}
          className="space-y-10"
        >
          <div className="flex flex-col md:flex-row md:items-center gap-6 md:gap-10">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 text-neon-cyan flex items-center justify-center p-2.5 bg-neon-cyan/10 border border-neon-cyan/20 rounded-2xl">
                <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                  <line x1="8" y1="21" x2="16" y2="21" />
                  <line x1="12" y1="17" x2="12" y2="21" />
                </svg>
              </div>
              <div>
                <h2 className="text-2xl md:text-3xl font-header font-black text-white italic uppercase tracking-tight leading-none">
                  {t.pages.download.pdwaTitle}
                </h2>
                <p className="text-neon-cyan font-black tracking-[0.4em] uppercase text-[9px] mt-2">
                  {t.pages.download.pdwaNoDownload}
                </p>
              </div>
            </div>
            <div className="h-[1px] flex-grow bg-white/5 hidden md:block" />
            <div className="shrink-0 inline-flex items-center gap-2 px-5 py-2.5 bg-neon-cyan/10 border border-neon-cyan/30 rounded-full text-neon-cyan text-[9px] font-black uppercase tracking-widest">
              <span className="w-2 h-2 bg-neon-cyan rounded-full animate-pulse" />
              {t.pages.download.pdwaBrowsers}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-stretch">
            <div className="bg-[#05050a]/90 border border-neon-cyan/20 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden group space-y-6">
              <div className="absolute top-0 right-0 w-32 h-32 bg-neon-cyan/5 blur-3xl group-hover:bg-neon-cyan/10 transition-all pointer-events-none" />
              <h3 className="font-header font-black tracking-tighter text-xl text-neon-cyan italic uppercase border-b border-white/5 pb-4 flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><circle cx="12" cy="8" r="0.5" fill="currentColor"/></svg>
                {t.pages.download.whatIsPdwa}
              </h3>
              <p className="text-gray-400 text-xs font-bold leading-relaxed">
                La <span className="text-white">{t.pages.download.pdwaName}</span> {t.pages.download.pdwaIs} <span className="text-white">{t.pages.download.pdwaWindow}</span>{t.pages.download.pdwaRest}
              </p>
              <p className="text-gray-400 text-xs font-bold leading-relaxed">
                {t.pages.download.engineA} <span className="text-white">{t.pages.download.noSpace}</span> {t.pages.download.noSpaceB}
              </p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-gray-300 text-[10px] font-black uppercase tracking-widest pt-2">
                <li className="flex items-center gap-2"><span className="text-neon-cyan">◆</span> {t.pages.download.offlineOk}</li>
                <li className="flex items-center gap-2"><span className="text-neon-cyan">◆</span> {t.pages.download.ownIcon}</li>
                <li className="flex items-center gap-2"><span className="text-neon-cyan">◆</span> {t.pages.download.noDisk}</li>
                <li className="flex items-center gap-2"><span className="text-neon-cyan">◆</span> {t.pages.download.autoUpdate}</li>
              </ul>
            </div>

            <div id="como-instalar-pdwa" className="bg-[#05050a]/90 border border-neon-pink/20 rounded-[3rem] p-10 shadow-2xl relative overflow-hidden group space-y-6">
              <div className="absolute top-0 right-0 w-32 h-32 bg-neon-pink/5 blur-3xl group-hover:bg-neon-pink/10 transition-all pointer-events-none" />
              <h3 className="font-header font-black tracking-tighter text-xl text-neon-pink italic uppercase border-b border-white/5 pb-4 flex items-center gap-3">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                {t.pages.download.howInstall}
              </h3>
              <ol className="space-y-4">
                  <li className="flex gap-4 items-start">
                    <span className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-neon-pink/10 border border-neon-pink/30 text-neon-pink font-header font-black text-xs">1</span>
                    <div className="space-y-1">
                      <p className="text-gray-300 text-xs font-black uppercase tracking-widest">{t.pages.download.step1Title}</p>
                      <p className="text-gray-500 text-[10px] font-bold leading-relaxed">{t.pages.download.step2A} <span className="text-neon-cyan">{t.pages.download.step2B}</span> {t.pages.download.step2C}</p>
                    </div>
                  </li>
                  <li className="flex gap-4 items-start">
                    <span className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-neon-pink/10 border border-neon-pink/30 text-neon-pink font-header font-black text-xs">2</span>
                    <div className="space-y-1">
                      <p className="text-gray-300 text-xs font-black uppercase tracking-widest">{t.pages.download.step3Title}</p>
                      <p className="text-gray-500 text-[10px] font-bold leading-relaxed">{t.pages.download.step3A} <span className="text-neon-cyan">Instalar</span>{t.pages.download.step3B} <span className="text-white">--app=</span>{t.pages.download.step3C}</p>
                    </div>
                  </li>
                  <li className="flex gap-4 items-start">
                    <span className="shrink-0 w-8 h-8 flex items-center justify-center rounded-full bg-neon-pink/10 border border-neon-pink/30 text-neon-pink font-header font-black text-xs">3</span>
                    <div className="space-y-1">
                      <p className="text-gray-300 text-xs font-black uppercase tracking-widest">{t.pages.download.step4Title}</p>
                      <p className="text-gray-500 text-[10px] font-bold leading-relaxed">{t.pages.download.step4Desc}</p>
                    </div>
                  </li>
                </ol>
            </div>
          </div>

          <div id="instalar-pdwa">
            <InstallPdwaInline />
          </div>

          <div className="flex flex-col md:flex-row items-center justify-center gap-6 p-8 bg-black/40 border border-white/5 rounded-[2.5rem]">
            <div className="flex items-center gap-4 text-center md:text-left">
              <div className="w-10 h-10 text-neon-blue shrink-0">
                <svg viewBox="0 0 24 24" className="w-full h-full" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-header font-black text-white uppercase italic tracking-tight">{t.pages.download.comparisonTitle}</h4>
                <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest max-w-lg">
                  {t.pages.download.compA} <a href="#hero" className="text-neon-blue hover:text-neon-cyan transition-colors">{t.pages.download.compB}</a> {t.pages.download.compC}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                href="#instalar-pdwa"
                className="inline-flex items-center gap-3 px-6 py-3.5 bg-neon-cyan/15 border border-neon-cyan/30 text-neon-cyan font-header font-black uppercase tracking-widest text-[10px] rounded-2xl hover:bg-neon-cyan hover:text-black hover:scale-105 transition-all"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 6 6 12l7 6"/></svg>
                {t.pages.download.goPdwa}
              </Link>
              <Link
                href="/feedback"
                className="inline-flex items-center gap-3 px-6 py-3.5 bg-white/5 border border-white/10 text-gray-300 font-header font-black uppercase tracking-widest text-[10px] rounded-2xl hover:bg-white hover:text-black hover:scale-105 transition-all"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="14" y2="13"/></svg>
                {t.pages.download.feedbackCta}
              </Link>
            </div>
          </div>
        </motion.section>

        <QuickDocks />

        {/* Restaurar botones flotantes */}
        <motion.section
          initial="hidden"
          animate="visible"
          variants={sectionVariants}
          className="flex flex-col md:flex-row items-center justify-between gap-6 p-8 bg-black/40 border border-white/5 rounded-[2.5rem]"
        >
          <div className="space-y-1 text-center md:text-left">
            <h4 className="text-sm font-header font-black text-white uppercase italic tracking-tight">{t.pages.download.fabReopenTitle}</h4>
            <p className="text-gray-500 text-[10px] font-bold uppercase tracking-widest max-w-xl">
              {t.pages.download.fabReopenDesc}
            </p>
          </div>
          <FabRestore accent="#00f0ff" keys={['ciszu-pdwa-dismissed']} />
        </motion.section>
      </div>
    </MainLayout>
  );
}

// Subcomponente de candado decorativo
const LockBadge = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 text-red-500 animate-pulse" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
  </svg>
);





