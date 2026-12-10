import { Sparkles, Stethoscope } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { DEMO_CLINICIAN_EMAIL } from '@tamreenak/content';
import { Button } from '@tamreenak/ui';
import { clinicRepository, isLocalDemoMode } from '@/repositories';

export interface LoginPageProps {
  onAuthenticated: () => void;
}

export function LoginPage({ onAuthenticated }: LoginPageProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isEn = i18n.language === 'en';

  const [email, setEmail] = useState(DEMO_CLINICIAN_EMAIL);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await clinicRepository.signInWithEmail(email.trim(), password);
      onAuthenticated();
      navigate('/', { replace: true });
    } catch {
      setError(t('auth.error'));
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      await clinicRepository.signInWithDemoMagicLink();
      onAuthenticated();
      navigate('/', { replace: true });
    } catch {
      setError(t('auth.error'));
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-ink flex items-center justify-center p-4">
      <section className="w-full max-w-md rounded-lg border border-border bg-surface p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Stethoscope className="h-6 w-6" aria-hidden="true" />
          </div>
          <Button variant="ghost" onClick={() => void i18n.changeLanguage(isEn ? 'ar' : 'en')}>
            {isEn ? 'العربية' : 'English'}
          </Button>
        </div>

        <div className="space-y-1">
          <h1>{t('auth.title')}</h1>
          <p className="text-[0.9rem] text-muted">{t('auth.subtitle')}</p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="clinic-email" className="block text-[0.875rem] font-medium">
              {t('auth.email')}
            </label>
            <input
              id="clinic-email"
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-md border border-border bg-bg px-3 py-2.5 text-[0.95rem]"
              required
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="clinic-password" className="block text-[0.875rem] font-medium">
              {t('auth.password')}
            </label>
            <input
              id="clinic-password"
              type="password"
              dir="ltr"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-md border border-border bg-bg px-3 py-2.5 text-[0.95rem]"
              required
            />
          </div>

          {error ? (
            <p role="alert" className="text-[0.875rem] font-medium text-danger">
              {error}
            </p>
          ) : null}

          <Button type="submit" variant="primary" size="lg" fullWidth disabled={loading}>
            {loading ? t('common.loading') : t('auth.signIn')}
          </Button>
        </form>

        {import.meta.env.DEV || isLocalDemoMode ? (
          <div className="border-t border-border pt-4 space-y-2">
            <Button
              variant="secondary"
              size="lg"
              fullWidth
              disabled={loading}
              onClick={() => void handleDemoLogin()}
              data-testid="clinic-demo-login-btn"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>{t('auth.demoLogin')}</span>
            </Button>
            {isLocalDemoMode ? (
              <p className="text-center text-[0.8rem] text-muted">
                {isEn
                  ? 'Demo data is stored in this browser only. Sign in with doctor@demo.local / demo1234.'
                  : 'بيانات التجربة محفوظة في هذا المتصفح فقط. الدخول: doctor@demo.local / demo1234'}
              </p>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
