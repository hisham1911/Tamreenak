import { Bell, Play, X } from 'lucide-react';
import { useState } from 'react';
import {
  formatDurationMinutes,
  type Locale,
  type NumeralStyle,
  type Session,
} from '@tamreenak/core';
import { Badge, Button } from '@tamreenak/ui';
import type { ReminderDispatchKind } from './reminderService';

export interface ReminderBannerProps {
  session: Session;
  kind?: ReminderDispatchKind;
  reminderTime?: string;
  locale: Locale;
  numeralStyle?: NumeralStyle;
  onStart: (sessionId: string) => void;
  onDismiss?: () => void;
}

export function ReminderBanner({
  session,
  kind = 'primary',
  reminderTime,
  locale,
  numeralStyle = 'western',
  onStart,
  onDismiss,
}: ReminderBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  const isEn = locale === 'en';
  const habitCue = isEn
    ? session.habit_cue_en || session.name_en
    : session.habit_cue_ar || session.name_ar;
  const sessionTitle = isEn ? session.name_en : session.name_ar;

  return (
    <aside
      aria-label={isEn ? 'Session reminder' : 'تذكير الجلسة'}
      className="rounded-lg border border-border bg-surface p-4 space-y-3"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                {kind === 'nudge'
                  ? isEn
                    ? 'Gentle follow-up'
                    : 'تذكير لطيف'
                  : isEn
                    ? 'Scheduled now'
                    : 'موعد الجلسة'}
              </Badge>
              {reminderTime ? (
                <span className="text-[0.875rem] font-medium text-muted tabular-nums" dir="ltr">
                  {reminderTime}
                </span>
              ) : null}
            </div>
            <p className="text-[1rem] font-semibold text-ink">{habitCue}</p>
            <p className="text-[0.875rem] text-muted">
              {sessionTitle} · {formatDurationMinutes(session.target_minutes, locale, numeralStyle)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setDismissed(true);
            onDismiss?.();
          }}
          aria-label={isEn ? 'Dismiss reminder' : 'إخفاء التذكير'}
          className="touch-target inline-flex items-center justify-center rounded-md text-muted hover:bg-surface-2"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <Button variant="primary" size="md" fullWidth onClick={() => onStart(session.id)}>
        <Play className="h-4 w-4 rtl-mirror" aria-hidden="true" />
        <span>{isEn ? 'Start Now' : 'ابدأ الآن'}</span>
      </Button>
    </aside>
  );
}
