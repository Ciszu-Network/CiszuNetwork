/** Etiquetas con pluralización automática (sin "(s)"). */
export function pluralizeCount(count: number, singular: string, plural?: string): string {
  const value = Math.max(0, Number.isFinite(Number(count)) ? Number(count) : 0);
  return `${value} ${value === 1 ? singular : (plural ?? `${singular}s`)}`;
}

export function dayLabel(count: number): string {
  const value = Math.max(0, Number.isFinite(Number(count)) ? Number(count) : 0);
  return `${value} ${value === 1 ? 'día' : 'días'}`;
}

export function rewardCountLabel(count: number): string {
  const value = Math.max(0, Number.isFinite(Number(count)) ? Number(count) : 0);
  return value === 1 ? '1 recompensa' : `${value} recompensas`;
}
