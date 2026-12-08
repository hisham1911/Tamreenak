import type { Locale } from '@/types/domain';

export type SafetyStopWhatsAppReason = 'pain_increased' | 'numbness_tingling' | 'sharp_pain';

export interface TherapistWhatsAppUrlParams {
  whatsappNumber: string;
  message: string;
}

export interface SafetyStopMessageParams {
  locale: Locale;
  reason?: SafetyStopWhatsAppReason;
  exerciseName?: string;
  patientName?: string;
}

export interface PatientQuestionMessageParams {
  locale: Locale;
  patientName?: string;
  sessionName?: string;
  question?: string;
}

export interface TherapistCheckInMessageParams {
  locale: Locale;
  patientName?: string;
  therapistName?: string;
  note?: string;
}

export function sanitizeWhatsAppNumber(rawNumber: string): string {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.startsWith('00') && digits.length > 2) {
    return digits.slice(2);
  }
  return digits;
}

export function buildTherapistWhatsAppUrl(params: TherapistWhatsAppUrlParams): string {
  const digits = sanitizeWhatsAppNumber(params.whatsappNumber);
  const encodedMessage = encodeURIComponent(params.message.trim());
  if (!digits) {
    return `https://wa.me/?text=${encodedMessage}`;
  }
  return `https://wa.me/${digits}?text=${encodedMessage}`;
}

export function buildSafetyStopWhatsAppMessage(params: SafetyStopMessageParams): string {
  const { locale, reason = 'pain_increased', exerciseName, patientName } = params;

  if (locale === 'en') {
    const reasonText =
      reason === 'numbness_tingling'
        ? 'I felt numbness or tingling in my leg'
        : reason === 'sharp_pain'
          ? 'I felt sharp or unusual pain'
          : 'my back pain increased or spread down my leg';
    const who = patientName ? `Hello, this is ${patientName}. ` : 'Hello, ';
    const where = exerciseName ? `during "${exerciseName}" ` : 'during my home exercise session ';
    return `${who}I stopped my session on Tamreenak ${where}because ${reasonText}. Could you please advise me before I continue?`;
  }

  const reasonAr =
    reason === 'numbness_tingling'
      ? 'شعرت بتنميل أو وخز في الرجل'
      : reason === 'sharp_pain'
        ? 'شعرت بألم حاد أو غير معتاد'
        : 'زاد ألم الظهر أو امتد إلى الرجل';
  const whoAr = patientName ? `السلام عليكم، معك ${patientName}. ` : 'السلام عليكم، ';
  const whereAr = exerciseName ? `أثناء تمرين «${exerciseName}» ` : 'أثناء جلسة التمارين المنزلية ';
  return `${whoAr}أوقفت الجلسة في تطبيق تمرينك ${whereAr}لأنني ${reasonAr}. أرجو إرشادي قبل المتابعة.`;
}

export function buildPatientQuestionWhatsAppMessage(params: PatientQuestionMessageParams): string {
  const { locale, patientName, sessionName, question } = params;

  if (locale === 'en') {
    const intro = patientName ? `Hello, this is ${patientName}. ` : 'Hello, ';
    const context = sessionName ? `Regarding my "${sessionName}" session on Tamreenak: ` : '';
    const body = question?.trim() || 'I have a quick question about my home exercise program.';
    return `${intro}${context}${body}`;
  }

  const introAr = patientName ? `السلام عليكم، معك ${patientName}. ` : 'السلام عليكم، ';
  const contextAr = sessionName ? `بخصوص جلسة «${sessionName}» في تطبيق تمرينك: ` : '';
  const bodyAr = question?.trim() || 'لدي استفسار بسيط حول برنامج التمارين المنزلية.';
  return `${introAr}${contextAr}${bodyAr}`;
}

export function buildTherapistCheckInWhatsAppMessage(
  params: TherapistCheckInMessageParams,
): string {
  const { locale, patientName, therapistName, note } = params;

  if (locale === 'en') {
    const greeting = patientName ? `Hello ${patientName}, ` : 'Hello, ';
    const sender = therapistName ? `this is ${therapistName}. ` : 'this is your physiotherapist. ';
    const body =
      note?.trim() ||
      'Checking in calmly on how your home exercises are feeling this week. Remember you can use the short version on tough days, and let me know if anything feels uncomfortable.';
    return `${greeting}${sender}${body}`;
  }

  const greetingAr = patientName ? `أهلاً ${patientName}، ` : 'أهلاً بك، ';
  const senderAr = therapistName ? `معك ${therapistName}. ` : 'معك أخصائي العلاج الطبيعي. ';
  const bodyAr =
    note?.trim() ||
    'أطمئن عليك بهدوء بخصوص تمارينك المنزلية هذا الأسبوع. تذكّر أنه يمكنك اختيار النسخة المختصرة في الأيام الصعبة، وأخبرني إذا شعرت بأي انزعاج.';
  return `${greetingAr}${senderAr}${bodyAr}`;
}
