let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!audioCtx) audioCtx = new Ctor();
    if (audioCtx.state === 'suspended') void audioCtx.resume().catch(() => undefined);
    return audioCtx;
  } catch {
    return null;
  }
}

/**
 * Chime breve sintetizado con Web Audio (sin assets externos) para mensajes y
 * notificaciones. No lanza si el navegador bloquea el audio.
 */
export function playUiChime(kind: 'message' | 'notification' | 'sent' = 'message', volume = 0.12) {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const tones = kind === 'sent' ? [660] : kind === 'notification' ? [880, 1174.66] : [987.77, 1318.51];
    tones.forEach((frequency, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, now + index * 0.12);
      gain.gain.setValueAtTime(0.0001, now + index * 0.12);
      gain.gain.exponentialRampToValueAtTime(volume, now + index * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.12 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.12);
      osc.stop(now + index * 0.12 + 0.32);
    });
  } catch {
    /* autoplay restringido */
  }
}

export function isUiSoundEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem('muzic-sound-enabled') !== '0';
  } catch {
    return true;
  }
}

export function setUiSoundEnabled(enabled: boolean) {
  try {
    window.localStorage.setItem('muzic-sound-enabled', enabled ? '1' : '0');
  } catch {
    /* storage no disponible */
  }
}
