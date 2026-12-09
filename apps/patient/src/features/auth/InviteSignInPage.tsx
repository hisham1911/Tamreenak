import { KeyRound, Sparkles } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { type PatientAuthSession } from '@tamreenak/core';
import { DEMO_INVITE_CODE } from '@tamreenak/content';
import { Button } from '@tamreenak/ui';
import { DisclaimerBanner } from '@/components/DisclaimerBanner';
import { OfflineBanner } from '@/components/OfflineBanner';
import { isLocalDemoMode } from '@/repositories';
import { useSessionAuth } from './useSessionAuth';

const inFlightTokenRedemptions = new Map<string, Promise<unknown>>();

export function InviteSignInPage() {
  const { token } = useParams<{ token?: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { preferences, redeemInvite, signInDemoPatient, savePreferences } = useSessionAuth();

  const locale = preferences.locale;
  const isEn = locale === 'en';

  const [codeInput, setCodeInput] = useState(token ?? '');
  const [redeeming, setRedeeming] = useState(Boolean(token));
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const raw = token?.trim();
    if (!raw) {
      setRedeeming(false);
      return;
    }

    let active = true;
    setRedeeming(true);
    setErrorMessage(null);
    setCodeInput(raw);

    let promise = inFlightTokenRedemptions.get(raw);
    if (!promise) {
      promise = redeemInvite(raw).finally(() => {
        inFlightTokenRedemptions.delete(raw);
      });
      inFlightTokenRedemptions.set(raw, promise);
    }

    (promise as Promise<PatientAuthSession | void>)
      .then(() => {
        if (!active) return;
        navigate('/', { replace: true });
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'TOO_MANY_ATTEMPTS') {
          setErrorMessage(
            isEn
              ? 'Too many attempts with this invite code. Please ask your doctor for a new link.'
              : 'تمت محاولات كثيرة بهذا الرمز. يُرجى طلب رابط جديد من طبيبك.',
          );
        } else {
          setErrorMessage(t('auth.invalidInvite'));
        }
        setRedeeming(false);
      });

    return () => {
      active = false;
    };
  }, [isEn, navigate, redeemInvite, t, token]);

  const handleSubmitCode = async (event: FormEvent) => {
    event.preventDefault();
    const cleaned = codeInput.trim();
    if (!cleaned) {
      setErrorMessage(
        isEn
          ? 'Please enter the invite code provided by your doctor.'
          : 'يُرجى إدخال رمز الدعوة الذي أرسله لك طبيبك.',
      );
      return;
    }

    setRedeeming(true);
    setErrorMessage(null);
    try {
      await redeemInvite(cleaned);
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(
        msg === 'TOO_MANY_ATTEMPTS'
          ? isEn
            ? 'Too many attempts. Please ask your doctor for a fresh link.'
            : 'تمت محاولات كثيرة. اطلب رابطاً جديداً من طبيبك.'
          : t('auth.invalidInvite'),
      );
      setRedeeming(false);
    }
  };

  const handleDemoPatient = async () => {
    if (demoLoading || redeeming) return;
    setDemoLoading(true);
    setErrorMessage(null);
    try {
      await signInDemoPatient();
      navigate('/', { replace: true });
    } catch {
      setErrorMessage(t('common.error'));
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      <OfflineBanner />

      <header className="border-b border-border bg-bg">
        <div className="mx-auto flex max-w-lg items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="text-[1.25rem] font-bold text-primary">{t('app.name')}</span>
            <span className="text-[0.875rem] text-muted">{t('app.subtitle')}</span>
          </div>

          <Button
            variant="ghost"
            size="md"
            onClick={() => void savePreferences({ locale: isEn ? 'ar' : 'en' })}
          >
            {isEn ? 'العربية' : 'English'}
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-4 py-8 space-y-5">
        <section className="rounded-lg border border-border bg-surface p-6 space-y-5">
          <div className="space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <KeyRound className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-ink">{t('auth.inviteTitle')}</h1>
            <p className="prose-limit text-[0.95rem] text-muted">{t('auth.inviteSubtitle')}</p>
          </div>

          <form onSubmit={(e) => void handleSubmitCode(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="invite-code-input"
                className="block text-[0.9rem] font-medium text-ink"
              >
                {isEn ? 'Invite code or token' : 'رمز الدعوة'}
              </label>
              <input
                id="invite-code-input"
                type="text"
                dir="ltr"
                autoComplete="one-time-code"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder={t('auth.invitePlaceholder')}
                disabled={redeeming || demoLoading}
                className="w-full min-h-[48px] rounded-md border border-border bg-bg px-3.5 text-[1rem] text-ink placeholder:text-muted focus:border-primary focus:outline-none"
                data-testid="invite-code-input"
              />
            </div>

            {errorMessage ? (
              <div
                role="alert"
                className="rounded-md border border-danger bg-danger-soft px-3.5 py-2.5 text-[0.9rem] font-medium text-danger"
              >
                {errorMessage}
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={redeeming || demoLoading}
              data-testid="redeem-invite-btn"
            >
              {redeeming ? t('common.loading') : t('auth.redeemButton')}
            </Button>
          </form>

          {isLocalDemoMode || import.meta.env.DEV ? (
            <div className="border-t border-border pt-4 space-y-2.5">
              <Button
                variant="secondary"
                size="lg"
                fullWidth
                disabled={redeeming || demoLoading}
                onClick={() => void handleDemoPatient()}
                data-testid="demo-patient-btn"
              >
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>{demoLoading ? t('common.loading') : t('auth.demoPatientButton')}</span>
              </Button>
              <p className="text-center text-[0.8rem] text-muted" dir="ltr">
                Demo code: {DEMO_INVITE_CODE}
              </p>
              {isLocalDemoMode ? (
                <p className="text-center text-[0.8rem] text-muted">{t('auth.demoLocalNotice')}</p>
              ) : null}
            </div>
          ) : null}
        </section>

        <DisclaimerBanner />
      </main>
    </div>
  );
}
