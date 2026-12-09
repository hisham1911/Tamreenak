import { SESSION_PHASES, type SessionPhase } from './phases.ts';
import type { SessionItem } from './types.ts';

export type DurationItemInput = Pick<
  SessionItem,
  | 'phase'
  | 'sets'
  | 'reps'
  | 'hold_sec'
  | 'rest_sec'
  | 'time_based_sec'
  | 'side_mode'
  | 'tempo_up'
  | 'tempo_hold'
  | 'tempo_down'
> & {
  left_right?: boolean;
};

export function estimateSessionItemSeconds(item: DurationItemInput): number {
  const sets = Math.max(1, item.sets);
  const sides =
    item.side_mode === 'both' ||
    item.side_mode === 'alternate' ||
    (item.side_mode === 'none' && Boolean(item.left_right))
      ? 2
      : 1;
  const restBetweenSets = Math.max(0, sets - 1) * Math.max(0, item.rest_sec);

  if (item.time_based_sec !== null && item.time_based_sec > 0) {
    return sets * sides * item.time_based_sec + restBetweenSets + 5;
  }

  const reps = Math.max(1, item.reps);
  const up = Math.max(1, item.tempo_up);
  const hold = item.hold_sec > 0 ? item.hold_sec : item.tempo_hold;
  const down = Math.max(1, item.tempo_down);
  const singleRepSec = up + hold + down;

  return sets * reps * sides * singleRepSec + restBetweenSets + 5;
}

export function estimatePhaseMinutes(
  items: readonly DurationItemInput[],
): Record<SessionPhase, number> {
  const secondsByPhase: Record<SessionPhase, number> = {
    wake_up: 0,
    warm_up: 0,
    main: 0,
    cool_down: 0,
  };

  for (const item of items) {
    secondsByPhase[item.phase] += estimateSessionItemSeconds(item);
  }

  return {
    wake_up: secondsByPhase.wake_up > 0 ? Math.max(1, Math.round(secondsByPhase.wake_up / 60)) : 0,
    warm_up: secondsByPhase.warm_up > 0 ? Math.max(1, Math.round(secondsByPhase.warm_up / 60)) : 0,
    main: secondsByPhase.main > 0 ? Math.max(1, Math.round(secondsByPhase.main / 60)) : 0,
    cool_down:
      secondsByPhase.cool_down > 0 ? Math.max(1, Math.round(secondsByPhase.cool_down / 60)) : 0,
  };
}

export interface PlanDurationWarnings {
  minutesByPhase: Record<SessionPhase, number>;
  totalMinutes: number;
  missingWarmUp: boolean;
  exceeds25Minutes: boolean;
}

export function evaluatePlanWarnings(items: readonly DurationItemInput[]): PlanDurationWarnings {
  const minutesByPhase = estimatePhaseMinutes(items);
  let totalMinutes = 0;
  for (const phase of SESSION_PHASES) {
    totalMinutes += minutesByPhase[phase];
  }
  const hasMain = items.some((i) => i.phase === 'main');
  const hasWarmUp = items.some((i) => i.phase === 'warm_up');

  return {
    minutesByPhase,
    totalMinutes,
    missingWarmUp: hasMain && !hasWarmUp,
    exceeds25Minutes: totalMinutes > 25,
  };
}
