'use client';

import { useMemo, useState } from 'react';
import { Icon } from '@ciszu/ui';
import { NiceSelect } from './fields';
import type { Dict } from '@/lib/i18n';

export type CounterType = 'members' | 'online' | 'bots' | 'humans' | 'channels' | 'roles';

export interface CounterRow {
  type: string;
  channel_id: string;
  template?: string;
}

export const COUNTER_TYPES: Array<{
  id: CounterType;
  icon: string;
  labelKey: keyof Dict['guildPage'];
  emoji: string;
}> = [
  { id: 'members', icon: 'users', labelKey: 'statsTypeMembers', emoji: '👥' },
  { id: 'online', icon: 'wifi', labelKey: 'statsTypeOnline', emoji: '🟢' },
  { id: 'bots', icon: 'robot', labelKey: 'statsTypeBots', emoji: '🤖' },
  { id: 'humans', icon: 'person', labelKey: 'statsTypeHumans', emoji: '🧑' },
  { id: 'channels', icon: 'tv', labelKey: 'statsTypeChannels', emoji: '📺' },
  { id: 'roles', icon: 'shield', labelKey: 'statsTypeRoles', emoji: '🎭' },
];

const COUNTER_META = Object.fromEntries(COUNTER_TYPES.map((entry) => [entry.id, entry])) as Record<
  CounterType,
  (typeof COUNTER_TYPES)[number]
>;

const SAMPLE_FALLBACKS: Record<CounterType, number> = {
  members: 128,
  online: 32,
  bots: 8,
  humans: 120,
  channels: 14,
  roles: 9,
};

export function counterSampleValue(
  type: string,
  stats: { members?: number | null; channels?: number; roles?: number },
): number {
  const key = (COUNTER_TYPES.some((entry) => entry.id === type) ? type : 'members') as CounterType;
  if (key === 'members') return stats.members ?? SAMPLE_FALLBACKS.members;
  if (key === 'online') return Math.max(1, Math.round((stats.members ?? SAMPLE_FALLBACKS.members) * 0.25));
  if (key === 'bots') return SAMPLE_FALLBACKS.bots;
  if (key === 'humans') return Math.max(1, (stats.members ?? SAMPLE_FALLBACKS.members) - SAMPLE_FALLBACKS.bots);
  if (key === 'channels') return stats.channels || SAMPLE_FALLBACKS.channels;
  return stats.roles || SAMPLE_FALLBACKS.roles;
}

export function renderCounterTemplate(template: string, value: number): string {
  const raw = template && template.includes('{counter}') ? template : `${template || ''} {counter}`.trim();
  return raw
    .replaceAll('{counter}', value.toLocaleString('en-US'))
    .replaceAll('{n}', value.toLocaleString('en-US'))
    .slice(0, 100);
}

interface Props {
  row: CounterRow;
  t: Dict['guildPage'];
  channels: { id: string; label: string }[];
  stats: { members?: number | null; channels?: number; roles?: number };
  hasGuildData: boolean;
  disabled?: boolean;
  onChange: (next: CounterRow) => void;
  /** Si existe, se llama al crear el canal para autoguardar de inmediato. */
  onCreated?: (next: CounterRow) => void;
  onRemove: () => void;
  /** Crea un canal de voz en Discord y devuelve el id del canal nuevo. */
  onCreate: (name: string) => Promise<string | null>;
}

export default function CounterRowEditor({
  row,
  t,
  channels,
  stats,
  hasGuildData,
  disabled = false,
  onChange,
  onCreated,
  onRemove,
  onCreate,
}: Props) {
  const [creating, setCreating] = useState(false);
  const [openCreate, setOpenCreate] = useState(false);
  const type =
    (COUNTER_TYPES.find((entry) => entry.id === row.type)?.id as CounterType | undefined) ?? 'members';
  const meta = COUNTER_META[type];
  const sample = counterSampleValue(type, stats);
  const template = row.template?.trim() ? row.template : `${meta.emoji} ${t[meta.labelKey]}: {counter}`;
  const previewName = renderCounterTemplate(template, sample);
  const channelLabel = useMemo(() => {
    return channels.find((channel) => channel.id === row.channel_id)?.label.replace(/^🔊\s*/, '') ?? '';
  }, [channels, row.channel_id]);

  const typeOptions = COUNTER_TYPES.map((entry) => ({
    id: entry.id,
    label: t[entry.labelKey],
    icon: entry.icon,
  }));

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    try {
      const id = await onCreate(renderCounterTemplate(template, sample));
      if (id) {
        const next = { ...row, channel_id: id, template };
        if (onCreated) onCreated(next);
        else onChange(next);
        setOpenCreate(false);
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="grid gap-3 rounded-xl border border-white/10 bg-black/20 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-white/40">
            {t.statsTypeField}
          </span>
          <NiceSelect
            value={type}
            options={typeOptions}
            onChange={(value) => onChange({ ...row, type: value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-white/40">
            {t.statsTemplateLabel}
          </span>
          <input
            className="w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-xs text-white outline-none placeholder:text-white/30 focus:border-neon-blue/60"
            value={template}
            placeholder={t.statsTemplatePlaceholder}
            disabled={disabled}
            onChange={(event) => onChange({ ...row, template: event.target.value })}
          />
          <span className="mt-1 block text-[9px] text-white/35">{t.statsTemplateHint}</span>
        </label>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-[9px] font-black uppercase tracking-widest text-white/40">
              {t.statsPickExisting}
            </span>
            <button
              type="button"
              disabled={disabled || !hasGuildData}
              onClick={() => setOpenCreate((value) => !value)}
              className="rounded-lg border border-white/15 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-neon-blue transition hover:border-neon-blue/60 hover:text-white disabled:opacity-40"
            >
              + {t.statsCreateNew}
            </button>
          </div>
          {hasGuildData ? (
            <NiceSelect
              value={row.channel_id || null}
              options={channels}
              placeholder={t.pickVoice}
              onChange={(value) => onChange({ ...row, channel_id: value })}
            />
          ) : (
            <input
              className="w-full rounded-xl border border-white/15 bg-black/25 px-3 py-2 text-xs text-white outline-none placeholder:text-white/30 focus:border-neon-blue/60"
              placeholder={t.voiceChannelIdPlaceholder}
              value={row.channel_id}
              onChange={(event) => onChange({ ...row, channel_id: event.target.value })}
            />
          )}
          {openCreate && (
            <div className="mt-2 rounded-lg border border-neon-blue/25 bg-neon-blue/5 p-2.5">
              <p className="text-[10px] text-white/55">{t.statsNewChannelNameHint}</p>
              <div className="mt-2 flex items-center gap-2">
                <code className="min-w-0 flex-1 truncate rounded-md bg-black/40 px-2 py-1 text-[10px] text-neon-blue">
                  🔊 {previewName}
                </code>
                <button
                  type="button"
                  disabled={disabled || creating || !previewName.trim()}
                  onClick={() => void handleCreate()}
                  className="shrink-0 rounded-lg bg-gradient-to-r from-neon-blue to-neon-purple px-2.5 py-1.5 text-[9px] font-black uppercase tracking-widest text-white transition hover:brightness-110 disabled:opacity-40"
                >
                  {creating ? t.statsCreating : t.statsCreateChannel}
                </button>
              </div>
            </div>
          )}
          {!hasGuildData && <p className="mt-1 text-[9px] text-white/35">{t.manualIdHint}</p>}
        </div>

        <div>
          <span className="mb-1 block text-[9px] font-black uppercase tracking-widest text-white/40">
            {t.statsPreviewLabel}
          </span>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2">
            <Icon name="music" size={13} className="shrink-0 text-white/45" />
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white/85">
              {previewName || channelLabel || '—'}
            </span>
            <span className="shrink-0 rounded-md border border-white/10 px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wider text-white/35">
              {t.statsSampleLabel}: {sample}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg border border-white/15 px-3 py-1.5 text-[10px] font-bold text-white/60 transition hover:border-red-400/50 hover:text-red-300"
        >
          {t.removeRow}
        </button>
      </div>
    </div>
  );
}
