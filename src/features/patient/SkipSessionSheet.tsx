import { MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import {
  buildPatientQuestionWhatsAppMessage,
  buildTherapistWhatsAppUrl,
} from '@/features/reminders/whatsappLinks';
import { getRepository } from '@/repositories';
import type { Locale, Session, SessionLog, SkipReason } from '@/types/domain';

const SKIP_REASONS: readonly SkipReason[] = [
  'too_much_pain',
  'no_time',
  'forgot',
  'dont_understand',
  'other',
];

export interface SkipSessionSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string;
  patientName?: string;
  whatsappNumber?: string;
  session: Session;
  locale: Locale;
  onSaved?: (log: SessionLog) => void;
}

export function SkipSessionSheet({
  open,
  onOpenChange,
  patientId,
  patientName,
  whatsappNumber,
  session,
  locale,
  onSaved,
}: SkipSessionSheetProps) {
  const { t } = useTranslation();
  const isEn = locale === 'en';

  const [reason, setReason] = useState<SkipReason>('no_time');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sessionName = isEn ? session.name_en : session.name_ar;

  const whatsappUrl = whatsappNumber
    ? buildTherapistWhatsAppUrl({
        whatsappNumber,
        message: buildPatientQuestionWhatsAppMessage({
          locale,
          patientName,
          sessionName,
          question:
            reason === 'too_much_pain'
              ? isEn
                ? 'I skipped today because I have extra pain and wanted to check in.'
                : 'تخطّيت جلسة اليوم لأنني أشعر بألم زائد وأودّ الاطمئنان.'
              : undefined,
        }),
      })
    : null;

  const handleConfirm = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const nowIso = new Date().toISOString();
      const repo = await getRepository();
      const saved = await repo.saveSessionCompletion({
        session_log: {
          patient_id: patientId,
          session_id: session.id,
          started_at: nowIso,
          completed_at: nowIso,
          status: 'skipped',
          skip_reason: reason,
          used_short_version: false,
          pain_score: null,
          feeling: null,
          note: note.trim(),
        },
        exercise_logs: [],
      });
      setNote('');
      onSaved?.(saved);
      onOpenChange(false);
    } catch {
      setError(t('common.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('skip.title')}
      description={t('skip.subtitle')}
    >
      <div className="space-y-4" data-testid="skip-session-sheet">
        <div role="radiogroup" aria-label={t('skip.subtitle')} className="space-y-2">
          {SKIP_REASONS.map((option) => {
            const selected = reason === option;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setReason(option)}
                data-testid={`skip-reason-${option}`}
                className={[
                  'min-h-[48px] w-full flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-start font-medium ui-transition',
                  selected
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-border bg-bg text-ink hover:bg-surface',
                ].join(' ')}
              >
                <span>{t(`skip.${option}`)}</span>
                <span
                  aria-hidden="true"
                  className={[
                    'h-5 w-5 shrink-0 rounded-full border-2 flex items-center justify-center',
                    selected ? 'border-primary' : 'border-border',
                  ].join(' ')}
                >
                  {selected ? <span className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
                </span>
              </button>
            );
          })}
        </div>

        {reason === 'too_much_pain' && whatsappUrl ? (
          <div className="rounded-lg border border-border bg-primary-soft p-3.5 space-y-2.5">
            <p className="prose-limit text-[0.9rem] text-ink">
              {isEn
                ? 'Rest gently today. If pain persists or feels unusual, message your physiotherapist.'
                : 'خذ راحة لطيفة اليوم. إذا استمر الألم أو بدا غير معتاد، تواصل مع الأخصائي.'}
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target inline-flex items-center gap-2 rounded-lg border border-border bg-bg px-4 py-2 text-[0.9rem] font-semibold text-primary hover:bg-surface ui-transition"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{t('safety.whatsappTherapist')}</span>
            </a>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="skip-note-input" className="block text-[0.9rem] font-medium text-muted">
            {t('checkIn.notePlaceholder')}
          </label>
          <textarea
            id="skip-note-input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t('checkIn.notePlaceholder')}
            className="w-full rounded-lg border border-border bg-bg px-3.5 py-2.5 text-ink placeholder:text-muted focus:border-primary focus:outline-none"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="rounded-lg bg-danger-soft px-3.5 py-2.5 text-[0.9rem] text-danger"
          >
            {error}
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="primary"
            size="md"
            fullWidth
            loading={saving}
            onClick={() => void handleConfirm()}
            data-testid="skip-confirm-btn"
          >
            {t('skip.confirmSkip')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="md"
            fullWidth
            disabled={saving}
            onClick={() => onOpenChange(false)}
          >
            {t('common.cancel')}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
