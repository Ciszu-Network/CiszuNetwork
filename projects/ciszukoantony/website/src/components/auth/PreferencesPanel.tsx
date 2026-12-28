'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/store';
import {
  applyFontSize,
  applyMuted,
  getPreferences,
  updatePreferences,
  pushPreferencesToProfile,
  FONT_SIZE_MIN,
  FONT_SIZE_MAX,
  FONT_SIZE_STEP,
} from '@/lib/preferences';
import { I } from '@/config/navigation';
import { LanguagesModal, useToast, LANGUAGE_OPTIONS, isLangAvailable, LANG_BLOCKED_MESSAGE, setCookieConsent, clearCookieConsent, useCookieConsent, markVoluntaryReload, useSeason } from '@ciszu/ui';
import { useDict } from '@/components/providers/I18nProvider';
import { navLabel, t } from '@/lib/i18n';

const MoonIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  </svg>
);

const SunIcon = ({ className = 'w-5 h-5' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="currentColor" strokeWidth={1}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 1v3m0 16v3M4.22 4.22l2.12 2.12m11.32 11.32l2.12 2.12M1 12h3m16 0h3M4.22 19.78l2.12-2.12M19.78 4.22l-2.12 2.12" strokeLinecap="round" />
  </svg>
);

const VolumeMuteIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2}>
    <path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none" />
    <path d="m14 9 6 6M20 9l-6 6" strokeLinecap="round" />
  </svg>
);

const VolumeIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2}>
    <path d="M11 5 6 9H2v6h4l5 4V5z" fill="currentColor" stroke="none" />
    <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a9 9 0 0 1 0 12" strokeLinecap="round" />
  </svg>
);

const IcoZoomMinus = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.35-4.35" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);
const IcoZoomPlus = () => (
  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <path d="m21 21-4.35-4.35" />
    <line x1="11" y1="8" x2="11" y2="14" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);

const HELP_LINKS = [
  { name: 'FAQ', href: '/faq', icon: I.faq },
  { name: 'Support', href: '/support', icon: I.support },
  { name: 'Contact', href: '/contact', icon: I.contact },
  { name: 'Feedback', href: '/feedback', icon: I.feedback },
];

/**
 * Panel de preferencias locales (sistema compartido con las demás webs).
 * Idioma: LanguagesModal con los 4 idiomas INDIVIDUALES (es-latam, es-es,
 * en-us, en-uk) + bloqueados atenuados con toast rojo. Tema: mismo botón
 * sol/luna del resto de webs. Cambios de idioma/tema avisan con toast azul
 * y recargan la página (el store programa la recarga diferida).
 */
export default function PreferencesPanel() {
  const dict = useDict();
  const { user, theme, setTheme, language, setLanguage } = useAppStore();
  const { toast } = useToast();
  const { decorationsOn, setDecorationsOn } = useSeason();
  const [prefs, setPrefs] = useState(() => getPreferences());
  const [langOpen, setLangOpen] = useState(false);

  const syncToProfile = () => {
    if (user) pushPreferencesToProfile(user.id);
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    updatePreferences({ theme: next });
    syncToProfile();
    setTheme(next);
    toast(next === 'dark' ? dict.common.darkEnabled : dict.common.lightEnabled, 'info');
  };

  const handleLangSelect = (code: string) => {
    if (!isLangAvailable(code)) {
      // Idiomas bloqueados: toast de ERROR (rojo).
      toast(LANG_BLOCKED_MESSAGE, 'error');
      return;
    }
    if (code === language) return;
    // Los 4 idiomas son individuales: se guarda el código exacto.
    updatePreferences({ lang: code as never });
    setPrefs((p) => ({ ...p, lang: code as never }));
    syncToProfile();
    setLanguage(code as never);
    toast(t(dict.nav.languageChanged, { lang: LANGUAGE_OPTIONS.find((l) => l.code === code)?.label ?? code }), 'info');
  };

  const currentLang = LANGUAGE_OPTIONS.find((l) => l.code === language) ?? LANGUAGE_OPTIONS[0];
  const isDark = theme === 'dark';
  const isEs = String(language).toLowerCase().startsWith('es');

  // Clases adaptadas al tema claro/oscuro.
  const surfaceBtn = isDark
    ? 'bg-white/5 border-white/10 text-white hover:border-neon-cyan/60 hover:text-neon-cyan'
    : 'bg-black/5 border-black/10 text-black hover:border-neon-cyan/80 hover:text-brand-dark';
  const sectionTitleCls = `text-[10px] font-black uppercase tracking-[0.2em] mb-2 ${isDark ? 'text-white/40' : 'text-black/50'}`;

  // ── Cookies: el usuario SIEMPRE puede rechazar o reaparecer el aviso. ──
  const cookieConsent = useCookieConsent();
  const cookieStateLabel = cookieConsent === 'accepted'
    ? dict.prefs.cookieAccepted
    : cookieConsent === 'rejected'
      ? dict.prefs.cookieRejected
      : dict.prefs.cookieUndecided;
  const cookieStateCls = cookieConsent === 'accepted'
    ? 'bg-green-500/10 border-green-500/40 text-green-400'
    : cookieConsent === 'rejected'
      ? 'bg-red-500/10 border-red-500/40 text-red-400'
      : surfaceBtn;

  const handleCookieReject = () => {
    setCookieConsent('rejected');
    toast(dict.prefs.cookieRejectedToast, 'info');
    // Recarga voluntaria (acción de la UI): se marca para que el AdBlockerGuard
    // no la trate como un F5 manual y no vuelva a aparecer.
    window.setTimeout(() => { markVoluntaryReload(); window.location.reload(); }, 1800);
  };
  const handleCookieAccept = () => {
    setCookieConsent('accepted');
    toast(dict.prefs.cookieAcceptedToast, 'info');
    // Recarga voluntaria (acción de la UI): se marca para que el AdBlockerGuard
    // no la trate como un F5 manual y no vuelva a aparecer.
    window.setTimeout(() => { markVoluntaryReload(); window.location.reload(); }, 1800);
  };
  const handleCookieReappear = () => {
    clearCookieConsent();
    toast(dict.prefs.cookieReappearToast, 'info');
    // Recarga voluntaria (acción de la UI): se marca para que el AdBlockerGuard
    // no la trate como un F5 manual y no vuelva a aparecer.
    window.setTimeout(() => { markVoluntaryReload(); window.location.reload(); }, 1800);
  };

  const changeZoom = (delta: number) => {
    const next = Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, prefs.fontSize + delta));
    const updated = updatePreferences({ fontSize: next });
    setPrefs(updated);
    applyFontSize(next);
    syncToProfile();
  };

  const toggleMuted = () => {
    const next = !prefs.muted;
    const updated = updatePreferences({ muted: next });
    setPrefs(updated);
    applyMuted(next);
    syncToProfile();
    toast(next ? dict.prefs.mutedToast : dict.prefs.unmutedToast, 'info');
  };

  const toggleRedirectGuard = () => {
    const next = !prefs.redirectGuard;
    const updated = updatePreferences({ redirectGuard: next });
    setPrefs(updated);
    syncToProfile();
    toast(next ? dict.prefs.redirectOn : dict.prefs.redirectOff, 'info');
  };

  const toggleActivityGuard = () => {
    const next = !prefs.activityGuard;
    const updated = updatePreferences({ activityGuard: next });
    setPrefs(updated);
    syncToProfile();
    toast(next ? dict.prefs.protectOn : dict.prefs.protectOff, 'info');
  };

  const switchCls = (on: boolean, onTrack: string) =>
    `w-9 h-5 rounded-full relative transition-colors ${on ? onTrack : isDark ? 'bg-white/15' : 'bg-black/15'}`;

  return (
    <div className="space-y-4">
      {/* Tema e idioma: mismos controles que el menú hamburguesa/footer */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={toggleTheme}
          aria-label={isDark ? dict.prefs.lightMode : dict.prefs.darkMode}
          title={isDark ? dict.prefs.lightMode : dict.prefs.darkMode}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 cursor-pointer shadow-md border group shrink-0 ${
            isDark ? 'bg-white border-gray-100 hover:scale-110' : 'bg-yellow-400 border-yellow-500 hover:scale-110'
          }`}
        >
          {isDark ? (
            <MoonIcon className="w-5 h-5 text-black transition-transform duration-500 group-hover:-rotate-12" />
          ) : (
            <SunIcon className="w-6 h-6 text-black transition-transform duration-500 group-hover:rotate-90" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setLangOpen(true)}
          className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-all active:scale-95 cursor-pointer text-xs font-bold font-header ${
            isDark
              ? 'bg-white/5 border-white/10 text-white hover:border-neon-cyan/60'
              : 'bg-black/5 border-black/10 text-black hover:border-neon-cyan/80'
          }`}
          title={dict.common.changeLanguage}
        >
          <span className="flex items-center gap-2">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2}>
              <circle cx="12" cy="12" r="10" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
              <path d="M2 12h20" />
            </svg>
            {dict.prefs.language}
          </span>
          <span className="flex items-center gap-1.5 text-[11px]">
            <span className="shrink-0 w-6 h-6 rounded-full overflow-hidden border border-white/10">{currentLang.flag}</span>
            <span className="truncate max-w-[90px] opacity-80">{currentLang.label}</span>
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 opacity-60" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </button>
      </div>

      {/* Zoom */}
      <div>
        <p className={`${sectionTitleCls} flex items-center gap-1.5 text-neon-cyan`}>
          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2}>
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
            <line x1="11" y1="8" x2="11" y2="14" />
            <line x1="8" y1="11" x2="14" y2="11" />
          </svg>
          {dict.prefs.zoom}
        </p>
        <div className="flex items-center gap-3">
          <button
            onClick={() => changeZoom(-FONT_SIZE_STEP)}
            disabled={prefs.fontSize <= FONT_SIZE_MIN}
            className={`p-2 rounded-lg border transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed shrink-0 cursor-pointer ${surfaceBtn}`}
            title={dict.prefs.zoomOut}
            aria-label={dict.prefs.zoomOut}
          >
            <IcoZoomMinus />
          </button>
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <div className={`relative flex-1 h-2 rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-black/10'}`}>
              <div
                className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-blue transition-all duration-200"
                style={{ width: `${((prefs.fontSize - FONT_SIZE_MIN) / (FONT_SIZE_MAX - FONT_SIZE_MIN)) * 100}%` }}
              />
            </div>
            <span className="w-12 text-center text-xs font-header font-black text-neon-cyan tabular-nums shrink-0">
              {prefs.fontSize}%
            </span>
          </div>
          <button
            onClick={() => changeZoom(FONT_SIZE_STEP)}
            disabled={prefs.fontSize >= FONT_SIZE_MAX}
            className={`p-2 rounded-lg border transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed shrink-0 cursor-pointer ${surfaceBtn}`}
            title={dict.prefs.zoomIn}
            aria-label={dict.prefs.zoomIn}
          >
            <IcoZoomPlus />
          </button>
        </div>
      </div>

      {/* Silenciar pestaña */}
      <button
        onClick={toggleMuted}
        className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 ${
          prefs.muted
            ? 'border-neon-pink bg-neon-pink/10 text-neon-pink hover:bg-neon-pink/20'
            : surfaceBtn
        }`}
        title={dict.prefs.muteTab}
      >
        <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
          {prefs.muted ? <VolumeMuteIcon /> : <VolumeIcon />}
          {dict.prefs.muteTab}
        </span>
        <span className={switchCls(prefs.muted, 'bg-neon-pink')}>
          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${prefs.muted ? 'left-4' : 'left-0.5'}`} />
        </span>
      </button>

      {/* Deco Tempo: temporadas y logos (también para invitados) */}
      <div>
        <p className={sectionTitleCls}>Deco Tempo</p>
        <button
          onClick={() => {
            const next = !decorationsOn;
            setDecorationsOn(next);
            toast(next ? (isEs ? 'Deco Tempo activado.' : 'Deco Tempo enabled.') : (isEs ? 'Deco Tempo desactivado.' : 'Deco Tempo disabled.'), 'info');
          }}
          aria-pressed={decorationsOn}
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 ${
            decorationsOn ? 'bg-cyan-500/10 border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/20' : surfaceBtn
          }`}
        >
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M19.07 4.93 4.93 19.07" />
              <path d="m9 5 3 3 3-3M9 19l3-3 3 3M5 9l3 3-3 3M19 9l-3 3 3 3" />
            </svg>
            {isEs ? 'Decoración y logos de temporada' : 'Seasonal decorations & logos'}
          </span>
          <span className={switchCls(decorationsOn, 'bg-cyan-500/70')}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${decorationsOn ? 'left-4' : 'left-0.5'}`} />
          </span>
        </button>
        <p className={`mt-1.5 px-1 text-[9px] font-bold leading-relaxed ${isDark ? 'text-white/35' : 'text-black/40'}`}>
          {isEs ? 'Cambia isotipos, logotipos y decoración según la temporada activa. Funciona también sin iniciar sesión.' : 'Changes isotipos, logotypes and decorations with the active season. Works signed out too.'}
        </p>
      </div>

      {/* Cookies: rechazar en cualquier momento o reaparecer el aviso */}
      <div>
        <p className={sectionTitleCls}>{dict.prefs.cookies}</p>
        <div className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border ${cookieStateCls}`}>
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a10 10 0 0 0-6.88 17.26c1.89 1.74 4.3 2.74 6.88 2.74 5.52 0 10-4.48 10-10 0-2.58-1-5-2.74-6.88C17.52 3 15 2 12 2zm1 14a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm-4-3a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm6-2a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm-3-4a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
            </svg>
            {dict.prefs.cookies}
          </span>
          <span className="text-[10px] font-black uppercase tracking-widest">{cookieStateLabel}</span>
        </div>
        <div className="grid grid-cols-1 gap-1 mt-2">
          {cookieConsent !== 'rejected' && (
            <button
              onClick={handleCookieReject}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all active:scale-95 font-header font-bold text-xs uppercase tracking-widest"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
              </svg>
              {dict.prefs.rejectCookies}
            </button>
          )}
          {cookieConsent !== 'accepted' && (
            <button
              onClick={handleCookieAccept}
              className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-all active:scale-95 font-header font-bold text-xs uppercase tracking-widest ${surfaceBtn}`}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              {dict.prefs.acceptCookies}
            </button>
          )}
          <button
            onClick={handleCookieReappear}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-all active:scale-95 font-header font-bold text-xs uppercase tracking-widest ${surfaceBtn}`}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 4v6h6" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
            </svg>
            {dict.prefs.revisitCookies}
          </button>
        </div>
      </div>

      {/* Navegación segura */}
      <div>
        <p className={sectionTitleCls}>{dict.prefs.navigation}</p>
        <button
          onClick={toggleRedirectGuard}
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 ${
            prefs.redirectGuard
              ? 'bg-blue-500/10 border-blue-500/40 text-blue-300 hover:bg-blue-500/20'
              : surfaceBtn
          }`}
          title={dict.prefs.redirectNotice}
        >
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
            {dict.prefs.redirectNotice}
          </span>
          <span className={switchCls(prefs.redirectGuard, 'bg-blue-500/70')}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${prefs.redirectGuard ? 'left-4' : 'left-0.5'}`} />
          </span>
        </button>
        <button
          onClick={toggleActivityGuard}
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 mt-2 ${
            prefs.activityGuard
              ? 'bg-red-500/10 border-red-500/40 text-red-300 hover:bg-red-500/20'
              : surfaceBtn
          }`}
          title={dict.prefs.protectActionsTitle}
        >
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
            {dict.prefs.protectActions}
          </span>
          <span className={switchCls(prefs.activityGuard, 'bg-red-500/70')}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${prefs.activityGuard ? 'left-4' : 'left-0.5'}`} />
          </span>
        </button>
      </div>

      {/* Ayuda */}
      <div>
        <p className={`${sectionTitleCls} flex items-center gap-1.5 text-neon-pink`}>
          <span>{I.help}</span> {dict.prefs.help}
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {HELP_LINKS.map((l) => (
            <Link
              key={l.name}
              href={l.href}
              className={`flex items-center gap-2 py-2 px-3 rounded-lg border transition-all active:scale-95 font-header font-bold text-[11px] ${
                isDark
                  ? 'border-white/10 bg-white/5 text-gray-300 hover:text-neon-blue hover:border-neon-blue/40'
                  : 'border-black/10 bg-black/5 text-gray-700 hover:text-brand-dark hover:border-neon-blue/60'
              }`}
            >
              <span className="opacity-70 shrink-0">{l.icon}</span>
              {navLabel(dict, l.href)}
            </Link>
          ))}
        </div>
      </div>

      <p className={`text-[9px] font-bold text-center ${isDark ? 'text-gray-600' : 'text-gray-500'}`}>
        {t(dict.prefs.saved, { profile: user ? dict.prefs.savedProfile : '' })}
      </p>

      <LanguagesModal
        open={langOpen}
        title={dict.prefs.selectLanguage}
        current={language}
        onSelect={handleLangSelect}
        onClose={() => setLangOpen(false)}
        langs={LANGUAGE_OPTIONS.map((l) => ({
          ...l,
          available: isLangAvailable(l.code),
          active: l.code === language,
        }))}
      />
    </div>
  );
}