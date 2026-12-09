import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export interface DisclaimerBannerProps {
  className?: string;
}

export function DisclaimerBanner({ className = '' }: DisclaimerBannerProps) {
  const { t } = useTranslation();

  return (
    <aside
      aria-label={t('auth.consentTitle')}
      className={[
        'flex items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-[0.875rem] text-muted',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <p className="prose-limit leading-relaxed">{t('app.medicalDisclaimer')}</p>
    </aside>
  );
}
