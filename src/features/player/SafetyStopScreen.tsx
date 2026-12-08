import { MessageCircle, ShieldAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import {
  GLOBAL_STOP_WARNINGS,
  GLOBAL_STOP_WARNINGS_TITLE,
  MEDICAL_DISCLAIMER,
} from '@/data/catalog/guidance.seed';
import type { Locale } from '@/types/domain';

export interface SafetyStopScreenProps {
  reason: 'pain_increased' | 'numbness_tingling' | null;
  exerciseName?: string;
  whatsappNumber: string;
  patientName?: string;
  onReturnHome: () => void;
}

export function buildSafetyWhatsappUrl(params: {
  whatsappNumber: string;
  locale: Locale;
  reason: 'pain_increased' | 'numbness_tingling' | null;
  exerciseName?: string;
  patientName?: string;
}): string {
  const digits = params.whatsappNumber.replace(/[^\d]/g, '') || '201000000000';
  const reasonLabel =
    params.locale === 'ar'
      ? params.reason === 'numbness_tingling'
        ? 'تنميل أو وخز في الرجل'
        : 'زيادة ألم الظهر أو امتداد الألم إلى الرجل'
      : params.reason === 'numbness_tingling'
        ? 'numbness or tingling in the leg'
        : 'increased back pain or leg pain';

  const exercisePart = params.exerciseName ? ` (${params.exerciseName})` : '';
  const senderPart = params.patientName ? `${params.patientName}: ` : '';

  const message =
    params.locale === 'ar'
      ? `مرحباً دكتور/أخصائي، ${senderPart}توقفت عن التمرين${exercisePart} عبر تطبيق تمرينك بسبب: ${reasonLabel}. أرجو التواصل للاطمئنان.`
      : `Hello, ${senderPart}I stopped my session${exercisePart} in Tamreenak due to: ${reasonLabel}. Please advise when available.`;

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function SafetyStopScreen({
  reason,
  exerciseName,
  whatsappNumber,
  patientName,
  onReturnHome,
}: SafetyStopScreenProps) {
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';

  const whatsappUrl = buildSafetyWhatsappUrl({
    whatsappNumber,
    locale,
    reason,
    exerciseName,
    patientName,
  });

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-between bg-bg px-5 py-6 text-ink"
      data-testid="safety-stop-screen"
    >
      <div className="space-y-6">
        <div className="rounded-lg border border-border bg-danger-soft p-5 space-y-3">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg text-danger">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-ink">{t('safety.stopScreenTitle')}</h1>
          <p className="prose-limit text-[1rem] text-ink">{t('safety.stopGuidance')}</p>
        </div>

        <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <h2 className="text-[1.1rem] font-semibold text-ink">
            {GLOBAL_STOP_WARNINGS_TITLE[locale]}
          </h2>
          <ul className="space-y-2.5 text-ink">
            {GLOBAL_STOP_WARNINGS.map((warning, index) => (
              <li key={index} className="flex items-start gap-2.5">
                <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-danger" />
                <span className="prose-limit">{warning[locale]}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="prose-limit rounded-lg border border-border bg-surface-2 px-4 py-3 text-[0.9rem] text-muted">
          {MEDICAL_DISCLAIMER[locale]}
        </p>
      </div>

      <div className="mt-8 space-y-3">
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="touch-target inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-lg bg-primary px-6 py-3.5 text-[1.05rem] font-bold text-primary-ink hover:bg-primary-hover ui-transition"
          data-testid="safety-whatsapp-link"
        >
          <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{t('safety.whatsappTherapist')}</span>
        </a>

        <Button
          variant="outline"
          size="md"
          fullWidth
          onClick={onReturnHome}
          data-testid="safety-return-home"
        >
          {t('safety.returnHome')}
        </Button>
      </div>
    </div>
  );
}
