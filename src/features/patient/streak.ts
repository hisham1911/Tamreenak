import type { Session, SessionLog } from '@/types/domain';

const MS_PER_DAY = 86_400_000;

export type WeeklyStripStatus = 'done' | 'missed' | 'rest' | 'today_pending';

export interface WeeklyStripDay {
  dateKey: string;
  dayOfWeek: number;
  status: WeeklyStripStatus;
  isToday: boolean;
}

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  streakFreezeAvailable: boolean;
  streakFreezeUsed: boolean;
  completedToday: boolean;
}

export interface WeeklyGoalProgress {
  completedCount: number;
  goal: number;
  percent: number;
  achieved: boolean;
  messageAr: string;
  messageEn: string;
}

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function localDateKeyToDayNumber(dateKey: string): number {
  const parts = dateKey.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  return Math.floor(Date.UTC(year, month - 1, day) / MS_PER_DAY);
}

function dayNumberToDateKey(dayNum: number): string {
  const d = new Date(dayNum * MS_PER_DAY);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function dayNumberToDayOfWeek(dayNum: number): number {
  return new Date(dayNum * MS_PER_DAY).getUTCDay();
}

function getScheduledDaysSet(sessions: Session[]): Set<number> {
  const days = new Set<number>();
  for (const session of sessions) {
    for (const d of session.days_of_week) {
      if (Number.isInteger(d) && d >= 0 && d <= 6) {
        days.add(d);
      }
    }
  }
  return days;
}

function getCompletedDayNumbers(logs: SessionLog[], maxDayNum: number): Set<number> {
  const completed = new Set<number>();
  for (const log of logs) {
    if (log.status !== 'completed') {
      continue;
    }
    const timestamp = log.completed_at ?? log.started_at;
    const parsed = new Date(timestamp);
    if (Number.isNaN(parsed.getTime())) {
      continue;
    }
    const dayNum = localDateKeyToDayNumber(toLocalDateKey(parsed));
    if (dayNum <= maxDayNum) {
      completed.add(dayNum);
    }
  }
  return completed;
}

export function calculateStreak(
  sessions: Session[],
  logs: SessionLog[],
  now: Date = new Date(),
): StreakSummary {
  const todayNum = localDateKeyToDayNumber(toLocalDateKey(now));
  const scheduledDays = getScheduledDaysSet(sessions);
  const completedDayNums = getCompletedDayNumbers(logs, todayNum);

  if (completedDayNums.size === 0) {
    return {
      currentStreak: 0,
      longestStreak: 0,
      streakFreezeAvailable: true,
      streakFreezeUsed: false,
      completedToday: false,
    };
  }

  const minDay = Math.min(...completedDayNums);
  let run = 0;
  let longestStreak = 0;
  let lastFreezeDayNum: number | null = null;

  for (let dayNum = minDay; dayNum <= todayNum; dayNum += 1) {
    if (completedDayNums.has(dayNum)) {
      run += 1;
      if (run > longestStreak) {
        longestStreak = run;
      }
      continue;
    }

    if (dayNum === todayNum) {
      // Today has not ended yet; keep active streak intact.
      continue;
    }

    const dow = dayNumberToDayOfWeek(dayNum);
    if (!scheduledDays.has(dow)) {
      // Scheduled rest day preserves the streak without using a freeze.
      continue;
    }

    if (run > 0) {
      const freezeUsedInRollingWeek = lastFreezeDayNum !== null && dayNum - lastFreezeDayNum < 7;
      if (!freezeUsedInRollingWeek) {
        lastFreezeDayNum = dayNum;
      } else {
        run = 0;
        lastFreezeDayNum = null;
      }
    }
  }

  const completedToday = completedDayNums.has(todayNum);
  const streakFreezeUsed = run > 0 && lastFreezeDayNum !== null && todayNum - lastFreezeDayNum < 7;

  return {
    currentStreak: run,
    longestStreak,
    streakFreezeAvailable: !streakFreezeUsed,
    streakFreezeUsed,
    completedToday,
  };
}

export function getWeeklyStrip(
  sessions: Session[],
  logs: SessionLog[],
  now: Date = new Date(),
): WeeklyStripDay[] {
  const todayNum = localDateKeyToDayNumber(toLocalDateKey(now));
  const scheduledDays = getScheduledDaysSet(sessions);
  const completedDayNums = getCompletedDayNumbers(logs, todayNum);

  const days: WeeklyStripDay[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const dayNum = todayNum - offset;
    const dayOfWeek = dayNumberToDayOfWeek(dayNum);
    const isToday = dayNum === todayNum;

    let status: WeeklyStripStatus;
    if (completedDayNums.has(dayNum)) {
      status = 'done';
    } else if (!scheduledDays.has(dayOfWeek)) {
      status = 'rest';
    } else if (isToday) {
      status = 'today_pending';
    } else {
      status = 'missed';
    }

    days.push({
      dateKey: dayNumberToDateKey(dayNum),
      dayOfWeek,
      status,
      isToday,
    });
  }

  return days;
}

export function getWeeklyGoalProgress(
  logs: SessionLog[],
  goal = 3,
  now: Date = new Date(),
): WeeklyGoalProgress {
  const safeGoal = Math.max(1, goal);
  const todayNum = localDateKeyToDayNumber(toLocalDateKey(now));
  const windowStartNum = todayNum - 6;

  let completedCount = 0;
  for (const log of logs) {
    if (log.status !== 'completed') {
      continue;
    }
    const timestamp = log.completed_at ?? log.started_at;
    const parsed = new Date(timestamp);
    if (Number.isNaN(parsed.getTime())) {
      continue;
    }
    const dayNum = localDateKeyToDayNumber(toLocalDateKey(parsed));
    if (dayNum >= windowStartNum && dayNum <= todayNum) {
      completedCount += 1;
    }
  }

  const percent = Math.min(100, Math.round((completedCount / safeGoal) * 100));
  const achieved = completedCount >= safeGoal;

  let messageAr: string;
  let messageEn: string;
  if (achieved) {
    messageAr = 'وصلت لهدفك الأسبوعي بهدوء — استمر على راحتك.';
    messageEn = 'You reached your weekly goal calmly — keep moving at your own pace.';
  } else if (completedCount > 0) {
    messageAr = 'تقدّم لطيف هذا الأسبوع؛ حتى الجلسة المختصرة تصنع فرقاً.';
    messageEn = 'Gentle progress this week; even a short version makes a difference.';
  } else {
    messageAr = 'يمكنك البدء متى ما شعرت بالاستعداد — خطوة واحدة هادئة تكفي.';
    messageEn = 'Start whenever you feel ready — one calm session is a great beginning.';
  }

  return {
    completedCount,
    goal: safeGoal,
    percent,
    achieved,
    messageAr,
    messageEn,
  };
}
