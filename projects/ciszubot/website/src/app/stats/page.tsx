'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { InfoHero } from '@ciszu/ui';
import MainLayout from '@/components/templates/MainLayout';
import QuickDocks from '@/components/molecules/QuickDocks';
import PageAmbience from '@/components/layout/PageAmbience';
import PageReveal from '@/components/layout/PageReveal';
import { INFO_THEME as THEME } from '@/components/layout/pageTheme';
import { usePageTitle } from '@/lib/usePageTitle';
import { useClientI18n } from '@/hooks/useClientI18n';
import useLiveBotStatus from '@/components/home/useLiveBotStatus';
import { resolveBotStatus } from '@/lib/botStatus';

// ---------------------------------------------------------------------------
// STATS — Estado del servidor e infraestructura (ciszunetwork / ciszukoantony /
// ciszubot).
//
// Reglas de este apartado:
//  - SOLO datos del servidor/plataforma: estado, red y seguridad.
//  - NO existen datos personales, ni búsqueda de usuarios, ni selección de
//    usuario, ni tracks, ni puntuaciones, ni multiplicadores (eso es MuzicMania).
//  - No se inventan métricas: todo lo que se muestra se mide en el cliente
//    (conexión, latencia real, contexto seguro, base de datos) o se marca como
//    "Sin datos" cuando no es comprobable.
// ---------------------------------------------------------------------------

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SB_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

const I = {
  server: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/></svg>,
  shield: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  activity: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>,
  lock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>,
  globe: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
  database: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>,
  refresh: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>,
  clock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
  warning: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>,
  check: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}><polyline points="20 6 9 17 4 12"/></svg>,
};

type Tone = 'ok' | 'warn' | 'unknown';

interface Check { label: string; detail: string; tone: Tone; }
interface Service { name: string; detail: string; tone: Tone; }

function toneColor(tone: Tone): string {
  if (tone === 'ok') return 'text-neon-green';
  if (tone === 'warn') return 'text-neon-red';
  return 'text-white/40';
}

function ToneDot({ tone }: { tone: Tone }) {
  return (
    <span className={`w-2.5 h-2.5 rounded-full bg-current ${tone === 'ok' ? 'animate-pulse' : ''} ${toneColor(tone)}`} />
  );
}

export default function StatsPage() {
  const { dict, lang } = useClientI18n();
  const isEn = lang.startsWith('en');
  const t = dict.statsPage;
  usePageTitle('STATS');
  const liveStatus = useLiveBotStatus(null);
  const resolved = resolveBotStatus(liveStatus, Date.now());
  const [checks, setChecks] = useState<Check[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [latency, setLatency] = useState<number | null>(null);
  const [dbLatency, setDbLatency] = useState<number | null>(null);
  const [lastCheck, setLastCheck] = useState<Date | null>(null);
  const [checking, setChecking] = useState(false);

  const runChecks = useCallback(async () => {
    setChecking(true);
    let webTone: Tone = 'unknown';
    let measured: number | null = null;
    let dbTone: Tone = 'unknown';
    let dbMeasured: number | null = null;

    // 1) Disponibilidad + latencia de la propia web (medición real).
    try {
      const t0 = performance.now();
      // HEAD a un recurso estático del CDN (sitemap): mide disponibilidad sin invocar función.
      const res = await fetch(`${window.location.origin}/sitemap.xml`, { method: 'HEAD', cache: 'no-store' });
      measured = Math.round(performance.now() - t0);
      webTone = res.ok ? 'ok' : 'warn';
    } catch {
      webTone = 'warn';
    }

    // 2) Base de datos (Supabase REST). Si no hay credenciales, "Sin datos".
    if (SB_URL && SB_KEY) {
      try {
        const t0 = performance.now();
        const res = await fetch(`${SB_URL}/rest/v1/`, {
          headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` },
          cache: 'no-store',
        });
        dbMeasured = Math.round(performance.now() - t0);
        dbTone = res.ok ? 'ok' : 'warn';
      } catch {
        dbTone = 'warn';
      }
    }

    const secureContext = typeof window !== 'undefined' ? window.isSecureContext : false;
    const https = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
    let storageOk = false;
    try {
      window.localStorage.setItem('__stats_probe', '1');
      window.localStorage.removeItem('__stats_probe');
      storageOk = true;
    } catch { storageOk = false; }

    setChecks([
      { label: isEn ? 'Network connection' : 'Conexión de red', detail: online ? (isEn ? 'Device online' : 'Dispositivo en línea') : (isEn ? 'No connection' : 'Sin conexión'), tone: online ? 'ok' : 'warn' },
      { label: isEn ? 'Encrypted connection (HTTPS)' : 'Conexión cifrada (HTTPS)', detail: https ? (isEn ? 'TLS active' : 'TLS activo') : (isEn ? 'Unencrypted connection' : 'Conexión no cifrada'), tone: https ? 'ok' : 'warn' },
      { label: isEn ? 'Secure context' : 'Contexto seguro', detail: secureContext ? (isEn ? 'Secure Context available' : 'Secure Context disponible') : (isEn ? 'Not available' : 'No disponible'), tone: secureContext ? 'ok' : 'warn' },
      { label: isEn ? 'Local storage' : 'Almacenamiento local', detail: storageOk ? (isEn ? 'Enabled' : 'Habilitado') : (isEn ? 'Blocked by browser' : 'Bloqueado por el navegador'), tone: storageOk ? 'ok' : 'warn' },
      { label: 'Cookies', detail: navigator.cookieEnabled ? (isEn ? 'Enabled' : 'Habilitadas') : (isEn ? 'Blocked' : 'Bloqueadas'), tone: navigator.cookieEnabled ? 'ok' : 'warn' },
      { label: 'Service Worker (PWA)', detail: 'serviceWorker' in navigator ? (isEn ? 'Supported' : 'Soportado') : (isEn ? 'Not supported' : 'No soportado'), tone: 'serviceWorker' in navigator ? 'ok' : 'unknown' },
      { label: isEn ? 'Database' : 'Base de datos', detail: dbTone === 'ok' ? (isEn ? 'Responding correctly' : 'Responde correctamente') : dbTone === 'warn' ? (isEn ? 'No response' : 'Sin respuesta') : (isEn ? 'No data' : 'Sin datos'), tone: dbTone },
    ]);

    setServices([
      { name: isEn ? 'Web application' : 'Aplicación web', detail: measured !== null ? `${measured} ms` : (isEn ? 'No data' : 'Sin datos'), tone: webTone },
      { name: isEn ? 'Database' : 'Base de datos', detail: dbMeasured !== null ? `${dbMeasured} ms` : (isEn ? 'No data' : 'Sin datos'), tone: dbTone },
      { name: isEn ? 'Delivery network (CDN)' : 'Red de entrega (CDN)', detail: isEn ? 'Assets served via CDN' : 'Assets servidos vía CDN', tone: 'unknown' },
      { name: isEn ? 'Transactional email' : 'Correo transaccional', detail: isEn ? 'No data' : 'Sin datos', tone: 'unknown' },
    ]);

    setLatency(measured);
    setDbLatency(dbMeasured);
    setLastCheck(new Date());
    setChecking(false);
  }, [isEn]);

  useEffect(() => {
    runChecks();
    const iv = window.setInterval(() => {
      if (document.visibilityState === 'visible') runChecks();
    }, 120000);
    return () => window.clearInterval(iv);
  }, [runChecks]);

  const okCount = checks.filter((c) => c.tone === 'ok').length;
  const healthPct = checks.length > 0 ? Math.round((okCount / checks.length) * 100) : 0;
  const overallTone: Tone = checks.length === 0 ? 'unknown' : healthPct >= 80 ? 'ok' : 'warn';

  const tiles = [
    { label: isEn ? 'Overall status' : 'Estado general', value: checks.length === 0 ? '—' : healthPct >= 80 ? (isEn ? 'OPERATIONAL' : 'OPERATIVO') : (isEn ? 'CHECK' : 'REVISAR'), tone: overallTone },
    { label: isEn ? 'Web latency' : 'Latencia web', value: latency !== null ? `${latency} ms` : '—', tone: latency !== null && latency < 800 ? 'ok' : 'unknown' as Tone },
    { label: isEn ? 'DB latency' : 'Latencia DB', value: dbLatency !== null ? `${dbLatency} ms` : '—', tone: dbLatency !== null && dbLatency < 800 ? 'ok' : 'unknown' as Tone },
    { label: isEn ? 'Checks OK' : 'Comprobaciones OK', value: checks.length > 0 ? `${okCount}/${checks.length}` : '—', tone: 'unknown' as Tone },
  ];

  const sectionVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.6 } },
  };

  return (
    <MainLayout>
      <div className="relative min-h-screen pt-24 pb-20 px-4">
        <PageAmbience />
        <div className="max-w-screen-xl mx-auto space-y-16">
        {/* --- HEADER --- */}
        <PageReveal className="relative space-y-6 pt-12">
          <InfoHero
            icon="signal"
            title={isEn ? 'Status' : 'Estado'}
            subtitle={isEn ? 'Server · Network · Security' : 'Servidor · Red · Seguridad'}
            theme={THEME}
          />
          <div className="flex justify-center">
            <button
              onClick={runChecks}
              disabled={checking}
              className="inline-flex items-center gap-3 px-6 py-3 rounded-2xl bg-black border border-neon-blue/30 text-neon-blue font-header font-black uppercase tracking-widest text-[10px] hover:bg-neon-blue hover:text-black transition-all disabled:opacity-40"
            >
              <span className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`}>{I.refresh}</span>
              {checking ? (isEn ? 'Checking…' : 'Comprobando…') : (isEn ? 'Refresh status' : 'Actualizar estado')}
            </button>
          </div>
        </PageReveal>

        {/* --- ESTADO DEL BOT (CiszuBot) --- */}
        <motion.section
          initial="hidden"
          animate="visible"
          variants={sectionVariants}
          className="bg-doc-dark border border-white/10 p-7 rounded-3xl"
        >
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-header text-lg font-black text-white">{t.botStatusTitle}</h2>
            <span
              className={`inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest ${
                resolved.online ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${resolved.online ? 'animate-pulse bg-emerald-400' : 'bg-red-400'}`}
              />
              {resolved.online ? dict.guildPage.botOnline : dict.guildPage.botOffline}
            </span>
            {!resolved.online && resolved.reason && (
              <span className="text-[10px] font-bold uppercase tracking-widest text-white/50">
                {dict.botStatus.reasons[resolved.reason]}
              </span>
            )}
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">{t.botGuilds}</p>
              <p className="text-xl font-header font-black text-white">{liveStatus?.guilds ?? '—'}</p>
            </div>
            <div>
              <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">{t.botCommands}</p>
              <p className="text-xl font-header font-black text-white">{liveStatus?.commands_total ?? '—'}</p>
            </div>
            <div>
              <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">{t.botVersion}</p>
              <p className="text-xl font-header font-black text-white">{liveStatus?.version ?? '—'}</p>
            </div>
            <div>
              <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">{t.botLastSeen}</p>
              <p className="text-sm font-header font-black text-white">
                {liveStatus?.last_seen ? new Date(liveStatus.last_seen).toLocaleString() : '—'}
              </p>
            </div>
          </div>
        </motion.section>

        {/* --- OVERVIEW TILES --- */}
        <motion.section initial="hidden" animate="visible" variants={sectionVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          {tiles.map((t) => (
            <div key={t.label} className="bg-doc-dark border border-white/10 p-7 rounded-3xl text-center space-y-3">
              <div className="flex items-center justify-center gap-2">
                <ToneDot tone={t.tone} />
                <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">{t.label}</p>
              </div>
              <h4 className={`text-2xl font-header font-black italic ${toneColor(t.tone)}`}>{t.value}</h4>
            </div>
          ))}
        </motion.section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* --- SECURITY / NETWORK CHECKS --- */}
          <motion.section initial="hidden" animate="visible" variants={sectionVariants} className="lg:col-span-7 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 text-neon-green">{I.shield}</div>
              <h2 className="text-3xl font-header font-black text-white uppercase italic tracking-tighter">{t.securityTitle}</h2>
            </div>
            <div className="bg-doc-dark border border-white/10 rounded-[3rem] divide-y divide-white/5 overflow-hidden">
              {checks.length === 0 && (
                <p className="p-8 text-center text-[10px] font-black uppercase tracking-widest text-white/40">{t.noData}</p>
              )}
              {checks.map((c) => (
                <div key={c.label} className="flex items-center justify-between gap-6 px-8 py-5">
                  <div className="flex items-center gap-3 min-w-0">
                    <ToneDot tone={c.tone} />
                    <span className="font-header font-black uppercase tracking-widest text-xs text-white/80 truncate">{c.label}</span>
                  </div>
                  <span className={`text-[10px] font-black uppercase tracking-widest text-right ${toneColor(c.tone)}`}>{c.detail}</span>
                </div>
              ))}
            </div>
          </motion.section>

          {/* --- SERVICES --- */}
          <motion.section initial="hidden" animate="visible" variants={sectionVariants} className="lg:col-span-5 space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 text-neon-blue">{I.activity}</div>
              <h2 className="text-3xl font-header font-black text-white uppercase italic tracking-tighter">Servicios</h2>
            </div>
            <div className="space-y-4">
              {services.map((s) => (
                <div key={s.name} className="bg-doc-dark border border-white/10 p-6 rounded-3xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 text-neon-blue">{I.database}</div>
                    <span className="font-header font-black uppercase tracking-widest text-xs text-white/80">{s.name}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-[10px] font-black uppercase tracking-widest ${toneColor(s.tone)}`}>{s.detail}</span>
                    <ToneDot tone={s.tone} />
                  </div>
                </div>
              ))}
              {services.length === 0 && (
                <div className="bg-doc-dark border border-dashed border-white/10 p-8 rounded-3xl text-center text-[10px] font-black uppercase tracking-widest text-white/40">
                  {t.noData}
                </div>
              )}
            </div>

            <div className="bg-doc-dark border border-white/10 p-6 rounded-3xl space-y-3">
              <div className="flex items-center gap-3 text-neon-yellow">
                <div className="w-5 h-5">{I.clock}</div>
                <span className="text-[9px] font-black uppercase tracking-widest">
                  {isEn ? 'Last check:' : 'Última verificación:'} {lastCheck ? lastCheck.toLocaleTimeString() : '—'}
                </span>
              </div>
              <p className="text-[9px] font-black uppercase tracking-widest text-white/30 leading-relaxed">
                {t.metricsNote}
              </p>
            </div>
          </motion.section>
        </div>

        {/* --- INCIDENTS --- */}
        <motion.section initial="hidden" animate="visible" variants={sectionVariants} className="space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-9 h-9 text-neon-yellow">{I.warning}</div>
            <h2 className="text-3xl font-header font-black text-white uppercase italic tracking-tighter">{t.incidentsTitle}</h2>
          </div>
          <div className="bg-doc-dark border-2 border-dashed border-white/10 rounded-[3rem] p-14 text-center space-y-4">
            <div className="w-14 h-14 mx-auto text-neon-green">{I.check}</div>
            <h3 className="text-2xl font-header font-black text-white uppercase tracking-tighter">{t.noIncidents}</h3>
            <p className="text-white/40 text-[10px] font-black uppercase tracking-widest">
              {t.noIncidentsDesc}
            </p>
          </div>
        </motion.section>

        <div className="flex items-center justify-center gap-4 pt-4 opacity-40">
          <div className="w-6 h-6 text-neon-blue">{I.globe}</div>
          <p className="text-[9px] font-black uppercase tracking-[0.4em] text-white/60">
            {t.platform}
          </p>
          <div className="w-6 h-6 text-neon-green">{I.lock}</div>
        </div>
        </div>

        <QuickDocks />
      </div>
    </MainLayout>
  );
}
