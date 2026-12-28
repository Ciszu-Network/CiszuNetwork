'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/config/supabase';
import { SmartSaveDock, useSmartSave } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import { useT } from '@/hooks/useT';

const CARD = 'rounded-2xl border border-border bg-card/80 p-5 sm:p-6';

interface PrivacyProfile {
  birth_privacy?: string | null;
  show_online_status?: boolean | null;
  show_last_seen?: boolean | null;
  show_favorites_public?: boolean | null;
  show_saved_public?: boolean | null;
}

interface PrivacyDraft {
  birthPrivacy: string;
  showOnline: boolean;
  showLastSeen: boolean;
  showFavoritesPublic: boolean;
  showSavedPublic: boolean;
}

export default function MuzicmaniaPrivacyPanel() {
  const t = useT();
  const user = useAppStore((state: any) => state.user);
  const [profile, setProfile] = useState<PrivacyProfile | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setLoaded(true);
      return;
    }
    let alive = true;
    supabase
      .from('profiles')
      .select('birth_privacy, show_online_status, show_last_seen, show_favorites_public, show_saved_public')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }: { data: PrivacyProfile | null }) => {
        if (!alive) return;
        setProfile(data ?? null);
        setLoaded(true);
      })
      .catch(() => { if (alive) setLoaded(true); });
    return () => { alive = false; };
  }, [user?.id]);

  const initialDraft = useMemo<PrivacyDraft>(
    () => ({
      birthPrivacy: profile?.birth_privacy || 'private',
      showOnline: profile?.show_online_status !== false,
      showLastSeen: profile?.show_last_seen !== false,
      showFavoritesPublic: profile?.show_favorites_public !== false,
      showSavedPublic: profile?.show_saved_public !== false,
    }),
    [profile],
  );

  const smartSave = useSmartSave<PrivacyDraft>({
    initial: initialDraft,
    resetToken: `${user?.id ?? ''}:${loaded ? '1' : '0'}`,
    storageKey: 'muzic-profile-privacy',
    autoSaveDefault: true,
    guardLabel: 'Privacidad del perfil',
    save: async (draft) => {
      if (!user?.id) throw new Error('Inicia sesión para guardar la privacidad de tu perfil.');
      const values = {
        birth_privacy: draft.birthPrivacy,
        show_online_status: draft.showOnline,
        show_last_seen: draft.showLastSeen,
        show_favorites_public: draft.showFavoritesPublic,
        show_saved_public: draft.showSavedPublic,
      };
      const { error } = await supabase.from('profiles').update(values).eq('id', user.id);
      if (error) throw new Error(error.message || 'No se pudo guardar la privacidad.');
      setProfile((current) => ({ ...(current ?? {}), ...values }));
    },
  });

  if (!user) {
    return <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">Inicia sesión para configurar la privacidad de tu perfil.</p>;
  }

  const draft = smartSave.value;

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">{t.pages.profileSettings.birthPrivacy}</h3>
            <p className="mt-1 text-[10px] font-bold text-muted">{t.pages.profileSettings.birthPrivacyDesc}</p>
          </div>
          <select
            value={draft.birthPrivacy}
            onChange={(event) => smartSave.update({ birthPrivacy: event.target.value })}
            className="rounded-xl border border-border bg-surface px-4 py-2 font-header text-xs font-bold text-ink outline-none transition focus:border-neon-purple"
          >
            <option value="public">{t.pages.profileSettings.publicOpt}</option>
            <option value="friends">{t.pages.profileSettings.friendsOnly}</option>
            <option value="private">{t.pages.profileSettings.noOne}</option>
          </select>
        </div>
      </div>

      <div className={`${CARD} space-y-4`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">Mostrar estado de conexión</h3>
            <p className="mt-1 text-[10px] font-bold text-muted">Tus amigos y seguidores podrán ver si estás en línea o en «No molestar».</p>
          </div>
          <input
            type="checkbox"
            checked={draft.showOnline}
            onChange={(event) => smartSave.update({ showOnline: event.target.checked })}
            className="h-5 w-5 accent-neon-purple"
            aria-label="Mostrar estado de conexión"
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">Mostrar última conexión</h3>
            <p className="mt-1 text-[10px] font-bold text-muted">Muestra la hora de tu última actividad en las listas y dentro del chat.</p>
          </div>
          <input
            type="checkbox"
            checked={draft.showLastSeen}
            onChange={(event) => smartSave.update({ showLastSeen: event.target.checked })}
            className="h-5 w-5 accent-neon-purple"
            aria-label="Mostrar última conexión"
          />
        </div>
      </div>

      <div className={`${CARD} space-y-4`}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">Mostrar favoritos en mi perfil</h3>
            <p className="mt-1 text-[10px] font-bold text-muted">Si tu perfil es público y esta opción está activada, tus artículos favoritos (solo los que posees) aparecerán en tu perfil. El contador de favoritos siempre es público en la tienda.</p>
          </div>
          <input
            type="checkbox"
            checked={draft.showFavoritesPublic}
            onChange={(event) => smartSave.update({ showFavoritesPublic: event.target.checked })}
            className="h-5 w-5 accent-neon-purple"
            aria-label="Mostrar favoritos en mi perfil"
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">Lista de guardados pública</h3>
            <p className="mt-1 text-[10px] font-bold text-muted">Controla si tu lista de guardados puede compartirse. Los guardados no se muestran en tu perfil; su contador siempre es público en cada artículo.</p>
          </div>
          <input
            type="checkbox"
            checked={draft.showSavedPublic}
            onChange={(event) => smartSave.update({ showSavedPublic: event.target.checked })}
            className="h-5 w-5 accent-neon-purple"
            aria-label="Lista de guardados pública"
          />
        </div>
      </div>

      <SmartSaveDock state={smartSave} label="Privacidad del perfil · MuzicMania" />
    </div>
  );
}
