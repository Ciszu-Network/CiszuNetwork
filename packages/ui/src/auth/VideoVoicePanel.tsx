'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useSmartSave, SmartSaveDock } from '../smartSave/SmartSave';

/**
 * "Video y voz" (MuzicMania): volumen de música y efectos sincronizados con la
 * cuenta (profiles.settings_controls.video_voice) y con el juego (los mismos
 * valores de localStorage que usa el store del juego: audio_music_vol/audio_sfx_vol).
 */

interface AuthLike {
  auth: { getSession(): Promise<{ data: { session: { access_token: string } | null } }> };
}

const MUSIC_KEY = 'audio_music_vol';
const SFX_KEY = 'audio_sfx_vol';

interface VideoVoiceDraft {
  musicVol: number;
  sfxVol: number;
}

export function VideoVoicePanel({ supabase, apiBase = '/api/auth/2fa' }: { supabase: AuthLike; apiBase?: string }) {
  const base = apiBase.replace(/\/2fa$/, '');
  const [loaded, setLoaded] = useState(false);
  const [musicVol, setMusicVol] = useState(100);
  const [sfxVol, setSfxVol] = useState(100);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) return;
        const res = await fetch(`${base}/account/audio`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
        const json = (await res.json()) as { prefs?: { musicVol?: number; sfxVol?: number } };
        if (!alive) return;
        if (json.prefs) {
          const m = json.prefs.musicVol ?? 100;
          const s = json.prefs.sfxVol ?? 100;
          setMusicVol(m);
          setSfxVol(s);
          // Sincroniza el juego con la cuenta al abrir esta pantalla.
          try {
            window.localStorage.setItem(MUSIC_KEY, String(m));
            window.localStorage.setItem(SFX_KEY, String(s));
          } catch { /* almacenamiento no disponible */ }
        }
      } catch { /* sin sesión o red */ } finally {
        if (alive) setLoaded(true);
      }
    })();
    return () => { alive = false; };
  }, [base, supabase]);

  const initialDraft = useMemo<VideoVoiceDraft>(() => ({ musicVol, sfxVol }), [musicVol, sfxVol]);

  const smartSave = useSmartSave<VideoVoiceDraft>({
    initial: initialDraft,
    resetToken: loaded ? '1' : '0',
    storageKey: 'ciszu-video-voice',
    autoSaveDefault: true,
    guardLabel: 'Video y voz',
    save: async (draft) => {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      const res = await fetch(`${base}/account/audio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token ?? ''}` },
        body: JSON.stringify({ musicVol: draft.musicVol, sfxVol: draft.sfxVol }),
      });
      const json = (await res.json()) as { success?: boolean; error?: string };
      if (!res.ok || !json.success) throw new Error(json.error ?? 'No se pudo guardar.');
    },
    onSaved: async (draft) => {
      try {
        window.localStorage.setItem(MUSIC_KEY, String(draft.musicVol));
        window.localStorage.setItem(SFX_KEY, String(draft.sfxVol));
      } catch { /* almacenamiento no disponible */ }
      setMsg('Guardado. Se aplica en tu próxima partida.');
    },
  });

  const draft = smartSave.value;

  return (
    <div className="space-y-4">
      <label className="block">
        <span className="mb-1 flex items-center justify-between text-xs font-bold text-ink">
          Volumen de música <span className="text-muted">{draft.musicVol}%</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={draft.musicVol}
          onChange={(e) => smartSave.update({ musicVol: Number(e.target.value) })}
          className="w-full accent-[#22d3ee]"
        />
      </label>
      <label className="block">
        <span className="mb-1 flex items-center justify-between text-xs font-bold text-ink">
          Volumen de efectos (notas y golpes) <span className="text-muted">{draft.sfxVol}%</span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={draft.sfxVol}
          onChange={(e) => smartSave.update({ sfxVol: Number(e.target.value) })}
          className="w-full accent-[#22d3ee]"
        />
      </label>
      <p className="text-[10px] text-muted">
        Los cambios se confirman con la barra de guardado inteligente (autoguardado, deshacer/rehacer y cancelar).
      </p>
      {msg && <p className="text-[11px] font-bold text-muted">{msg}</p>}
      <SmartSaveDock state={smartSave} label="Video y voz" />
    </div>
  );
}

export default VideoVoicePanel;
