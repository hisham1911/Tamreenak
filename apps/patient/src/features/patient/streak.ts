import type { Session, SessionLog } from '@tamreenak/core';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function diffDaysLocal(earlier: Date, later: Date): number {
  const utcEarlier = Date.UTC(earlier.getFullYear(), earlier.getMonth(), earlier.getDate());
  const utcLater = Date.UTC(later.getFullYear(), later.getMonth(), later.getDate());
  return Math.round((utcLater - utcEarlier) / MS_PER_DAY);
}

export interface DaySummary {
  dateKey: string;
  date: Date;
  scheduled: boolean;
  completedCount: number;
  status: 'done' | 'missed' | 'rest' | 'future';
}

export function buildScheduledDateKeySet(
  sessions: Pick<Session, 'days_of_week'>[],
  daysBack = 90,
  now = new Date(),
): Set<string> {
  const scheduled = new Set<string>();
  const today = startOfLocalDay(now);
  for (let offset = daysBack; offset >= 0; offset -= 1) {
    const d = new Date(today.getTime() - offset * MS_PER_DAY);
    const dow = d.getDay();
    if (sessions.some((s) => s.days_of_week.includes(dow))) {
      scheduled.add(formatLocalDateKey(d));
    }
  }
  return scheduled;
}

export function buildCompletedDateKeySet(
  logs: Pick<SessionLog, 'status' | 'completed_at' | 'started_at'>[],
): Set<string> {
  const set = new Set<string>();
  for (const log of logs) {
    if (log.status !== 'completed' && log.status !== 'partial') continue;
    const raw = log.completed_at ?? log.started_at;
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      set.add(formatLocalDateKey(d));
    }
  }
  return set;
}

export function calculateStreak(
  logs: Pick<SessionLog, 'status' | 'completed_at' | 'started_at'>[],
  sessions: Pick<Session, 'days_of_week'>[],
  now = new Date(),
): { current: number; best: number; totalCompleted: number } {
  const completedKeys = buildCompletedDateKeySet(logs);
  const totalCompleted = logs.filter(
    (l) => l.status === 'completed' || l.status === 'partial',
  ).length;
  const today = startOfLocalDay(now);

  let current = 0;
  let restGraceUsed = false;
  for (let offset = 0; offset < 60; offset += 1) {
    const d = new Date(today.getTime() - offset * MS_PER_DAY);
    const key = formatLocalDateKey(d);
    const scheduled = sessions.some((s) => s.days_of_week.includes(d.getDay()));

    if (completedKeys.has(key)) {
      current += 1;
      restGraceUsed = false;
      continue;
    }
    if (!scheduled) continue;
    if (offset === 0) continue; // today not finished yet
    if (!restGraceUsed) {
      restGraceUsed = true;
      continue;
    }
    break;
  }

  let best = current;
  let running = 0;
  for (let offset = 90; offset >= 0; offset -= 1) {
    const d = new Date(today.getTime() - offset * MS_PER_DAY);
    const key = formatLocalDateKey(d);
    if (completedKeys.has(key)) {
      running += 1;
      if (running > best) best = running;
    } else if (sessions.some((s) => s.days_of_week.includes(d.getDay()))) {
      running = 0;
    }
  }

  return { current, best, totalCompleted };
}

export function getWeeklyStrip(
  logs: Pick<SessionLog, 'status' | 'completed_at' | 'started_at'>[],
  sessions: Pick<Session, 'days_of_week'>[],
  now = new Date(),
): DaySummary[] {
  const completedKeys = buildCompletedDateKeySet(logs);
  const today = startOfLocalDay(now);
  const result: DaySummary[] = [];

  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(today.getTime() - offset * MS_PER_DAY);
    const key = formatLocalDateKey(d);
    const scheduled = sessions.some((s) => s.days_of_week.includes(d.getDay()));
    const completedCount = completedKeys.has(key) ? 1 : 0;
    const status: DaySummary['status'] =
      completedCount > 0 ? 'done' : scheduled ? (offset === 0 ? 'future' : 'missed') : 'rest';
    result.push({
      dateKey: key,
      date: d,
      scheduled,
      completedCount,
      status,
    });
  }
  return result;
}
