export type NumeralStylePref = 'western' | 'eastern';
export type LocaleCode = 'ar' | 'en';

const EASTERN_ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

export function formatDigits(input: string | number, style: NumeralStylePref = 'western'): string {
  const str = String(input);
  if (style !== 'eastern') {
    return str;
  }
  return str.replace(/\d/g, (digit) => EASTERN_ARABIC_DIGITS[Number(digit)] ?? digit);
}

export function formatNumber(
  value: number,
  _locale: LocaleCode = 'ar',
  style: NumeralStylePref = 'western',
): string {
  return formatDigits(String(value), style);
}

export function formatPercent(
  value: number,
  locale: LocaleCode = 'ar',
  style: NumeralStylePref = 'western',
): string {
  const rounded = Math.round(value);
  const symbol = locale === 'ar' && style === 'eastern' ? '٪' : '%';
  return `${formatDigits(rounded, style)}${symbol}`;
}

export function formatDurationSeconds(
  totalSeconds: number,
  locale: LocaleCode = 'ar',
  style: NumeralStylePref = 'western',
): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) {
    const unit = locale === 'ar' ? 'ث' : 's';
    return `${formatDigits(safe, style)} ${unit}`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return formatDigits(`${mm}:${ss}`, style);
}

export function formatDurationMinutes(
  minutes: number,
  locale: LocaleCode = 'ar',
  style: NumeralStylePref = 'western',
): string {
  const unit = locale === 'ar' ? 'د' : 'min';
  return `${formatDigits(Math.max(0, Math.round(minutes)), style)} ${unit}`;
}

export function formatDateShort(
  input: string | Date,
  locale: LocaleCode = 'ar',
  style: NumeralStylePref = 'western',
): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) {
    return formatDigits(String(input), style);
  }
  const formatted = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
  return formatDigits(formatted, style);
}

export function formatTimeHHmm(
  hhmm: string,
  _locale: LocaleCode = 'ar',
  style: NumeralStylePref = 'western',
): string {
  return formatDigits(hhmm, style);
}
