import { Activity, CheckCircle2, Flame } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ProgramBundle, SessionLog } from '@tamreenak/core';
import { formatDigits } from '@tamreenak/core';
import { EmptyState } from '@tamreenak/ui';
import { PatientShell } from '@/components/PatientShell';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import { patientRepository } from '@/repositories';
import { calculateStreak, getWeeklyStrip } from './streak';

export function ProgressPage() {
  const { t } = useTranslation();
  const { preferences } = useSessionAuth();
  const locale = preferences.locale;
  const numeralStyle = preferences.numeral_style;
  const isEn = locale === 'en';

  const [bundle, setBundle] = useState<ProgramBundle | null>(null);
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([patientRepository.getActiveProgramBundle(), patientRepository.getSessionLogs(60)])
      .then(([b, l]) => {
        setBundle(b);
        setLogs(l);
      })
      .finally(() => setLoading(false));
  }, []);

  const streak = useMemo(
    () => calculateStreak(logs, bundle?.sessions ?? []),
    [bundle?.sessions, logs],
  );
  const strip = useMemo(
    () => getWeeklyStrip(logs, bundle?.sessions ?? []),
    [bundle?.sessions, logs],
  );

  return (
    <PatientShell title={t('nav.progress')}>
      {loading ? (
        <div className="h-32 rounded-lg bg-surface animate-pulse" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-border bg-surface p-4 space-y-1">
              <div className="flex items-center gap-2 text-primary text-[0.875rem] font-semibold">
                <Flame className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? 'Current Streak' : 'السلسلة الحالية'}</span>
              </div>
              <p className="text-[1.75rem] font-bold text-ink tabular-nums">
                {formatDigits(streak.current, numeralStyle)}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-surface p-4 space-y-1">
              <div className="flex items-center gap-2 text-primary text-[0.875rem] font-semibold">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{isEn ? 'Completed' : 'المكتملة'}</span>
              </div>
              <p className="text-[1.75rem] font-bold text-ink tabular-nums">
                {formatDigits(streak.totalCompleted, numeralStyle)}
              </p>
            </div>
          </div>

          <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
            <h2 className="text-[1rem] font-bold text-ink">
              {isEn ? 'Last 7 Days' : 'آخر 7 أيام'}
            </h2>
            <div className="grid grid-cols-7 gap-1.5 text-center">
              {strip.map((day) => (
                <div
                  key={day.dateKey}
                  className={[
                    'rounded-md py-2 text-[0.75rem] font-semibold border',
                    day.status === 'done'
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-bg text-muted',
                  ].join(' ')}
                >
                  {day.date.toLocaleDateString(isEn ? 'en' : 'ar', { weekday: 'narrow' })}
                </div>
              ))}
            </div>
          </section>

          {logs.length === 0 ? (
            <EmptyState
              icon={<Activity className="h-6 w-6" aria-hidden="true" />}
              title={isEn ? 'No sessions logged yet' : 'لم تُسجّل جلسات بعد'}
              description={
                isEn
                  ? 'Start your daily session to track your progress here.'
                  : 'ابدأ جلستك اليومية لمتابعة تقدمك هنا.'
              }
            />
          ) : null}
        </div>
      )}
    </PatientShell>
  );
}
