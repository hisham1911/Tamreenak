import type { Locale } from '@tamreenak/core';

export function formatWhatsAppE164Digits(rawPhone: string): string {
  return rawPhone.replace(/\D/g, '');
}

export function buildDoctorWhatsAppUrl(rawPhone: string, message: string): string | null {
  const digits = formatWhatsAppE164Digits(rawPhone);
  if (!digits) return null;
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${digits}?text=${encoded}`;
}

export function buildPatientQuestionMessage(params: {
  patientName: string;
  doctorName: string;
  locale: Locale;
}): string {
  if (params.locale === 'en') {
    return `Hello ${params.doctorName || 'Doctor'}, this is ${params.patientName} checking in about my home exercise plan in Tamreenak.`;
  }
  return `مرحباً ${params.doctorName || 'دكتور'}، معك ${params.patientName} بخصوص برنامج التمارين المنزلية في تطبيق تمرينك.`;
}

export function buildPainStopWhatsAppMessage(params: {
  patientName: string;
  exerciseName: string;
  reason: 'pain_increased' | 'numbness_tingling';
  locale: Locale;
}): string {
  if (params.locale === 'en') {
    const issue =
      params.reason === 'numbness_tingling'
        ? 'numbness or tingling'
        : 'increased pain during exercise';
    return `Hello Doctor, this is ${params.patientName}. I stopped "${params.exerciseName}" because I noticed ${issue}.`;
  }
  const issue =
    params.reason === 'numbness_tingling'
      ? 'تنميل أو وخز أثناء التمرين'
      : 'زيادة في الألم أثناء التمرين';
  return `مرحباً، معك ${params.patientName}. أوقفت تمرين «${params.exerciseName}» لظهور ${issue}.`;
}
