'use client';

import React, { useState } from 'react';
import { useToast } from '@ciszu/ui';
import { useSeason } from '@/components/season/SeasonProvider';
import { useSeasonT } from '@/lib/seasonI18n';
import { SeasonCurrencyGlyph } from '@/components/season/SeasonUi';
import { convertSeasonCoins } from '@/lib/seasonClient';
import { dispatchWalletUpdate, requestEconomyRefresh, useWalletBalance } from '@/lib/economy/useEconomy';
import { useAppStore } from '@/store/useAppStore';
import { localized } from '@/lib/seasons';
import { BeatzIcon } from '@/components/icons/MuzicBrandIcons';

/** Conversión Beatz ↔ moneda de temporada (comprar cuesta 5 Beatz; vender da 2 Beatz). */
export default function SeasonConvertSection() {
  const { data, setData, refresh } = useSeason();
  const { t, lang } = useSeasonT();
  const { toast } = useToast();
  const user = useAppStore((state: { user: { id?: string } | null }) => state.user);
  const { points: beatzBalance, refresh: refreshWallet } = useWalletBalance(user?.id ?? null);
  const [direction, setDirection] = useState<'beatz_to_coins' | 'coins_to_beatz'>('beatz_to_coins');
  const [amount, setAmount] = useState('1');
  const [busy, setBusy] = useState(false);
  const season = data?.season;
  const viewer = data?.viewer;
  if (!season) return null;
  const coins = Number(viewer?.wallet?.balance ?? 0);
  const parsedAmount = Math.max(1, Math.min(100_000, Math.floor(Number(amount) || 0)));
  const buyRate = season.currency.buyRateBeatz;
  const sellRate = season.currency.sellRateBeatz;
  const beatzCost = parsedAmount * buyRate;
  const beatzReceive = parsedAmount * sellRate;
  const canConvert = Boolean(viewer) && !busy && (
    direction === 'beatz_to_coins' ? Number(beatzBalance ?? 0) >= beatzCost : coins >= parsedAmount
  );

  const convert = async () => {
    if (!viewer) {
      toast(t('signInPrompt'), 'error');
      return;
    }
    setBusy(true);
    try {
      const response = await convertSeasonCoins(direction, parsedAmount);
      if (response.context) setData(response.context);
      else await refresh();
      const beatz = Number(response.result?.beatz_balance);
      if (Number.isFinite(beatz)) dispatchWalletUpdate(beatz);
      requestEconomyRefresh();
      await refreshWallet();
      toast(t('conversion') + ' ✓', 'success');
    } catch (cause) {
      const code = cause instanceof Error ? cause.message : 'convert_failed';
      toast(
        code === 'insufficient_points'
          ? 'Beatz insuficientes'
          : code === 'insufficient_season_coins'
            ? `${localized(season.currency.name, lang)} insuficientes`
            : 'No se pudo convertir.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div
        className="rounded-2xl border bg-black/40 p-4 sm:p-5"
        style={{ borderColor: `${season.colors.primary}44` }}
      >
        <p className="text-[8px] font-black uppercase tracking-[0.25em]" style={{ color: season.colors.primary }}>{t('conversion')}</p>
        <h3 className="mt-1 font-header text-xl font-black uppercase italic text-white">{localized(season.currency.name, lang)} ↔ Beatz</h3>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setDirection('beatz_to_coins')}
            className={`rounded-xl border px-3 py-2.5 text-left transition ${
              direction === 'beatz_to_coins' ? 'border-cyan-300/50 bg-cyan-300/10 text-white' : 'border-white/10 bg-white/5 text-white/45 hover:text-white'
            }`}
          >
            <span className="block text-[8px] font-black uppercase tracking-widest">{t('convertBeatzToCoins')}</span>
            <span className="mt-1 block text-[9px] font-bold opacity-70">{t('convertRateBuy')}</span>
          </button>
          <button
            type="button"
            onClick={() => setDirection('coins_to_beatz')}
            className={`rounded-xl border px-3 py-2.5 text-left transition ${
              direction === 'coins_to_beatz' ? 'border-fuchsia-300/50 bg-fuchsia-300/10 text-white' : 'border-white/10 bg-white/5 text-white/45 hover:text-white'
            }`}
          >
            <span className="block text-[8px] font-black uppercase tracking-widest">{t('convertCoinsToBeatz')}</span>
            <span className="mt-1 block text-[9px] font-bold opacity-70">{t('convertRateSell')}</span>
          </button>
        </div>

        <label className="mt-4 block text-[8px] font-black uppercase tracking-widest text-white/40">
          {t('amount')}
          <input
            type="number"
            min={1}
            max={100000}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-base font-black text-white outline-none focus:border-white/30"
          />
        </label>

        <div className="mt-3 grid grid-cols-2 gap-2 text-[9px] font-black uppercase tracking-widest">
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="text-white/35">{t('youPay')}</p>
            <p className="mt-1 flex items-center gap-1.5 text-white">
              {direction === 'beatz_to_coins' ? (
                <>
                  <BeatzIcon size={14} /> {beatzCost.toLocaleString()} Beatz
                </>
              ) : (
                <>
                  <SeasonCurrencyGlyph icon={season.currency.icon} size={14} /> {parsedAmount.toLocaleString()} {localized(season.currency.short, lang)}
                </>
              )}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="text-white/35">{t('youReceive')}</p>
            <p className="mt-1 flex items-center gap-1.5" style={{ color: direction === 'beatz_to_coins' ? season.currency.color : '#fde047' }}>
              {direction === 'beatz_to_coins' ? (
                <>
                  <SeasonCurrencyGlyph icon={season.currency.icon} size={14} /> {parsedAmount.toLocaleString()} {localized(season.currency.short, lang)}
                </>
              ) : (
                <>
                  <BeatzIcon size={14} /> {beatzReceive.toLocaleString()} Beatz
                </>
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!canConvert}
          onClick={() => void convert()}
          className="mt-4 w-full rounded-xl py-3 text-[10px] font-black uppercase tracking-widest text-black transition hover:brightness-110 disabled:opacity-40"
          style={{ backgroundColor: season.colors.primary }}
        >
          {busy ? '…' : t('convert')}
        </button>
        {!viewer && <p className="mt-2 text-[9px] font-bold text-amber-200">{t('signInPrompt')}</p>}
      </div>

      <div className="space-y-3">
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
          <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('balance')}</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/35"><BeatzIcon size={12} /> Beatz</p>
              <p className="mt-1 font-header text-2xl font-black text-yellow-200">{Number(beatzBalance ?? 0).toLocaleString()}</p>
            </div>
            <div className="rounded-xl border p-3" style={{ borderColor: `${season.currency.color}44`, backgroundColor: `${season.currency.color}10` }}>
              <p className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest text-white/35">
                <SeasonCurrencyGlyph icon={season.currency.icon} size={12} /> {localized(season.currency.short, lang)}
              </p>
              <p className="mt-1 font-header text-2xl font-black" style={{ color: season.currency.color }}>{coins.toLocaleString()}</p>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-white/10 bg-black/40 p-4 text-[10px] leading-relaxed text-white/45">
          <p className="text-[8px] font-black uppercase tracking-[0.25em] text-white/40">{t('howPassWorks')}</p>
          <p className="mt-1.5">{t('seasonalPackagesDesc')}</p>
          <ul className="mt-2 space-y-1">
            <li>• 1 {localized(season.currency.name, lang)} = {buyRate} Beatz ({t('convertBeatzToCoins')})</li>
            <li>• 1 {localized(season.currency.name, lang)} = {sellRate} Beatz ({t('convertCoinsToBeatz')})</li>
            <li>• {t('localTime')} · {formatRange(season.seasonKey)}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function formatRange(seasonKey: string) {
  return seasonKey;
}
