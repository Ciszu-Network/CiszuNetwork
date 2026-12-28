import { TRACKS_DATA } from '@/data/tracks';

export const EVENT_TRACK_IDS = [
  'event_new_year',
  'event_valentine',
  'event_spring',
  'event_easter',
  'event_flowers',
  'event_summer',
  'event_beach',
  'event_festival',
  'event_school',
  'event_halloween',
  'event_autumn',
  'event_christmas',
] as const;

export const ALL_LIBRARY_TRACK_IDS = new Set<string>([
  ...TRACKS_DATA.map((track) => track.id),
  ...EVENT_TRACK_IDS,
]);
