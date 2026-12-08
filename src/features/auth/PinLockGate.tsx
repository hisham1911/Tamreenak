import { Delete, LockKeyhole } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { Button } from '@/components/ui/Button';
import { formatDigits } from '@/i18n/formatters';
import { useSessionAuth } from './useSessionAuth';

export interface PinLockGateProps {
  children: ReactNode;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function PinLockGate({ children }: PinLockGateProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    authSession,
    preferences,
    loading,
    initialized,
    unlockedInMemory,
    unlockWithPin,
    forgotPinAndSignOut,
  } = useSessionAuth();

  const [digits, setDigits] = useState('');
  const [checking, setChecking] = useState(false);
  const [pinError, setPinError] = useState(false);
  const [resetting, setResetting] = useState(false);

  const locale = preferences.locale;
  const numeralStyle = preferences.numeral_style;
  const isEn = locale === 'en';

  const isLocked =
    initialized &&
    !loading &&
    authSession?.role === 'patient' &&
    preferences.pin_hash !== null &&
    !unlockedInMemory;

  const submitPin = useCallback(
    async (candidate: string) => {
      if (checking || candidate.length !== 4) return;
      setChecking(true);
      setPinError(false);
      try {
        const ok = await unlockWithPin(candidate);
        if (!ok) {
          setPinError(true);
          setDigits('');
        }
      } finally {
        setChecking(false);
      }
    },
    [checking, unlockWithPin],
  );

  const appendDigit = useCallback(
    (d: string) => {
      if (checking || resetting) return;
      setPinError(false);
      setDigits((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          void submitPin(next);
        }
        return next;
      });
    },
    [checking, resetting, submitPin],
  );

  const removeDigit = useCallback(() => {
    if (checking || resetting) return;
    setPinError(false);
    setDigits((prev) => prev.slice(0, -1));
  }, [checking, resetting]);

  useEffect(() => {
    if (!isLocked) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        appendDigit(event.key);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        removeDigit();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [appendDigit, isLocked, removeDigit]);

  if (!isLocked) {
    return <>{children}</>;
  }

  const handleForgotPin = async () => {
    if (resetting) return;
    setResetting(true);
    try {
      await forgotPinAndSignOut();
      navigate('/invite', { replace: true });
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col" data-testid="pin-lock-gate">
      <OfflineBanner />

      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-8">
        <section className="rounded-lg border border-border bg-surface p-6 space-y-6 text-center">
          <div className="space-y-2">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <LockKeyhole className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-ink">{t('auth.pinTitle')}</h1>
            <p className="text-[0.95rem] text-muted">{t('auth.pinPrompt')}</p>
          </div>

          <div
            className="flex items-center justify-center gap-3"
            dir="ltr"
            aria-label={
              isEn ? `${digits.length} of 4 digits entered` : `تم إدخال ${digits.length} من 4 أرقام`
            }
          >
            {[0, 1, 2, 3].map((slot) => {
              const filled = slot < digits.length;
              return (
                <span
                  key={slot}
                  className={[
                    'h-4 w-4 rounded-full border-2 ui-transition',
                    filled ? 'border-primary bg-primary' : 'border-border bg-bg',
                  ].join(' ')}
                />
              );
            })}
          </div>

          {pinError ? (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft px-3 py-2 text-[0.95rem] font-medium text-danger"
              data-testid="pin-error-message"
            >
              {t('auth.pinError')}
            </p>
          ) : null}

          <div className="grid grid-cols-3 gap-2.5" dir="ltr">
            {KEYPAD_DIGITS.map((d) => (
              <button
                key={d}
                type="button"
                disabled={checking || resetting}
                onClick={() => appendDigit(d)}
                aria-label={formatDigits(d, numeralStyle)}
                className="min-h-[56px] min-w-[56px] rounded-lg border border-border bg-bg text-[1.25rem] font-semibold text-ink tabular-nums hover:bg-surface-2 active:bg-primary-soft ui-transition"
              >
                {formatDigits(d, numeralStyle)}
              </button>
            ))}

            <button
              type="button"
              disabled={checking || resetting || digits.length === 0}
              onClick={() => {
                setDigits('');
                setPinError(false);
              }}
              className="min-h-[56px] min-w-[56px] rounded-lg border border-border bg-surface-2 text-[0.9rem] font-medium text-muted hover:text-ink disabled:opacity-40 ui-transition"
            >
              {isEn ? 'Clear' : 'مسح'}
            </button>

            <button
              type="button"
              disabled={checking || resetting}
              onClick={() => appendDigit('0')}
              aria-label={formatDigits('0', numeralStyle)}
              className="min-h-[56px] min-w-[56px] rounded-lg border border-border bg-bg text-[1.25rem] font-semibold text-ink tabular-nums hover:bg-surface-2 active:bg-primary-soft ui-transition"
            >
              {formatDigits('0', numeralStyle)}
            </button>

            <button
              type="button"
              disabled={checking || resetting || digits.length === 0}
              onClick={removeDigit}
              aria-label={isEn ? 'Backspace' : 'حذف رقم'}
              className="min-h-[56px] min-w-[56px] inline-flex items-center justify-center rounded-lg border border-border bg-surface-2 text-ink hover:bg-border disabled:opacity-40 ui-transition"
            >
              <Delete className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="md"
            fullWidth
            loading={resetting}
            onClick={() => void handleForgotPin()}
            data-testid="pin-forgot-btn"
          >
            {isEn ? 'Forgot PIN' : 'نسيت الرمز'}
          </Button>
        </section>
      </main>
    </div>
  );
}
