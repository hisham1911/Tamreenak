import { AlertTriangle, Coffee, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import type { PainStopChoice } from './types';

export interface PainStopModalProps {
  open: boolean;
  onSelect: (choice: PainStopChoice) => void;
  onCancel: () => void;
}

export function PainStopModal({ open, onSelect, onCancel }: PainStopModalProps) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'en' ? 'en' : 'ar';

  const subtitle =
    locale === 'ar'
      ? 'توقّفنا مؤقتاً للاطمئنان عليك. اختر ما يناسب حالتك الآن:'
      : 'We paused to check in with you. Choose what best describes how you feel:';

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onCancel();
      }}
      title={t('safety.modalTitle')}
      description={subtitle}
      hideCloseButton
    >
      <div className="space-y-3" data-testid="pain-stop-modal">
        <button
          type="button"
          onClick={() => onSelect('pain_increased')}
          className="touch-target flex w-full items-center gap-3 rounded-lg border border-border bg-danger-soft px-4 py-3.5 text-start text-ink hover:opacity-95 ui-transition"
          data-testid="pain-stop-pain-increased"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-bg text-danger">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-semibold leading-snug">{t('safety.painIncreased')}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('numbness_tingling')}
          className="touch-target flex w-full items-center gap-3 rounded-lg border border-border bg-warning-soft px-4 py-3.5 text-start text-ink hover:opacity-95 ui-transition"
          data-testid="pain-stop-numbness"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-bg text-accent-text">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-semibold leading-snug">{t('safety.numbnessTingling')}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelect('break')}
          className="touch-target flex w-full items-center gap-3 rounded-lg border border-border bg-surface px-4 py-3.5 text-start text-ink hover:bg-surface-2 ui-transition"
          data-testid="pain-stop-break"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-bg text-primary">
            <Coffee className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="font-semibold leading-snug">{t('safety.justBreak')}</span>
        </button>

        <div className="pt-2">
          <Button variant="outline" size="md" fullWidth onClick={onCancel}>
            {t('safety.cancel')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
