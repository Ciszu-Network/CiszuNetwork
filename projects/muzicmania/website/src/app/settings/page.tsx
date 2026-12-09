import Link from 'next/link';
import { Icon } from '@ciszu/ui';
import SettingsHeader from '@/components/layout/SettingsHeader';

const cards = [
  {
    href: '/settings/profile',
    icon: 'user',
    title: 'Perfil y apariencia',
    desc: 'Foto, banner, nombre visible, biografía, país y skin del nombre.',
  },
  {
    href: '/settings/account',
    icon: 'shield',
    title: 'Cuenta y seguridad',
    desc: 'Contraseña, MFA, sesiones, dispositivos, notificaciones y facturación.',
  },
  {
    href: '/settings/account#billing',
    icon: 'star',
    title: 'Facturación y puntos',
    desc: 'Plan actual, puntos MZP, métodos de pago y compras.',
  },
  {
    href: '/settings/security',
    icon: 'shield',
    title: 'Seguridad y dispositivos',
    desc: 'Sesión actual, IP, cierre de sesiones y acceso a MFA.',
  },
  {
    href: '/settings/status',
    icon: 'chart-bar',
    title: 'Estado de la cuenta',
    desc: 'Karma, strikes, sanciones, apelaciones y estado general.',
  },
];

export default function SettingsHubPage() {
  return (
    <div className="min-h-screen pt-24 pb-20 px-4 relative overflow-hidden">
      <SettingsHeader />
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-10 h-72 w-72 -translate-x-1/2 rounded-full bg-neon-blue/10 blur-[120px]" />
      </div>
      <div className="mx-auto max-w-3xl space-y-8">
        <header className="text-center">
          <p className="text-[10px] font-black uppercase tracking-[0.35em] text-neon-blue">CISZU ID</p>
          <h1 className="mt-2 font-header text-3xl font-black uppercase tracking-widest text-ink">Configuración</h1>
          <p className="mt-2 text-sm text-muted">
            Ajustes de tu cuenta en MuzicMania. Los datos globales de CISZU ID se gestionan en Ciszu Network.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          {cards.map((card) => (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-2xl border border-border bg-card p-5 transition-all hover:-translate-y-1 hover:border-neon-blue/60"
            >
              <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-neon-blue/10 text-neon-blue">
                <Icon name={card.icon} size={22} />
              </span>
              <h2 className="mt-4 font-header text-sm font-black uppercase tracking-widest text-ink">{card.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">{card.desc}</p>
            </Link>
          ))}
          <a
            href="https://ciszunetwork.vercel.app/settings"
            className="group rounded-2xl border border-border bg-card p-5 transition-all hover:-translate-y-1 hover:border-neon-purple/60"
          >
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-neon-purple/10 text-neon-purple">
              <Icon name="external" size={22} />
            </span>
            <h2 className="mt-4 font-header text-sm font-black uppercase tracking-widest text-ink">Cuenta CISZU ID</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Correo, teléfono, contraseña global y vínculos de la cuenta se cambian en Ciszu Network.
            </p>
          </a>
        </div>

        <p className="text-center text-[10px] font-bold uppercase tracking-widest text-muted">
          Preferencias = ajustes locales de este dispositivo. Opciones = acciones de esta cuenta.
        </p>
      </div>
    </div>
  );
}
