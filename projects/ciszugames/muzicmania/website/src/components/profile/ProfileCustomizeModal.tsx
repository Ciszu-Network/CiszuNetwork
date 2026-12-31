'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Icon,
  PROFILE_FRAMES,
  PROFILE_TITLES,
  PresenceControl,
  ProfileFrame,
  ProfileName,
  SmartSaveDock,
  SmartSaveGuardModal,
  useSmartSave,
} from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import AvatarUploadModal from './AvatarUploadModal';
import { emitProfileCosmetic } from '@/lib/profileCosmeticSync';
import { isAnimatedCosmetic } from '@/lib/cosmeticsCatalog';

export interface ProfileCustomizeModalProps {
  open: boolean;
  profile: any;
  onClose: () => void;
  onSaved: (patch: Record<string, unknown>) => void;
}

const SOCIAL_FIELDS = [
  { key: 'website', label: 'Sitio web', placeholder: 'https://tuweb.com' },
  { key: 'x', label: 'X / Twitter', placeholder: 'https://x.com/usuario' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@canal' },
  { key: 'twitch', label: 'Twitch', placeholder: 'https://twitch.tv/canal' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/usuario' },
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/usuario' },
  { key: 'discord', label: 'Discord', placeholder: 'https://discord.gg/invitacion' },
] as const;

const inputCls =
  'w-full rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-sm font-bold text-white outline-none transition focus:border-neon-cyan/60';

interface ProfileDraft {
  displayName: string;
  bio: string;
  labelSkin: string;
  labelAnimated: boolean;
  profileFrame: string;
  equippedTitle: string;
  dmPrivacy: string;
  showOnline: boolean;
  showLastSeen: boolean;
  socials: Record<string, string>;
}

export default function ProfileCustomizeModal({
  open,
  profile,
  onClose,
  onSaved,
}: ProfileCustomizeModalProps) {
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);
  const [ownedFrames, setOwnedFrames] = useState<Set<string>>(() => new Set());
  const [ownedTitles, setOwnedTitles] = useState<Set<string>>(() => new Set());
  const [inventoryLoading, setInventoryLoading] = useState(false);

  const initialDraft = useMemo<ProfileDraft>(
    () => ({
      displayName: profile?.display_name || '',
      bio: profile?.bio || '',
      labelSkin: profile?.label_skin || '',
      labelAnimated: Boolean(profile?.label_skin_animated),
      profileFrame: profile?.profile_frame || 'default',
      equippedTitle: profile?.equipped_title || '',
      dmPrivacy: profile?.dm_privacy || 'everyone',
      showOnline: profile?.show_online_status !== false,
      showLastSeen: profile?.show_last_seen !== false,
      socials:
        profile?.social_links && typeof profile.social_links === 'object'
          ? Object.fromEntries(Object.entries(profile.social_links).map(([key, value]) => [key, String(value ?? '')]))
          : {},
    }),
    [profile],
  );

  useEffect(() => {
    if (!open || !profile) return;
    setAvatarUrl(null);
    setBannerUrl(null);
    setConfirmClose(false);
  }, [open, profile]);

  useEffect(() => {
    if (!open || !profile?.id) return;
    let alive = true;
    setInventoryLoading(true);
    fetch(`/api/inventory/${profile.id}`, { cache: 'no-store' })
      .then((response) => (response.ok ? response.json() : { inventory: [] }))
      .then((data: { inventory?: Array<{ item?: { category?: string; asset_key?: string } | null }> }) => {
        if (!alive) return;
        const frames = new Set<string>();
        const titles = new Set<string>();
        for (const row of data.inventory ?? []) {
          if (row.item?.category === 'profile_frame' && row.item.asset_key) frames.add(row.item.asset_key);
          if (row.item?.category === 'title' && row.item.asset_key) titles.add(row.item.asset_key);
        }
        setOwnedFrames(frames);
        setOwnedTitles(titles);
      })
      .catch(() => {
        if (alive) {
          setOwnedFrames(new Set());
          setOwnedTitles(new Set());
        }
      })
      .finally(() => {
        if (alive) setInventoryLoading(false);
      });
    return () => { alive = false; };
  }, [open, profile?.id]);

  const getToken = useMemo(
    () => async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
    [],
  );

  const smartSave = useSmartSave<ProfileDraft>({
    initial: initialDraft,
    resetToken: `${open ? '1' : '0'}:${profile?.id ?? ''}`,
    storageKey: 'muzic-profile-customize',
    autoSaveDefault: true,
    guardLabel: 'Perfil público',
    save: async (draft) => {
      if (draft.displayName.trim().length < 2) throw new Error('El nombre display debe tener al menos 2 caracteres.');
      const token = await getToken();
      if (!token) throw new Error('Inicia sesión para guardar tu perfil.');
      const response = await fetch('/api/profile/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          display_name: draft.displayName.trim(),
          bio: draft.bio,
          label_skin: draft.labelSkin || null,
          label_skin_animated: draft.labelAnimated,
          profile_frame: draft.profileFrame,
          equipped_title: draft.equippedTitle || null,
          dm_privacy: draft.dmPrivacy,
          show_online_status: draft.showOnline,
          show_last_seen: draft.showLastSeen,
          social_links: draft.socials,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { profile?: Record<string, unknown>; issue?: string; error?: string; message?: string };
      if (!response.ok) throw new Error(data.message || data.issue || data.error || 'No se pudo guardar.');
      emitProfileCosmetic({
        profile_frame: String(data.profile?.profile_frame ?? draft.profileFrame ?? 'default'),
        equipped_title: (data.profile?.equipped_title as string | null | undefined) ?? (draft.equippedTitle || null),
        label_skin: (data.profile?.label_skin as string | null | undefined) ?? (draft.labelSkin || null),
        label_skin_animated: Boolean(data.profile?.label_skin_animated ?? draft.labelAnimated),
      }, profile?.id ?? null);
      onSaved(data.profile ?? (draft as unknown as Record<string, unknown>));
    },
  });

  useEffect(() => {
    if (typeof window === 'undefined' || window.parent === window) return;
    window.parent.postMessage({ type: 'muzic-dirty', dirty: open && smartSave.dirty }, '*');
  }, [open, smartSave.dirty]);

  const requestClose = useCallback(() => {
    if (smartSave.dirty) {
      setConfirmClose(true);
      return;
    }
    onClose();
  }, [onClose, smartSave.dirty]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (avatarOpen || bannerOpen || confirmClose) return;
      event.preventDefault();
      requestClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [avatarOpen, bannerOpen, confirmClose, open, requestClose]);

  if (!open) return null;

  const draft = smartSave.value;
  const currentAvatar = avatarUrl || (profile.avatar_url as string | null);
  const currentBanner = bannerUrl || (profile.banner_url as string | null);

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Modificar perfil"
      onClick={(event) => { if (event.target === event.currentTarget) requestClose(); }}
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-[2rem] border border-white/10 bg-[#080b12] p-6 pb-28 shadow-2xl md:p-8 custom-scrollbar" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.3em] text-neon-cyan">Personalización</p>
            <h2 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white">Modificar perfil</h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">Los cambios se confirman con la barra de guardado inteligente.</p>
          </div>
          <button type="button" onClick={requestClose} className="rounded-full border border-white/10 p-2 text-white/50 hover:text-white" aria-label="Cerrar">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-6 space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          {currentBanner && (
            <div className="relative h-24 overflow-hidden rounded-xl border border-white/10 bg-black">
              <img src={currentBanner} alt="Banner" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setBannerOpen(true)} className="absolute bottom-2 right-2 rounded-lg border border-white/20 bg-black/70 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/80 backdrop-blur-md hover:text-white">
                Editar banner
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <ProfileFrame frame={draft.profileFrame} padding={3}>
              <span className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-black">
                {currentAvatar ? (
                  <img src={currentAvatar} alt={draft.displayName || 'Avatar'} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-2xl font-black text-neon-cyan">{(draft.displayName || '?').charAt(0).toUpperCase()}</span>
                )}
              </span>
            </ProfileFrame>
            <div className="min-w-0 flex-1">
              <ProfileName name={draft.displayName || 'Tu nombre'} skin={draft.labelSkin} title={draft.equippedTitle} animated={draft.labelAnimated} className="block truncate font-header text-xl font-black italic text-white" />
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">@{profile.username}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setAvatarOpen(true)} className="rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-200 hover:text-black">
                Editar foto
              </button>
              <button type="button" onClick={() => setBannerOpen(true)} className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 transition hover:text-white">
                {currentBanner ? 'Editar banner' : 'Añadir banner'}
              </button>
            </div>
          </div>
        </div>

        <section className="mt-6 space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Nombre display</label>
          <input className={inputCls} value={draft.displayName} maxLength={40} onChange={(event) => smartSave.update({ displayName: event.target.value })} />
        </section>

        <section className="mt-5 space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Biografía</label>
          <textarea className={`${inputCls} min-h-24 resize-y`} value={draft.bio} maxLength={160} onChange={(event) => smartSave.update({ bio: event.target.value })} placeholder="I'm using MuzicMania" />
          <div className="text-right text-[9px] font-bold text-white/30">{draft.bio.length}/160</div>
        </section>

        <section className="mt-5 space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Estado de la cuenta</label>
          <PresenceControl getToken={getToken} website="muzicmania" />
        </section>

        <section className="mt-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Apariencia del nombre (label skin)</label>
            <span className="text-[8px] font-bold uppercase tracking-widest text-white/35">
              {inventoryLoading ? 'Cargando…' : `${ownedTitles.size} skin(s) ganada(s) o comprada(s)`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => smartSave.update({ equippedTitle: '', labelSkin: '', labelAnimated: false })}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                !draft.equippedTitle && !draft.labelSkin ? 'border-white/60 bg-white/15 text-white' : 'border-white/10 text-white/45 hover:border-white/30'
              }`}
            >
              <span className="rounded bg-white/15 px-1 py-0.5 text-[6px]">DEFAULT</span>
              Predeterminado
            </button>
            {PROFILE_TITLES.filter((title) => ownedTitles.has(title.id) || profile?.equipped_title === title.id).map((title) => {
              const animated = Boolean(title.animated || isAnimatedCosmetic({ category: 'title', asset_key: title.id, metadata: { animated: title.animated } }));
              return (
                <button
                  key={title.id}
                  type="button"
                  onClick={() => smartSave.update({ equippedTitle: title.id, labelSkin: '', labelAnimated: animated })}
                  className={`inline-flex items-center gap-1.5 rounded-full border p-0.5 transition ${
                    draft.equippedTitle === title.id
                      ? 'border-neon-cyan/70 bg-neon-cyan/10 ring-2 ring-neon-cyan/25'
                      : 'border-white/10 hover:border-white/30'
                  }`}
                  title={`Equipar skin ${title.label}${animated ? ' · animado' : ''}`}
                >
                  <ProfileName name={draft.displayName || 'Tu nombre'} title={title.id} animated={animated} as="span" className="block max-w-[11rem] truncate px-2 py-1 font-header text-[11px] font-black italic tracking-tight" />
                  {animated && <span className="mr-1 rounded bg-fuchsia-400/20 px-1 py-0.5 text-[6px] font-black uppercase tracking-widest text-fuchsia-200">Animado</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => smartSave.update({ equippedTitle: '', labelSkin: draft.labelSkin.startsWith('#') ? draft.labelSkin : '#22d3ee', labelAnimated: false })}
              className={`rounded-full border px-3 py-1.5 text-[8px] font-black uppercase tracking-widest transition ${
                !draft.equippedTitle && draft.labelSkin.startsWith('#') ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan' : 'border-white/10 text-white/45 hover:border-white/30'
              }`}
            >
              Color personalizado
            </button>
            {!draft.equippedTitle && draft.labelSkin.startsWith('#') && (
              <input type="color" value={draft.labelSkin} onChange={(event) => smartSave.update({ labelSkin: event.target.value })} className="h-9 w-12 cursor-pointer rounded-xl border border-white/10 bg-black/60" />
            )}
          </div>
          {ownedTitles.size === 0 && !inventoryLoading && (
            <p className="text-[9px] leading-relaxed text-white/35">
              Las skins de nombre se compran en Twangies o se ganan por racha/rango staff. El predeterminado blanco siempre está disponible.
            </p>
          )}
          {draft.equippedTitle && (
            <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/55">
              <input type="checkbox" checked={draft.labelAnimated} onChange={(event) => smartSave.update({ labelAnimated: event.target.checked })} className="h-4 w-4 accent-cyan-400" />
              Animado
            </label>
          )}
          <div className="rounded-xl border border-white/10 bg-black/40 p-3">
            <p className="mb-1 text-[7px] font-black uppercase tracking-widest text-white/30">Vista previa del nombre</p>
            <ProfileName name={draft.displayName || 'Tu nombre'} skin={draft.labelSkin} title={draft.equippedTitle} animated={draft.labelAnimated} className="font-header text-xl font-black italic" />
          </div>
        </section>

        <section className="mt-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Marco de perfil</label>
            <span className="text-[8px] font-bold uppercase tracking-widest text-white/35">
              {inventoryLoading ? 'Cargando inventario…' : `${ownedFrames.size} marco(s) premium desbloqueado(s)`}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {PROFILE_FRAMES.map((frame) => {
              const owned = !frame.premium || ownedFrames.has(frame.id) || profile?.profile_frame === frame.id;
              return (
                <button
                  key={frame.id}
                  type="button"
                  disabled={!owned}
                  onClick={() => smartSave.update({ profileFrame: frame.id })}
                  className={`relative flex flex-col items-center gap-1 rounded-xl border p-2 text-[7px] font-black uppercase tracking-widest transition ${
                    draft.profileFrame === frame.id
                      ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan'
                      : owned
                        ? 'border-white/10 text-white/40 hover:border-white/25'
                        : 'cursor-not-allowed border-white/5 text-white/20 opacity-60'
                  }`}
                  title={owned ? frame.label : `${frame.label} · bloqueado (cómpralo en Twangies)`}
                >
                  <ProfileFrame frame={frame.id} padding={2}>
                    <span className="block h-8 w-8 rounded-full bg-white/10" />
                  </ProfileFrame>
                  <span className="truncate">{frame.label}</span>
                  {!owned && <span className="absolute right-1 top-1 text-[8px]" aria-hidden="true">🔒</span>}
                </button>
              );
            })}
          </div>
          {!inventoryLoading && ownedFrames.size === 0 && (
            <p className="text-[9px] leading-relaxed text-white/35">
              Los marcos premium se compran en Twangies y, al adquirirlos, aparecen aquí y en tu inventario.
            </p>
          )}
        </section>

        <section className="mt-5 space-y-3">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Redes sociales</label>
          <div className="grid gap-2 sm:grid-cols-2">
            {SOCIAL_FIELDS.map((field) => (
              <input
                key={field.key}
                className={inputCls}
                value={draft.socials[field.key] ?? ''}
                onChange={(event) => smartSave.update({ socials: { ...draft.socials, [field.key]: event.target.value } })}
                placeholder={field.placeholder}
                aria-label={field.label}
              />
            ))}
          </div>
        </section>

        <section className="mt-5 space-y-3">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Privacidad de mensajería y conexión</label>
          <select className={inputCls} value={draft.dmPrivacy} onChange={(event) => smartSave.update({ dmPrivacy: event.target.value })}>
            <option value="everyone">Mensajes directos: todos pueden escribirme</option>
            <option value="friends">Mensajes directos: solo amigos</option>
            <option value="nobody">Mensajes directos: nadie</option>
          </select>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-[10px] font-bold text-white/70">
            Mostrar estado de conexión (en línea / no molestar)
            <input type="checkbox" checked={draft.showOnline} onChange={(event) => smartSave.update({ showOnline: event.target.checked })} className="h-4 w-4 accent-cyan-400" />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-[10px] font-bold text-white/70">
            Mostrar última conexión
            <input type="checkbox" checked={draft.showLastSeen} onChange={(event) => smartSave.update({ showLastSeen: event.target.checked })} className="h-4 w-4 accent-cyan-400" />
          </label>
        </section>

        <div className="mt-6 flex justify-end">
          <button type="button" onClick={requestClose} className="rounded-xl border border-white/15 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70 hover:border-white/30 hover:text-white">
            Cerrar
          </button>
        </div>
      </div>

      <SmartSaveDock state={smartSave} label="Perfil público" />

      <SmartSaveGuardModal
        open={confirmClose}
        title="Cambios sin guardar en tu perfil"
        description="Tienes cambios pendientes en tu perfil. ¿Quieres guardarlos antes de cerrar?"
        error={smartSave.error}
        onStay={() => setConfirmClose(false)}
        onDiscard={() => {
          smartSave.discard();
          setConfirmClose(false);
          onClose();
        }}
        onSave={() => {
          void smartSave.saveNow().then((ok) => {
            if (ok) {
              setConfirmClose(false);
              onClose();
            }
          });
        }}
        saving={smartSave.status === 'saving'}
      />

      <AvatarUploadModal
        isOpen={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        userId={profile.id}
        variant="avatar"
        onUploadSuccess={(url) => {
          setAvatarUrl(url);
          onSaved({ avatar_url: url });
        }}
      />
      <AvatarUploadModal
        isOpen={bannerOpen}
        onClose={() => setBannerOpen(false)}
        userId={profile.id}
        variant="banner"
        onUploadSuccess={(url) => {
          setBannerUrl(url);
          onSaved({ banner_url: url });
        }}
      />
    </div>
  );
}
