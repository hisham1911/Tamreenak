import { FileText, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { Button } from '@/components/ui/Button';
import { MEDICAL_DISCLAIMER } from '@/data/catalog/guidance.seed';
import { useSessionAuth } from './useSessionAuth';

export interface ConsentGateProps {
  children: ReactNode;
}

export function ConsentGate({ children }: ConsentGateProps) {
  const { t } = useTranslation();
  const { authSession, patient, preferences, loading, initialized, acceptConsent, signOut } =
    useSessionAuth();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locale = preferences.locale;
  const isEn = locale === 'en';

  if (!initialized || loading) {
    return (
      <div className="min-h-screen bg-bg text-ink">
        <OfflineBanner />
        <div className="mx-auto max-w-md px-4 py-12 space-y-4">
          <div className="h-8 w-48 rounded-md bg-surface-2" />
          <div className="h-44 w-full rounded-lg border border-border bg-surface" />
        </div>
      </div>
    );
  }

  if (!authSession || authSession.role !== 'patient' || !authSession.patient_id) {
    return <Navigate to="/invite" replace />;
  }

  if (patient && patient.consent_accepted_at === null) {
    const handleAccept = async () => {
      if (submitting) return;
      setSubmitting(true);
      setError(null);
      try {
        await acceptConsent();
      } catch {
        setError(t('common.error'));
        setSubmitting(false);
      }
    };

    return (
      <div className="min-h-screen bg-bg text-ink flex flex-col" data-testid="consent-gate">
        <OfflineBanner />

        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-8 space-y-5">
          <section className="rounded-lg border border-border bg-surface p-6 space-y-5">
            <div className="space-y-2">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <ShieldCheck className="h-6 w-6" aria-hidden="true" />
              </div>
              <h1 className="text-ink">{t('auth.consentTitle')}</h1>
              <p className="prose-limit text-[0.95rem] text-muted">{t('auth.consentBody')}</p>
            </div>

            <ul className="space-y-3 text-[0.95rem] text-ink">
              <li className="flex items-start gap-3">
                <FileText className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <p className="prose-limit">
                  {isEn
                    ? 'What we store: your completed exercises, skipped reasons, pain levels (0–10), and safety stop notes.'
                    : 'ما الذي يُحفظ: سجل تمارينك المكتملة، أسباب التخطي، مستوى الألم (0–10)، وملاحظاتك اليومية.'}
                </p>
              </li>

              <li className="flex items-start gap-3">
                <Lock className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <p className="prose-limit">
                  {isEn
                    ? 'Who can see it: only you and your assigned physiotherapist. Never shared with advertisers or third parties.'
                    : 'من يطّلع عليها: أنت وأخصائي العلاج الطبيعي المتابع لحالتك فقط، ولا تُشارك مع أي جهات إعلانية أو أطراف خارجية.'}
                </p>
              </li>

              <li className="flex items-start gap-3">
                <Trash2 className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <p className="prose-limit">
                  {isEn
                    ? 'Your rights: you can export a complete JSON copy or permanently delete all your data anytime from Settings.'
                    : 'حقوقك: يمكنك تصدير نسخة كاملة من بياناتك بصيغة JSON أو حذف جميع بياناتك نهائياً في أي وقت من الإعدادات.'}
                </p>
              </li>
            </ul>

            <aside
              aria-label={isEn ? 'Medical disclaimer' : 'تنبيه طبي'}
              className="flex items-start gap-3 rounded-lg bg-primary-soft px-4 py-3.5 text-[0.95rem] text-ink"
              data-testid="consent-medical-disclaimer"
            >
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <p className="prose-limit font-medium">{MEDICAL_DISCLAIMER[locale]}</p>
            </aside>

            {error ? (
              <p
                role="alert"
                className="rounded-lg bg-danger-soft px-4 py-3 text-[0.95rem] text-danger"
              >
                {error}
              </p>
            ) : null}

            <div className="space-y-2.5 pt-1">
              <Button
                type="button"
                variant="primary"
                size="lg"
                fullWidth
                loading={submitting}
                onClick={() => void handleAccept()}
                data-testid="consent-accept-btn"
              >
                {isEn ? 'Agree & Continue' : 'أوافق وأتابع'}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="md"
                fullWidth
                disabled={submitting}
                onClick={() => void signOut()}
              >
                {isEn ? 'Use a different invite' : 'استخدام رابط دعوة آخر'}
              </Button>
            </div>
          </section>
        </main>
      </div>
    );
  }

  return <>{children}</>;
}
