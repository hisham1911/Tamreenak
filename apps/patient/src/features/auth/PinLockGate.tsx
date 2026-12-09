import { Delete, LockKeyhole } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatDigits } from '@tamreenak/core';
import { Button } from '@tamreenak/ui';
import { OfflineBanner } from '@/components/OfflineBanner';
import { useSessionAuth } from './useSessionAuth';

export interface PinLockGateProps {
  children: ReactNode;
}

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function PinLockGate({ children }: PinLockGateProps) {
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
        if (next.length === 4) void submitPin(next);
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

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col" data-testid="pin-lock-gate">
      <OfflineBanner />
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-4 py-8">
        <section className="rounded-lg border border-border bg-surface p-6 space-y-6 text-center">
          <div className="space-y-2">
            <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <LockKeyhole className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="text-ink">{isEn ? 'Enter App PIN' : 'أدخل رمز القفل'}</h1>
            <p className="text-[0.9rem] text-muted">
              {isEn ? 'Enter your 4-digit PIN to continue.' : 'أدخل رمز القفل المكوّن من ٤ أرقام.'}
            </p>
          </div>

          <div className="flex items-center justify-center gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={[
                  'h-4 w-4 rounded-full border-2 transition-colors',
                  idx < digits.length ? 'border-primary bg-primary' : 'border-border bg-bg',
                ].join(' ')}
              />
            ))}
          </div>

          {pinError ? (
            <p role="alert" className="text-[0.9rem] font-medium text-danger">
              {isEn ? 'Incorrect PIN.' : 'رمز القفل غير صحيح.'}
            </p>
          ) : null}

          <div className="grid grid-cols-3 gap-2.5" dir="ltr">
            {KEYPAD_DIGITS.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => appendDigit(d)}
                className="touch-target rounded-lg border border-border bg-bg text-[1.2rem] font-bold text-ink hover:bg-surface-2 tabular-nums"
              >
                {formatDigits(d, numeralStyle)}
              </button>
            ))}
            <div />
            <button
              type="button"
              onClick={() => appendDigit('0')}
              className="touch-target rounded-lg border border-border bg-bg text-[1.2rem] font-bold text-ink hover:bg-surface-2 tabular-nums"
            >
              {formatDigits('0', numeralStyle)}
            </button>
            <button
              type="button"
              onClick={removeDigit}
              aria-label={isEn ? 'Backspace' : 'حذف'}
              className="touch-target inline-flex items-center justify-center rounded-lg border border-border bg-bg text-ink hover:bg-surface-2"
            >
              <Delete className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <Button
            variant="ghost"
            size="md"
            fullWidth
            disabled={resetting}
            onClick={async () => {
              setResetting(true);
              await forgotPinAndSignOut();
              navigate('/invite', { replace: true });
            }}
          >
            {isEn ? 'Forgot PIN? Re-link invite' : 'نسيت الرمز؟ أعد الربط برمز الدعوة'}
          </Button>
        </section>
      </main>
    </div>
  );
}
