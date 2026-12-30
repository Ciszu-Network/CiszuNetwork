'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAppStore } from '@/store/useAppStore';
import { supabase } from '@/config/supabase';
import {
  loadPreferences,
  updatePreferences,
  applyZoom,
  setMuteTab,
  ZOOM_MIN,
  ZOOM_MAX,
  ZOOM_STEP,
  isLangAvailable,
  reloadAfterPrefChange,
} from '@/lib/preferences';
import { useToast, getCookieConsent, setCookieConsent, clearCookieConsent, useCookieConsent, LanguagesModal, LANGUAGE_OPTIONS, markVoluntaryReload } from '@ciszu/ui';
import { useT } from '@/hooks/useT';
import { useSeason } from '@/components/season/SeasonProvider';

export default function PreferencesPanel() {
  const { lang, setLang, darkMode, setDarkMode, user } = useAppStore();
  const t = useT();
  const { decorationsOn, setDecorationsOn } = useSeason();
  const { toast } = useToast();
  const [zoom, setZoom] = useState<number>(100);
  const [muted, setMuted] = useState<boolean>(false);
  const [redirectGuard, setRedirectGuard] = useState<boolean>(true);
  const [activityGuard, setActivityGuard] = useState<boolean>(true);
  const [langOpen, setLangOpen] = useState<boolean>(false);

  const handleLangSelect = (code: string) => {
    applyLang(code, code.toUpperCase());
    setLangOpen(false);
  };

  useEffect(() => {
    const prefs = loadPreferences();
    setZoom(prefs.zoom);
    setMuted(prefs.muteTab);
    setRedirectGuard(prefs.redirectGuard);
    setActivityGuard(prefs.activityGuard);
    applyZoom(prefs.zoom);
    setMuteTab(prefs.muteTab);
    setLang(prefs.lang);
    setDarkMode(prefs.theme === 'dark');
  }, []);

  const persist = () => {
    return updatePreferences({
      lang,
      theme: darkMode ? 'dark' : 'light',
      zoom,
      muteTab: muted,
    });
  };

  // Persistir localStorage + sincronizar a la nube si hay sesión
  useEffect(() => {
    persist();
    if (!user) return;
    supabase
      .from('profiles')
      .update({
        settings_lang: lang === 'en-us' || lang === 'en-uk' ? 'en' : 'es',
        settings_theme: darkMode ? 'dark' : 'light',
        settings_controls: { zoom, mute_tab: muted },
      })
      .eq('id', user.id)
      .then((res: { error: Error | null }) => {
        if (res.error) console.error('[PreferencesPanel] Error sincronizando ajustes:', res.error);
      });
  }, [lang, darkMode, zoom, muted, user?.id]);

  const applyLang = (code: string, label: string) => {
    if (!isLangAvailable(code)) {
      toast(`[SISTEMA]: ${t.prefs.unavailable.replace('{label}', label)}`, 'error');
      return;
    }
    setLang(code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk');
    updatePreferences({ lang: code as 'es-latam' | 'es-es' | 'en-us' | 'en-uk' });
    reloadAfterPrefChange(`[SISTEMA]: ${t.system.langChanged.replace('{label}', label)}`);
  };

  const applyTheme = () => {
    const next = !darkMode;
    setDarkMode(next);
    updatePreferences({ theme: next ? 'dark' : 'light' });
    reloadAfterPrefChange(next ? `[SISTEMA]: ${t.system.darkOn}` : `[SISTEMA]: ${t.system.lightOn}`);
  };

  const changeZoom = (delta: number) => {
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom + delta));
    setZoom(next);
    applyZoom(next);
    updatePreferences({ zoom: next });
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMuteTab(next);
    updatePreferences({ muteTab: next });
    toast(next ? `[SISTEMA]: ${t.prefs.muteTab}.` : `[SISTEMA]: ${t.prefs.muteTab}`, 'info');
  };

  // ── Cookies: el usuario SIEMPRE puede rechazar o reaparecer el aviso. ──
  const cookieConsent = useCookieConsent();
  const cookieStateLabel = cookieConsent === 'accepted' ? t.prefs.cookieAccepted : cookieConsent === 'rejected' ? t.prefs.cookieRejected : t.prefs.cookieUndecided;
  const cookieStateCls = cookieConsent === 'accepted'
    ? 'bg-green-500/10 border-green-500/40 text-green-400'
    : cookieConsent === 'rejected'
      ? 'bg-red-500/10 border-red-500/40 text-red-400'
      : 'bg-white/5 border-white/10 text-white/80';

  const handleCookieReject = () => {
    setCookieConsent('rejected');
    toast(`[SISTEMA]: ${t.system.cookiesRejected}`, 'info');
    // Recarga voluntaria (acción de la UI): se marca para que el AdBlockerGuard
    // no la trate como un F5 manual y no vuelva a aparecer.
    window.setTimeout(() => { markVoluntaryReload(); window.location.reload(); }, 1800);
  };
  const handleCookieAccept = () => {
    setCookieConsent('accepted');
    toast(`[SISTEMA]: ${t.system.cookiesAccepted}`, 'info');
    // Recarga voluntaria (acción de la UI): se marca para que el AdBlockerGuard
    // no la trate como un F5 manual y no vuelva a aparecer.
    window.setTimeout(() => { markVoluntaryReload(); window.location.reload(); }, 1800);
  };
  const handleCookieReappear = () => {
    clearCookieConsent();
    toast(`[SISTEMA]: ${t.system.cookiesReappear}`, 'info');
    // Recarga voluntaria (acción de la UI): se marca para que el AdBlockerGuard
    // no la trate como un F5 manual y no vuelva a aparecer.
    window.setTimeout(() => { markVoluntaryReload(); window.location.reload(); }, 1800);
  };

  return (
    <div className="relative z-[60] px-2 pt-1 pb-2 space-y-4">
      {/* Tema y Idioma: mismos controles que el navbar */}
      <div className="flex items-center justify-between gap-2">
        {/* Theme toggle (mismo estilo que el sidebar del navbar) */}
        <button
          onClick={applyTheme}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 cursor-pointer shadow-md border group ${
            darkMode ? 'bg-white border-gray-100 hover:scale-110' : 'bg-yellow-400 border-yellow-500 hover:scale-110'
          }`}
          title={darkMode ? t.common.lightMode : t.common.darkMode}
        >
          {darkMode ? (
            <svg className="w-5 h-5 text-black transition-transform duration-500 group-hover:rotate-12" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          ) : (
            <svg className="w-6 h-6 text-black transition-transform duration-500 group-hover:rotate-90" viewBox="0 0 24 24" fill="currentColor" stroke="black" strokeWidth={1}>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 1v3m0 16v3M4.22 4.22l2.12 2.12m11.32 11.32l2.12 2.12M1 12h3m16 0h3M4.22 19.78l2.12-2.12M19.78 4.22l-2.12 2.12" strokeLinecap="round" />
            </svg>
          )}
        </button>

        {/* Idioma */}
        <button
          onClick={() => setLangOpen(true)}
          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white hover:border-neon-cyan/50 hover:text-neon-cyan transition-all active:scale-95"
          title={t.menu.selectLanguage}
        >
          <span className="flex items-center gap-2 text-xs font-header font-bold uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="2" y1="12" x2="22" y2="12" />
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
            </svg>
            {t.prefs.language}
          </span>
          <span className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full overflow-hidden shadow-inner border border-white/10 shrink-0">
              {(LANGUAGE_OPTIONS.find((l) => l.code === lang) || LANGUAGE_OPTIONS.find((l) => l.code === 'en-us'))?.flag}
            </span>
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 text-neon-cyan" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 9l6 6 6-6" />
            </svg>
          </span>
        </button>
      </div>

      {/* Zoom */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 mb-2">{t.prefs.zoom}</p>
        <div className="flex items-center gap-3">
          <button
            onClick={() => changeZoom(-ZOOM_STEP)}
            disabled={zoom <= ZOOM_MIN}
            className="w-9 h-9 shrink-0 rounded-lg bg-white/5 border border-white/10 text-white hover:border-neon-blue/50 hover:text-neon-cyan transition-all active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center justify-center"
            title={t.prefs.zoomOut}
            aria-label={t.prefs.zoomOut}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
          </button>
          <div className="flex-1 min-w-0 flex items-center gap-2">
            <div className="relative flex-1 h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="absolute left-0 top-0 h-full rounded-full bg-gradient-to-r from-neon-cyan to-neon-purple transition-all duration-200"
                style={{ width: `${((zoom - ZOOM_MIN) / (ZOOM_MAX - ZOOM_MIN)) * 100}%` }}
              />
            </div>
            <span className="w-12 text-center text-xs font-header font-black text-neon-cyan tabular-nums shrink-0">{zoom}%</span>
          </div>
          <button
            onClick={() => changeZoom(ZOOM_STEP)}
            disabled={zoom >= ZOOM_MAX}
            className="w-9 h-9 shrink-0 rounded-lg bg-white/5 border border-white/10 text-white hover:border-neon-blue/50 hover:text-neon-cyan transition-all active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center justify-center"
            title={t.prefs.zoomIn}
            aria-label={t.prefs.zoomIn}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
              <line x1="11" y1="8" x2="11" y2="14" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
          </button>
        </div>
      </div>

      {/* Silenciar pestaña */}
      <button
        onClick={toggleMute}
        className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 ${
          muted
            ? 'bg-red-500/10 border-red-500/40 text-red-400 hover:bg-red-500/20'
            : 'bg-white/5 border-white/10 text-white/80 hover:border-neon-purple/50 hover:text-neon-purple'
        }`}
        title={t.prefs.muteTab}
      >
        <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            {muted ? (
              <g>
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </g>
            ) : (
              <g>
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </g>
            )}
          </svg>
          {t.prefs.muteTab}
        </span>
        <span className={`w-9 h-5 rounded-full relative transition-colors ${muted ? 'bg-red-500/70' : 'bg-white/15'}`}>
          <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${muted ? 'left-4' : 'left-0.5'}`} />
        </span>
      </button>

      {/* Deco Tempo: disponible también para invitados (localStorage) */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 mb-2">Deco Tempo</p>
        <button
          onClick={() => {
            const next = !decorationsOn;
            void setDecorationsOn(next);
            toast(next ? '[SISTEMA]: Deco Tempo activado.' : '[SISTEMA]: Deco Tempo desactivado.', 'info');
          }}
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 ${
            decorationsOn
              ? 'bg-cyan-500/10 border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/20'
              : 'bg-white/5 border-white/10 text-white/80 hover:border-cyan-400/50 hover:text-cyan-200'
          }`}
          title={String(lang).toLowerCase().startsWith('es') ? 'Activa o desactiva las decoraciones y logos de temporada' : 'Toggle seasonal decorations and logos'}
        >
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M19.07 4.93 4.93 19.07" />
              <path d="m9 5 3 3 3-3M9 19l3-3 3 3M5 9l3 3-3 3M19 9l-3 3 3 3" />
            </svg>
            {String(lang).toLowerCase().startsWith('es') ? 'Decoraciones de temporada y logos' : 'Seasonal decorations & logos'}
          </span>
          <span className={`w-9 h-5 shrink-0 rounded-full relative transition-colors ${decorationsOn ? 'bg-cyan-400/70' : 'bg-white/15'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${decorationsOn ? 'left-4' : 'left-0.5'}`} />
          </span>
        </button>
        <p className="mt-1.5 px-1 text-[9px] font-bold leading-relaxed text-white/35">
          {String(lang).toLowerCase().startsWith('es')
            ? 'Cambia decoración, isotipo y logotipo según la temporada activa. Funciona también sin iniciar sesión.'
            : 'Changes decoration, isotipo and logotype with the active season. Works without signing in.'}
        </p>
      </div>

      {/* Cookies: rechazar en cualquier momento o reaparecer el aviso */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 mb-2">{t.prefs.cookies}</p>
        <div className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border ${cookieStateCls}`}>
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2a10 10 0 0 0-6.88 17.26c1.89 1.74 4.3 2.74 6.88 2.74 5.52 0 10-4.48 10-10 0-2.58-1-5-2.74-6.88C17.52 3 15 2 12 2zm1 14a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm-4-3a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm6-2a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm-3-4a1 1 0 1 1 0-2 1 1 0 0 1 0 2z" />
            </svg>
            {t.prefs.cookies}
          </span>
          <span className="text-[10px] font-black uppercase tracking-widest">{cookieStateLabel}</span>
        </div>
        <div className="grid grid-cols-1 gap-1.5 mt-2">
          {cookieConsent !== 'rejected' && (
            <button
              onClick={handleCookieReject}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all active:scale-95 font-header font-bold text-xs uppercase tracking-widest"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
              </svg>
              {t.prefs.rejectCookies}
            </button>
          )}
          {cookieConsent !== 'accepted' && (
            <button
              onClick={handleCookieAccept}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/80 hover:border-neon-purple/50 hover:text-neon-purple transition-all active:scale-95 font-header font-bold text-xs uppercase tracking-widest"
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              {t.prefs.acceptCookies}
            </button>
          )}
          <button
            onClick={handleCookieReappear}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/10 text-white/80 hover:border-neon-purple/50 hover:text-neon-purple transition-all active:scale-95 font-header font-bold text-xs uppercase tracking-widest"
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 4v6h6" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" />
            </svg>
            {t.prefs.reappearCookies}
          </button>
        </div>
      </div>

      {/* Navegación segura */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 mb-2">{t.prefs.safeNavigation}</p>
        <button
          onClick={() => { const next = !redirectGuard; setRedirectGuard(next); updatePreferences({ redirectGuard: next }); toast(next ? t.system.redirectOn : t.system.redirectOff, 'info'); }}
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 ${
            redirectGuard
              ? 'bg-blue-500/10 border-blue-500/40 text-blue-300 hover:bg-blue-500/20'
              : 'bg-white/5 border-white/10 text-white/80 hover:border-blue-400/50 hover:text-blue-300'
          }`}
          title={t.prefs.redirectNotice}
        >
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
              <polyline points="15 3 21 3 21 9" />
              <line x1="10" y1="14" x2="21" y2="3" />
            </svg>
            {t.prefs.redirectNotice}
          </span>
          <span className={`w-9 h-5 rounded-full relative transition-colors ${redirectGuard ? 'bg-blue-500/70' : 'bg-white/15'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${redirectGuard ? 'left-4' : 'left-0.5'}`} />
          </span>
        </button>
        <button
          onClick={() => { const next = !activityGuard; setActivityGuard(next); updatePreferences({ activityGuard: next }); toast(next ? t.system.protectionOn : t.system.protectionOff, 'info'); }}
          className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 rounded-lg border transition-all active:scale-95 mt-2 ${
            activityGuard
              ? 'bg-red-500/10 border-red-500/40 text-red-300 hover:bg-red-500/20'
              : 'bg-white/5 border-white/10 text-white/80 hover:border-red-400/50 hover:text-red-300'
          }`}
          title={t.prefs.protectActions}
        >
          <span className="flex items-center gap-2 font-header font-bold text-xs uppercase tracking-widest">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
            {t.prefs.protectActions}
          </span>
          <span className={`w-9 h-5 rounded-full relative transition-colors ${activityGuard ? 'bg-red-500/70' : 'bg-white/15'}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${activityGuard ? 'left-4' : 'left-0.5'}`} />
          </span>
        </button>
      </div>

      {/* Ayuda */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40 mb-2">{t.prefs.help}</p>
        <div className="grid grid-cols-1 gap-1">
          {[
            { href: '/help', label: t.prefs.helpCenter },
            { href: '/faq', label: t.prefs.faq },
            { href: '/support', label: t.prefs.support },
            { href: '/rules', label: t.prefs.gameRules },
          ].map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-2 px-3 py-1.5 rounded-md text-[11px] font-header font-bold text-gray-400 hover:text-neon-cyan hover:bg-white/5 transition-all"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-neon-cyan/60" />
              {item.label}
            </Link>
          ))}
        </div>
      </div>

      {user && (
        <p className="text-[9px] text-gray-600 font-bold uppercase tracking-widest text-center">
          {t.prefs.synced}
        </p>
      )}

      <LanguagesModal
        open={langOpen}
        title={t.menu.selectLanguage}
        current={lang}
        onSelect={handleLangSelect}
        onClose={() => setLangOpen(false)}
        langs={LANGUAGE_OPTIONS.filter((l) => isLangAvailable(l.code)).map((l) => ({
          ...l,
          available: isLangAvailable(l.code),
          active: l.code === lang,
        }))}
      />
    </div>
  );
}
