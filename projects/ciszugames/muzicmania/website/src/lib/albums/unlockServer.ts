import 'server-only';
import { findUnlockCycles, normalizeUnlockRequirements, type UnlockGraphNode } from './albumMode';

export interface UnlockValidationResult {
  ok: boolean;
  message?: string;
  cycles?: string[][];
}

/** Valida que las dependencias de desbloqueo no formen ciclos entre tracks y álbumes. */
export async function validateUnlockConsistency(
  admin: any,
  input: {
    nodeKey: string;
    requirements?: unknown;
    unlockByOrder?: boolean;
  },
): Promise<UnlockValidationResult> {
  const requirements = normalizeUnlockRequirements(input.requirements);
  const hasRequirements = Boolean((requirements.albums?.length ?? 0) + (requirements.tracks?.length ?? 0));
  if (!input.unlockByOrder || !hasRequirements) return { ok: true };
  const [levelsRes, albumsRes] = await Promise.all([
    Promise.resolve(admin.schema('muzicmania').from('custom_levels')
      .select('id,title,unlock_by_order,unlock_requirements')
      .limit(1000)).catch(() => ({ data: [] })),
    Promise.resolve(admin.schema('muzicmania').from('community_albums')
      .select('id,name,unlock_by_order,unlock_requirements').limit(500)).catch(() => ({ data: [] })),
  ]);
  const nodes: UnlockGraphNode[] = [];
  for (const row of (levelsRes?.data ?? []) as Array<Record<string, unknown>>) {
    const key = `track:${String(row.id)}`;
    const reqs = key === input.nodeKey
      ? requirements
      : (row.unlock_by_order ? normalizeUnlockRequirements(row.unlock_requirements) : undefined);
    nodes.push({ key, requirements: reqs });
  }
  for (const row of (albumsRes?.data ?? []) as Array<Record<string, unknown>>) {
    const key = `album:${String(row.id)}`;
    const reqs = key === input.nodeKey
      ? requirements
      : (row.unlock_by_order ? normalizeUnlockRequirements(row.unlock_requirements) : undefined);
    nodes.push({ key, requirements: reqs });
  }
  if (!nodes.some((node) => node.key === input.nodeKey)) {
    nodes.push({ key: input.nodeKey, requirements });
  }
  const cycles = findUnlockCycles(nodes);
  if (cycles.length > 0) {
    return {
      ok: false,
      cycles,
      message: `Inconsistencia grave de desbloqueo: dependencia circular (${cycles[0].map((key) => key.replace(/^track:/, 'Track ').replace(/^album:/, 'Álbum ')).join(' → ')}).`,
    };
  }
  return { ok: true };
}
