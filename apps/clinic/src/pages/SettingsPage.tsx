import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ClinicianProfile, Locale } from '@tamreenak/core';
import { Button } from '@tamreenak/ui';
import { clinicRepository } from '@/repositories/httpClinicRepository';

export function SettingsPage({
  profile,
  onUpdated,
}: {
  profile: ClinicianProfile;
  onUpdated: (p: ClinicianProfile) => void;
}) {
  const { t } = useTranslation();
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [clinicName, setClinicName] = useState(profile.clinic_name);
  const [whatsappNumber, setWhatsappNumber] = useState(profile.whatsapp_number);
  const [locale, setLocale] = useState<Locale>(profile.locale);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    const updated = await clinicRepository.updateSettings({
      display_name: displayName.trim(),
      clinic_name: clinicName.trim(),
      whatsapp_number: whatsappNumber.trim(),
      locale,
    });
    onUpdated(updated);
    setSaving(false);
    setSaved(true);
  };

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h1>{t('settings.title')}</h1>
        <p className="text-[0.9rem] text-muted">{t('settings.subtitle')}</p>
      </div>

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-lg border border-border bg-surface p-5 space-y-4"
      >
        <div>
          <label htmlFor="display-name-input" className="block text-[0.875rem] font-medium mb-1">
            {t('settings.displayName')}
          </label>
          <input
            id="display-name-input"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
            required
          />
        </div>

        <div>
          <label htmlFor="clinic-name-input" className="block text-[0.875rem] font-medium mb-1">
            {t('settings.clinicName')}
          </label>
          <input
            id="clinic-name-input"
            type="text"
            value={clinicName}
            onChange={(e) => setClinicName(e.target.value)}
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
            required
          />
        </div>

        <div>
          <label htmlFor="whatsapp-input" className="block text-[0.875rem] font-medium mb-1">
            {t('settings.whatsapp')}
          </label>
          <input
            id="whatsapp-input"
            type="text"
            dir="ltr"
            value={whatsappNumber}
            onChange={(e) => setWhatsappNumber(e.target.value)}
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
          />
        </div>

        <div>
          <label htmlFor="clinic-locale-select" className="block text-[0.875rem] font-medium mb-1">
            {t('settings.locale')}
          </label>
          <select
            id="clinic-locale-select"
            value={locale}
            onChange={(e) => setLocale(e.target.value as Locale)}
            className="w-full rounded-md border border-border bg-bg px-3 py-2"
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </div>

        {saved ? (
          <p
            className="text-[0.875rem] font-semibold text-primary"
            data-testid="clinic-settings-saved"
          >
            {t('settings.saved')}
          </p>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          disabled={saving}
          data-testid="clinic-settings-save-btn"
        >
          {saving ? t('common.loading') : t('common.save')}
        </Button>
      </form>
    </div>
  );
}
