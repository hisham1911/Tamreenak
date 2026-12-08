import { ArrowLeft, BellRing, CheckCircle2, Smartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PatientShell } from '@/components/layout/PatientShell';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import { isStandalonePwa } from '@/features/reminders/reminderService';

function IosShareIconSvg() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <rect
        x="6"
        y="6"
        width="52"
        height="52"
        rx="12"
        fill="var(--bg)"
        stroke="var(--border)"
        strokeWidth="2"
      />
      <rect
        x="18"
        y="26"
        width="28"
        height="24"
        rx="4"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.5"
      />
      <path
        d="M32 36 V14 M24 22 L32 14 L40 22"
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IosAddHomeSvg() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <rect
        x="6"
        y="6"
        width="52"
        height="52"
        rx="12"
        fill="var(--bg)"
        stroke="var(--border)"
        strokeWidth="2"
      />
      <rect
        x="18"
        y="18"
        width="28"
        height="28"
        rx="6"
        fill="var(--primary-soft)"
        stroke="var(--primary)"
        strokeWidth="2.2"
      />
      <path
        d="M32 25 V39 M25 32 H39"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function AndroidInstallSvg() {
  return (
    <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" aria-hidden="true">
      <rect
        x="14"
        y="8"
        width="36"
        height="48"
        rx="7"
        fill="var(--bg)"
        stroke="var(--border)"
        strokeWidth="2"
      />
      <circle cx="43" cy="17" r="1.8" fill="var(--ink)" />
      <circle cx="43" cy="22" r="1.8" fill="var(--ink)" />
      <circle cx="43" cy="27" r="1.8" fill="var(--ink)" />
      <rect
        x="21"
        y="34"
        width="22"
        height="14"
        rx="4"
        fill="var(--primary-soft)"
        stroke="var(--primary)"
        strokeWidth="1.8"
      />
      <path
        d="M32 37 V44 M28.5 41 L32 44.5 L35.5 41"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function InstallGuidePage() {
  const { t } = useTranslation();
  const { preferences } = useSessionAuth();
  const isEn = preferences.locale === 'en';
  const installed = isStandalonePwa();

  return (
    <PatientShell title={t('app.name')}>
      <div className="space-y-5" data-testid="install-guide-page">
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-ink">{t('install.title')}</h1>
            {installed ? (
              <Badge variant="success">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{t('install.alreadyInstalled')}</span>
              </Badge>
            ) : null}
          </div>
          <p className="prose-limit text-[0.95rem] text-muted">
            {isEn
              ? 'Save Tamreenak on your phone screen so your exercises open in one tap and work without internet.'
              : 'ثبّت تمرينك على شاشة هاتفك لتفتح تمارينك بلمسة واحدة وتعمل حتى بدون اتصال بالإنترنت.'}
          </p>
        </section>

        {/* iPhone Safari Section */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-[1.15rem] font-semibold text-ink">
              {isEn ? 'iPhone / iPad (Safari)' : 'آيفون / آيباد (سفاري)'}
            </h2>
          </div>

          <div className="divide-y divide-border">
            <div className="flex items-center gap-4 pb-3.5">
              <IosShareIconSvg />
              <div className="space-y-1">
                <p className="font-semibold text-ink">
                  {isEn ? 'Step 1: Tap Share' : 'الخطوة 1: اضغط زر المشاركة'}
                </p>
                <p className="prose-limit text-[0.9rem] text-muted">
                  {isEn
                    ? 'Open Tamreenak in Safari and tap the Share icon at the bottom of the screen.'
                    : 'افتح تمرينك في متصفح سفاري، ثم اضغط على أيقونة المشاركة أسفل الشاشة.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4 pt-3.5">
              <IosAddHomeSvg />
              <div className="space-y-1">
                <p className="font-semibold text-ink">
                  {isEn
                    ? 'Step 2: Add to Home Screen'
                    : 'الخطوة 2: اختر «إضافة إلى الشاشة الرئيسية»'}
                </p>
                <p className="prose-limit text-[0.9rem] text-muted">{t('install.iosSteps')}</p>
              </div>
            </div>
          </div>

          <aside className="flex items-start gap-3 rounded-lg bg-primary-soft px-4 py-3.5 text-[0.9rem] text-ink">
            <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="prose-limit">
              {isEn
                ? 'Honest note for iPhone: Apple iOS only allows Web Push reminders after you add Tamreenak to your Home Screen and open it from that icon.'
                : 'ملاحظة صريحة لمستخدمي آيفون: يتطلب نظام iOS إضافة التطبيق إلى الشاشة الرئيسية وفتحه من الأيقونة أولاً لتفعيل إشعارات التذكير.'}
            </p>
          </aside>
        </section>

        {/* Android Chrome Section */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-[1.15rem] font-semibold text-ink">
              {isEn ? 'Android (Chrome)' : 'أندرويد (متصفح كروم)'}
            </h2>
          </div>

          <div className="flex items-center gap-4">
            <AndroidInstallSvg />
            <div className="space-y-1">
              <p className="font-semibold text-ink">
                {isEn ? 'Tap Menu → Install app' : 'افتح القائمة ← تثبيت التطبيق'}
              </p>
              <p className="prose-limit text-[0.9rem] text-muted">{t('install.androidSteps')}</p>
            </div>
          </div>
        </section>

        <Link to="/" className="block">
          <Button variant="secondary" size="md" fullWidth>
            <ArrowLeft className="h-5 w-5 rtl-mirror" aria-hidden="true" />
            <span>{t('safety.returnHome')}</span>
          </Button>
        </Link>
      </div>
    </PatientShell>
  );
}
