'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToastOptional } from '../Toast';

export interface MuzicmaniaStaffPanelProps {
  site: string;
  apiFetch: (input: string, init?: RequestInit) => Promise<Response>;
}

interface PanelData {
  season?: { key: string; month: number; currency: string; currencyName?: unknown };
  profile?: {
    id: string; username?: string | null; display_name?: string | null; email?: string | null; role?: string | null;
    level?: number | null; xp?: number | null; historical_xp?: number | null; historical_level?: number | null;
    season_decorations?: boolean | null; badges?: string[] | null;
  } | null;
  wallet?: { points?: number; lifetime_earned?: number; lifetime_spent?: number } | null;
  seasonWallets?: Array<{ season_key: string; currency_key: string; balance: number; lifetime_earned: number; lifetime_spent: number }>;
  inventory?: Array<{ item_id: string; quantity?: number; shop_items?: { slug?: string; name?: string; category?: string; rarity?: string } | null }>;
  tasks?: Array<{ key: string; title: string; cadence: string; target: number; reward_item_slug?: string | null }>;
  progress?: Array<{ task_key: string; period_key: string; progress: number; claimed_at?: string | null }>;
  seasonProgress?: Array<{ season_key: string; xp: number; level: number }>;
  passClaims?: Array<{ season_key: string; tier: string; level: number }>;
  catalog?: Array<{ id: string; slug: string; name: string; category: string; rarity: string }>;
  recentProfiles?: Array<{ id: string; username?: string | null; display_name?: string | null; email?: string | null; level?: number | null }>;
}

const inputCls = 'w-full rounded-lg border border-white/10 bg-black/50 px-2.5 py-1.5 text-[10px] text-white outline-none focus:border-emerald-400/60';
const btnCls = 'rounded-lg border px-2.5 py-1.5 text-[8px] font-black uppercase tracking-widest disabled:opacity-40';

export function MuzicmaniaStaffPanel({ site, apiFetch }: MuzicmaniaStaffPanelProps) {
  const toastCtx = useToastOptional();
  const [query, setQuery] = useState('');
  const [adsFlag, setAdsFlag] = useState<{ enabled: boolean; reason?: string | null } | null>(null);
  const [adsBusy, setAdsBusy] = useState(false);
  const [data, setData] = useState<PanelData | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [amount, setAmount] = useState('100');
  const [seasonKey, setSeasonKey] = useState('');
  const [level, setLevel] = useState('10');
  const [itemSlug, setItemSlug] = useState('');
  const [taskKey, setTaskKey] = useState('');
  const [taskProgress, setTaskProgress] = useState('');
  const [badge, setBadge] = useState('');
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyBody, setNotifyBody] = useState('');
  const [notifyHref, setNotifyHref] = useState('/notifications');

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setMessage(text);
    toastCtx?.toast(text, type);
  }, [toastCtx]);

  useEffect(() => {
    if (site && site !== 'muzicmania') return;
    let alive = true;
    apiFetch('/api/staff/ads')
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json().catch(() => null)) as { success?: boolean; mandatoryAds?: boolean; reason?: string | null } | null;
      })
      .then((payload) => {
        if (!alive) return;
        if (!payload?.success) {
          setAdsFlag((previous) => previous ?? { enabled: false });
          return;
        }
        setAdsFlag({ enabled: Boolean(payload.mandatoryAds), reason: payload.reason ?? '' });
      })
      .catch(() => {
        if (alive) setAdsFlag((previous) => previous ?? { enabled: false });
      });
    return () => { alive = false; };
  }, [site, apiFetch]);

  const toggleMandatoryAds = useCallback(async () => {
    setAdsBusy(true);
    try {
      const next = !adsFlag?.enabled;
      const response = await apiFetch('/api/staff/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: next }),
      });
      const payload = (await response.json().catch(() => ({}))) as { success?: boolean; mandatoryAds?: boolean; error?: string; message?: string };
      if (!response.ok || !payload.success) throw new Error(payload.message || payload.error || 'No se pudo actualizar el flag de anuncios.');
      setAdsFlag({ enabled: Boolean(payload.mandatoryAds), reason: '' });
      if (typeof window !== 'undefined') window.dispatchEvent(new Event('ciszu:ads:refresh'));
      notify(`Anuncios obligatorios ${payload.mandatoryAds ? 'activados' : 'desactivados'}.`, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'No se pudo actualizar el flag de anuncios.', 'error');
    } finally {
      setAdsBusy(false);
    }
  }, [adsFlag?.enabled, apiFetch, notify]);

  const load = useCallback(async (ref?: string) => {
    const target = (ref ?? query).trim();
    setBusy(true);
    setMessage('');
    try {
      const url = target ? `/api/staff/muzicmania?q=${encodeURIComponent(target)}` : '/api/staff/muzicmania';
      const response = await apiFetch(url);
      const payload = (await response.json().catch(() => ({}))) as { success?: boolean; data?: PanelData; error?: string; message?: string } & PanelData;
      if (!response.ok || !payload.success) {
        if (response.status === 401 && payload.error === 'step_up_required') {
          throw new Error(payload.message || 'Necesitas una sesión step-up (verifica un código ELEV- en Configuración).');
        }
        throw new Error(payload.error || 'No se pudo consultar el usuario.');
      }
      if (payload.profile) {
        const next: PanelData = {
          season: payload.season,
          profile: payload.profile,
          wallet: payload.wallet,
          seasonWallets: payload.seasonWallets,
          inventory: payload.inventory,
          tasks: payload.tasks,
          progress: payload.progress,
          seasonProgress: payload.seasonProgress,
          passClaims: payload.passClaims,
          catalog: payload.catalog,
        };
        setData(next);
        if (!seasonKey && next.season?.key) setSeasonKey(next.season.key);
        if (!itemSlug && next.catalog?.[0]?.slug) setItemSlug(next.catalog[0].slug);
        if (!taskKey && next.tasks?.[0]?.key) setTaskKey(next.tasks[0].key);
        const loadedProfile = next.profile;
        if (!target && loadedProfile) setQuery(loadedProfile.username ? `@${loadedProfile.username}` : loadedProfile.id);
      } else {
        setData({ season: payload.season, catalog: payload.catalog, recentProfiles: payload.recentProfiles });
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Error al consultar.', 'error');
    } finally {
      setBusy(false);
    }
  }, [apiFetch, query, seasonKey, itemSlug, taskKey, notify]);

  const act = useCallback(async (action: string, extra: Record<string, unknown> = {}, okText = 'Acción aplicada.') => {
    if (!data?.profile?.id) {
      notify('Busca primero un usuario.', 'error');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const response = await apiFetch('/api/staff/muzicmania', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, userId: data.profile.id, seasonKey: seasonKey || data.season?.key, ...extra }),
      });
      const payload = (await response.json().catch(() => ({}))) as { success?: boolean; data?: PanelData; result?: Record<string, unknown>; error?: string; message?: string } & PanelData;
      if (!response.ok || !payload.success) {
        if (response.status === 401 && payload.error === 'step_up_required') {
          throw new Error(payload.message || 'Necesita sesión step-up (código ELEV- en Configuración).');
        }
        throw new Error(payload.error || 'No se pudo aplicar la acción.');
      }
      const nextData: PanelData = {
        season: payload.season,
        profile: payload.profile,
        wallet: payload.wallet,
        seasonWallets: payload.seasonWallets,
        inventory: payload.inventory,
        tasks: payload.tasks,
        progress: payload.progress,
        seasonProgress: payload.seasonProgress,
        passClaims: payload.passClaims,
        catalog: payload.catalog,
      };
      setData(nextData);
      notify(okText, 'success');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Error al aplicar la acción.', 'error');
    } finally {
      setBusy(false);
    }
  }, [apiFetch, data, seasonKey, notify]);

  const delta = Number(amount) || 0;
  const profile = data?.profile;
  const currentSeasonWallet = data?.seasonWallets?.find((row) => row.season_key === (seasonKey || data?.season?.key));
  const currentSeasonProgress = data?.seasonProgress?.find((row) => row.season_key === (seasonKey || data?.season?.key));

  return (
    <div className="space-y-3" data-muzicmania-staff-panel="1">
      <div className="rounded-xl border border-emerald-400/20 bg-black/30 p-3">
        <p className="text-[9px] font-black uppercase tracking-widest text-emerald-300">Usuario objetivo (UUID, @usuario o correo)</p>
        <div className="mt-2 flex gap-2">
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="UUID, @usuario o correo" className={inputCls} onKeyDown={(event) => { if (event.key === 'Enter') void load(); }} />
          <button type="button" onClick={() => void load()} disabled={busy} className={`${btnCls} shrink-0 border-emerald-400/40 bg-emerald-400/10 text-emerald-200`}>Buscar</button>
        </div>
        {!profile && data?.recentProfiles && data.recentProfiles.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {data.recentProfiles.map((row) => (
              <button key={row.id} type="button" onClick={() => { setQuery(row.username ? `@${row.username}` : row.id); void load(row.username ? `@${row.username}` : row.id); }} className="rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[8px] font-bold text-white/60 hover:text-white">
                @{row.username || row.display_name || row.id.slice(0, 6)}
              </button>
            ))}
          </div>
        )}
        {profile && (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2.5">
              <p className="text-[10px] font-black text-white">{profile.display_name || profile.username || 'Usuario'} <span className="text-white/40">@{profile.username}</span></p>
              <p className="text-[8px] text-white/40">{profile.email || profile.id}</p>
              <p className="mt-1 text-[9px] text-white/60">Nivel perfil: <strong className="text-white">{profile.level ?? 1}</strong> · XP {profile.xp ?? 0} · Histórico {profile.historical_level ?? 0} ({profile.historical_xp ?? 0})</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 p-2.5">
                <p className="text-[8px] font-black uppercase tracking-widest text-amber-300">Beatz</p>
                <p className="text-lg font-black text-white">{Number(data?.wallet?.points ?? 0).toLocaleString()}</p>
                <p className="text-[8px] text-white/35">Ganado {data?.wallet?.lifetime_earned ?? 0} · Gastado {data?.wallet?.lifetime_spent ?? 0}</p>
              </div>
              <div className="rounded-lg border border-cyan-400/20 bg-cyan-400/5 p-2.5">
                <p className="text-[8px] font-black uppercase tracking-widest text-cyan-300">Temporada {seasonKey || data?.season?.key}</p>
                <p className="text-lg font-black text-white">{Number(currentSeasonWallet?.balance ?? 0).toLocaleString()} <span className="text-[9px] text-white/40">{currentSeasonWallet?.currency_key || data?.season?.currency}</span></p>
                <p className="text-[8px] text-white/35">Nivel pase {currentSeasonProgress?.level ?? 0} · XP {currentSeasonProgress?.xp ?? 0} · Reclamos {data?.passClaims?.length ?? 0}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {profile && (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <section className="rounded-xl border border-amber-400/20 bg-black/30 p-3">
              <p className="text-[9px] font-black uppercase tracking-widest text-amber-300">Beatz y monedas de temporada</p>
              <label className="mt-2 block text-[8px] uppercase tracking-widest text-white/40">Temporada
                <select value={seasonKey} onChange={(event) => setSeasonKey(event.target.value)} className={`${inputCls} mt-1`}>
                  {Array.from(new Set([seasonKey || data?.season?.key || '', ...(data?.seasonWallets ?? []).map((row) => row.season_key)])).filter(Boolean).map((key) => (
                    <option key={key} value={key}>{key}{(key === data?.season?.key) ? ' (actual)' : ''}</option>
                  ))}
                </select>
              </label>
              <label className="mt-2 block text-[8px] uppercase tracking-widest text-white/40">Cantidad
                <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="numeric" className={`${inputCls} mt-1`} />
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button type="button" disabled={busy || delta <= 0} onClick={() => void act('wallet_adjust', { delta: Math.abs(delta) }, 'Beatz sumados.')} className={`${btnCls} border-amber-400/40 bg-amber-400/10 text-amber-200`}>+ Beatz</button>
                <button type="button" disabled={busy || delta <= 0} onClick={() => void act('wallet_adjust', { delta: -Math.abs(delta) }, 'Beatz restados.')} className={`${btnCls} border-red-400/40 bg-red-400/10 text-red-200`}>− Beatz</button>
                <button type="button" disabled={busy || delta <= 0} onClick={() => void act('season_adjust', { delta: Math.abs(delta) }, 'Monedas de temporada sumadas.')} className={`${btnCls} border-cyan-400/40 bg-cyan-400/10 text-cyan-200`}>+ Monedas</button>
                <button type="button" disabled={busy || delta <= 0} onClick={() => void act('season_adjust', { delta: -Math.abs(delta) }, 'Monedas de temporada restadas.')} className={`${btnCls} border-red-400/40 bg-red-400/10 text-red-200`}>− Monedas</button>
              </div>
              <p className="mt-2 truncate text-[8px] text-white/35">Cuentas con saldo suficiente; no se pueden dejar saldos negativos.</p>
            </section>

            <section className="rounded-xl border border-cyan-400/20 bg-black/30 p-3">
              <p className="text-[9px] font-black uppercase tracking-widest text-cyan-300">Nivel, XP y pase</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="text-[8px] uppercase tracking-widest text-white/40">Nivel pase
                  <input value={level} onChange={(event) => setLevel(event.target.value)} inputMode="numeric" className={`${inputCls} mt-1`} />
                </label>
                <label className="text-[8px] uppercase tracking-widest text-white/40">XP a sumar
                  <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="numeric" className={`${inputCls} mt-1`} />
                </label>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" disabled={busy} onClick={() => void act('set_level', { level: Number(level) || 0 }, 'Nivel de pase fijado.')} className={`${btnCls} border-cyan-400/40 bg-cyan-400/10 text-cyan-200`}>Fijar nivel pase</button>
                <button type="button" disabled={busy} onClick={() => void act('reset_level', {}, 'Nivel de pase reiniciado.')} className={`${btnCls} border-amber-400/40 bg-amber-400/10 text-amber-200`}>Reiniciar pase</button>
                <button type="button" disabled={busy || delta <= 0} onClick={() => void act('add_season_xp', { amount: Math.abs(delta) }, 'XP sumada.')} className={`${btnCls} border-emerald-400/40 bg-emerald-400/10 text-emerald-200`}>+ XP pase</button>
                <button type="button" disabled={busy} onClick={() => void act('reset_season_claims', {}, 'Reclamos del pase reiniciados.')} className={`${btnCls} border-red-400/40 bg-red-400/10 text-red-200`}>Limpiar reclamos</button>
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-white/5 pt-3">
                <label className="min-w-[100px] flex-1 text-[8px] uppercase tracking-widest text-white/40">Nivel de perfil
                  <input value={level} onChange={(event) => setLevel(event.target.value)} inputMode="numeric" className={`${inputCls} mt-1`} />
                </label>
                <button type="button" disabled={busy} onClick={() => void act('set_profile_level', { level: Number(level) || 1 }, 'Nivel de perfil fijado.')} className={`${btnCls} border-violet-400/40 bg-violet-400/10 text-violet-200`}>Fijar perfil</button>
                <button type="button" disabled={busy} onClick={() => void act('reset_profile_progress', {}, 'Progreso de perfil reiniciado.')} className={`${btnCls} border-red-400/40 bg-red-400/10 text-red-200`}>Reset perfil</button>
              </div>
            </section>
          </div>

          <section className="rounded-xl border border-yellow-400/20 bg-black/30 p-3">
            <p className="text-[9px] font-black uppercase tracking-widest text-yellow-300">Artículos e inventario ({data?.inventory?.length ?? 0} poseídos)</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <select value={itemSlug} onChange={(event) => setItemSlug(event.target.value)} className={`${inputCls} min-w-[160px] flex-1`}>
                {data?.catalog?.map((item) => <option key={item.slug} value={item.slug}>{item.name} · {item.category} · {item.rarity}</option>)}
              </select>
              <button type="button" disabled={busy || !itemSlug} onClick={() => void act('grant_item', { itemSlug, quantity: 1 }, 'Artículo otorgado.')} className={`${btnCls} border-emerald-400/40 bg-emerald-400/10 text-emerald-200`}>Otorgar artículo</button>
              <button type="button" disabled={busy || !itemSlug} onClick={() => void act('remove_item', { itemSlug }, 'Artículo retirado.')} className={`${btnCls} border-red-400/40 bg-red-400/10 text-red-200`}>Quitar artículo</button>
            </div>
            <div className="mt-2 flex max-h-24 flex-wrap gap-1 overflow-y-auto">
              {(data?.inventory ?? []).slice(0, 60).map((entry) => (
                <span key={entry.item_id} className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[7px] font-bold text-white/55">
                  {entry.shop_items?.name || entry.shop_items?.slug || entry.item_id.slice(0, 8)}{Number(entry.quantity ?? 1) > 1 ? ` ×${entry.quantity}` : ''}
                </span>
              ))}
            </div>
          </section>

          <div className="grid gap-3 md:grid-cols-2">
            <section className="rounded-xl border border-orange-400/20 bg-black/30 p-3">
              <p className="text-[9px] font-black uppercase tracking-widest text-orange-300">Misiones</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <select value={taskKey} onChange={(event) => setTaskKey(event.target.value)} className={`${inputCls} min-w-[150px] flex-1`}>
                  {(data?.tasks ?? []).map((task) => <option key={task.key} value={task.key}>{task.title} ({task.cadence}/{task.target})</option>)}
                </select>
                <input value={taskProgress} onChange={(event) => setTaskProgress(event.target.value)} placeholder="Progreso (vacío = objetivo)" className={`${inputCls} w-36`} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button type="button" disabled={busy || !taskKey} onClick={() => void act('complete_mission', { taskKey, progress: Number(taskProgress) || undefined }, 'Misión completada.')} className={`${btnCls} border-emerald-400/40 bg-emerald-400/10 text-emerald-200`}>Completar misión</button>
                <button type="button" disabled={busy || !taskKey} onClick={() => void act('claim_mission', { taskKey }, 'Misión reclamada.')} className={`${btnCls} border-amber-400/40 bg-amber-400/10 text-amber-200`}>Reclamar misión</button>
                <button type="button" disabled={busy || !taskKey} onClick={() => void act('reset_mission', { taskKey }, 'Misión reiniciada.')} className={`${btnCls} border-white/15 bg-white/5 text-white/60`}>Reiniciar</button>
                <button type="button" disabled={busy} onClick={() => void act('complete_all_missions', {}, 'Todas las misiones completadas.')} className={`${btnCls} border-orange-400/40 bg-orange-400/10 text-orange-200`}>Completar TODAS</button>
              </div>
            </section>

            <section className="rounded-xl border border-fuchsia-400/20 bg-black/30 p-3">
              <p className="text-[9px] font-black uppercase tracking-widest text-fuchsia-300">Perfil, badges y avisos</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <button type="button" disabled={busy} onClick={() => void act('toggle_decorations', { enabled: profile.season_decorations === false }, 'Decoraciones actualizadas.')} className={`${btnCls} border-fuchsia-400/40 bg-fuchsia-400/10 text-fuchsia-200`}>
                  {profile.season_decorations === false ? 'Activar decoraciones' : 'Desactivar decoraciones'}
                </button>
                <span className="text-[8px] text-white/35">Badges: {(profile.badges ?? []).join(', ') || 'ninguno'}</span>
              </div>
              <div className="mt-2 flex gap-1.5">
                <input value={badge} onChange={(event) => setBadge(event.target.value)} placeholder="badge_key" className={`${inputCls} flex-1`} />
                <button type="button" disabled={busy || !badge.trim()} onClick={() => void act('add_badge', { badge: badge.trim() }, 'Badge añadido.')} className={`${btnCls} border-emerald-400/40 bg-emerald-400/10 text-emerald-200`}>Añadir</button>
                <button type="button" disabled={busy || !badge.trim()} onClick={() => void act('remove_badge', { badge: badge.trim() }, 'Badge retirado.')} className={`${btnCls} border-red-400/40 bg-red-400/10 text-red-200`}>Quitar</button>
              </div>
              <div className="mt-3 space-y-1.5 border-t border-white/5 pt-2">
                <input value={notifyTitle} onChange={(event) => setNotifyTitle(event.target.value)} placeholder="Título de la notificación" className={inputCls} />
                <textarea value={notifyBody} onChange={(event) => setNotifyBody(event.target.value)} placeholder="Mensaje" rows={2} className={inputCls} />
                <div className="flex gap-1.5">
                  <input value={notifyHref} onChange={(event) => setNotifyHref(event.target.value)} placeholder="/notifications" className={`${inputCls} flex-1`} />
                  <button type="button" disabled={busy || !notifyTitle.trim() || !notifyBody.trim()} onClick={() => void act('notify_user', { title: notifyTitle.trim(), body: notifyBody.trim(), href: notifyHref.trim() || '/notifications' }, 'Notificación enviada.')} className={`${btnCls} border-cyan-400/40 bg-cyan-400/10 text-cyan-200`}>Enviar aviso</button>
                </div>
              </div>
            </section>
          </div>
        </>
      )}

      {(!site || site === 'muzicmania') && (
        <section className="rounded-xl border border-yellow-400/20 bg-black/30 p-3" data-staff-ads-flags="1">
          <p className="text-[9px] font-black uppercase tracking-widest text-yellow-300">Anuncios obligatorios</p>
          <p className="mt-1 text-[8px] leading-relaxed text-white/45">
            Los usuarios staff y premium no ven anuncios ni indicadores (pill «Próximo anuncio», avisos ni flotantes) salvo que este flag global esté activo.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={adsBusy || adsFlag === null}
              onClick={() => void toggleMandatoryAds()}
              className={`${btnCls} ${adsFlag?.enabled ? 'border-red-400/40 bg-red-400/10 text-red-200' : 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'}`}
            >
              {adsFlag === null ? 'Cargando…' : adsBusy ? 'Guardando…' : adsFlag.enabled ? 'Desactivar anuncios obligatorios' : 'Activar anuncios obligatorios'}
            </button>
            <span className={`rounded-full border px-2 py-1 text-[8px] font-black uppercase tracking-widest ${adsFlag?.enabled ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' : 'border-white/10 bg-white/5 text-white/40'}`}>
              {adsFlag?.enabled ? 'Activo' : 'Inactivo'}
            </span>
          </div>
        </section>
      )}

      {message && <p className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-[9px] font-bold text-emerald-200">{message}</p>}
      <p className="text-[8px] leading-relaxed text-white/35">
        Las operaciones de staff requieren sesión step-up vigente (código ELEV- verificado en Configuración). Los saldos nunca pueden quedar negativos.
      </p>
    </div>
  );
}

export default MuzicmaniaStaffPanel;
