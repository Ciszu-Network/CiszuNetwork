import type { KeyboardEvent as ReactKeyboardEvent } from 'react';

/**
 * Preferencias locales del editor de MuzicMania (RHYTHMOR).
 * Todo se guarda en localStorage; nunca se envían secretos ni datos sensibles.
 */

export type EditorSpectrumType = 'heat' | 'wave' | 'bars';
export type EditorWindowId = 'preview' | 'timeline' | 'inspector' | 'tools';
export type EditorLayoutTemplate = 'completo' | 'edicion' | 'preview-timeline' | 'libre';
export type EditorKeyMode = 'game' | 'alt';
export type EditorShortcutId =
  | 'play'
  | 'save'
  | 'undo'
  | 'redo'
  | 'delete'
  | 'select'
  | 'zoom'
  | 'hand'
  | 'tap'
  | 'hold'
  | 'mine'
  | 'keyframe';

export interface EditorShortcutBinding {
  code: string;
  ctrl?: boolean;
  shift?: boolean;
}

export interface EditorPrefs {
  keyMode: EditorKeyMode;
  altKeys: [string, string, string, string];
  autosave: boolean;
  botPreview: boolean;
  previewSkin: string;
  spectrumType: EditorSpectrumType;
  showSpectrum: boolean;
  windowsVisible: Record<EditorWindowId, boolean>;
  template: EditorLayoutTemplate;
  shortcuts: Record<EditorShortcutId, EditorShortcutBinding>;
  autoAdjust: boolean;
  gridEnabled: boolean;
  gridSize: number;
  snapPixel: boolean;
  snapElement: boolean;
  snapVector: boolean;
  snapGrid: boolean;
  alignThreshold: number;
}

export const EDITOR_PREFS_KEY = 'muzic_editor_prefs_v1';
export const GAME_INPUT_MODE_KEY = 'input_mode';
export const GAME_CUSTOM_KEYS_KEY = 'custom_keys';

export const ALT_KEYS_DEFAULT: [string, string, string, string] = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
export const GAME_ARROW_KEYS: [string, string, string, string] = ['ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'];
export const GAME_WASD_KEYS: [string, string, string, string] = ['KeyA', 'KeyS', 'KeyW', 'KeyD'];

export const DEFAULT_EDITOR_SHORTCUTS: Record<EditorShortcutId, EditorShortcutBinding> = {
  play: { code: 'Space' },
  save: { code: 'KeyS', ctrl: true },
  undo: { code: 'KeyZ', ctrl: true },
  redo: { code: 'KeyY', ctrl: true },
  delete: { code: 'Delete' },
  select: { code: 'KeyV' },
  zoom: { code: 'KeyZ' },
  hand: { code: 'KeyH' },
  tap: { code: 'Digit1' },
  hold: { code: 'Digit2' },
  mine: { code: 'Digit3' },
  keyframe: { code: 'KeyK' },
};

export const EDITOR_SHORTCUT_META: Array<{ id: EditorShortcutId; label: string; hint: string; icon: string }> = [
  { id: 'play', label: 'Reproducir / pausar', hint: 'Controla el audio del editor', icon: 'play' },
  { id: 'save', label: 'Guardar en la nube', hint: 'Guarda el proyecto actual', icon: 'save' },
  { id: 'undo', label: 'Deshacer', hint: 'Retrocede un cambio', icon: 'undo' },
  { id: 'redo', label: 'Rehacer', hint: 'Reaplica el último cambio deshecho', icon: 'redo' },
  { id: 'delete', label: 'Eliminar selección', hint: 'Borra nota, evento, capa o keyframe', icon: 'trash' },
  { id: 'select', label: 'Herramienta seleccionar', hint: 'Mueve capas y selecciona', icon: 'cursor' },
  { id: 'zoom', label: 'Herramienta lupa', hint: 'Acerca y aleja el lienzo', icon: 'zoom' },
  { id: 'hand', label: 'Herramienta mano', hint: 'Arrastra para mover el lienzo', icon: 'hand' },
  { id: 'tap', label: 'Pincel TAP', hint: 'Coloca notas normales', icon: 'arrow' },
  { id: 'hold', label: 'Pincel HOLD', hint: 'Coloca notas mantenidas', icon: 'hold' },
  { id: 'mine', label: 'Pincel MINE', hint: 'Coloca minas', icon: 'mine' },
  { id: 'keyframe', label: 'Keyframe en el playhead', hint: 'Añade un keyframe al elemento seleccionado', icon: 'keyframe' },
];

export const DEFAULT_EDITOR_PREFS: EditorPrefs = {
  keyMode: 'game',
  altKeys: ALT_KEYS_DEFAULT,
  autosave: true,
  botPreview: true,
  previewSkin: 'default',
  spectrumType: 'heat',
  showSpectrum: false,
  windowsVisible: { preview: true, timeline: true, inspector: true, tools: true },
  template: 'completo',
  shortcuts: DEFAULT_EDITOR_SHORTCUTS,
  autoAdjust: true,
  gridEnabled: false,
  gridSize: 40,
  snapPixel: true,
  snapElement: true,
  snapVector: true,
  snapGrid: true,
  alignThreshold: 10,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function normalizeKeys(value: unknown): [string, string, string, string] | null {
  if (!Array.isArray(value) || value.length !== 4) return null;
  if (!value.every((item) => typeof item === 'string' && item.length > 0 && item.length < 40)) return null;
  return [value[0], value[1], value[2], value[3]];
}

export function loadEditorPrefs(): EditorPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_EDITOR_PREFS, shortcuts: { ...DEFAULT_EDITOR_SHORTCUTS } };
  try {
    const raw = window.localStorage.getItem(EDITOR_PREFS_KEY);
    if (!raw) return { ...DEFAULT_EDITOR_PREFS, shortcuts: { ...DEFAULT_EDITOR_SHORTCUTS } };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const windows = isRecord(parsed.windowsVisible) ? parsed.windowsVisible : {};
    const shortcutsRaw = isRecord(parsed.shortcuts) ? parsed.shortcuts : {};
    const shortcuts = { ...DEFAULT_EDITOR_SHORTCUTS };
    for (const id of Object.keys(DEFAULT_EDITOR_SHORTCUTS) as EditorShortcutId[]) {
      const entry = shortcutsRaw[id];
      if (isRecord(entry) && typeof entry.code === 'string' && entry.code.length > 0 && entry.code.length < 40) {
        shortcuts[id] = {
          code: entry.code,
          ...(entry.ctrl === true ? { ctrl: true } : {}),
          ...(entry.shift === true ? { shift: true } : {}),
        };
      }
    }
    const altKeys = normalizeKeys(parsed.altKeys) ?? ALT_KEYS_DEFAULT;
    const previewSkin = typeof parsed.previewSkin === 'string' && parsed.previewSkin ? parsed.previewSkin.slice(0, 60) : 'default';
    const spectrumType: EditorSpectrumType = parsed.spectrumType === 'wave' || parsed.spectrumType === 'bars' || parsed.spectrumType === 'heat'
      ? parsed.spectrumType
      : 'heat';
    const template: EditorLayoutTemplate = parsed.template === 'edicion' || parsed.template === 'preview-timeline' || parsed.template === 'libre'
      ? parsed.template
      : 'completo';
    return {
      keyMode: parsed.keyMode === 'alt' ? 'alt' : 'game',
      altKeys,
      autosave: parsed.autosave !== false,
      botPreview: parsed.botPreview !== false,
      previewSkin,
      spectrumType,
      showSpectrum: parsed.showSpectrum === true,
      windowsVisible: {
        preview: windows.preview !== false,
        timeline: windows.timeline !== false,
        inspector: windows.inspector !== false,
        tools: windows.tools !== false,
      },
      template,
      shortcuts,
      autoAdjust: parsed.autoAdjust !== false,
      gridEnabled: parsed.gridEnabled === true,
      gridSize: Number.isFinite(Number(parsed.gridSize)) ? Math.max(4, Math.min(240, Number(parsed.gridSize))) : 40,
      snapPixel: parsed.snapPixel !== false,
      snapElement: parsed.snapElement !== false,
      snapVector: parsed.snapVector !== false,
      snapGrid: parsed.snapGrid !== false,
      alignThreshold: Number.isFinite(Number(parsed.alignThreshold)) ? Math.max(1, Math.min(80, Number(parsed.alignThreshold))) : 10,
    };
  } catch {
    return { ...DEFAULT_EDITOR_PREFS, shortcuts: { ...DEFAULT_EDITOR_SHORTCUTS } };
  }
}

export function saveEditorPrefs(prefs: EditorPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EDITOR_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* almacenamiento no disponible */
  }
}

/** Lee la configuración de teclado activa del juego (play/page.tsx). */
export function readGameKeys(): { mode: string; keys: [string, string, string, string] } {
  if (typeof window === 'undefined') return { mode: 'arrows', keys: GAME_ARROW_KEYS };
  try {
    const mode = window.localStorage.getItem(GAME_INPUT_MODE_KEY) || 'arrows';
    if (mode === 'arrows') return { mode, keys: GAME_ARROW_KEYS };
    if (mode === 'wasd') return { mode, keys: GAME_WASD_KEYS };
    const raw = window.localStorage.getItem(GAME_CUSTOM_KEYS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const keys = normalizeKeys(parsed);
      if (keys) return { mode: mode === 'custom' ? 'custom' : 'custom', keys };
    }
    return { mode: 'wasd', keys: GAME_WASD_KEYS };
  } catch {
    return { mode: 'arrows', keys: GAME_ARROW_KEYS };
  }
}

export function resolveEditorKeys(prefs: EditorPrefs): [string, string, string, string] {
  if (prefs.keyMode === 'alt') return prefs.altKeys;
  return readGameKeys().keys;
}

export function editorKeyMap(prefs: EditorPrefs): Record<string, number> {
  const keys = resolveEditorKeys(prefs);
  const map: Record<string, number> = {};
  keys.forEach((code, lane) => {
    if (code) map[code] = lane;
  });
  return map;
}

export function keyLabel(code: string): string {
  if (!code) return '—';
  if (code === 'ArrowLeft') return '←';
  if (code === 'ArrowDown') return '↓';
  if (code === 'ArrowUp') return '↑';
  if (code === 'ArrowRight') return '→';
  if (code === 'Space') return 'Espacio';
  if (code === 'Escape') return 'Esc';
  if (code === 'Delete') return 'Supr';
  if (code === 'Backspace') return 'Retroceso';
  if (code === 'Enter') return 'Enter';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'Shift';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'Ctrl';
  if (code === 'AltLeft' || code === 'AltRight') return 'Alt';
  if (code === 'Tab') return 'Tab';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code.replace(/^Arrow/, '');
}

export function shortcutLabel(binding: EditorShortcutBinding): string {
  const parts: string[] = [];
  if (binding.ctrl) parts.push('Ctrl');
  if (binding.shift) parts.push('Shift');
  parts.push(keyLabel(binding.code));
  return parts.join(' + ');
}

export function matchesShortcut(event: KeyboardEvent | ReactKeyboardEvent, binding: EditorShortcutBinding): boolean {
  if (event.code !== binding.code) return false;
  const mod = event.ctrlKey || event.metaKey;
  if (Boolean(binding.ctrl) !== mod) return false;
  if (Boolean(binding.shift) !== event.shiftKey) return false;
  if (!binding.ctrl && (event.altKey || mod)) return false;
  return true;
}
