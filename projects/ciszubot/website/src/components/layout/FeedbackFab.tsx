/**
 * FeedbackFab — botón flotante "Reportar un problema" (widget Sentry).
 *
 * - CSS 100% autocontenido (inline styles, prefijo fb-): NO depende del scanner
 *   de Tailwind de las apps (lección v3 PDWA).
 * - Esquina INFERIOR-IZQUIERDA, justo DEBAJO del botón PDWA (PDWA: left:16
 *   bottom:16 → este: left:16 bottom:62).
 * - Fab circular; en hover expande el texto "Reportar un problema".
 * - ✕ propia: guarda "ciszu-feedback-dismissed" en localStorage → no vuelve a
 *   salir; aviso al cerrar (mini-panel inline) recordando Descargas/Feedback.
 * - Al pulsar → abre el widget de Sentry (Sentry.getFeedback()?.createForm()).
 */
'use client';

import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { useFabStack, useFabRestore, FabDismissHint } from '@ciszu/ui';
import { getDict, readCookieLang, type Dict } from '@/lib/i18n';

interface FeedbackFabProps {
  storageKey?: string;
  accent?: string;
  accentAlt?: string;
}

const DEFAULT_ACCENT = '#22d3ee';
const DEFAULT_ACCENT_ALT = '#a78bfa';

const openFeedback = async () => {
  try {
    // Import dinámico: garantiza que el SDK esté cargado/initializado antes de
    // pedir el formulario (con el import estático `getFeedback()` podía no
    // existir todavía y el botón no hacía nada — paridad con MuzicMania).
    const mod = await import('@sentry/nextjs');
    const feedback = mod.getFeedback?.();
    const form = (await feedback?.createForm?.()) as
      | { appendToDom?: () => void; open?: () => void }
      | undefined;
    if (form) {
      // API v10: createForm → appendToDom → open. SIN appendToDom el diálogo
      // se crea pero NUNCA se inserta en el DOM (el click "no hacía nada").
      form.appendToDom?.();
      form.open?.();
      return;
    }
    // Fallback: si Sentry no está disponible (bloqueado, init fallido), abrir
    // la página interna de feedback para que el botón SIEMPRE haga algo.
    console.error('[feedback] getFeedback/createForm no disponible', { hasFeedback: !!feedback });
    window.location.href = '/feedback';
  } catch (err) {
    console.error('[feedback] error al abrir el panel:', err);
    window.location.href = '/feedback';
  }
};

export default function FeedbackFab({
  storageKey = 'ciszu-feedback-dismissed',
  accent = DEFAULT_ACCENT,
  accentAlt = DEFAULT_ACCENT_ALT,
}: FeedbackFabProps) {
  const [dismissed, setDismissed] = useState(false);
  const [dismissHint, setDismissHint] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [dict, setDict] = useState<Dict>(() => getDict('es-latam'));

  useEffect(() => {
    setDict(getDict(readCookieLang()));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (localStorage.getItem(storageKey) === '1') setDismissed(true);
    } catch {
      /* storage no disponible */
    }
  }, [storageKey]);

  const handleDismiss = () => {
    setDismissed(true);
    setDismissHint(true);
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      /* noop */
    }
  };

  const handleClick = useCallback(() => {
    void openFeedback();
  }, []);

  const stackBottom = useFabStack('feedback', !dismissed ? { order: 1, height: 36 } : null);
  useFabRestore(
    () => {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        /* noop */
      }
      setDismissed(false);
      setDismissHint(false);
    },
    [storageKey]
  );

  if (dismissed && !dismissHint) return null;

  const vars = {
    '--fb-accent': accent,
    '--fb-accent-alt': accentAlt,
  } as CSSProperties;

  return (
    <div data-ciszu-float="feedback" style={{ ...vars, ...containerStyle, bottom: `calc(${stackBottom}px + env(safe-area-inset-bottom, 0px))` }} data-fb-host="true">
      {dismissed && dismissHint && (
        <FabDismissHint
          slotId="feedback"
          accent={accent}
          title={dict.feedbackFab.dismissedTitle}
          message={dict.feedbackFab.dismissedHint}
          href="/feedback"
          linkLabel={dict.feedbackFab.reactivate}
          onReactivate={() => {
            try {
              localStorage.removeItem(storageKey);
            } catch {
              /* noop */
            }
            setDismissed(false);
            setDismissHint(false);
          }}
          onClose={() => setDismissHint(false)}
        />
      )}

      {!dismissed && (
        <div style={fabRowStyle}>
          <button
            type="button"
            onClick={handleClick}
            aria-label={dict.feedbackFab.report}
            onMouseEnter={() => setExpanded(true)}
            onMouseLeave={() => setExpanded(false)}
            onFocus={() => setExpanded(true)}
            onBlur={() => setExpanded(false)}
            style={expanded ? { ...fabStyle, ...fabExpandedStyle } : fabStyle}
          >
            <span style={fabIconWrapStyle}>
              {!expanded && <span style={fabGlowStyle} />}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="var(--fb-accent)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={fabIconStyle}
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M12 7v5" />
                <path d="M12 16.2v.1" />
              </svg>
            </span>
            <span
              style={{
                ...fabTextStyle,
                ...(expanded
                  ? { opacity: 1, transform: 'translateX(0)' }
                  : { opacity: 0, transform: 'translateX(-8px)', pointerEvents: 'none' }),
              }}
            >
              {dict.feedbackFab.report}
            </span>
          </button>

          <button
            type="button"
            aria-label={dict.feedbackFab.dontShow}
            onClick={handleDismiss}
            style={dismissStyle}
            title={dict.feedbackFab.dontShow}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * CSS autocontenido (no depende del scanner de Tailwind de las apps) *
 * ------------------------------------------------------------------ */

const containerStyle: CSSProperties = {
  position: 'fixed',
  left: 16,
  bottom: 62,
  zIndex: 49,
  fontFamily: 'inherit',
  transition: 'bottom 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
};

const fabRowStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 6,
};

const fabStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  height: 36,
  borderRadius: 999,
  borderWidth: 1,
  borderStyle: 'solid',
  borderColor: 'var(--ui-panel-border, var(--border, rgba(255,255,255,0.16)))',
  background: 'var(--ui-panel, rgba(9,9,14,0.35))',
  color: 'var(--ink, #fff)',
  cursor: 'pointer',
  overflow: 'hidden',
  width: 36,
  padding: 0,
  backdropFilter: 'blur(20px) saturate(150%)',
  WebkitBackdropFilter: 'blur(20px) saturate(150%)',
  boxShadow: '0 0 10px rgba(0,0,0,0.4)',
  transition: 'width 0.5s cubic-bezier(0.22,1,0.36,1), border-color 0.3s, box-shadow 0.3s',
};

const fabExpandedStyle: CSSProperties = {
  width: 176,
  borderColor: 'var(--fb-accent)',
  boxShadow: '0 0 18px var(--fb-accent)',
};

const fabIconWrapStyle: CSSProperties = {
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 36,
  height: 36,
  flexShrink: 0,
};

const fabGlowStyle: CSSProperties = {
  position: 'absolute',
  inset: 8,
  borderRadius: 999,
  opacity: 0.3,
  background: 'var(--fb-accent)',
  filter: 'blur(6px)',
  transition: 'opacity 0.5s',
};

const fabIconStyle: CSSProperties = {
  position: 'relative',
  width: 16,
  height: 16,
  transition: 'transform 0.5s ease-out',
};

const fabTextStyle: CSSProperties = {
  whiteSpace: 'nowrap',
  paddingRight: 12,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.02em',
  color: 'var(--fb-accent)',
  transition: 'opacity 0.5s cubic-bezier(0.22,1,0.36,1), transform 0.5s cubic-bezier(0.22,1,0.36,1)',
};

const dismissStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 20,
  height: 20,
  flexShrink: 0,
  borderRadius: 999,
  border: '1px var(--ui-panel-border, var(--border, rgba(255,255,255,0.15))) solid',
  background: 'var(--ui-panel, rgba(9,9,14,0.35))',
  color: 'var(--ink-muted, var(--muted, #a1a1aa))',
  fontSize: 10,
  cursor: 'pointer',
  backdropFilter: 'blur(20px) saturate(150%)',
  WebkitBackdropFilter: 'blur(20px) saturate(150%)',
  boxShadow: '0 0 8px rgba(0,0,0,0.4)',
  transition: 'transform 0.3s ease-out, border-color 0.2s, color 0.2s',
};