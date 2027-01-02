'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { EditorTheme } from './editorTheme';
import {
  DEFAULT_EDITOR_SHORTCUTS,
  EDITOR_SHORTCUT_META,
  type EditorLayoutTemplate,
  type EditorPrefs,
  type EditorShortcutId,
  type EditorSpectrumType,
  type EditorWindowId,
  keyLabel,
  readGameKeys,
  shortcutLabel,
} from '@/lib/editor/editorPrefs';
import { EditorIcon, type EditorIconName } from './EditorIcons';
import { EditorModal, NumberInput, SectionTitle, SegmentedControl, ToggleSwitch } from './EditorUi';
import { getSkinList } from '@/lib/arrowSkins';
import { LANE_COLORS, LANE_GLYPHS } from '@/lib/editor/editorModel';

const WINDOW_META: Array<{ id: EditorWindowId; label: string; description: string; icon: EditorIconName }> = [
  { id: 'preview', label: 'Preview / Lienzo', description: 'Escenario y flechas', icon: 'monitor' },
  { id: 'timeline', label: 'Timeline', description: 'Flechas, eventos y keyframes', icon: 'timeline' },
  { id: 'inspector', label: 'Inspector', description: 'Capas y proyecto', icon: 'sliders' },
  { id: 'tools', label: 'Herramientas', description: 'Barra de herramientas', icon: 'grid' },
];

const TEMPLATE_META: Array<{ id: EditorLayoutTemplate; label: string; description: string; icon: EditorIconName }> = [
  { id: 'completo', label: 'Completo', description: 'Lienzo, timeline, inspector y herramientas', icon: 'layout' },
  { id: 'edicion', label: 'Edición', description: 'Inspector amplio y timeline compacto', icon: 'edit' },
  { id: 'preview-timeline', label: 'Preview + Timeline', description: 'Escenario grande con timeline abajo', icon: 'monitor' },
  { id: 'libre', label: 'Libre', description: 'Mantén tus ventanas donde las dejaste', icon: 'move' },
];

const SPECTRUM_OPTIONS: Array<{ value: EditorSpectrumType; label: string; icon: EditorIconName }> = [
  { value: 'heat', label: 'Calor', icon: 'spectrum' },
  { value: 'wave', label: 'Onda', icon: 'wave' },
  { value: 'bars', label: 'Barras', icon: 'bars' },
];

type Listening =
  | { kind: 'alt'; index: number }
  | { kind: 'shortcut'; id: EditorShortcutId }
  | null;

export default function EditorConfigModal({
  open,
  onClose,
  theme,
  prefs,
  onChange,
  onOpenSkinPicker,
  onApplyTemplate,
  onAutoAdjust,
  windowZoom,
  onWindowZoomChange,
}: {
  open: boolean;
  onClose: () => void;
  theme: EditorTheme;
  prefs: EditorPrefs;
  onChange: (next: EditorPrefs) => void;
  onOpenSkinPicker: () => void;
  onApplyTemplate: (template: EditorLayoutTemplate) => void;
  onAutoAdjust: () => void;
  windowZoom?: number;
  onWindowZoomChange?: (value: number) => void;
}) {
  const [listening, setListening] = useState<Listening>(null);
  const [gameKeys, setGameKeys] = useState<{ mode: string; keys: [string, string, string, string] }>(() => readGameKeys());

  useEffect(() => {
    if (open) {
      setGameKeys(readGameKeys());
      setListening(null);
    }
  }, [open]);

  useEffect(() => {
    if (!listening) return;
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Escape') {
        setListening(null);
        return;
      }
      if (['ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(event.code)) return;
      if (listening.kind === 'alt') {
        const nextKeys = [...prefs.altKeys] as [string, string, string, string];
        nextKeys[listening.index] = event.code;
        onChange({ ...prefs, altKeys: nextKeys, keyMode: 'alt' });
      } else {
        onChange({
          ...prefs,
          shortcuts: {
            ...prefs.shortcuts,
            [listening.id]: {
              code: event.code,
              ...(event.ctrlKey || event.metaKey ? { ctrl: true } : {}),
              ...(event.shiftKey ? { shift: true } : {}),
            },
          },
        });
      }
      setListening(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listening, onChange, prefs]);

  const patch = useCallback((partial: Partial<EditorPrefs>) => {
    onChange({ ...prefs, ...partial });
  }, [onChange, prefs]);

  const toggleWindow = (id: EditorWindowId, value: boolean) => {
    patch({ windowsVisible: { ...prefs.windowsVisible, [id]: value } });
  };

  const currentSkin = getSkinList().find((skin) => skin.id === prefs.previewSkin);

  return (
    <EditorModal
      open={open}
      onClose={() => { setListening(null); onClose(); }}
      title="Configuración del editor"
      eyebrow="RHYTHMOR · Ajustes"
      icon="settings"
      theme={theme}
      maxWidth="max-w-4xl"
      zIndex={430}
    >
      <div className="space-y-4">
        {/* Controles / teclado */}
        <section className={`space-y-3 rounded-2xl border p-3 ${theme.cardSoft}`}>
          <SectionTitle icon="keyboard" title="Teclado del editor" hint="Juego o teclado alternativo" theme={theme} />
          <SegmentedControl
            value={prefs.keyMode}
            onChange={(value) => {
              if (value === 'game') setGameKeys(readGameKeys());
              patch({ keyMode: value });
            }}
            options={[
              { value: 'game', label: 'Teclado del juego', icon: 'gamepad' },
              { value: 'alt', label: 'Teclado alternativo', icon: 'keyboard' },
            ]}
            theme={theme}
          />
          {prefs.keyMode === 'game' ? (
            <div className={`rounded-xl border p-2.5 ${theme.borderSoft}`}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className={`text-[8px] font-black uppercase tracking-widest ${theme.muted}`}>
                  Configuración activa del juego: <span className={theme.accentText}>{gameKeys.mode === 'arrows' ? 'Flechas' : gameKeys.mode === 'wasd' ? 'WASD' : 'Personalizado'}</span>
                </p>
                <button
                  type="button"
                  onClick={() => { setGameKeys(readGameKeys()); onChange({ ...prefs }); }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}
                >
                  <EditorIcon name="refresh" size={10} /> Recargar
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {gameKeys.keys.map((code, lane) => (
                  <div key={lane} className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 ${theme.card}`}>
                    <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: LANE_COLORS[lane] }}>{LANE_GLYPHS[lane]}</span>
                    <kbd className="rounded-lg border border-white/15 bg-black/35 px-2 py-1 text-[9px] font-black text-white">{keyLabel(code)}</kbd>
                  </div>
                ))}
              </div>
              <p className={`mt-2 text-[8px] leading-relaxed ${theme.faint}`}>
                Se usa exactamente el teclado configurado en el juego (Ajustes → Controles). Si quieres un teclado distinto solo para el editor, activa “Teclado alternativo”.
              </p>
            </div>
          ) : (
            <div className={`space-y-2 rounded-xl border p-2.5 ${theme.borderSoft}`}>
              <p className={`text-[8px] font-bold uppercase tracking-widest ${theme.muted}`}>
                Pulsa una tecla para reasignar cada carril (solo afecta al editor, grabación y preview).
              </p>
              <div className="grid grid-cols-4 gap-1.5">
                {prefs.altKeys.map((code, lane) => {
                  const isListening = listening?.kind === 'alt' && listening.index === lane;
                  return (
                    <button
                      key={lane}
                      type="button"
                      onClick={() => setListening({ kind: 'alt', index: lane })}
                      className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2 transition ${
                        isListening ? 'border-cyan-300 bg-cyan-400/15' : `${theme.card} ${theme.cardHover}`
                      }`}
                    >
                      <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: LANE_COLORS[lane] }}>{LANE_GLYPHS[lane]}</span>
                      <kbd className={`rounded-lg border px-2 py-1 text-[9px] font-black ${isListening ? 'border-cyan-300 text-cyan-200' : 'border-white/15 text-white'}`}>
                        {isListening ? '…' : keyLabel(code)}
                      </kbd>
                    </button>
                  );
                })}
              </div>
              <p className={`text-[8px] ${theme.faint}`}>
                {listening?.kind === 'alt' ? 'Presiona la nueva tecla (Esc para cancelar)…' : 'Haz clic en un carril para capturar una tecla.'}
              </p>
            </div>
          )}
        </section>

        {/* Ventanas / plantillas */}
        <section className={`space-y-3 rounded-2xl border p-3 ${theme.cardSoft}`}>
          <SectionTitle
            icon="window"
            title="Ventanas y plantillas"
            hint="Arrastra las ventanas por su cabecera y redimensíonalas desde la esquina"
            theme={theme}
            action={(
              <button type="button" onClick={onAutoAdjust} className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}>
                <EditorIcon name="auto" size={11} /> Autoajustar
              </button>
            )}
          />
          <div>
            <p className={`mb-1.5 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>Plantillas del editor</p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {TEMPLATE_META.map((template) => {
                const active = prefs.template === template.id;
                return (
                  <button
                    key={template.id}
                    type="button"
                    onClick={() => { patch({ template: template.id }); onApplyTemplate(template.id); }}
                    className={`rounded-xl border p-2 text-left transition ${active ? theme.activeChip : `${theme.card} ${theme.cardHover}`}`}
                  >
                    <span className="flex items-center gap-1.5 text-[8px] font-black uppercase tracking-widest">
                      <EditorIcon name={template.icon} size={12} /> {template.label}
                    </span>
                    <span className={`mt-1 block text-[7px] leading-relaxed ${theme.faint}`}>{template.description}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className={`mb-1.5 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>Ventanas visibles</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {WINDOW_META.map((entry) => (
                <ToggleSwitch
                  key={entry.id}
                  checked={prefs.windowsVisible[entry.id]}
                  onChange={(value) => toggleWindow(entry.id, value)}
                  label={entry.label}
                  description={entry.description}
                  icon={entry.icon}
                  theme={theme}
                />
              ))}
            </div>
          </div>
          <ToggleSwitch
            checked={prefs.autoAdjust}
            onChange={(value) => patch({ autoAdjust: value })}
            label="Autoajuste de ventanas"
            description="Mantiene las ventanas dentro del área visible al redimensionar"
            icon="auto"
            theme={theme}
          />
          {onWindowZoomChange && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span className={`text-[8px] font-black uppercase tracking-widest ${theme.muted}`}>Escala de interfaz del área de trabajo</span>
              <div className="w-24">
                <NumberInput value={windowZoom ?? 100} min={85} max={115} step={5} suffix="%" onChange={onWindowZoomChange} theme={theme} precision={0} />
              </div>
            </div>
          )}
        </section>

        {/* Opciones del editor */}
        <section className={`space-y-2.5 rounded-2xl border p-3 ${theme.cardSoft}`}>
          <SectionTitle icon="sliders" title="Opciones del editor" hint="Autoguardado, preview y espectro" theme={theme} />
          <div className="grid gap-1.5 sm:grid-cols-2">
            <ToggleSwitch
              checked={prefs.autosave}
              onChange={(value) => patch({ autosave: value })}
              label="Autoguardado"
              description="Guarda solo 1 segundo después de cada cambio"
              icon="save"
              theme={theme}
            />
            <ToggleSwitch
              checked={prefs.botPreview}
              onChange={(value) => patch({ botPreview: value })}
              label="Bot preview"
              description="Al reproducir pulsa las flechas con precisión; apagado falla"
              icon="gamepad"
              theme={theme}
            />
            <ToggleSwitch
              checked={prefs.showSpectrum}
              onChange={(value) => patch({ showSpectrum: value })}
              label="Espectro en timeline"
              description="Muestra el análisis de audio sobre la línea de tiempo"
              icon="spectrum"
              theme={theme}
            />
            <button
              type="button"
              onClick={onOpenSkinPicker}
              className={`flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition ${theme.cardSoft} ${theme.cardHover}`}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-cyan-300/30 bg-cyan-400/10 text-cyan-200">
                <EditorIcon name="skin" size={13} />
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block truncate text-[9px] font-black uppercase tracking-wider ${theme.text}`}>Flechas preview</span>
                <span className={`block truncate text-[7px] font-bold uppercase tracking-widest ${theme.faint}`}>{currentSkin?.name ?? 'Clásica'} · abrir inventario</span>
              </span>
              <EditorIcon name="chevronRight" size={12} className="shrink-0 opacity-50" />
            </button>
          </div>
          <div>
            <p className={`mb-1.5 text-[7px] font-black uppercase tracking-widest ${theme.faint}`}>Tipo de espectro</p>
            <SegmentedControl
              value={prefs.spectrumType}
              onChange={(value) => patch({ spectrumType: value, showSpectrum: true })}
              options={SPECTRUM_OPTIONS}
              theme={theme}
              size="sm"
            />
          </div>
        </section>

        {/* Cuadrícula y autoalineamiento */}
        <section className={`space-y-2.5 rounded-2xl border p-3 ${theme.cardSoft}`}>
          <SectionTitle icon="grid" title="Cuadrícula y autoalineamiento" hint="Ajuste preciso al mover, escalar y colocar elementos" theme={theme} />
          <div className="grid gap-1.5 sm:grid-cols-2">
            <ToggleSwitch checked={prefs.gridEnabled} onChange={(value) => patch({ gridEnabled: value })} label="Mostrar cuadrícula" description="Dibuja la cuadrícula sobre el lienzo del editor" icon="grid" theme={theme} />
            <ToggleSwitch checked={prefs.snapGrid} onChange={(value) => patch({ snapGrid: value })} label="Ajustar a cuadrícula" description="Imán a las celdas de la cuadrícula (si está visible)" icon="grid" theme={theme} />
            <ToggleSwitch checked={prefs.snapPixel} onChange={(value) => patch({ snapPixel: value })} label="Ajustar a píxel" description="Redondea posiciones y tamaños a píxeles enteros" icon="move" theme={theme} />
            <ToggleSwitch checked={prefs.snapElement} onChange={(value) => patch({ snapElement: value })} label="Ajustar a elementos" description="Alinea bordes y centros con otros elementos cercanos" icon="layers" theme={theme} />
            <ToggleSwitch checked={prefs.snapVector} onChange={(value) => patch({ snapVector: value })} label="Ajustar a vectores" description="Atrae la pluma y el pincel a puntos y nodos vectoriales cercanos" icon="pen" theme={theme} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span className={`text-[8px] font-black uppercase tracking-widest ${theme.muted}`}>Tamaño de cuadrícula</span>
              <div className="w-20"><NumberInput value={prefs.gridSize} min={4} max={240} step={1} suffix="px" precision={0} onChange={(value) => patch({ gridSize: Math.max(4, Math.min(240, value)) })} theme={theme} /></div>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-2.5 py-2">
              <span className={`text-[8px] font-black uppercase tracking-widest ${theme.muted}`}>Umbral de imán</span>
              <div className="w-20"><NumberInput value={prefs.alignThreshold} min={1} max={80} step={1} suffix="px" precision={0} onChange={(value) => patch({ alignThreshold: Math.max(1, Math.min(80, value)) })} theme={theme} /></div>
            </div>
          </div>
        </section>

        {/* Atajos de teclado */}
        <section className={`space-y-2.5 rounded-2xl border p-3 ${theme.cardSoft}`}>
          <SectionTitle
            icon="keyboard"
            title="Atajos de teclado"
            hint="Haz clic en la tecla para cambiarla"
            theme={theme}
            action={(
              <button
                type="button"
                onClick={() => patch({ shortcuts: { ...DEFAULT_EDITOR_SHORTCUTS } })}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[7px] font-black uppercase tracking-widest ${theme.button}`}
              >
                <EditorIcon name="refresh" size={10} /> Restaurar
              </button>
            )}
          />
          <div className="grid gap-1.5 sm:grid-cols-2">
            {EDITOR_SHORTCUT_META.map((meta) => {
              const binding = prefs.shortcuts[meta.id];
              const isListening = listening?.kind === 'shortcut' && listening.id === meta.id;
              return (
                <div key={meta.id} className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 ${theme.card}`}>
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/[0.03] text-white/65">
                    <EditorIcon name={meta.icon as EditorIconName} size={13} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-[8px] font-black uppercase tracking-wider ${theme.text}`}>{meta.label}</p>
                    <p className={`truncate text-[7px] font-medium ${theme.faint}`}>{meta.hint}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setListening({ kind: 'shortcut', id: meta.id })}
                    className={`shrink-0 rounded-lg border px-2 py-1 text-[8px] font-black tabular-nums transition ${
                      isListening ? 'border-cyan-300 bg-cyan-400/15 text-cyan-200' : `${theme.button}`
                    }`}
                    title="Cambiar atajo"
                  >
                    {isListening ? 'Presiona…' : shortcutLabel(binding)}
                  </button>
                </div>
              );
            })}
          </div>
          <p className={`text-[8px] ${theme.faint}`}>
            {listening?.kind === 'shortcut'
              ? 'Presiona la combinación de teclas (Esc para cancelar)…'
              : 'Los atajos aquí configurados se aplican al editor. Los tips se movieron desde Proyecto a esta configuración.'}
          </p>
        </section>
      </div>
    </EditorModal>
  );
}
