import type { Locale, NumeralStyle, PatientDoctorSummary } from './types.ts';

const EASTERN_ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function formatDigits(input: string | number, style: NumeralStyle = 'western'): string {
  const str = String(input);
  if (style !== 'eastern') {
    return str;
  }
  return str.replace(/\d/g, (digit) => EASTERN_ARABIC_DIGITS[Number(digit)] ?? digit);
}

export function formatDurationSeconds(
  totalSeconds: number,
  locale: Locale = 'ar',
  style: NumeralStyle = 'western',
): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) {
    const unit = locale === 'ar' ? 'ث' : 's';
    return `${formatDigits(safe, style)} ${unit}`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return formatDigits(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, style);
}

export function formatClockTimer(totalSeconds: number, style: NumeralStyle = 'western'): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return formatDigits(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, style);
}

export function formatDurationMinutes(
  minutes: number,
  locale: Locale = 'ar',
  style: NumeralStyle = 'western',
): string {
  const unit = locale === 'ar' ? 'د' : 'min';
  return `${formatDigits(Math.max(0, Math.round(minutes)), style)} ${unit}`;
}

export function formatDoctorDisplayName(
  doctor: Pick<PatientDoctorSummary, 'display_name' | 'clinic_name'> | null | undefined,
  locale: Locale = 'ar',
): string {
  const name = doctor?.display_name?.trim();
  if (name) return name;
  return locale === 'ar' ? 'فريق العلاج' : 'Care Team';
}
