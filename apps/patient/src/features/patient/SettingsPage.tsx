import { Download, MessageCircle, Smartphone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  type Locale,
  type NumeralStyle,
  type TextSize,
  type ThemePreference,
} from '@tamreenak/core';
import { Button, Dialog, Switch } from '@tamreenak/ui';
import { PatientShell } from '@/components/PatientShell';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import {
  buildDoctorWhatsAppUrl,
  buildPatientQuestionMessage,
} from '@/features/reminders/whatsappLinks';
import { patientRepository } from '@/repositories';

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { patient, doctor, preferences, savePreferences, signOut, deleteAllPatientData } =
    useSessionAuth();

  const isEn = preferences.locale === 'en';
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const whatsappUrl = buildDoctorWhatsAppUrl(
    doctor.whatsapp_number || patient?.whatsapp_number || '',
    buildPatientQuestionMessage({
      patientName: patient?.name ?? 'Patient',
      doctorName: doctor.display_name,
      locale: preferences.locale,
    }),
  );

  const handleExport = async () => {
    const data = await patientRepository.exportMyData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tamreenak-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <PatientShell title={t('nav.settings')}>
      <div className="space-y-4">
        <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="text-[1rem] font-bold text-ink">
            {isEn ? 'Language & Display' : 'اللغة والعرض'}
          </h2>

          <div className="grid grid-cols-2 gap-2">
            {(['ar', 'en'] as Locale[]).map((loc) => (
              <Button
                key={loc}
                variant={preferences.locale === loc ? 'primary' : 'secondary'}
                onClick={() => void savePreferences({ locale: loc })}
              >
                {loc === 'ar' ? 'العربية' : 'English'}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['western', 'eastern'] as NumeralStyle[]).map((style) => (
              <Button
                key={style}
                variant={preferences.numeral_style === style ? 'primary' : 'secondary'}
                onClick={() => void savePreferences({ numeral_style: style })}
              >
                {style === 'western' ? '123' : '١٢٣'}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['sm', 'md', 'lg'] as TextSize[]).map((sz) => (
              <Button
                key={sz}
                variant={preferences.text_size === sz ? 'primary' : 'secondary'}
                onClick={() => void savePreferences({ text_size: sz })}
              >
                {sz.toUpperCase()}
              </Button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(['light', 'dark', 'system'] as ThemePreference[]).map((thm) => (
              <Button
                key={thm}
                variant={preferences.theme === thm ? 'primary' : 'secondary'}
                onClick={() => void savePreferences({ theme: thm })}
              >
                {thm}
              </Button>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
          <h2 className="text-[1rem] font-bold text-ink">
            {isEn ? 'Audio & Haptics' : 'الصوت والاهتزاز'}
          </h2>

          <div className="flex items-center justify-between">
            <span>{isEn ? 'Sound cues' : 'التنبيه الصوتي'}</span>
            <Switch
              checked={preferences.sound_enabled}
              onCheckedChange={(v) => void savePreferences({ sound_enabled: v })}
            />
          </div>

          <div className="flex items-center justify-between">
            <span>{isEn ? 'Vibration' : 'الاهتزاز'}</span>
            <Switch
              checked={preferences.vibration_enabled}
              onCheckedChange={(v) => void savePreferences({ vibration_enabled: v })}
            />
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
          <h2 className="text-[1rem] font-bold text-ink">
            {isEn ? 'Your Doctor & Clinic' : 'طبيبك والعيادة'}
          </h2>
          <p className="text-[0.95rem] font-medium text-ink">
            {doctor.display_name} · {doctor.clinic_name}
          </p>
          {whatsappUrl ? (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-bg px-4 py-2.5 font-semibold text-primary"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? 'Message your doctor on WhatsApp' : 'راسل طبيبك عبر واتساب'}</span>
            </a>
          ) : null}

          <Link
            to="/install"
            className="touch-target inline-flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-bg px-4 py-2.5 font-semibold text-ink"
          >
            <Smartphone className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? 'Install App Guide' : 'دليل التثبيت'}</span>
          </Link>
        </section>

        <section className="rounded-lg border border-border bg-surface p-4 space-y-2.5">
          <Button variant="secondary" fullWidth onClick={() => void handleExport()}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? 'Export my data (JSON)' : 'تصدير بياناتي (JSON)'}</span>
          </Button>
          <Button variant="danger" fullWidth onClick={() => setDeleteDialogOpen(true)}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? 'Delete my data' : 'حذف جميع بياناتي'}</span>
          </Button>
          <Button
            variant="ghost"
            fullWidth
            onClick={() => void signOut().then(() => navigate('/invite'))}
          >
            {t('auth.signOut')}
          </Button>
        </section>
      </div>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={isEn ? 'Delete all data?' : 'حذف جميع البيانات؟'}
      >
        <div className="space-y-4">
          <p className="text-[0.9rem] text-muted">
            {isEn
              ? 'This permanently removes your logs and settings from this account.'
              : 'سيؤدي هذا إلى حذف سجلاتك وإعداداتك نهائياً.'}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" fullWidth onClick={() => setDeleteDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              fullWidth
              disabled={deleting}
              onClick={async () => {
                setDeleting(true);
                await deleteAllPatientData();
                navigate('/invite', { replace: true });
              }}
            >
              {isEn ? 'Confirm Delete' : 'تأكيد الحذف'}
            </Button>
          </div>
        </div>
      </Dialog>
    </PatientShell>
  );
}
