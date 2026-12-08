import { describe, expect, it } from 'vitest';
import type { Session, SessionLog } from '@/types/domain';
import { calculateStreak, getWeeklyGoalProgress, getWeeklyStrip } from '../streak';

function makeSession(daysOfWeek: number[] = [0, 1, 2, 3, 4, 5, 6]): Session {
  return {
    id: 'session-1',
    program_id: 'prog-1',
    name_ar: 'روتين الصباح في السرير',
    name_en: 'Morning In-Bed Routine',
    habit_cue_ar: '',
    habit_cue_en: '',
    days_of_week: daysOfWeek,
    reminder_times: ['07:30'],
    target_minutes: 5,
    short_version_exercise_ids: ['ex-1'],
    order_index: 0,
  };
}

function makeLog(localDateStr: string, overrides: Partial<SessionLog> = {}): SessionLog {
  // Use midday local time to avoid midnight boundary ambiguity
  const [y, m, d] = localDateStr.split('-').map(Number);
  const dt = new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0, 0);
  const iso = dt.toISOString();
  return {
    id: `log-${localDateStr}-${Math.random()}`,
    patient_id: 'patient-1',
    session_id: 'session-1',
    started_at: iso,
    completed_at: iso,
    status: 'completed',
    skip_reason: null,
    used_short_version: false,
    pain_score: 2,
    feeling: 'same',
    note: '',
    ...overrides,
  };
}

function localNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0, 0);
}

describe('streak & weekly progress', () => {
  it('computes consecutive completed days and keeps streak intact while today is pending', () => {
    const sessions = [makeSession([0, 1, 2, 3, 4, 5, 6])];
    const logs = [makeLog('2026-04-01'), makeLog('2026-04-02'), makeLog('2026-04-03')];

    // Today is 2026-04-04 (pending) -> streak remains 3
    const pendingRes = calculateStreak(sessions, logs, localNoon('2026-04-04'));
    expect(pendingRes.currentStreak).toBe(3);
    expect(pendingRes.longestStreak).toBe(3);
    expect(pendingRes.completedToday).toBe(false);
    expect(pendingRes.streakFreezeAvailable).toBe(true);

    // Completing today makes streak 4
    const doneRes = calculateStreak(
      sessions,
      [...logs, makeLog('2026-04-04')],
      localNoon('2026-04-04'),
    );
    expect(doneRes.currentStreak).toBe(4);
    expect(doneRes.longestStreak).toBe(4);
    expect(doneRes.completedToday).toBe(true);
  });

  it('preserves streak across scheduled rest days without consuming streak freeze', () => {
    // Scheduled Mon(1), Wed(3), Fri(5). Tue(2), Thu(4), Sat(6), Sun(0) are rest days.
    // 2026-04-06 is Monday, 2026-04-08 is Wednesday, 2026-04-10 is Friday
    const sessions = [makeSession([1, 3, 5])];
    const logs = [
      makeLog('2026-04-06'), // Mon
      makeLog('2026-04-08'), // Wed
      makeLog('2026-04-10'), // Fri
    ];

    const res = calculateStreak(sessions, logs, localNoon('2026-04-10'));
    expect(res.currentStreak).toBe(3);
    expect(res.longestStreak).toBe(3);
    expect(res.streakFreezeAvailable).toBe(true);
    expect(res.streakFreezeUsed).toBe(false);
  });

  it('uses 1 weekly streak freeze on 1 missed scheduled day and resets on 2nd missed day in 7-day window', () => {
    const sessions = [makeSession([0, 1, 2, 3, 4, 5, 6])];

    // Completed Apr 1, Apr 2, missed Apr 3 (freeze used), completed Apr 4
    const oneMissLogs = [makeLog('2026-04-01'), makeLog('2026-04-02'), makeLog('2026-04-04')];
    const afterOneMiss = calculateStreak(sessions, oneMissLogs, localNoon('2026-04-04'));
    expect(afterOneMiss.currentStreak).toBe(3);
    expect(afterOneMiss.streakFreezeUsed).toBe(true);
    expect(afterOneMiss.streakFreezeAvailable).toBe(false);

    // Missed Apr 5 as well (2nd miss within 7-day rolling window), then completed Apr 6
    const twoMissLogs = [...oneMissLogs, makeLog('2026-04-06')];
    const afterTwoMisses = calculateStreak(sessions, twoMissLogs, localNoon('2026-04-06'));
    expect(afterTwoMisses.currentStreak).toBe(1);
    expect(afterTwoMisses.longestStreak).toBe(3);
    expect(afterTwoMisses.streakFreezeUsed).toBe(false);
    expect(afterTwoMisses.streakFreezeAvailable).toBe(true);
  });

  it('allows a fresh weekly streak freeze after 7 days have passed', () => {
    const sessions = [makeSession([0, 1, 2, 3, 4, 5, 6])];
    // Apr 1 done, Apr 2 missed (freeze #1), Apr 3..9 done (7 days), Apr 10 missed (freeze #2), Apr 11 done
    const logs = [
      makeLog('2026-04-01'),
      // Apr 2 missed -> freeze
      makeLog('2026-04-03'),
      makeLog('2026-04-04'),
      makeLog('2026-04-05'),
      makeLog('2026-04-06'),
      makeLog('2026-04-07'),
      makeLog('2026-04-08'),
      makeLog('2026-04-09'),
      // Apr 10 missed (10 - 2 = 8 >= 7) -> freeze #2
      makeLog('2026-04-11'),
    ];

    const res = calculateStreak(sessions, logs, localNoon('2026-04-11'));
    expect(res.currentStreak).toBe(9);
    expect(res.longestStreak).toBe(9);
    expect(res.streakFreezeUsed).toBe(true);
    expect(res.streakFreezeAvailable).toBe(false);
  });

  it('counts used_short_version completed sessions toward streak and weekly goal', () => {
    const sessions = [makeSession([0, 1, 2, 3, 4, 5, 6])];
    const logs = [
      makeLog('2026-04-01', { used_short_version: true }),
      makeLog('2026-04-02', { used_short_version: true }),
      makeLog('2026-04-03', { status: 'skipped', skip_reason: 'no_time' }),
    ];

    const streak = calculateStreak(sessions, logs, localNoon('2026-04-03'));
    expect(streak.currentStreak).toBe(2);

    const goal = getWeeklyGoalProgress(logs, 3, localNoon('2026-04-03'));
    expect(goal.completedCount).toBe(2);
    expect(goal.goal).toBe(3);
    expect(goal.achieved).toBe(false);
    expect(goal.percent).toBe(67);
  });

  it('builds 7-day weekly strip with done, missed, rest, and today_pending statuses', () => {
    // 2026-04-05 = Sun(0), 06=Mon(1), 07=Tue(2), 08=Wed(3), 09=Thu(4), 10=Fri(5), 11=Sat(6)
    // Scheduled Mon(1), Wed(3), Fri(5), Sat(6)
    const sessions = [makeSession([1, 3, 5, 6])];
    const logs = [
      makeLog('2026-04-06'), // Mon -> done
      // Wed Apr 8 -> missed
      makeLog('2026-04-10'), // Fri -> done
    ];

    const strip = getWeeklyStrip(sessions, logs, localNoon('2026-04-11'));
    expect(strip).toHaveLength(7);
    expect(strip.map((d) => d.status)).toEqual([
      'rest', // Sun Apr 5
      'done', // Mon Apr 6
      'rest', // Tue Apr 7
      'missed', // Wed Apr 8
      'rest', // Thu Apr 9
      'done', // Fri Apr 10
      'today_pending', // Sat Apr 11
    ]);
    expect(strip[6]?.isToday).toBe(true);
  });

  it('computes weekly goal progress with kind non-guilt messages', () => {
    const now = localNoon('2026-04-10');
    const zeroGoal = getWeeklyGoalProgress([], 3, now);
    expect(zeroGoal.completedCount).toBe(0);
    expect(zeroGoal.achieved).toBe(false);
    expect(zeroGoal.percent).toBe(0);

    const metLogs = [
      makeLog('2026-04-05'),
      makeLog('2026-04-07'),
      makeLog('2026-04-10', { used_short_version: true }),
    ];
    const metGoal = getWeeklyGoalProgress(metLogs, 3, now);
    expect(metGoal.completedCount).toBe(3);
    expect(metGoal.achieved).toBe(true);
    expect(metGoal.percent).toBe(100);
  });
});
