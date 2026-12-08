import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardEdit,
  Copy,
  KeyRound,
  MessageCircle,
  QrCode,
  ShieldBan,
  TrendingDown,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  buildTherapistCheckInWhatsAppMessage,
  buildTherapistWhatsAppUrl,
} from '@/features/reminders/whatsappLinks';
import { formatDateShort, formatDigits } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type {
  InviteToken,
  Patient,
  PatientMessage,
  ProgramBundle,
  RedFlag,
  RedFlagType,
  SessionLog,
  SkipReason,
} from '@/types/domain';
import { useTherapistContext } from './TherapistLayout';

type DayCellStatus = 'completed' | 'partial' | 'skipped' | 'rest' | 'unlogged';

interface CalendarCell {
  dateKey: string;
  date: Date;
  status: DayCellStatus;
}

const SKIP_REASONS: SkipReason[] = [
  'too_much_pain',
  'no_time',
  'forgot',
  'dont_understand',
  'other',
];

const RED_FLAG_LABELS: Record<RedFlagType, { ar: string; en: string }> = {
  pain_increased: {
    ar: 'زيادة ألم الظهر أو امتداده للرجل',
    en: 'Pain increased or spread down leg',
  },
  numbness_tingling: {
    ar: 'تنميل أو وخز في الرجل',
    en: 'Numbness or tingling in leg',
  },
  missed_3_days: {
    ar: 'تغيب ٣ أيام متتالية عن الجلسات',
    en: 'Missed 3 consecutive scheduled days',
  },
  high_pain_twice: {
    ar: 'ألم مرتفع (≥ 7/10) مرتين متتاليتين',
    en: 'High pain (≥ 7/10) logged twice',
  },
};

function toLocalDateKey(input: string | Date): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildInviteUrl(rawToken: string): string {
  if (typeof window === 'undefined') {
    return `/invite/${encodeURIComponent(rawToken)}`;
  }
  return `${window.location.origin}/invite/${encodeURIComponent(rawToken)}`;
}

export function PatientDetailPage() {
  const { t } = useTranslation();
  const { patientId = '' } = useParams<{ patientId: string }>();
  const { therapistId, therapistName, locale, numeralStyle, refreshRedFlags } =
    useTherapistContext();

  const [patient, setPatient] = useState<Patient | null>(null);
  const [programs, setPrograms] = useState<ProgramBundle[]>([]);
  const [logs, setLogs] = useState<SessionLog[]>([]);
  const [redFlags, setRedFlags] = useState<RedFlag[]>([]);
  const [invites, setInvites] = useState<InviteToken[]>([]);
  const [messages, setMessages] = useState<PatientMessage[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // WhatsApp outreach composer
  const [waNote, setWaNote] = useState<string>('');
  const [waLoggedFeedback, setWaLoggedFeedback] = useState<boolean>(false);

  // Invite QR dialog state
  const [qrDialog, setQrDialog] = useState<{
    url: string;
    qrDataUrl: string;
    expiresAt: string;
  } | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    setError(null);
    try {
      const repo = await getRepository();
      const [pat, progs, sessionLogs, flags, tokens, msgs] = await Promise.all([
        repo.getPatient(patientId),
        repo.getPatientPrograms(patientId),
        repo.getSessionLogs(patientId, 60),
        repo.listRedFlags(patientId),
        repo.listInviteTokens(patientId),
        repo.getMessages(patientId),
      ]);

      setPatient(pat);
      setPrograms(progs);
      setLogs(sessionLogs);
      setRedFlags(flags);
      setInvites(tokens);
      setMessages(msgs);

      if (pat) {
        setWaNote((prev) =>
          prev.trim().length > 0
            ? prev
            : buildTherapistCheckInWhatsAppMessage({
                locale: pat.locale,
                patientName: pat.name,
                therapistName,
              }),
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [patientId, therapistName, t]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const activeProgram = useMemo(
    () => programs.find((p) => p.program.active) ?? programs[0] ?? null,
    [programs],
  );

  // 28-day Adherence Calendar (oldest -> newest)
  const calendarDays = useMemo<CalendarCell[]>(() => {
    const scheduledDays = new Set<number>();
    if (activeProgram) {
      for (const sess of activeProgram.sessions) {
        for (const dow of sess.days_of_week) {
          scheduledDays.add(dow);
        }
      }
    }

    const logsByDate = new Map<string, SessionLog[]>();
    for (const log of logs) {
      const key = toLocalDateKey(log.started_at);
      const list = logsByDate.get(key) ?? [];
      list.push(log);
      logsByDate.set(key, list);
    }

    const now = new Date();
    const cells: CalendarCell[] = [];
    for (let offset = 27; offset >= 0; offset -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = toLocalDateKey(d);
      const dayLogs = logsByDate.get(key) ?? [];

      let status: DayCellStatus = 'unlogged';
      if (dayLogs.some((l) => l.status === 'completed')) {
        status = 'completed';
      } else if (dayLogs.some((l) => l.status === 'partial')) {
        status = 'partial';
      } else if (dayLogs.some((l) => l.status === 'skipped')) {
        status = 'skipped';
      } else if (activeProgram && !scheduledDays.has(d.getDay())) {
        status = 'rest';
      }

      cells.push({ dateKey: key, date: d, status });
    }
    return cells;
  }, [logs, activeProgram]);

  // Skip Reason Summary
  const skipCounts = useMemo(() => {
    const counts: Record<SkipReason, number> = {
      too_much_pain: 0,
      no_time: 0,
      forgot: 0,
      dont_understand: 0,
      other: 0,
    };
    for (const log of logs) {
      if (log.status === 'skipped' && log.skip_reason) {
        counts[log.skip_reason] += 1;
      }
    }
    return counts;
  }, [logs]);

  // Pain Trend Points (chronological)
  const painPoints = useMemo(() => {
    return logs
      .filter((l): l is SessionLog & { pain_score: number } => l.pain_score !== null)
      .slice(0, 14)
      .reverse();
  }, [logs]);

  // Notes log
  const noteLogs = useMemo(
    () =>
      logs.filter((l) => l.note.trim().length > 0 || l.pain_score !== null || l.feeling !== null),
    [logs],
  );

  const handleMarkRedFlagSeen = async (flagId: string) => {
    setBusyActionId(flagId);
    try {
      const repo = await getRepository();
      await repo.markRedFlagSeen(flagId);
      setRedFlags((prev) =>
        prev.map((f) => (f.id === flagId ? { ...f, seen_by_therapist: true } : f)),
      );
      await refreshRedFlags();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleWhatsAppOutreach = async () => {
    if (!patient) return;
    const messageBody =
      waNote.trim() ||
      buildTherapistCheckInWhatsAppMessage({
        locale: patient.locale,
        patientName: patient.name,
        therapistName,
      });

    const url = buildTherapistWhatsAppUrl({
      whatsappNumber: patient.whatsapp_number || patient.phone || '',
      message: messageBody,
    });

    window.open(url, '_blank', 'noopener,noreferrer');

    try {
      const repo = await getRepository();
      const logged = await repo.logMessage({
        patient_id: patient.id,
        therapist_id: therapistId,
        direction: 'therapist_to_patient',
        channel: 'whatsapp',
        body: messageBody,
      });
      setMessages((prev) => [...prev, logged]);
      setWaLoggedFeedback(true);
      window.setTimeout(() => setWaLoggedFeedback(false), 2500);
    } catch {
      // Non-blocking message logging
    }
  };

  const handleGenerateInvite = async () => {
    if (!patient) return;
    setBusyActionId('gen-invite');
    try {
      const repo = await getRepository();
      const { invite, rawToken } = await repo.generateInviteToken(therapistId, patient.id);
      const updated = await repo.listInviteTokens(patient.id);
      setInvites(updated);
      const url = buildInviteUrl(rawToken);
      const qrDataUrl = await QRCode.toDataURL(url, { width: 220, margin: 2 });
      setCopiedLink(false);
      setQrDialog({ url, qrDataUrl, expiresAt: invite.expires_at });
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleShowExistingQr = async (rawToken: string, expiresAt: string) => {
    const url = buildInviteUrl(rawToken);
    const qrDataUrl = await QRCode.toDataURL(url, { width: 220, margin: 2 });
    setCopiedLink(false);
    setQrDialog({ url, qrDataUrl, expiresAt });
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (!patient) return;
    setBusyActionId(inviteId);
    try {
      const repo = await getRepository();
      await repo.revokeInviteToken(inviteId);
      const updated = await repo.listInviteTokens(patient.id);
      setInvites(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusyActionId(null);
    }
  };

  const handleCopyLink = async (url: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopiedLink(true);
        window.setTimeout(() => setCopiedLink(false), 2000);
      } catch {
        // Ignore clipboard errors
      }
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 rounded-md bg-surface animate-pulse" />
        <div className="h-52 rounded-lg border border-border bg-surface animate-pulse" />
      </div>
    );
  }

  if (!patient) {
    return (
      <EmptyState
        title={locale === 'ar' ? 'المريض غير موجود' : 'Patient not found'}
        description={
          locale === 'ar'
            ? 'تعذّر العثور على سجل هذا المريض.'
            : 'This patient record could not be found.'
        }
        action={
          <Link to="/therapist/patients">
            <Button variant="primary" size="sm" className="min-h-[44px]">
              {t('therapist.patients')}
            </Button>
          </Link>
        }
      />
    );
  }

  const nowMs = Date.now();
  const unseenCount = redFlags.filter((f) => !f.seen_by_therapist).length;

  // SVG chart geometry
  const chartW = 520;
  const chartH = 160;
  const padX = 32;
  const padY = 18;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padY * 2;

  const svgPoints = painPoints.map((pt, idx) => {
    const x =
      painPoints.length === 1 ? padX + plotW / 2 : padX + (idx / (painPoints.length - 1)) * plotW;
    const y = padY + ((10 - pt.pain_score) / 10) * plotH;
    return { x, y, score: pt.pain_score, date: pt.started_at };
  });

  const polylinePoints = svgPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/therapist/patients"
            className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4 rtl-mirror" aria-hidden="true" />
            <span>{t('therapist.patients')}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-ink">{patient.name}</h1>
            <Badge variant="neutral">{patient.locale === 'ar' ? 'العربية' : 'English'}</Badge>
            {unseenCount > 0 ? (
              <Badge variant="danger" className="tabular-nums">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {formatDigits(unseenCount, numeralStyle)} {t('therapist.redFlags')}
                </span>
              </Badge>
            ) : null}
          </div>
          <p className="text-[0.875rem] text-muted tabular-nums">
            {locale === 'ar' ? 'تاريخ البدء:' : 'Start date:'}{' '}
            {formatDateShort(patient.start_date, locale, numeralStyle)} ·{' '}
            <span dir="ltr">{patient.whatsapp_number || patient.phone || '—'}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/therapist/programs/${patient.id}`}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-primary px-4 py-2 text-[0.9rem] font-semibold text-primary-ink hover:bg-primary-hover ui-transition"
          >
            <ClipboardEdit className="h-4 w-4" aria-hidden="true" />
            <span>{locale === 'ar' ? 'تعديل البرنامج العلاجي' : 'Edit Program in Builder'}</span>
          </Link>
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-border bg-danger-soft p-3 text-[0.9rem] text-danger">
          {error}
        </div>
      ) : null}

      {/* Top Row: Profile/Program Summary + WhatsApp Outreach */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-lg border border-border bg-surface p-4 space-y-3 lg:col-span-5">
          <h2 className="text-[1.05rem] font-bold text-ink">
            {locale === 'ar' ? 'الملف السريري والبرنامج النشط' : 'Clinical Profile & Program'}
          </h2>
          <div className="space-y-2 text-[0.9rem]">
            <div>
              <span className="font-semibold text-muted">
                {locale === 'ar' ? 'البرنامج النشط:' : 'Active Program:'}
              </span>{' '}
              <span className="font-medium text-ink">
                {activeProgram
                  ? `${locale === 'ar' ? activeProgram.program.name_ar : activeProgram.program.name_en} (${locale === 'ar' ? 'المرحلة' : 'Phase'} ${formatDigits(activeProgram.program.phase, numeralStyle)})`
                  : locale === 'ar'
                    ? 'لا يوجد برنامج نشط'
                    : 'No active program'}
              </span>
            </div>
            <div>
              <span className="font-semibold text-muted">
                {locale === 'ar' ? 'ملاحظات الأخصائي:' : 'Clinician Notes:'}
              </span>
              <p className="mt-1 prose-limit text-ink">
                {patient.notes || (locale === 'ar' ? 'لا توجد ملاحظات.' : 'No notes recorded.')}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface p-4 space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[1.05rem] font-bold text-ink">
              {locale === 'ar' ? 'التواصل عبر واتساب' : 'WhatsApp Outreach'}
            </h2>
            {waLoggedFeedback ? (
              <Badge variant="success">
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{locale === 'ar' ? 'تم تسجيل الرسالة' : 'Outreach logged'}</span>
              </Badge>
            ) : null}
          </div>

          <textarea
            rows={3}
            value={waNote}
            onChange={(e) => setWaNote(e.target.value)}
            aria-label={locale === 'ar' ? 'نص رسالة واتساب' : 'WhatsApp outreach message'}
            className="w-full rounded-md border border-border bg-bg p-3 text-[0.9rem] text-ink"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[0.825rem] text-muted tabular-nums" dir="ltr">
              {patient.whatsapp_number || patient.phone || 'No WhatsApp number'}
            </span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleWhatsAppOutreach()}
              className="min-h-[44px]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>
                {locale === 'ar' ? 'إرسال عبر واتساب وتسجيل المتابعة' : 'Send on WhatsApp & Log'}
              </span>
            </Button>
          </div>
        </section>
      </div>

      {/* Red-Flag Triage */}
      <section className="rounded-lg border border-border bg-bg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-danger" aria-hidden="true" />
            <h2 className="text-[1.05rem] font-bold text-ink">{t('therapist.redFlags')}</h2>
          </div>
          <Badge variant={unseenCount > 0 ? 'danger' : 'success'} className="tabular-nums">
            {unseenCount > 0
              ? `${formatDigits(unseenCount, numeralStyle)} ${locale === 'ar' ? 'بانتظار المراجعة' : 'unreviewed'}`
              : locale === 'ar'
                ? 'تمت مراجعة الجميع'
                : 'All reviewed'}
          </Badge>
        </div>

        {redFlags.length === 0 ? (
          <p className="text-[0.9rem] text-muted">
            {locale === 'ar'
              ? 'لم تُسجَّل تنبيهات سلامة لهذا المريض.'
              : 'No safety red flags recorded for this patient.'}
          </p>
        ) : (
          <ul className="space-y-2.5">
            {redFlags.map((flag) => (
              <li
                key={flag.id}
                className={[
                  'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3.5',
                  flag.seen_by_therapist ? 'bg-surface' : 'bg-danger-soft',
                ].join(' ')}
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={flag.seen_by_therapist ? 'neutral' : 'danger'}>
                      {RED_FLAG_LABELS[flag.type][locale]}
                    </Badge>
                    <span className="text-[0.825rem] text-muted tabular-nums">
                      {formatDateShort(flag.created_at, locale, numeralStyle)}
                    </span>
                  </div>
                  {flag.details ? (
                    <p className="text-[0.9rem] text-ink prose-limit">{flag.details}</p>
                  ) : null}
                </div>

                {flag.seen_by_therapist ? (
                  <span className="inline-flex items-center gap-1.5 text-[0.85rem] font-medium text-success">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('therapist.markSeen')}</span>
                  </span>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={busyActionId === flag.id}
                    onClick={() => void handleMarkRedFlagSeen(flag.id)}
                    className="min-h-[44px]"
                  >
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{t('therapist.markSeen')}</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Adherence Calendar (28 Days) & Skip Reason Summary */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-lg border border-border bg-bg p-4 space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-[1.05rem] font-bold text-ink">
                {locale === 'ar' ? 'سجل الالتزام (آخر ٢٨ يوماً)' : '28-Day Adherence Calendar'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell) => {
              const statusClasses: Record<DayCellStatus, string> = {
                completed: 'bg-success-soft text-success border-border font-semibold',
                partial: 'bg-warning-soft text-ink border-border font-semibold',
                skipped: 'bg-danger-soft text-danger border-border font-semibold',
                rest: 'bg-surface-2 text-muted border-border',
                unlogged: 'bg-bg text-muted border-border',
              };
              const statusLabel =
                locale === 'ar'
                  ? cell.status === 'completed'
                    ? 'مكتمل'
                    : cell.status === 'partial'
                      ? 'جزئي'
                      : cell.status === 'skipped'
                        ? 'تخطي'
                        : cell.status === 'rest'
                          ? 'راحة'
                          : 'غير مسجل'
                  : cell.status;

              return (
                <div
                  key={cell.dateKey}
                  title={`${cell.dateKey} — ${statusLabel}`}
                  className={[
                    'flex min-h-[44px] flex-col items-center justify-center rounded-md border p-1 text-center text-[0.78rem] tabular-nums',
                    statusClasses[cell.status],
                  ].join(' ')}
                >
                  <span>{formatDigits(cell.date.getDate(), numeralStyle)}</span>
                  <span className="truncate max-w-full text-[0.68rem]">{statusLabel}</span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-1 text-[0.8rem] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-success-soft border border-border" />
              {locale === 'ar' ? 'مكتمل' : 'Completed'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-warning-soft border border-border" />
              {locale === 'ar' ? 'جزئي' : 'Partial'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-danger-soft border border-border" />
              {locale === 'ar' ? 'تخطي' : 'Skipped'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-sm bg-surface-2 border border-border" />
              {locale === 'ar' ? 'يوم راحة' : 'Rest'}
            </span>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-bg p-4 space-y-3 lg:col-span-5">
          <h2 className="text-[1.05rem] font-bold text-ink">
            {locale === 'ar' ? 'ملخص أسباب التخطي' : 'Skip Reason Summary'}
          </h2>
          <ul className="space-y-2">
            {SKIP_REASONS.map((reason) => (
              <li
                key={reason}
                className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-[0.9rem]"
              >
                <span className="text-ink">{t(`skip.${reason}`)}</span>
                <Badge
                  variant={skipCounts[reason] > 0 ? 'warning' : 'neutral'}
                  className="tabular-nums"
                >
                  {formatDigits(skipCounts[reason], numeralStyle)}
                </Badge>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Pain Trend SVG Chart */}
      <section className="rounded-lg border border-border bg-bg p-4 space-y-3">
        <div className="flex items-center gap-2">
          <TrendingDown className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2 className="text-[1.05rem] font-bold text-ink">{t('progress.painTrendTitle')}</h2>
        </div>

        {svgPoints.length === 0 ? (
          <p className="text-[0.9rem] text-muted">
            {locale === 'ar'
              ? 'لا توجد تقييمات ألم مسجلة بعد.'
              : 'No pain score check-ins recorded yet.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              role="img"
              aria-label={t('progress.painTrendTitle')}
              className="h-44 w-full max-w-2xl"
            >
              {[0, 5, 10].map((tick) => {
                const y = padY + ((10 - tick) / 10) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padX}
                      y1={y}
                      x2={chartW - padX}
                      y2={y}
                      stroke="var(--border)"
                      strokeDasharray={tick === 5 ? '4 4' : undefined}
                    />
                    <text
                      x={padX - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="var(--muted)"
                      className="tabular-nums"
                    >
                      {formatDigits(tick, numeralStyle)}
                    </text>
                  </g>
                );
              })}

              {svgPoints.length > 1 ? (
                <polyline
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polylinePoints}
                />
              ) : null}

              {svgPoints.map((pt, idx) => (
                <circle
                  key={`${pt.date}-${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r="5"
                  fill={pt.score >= 7 ? 'var(--danger)' : 'var(--accent)'}
                  stroke="var(--bg)"
                  strokeWidth="1.5"
                >
                  <title>{`${formatDateShort(pt.date, locale, numeralStyle)}: ${pt.score}/10`}</title>
                </circle>
              ))}
            </svg>
          </div>
        )}
      </section>

      {/* Invites & Patient Notes */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Invite Tokens */}
        <section className="rounded-lg border border-border bg-bg p-4 space-y-3 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[1.05rem] font-bold text-ink">{t('therapist.inviteQr')}</h2>
            <Button
              variant="outline"
              size="sm"
              disabled={busyActionId === 'gen-invite'}
              onClick={() => void handleGenerateInvite()}
              className="min-h-[40px]"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{locale === 'ar' ? 'إنشاء دعوة جديدة' : 'Generate Invite'}</span>
            </Button>
          </div>

          {invites.length === 0 ? (
            <p className="text-[0.9rem] text-muted">
              {locale === 'ar' ? 'لا توجد رموز دعوة حالياً.' : 'No invite tokens yet.'}
            </p>
          ) : (
            <ul className="space-y-2">
              {invites.map((tok) => {
                const isRevoked = tok.revoked_at !== null;
                const isRedeemed = tok.redeemed_at !== null;
                const isExpired = Date.parse(tok.expires_at) <= nowMs;
                const isActive = !isRevoked && !isRedeemed && !isExpired;
                const statusLabel = isRevoked
                  ? locale === 'ar'
                    ? 'ملغى'
                    : 'Revoked'
                  : isRedeemed
                    ? locale === 'ar'
                      ? 'مستخدم'
                      : 'Redeemed'
                    : isExpired
                      ? locale === 'ar'
                        ? 'منتهي'
                        : 'Expired'
                      : locale === 'ar'
                        ? 'نشط'
                        : 'Active';

                return (
                  <li
                    key={tok.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface p-2.5 text-[0.85rem]"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={isActive ? 'success' : isRedeemed ? 'primary' : 'neutral'}>
                        {statusLabel}
                      </Badge>
                      <span className="text-muted tabular-nums">
                        {locale === 'ar' ? 'ينتهي:' : 'Exp:'}{' '}
                        {formatDateShort(tok.expires_at, locale, numeralStyle)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isActive && tok.preview_token ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            void handleShowExistingQr(tok.preview_token ?? '', tok.expires_at)
                          }
                          className="min-h-[36px] px-2.5 py-1 text-[0.8rem]"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>QR</span>
                        </Button>
                      ) : null}
                      {isActive ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyActionId === tok.id}
                          onClick={() => void handleRevokeInvite(tok.id)}
                          className="min-h-[36px] px-2.5 py-1 text-[0.8rem] text-danger"
                        >
                          <ShieldBan className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{locale === 'ar' ? 'إلغاء' : 'Revoke'}</span>
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Patient Notes & Messages Log */}
        <section className="rounded-lg border border-border bg-bg p-4 space-y-3 lg:col-span-6">
          <h2 className="text-[1.05rem] font-bold text-ink">
            {locale === 'ar' ? 'ملاحظات المريض وسجل المتابعة' : 'Patient Notes & Outreach Log'}
          </h2>

          {noteLogs.length === 0 && messages.length === 0 ? (
            <p className="text-[0.9rem] text-muted">
              {locale === 'ar'
                ? 'لا توجد ملاحظات مسجلة حتى الآن.'
                : 'No patient notes or outreach logs yet.'}
            </p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto pe-1">
              {noteLogs.map((log) => (
                <li
                  key={log.id}
                  className="rounded-md border border-border bg-surface p-2.5 text-[0.875rem] space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[0.8rem] text-muted tabular-nums">
                    <span>{formatDateShort(log.started_at, locale, numeralStyle)}</span>
                    <div className="flex items-center gap-1.5">
                      {log.pain_score !== null ? (
                        <Badge variant={log.pain_score >= 7 ? 'danger' : 'neutral'}>
                          {locale === 'ar' ? 'الألم' : 'Pain'}:{' '}
                          {formatDigits(log.pain_score, numeralStyle)}/10
                        </Badge>
                      ) : null}
                      {log.feeling ? (
                        <Badge variant="primary">{t(`checkIn.${log.feeling}`)}</Badge>
                      ) : null}
                    </div>
                  </div>
                  {log.note ? <p className="text-ink prose-limit">{log.note}</p> : null}
                </li>
              ))}

              {messages.map((msg) => (
                <li
                  key={msg.id}
                  className="rounded-md border border-border bg-primary-soft/50 p-2.5 text-[0.875rem] space-y-1"
                >
                  <div className="flex items-center justify-between text-[0.8rem] text-muted tabular-nums">
                    <span>
                      {msg.direction === 'therapist_to_patient'
                        ? locale === 'ar'
                          ? 'رسالة الأخصائي (واتساب)'
                          : 'Clinician outreach (WhatsApp)'
                        : locale === 'ar'
                          ? 'رسالة المريض'
                          : 'Patient message'}
                    </span>
                    <span>{formatDateShort(msg.created_at, locale, numeralStyle)}</span>
                  </div>
                  <p className="text-ink prose-limit">{msg.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* QR Dialog */}
      <Dialog
        open={qrDialog !== null}
        onOpenChange={(open) => {
          if (!open) setQrDialog(null);
        }}
        title={t('therapist.inviteQr')}
        description={
          qrDialog
            ? `${patient.name} — ${locale === 'ar' ? 'ينتهي' : 'Expires'} ${formatDateShort(qrDialog.expiresAt, locale, numeralStyle)}`
            : undefined
        }
      >
        {qrDialog ? (
          <div className="space-y-4">
            <div className="flex justify-center rounded-lg border border-border bg-bg p-4">
              <img
                src={qrDialog.qrDataUrl}
                alt={`Invite QR for ${patient.name}`}
                width={220}
                height={220}
                className="h-[220px] w-[220px]"
              />
            </div>
            <input
              type="text"
              readOnly
              dir="ltr"
              value={qrDialog.url}
              onFocus={(e) => e.currentTarget.select()}
              aria-label={locale === 'ar' ? 'رابط الدعوة' : 'Invite URL'}
              className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-[0.85rem] text-ink"
            />
            <div className="flex justify-between gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleCopyLink(qrDialog.url)}
                className="min-h-[44px]"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{copiedLink ? 'Copied!' : t('therapist.copyLink')}</span>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setQrDialog(null)}
                className="min-h-[44px]"
              >
                {t('common.close')}
              </Button>
            </div>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
