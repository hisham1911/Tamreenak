import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { Locale } from '@tamreenak/core';
import ar from './locales/ar.json';
import en from './locales/en.json';

export function applyClinicDirection(locale: Locale): void {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  html.lang = locale;
  html.dir = locale === 'en' ? 'ltr' : 'rtl';
  html.setAttribute('data-surface', 'clinic');
}

void i18n.use(initReactI18next).init({
  resources: {
    ar: { translation: ar },
    en: { translation: en },
  },
  lng: 'ar',
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
});

export default i18n;
