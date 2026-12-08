import { Bell, Download, Lock, MessageCircle, Smartphone, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { PatientShell } from '@/components/layout/PatientShell';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Switch } from '@/components/ui/Switch';
import { DEMO_WHATSAPP_NUMBER } from '@/data/catalog/exercises.seed';
import { isValidPinFormat, useSessionAuth } from '@/features/auth/useSessionAuth';
import {
  subscribeToWebPush,
  type WebPushSubscribeResult,
} from '@/features/reminders/reminderService';
import {
  buildPatientQuestionWhatsAppMessage,
  buildTherapistWhatsAppUrl,
} from '@/features/reminders/whatsappLinks';
import { formatDigits, formatTimeHHmm } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type {
  Locale,
  NumeralStyle,
  SessionWithItems,
  TextSizePreset,
  ThemeMode,
} from '@/types/domain';

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    authSession,
    patient,
    preferences,
    savePreferences,
    updatePatientSettings,
    setPin,
    clearPin,
    deleteAllPatientData,
  } = useSessionAuth();

  const locale = preferences.locale;
  const numeralStyle = preferences.numeral_style;
  const isEn = locale === 'en';
  const patientId = authSession?.patient_id ?? patient?.id ?? null;

  const [sessions, setSessions] = useState<SessionWithItems[]>([]);
  const [reminderDrafts, setReminderDrafts] = useState<Record<string, string>>({});
  const [savingReminderId, setSavingReminderId] = useState<string | null>(null);
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);

  const [pushStatus, setPushStatus] = useState<WebPushSubscribeResult | null>(null);
  const [pushLoading, setPushLoading] = useState(false);

  const [quietStart, setQuietStart] = useState(
    patient?.quiet_hours_start ?? preferences.quiet_hours_start,
  );
  const [quietEnd, setQuietEnd] = useState(patient?.quiet_hours_end ?? preferences.quiet_hours_end);
  const [quietSaved, setQuietSaved] = useState(false);

  // PIN management state
  const [pinDialogOpen, setPinDialogOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinSaving, setPinSaving] = useState(false);

  // Export & Delete state
  const [exporting, setExporting] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!patientId) return;
    const repo = await getRepository();
    const bundle = await repo.getActiveProgramBundle(patientId);
    const activeSessions = bundle?.sessions ?? [];
    setSessions(activeSessions);
    const initialDrafts: Record<string, string> = {};
    for (const sess of activeSessions) {
      initialDrafts[sess.id] = sess.reminder_times[0] ?? '08:00';
    }
    setReminderDrafts(initialDrafts);
  }, [patientId]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    setQuietStart(patient?.quiet_hours_start ?? preferences.quiet_hours_start);
    setQuietEnd(patient?.quiet_hours_end ?? preferences.quiet_hours_end);
  }, [
    patient?.quiet_hours_end,
    patient?.quiet_hours_start,
    preferences.quiet_hours_end,
    preferences.quiet_hours_start,
  ]);

  const handleLocaleChange = async (nextLocale: Locale) => {
    await savePreferences({ locale: nextLocale });
    await updatePatientSettings({ locale: nextLocale });
  };

  const handleNumeralChange = async (nextStyle: NumeralStyle) => {
    await savePreferences({ numeral_style: nextStyle });
    await updatePatientSettings({ numeral_style: nextStyle });
  };

  const handleTextSizeChange = async (nextSize: TextSizePreset) => {
    await savePreferences({ text_size: nextSize });
    await updatePatientSettings({ text_size: nextSize });
  };

  const handleThemeChange = async (nextTheme: ThemeMode) => {
    await savePreferences({ theme: nextTheme });
  };

  const handleSaveReminderTime = async (sessionId: string) => {
    const timeValue = (reminderDrafts[sessionId] ?? '').trim();
    if (!/^\d{2}:\d{2}$/.test(timeValue)) return;
    setSavingReminderId(sessionId);
    setReminderFeedback(null);
    try {
      const repo = await getRepository();
      await repo.updateSessionReminderTimes(sessionId, [timeValue]);
      setSessions((prev) =>
        prev.map((s) => (s.id === sessionId ? { ...s, reminder_times: [timeValue] } : s)),
      );
      setReminderFeedback(isEn ? 'Reminder time saved.' : 'تم حفظ وقت التذكير.');
    } finally {
      setSavingReminderId(null);
    }
  };

  const handleEnablePush = async () => {
    if (!patientId || pushLoading) return;
    setPushLoading(true);
    try {
      const result = await subscribeToWebPush(patientId);
      setPushStatus(result);
    } finally {
      setPushLoading(false);
    }
  };

  const handleSaveQuietHours = async (event: FormEvent) => {
    event.preventDefault();
    setQuietSaved(false);
    await savePreferences({
      quiet_hours_start: quietStart,
      quiet_hours_end: quietEnd,
    });
    await updatePatientSettings({
      quiet_hours_start: quietStart,
      quiet_hours_end: quietEnd,
    });
    setQuietSaved(true);
  };

  const handleSavePin = async (event: FormEvent) => {
    event.preventDefault();
    setPinError(null);
    if (!isValidPinFormat(pinInput)) {
      setPinError(isEn ? 'Please enter exactly 4 digits.' : 'يُرجى إدخال 4 أرقام بالضبط.');
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinError(isEn ? 'PIN entries do not match.' : 'الرمزان غير متطابقين.');
      return;
    }
    setPinSaving(true);
    try {
      await setPin(pinInput);
      setPinInput('');
      setPinConfirm('');
      setPinDialogOpen(false);
    } finally {
      setPinSaving(false);
    }
  };

  const handleExportJson = async () => {
    if (!patientId || exporting) return;
    setExporting(true);
    try {
      const repo = await getRepository();
      const data = await repo.exportPatientData(patientId);
      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tamreenak-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmDeleteAll = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      try {
        window.localStorage.removeItem('tamreenak:active-player-snapshot');
      } catch {
        // Ignore storage errors
      }
      const { usePlayerStore } = await import('@/features/player/playerStore');
      usePlayerStore.getState().resetPlayer();
      await deleteAllPatientData();
      setDeleteDialogOpen(false);
      navigate('/invite', { replace: true });
    } finally {
      setDeleting(false);
    }
  };

  const whatsappUrl = buildTherapistWhatsAppUrl({
    whatsappNumber: patient?.whatsapp_number ?? DEMO_WHATSAPP_NUMBER,
    message: buildPatientQuestionWhatsAppMessage({
      locale,
      patientName: patient?.name,
    }),
  });

  const pushMessage = (() => {
    if (!pushStatus) return null;
    if (pushStatus.ok) {
      return isEn
        ? 'Push reminders are enabled on this device.'
        : 'تم تفعيل إشعارات التذكير على هذا الجهاز.';
    }
    if (pushStatus.reason === 'ios_needs_install') {
      return t('reminders.iosInstallHint');
    }
    if (pushStatus.reason === 'denied') {
      return t('reminders.pushDenied');
    }
    if (pushStatus.reason === 'missing_vapid_key') {
      return isEn
        ? 'Server push key is not configured in this offline/local mode; in-app and calendar (.ics) reminders are active.'
        : 'مفتاح الإشعارات السحابية غير مُعد في الوضع المحلي؛ يمكنك الاعتماد على التذكير داخل التطبيق والتقويم (.ics).';
    }
    return t('reminders.pushUnsupported');
  })();

  return (
    <PatientShell title={t('app.name')}>
      <div className="space-y-5" data-testid="settings-page">
        <section className="space-y-1">
          <h1 className="text-ink">{t('settings.title')}</h1>
          {patient ? <p className="text-[0.95rem] text-muted">{patient.name}</p> : null}
        </section>

        {/* Display, Language, Numerals, Text Size & Theme */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-5">
          <div className="space-y-2">
            <p className="font-semibold text-ink">{t('settings.language')}</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'ar', label: 'العربية (RTL)' },
                  { value: 'en', label: 'English (LTR)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={locale === opt.value}
                  onClick={() => void handleLocaleChange(opt.value)}
                  data-testid={`setting-locale-${opt.value}`}
                  className={[
                    'min-h-[48px] rounded-lg border px-3 py-2 font-semibold ui-transition',
                    locale === opt.value
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-bg text-ink hover:bg-surface-2',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-ink">{t('settings.numeralStyle')}</p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: 'western', label: t('settings.westernDigits') },
                  { value: 'eastern', label: t('settings.easternDigits') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={numeralStyle === opt.value}
                  onClick={() => void handleNumeralChange(opt.value)}
                  data-testid={`setting-numeral-${opt.value}`}
                  className={[
                    'min-h-[48px] rounded-lg border px-3 py-2 text-[0.95rem] font-semibold ui-transition',
                    numeralStyle === opt.value
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-bg text-ink hover:bg-surface-2',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-ink">{t('settings.textSize')}</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'sm', label: t('settings.sizeSm') },
                  { value: 'md', label: t('settings.sizeMd') },
                  { value: 'lg', label: t('settings.sizeLg') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={preferences.text_size === opt.value}
                  onClick={() => void handleTextSizeChange(opt.value)}
                  data-testid={`setting-textsize-${opt.value}`}
                  className={[
                    'min-h-[48px] rounded-lg border px-2 py-2 text-[0.9rem] font-semibold ui-transition',
                    preferences.text_size === opt.value
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-bg text-ink hover:bg-surface-2',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-semibold text-ink">{t('settings.theme')}</p>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: 'light', label: t('settings.themeLight') },
                  { value: 'dark', label: t('settings.themeDark') },
                  { value: 'system', label: t('settings.themeSystem') },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={preferences.theme === opt.value}
                  onClick={() => void handleThemeChange(opt.value)}
                  data-testid={`setting-theme-${opt.value}`}
                  className={[
                    'min-h-[48px] rounded-lg border px-3 py-2 text-[0.95rem] font-semibold ui-transition',
                    preferences.theme === opt.value
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border bg-bg text-ink hover:bg-surface-2',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Sound, Voice, Vibration */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <div className="flex items-center justify-between gap-3 py-1">
            <label htmlFor="pref-sound" className="cursor-pointer font-medium text-ink">
              {t('settings.sound')}
            </label>
            <Switch
              id="pref-sound"
              checked={preferences.sound_enabled}
              onCheckedChange={(checked) => void savePreferences({ sound_enabled: checked })}
              ariaLabel={t('settings.sound')}
            />
          </div>

          <div className="border-t border-border pt-3 flex items-center justify-between gap-3">
            <label htmlFor="pref-voice" className="cursor-pointer font-medium text-ink">
              {t('settings.voice')}
            </label>
            <Switch
              id="pref-voice"
              checked={preferences.voice_enabled}
              onCheckedChange={(checked) => void savePreferences({ voice_enabled: checked })}
              ariaLabel={t('settings.voice')}
            />
          </div>

          <div className="border-t border-border pt-3 flex items-center justify-between gap-3">
            <label htmlFor="pref-vibration" className="cursor-pointer font-medium text-ink">
              {t('settings.vibration')}
            </label>
            <Switch
              id="pref-vibration"
              checked={preferences.vibration_enabled}
              onCheckedChange={(checked) => void savePreferences({ vibration_enabled: checked })}
              ariaLabel={t('settings.vibration')}
            />
          </div>
        </section>

        {/* Reminders & Quiet Hours */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-[1.1rem] font-semibold text-ink">{t('settings.reminders')}</h2>
          </div>

          {sessions.length > 0 ? (
            <div className="divide-y divide-border">
              {sessions.map((session) => {
                const label = isEn ? session.name_en : session.name_ar;
                const timeValue =
                  reminderDrafts[session.id] ?? session.reminder_times[0] ?? '08:00';
                return (
                  <div
                    key={session.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                  >
                    <label htmlFor={`reminder-time-${session.id}`} className="font-medium text-ink">
                      {label}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id={`reminder-time-${session.id}`}
                        type="time"
                        dir="ltr"
                        value={timeValue}
                        onChange={(e) =>
                          setReminderDrafts((prev) => ({
                            ...prev,
                            [session.id]: e.target.value,
                          }))
                        }
                        className="min-h-[48px] rounded-md border border-border bg-bg px-3 text-ink tabular-nums"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={savingReminderId === session.id}
                        onClick={() => void handleSaveReminderTime(session.id)}
                      >
                        {t('common.save')}
                      </Button>
                    </div>
                  </div>
                );
              })}
              {reminderFeedback ? (
                <p className="pt-2 text-[0.9rem] font-medium text-success">{reminderFeedback}</p>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="primary"
              size="md"
              fullWidth
              loading={pushLoading}
              onClick={() => void handleEnablePush()}
              data-testid="settings-enable-push-btn"
            >
              <Bell className="h-5 w-5" aria-hidden="true" />
              <span>{t('reminders.enablePush')}</span>
            </Button>

            {pushMessage ? (
              <div className="rounded-lg bg-primary-soft px-4 py-3 text-[0.9rem] text-ink space-y-2">
                <p>{pushMessage}</p>
                {pushStatus?.reason === 'ios_needs_install' ? (
                  <Link
                    to="/install"
                    className="min-h-[48px] inline-flex items-center gap-1.5 font-semibold text-primary underline"
                  >
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                    <span>{t('settings.installGuideLink')}</span>
                  </Link>
                ) : null}
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(e) => void handleSaveQuietHours(e)}
            className="space-y-3 border-t border-border pt-4"
          >
            <p className="font-semibold text-ink">
              {t('settings.quietHours')} (
              <span className="tabular-nums">
                {formatTimeHHmm(quietStart, locale, numeralStyle)} –{' '}
                {formatTimeHHmm(quietEnd, locale, numeralStyle)}
              </span>
              )
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="quiet-start" className="block text-[0.875rem] text-muted">
                  {isEn ? 'From' : 'من'}
                </label>
                <input
                  id="quiet-start"
                  type="time"
                  dir="ltr"
                  value={quietStart}
                  onChange={(e) => setQuietStart(e.target.value)}
                  className="min-h-[48px] w-full rounded-lg border border-border bg-bg px-3 text-ink tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="quiet-end" className="block text-[0.875rem] text-muted">
                  {isEn ? 'To' : 'إلى'}
                </label>
                <input
                  id="quiet-end"
                  type="time"
                  dir="ltr"
                  value={quietEnd}
                  onChange={(e) => setQuietEnd(e.target.value)}
                  className="min-h-[48px] w-full rounded-lg border border-border bg-bg px-3 text-ink tabular-nums"
                />
              </div>
            </div>
            <Button type="submit" variant="outline" size="md" fullWidth>
              {t('common.save')}
            </Button>
            {quietSaved ? (
              <p className="text-[0.9rem] font-medium text-success">
                {isEn ? 'Quiet hours updated.' : 'تم تحديث ساعات الهدوء.'}
              </p>
            ) : null}
          </form>
        </section>

        {/* Privacy 4-digit PIN Lock */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-[1.1rem] font-semibold text-ink">{t('settings.pinLock')}</h2>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => {
                setPinInput('');
                setPinConfirm('');
                setPinError(null);
                setPinDialogOpen(true);
              }}
              data-testid="settings-pin-setup-btn"
            >
              {preferences.pin_hash ? t('settings.changePin') : t('settings.setPin')}
            </Button>

            {preferences.pin_hash ? (
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={() => void clearPin()}
                data-testid="settings-pin-disable-btn"
              >
                {t('settings.disablePin')}
              </Button>
            ) : null}
          </div>
        </section>

        {/* Contact Therapist & Install Guide */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="touch-target w-full inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-bg px-4 py-3 font-semibold text-primary hover:bg-surface-2 ui-transition"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span>{t('safety.whatsappTherapist')}</span>
          </a>

          <Link to="/install" className="block">
            <Button variant="outline" size="md" fullWidth>
              <Smartphone className="h-5 w-5 text-primary" aria-hidden="true" />
              <span>{t('settings.installGuideLink')}</span>
            </Button>
          </Link>
        </section>

        {/* Data Export & Delete */}
        <section className="rounded-lg border border-border bg-surface p-5 space-y-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            loading={exporting}
            onClick={() => void handleExportJson()}
            data-testid="settings-export-json-btn"
          >
            <Download className="h-5 w-5 text-primary" aria-hidden="true" />
            <span>{t('settings.exportData')}</span>
          </Button>

          <Button
            type="button"
            variant="danger"
            size="md"
            fullWidth
            onClick={() => setDeleteDialogOpen(true)}
            data-testid="settings-delete-data-btn"
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            <span>{t('settings.deleteData')}</span>
          </Button>
        </section>
      </div>

      {/* PIN Setup Dialog */}
      <Dialog
        open={pinDialogOpen}
        onOpenChange={setPinDialogOpen}
        title={preferences.pin_hash ? t('settings.changePin') : t('settings.setPin')}
        description={t('auth.pinPrompt')}
      >
        <form onSubmit={(e) => void handleSavePin(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-pin-input" className="block text-[0.9rem] font-medium text-ink">
              {isEn ? 'New 4-digit PIN' : 'الرمز الجديد (4 أرقام)'}
            </label>
            <input
              id="new-pin-input"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              dir="ltr"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={formatDigits('1234', numeralStyle)}
              className="min-h-[48px] w-full rounded-lg border border-border bg-surface px-4 text-center text-[1.25rem] tracking-widest text-ink tabular-nums focus:border-primary focus:outline-none"
              data-testid="pin-setup-input"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-pin-input" className="block text-[0.9rem] font-medium text-ink">
              {isEn ? 'Confirm PIN' : 'تأكيد الرمز'}
            </label>
            <input
              id="confirm-pin-input"
              type="password"
              inputMode="numeric"
              pattern="\d{4}"
              maxLength={4}
              dir="ltr"
              value={pinConfirm}
              onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={formatDigits('1234', numeralStyle)}
              className="min-h-[48px] w-full rounded-lg border border-border bg-surface px-4 text-center text-[1.25rem] tracking-widest text-ink tabular-nums focus:border-primary focus:outline-none"
              data-testid="pin-confirm-input"
            />
          </div>

          {pinError ? (
            <p
              role="alert"
              className="rounded-lg bg-danger-soft px-3 py-2 text-[0.9rem] text-danger"
            >
              {pinError}
            </p>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              loading={pinSaving}
              data-testid="pin-save-btn"
            >
              {t('common.save')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              fullWidth
              onClick={() => setPinDialogOpen(false)}
            >
              {t('common.cancel')}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Delete All Data Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title={t('settings.deleteData')}
        description={t('settings.deleteConfirm')}
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Button
            type="button"
            variant="danger"
            size="md"
            fullWidth
            loading={deleting}
            onClick={() => void handleConfirmDeleteAll()}
            data-testid="settings-delete-confirm-btn"
          >
            {t('settings.deleteData')}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            disabled={deleting}
            onClick={() => setDeleteDialogOpen(false)}
          >
            {t('common.cancel')}
          </Button>
        </div>
      </Dialog>
    </PatientShell>
  );
}
