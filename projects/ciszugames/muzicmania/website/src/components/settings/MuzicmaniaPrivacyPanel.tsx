'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/config/supabase';
import { useToast } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import { useT } from '@/hooks/useT';

const CARD = 'rounded-2xl border border-border bg-card/80 p-5 sm:p-6';

export default function MuzicmaniaPrivacyPanel() {
  const t = useT();
  const { toast } = useToast();
  const user = useAppStore((state: any) => state.user);
  const [profile, setProfile] = useState<{ birth_privacy?: string | null; show_online_status?: boolean | null; show_last_seen?: boolean | null; show_favorites_public?: boolean | null; show_saved_public?: boolean | null } | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let alive = true;
    supabase
      .from('profiles')
      .select('birth_privacy, show_online_status, show_last_seen, show_favorites_public, show_saved_public')
      .eq('id', user.id)
      .maybeSingle()
      .then(({ data }: { data: typeof profile }) => { if (alive) setProfile(data ?? null); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [user?.id]);

  if (!user) {
    return <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">Inicia sesión para configurar la privacidad de tu perfil.</p>;
  }

  const patch = async (values: Record<string, unknown>, message: string) => {
    setProfile((current) => ({ ...(current ?? {}), ...values }));
    const { error } = await supabase.from('profiles').update(values).eq('id', user.id);
    if (error) toast(error.message, 'error');
    else toast(message, 'success');
  };

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-header text-sm font-black uppercase tracking-widest text-ink">{t.pages.profileSettings.birthPrivacy}</h3>
            <p className="mt-1 text-[10px] font-bold text-muted">{t.pages.profileSettings.birthPrivacyDesc}</p>
          </div>
          <select
            value={profile?.birth_privacy || 'private'}
            onChange={(event) => void patch({ birth_privacy: event.target.value }, t.pages.profileSettings.toastPrivacyUpdated)}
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
            checked={profile?.show_online_status !== false}
            onChange={(event) => void patch({ show_online_status: event.target.checked }, 'Privacidad de conexión actualizada.')}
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
            checked={profile?.show_last_seen !== false}
            onChange={(event) => void patch({ show_last_seen: event.target.checked }, 'Privacidad de conexión actualizada.')}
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
            checked={profile?.show_favorites_public !== false}
            onChange={(event) => void patch({ show_favorites_public: event.target.checked }, 'Privacidad de favoritos actualizada.')}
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
            checked={profile?.show_saved_public !== false}
            onChange={(event) => void patch({ show_saved_public: event.target.checked }, 'Privacidad de guardados actualizada.')}
            className="h-5 w-5 accent-neon-purple"
            aria-label="Lista de guardados pública"
          />
        </div>
      </div>
    </div>
  );
}
