'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BookPager, Icon, Modal } from '@ciszu/ui';
import { useSeasonT } from '@/lib/seasonI18n';
import { localized, SEASON_BY_MONTH } from '@/lib/seasons';
import { SeasonCurrencyGlyph, SeasonNewBadge, SeasonProgressBar } from './SeasonUi';
import { CURRENCY_GLYPHS } from './SeasonUi';
import type { ProfileSeasonStats } from '@/lib/seasonTypes';

interface HistoryEntry {
  id: string;
  type: 'event' | 'wallet';
  seasonKey: string;
  title: string;
  subtitle: string;
  amount: number;
  date: string | null;
  icon: string;
  color: string;
  meta: Record<string, string | number | null | undefined>;
}

export default function ProfileSeasonSection({ userId, isOwnProfile }: { userId: string; isOwnProfile: boolean }) {
  const { t, lang } = useSeasonT();
  const [stats, setStats] = useState<ProfileSeasonStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [historyType, setHistoryType] = useState<'all' | 'event' | 'wallet'>('all');
  const [historySeason, setHistorySeason] = useState('all');
  const [historySort, setHistorySort] = useState<'newest' | 'oldest' | 'amount'>('newest');
  const [historyPage, setHistoryPage] = useState(1);
  const [detailEntry, setDetailEntry] = useState<HistoryEntry | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetch(`/api/season/profile/${encodeURIComponent(userId)}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProfileSeasonStats | null) => {
        if (alive) setStats(data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId]);

  const history = useMemo<HistoryEntry[]>(() => {
    if (!stats) return [];
    const rows: HistoryEntry[] = [];
    for (const event of stats.eventCompletions ?? []) {
      const month = Number(String(event.season_key).slice(5, 7));
      const cfg = SEASON_BY_MONTH.get(month);
      rows.push({
        id: `event-${event.season_key}-${event.event_key}`,
        type: 'event',
        seasonKey: event.season_key,
        title: `Evento ${event.event_key}`,
        subtitle: `Temporada ${event.season_key} · ${Number(event.score ?? 0).toLocaleString('es-VE')} pts · ${Number(event.accuracy ?? 0).toFixed(1)}%`,
        amount: Number(event.score ?? 0),
        date: event.completed_at ?? null,
        icon: 'trophy',
        color: cfg?.colors?.primary ?? '#f59e0b',
        meta: {
          season: event.season_key,
          event_key: event.event_key,
          score: Number(event.score ?? 0),
          accuracy: Number(event.accuracy ?? 0),
        },
      });
    }
    for (const wallet of stats.wallets ?? []) {
      if (Number(wallet.lifetime_earned ?? 0) <= 0) continue;
      const month = Number(String(wallet.season_key).slice(5, 7));
      const cfg = SEASON_BY_MONTH.get(month);
      const color = cfg?.currency.color ?? '#94a3b8';
      const name = localized(cfg?.currency.name ?? { en: wallet.currency_key, es: wallet.currency_key }, lang);
      rows.push({
        id: `wallet-${wallet.season_key}-${wallet.currency_key}`,
        type: 'wallet',
        seasonKey: wallet.season_key,
        title: name,
        subtitle: `Temporada ${wallet.season_key} · saldo ${Number(wallet.balance ?? 0).toLocaleString()}`,
        amount: Number(wallet.lifetime_earned ?? 0),
        date: null,
        icon: cfg?.currency.icon === 'egg' ? 'egg' : 'money',
        color,
        meta: {
          season: wallet.season_key,
          currency: wallet.currency_key,
          lifetime_earned: Number(wallet.lifetime_earned ?? 0),
          balance: Number(wallet.balance ?? 0),
          spent: Number(wallet.lifetime_spent ?? 0),
        },
      });
    }
    return rows;
  }, [lang, stats]);

  const seasons = useMemo(() => Array.from(new Set(history.map((entry) => entry.seasonKey))).sort().reverse(), [history]);
  const filteredHistory = useMemo(() => {
    const list = history.filter((entry) => {
      if (historyType !== 'all' && entry.type !== historyType) return false;
      if (historySeason !== 'all' && entry.seasonKey !== historySeason) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (historySort === 'amount') return b.amount - a.amount;
      if (historySort === 'oldest') return Date.parse(a.date ?? '') - Date.parse(b.date ?? '') || a.seasonKey.localeCompare(b.seasonKey);
      return Date.parse(b.date ?? '') - Date.parse(a.date ?? '') || b.seasonKey.localeCompare(a.seasonKey) || b.amount - a.amount;
    });
  }, [history, historySeason, historySort, historyType]);

  useEffect(() => { setHistoryPage(1); }, [historyType, historySeason, historySort]);
  const historyPageCount = Math.max(1, Math.ceil(filteredHistory.length / 8));
  const safeHistoryPage = Math.max(1, Math.min(historyPageCount, historyPage));
  const visibleHistory = filteredHistory.slice((safeHistoryPage - 1) * 8, safeHistoryPage * 8);

  if (loading) return <p className="py-6 text-center text-xs font-bold uppercase tracking-widest text-white/35">{t('loading')}</p>;
  if (!stats) return null;
  const { season, progress, historical, wallets, eventCompletions, passRewardsClaimed } = stats;
  const currentWallet = wallets.find((row) => row.season_key === season.seasonKey);
  const historyRows = wallets.filter((row) => row.season_key !== season.seasonKey && Number(row.lifetime_earned) > 0);
  const coinsName = localized(season.currency.name, lang);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-3 font-header text-3xl font-black uppercase italic tracking-tighter text-white">
            <SeasonCurrencyGlyph icon={season.currency.icon} size={28} /> {t('season')} · {localized(season.name, lang)} {season.year}
            {season.isNew.pass ? <SeasonNewBadge /> : null}
          </h2>
          <p className="mt-1 text-xs text-white/45">{localized(season.passTitle, lang)}</p>
        </div>
        <Link href="/season-pass" prefetch={false} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/75 transition hover:bg-white/10 hover:text-white">
          {t('openPass')} →
        </Link>
      </div>

      <div className="grid gap-3 lg:grid-cols-4">
        <div
          className="relative overflow-hidden rounded-2xl border bg-black/40 p-4 lg:col-span-2"
          style={{ borderColor: `${season.colors.primary}44` }}
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full blur-[60px]" style={{ backgroundColor: `${season.colors.primary}22` }} />
          <div className="flex items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
              <span style={{ color: season.colors.primary }}><Icon name="ticket" size={12} /></span> {t('currentLevel')}
            </p>
            <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest text-white/50">
              <Icon name="bolt" size={10} className="text-cyan-300" /> {progress.xp} XP
            </span>
          </div>
          <div className="mt-1 flex items-end justify-between gap-3">
            <p className="font-header text-4xl font-black italic text-white">
              {progress.level}<span className="text-lg text-white/30"> / 100</span>
            </p>
            <p className="text-right text-[9px] font-black uppercase tracking-widest text-white/45">
              {t('currentXp')}: {progress.xp} · {progress.currentXp}/50 {t('xp')}
            </p>
          </div>
          <SeasonProgressBar percent={progress.percent} color={season.colors.primary} className="mt-3 h-3" />
          <div className="mt-3 flex flex-wrap gap-2 text-[8px] font-black uppercase tracking-widest text-white/45">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1">
              <Icon name="gift" size={11} className="text-emerald-300" /> {t('freeTrack')}: {passRewardsClaimed.free}/50
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/20 bg-amber-400/10 px-2.5 py-1 text-amber-100">
              <Icon name="crown" size={11} /> {t('premiumTrack')}: {passRewardsClaimed.premium}/100
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-emerald-300">
              <Icon name="trophy" size={11} /> {t('events')}: {eventCompletions.length}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-fuchsia-400/25 bg-fuchsia-400/10 px-2.5 py-1 text-fuchsia-200">
              <Icon name="calendar" size={11} /> {season.seasonKey}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
            <Icon name="history" size={12} className="text-cyan-300" /> {t('historicalRecord')}
          </p>
          <p className="mt-1 font-header text-3xl font-black italic text-white">
            {t('historicalLevelShort')} {historical.level}
          </p>
          <p className="text-[9px] font-black uppercase tracking-widest text-white/45">
            {t('historicalXp')}: {historical.xp}
          </p>
          <p className="mt-2 text-[9px] leading-relaxed text-white/35">
            {lang.startsWith('es')
              ? 'El nivel actual se reinicia cada temporada; el récord histórico es tu mejor marca personal.'
              : 'Current level resets every season; the historical record is your personal best.'}
          </p>
        </div>

        <div
          className="rounded-2xl border p-4"
          style={{ borderColor: `${season.currency.color}44`, backgroundColor: `${season.currency.color}10` }}
        >
          <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
            <span style={{ color: season.currency.color }}><Icon name="money" size={12} /></span> {t('currentBalance')}
          </p>
          <p className="mt-1 flex items-center gap-2 font-header text-3xl font-black" style={{ color: season.currency.color }}>
            <SeasonCurrencyGlyph icon={season.currency.icon} size={24} /> {Number(currentWallet?.balance ?? 0).toLocaleString()}
          </p>
          <p className="text-[8px] font-bold uppercase tracking-widest text-white/40">{coinsName}</p>
          <p className="mt-1 text-[8px] font-bold uppercase tracking-widest text-white/30">
            {t('totalEarned')}: {Number(currentWallet?.lifetime_earned ?? 0).toLocaleString()}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
        <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
          <Icon name="archive" size={12} className="text-fuchsia-300" /> {t('historicalHoldings')}
        </p>
        {historyRows.length === 0 ? (
          <p className="mt-2 text-[10px] font-bold text-white/35">{t('noHistory')}</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {historyRows.map((row) => {
              const month = Number(row.season_key.slice(5, 7));
              const cfg = SEASON_BY_MONTH.get(month);
              const color = cfg?.currency.color ?? '#94a3b8';
              const icon = cfg?.currency.icon ?? 'bell';
              const name = localized(cfg?.currency.name ?? { en: row.currency_key, es: row.currency_key }, lang);
              return (
                <span
                  key={`${row.season_key}:${row.currency_key}`}
                  className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest"
                  style={{ borderColor: `${color}55`, color, backgroundColor: `${color}10` }}
                  title={`${row.season_key} · ${name}`}
                >
                  <span>{CURRENCY_GLYPHS[icon] ?? '🪙'}</span>
                  {row.season_key} · {name}: {Number(row.lifetime_earned).toLocaleString()}
                  <span className="opacity-60">({lang.startsWith('es') ? 'saldo' : 'balance'} {Number(row.balance).toLocaleString()})</span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/35 p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-[0.25em] text-white/40">
              <Icon name="history" size={12} className="text-cyan-300" /> Historial de temporada
            </p>
            <p className="mt-1 text-[9px] font-bold uppercase tracking-widest text-white/30">Eventos completados y monedas ganadas · máximo 8 por página</p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <select value={historyType} onChange={(event) => setHistoryType(event.target.value as typeof historyType)} className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/60 outline-none">
              <option value="all">Tipo: Todo</option>
              <option value="event">Eventos</option>
              <option value="wallet">Monedas</option>
            </select>
            <select value={historySeason} onChange={(event) => setHistorySeason(event.target.value)} className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/60 outline-none">
              <option value="all">Temporada: Todas</option>
              {seasons.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
            </select>
            <select value={historySort} onChange={(event) => setHistorySort(event.target.value as typeof historySort)} className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/60 outline-none">
              <option value="newest">Recientes</option>
              <option value="oldest">Antiguos</option>
              <option value="amount">Mayor cantidad</option>
            </select>
          </div>
        </div>
        {filteredHistory.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-white/10 p-5 text-center text-[9px] font-black uppercase tracking-widest text-white/30">Sin movimientos con esos filtros.</p>
        ) : (
          <div className="mt-3 space-y-1.5">
            {visibleHistory.map((entry) => (
              <button
                key={entry.id}
                type="button"
                onClick={() => setDetailEntry(entry)}
                className="flex w-full items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-2.5 text-left transition hover:border-white/15 hover:bg-white/[0.05]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border" style={{ color: entry.color, borderColor: `${entry.color}55`, backgroundColor: `${entry.color}14` }}>
                  {entry.icon === 'egg' ? <span className="text-base">🥚</span> : <Icon name={entry.type === 'event' ? 'trophy' : 'money'} size={16} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[10px] font-black uppercase tracking-wider text-white">{entry.title}</span>
                    <span className="rounded-full border border-white/10 bg-black/30 px-1.5 py-0.5 text-[6px] font-black uppercase tracking-widest text-white/40">{entry.type === 'event' ? 'Evento' : 'Monedas'}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[8px] font-bold uppercase tracking-widest text-white/35">{entry.subtitle}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-header text-sm font-black" style={{ color: entry.color }}>+{entry.amount.toLocaleString()}</span>
                  <span className="block text-[7px] font-black uppercase tracking-widest text-white/25">{entry.date ? new Date(entry.date).toLocaleDateString('es-VE') : entry.seasonKey}</span>
                </span>
                <Icon name="chevronRight" size={12} className="text-white/25" />
              </button>
            ))}
          </div>
        )}
        <BookPager page={safeHistoryPage} pageCount={historyPageCount} onChange={setHistoryPage} label="Paginación del historial de temporada" compact />
      </div>

      <Modal open={detailEntry !== null} onOpenChange={(open) => { if (!open) setDetailEntry(null); }} title={detailEntry?.title ?? 'Historial'}>
        {detailEntry && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl border" style={{ color: detailEntry.color, borderColor: `${detailEntry.color}55`, backgroundColor: `${detailEntry.color}14` }}>
                {detailEntry.icon === 'egg' ? <span className="text-xl">🥚</span> : <Icon name={detailEntry.type === 'event' ? 'trophy' : 'money'} size={20} />}
              </span>
              <div>
                <p className="font-header text-lg font-black uppercase italic text-white">{detailEntry.title}</p>
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/40">{detailEntry.subtitle}</p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.entries(detailEntry.meta).map(([key, value]) => (
                <div key={key} className="rounded-xl border border-white/10 bg-black/30 p-2.5">
                  <p className="text-[7px] font-black uppercase tracking-widest text-white/30">{key.replace(/_/g, ' ')}</p>
                  <p className="mt-0.5 truncate text-[11px] font-black text-white">{typeof value === 'number' ? value.toLocaleString() : String(value ?? '—')}</p>
                </div>
              ))}
            </div>
            <p className="text-[9px] font-bold leading-relaxed text-white/40">
              {detailEntry.type === 'event'
                ? 'Evento de temporada completado. La puntuación y precisión quedaron registradas en tu historial permanente.'
                : 'Movimiento de moneda de temporada. El saldo actual puede variar respecto al total histórico ganado.'}
            </p>
          </div>
        )}
      </Modal>
    </section>
  );
}
