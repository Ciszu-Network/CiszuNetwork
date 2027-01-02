'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Icon,
  PresenceControl,
  ProfileFrame,
  ProfileName,
  SmartSaveDock,
  SmartSaveGuardModal,
  SocialIcon,
  useSmartSave,
  type SocialPlatform,
} from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import AvatarUploadModal from './AvatarUploadModal';
import { ProfileBannerAdjustModal, ProfileMediaChoiceModal, type ProfileMediaKind } from './ProfileMediaModals';

export interface ProfileCustomizeModalProps {
  open: boolean;
  profile: any;
  onClose: () => void;
  onSaved: (patch: Record<string, unknown>) => void;
}

const SOCIAL_FIELDS: Array<{ key: string; label: string; placeholder: string; platform?: SocialPlatform }> = [
  { key: 'website', label: 'Sitio web', placeholder: 'https://tuweb.com' },
  { key: 'x', label: 'X / Twitter', placeholder: 'https://x.com/usuario', platform: 'x' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@canal', platform: 'youtube' },
  { key: 'twitch', label: 'Twitch', placeholder: 'https://twitch.tv/canal', platform: 'twitch' },
  { key: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/usuario', platform: 'instagram' },
  { key: 'github', label: 'GitHub', placeholder: 'https://github.com/usuario', platform: 'github' },
  { key: 'discord', label: 'Discord', placeholder: 'https://discord.gg/invitacion', platform: 'discord' },
];

const inputCls =
  'w-full rounded-xl border border-white/10 bg-black/60 px-4 py-2.5 text-sm font-bold text-white outline-none transition focus:border-neon-cyan/60';

interface ProfileDraft {
  displayName: string;
  bio: string;
  bannerOpacity: number;
  bannerZoom: number;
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
  const [avatarAdjustOpen, setAvatarAdjustOpen] = useState(false);
  const [bannerOpen, setBannerOpen] = useState(false);
  const [bannerAdjustOpen, setBannerAdjustOpen] = useState(false);
  const [mediaChoice, setMediaChoice] = useState<ProfileMediaKind | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string | null>(null);

  const initialDraft = useMemo<ProfileDraft>(
    () => ({
      displayName: profile?.display_name || '',
      bio: profile?.bio || '',
      bannerOpacity: Math.max(0, Math.min(1, Number(profile?.banner_opacity ?? 0.3))),
      bannerZoom: Math.max(1, Math.min(3, Number(profile?.banner_zoom ?? 1))),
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
    setMediaChoice(null);
    setAvatarOpen(false);
    setAvatarAdjustOpen(false);
    setBannerOpen(false);
    setBannerAdjustOpen(false);
  }, [open, profile]);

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
          banner_opacity: Math.max(0, Math.min(1, draft.bannerOpacity)),
          banner_zoom: Math.max(1, Math.min(3, draft.bannerZoom)),
          dm_privacy: draft.dmPrivacy,
          show_online_status: draft.showOnline,
          show_last_seen: draft.showLastSeen,
          social_links: draft.socials,
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { profile?: Record<string, unknown>; issue?: string; error?: string; message?: string };
      if (!response.ok) throw new Error(data.message || data.issue || data.error || 'No se pudo guardar.');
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
      if (avatarOpen || avatarAdjustOpen || bannerOpen || bannerAdjustOpen || mediaChoice || confirmClose) return;
      event.preventDefault();
      requestClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [avatarAdjustOpen, avatarOpen, bannerAdjustOpen, bannerOpen, confirmClose, mediaChoice, open, requestClose]);

  if (!open) return null;

  const draft = smartSave.value;
  const currentAvatar = avatarUrl || (profile.avatar_url as string | null);
  const currentBanner = bannerUrl || (profile.banner_url as string | null);
  const bannerOpacity = Math.max(0, Math.min(1, Number(draft.bannerOpacity ?? 0.3)));
  const bannerZoom = Math.max(1, Math.min(3, Number(draft.bannerZoom ?? 1)));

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
            <p className="inline-flex items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.3em] text-neon-cyan">
              <Icon name="edit" size={12} /> Personalización
            </p>
            <h2 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white">Modificar perfil</h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">Los cambios se confirman con la barra de guardado inteligente.</p>
          </div>
          <button type="button" onClick={requestClose} className="rounded-full border border-white/10 p-2 text-white/50 hover:text-white" aria-label="Cerrar">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="relative h-32 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-neon-cyan/15 via-neon-blue/10 to-neon-purple/20">
            {currentBanner ? (
              <img
                src={currentBanner}
                alt="Banner"
                className="h-full w-full object-cover"
                style={{ opacity: bannerOpacity, transform: `scale(${bannerZoom})` }}
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-[9px] font-black uppercase tracking-widest text-white/35">
                <span className="inline-flex items-center gap-1.5"><Icon name="image" size={15} /> Sin banner</span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            <button
              type="button"
              onClick={() => setMediaChoice('banner')}
              className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/70 px-3 py-1.5 text-[8px] font-black uppercase tracking-widest text-white/85 backdrop-blur-md transition hover:border-cyan-300/50 hover:text-white"
            >
              <Icon name="camera" size={12} /> {currentBanner ? 'Editar banner' : 'Añadir banner'}
            </button>
            {currentBanner && (
              <span className="pointer-events-none absolute left-2 top-2 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[7px] font-black uppercase tracking-widest text-white/60 backdrop-blur-md">
                {Math.round(bannerOpacity * 100)}% · {bannerZoom.toFixed(2)}x
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setMediaChoice('avatar')}
              className="group relative rounded-full transition hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/70"
              title="Cambiar o ajustar foto de perfil"
              aria-label="Foto de perfil"
            >
              <ProfileFrame frame={profile?.profile_frame || 'default'} padding={3}>
                <span className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-black">
                  {currentAvatar ? (
                    <img src={currentAvatar} alt={draft.displayName || 'Avatar'} className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-2xl font-black text-neon-cyan">{(draft.displayName || '?').charAt(0).toUpperCase()}</span>
                  )}
                  <span className="absolute inset-0 grid place-items-center bg-black/55 text-white opacity-0 transition group-hover:opacity-100">
                    <Icon name="camera" size={20} />
                  </span>
                </span>
              </ProfileFrame>
            </button>
            <div className="min-w-0 flex-1">
              <ProfileName
                name={draft.displayName || 'Tu nombre'}
                skin={profile?.label_skin}
                title={profile?.equipped_title}
                animated={Boolean(profile?.label_skin_animated)}
                className="block truncate font-header text-xl font-black italic text-white"
              />
              <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">@{profile.username}</p>
              <p className="mt-1 inline-flex items-center gap-1 text-[8px] font-bold uppercase tracking-widest text-white/30">
                <Icon name="settings" size={10} /> Los marcos y estilos de nombre se equipan desde el inventario.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMediaChoice('avatar')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black"
              >
                <Icon name="camera" size={13} /> Editar foto
              </button>
              <button
                type="button"
                onClick={() => setMediaChoice('banner')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-white/65 transition hover:text-white"
              >
                <Icon name="image" size={13} /> {currentBanner ? 'Editar banner' : 'Añadir banner'}
              </button>
            </div>
          </div>
        </div>

        <section className="mt-6 space-y-2">
          <label className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/50">
            <Icon name="user" size={12} className="text-cyan-300" /> Nombre display
          </label>
          <input className={inputCls} value={draft.displayName} maxLength={40} onChange={(event) => smartSave.update({ displayName: event.target.value })} />
        </section>

        <section className="mt-5 space-y-2">
          <label className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/50">
            <Icon name="edit" size={12} className="text-fuchsia-300" /> Biografía
          </label>
          <textarea className={`${inputCls} min-h-24 resize-y`} value={draft.bio} maxLength={160} onChange={(event) => smartSave.update({ bio: event.target.value })} placeholder="I'm using MuzicMania" />
          <div className="text-right text-[9px] font-bold text-white/30">{draft.bio.length}/160</div>
        </section>

        <section className="mt-5 space-y-2">
          <div className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/50">
            <Icon name="user" size={12} className="text-emerald-300" /> Estado de la cuenta
          </div>
          <PresenceControl getToken={getToken} website="muzicmania" />
        </section>

        <section className="mt-5 space-y-3">
          <label className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/50">
            <Icon name="globe" size={12} className="text-sky-300" /> Redes sociales
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {SOCIAL_FIELDS.map((field) => (
              <label key={field.key} className="relative block">
                <span className="pointer-events-none absolute left-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg border border-white/10 bg-white/5 text-white/60">
                  {field.platform ? <SocialIcon platform={field.platform} size={13} colored={false} /> : <Icon name="globe" size={13} />}
                </span>
                <input
                  className={`${inputCls} !pl-12`}
                  value={draft.socials[field.key] ?? ''}
                  onChange={(event) => smartSave.update({ socials: { ...draft.socials, [field.key]: event.target.value } })}
                  placeholder={field.placeholder}
                  aria-label={field.label}
                />
              </label>
            ))}
          </div>
        </section>

        <section className="mt-5 space-y-3">
          <label className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-widest text-white/50">
            <Icon name="lock" size={12} className="text-amber-300" /> Privacidad de mensajería y conexión
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-lg border border-white/10 bg-white/5 text-amber-200/80">
              <Icon name="lock" size={13} />
            </span>
            <select className={`${inputCls} !pl-12`} value={draft.dmPrivacy} onChange={(event) => smartSave.update({ dmPrivacy: event.target.value })}>
              <option value="everyone">Mensajes directos: todos pueden escribirme</option>
              <option value="friends">Mensajes directos: solo amigos</option>
              <option value="nobody">Mensajes directos: nadie</option>
            </select>
          </div>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-[10px] font-bold text-white/70">
            <span className="inline-flex items-center gap-2"><Icon name="eye" size={14} className="text-emerald-300" /> Mostrar estado de conexión (en línea / no molestar)</span>
            <input type="checkbox" checked={draft.showOnline} onChange={(event) => smartSave.update({ showOnline: event.target.checked })} className="h-4 w-4 accent-cyan-400" />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-[10px] font-bold text-white/70">
            <span className="inline-flex items-center gap-2"><Icon name="clock" size={14} className="text-sky-300" /> Mostrar última conexión</span>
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

      <ProfileMediaChoiceModal
        open={mediaChoice !== null}
        kind={mediaChoice ?? 'avatar'}
        hasCurrent={mediaChoice === 'banner' ? Boolean(currentBanner) : Boolean(currentAvatar)}
        onClose={() => setMediaChoice(null)}
        onChange={() => {
          const kind = mediaChoice;
          setMediaChoice(null);
          if (kind === 'banner') setBannerOpen(true);
          else setAvatarOpen(true);
        }}
        onAdjust={() => {
          const kind = mediaChoice;
          setMediaChoice(null);
          if (kind === 'banner') setBannerAdjustOpen(true);
          else setAvatarAdjustOpen(true);
        }}
      />

      <ProfileBannerAdjustModal
        open={bannerAdjustOpen}
        imageUrl={currentBanner}
        zoom={bannerZoom}
        opacity={bannerOpacity}
        onClose={() => setBannerAdjustOpen(false)}
        onSave={({ zoom, opacity }) => {
          smartSave.update({ bannerZoom: zoom, bannerOpacity: opacity });
          setBannerAdjustOpen(false);
          void smartSave.saveNow();
        }}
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
        isOpen={avatarAdjustOpen}
        onClose={() => setAvatarAdjustOpen(false)}
        userId={profile.id}
        variant="avatar"
        initialImageUrl={currentAvatar}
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
