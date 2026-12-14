'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Icon,
  PROFILE_FRAMES,
  PresenceControl,
  ProfileFrame,
  ProfileName,
  useToast,
} from '@ciszu/ui';
import { supabase } from '@/config/supabase';
import AvatarUploadModal from './AvatarUploadModal';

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
const saveBtn =
  'rounded-xl border border-neon-cyan/30 bg-neon-cyan/10 px-4 py-2 text-[9px] font-black uppercase tracking-widest text-neon-cyan transition hover:bg-neon-cyan hover:text-black disabled:opacity-50';

export default function ProfileCustomizeModal({
  open,
  profile,
  onClose,
  onSaved,
}: ProfileCustomizeModalProps) {
  const { toast } = useToast();
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [labelSkin, setLabelSkin] = useState('');
  const [labelAnimated, setLabelAnimated] = useState(false);
  const [profileFrame, setProfileFrame] = useState('muzicmania');
  const [dmPrivacy, setDmPrivacy] = useState('everyone');
  const [socials, setSocials] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [avatarOpen, setAvatarOpen] = useState(false);

  useEffect(() => {
    if (!open || !profile) return;
    setDisplayName(profile.display_name || '');
    setBio(profile.bio || '');
    setLabelSkin(profile.label_skin || '');
    setLabelAnimated(Boolean(profile.label_skin_animated));
    setProfileFrame(profile.profile_frame || 'muzicmania');
    setDmPrivacy(profile.dm_privacy || 'everyone');
    setSocials(
      profile.social_links && typeof profile.social_links === 'object'
        ? Object.fromEntries(Object.entries(profile.social_links).map(([key, value]) => [key, String(value ?? '')]))
        : {},
    );
  }, [open, profile]);

  useEffect(() => {
    if (typeof window === 'undefined' || window.parent === window) return;
    const dirty = Boolean(profile) && (
      displayName !== (profile.display_name || '') ||
      bio !== (profile.bio || '') ||
      labelSkin !== (profile.label_skin || '') ||
      labelAnimated !== Boolean(profile.label_skin_animated) ||
      profileFrame !== (profile.profile_frame || 'muzicmania') ||
      dmPrivacy !== (profile.dm_privacy || 'everyone') ||
      JSON.stringify(socials) !== JSON.stringify(profile.social_links || {})
    );
    window.parent.postMessage({ type: 'muzic-dirty', dirty }, window.location.origin);
  }, [bio, displayName, dmPrivacy, labelAnimated, labelSkin, profile, profileFrame, socials]);

  const getToken = useMemo(
    () => async () => (await supabase.auth.getSession()).data.session?.access_token ?? null,
    [],
  );

  const save = async (key: string, patch: Record<string, unknown>, message: string) => {
    setSaving(key);
    try {
      const token = await getToken();
      if (!token) throw new Error('Inicia sesión para guardar tu perfil.');
      const response = await fetch('/api/profile/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(patch),
      });
      const data = (await response.json().catch(() => ({}))) as { profile?: Record<string, unknown>; issue?: string; error?: string };
      if (!response.ok) throw new Error(data.issue || data.error || 'No se pudo guardar.');
      onSaved(data.profile ?? patch);
      toast(message, 'success');
    } catch (cause) {
      toast(cause instanceof Error ? cause.message : 'No se pudo guardar.', 'error');
    } finally {
      setSaving(null);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md" role="dialog" aria-modal="true" aria-label="Modificar perfil">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[2rem] border border-white/10 bg-[#080b12] p-6 shadow-2xl md:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[9px] font-black uppercase tracking-[0.3em] text-neon-cyan">Personalización</p>
            <h2 className="mt-1 font-header text-2xl font-black uppercase italic tracking-tight text-white">Modificar perfil</h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">Los cambios se guardan por sección.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-full border border-white/10 p-2 text-white/50 hover:text-white" aria-label="Cerrar">
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <ProfileFrame frame={profileFrame} padding={3}>
            <span className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-black">
              {profile.avatar_url ? (
                 
                <img src={profile.avatar_url} alt={displayName || 'Avatar'} className="h-full w-full object-cover" />
              ) : (
                <span className="text-2xl font-black text-neon-cyan">{(displayName || '?').charAt(0).toUpperCase()}</span>
              )}
            </span>
          </ProfileFrame>
          <div className="min-w-0 flex-1">
            <ProfileName name={displayName || 'Tu nombre'} skin={labelSkin} animated={labelAnimated} className="block truncate font-header text-xl font-black italic text-white" />
            <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/35">@{profile.username}</p>
          </div>
          <button type="button" onClick={() => setAvatarOpen(true)} className={saveBtn}>Cambiar foto</button>
        </div>

        <section className="mt-6 space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Nombre display</label>
          <div className="flex gap-2">
            <input className={inputCls} value={displayName} maxLength={40} onChange={(event) => setDisplayName(event.target.value)} />
            <button type="button" disabled={saving === 'name' || !displayName.trim()} onClick={() => void save('name', { display_name: displayName.trim() }, 'Nombre actualizado.')} className={saveBtn}>
              {saving === 'name' ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        </section>

        <section className="mt-5 space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Biografía</label>
          <textarea className={`${inputCls} min-h-24 resize-y`} value={bio} maxLength={160} onChange={(event) => setBio(event.target.value)} placeholder="I'm using MuzicMania" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[9px] font-bold text-white/30">{bio.length}/160</span>
            <button type="button" disabled={saving === 'bio'} onClick={() => void save('bio', { bio }, 'Biografía actualizada.')} className={saveBtn}>
              {saving === 'bio' ? 'Guardando…' : 'Guardar biografía'}
            </button>
          </div>
        </section>

        <section className="mt-5 space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Estado de la cuenta</label>
          <PresenceControl getToken={getToken} website="muzicmania" />
        </section>

        <section className="mt-5 space-y-3">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Label skin</label>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <select
              className={inputCls}
              value={labelSkin.startsWith('#') ? 'custom' : labelSkin}
              onChange={(event) => setLabelSkin(event.target.value === 'custom' ? '#22d3ee' : event.target.value)}
            >
              <option value="">Desactivado</option>
              <option value="rainbow">Rainbow (owner)</option>
              <option value="custom">Color personalizado</option>
            </select>
            {labelSkin.startsWith('#') && (
              <input type="color" value={labelSkin} onChange={(event) => setLabelSkin(event.target.value)} className="h-11 w-16 cursor-pointer rounded-xl border border-white/10 bg-black/60" />
            )}
          </div>
          <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/55">
            <input type="checkbox" checked={labelAnimated} onChange={(event) => setLabelAnimated(event.target.checked)} className="h-4 w-4 accent-cyan-400" />
            Animado
          </label>
          <div className="rounded-xl border border-white/10 bg-black/40 p-3">
            <ProfileName name={displayName || 'Tu nombre'} skin={labelSkin} animated={labelAnimated} className="font-header text-xl font-black italic" />
          </div>
          <button type="button" disabled={saving === 'label'} onClick={() => void save('label', { label_skin: labelSkin || null, label_skin_animated: labelAnimated }, 'Label skin actualizado.')} className={saveBtn}>
            {saving === 'label' ? 'Guardando…' : 'Guardar label skin'}
          </button>
        </section>

        <section className="mt-5 space-y-3">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Marco de perfil</label>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
            {PROFILE_FRAMES.map((frame) => (
              <button
                key={frame.id}
                type="button"
                onClick={() => setProfileFrame(frame.id)}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[7px] font-black uppercase tracking-widest transition ${profileFrame === frame.id ? 'border-neon-cyan/60 bg-neon-cyan/10 text-neon-cyan' : 'border-white/10 text-white/40 hover:border-white/25'}`}
                title={frame.label}
              >
                <ProfileFrame frame={frame.id} padding={2}>
                  <span className="block h-8 w-8 rounded-full bg-white/10" />
                </ProfileFrame>
                <span className="truncate">{frame.label}</span>
              </button>
            ))}
          </div>
          <button type="button" disabled={saving === 'frame'} onClick={() => void save('frame', { profile_frame: profileFrame }, 'Marco actualizado.')} className={saveBtn}>
            {saving === 'frame' ? 'Guardando…' : 'Guardar marco'}
          </button>
        </section>

        <section className="mt-5 space-y-3">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Redes sociales</label>
          <div className="grid gap-2 sm:grid-cols-2">
            {SOCIAL_FIELDS.map((field) => (
              <input
                key={field.key}
                className={inputCls}
                value={socials[field.key] ?? ''}
                onChange={(event) => setSocials((current) => ({ ...current, [field.key]: event.target.value }))}
                placeholder={field.placeholder}
                aria-label={field.label}
              />
            ))}
          </div>
          <button type="button" disabled={saving === 'socials'} onClick={() => void save('socials', { social_links: socials }, 'Redes actualizadas.')} className={saveBtn}>
            {saving === 'socials' ? 'Guardando…' : 'Guardar redes'}
          </button>
        </section>

        <section className="mt-5 space-y-2">
          <label className="text-[9px] font-black uppercase tracking-widest text-white/50">Mensajes directos</label>
          <select className={inputCls} value={dmPrivacy} onChange={(event) => setDmPrivacy(event.target.value)}>
            <option value="everyone">Todos pueden escribirme</option>
            <option value="friends">Solo amigos</option>
            <option value="nobody">Nadie</option>
          </select>
          <button type="button" disabled={saving === 'dm'} onClick={() => void save('dm', { dm_privacy: dmPrivacy }, 'Privacidad de mensajes actualizada.')} className={saveBtn}>
            {saving === 'dm' ? 'Guardando…' : 'Guardar privacidad'}
          </button>
        </section>

        <div className="mt-6 flex justify-end">
          <button type="button" onClick={onClose} className="rounded-xl border border-white/15 px-5 py-2.5 text-[9px] font-black uppercase tracking-widest text-white/70 hover:border-white/30 hover:text-white">
            Cerrar
          </button>
        </div>
      </div>

      <AvatarUploadModal
        isOpen={avatarOpen}
        onClose={() => setAvatarOpen(false)}
        userId={profile.id}
        onUploadSuccess={(url) => {
          onSaved({ avatar_url: url });
          setAvatarOpen(false);
        }}
      />
    </div>
  );
}
