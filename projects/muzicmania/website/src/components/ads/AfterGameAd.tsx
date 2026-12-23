'use client';

/**
 * AfterGameAd — dispara el anuncio INTRUSIVO TEMPORAL OPCIONAL al terminar una
 * partida de MuzicMania. Se monta en la fase de resultados.
 *
 * Política (AD_SYSTEM):
 *   - NUNCA hay recompensas que modifiquen el resultado del gameplay. El
 *     anuncio tras ganar/perder es intrusivo temporal con opción de cierre (X),
 *     sin espera ni recompensa. El sistema de recompensas (reward) existe en
 *     @ciszu/ui para un futuro, pero NO se aplica a este evento.
 *   - El anuncio tras la partida usa el MISMO pool creativo que los anuncios de
 *     esquina (marcas de Ciszu Network: cuenta CISZU ID, CiszuBot, Ciszuko
 *     Antony, Ciszugamens + huecos de terceros). NUNCA un anuncio de la propia
 *     web tipo "¿disfrutaste la partida?" (no auto-propagar).
 *   - Usuarios REGISTRADOS (sesión CISZU ID en MuzicMania): no ven anuncios
 *     tras la partida. Los invitados sí, y en ellos se mantiene el CTA
 *     "Regístrate y ve menos anuncios" del modal.
 *
 * Retry: el `trigger('intrusive', 'game_end')` puede fallar si el periodo de
 * gracia (10s al entrar) o el cooldown lo bloquean al inicio. Se reintenta
 * cada 700ms hasta ~15s (por encima de la gracia de 10s) para que el anuncio
 * SIEMPRE aparezca tras la partida (en invitados).
 */
import { useEffect, useRef } from 'react';
import { useAds } from '@ciszu/ui';

export default function AfterGameAd() {
  const { trigger, authenticated, launcher } = useAds();
  const shownRef = useRef(false);

  useEffect(() => {
    // Registrados o launcher: sin anuncios tras la partida.
    if (authenticated || launcher) return;
    const attempts = window.setInterval(() => {
      if (shownRef.current) {
        window.clearInterval(attempts);
        return;
      }
      const ad = trigger('intrusive', 'game_end');
      if (ad) {
        shownRef.current = true;
        window.clearInterval(attempts);
      }
    }, 700);
    const stop = window.setTimeout(() => window.clearInterval(attempts), 15000);
    return () => { window.clearInterval(attempts); window.clearTimeout(stop); };
  }, [trigger, authenticated, launcher]);

  return null;
}