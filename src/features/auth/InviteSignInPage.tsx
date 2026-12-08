import { KeyRound, Sparkles, Stethoscope } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DisclaimerBanner } from '@/components/layout/DisclaimerBanner';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { Button } from '@/components/ui/Button';
import type { AuthSession } from '@/repositories/types';
import { useSessionAuth } from './useSessionAuth';

const inFlightTokenRedemptions = new Map<string, Promise<AuthSession>>();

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

    promise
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
              ? 'Too many attempts with this invite code. Please wait a few minutes or ask your therapist for a new link.'
              : 'تمت محاولات كثيرة بهذا الرمز. يُرجى الانتظار قليلاً أو طلب رابط جديد من الأخصائي.',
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
          ? 'Please enter the invite code provided by your physiotherapist.'
          : 'يُرجى إدخال رمز الدعوة الذي أرسله لك أخصائي العلاج الطبيعي.',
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
      if (msg === 'TOO_MANY_ATTEMPTS') {
        setErrorMessage(
          isEn
            ? 'Too many attempts with this invite code. Please wait a few minutes or ask your therapist for a new link.'
            : 'تمت محاولات كثيرة بهذا الرمز. يُرجى الانتظار قليلاً أو طلب رابط جديد من الأخصائي.',
        );
      } else {
        setErrorMessage(t('auth.invalidInvite'));
      }
      setRedeeming(false);
    }
  };

  const handleTryDemo = async () => {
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

  const handleToggleLocale = () => {
    const nextLocale = locale === 'ar' ? 'en' : 'ar';
    void savePreferences({ locale: nextLocale });
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      <OfflineBanner />

      <header className="mx-auto flex w-full max-w-md items-center justify-between px-4 pt-4">
        <span className="text-[1.15rem] font-bold text-primary">{t('app.name')}</span>
        <Button variant="outline" size="sm" onClick={handleToggleLocale}>
          {locale === 'ar' ? 'EN' : 'عربي'}
        </Button>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-6 space-y-5">
        <section className="rounded-lg border border-border bg-surface p-6 space-y-5">
          <div className="space-y-2">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <KeyRound className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-ink">{t('auth.inviteTitle')}</h1>
            <p className="prose-limit text-[0.95rem] text-muted">{t('auth.inviteSubtitle')}</p>
          </div>

          {redeeming && token ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-border bg-bg p-4 text-[0.95rem] text-ink"
            >
              {isEn ? 'Checking your invite link...' : 'جارٍ التحقق من رابط الدعوة...'}
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="rounded-lg border border-border bg-danger-soft p-4 text-[0.95rem] text-danger"
              data-testid="invite-error-message"
            >
              {errorMessage}
            </div>
          ) : null}

          <form onSubmit={(e) => void handleSubmitCode(e)} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor="invite-code-input"
                className="block text-[0.95rem] font-medium text-ink"
              >
                {isEn ? 'Invite code' : 'رمز الدعوة'}
              </label>
              <input
                id="invite-code-input"
                type="text"
                autoComplete="one-time-code"
                dir="ltr"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="TAMREENAK-DEMO"
                disabled={redeeming || demoLoading}
                className="min-h-[48px] w-full rounded-lg border border-border bg-bg px-4 py-2.5 text-ink placeholder:text-muted focus:border-primary focus:outline-none"
                data-testid="invite-code-input"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={redeeming}
              disabled={demoLoading}
              data-testid="invite-submit-btn"
            >
              {isEn ? 'Enter with Invite Code' : 'الدخول برمز الدعوة'}
            </Button>
          </form>

          <div className="relative flex items-center py-1" aria-hidden="true">
            <div className="flex-grow border-t border-border" />
            <span className="mx-3 shrink-0 text-[0.875rem] text-muted">{isEn ? 'or' : 'أو'}</span>
            <div className="flex-grow border-t border-border" />
          </div>

          <Button
            type="button"
            variant="accent"
            size="lg"
            fullWidth
            loading={demoLoading}
            disabled={redeeming}
            onClick={() => void handleTryDemo()}
            data-testid="try-demo-patient-btn"
          >
            <Sparkles className="h-5 w-5" aria-hidden="true" />
            <span>{isEn ? 'Try Demo Patient' : 'تجربة فورية بحساب تجريبي'}</span>
          </Button>
        </section>

        <DisclaimerBanner />

        <footer className="flex justify-center pt-1">
          <Link
            to="/therapist"
            className="touch-target inline-flex items-center gap-2 rounded-lg px-4 py-2 text-[0.9rem] font-medium text-muted hover:bg-surface hover:text-ink ui-transition"
            data-testid="invite-therapist-link"
          >
            <Stethoscope className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>{t('nav.therapist')}</span>
          </Link>
        </footer>
      </main>
    </div>
  );
}
