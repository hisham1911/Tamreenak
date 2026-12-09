import { Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '@tamreenak/ui';
import { PatientShell } from '@/components/PatientShell';
import { useSessionAuth } from '@/features/auth/useSessionAuth';

export function InstallGuidePage() {
  const { t } = useTranslation();
  const { preferences } = useSessionAuth();
  const isEn = preferences.locale === 'en';

  return (
    <PatientShell title={isEn ? 'Install App' : 'تثبيت التطبيق'}>
      <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-soft text-primary">
          <Smartphone className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1>{isEn ? 'Add Tamreenak to your Home Screen' : 'أضف تمرينك إلى الشاشة الرئيسية'}</h1>
        <p className="text-[0.95rem] text-muted">
          {isEn
            ? 'In Safari (iOS), tap Share then Add to Home Screen. In Chrome (Android), tap the menu and select Install App.'
            : 'في سفاري (آيفون)، اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية. في كروم (أندرويد)، افتح القائمة واختر تثبيت التطبيق.'}
        </p>
        <Link to="/settings">
          <Button variant="secondary">{t('common.back')}</Button>
        </Link>
      </section>
    </PatientShell>
  );
}
