export const SESSION_PHASES = ['wake_up', 'warm_up', 'main', 'cool_down'] as const;

export type SessionPhase = (typeof SESSION_PHASES)[number];

export const PHASE_RANK: Record<SessionPhase, number> = {
  wake_up: 0,
  warm_up: 1,
  main: 2,
  cool_down: 3,
};

export const PHASE_LABELS: Record<SessionPhase, { ar: string; en: string }> = {
  wake_up: { ar: 'روتين الاستيقاظ', en: 'Wake-up' },
  warm_up: { ar: 'الإحماء', en: 'Warm-up' },
  main: { ar: 'التمارين الأساسية', en: 'Main' },
  cool_down: { ar: 'التهدئة والإطالة', en: 'Cool-down' },
};

export interface PhasedOrderable {
  phase: SessionPhase;
  order_index: number;
}

export function sortPlanItemsByPhase<T extends PhasedOrderable>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const phaseDiff = PHASE_RANK[a.phase] - PHASE_RANK[b.phase];
    if (phaseDiff !== 0) return phaseDiff;
    return a.order_index - b.order_index;
  });
}

export function assertValidPhaseOrder(items: readonly PhasedOrderable[]): boolean {
  let maxRankSeen = -1;
  for (const item of items) {
    const rank = PHASE_RANK[item.phase];
    if (rank < maxRankSeen) {
      return false;
    }
    maxRankSeen = rank;
  }
  return true;
}

export function groupItemsByPhase<T extends PhasedOrderable>(
  items: readonly T[],
): Array<{ phase: SessionPhase; items: T[] }> {
  const sorted = sortPlanItemsByPhase(items);
  const groups: Array<{ phase: SessionPhase; items: T[] }> = [];
  for (const phase of SESSION_PHASES) {
    const phaseItems = sorted.filter((item) => item.phase === phase);
    if (phaseItems.length > 0) {
      groups.push({ phase, items: phaseItems });
    }
  }
  return groups;
}
