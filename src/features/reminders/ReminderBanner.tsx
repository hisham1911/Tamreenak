import { Bell, Play, X } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { formatDurationMinutes, formatTimeHHmm } from '@/i18n/formatters';
import type { Locale, NumeralStyle, Session } from '@/types/domain';
import type { ReminderDispatchKind } from './reminderService';

export interface ReminderBannerProps {
  session: Session;
  kind?: ReminderDispatchKind;
  reminderTime?: string;
  locale: Locale;
  numeralStyle?: NumeralStyle;
  onStart: (sessionId: string) => void;
  onDismiss?: () => void;
  className?: string;
}

export function ReminderBanner({
  session,
  kind = 'primary',
  reminderTime,
  locale,
  numeralStyle = 'western',
  onStart,
  onDismiss,
  className = '',
}: ReminderBannerProps) {
  const [internalDismissed, setInternalDismissed] = useState(false);

  if (internalDismissed) {
    return null;
  }

  const isEn = locale === 'en';
  const habitCue = isEn
    ? session.habit_cue_en || session.name_en
    : session.habit_cue_ar || session.name_ar;
  const sessionTitle = isEn ? session.name_en : session.name_ar;

  const badgeLabel =
    kind === 'nudge'
      ? isEn
        ? 'Gentle follow-up'
        : 'تذكير لطيف'
      : isEn
        ? 'Scheduled now'
        : 'موعد الجلسة';

  const subtitle =
    kind === 'nudge'
      ? isEn
        ? 'Your session is ready whenever you feel comfortable — even the short version counts.'
        : 'جلستك بانتظارك بهدوء متى ما كنت مستعداً — حتى النسخة المختصرة تُحتسب.'
      : isEn
        ? `${sessionTitle} · ${formatDurationMinutes(session.target_minutes, locale, numeralStyle)}`
        : `${sessionTitle} · ${formatDurationMinutes(session.target_minutes, locale, numeralStyle)}`;

  const startLabel = isEn ? 'Start Now' : 'ابدأ الآن';
  const dismissLabel = isEn ? 'Dismiss reminder' : 'إخفاء التذكير';

  const handleDismiss = () => {
    setInternalDismissed(true);
    onDismiss?.();
  };

  return (
    <aside
      aria-label={isEn ? 'Session reminder' : 'تذكير الجلسة'}
      className={['rounded-lg border border-border bg-surface p-4 space-y-3', className]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            aria-hidden="true"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
          >
            <Bell className="h-5 w-5" />
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">{badgeLabel}</Badge>
              {reminderTime ? (
                <span className="text-[0.875rem] font-medium text-muted tabular-nums">
                  {formatTimeHHmm(reminderTime, locale, numeralStyle)}
                </span>
              ) : null}
            </div>

            <p className="text-[1.05rem] font-semibold text-ink leading-snug">{habitCue}</p>
            <p className="prose-limit text-[0.9rem] text-muted">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={dismissLabel}
          className="touch-target inline-flex shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-ink ui-transition"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" size="md" onClick={() => onStart(session.id)}>
          <Play className="h-4 w-4" aria-hidden="true" />
          <span>{startLabel}</span>
        </Button>
      </div>
    </aside>
  );
}
