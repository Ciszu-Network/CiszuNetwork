'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useToastOptional } from '@ciszu/ui';
import { useAppStore } from '@/store/useAppStore';
import {
  DEFAULT_EDITOR_PREFS,
  DEFAULT_EDITOR_SHORTCUTS,
  loadEditorPrefs,
  saveEditorPrefs,
  type EditorLayoutTemplate,
  type EditorPrefs,
} from '@/lib/editor/editorPrefs';
import { editorTheme } from './editorTheme';
import EditorConfigModal from './EditorConfigModal';

function initialEditorPrefs(): EditorPrefs {
  return {
    ...DEFAULT_EDITOR_PREFS,
    altKeys: [...DEFAULT_EDITOR_PREFS.altKeys] as EditorPrefs['altKeys'],
    windowsVisible: { ...DEFAULT_EDITOR_PREFS.windowsVisible },
    shortcuts: { ...DEFAULT_EDITOR_SHORTCUTS },
  };
}

/**
 * Acceso rápido a la configuración de Rhythmor desde la biblioteca de
 * Melodevyls y desde las opciones del juego. Comparte las mismas preferencias
 * locales (`editorPrefs`) que usa el editor.
 */
export default function RhythmorConfigModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const darkMode = useAppStore((state: { darkMode: boolean }) => state.darkMode);
  const theme = useMemo(() => editorTheme(darkMode), [darkMode]);
  const toastCtx = useToastOptional();
  const [prefs, setPrefs] = useState<EditorPrefs>(initialEditorPrefs);

  useEffect(() => {
    if (!open) return;
    setPrefs(loadEditorPrefs());
  }, [open]);

  const persist = useCallback((next: EditorPrefs) => {
    setPrefs(next);
    try {
      saveEditorPrefs(next);
    } catch {
      /* almacenamiento no disponible */
    }
  }, []);

  const handleApplyTemplate = useCallback((template: EditorLayoutTemplate) => {
    setPrefs((prev) => {
      const next: EditorPrefs = { ...prev, template };
      try {
        saveEditorPrefs(next);
      } catch {
        /* almacenamiento no disponible */
      }
      return next;
    });
  }, []);

  const handleAutoAdjust = useCallback(() => {
    setPrefs((prev) => {
      if (prev.autoAdjust) return prev;
      const next: EditorPrefs = { ...prev, autoAdjust: true };
      try {
        saveEditorPrefs(next);
      } catch {
        /* almacenamiento no disponible */
      }
      return next;
    });
  }, []);

  return (
    <EditorConfigModal
      open={open}
      onClose={onClose}
      theme={theme}
      prefs={prefs}
      onChange={persist}
      onOpenSkinPicker={() =>
        toastCtx?.toast('Abre un Melodevyl en el editor para elegir la skin de flechas de la vista previa.', 'info')
      }
      onApplyTemplate={handleApplyTemplate}
      onAutoAdjust={handleAutoAdjust}
    />
  );
}
