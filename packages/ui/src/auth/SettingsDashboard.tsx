'use client';

import React, { useEffect, useState } from 'react';
import { Icon } from '../Icon';
import { performLogout } from './logout';
import {
  AccountSettingsSections,
  type AccountSettingsPanelProps,
} from './AccountSettingsPanel';
import { SmartSaveGuardProvider, useSmartSaveLeaveGuard } from '../smartSave/SmartSave';

export type SettingsTab =
  | 'profile'
  | 'privacy'
  | 'notifications'
  | 'security'
  | 'devices'
  | 'status'
  | 'billing'
  | 'info'
  | 'help'
  | 'danger';

export interface SettingsDashboardProps extends AccountSettingsPanelProps {
  title?: string;
  subtitle?: string;
  initialTab?: SettingsTab;
  /** Contenido propio de la web dentro de la pestaña Perfil y apariencia. */
  profileSlot?: React.ReactNode;
  privacySlot?: React.ReactNode;
  devicesSlot?: React.ReactNode;
  statusSlot?: React.ReactNode;
  billingSlot?: React.ReactNode;
  /** Acciones de cabecera fallback (campana/home) cuando el header está oculto. */
  fallbackActions?: React.ReactNode;
  embedded?: boolean;
}

const TAB_ALIASES: Record<string, SettingsTab> = {
  account: 'profile',
  profile: 'profile',
  appearance: 'profile',
  privacy: 'privacy',
  notifications: 'notifications',
  notifs: 'notifications',
  security: 'security',
  account_security: 'security',
  mfa: 'security',
  devices: 'devices',
  status: 'status',
  billing: 'billing',
  profile_billing: 'billing',
  info: 'info',
  detailed: 'info',
  help: 'help',
  support: 'help',
  danger: 'danger',
};

function parseTab(raw: string | null | undefined): SettingsTab | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase().replace(/^#/, '').replace(/^account-/, 'account_');
  return TAB_ALIASES[clean] ?? TAB_ALIASES[clean.split('-')[0]] ?? null;
}

function readInitialTab(fallback: SettingsTab): SettingsTab {
  if (typeof window === 'undefined') return fallback;
  const params = new URLSearchParams(window.location.search);
  return (
    parseTab(params.get('tab')) ??
    parseTab(params.get('section')) ??
    parseTab(window.location.hash) ??
    fallback
  );
}

const MAIN_TABS: Array<{ id: SettingsTab; label: string; icon: string; color: string }> = [
  { id: 'profile', label: 'Perfil y apariencia', icon: 'user', color: 'text-neon-blue' },
  { id: 'privacy', label: 'Privacidad', icon: 'lock', color: 'text-neon-purple' },
  { id: 'notifications', label: 'Notificaciones', icon: 'bell', color: 'text-yellow-400' },
];

const SECURITY_SUBTABS: Array<{ id: SettingsTab; label: string; icon: string }> = [
  { id: 'security', label: 'Cuenta y MFA', icon: 'key' },
  { id: 'devices', label: 'Dispositivos', icon: 'monitor' },
  { id: 'status', label: 'Estado', icon: 'info' },
];

const OTHER_TABS: Array<{ id: SettingsTab; label: string; icon: string; color: string }> = [
  { id: 'billing', label: 'Facturación', icon: 'credit-card', color: 'text-cyan-300' },
  { id: 'info', label: 'Información detallada', icon: 'info', color: 'text-sky-400' },
  { id: 'help', label: 'Ayuda y soporte', icon: 'help', color: 'text-emerald-400' },
];

function DeviceSummary() {
  const [device, setDevice] = useState({ browser: 'Navegador', os: 'Desconocido', mobile: false });
  useEffect(() => {
    const ua = navigator.userAgent;
    const browser = /Edg\//.test(ua)
      ? 'Microsoft Edge'
      : /Chrome\//.test(ua)
        ? 'Google Chrome'
        : /Firefox\//.test(ua)
          ? 'Mozilla Firefox'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Navegador';
    const mobile = /Mobi|Android|iPhone|iPad/i.test(ua);
    const os = /Windows/i.test(ua)
      ? 'Windows'
      : /Android/i.test(ua)
        ? 'Android'
        : /iPhone|iPad/i.test(ua)
          ? 'iOS'
          : /Mac OS X/i.test(ua)
            ? 'macOS'
            : /Linux/i.test(ua)
              ? 'Linux'
              : 'Desconocido';
    setDevice({ browser, os, mobile });
  }, []);
  return (
    <section className="rounded-2xl border border-border bg-card/80 p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-neon-blue/30 bg-neon-blue/10 text-neon-blue">
          <Icon name={device.mobile ? 'smartphone' : 'monitor'} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-header text-sm font-black uppercase tracking-widest text-ink">Este dispositivo</p>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-emerald-300">
              Activo
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">{device.browser} · {device.os}</p>
          <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted">
            El historial completo de dispositivos y correos está disponible en las webs compatibles con el registro de sesiones.
          </p>
        </div>
      </div>
    </section>
  );
}

function SettingsDashboardInner({
  supabase,
  site,
  siteName = 'Ciszu Network',
  apiBase = '/api/auth/2fa',
  title = 'SETTINGS',
  subtitle,
  initialTab = 'profile',
  profileSlot,
  privacySlot,
  devicesSlot,
  statusSlot,
  billingSlot,
  fallbackActions,
  embedded = false,
  hideProfileName,
  dataRequestEndpoint,
}: SettingsDashboardProps) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [ready, setReady] = useState(false);
  const requestLeave = useSmartSaveLeaveGuard();

  useEffect(() => {
    setTab(readInitialTab(initialTab));
    setReady(true);
  }, [initialTab]);

  useEffect(() => {
    if (!ready || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('tab') !== tab) {
      url.searchParams.set('tab', tab);
      window.history.replaceState(null, '', url.toString());
    }
  }, [tab, ready]);

  const goTo = (next: SettingsTab) => {
    if (next === tab) return;
    requestLeave(() => setTab(next), {
      title: 'Cambios sin guardar en la configuración',
      description: 'Si cambias de sección ahora, los cambios pendientes de la sección actual se perderán. ¿Quieres guardarlos o descartarlos?',
    });
  };

  const sectionProps: AccountSettingsPanelProps = {
    supabase,
    site,
    siteName,
    apiBase,
    hideProfileName,
    dataRequestEndpoint,
    view: tab === 'help' ? undefined : tab,
  };

  const renderContent = () => {
    switch (tab) {
      case 'profile':
        return (
          <div className="space-y-6">
            {profileSlot}
            <AccountSettingsSections {...sectionProps} view="profile" hideProfileName={hideProfileName || Boolean(profileSlot)} />
          </div>
        );
      case 'privacy':
        return (
          <div className="space-y-6">
            <AccountSettingsSections {...sectionProps} view="privacy" />
            {privacySlot}
          </div>
        );
      case 'notifications':
        return <AccountSettingsSections {...sectionProps} view="notifications" />;
      case 'security':
        return <AccountSettingsSections {...sectionProps} view="security" />;
      case 'devices':
        return (
          <div className="space-y-6">
            {devicesSlot ?? <DeviceSummary />}
            <AccountSettingsSections {...sectionProps} view="devices" />
          </div>
        );
      case 'status':
        return (
          <div className="space-y-6">
            {statusSlot}
            <AccountSettingsSections {...sectionProps} view="status" />
          </div>
        );
      case 'billing':
        return (
          <div className="space-y-6">
            {billingSlot}
            <AccountSettingsSections {...sectionProps} view="billing" />
          </div>
        );
      case 'info':
        return <AccountSettingsSections {...sectionProps} view="info" />;
      case 'help':
        return (
          <div className="space-y-4">
            <div>
              <h2 className="font-header text-2xl font-black uppercase italic tracking-tighter text-neon-blue">AYUDA Y SOPORTE</h2>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-muted">Recursos, políticas y canales oficiales de {siteName}.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                { label: 'Términos de servicio', desc: 'Condiciones de uso del ecosistema.', href: '/terms' },
                { label: 'Política de privacidad', desc: 'Tratamiento de datos y privacidad.', href: '/policy' },
                { label: 'Preguntas frecuentes', desc: 'Respuestas rápidas del juego y la cuenta.', href: '/faq' },
                { label: 'Centro de ayuda', desc: 'Guías, atajos y documentación.', href: '/help' },
                { label: 'Contacto y soporte', desc: 'Escríbenos o abre un ticket.', href: '/support' },
                { label: 'Reportar un problema', desc: 'Envía feedback o reporta un bug.', href: '/feedback' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="group rounded-2xl border border-border bg-card/80 p-5 text-left transition hover:border-neon-blue/40 hover:bg-card"
                >
                  <p className="font-header text-sm font-black uppercase tracking-tight text-ink group-hover:text-neon-blue">{item.label}</p>
                  <p className="mt-2 text-[11px] leading-relaxed text-muted">{item.desc}</p>
                  <p className="mt-3 text-[9px] font-black uppercase tracking-widest text-neon-cyan">Abrir →</p>
                </a>
              ))}
            </div>
          </div>
        );
      case 'danger':
        return <AccountSettingsSections {...sectionProps} view="danger" />;
      default:
        return null;
    }
  };

  return (
    <div className="relative" data-settings-dashboard="1" data-settings-site={site}>
      <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-neon-purple/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/4 h-80 w-80 rounded-full bg-neon-cyan/10 blur-[120px]" />

      <div className={embedded ? 'relative' : 'relative mx-auto max-w-6xl px-0 pb-24 sm:px-2'}>
        {fallbackActions}
        <header className={`${embedded ? 'mb-6' : 'mb-10'} flex items-center gap-4`}>
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-border bg-card text-ink shadow-lg">
            <Icon name="settings" size={24} />
          </div>
          <div className="min-w-0">
            <h1 className={`${embedded ? 'text-2xl' : 'text-3xl md:text-5xl'} font-header font-black uppercase tracking-tighter text-ink`}>
              {title}
            </h1>
            <p className="text-[9px] font-black uppercase tracking-[0.25em] text-neon-cyan sm:text-[10px]">
              {subtitle ?? `${siteName} ecosystem settings`}
            </p>
          </div>
        </header>

        <div className="relative flex flex-col items-start gap-6 lg:flex-row lg:gap-8">
          <aside
            data-settings-sidebar="1"
            className="w-full shrink-0 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:w-72 lg:overflow-y-auto lg:overscroll-contain lg:pr-1.5 lg:[scrollbar-width:thin] lg:[&::-webkit-scrollbar]:w-1.5 lg:[&::-webkit-scrollbar-track]:bg-transparent lg:[&::-webkit-scrollbar-thumb]:rounded-full lg:[&::-webkit-scrollbar-thumb]:bg-white/20"
          >
            <div className="flex flex-col gap-1.5 rounded-2xl border border-border bg-card/70 p-3 backdrop-blur-xl">
              {MAIN_TABS.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left font-header text-[11px] font-bold uppercase tracking-widest transition-all ${
                      active
                        ? 'border-white/20 bg-white/10 text-ink shadow-lg'
                        : 'border-transparent text-muted hover:bg-white/5 hover:text-ink'
                    }`}
                  >
                    <span className={`${item.color} transition-transform group-hover:scale-110 ${active ? 'scale-110' : ''}`}>
                      <Icon name={item.icon} size={16} />
                    </span>
                    {item.label}
                  </button>
                );
              })}

              <div className="mt-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] p-2">
                <p className="flex items-center gap-3 px-2 py-2 font-header text-[11px] font-black uppercase tracking-widest text-emerald-300">
                  <Icon name="shield" size={15} />
                  Seguridad
                </p>
                <div className="ml-3 space-y-1 border-l border-emerald-400/20 pl-3">
                  {SECURITY_SUBTABS.map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => goTo(item.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest transition ${
                          active ? 'bg-white/10 text-emerald-200' : 'text-muted hover:bg-white/5 hover:text-emerald-200'
                        }`}
                      >
                        <Icon name={item.icon} size={13} />
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {OTHER_TABS.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => goTo(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left font-header text-[11px] font-bold uppercase tracking-widest transition-all ${
                      active
                        ? 'border-white/20 bg-white/10 text-ink shadow-lg'
                        : 'border-transparent text-muted hover:bg-white/5 hover:text-ink'
                    }`}
                  >
                    <span className={`${item.color} transition-transform group-hover:scale-110 ${active ? 'scale-110' : ''}`}>
                      <Icon name={item.icon} size={16} />
                    </span>
                    {item.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => goTo('danger')}
                aria-current={tab === 'danger' ? 'page' : undefined}
                className={`mt-2 flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left font-header text-[11px] font-black uppercase tracking-widest transition-all ${
                  tab === 'danger'
                    ? 'border-red-500/40 bg-red-500/15 text-red-300'
                    : 'border-red-500/20 bg-red-500/5 text-red-400/80 hover:bg-red-500/15'
                }`}
              >
                <Icon name="warning" size={15} />
                Zona de peligro
              </button>

              <button
                type="button"
                onClick={() =>
                  requestLeave(() => { void performLogout(supabase); }, {
                    title: 'Cambios sin guardar antes de cerrar sesión',
                    description: 'Tienes cambios pendientes en la configuración. Si cierras sesión ahora se perderán. ¿Quieres guardarlos o descartarlos?',
                  })
                }
                className="flex w-full items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-left font-header text-[11px] font-black uppercase tracking-widest text-red-400 transition hover:bg-red-500 hover:text-white"
              >
                <Icon name="logout" size={15} />
                Cerrar sesión
              </button>
            </div>
          </aside>

          <main className="min-w-0 flex-1">
            <div className="relative overflow-hidden rounded-[2rem] border border-border bg-card/70 p-5 shadow-2xl backdrop-blur-xl sm:p-8">
              <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-neon-blue/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-12 h-48 w-48 rounded-full bg-neon-purple/10 blur-3xl" />
              <div key={tab} className="relative space-y-6">
                {ready ? renderContent() : null}
              </div>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default function SettingsDashboard(props: SettingsDashboardProps) {
  return (
    <SmartSaveGuardProvider
      title="Tienes cambios sin guardar"
      description="Si cambias de sección o sales de la configuración ahora, los cambios pendientes se perderán. ¿Qué quieres hacer?"
    >
      <SettingsDashboardInner {...props} />
    </SmartSaveGuardProvider>
  );
}

export function AccountSettingsPanelEmbedded(props: SettingsDashboardProps) {
  return <SettingsDashboard {...props} embedded />;
}
