import { describe, expect, it } from 'vitest';
import {
  SESSION_PHASES,
  assertValidPhaseOrder,
  estimatePhaseMinutes,
  estimateSessionItemSeconds,
  evaluatePlanWarnings,
  sortPlanItemsByPhase,
} from '../index.ts';

describe('Phased Session Architecture', () => {
  it('enforces exact phase order wake_up -> warm_up -> main -> cool_down', () => {
    expect(SESSION_PHASES).toEqual(['wake_up', 'warm_up', 'main', 'cool_down']);

    const unsorted = [
      { id: '4', phase: 'cool_down' as const, order_index: 0 },
      { id: '2', phase: 'warm_up' as const, order_index: 1 },
      { id: '3', phase: 'main' as const, order_index: 0 },
      { id: '1', phase: 'wake_up' as const, order_index: 0 },
      { id: '2b', phase: 'warm_up' as const, order_index: 0 },
    ];

    const sorted = sortPlanItemsByPhase(unsorted);
    expect(sorted.map((x) => x.id)).toEqual(['1', '2b', '2', '3', '4']);
    expect(assertValidPhaseOrder(sorted)).toBe(true);
    expect(assertValidPhaseOrder(unsorted)).toBe(false);
  });

  it('estimates duration and emits missing warm-up or >25m warnings', () => {
    const heavyItems = [
      {
        phase: 'main' as const,
        sets: 6,
        reps: 15,
        hold_sec: 10,
        rest_sec: 45,
        time_based_sec: null,
        side_mode: 'both' as const,
        tempo_up: 3,
        tempo_hold: 10,
        tempo_down: 3,
      },
    ];
    const sec = estimateSessionItemSeconds(heavyItems[0]!);
    expect(sec).toBeGreaterThan(25 * 60);
    expect(estimatePhaseMinutes(heavyItems).main).toBeGreaterThan(25);

    const warnings = evaluatePlanWarnings(heavyItems);
    expect(warnings.missingWarmUp).toBe(true);
    expect(warnings.exceeds25Minutes).toBe(true);
  });
});
