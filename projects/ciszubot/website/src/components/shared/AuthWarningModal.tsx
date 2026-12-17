'use client';
import Link from 'next/link';
import { useClientI18n } from '@/hooks/useClientI18n';
import { useAppStore } from '@/store';

interface AuthWarningModalProps {
  isOpen: boolean;
  onClose: () => void;
  message?: string;
}

/**
 * Modal de interacción con cuenta requerida (CiszuBot). Diferencia el estado
 * dual: con solo Discord avisa que hace falta CISZU ID; con solo CISZU ID y
 * una acción que exige Discord pide conectar Discord OAuth; sin sesión muestra
 * el bloqueo normal de invitado.
 */
export default function AuthWarningModal({ isOpen, onClose, message }: AuthWarningModalProps) {
  const { dict } = useClientI18n();
  const user = useAppStore((state) => state.user);
  if (!isOpen) return null;

  const provider = user?.provider ?? null;
  const discordOnly = provider === 'discord';
  const ciszuOnly = provider === 'ciszu';
  const title = discordOnly
    ? 'CISZU ID requerido'
    : ciszuOnly
      ? 'Discord requerido'
      : 'Invitado';
  const body = discordOnly
    ? `Estás conectado con Discord${user?.name ? ` como ${user.name}` : ''}, pero esta acción necesita tu cuenta CISZU ID. Inicia sesión con CISZU ID para continuar.`
    : ciszuOnly
      ? message || 'Estás conectado con CISZU ID. Para esta función necesitas conectar Discord OAuth.'
      : message || 'Necesitas una cuenta para interactuar en esta sección.';

  let nextPath = '/';
  try {
    if (typeof window !== 'undefined') nextPath = `${window.location.pathname}${window.location.search}`;
  } catch {
    nextPath = '/';
  }

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-black/95 backdrop-blur-md" onClick={onClose} />
      <div className="relative w-full max-w-sm bg-black border-2 border-neon-red/30 p-10 rounded-[3rem] text-center space-y-8 shadow-[0_0_80px_rgba(255,0,0,0.15)] animate-fade-in-up">
        <div
          className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto border ${
            discordOnly
              ? 'bg-neon-blue/10 border-neon-blue/30 text-neon-blue'
              : ciszuOnly
                ? 'bg-[#5865F2]/10 border-[#5865F2]/40 text-[#8ea1ff]'
                : 'bg-neon-red/10 border border-neon-red/30 text-neon-red'
          }`}
        >
          <div className="w-10 h-10">
            {discordOnly ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            ) : ciszuOnly ? (
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.3698a19.7913 19.7913 0 0 0-4.8851-1.5152.0741.0741 0 0 0-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 0 0-.0785-.037 19.7363 19.7363 0 0 0-4.8852 1.515.0699.0699 0 0 0-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 0 0 .0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 0 0 .0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 0 0-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 0 1-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 0 1 .0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 0 1 .0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 0 1-.0066.1276 12.2986 12.2986 0 0 1-1.873.8914.0766.0766 0 0 0-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 0 0 .0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 0 0 .0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 0 0-.0312-.0286z" /></svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
            )}
          </div>
        </div>
        <div className="space-y-3">
          <h3 className="text-2xl font-header font-black text-white uppercase tracking-tighter">{title}</h3>
          <p className="text-white/40 font-bold uppercase text-[10px] leading-relaxed tracking-widest px-4">{body}</p>
        </div>
        <div className="flex flex-col gap-3">
          <button onClick={onClose} className="w-full py-4 rounded-2xl font-header font-black uppercase tracking-widest text-sm bg-white/10 text-white border border-white/20 hover:bg-white/20 transition-all">
            {dict.authNotice.continueAsGuest}
          </button>
          {discordOnly ? (
            <Link
              href={`/login?next=${encodeURIComponent(nextPath)}`}
              className="flex h-12 items-center justify-center rounded-2xl bg-gradient-to-r from-neon-blue via-[#6600ff] to-neon-pink text-white font-header font-black uppercase tracking-widest text-[10px] hover:scale-105 active:scale-95 transition-all shadow-lg shadow-neon-pink/20"
            >
              Iniciar sesión con CISZU ID
            </Link>
          ) : ciszuOnly ? (
            <a
              href="/api/auth/discord"
              className="flex h-12 items-center justify-center rounded-2xl bg-[#5865F2] text-white font-header font-black uppercase tracking-widest text-[10px] hover:scale-105 active:scale-95 transition-all shadow-lg shadow-[#5865F2]/20"
            >
              Conectar Discord OAuth
            </a>
          ) : (
            <div className="flex gap-3">
              <Link href="/login" className="flex-1 h-12 bg-gradient-to-r from-neon-purple to-neon-pink text-white rounded-2xl font-header font-black uppercase tracking-widest text-[10px] flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-lg shadow-neon-pink/20">{dict.authNotice.signIn}</Link>
              <Link href="/register" className="flex-1 h-12 border border-white/20 text-white rounded-2xl font-header font-black uppercase tracking-widest text-[10px] flex items-center justify-center hover:bg-white/10 transition-all">REGISTRARSE</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
