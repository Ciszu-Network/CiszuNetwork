import { z } from 'zod';
import { scanEditorContent, type PolicyScanResult } from '@/lib/contentPolicy';
import { isForbiddenUrl } from '@/lib/automod';
import type { ChartData, EditorElement, LevelEvent } from '@/types/level';

export const noteTriggerSchema = z.object({
  type: z.enum([
    'pulse', 'bounce', 'flash', 'particle_effect', 'shader', 'camera_shake', 'camera_zoom',
    'character_change', 'background_change', 'sound', 'combo_bonus',
  ]),
  data: z.union([z.string().trim().max(160), z.number().finite().min(-100000).max(100000)]).optional(),
  intensity: z.number().min(0).max(4).optional(),
  duration: z.number().min(0).max(30).optional(),
  target: z.string().trim().max(60).optional(),
  fadeIn: z.number().min(0).max(10).optional(),
  fadeOut: z.number().min(0).max(10).optional(),
});

export const noteSchema = z.object({
  time: z.number().min(0).max(3600),
  lane: z.number().int().min(0).max(3),
  type: z.enum(['tap', 'hold', 'mine']),
  endTime: z.number().min(0).max(3600).optional(),
  hitEvents: z.array(noteTriggerSchema).max(8).optional(),
  missEvents: z.array(noteTriggerSchema).max(8).optional(),
  skin: z.string().trim().max(40).optional(),
});

const safeColor = z.string().trim().max(40).regex(/^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\)|[a-zA-Z]{3,20})$/);
const easingSchema = z.enum(['linear', 'ease_in', 'ease_out', 'ease_in_out', 'bounce', 'elastic']);

const eventSchema = z.object({
  id: z.string().trim().min(1).max(64).optional(),
  time: z.number().min(0).max(3600),
  type: z.enum([
    'scene_change', 'background_change', 'note_skin_change', 'bpm_change', 'shader', 'bump', 'pulse', 'bounce',
    'camera_shake', 'camera_zoom', 'character_change', 'speed_change', 'track_speed_change', 'volume_change', 'particle_effect', 'flash',
  ]),
  data: z.union([z.string().trim().max(300), z.number().finite().min(-100000).max(100000)]),
  duration: z.number().min(0).max(60).optional(),
  easing: easingSchema.optional(),
  lane: z.number().int().min(0).max(3).optional(),
  label: z.string().trim().max(120).optional(),
  color: safeColor.optional(),
  target: z.enum(['all', 'background', 'arrows']).optional(),
  fadeIn: z.number().min(0).max(10).optional(),
  fadeOut: z.number().min(0).max(10).optional(),
});

const keyframeSchema = z.object({
  time: z.number().min(0).max(3600),
  x: z.number().min(-5000).max(5000).optional(),
  y: z.number().min(-5000).max(5000).optional(),
  scale: z.number().min(0.05).max(20).optional(),
  rotation: z.number().min(-3600).max(3600).optional(),
  opacity: z.number().min(0).max(1).optional(),
  color: safeColor.optional(),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
  easing: easingSchema.optional(),
});

const speedKeyframeSchema = z.object({
  time: z.number().min(0).max(3600),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
  easing: easingSchema.optional(),
});

const safeImageUrl = z.string().trim().max(500).refine((value) => {
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !isForbiddenUrl(value);
  } catch {
    return false;
  }
}, 'invalid_image_url');

const elementSchema = z.object({
  id: z.string().trim().min(1).max(64),
  name: z.string().trim().max(80),
  kind: z.enum(['rect', 'circle', 'triangle', 'diamond', 'star', 'ring', 'text', 'title', 'image', 'arrow']),
  x: z.number().min(-5000).max(5000),
  y: z.number().min(-5000).max(5000),
  width: z.number().min(1).max(3000),
  height: z.number().min(1).max(3000),
  rotation: z.number().min(-3600).max(3600),
  scale: z.number().min(0.05).max(20),
  opacity: z.number().min(0).max(1),
  color: safeColor,
  stroke: safeColor.optional(),
  text: z.string().max(160).optional(),
  fontSize: z.number().min(6).max(300).optional(),
  imageUrl: safeImageUrl.optional(),
  zIndex: z.number().int().min(-1000).max(1000),
  visible: z.boolean(),
  locked: z.boolean().optional(),
  startTime: z.number().min(0).max(3600),
  endTime: z.number().min(0).max(3600),
  keyframes: z.array(keyframeSchema).max(120),
});

const recordingSchema = z.object({
  id: z.string().trim().min(1).max(80),
  label: z.string().trim().max(80),
  start: z.number().min(0).max(3600),
  end: z.number().min(0).max(3600),
  createdAt: z.string().max(40),
  notes: z.array(noteSchema).max(5000),
});

const metaSchema = z.object({
  complexity: z.enum(['easy', 'normal', 'hard', 'expert']).optional(),
  difficultyRating: z.number().min(0).max(20).optional(),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
  safeForWork: z.boolean().optional(),
  tags: z.array(z.string().trim().min(1).max(30)).max(12).optional(),
  editorVersion: z.string().trim().max(20).optional(),
  snapBeats: z.number().min(0.0625).max(8).optional(),
  artistLocked: z.boolean().optional(),
  backgroundUrl: z.string().trim().max(500).optional(),
  endDelaySec: z.number().min(1).max(8).optional(),
  recordings: z.array(recordingSchema).max(24).optional(),
});

const chartVariantSchema = z.object({
  offset: z.number().min(-30).max(30).optional(),
  notes: z.array(noteSchema).max(5000),
  events: z.array(eventSchema).max(1000).optional(),
  elements: z.array(elementSchema).max(200).optional(),
  speed: z.number().min(0.25).max(3).optional(),
  trackSpeed: z.number().min(0.5).max(2).optional(),
});

export const chartSchema = z.object({
  formatVersion: z.string().max(12).optional(),
  offset: z.number().min(-30).max(30).optional(),
  notes: z.array(noteSchema).max(5000),
  events: z.array(eventSchema).max(1000).optional(),
  elements: z.array(elementSchema).max(200).optional(),
  variants: z.record(z.enum(['easy', 'normal', 'hard', 'expert']), chartVariantSchema).optional(),
  speedKeyframes: z.array(speedKeyframeSchema).max(200).optional(),
  meta: metaSchema.optional(),
});

export type EditorChartInput = z.infer<typeof chartSchema>;

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function normalizeTriggerEvents(raw: z.infer<typeof noteTriggerSchema>[] | undefined) {
  if (!raw || raw.length === 0) return undefined;
  return raw.map((event) => ({
    type: event.type,
    ...(event.data !== undefined ? { data: event.data } : {}),
    ...(event.intensity !== undefined ? { intensity: round3(event.intensity) } : {}),
    ...(event.duration !== undefined ? { duration: round3(event.duration) } : {}),
    ...(event.target ? { target: event.target } : {}),
    ...(event.fadeIn !== undefined ? { fadeIn: round3(event.fadeIn) } : {}),
    ...(event.fadeOut !== undefined ? { fadeOut: round3(event.fadeOut) } : {}),
  }));
}

function normalizeEvent(event: z.infer<typeof eventSchema>): LevelEvent {
  return {
    ...(event.id ? { id: event.id } : {}),
    time: round3(event.time),
    type: event.type,
    data: typeof event.data === 'number' ? round3(event.data) : event.data,
    ...(event.duration !== undefined ? { duration: round3(event.duration) } : {}),
    ...(event.easing ? { easing: event.easing } : {}),
    ...(event.lane !== undefined ? { lane: event.lane } : {}),
    ...(event.label ? { label: event.label } : {}),
    ...(event.color ? { color: event.color } : {}),
    ...(event.target ? { target: event.target } : {}),
    ...(event.fadeIn !== undefined ? { fadeIn: round3(event.fadeIn) } : {}),
    ...(event.fadeOut !== undefined ? { fadeOut: round3(event.fadeOut) } : {}),
  };
}

function normalizeElement(element: z.infer<typeof elementSchema>): EditorElement {
  const startTime = round3(Math.max(0, Math.min(element.startTime, element.endTime)));
  const endTime = round3(Math.max(element.startTime, element.endTime));
  return {
    id: element.id,
    name: element.name || 'Elemento',
    kind: element.kind,
    x: round3(element.x),
    y: round3(element.y),
    width: round3(element.width),
    height: round3(element.height),
    rotation: round3(element.rotation),
    scale: round3(element.scale),
    opacity: round3(element.opacity),
    color: element.color,
    ...(element.stroke ? { stroke: element.stroke } : {}),
    ...(element.text !== undefined ? { text: element.text.slice(0, 160) } : {}),
    ...(element.fontSize !== undefined ? { fontSize: round3(element.fontSize) } : {}),
    ...(element.imageUrl ? { imageUrl: element.imageUrl } : {}),
    zIndex: element.zIndex,
    visible: element.visible,
    ...(element.locked ? { locked: true } : {}),
    startTime,
    endTime,
    keyframes: element.keyframes
      .slice()
      .sort((a, b) => a.time - b.time)
      .map((frame) => ({
        time: round3(frame.time),
        ...(frame.x !== undefined ? { x: round3(frame.x) } : {}),
        ...(frame.y !== undefined ? { y: round3(frame.y) } : {}),
        ...(frame.scale !== undefined ? { scale: round3(frame.scale) } : {}),
        ...(frame.rotation !== undefined ? { rotation: round3(frame.rotation) } : {}),
        ...(frame.opacity !== undefined ? { opacity: round3(frame.opacity) } : {}),
        ...(frame.color ? { color: frame.color } : {}),
        ...(frame.speed !== undefined ? { speed: round3(frame.speed) } : {}),
        ...(frame.trackSpeed !== undefined ? { trackSpeed: round3(frame.trackSpeed) } : {}),
        ...(frame.easing ? { easing: frame.easing } : {}),
      })),
  };
}

/** Valida y normaliza cualquier chart (legacy o documento rico del editor). */
function normalizeNoteList(rawNotes: z.infer<typeof noteSchema>[]) {
  return rawNotes
    .slice()
    .sort((a, b) => a.time - b.time || a.lane - b.lane)
    .map((note) => {
      const hitEvents = normalizeTriggerEvents(note.hitEvents);
      const missEvents = normalizeTriggerEvents(note.missEvents);
      return {
        time: round3(note.time),
        lane: note.lane,
        type: note.type,
        ...(note.type === 'hold' && note.endTime !== undefined
          ? { endTime: round3(Math.max(note.time + 0.05, note.endTime)) }
          : {}),
        ...(hitEvents ? { hitEvents } : {}),
        ...(missEvents ? { missEvents } : {}),
        ...(note.skin ? { skin: note.skin } : {}),
      };
    });
}

export function normalizeChart(raw: unknown, fallbackOffset = 0): ChartData | null {
  const parsed = chartSchema.safeParse(raw);
  if (!parsed.success) return null;
  const data = parsed.data;
  const notes = normalizeNoteList(data.notes);
  const variants: NonNullable<ChartData['variants']> = {};
  if (data.variants) {
    for (const [key, variant] of Object.entries(data.variants)) {
      if (!variant) continue;
      variants[key as keyof typeof variants] = {
        offset: round3(variant.offset ?? fallbackOffset),
        notes: normalizeNoteList(variant.notes),
        ...(variant.events && variant.events.length > 0 ? { events: variant.events.slice().sort((a, b) => a.time - b.time).map(normalizeEvent) } : {}),
        ...(variant.elements && variant.elements.length > 0 ? { elements: variant.elements.map(normalizeElement) } : {}),
        ...(variant.speed !== undefined ? { speed: round3(variant.speed) } : {}),
        ...(variant.trackSpeed !== undefined ? { trackSpeed: round3(variant.trackSpeed) } : {}),
      };
    }
  }
  return {
    formatVersion: data.formatVersion ?? '1.0',
    offset: data.offset ?? fallbackOffset,
    notes,
    ...(data.events && data.events.length > 0
      ? { events: data.events.slice().sort((a, b) => a.time - b.time).map(normalizeEvent) }
      : {}),
    ...(data.elements && data.elements.length > 0
      ? { elements: data.elements.map(normalizeElement) }
      : {}),
    ...(Object.keys(variants).length > 0 ? { variants } : {}),
    ...(data.speedKeyframes && data.speedKeyframes.length > 0
      ? { speedKeyframes: data.speedKeyframes.slice().sort((a, b) => a.time - b.time).map((frame) => ({
        time: round3(frame.time),
        ...(frame.speed !== undefined ? { speed: round3(frame.speed) } : {}),
        ...(frame.trackSpeed !== undefined ? { trackSpeed: round3(frame.trackSpeed) } : {}),
        ...(frame.easing ? { easing: frame.easing } : {}),
      })) }
      : {}),
    ...(data.meta ? {
      meta: {
        ...(data.meta.complexity ? { complexity: data.meta.complexity } : {}),
        ...(data.meta.difficultyRating !== undefined ? { difficultyRating: data.meta.difficultyRating } : {}),
        ...(data.meta.speed !== undefined ? { speed: round3(data.meta.speed) } : {}),
        ...(data.meta.trackSpeed !== undefined ? { trackSpeed: round3(data.meta.trackSpeed) } : {}),
        ...(data.meta.safeForWork !== undefined ? { safeForWork: data.meta.safeForWork } : {}),
        ...(data.meta.tags ? { tags: Array.from(new Set(data.meta.tags)) } : {}),
        ...(data.meta.editorVersion ? { editorVersion: data.meta.editorVersion } : {}),
        ...(data.meta.snapBeats !== undefined ? { snapBeats: data.meta.snapBeats } : {}),
        ...(data.meta.artistLocked !== undefined ? { artistLocked: data.meta.artistLocked } : {}),
        ...(data.meta.backgroundUrl ? { backgroundUrl: data.meta.backgroundUrl } : {}),
        ...(data.meta.endDelaySec !== undefined ? { endDelaySec: round3(data.meta.endDelaySec) } : {}),
        ...(data.meta.recordings && data.meta.recordings.length > 0 ? { recordings: data.meta.recordings } : {}),
      },
    } : {}),
  };
}

/** Escanea título/descripción + textos del chart (elementos, eventos, tags). */
export function scanLevelDocument(input: {
  title?: string | null;
  description?: string | null;
  chart?: unknown;
}): PolicyScanResult {
  const parsed = chartSchema.safeParse(input.chart);
  const chart = parsed.success ? parsed.data : null;
  return scanEditorContent({
    title: input.title,
    description: input.description,
    tags: chart?.meta?.tags ?? [],
    elements: (chart?.elements ?? []).map((element) => ({ name: element.name, text: element.text })),
    events: (chart?.events ?? []).map((event) => ({ label: event.label, data: event.data })),
  });
}

export function chartForClientNormalized(raw: unknown, fallbackOffset = 0): ChartData | null {
  return normalizeChart(raw, fallbackOffset);
}
