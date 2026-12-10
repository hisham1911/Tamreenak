import { Check, Copy, Download, Printer } from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type {
  AlertSettings,
  ClinicianNote,
  ClinicianProfile,
  ExerciseAnalyticsRow,
  ExerciseLog,
  InviteToken,
  Patient,
  ProgramBundle,
  RedFlag,
  SessionLog,
} from '@tamreenak/core';
import { PHASE_LABELS } from '@tamreenak/core';
import { Badge, Button, Sheet, Tabs } from '@tamreenak/ui';
import { clinicRepository } from '@/repositories';

const PATIENT_APP_URL =
  !import.meta.env.DEV && typeof window !== 'undefined'
    ? window.location.origin
    : 'http://localhost:5173';

function buildInviteLink(token: string): string {
  return `${PATIENT_APP_URL}/invite/${token}`;
}

interface PatientDetailData {
  patient: Patient;
  program: ProgramBundle | null;
  sessionLogs: SessionLog[];
  exerciseLogs: ExerciseLog[];
  exerciseAnalytics: ExerciseAnalyticsRow[];
  redFlags: RedFlag[];
  notes: ClinicianNote[];
  alertSettings: AlertSettings;
  invites: InviteToken[];
}

function PainSparkline({ scores }: { scores: number[] }) {
  if (scores.length === 0) return <span className="text-muted">—</span>;
  const w = 72;
  const h = 24;
  const pts = scores
    .map((v, i) => {
      const x = scores.length === 1 ? w / 2 : (i / (scores.length - 1)) * (w - 8) + 4;
      const y = h - 4 - (Math.min(10, Math.max(0, v)) / 10) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="inline-block" aria-hidden="true">
      <polyline fill="none" stroke="#0B63F6" strokeWidth="2" strokeLinecap="round" points={pts} />
    </svg>
  );
}

export function PatientDetailPage({ profile }: { profile: ClinicianProfile }) {
  const { patientId } = useParams<{ patientId: string }>();
  const isEn = profile.locale === 'en';
  const [data, setData] = useState<PatientDetailData | null>(null);
  const [tab, setTab] = useState('overview');
  const [replyText, setReplyText] = useState('');
  const [visibleToPatient, setVisibleToPatient] = useState(true);
  const [alertDraft, setAlertDraft] = useState<AlertSettings | null>(null);
  const [alertSaved, setAlertSaved] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [latestToken, setLatestToken] = useState<string | null>(null);
  const [historyRow, setHistoryRow] = useState<ExerciseAnalyticsRow | null>(null);

  const load = useCallback(async () => {
    if (!patientId) return;
    const detail = await clinicRepository.getPatientDetail(patientId);
    setData(detail);
    setAlertDraft(detail.alertSettings);
    const activeToken =
      detail.invites.find((inv) => !inv.revoked_at && inv.preview_token)?.preview_token ?? null;
    setLatestToken(activeToken);
    if (activeToken) {
      const inviteLink = buildInviteLink(activeToken);
      QRCode.toDataURL(inviteLink, { width: 160, margin: 1 })
        .then(setQrUrl)
        .catch(() => {});
    } else {
      setQrUrl(null);
    }
  }, [patientId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data || !alertDraft) {
    return <div className="h-32 rounded-lg bg-surface animate-pulse" />;
  }

  const exportCsv = () => {
    const header = [
      'date',
      'exercise_id',
      'phase',
      'sets_done',
      'reps_done',
      'difficulty',
      'pain_during',
      'note',
    ];
    const lines = [
      header.join(','),
      ...data.exerciseLogs.map((l) =>
        [
          l.created_at,
          l.exercise_id,
          l.phase,
          l.sets_done,
          l.reps_done,
          l.difficulty ?? '',
          l.pain_during ?? '',
          `"${(l.note ?? '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `patient-${data.patient.id.slice(0, 8)}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/" className="print:hidden text-[0.875rem] text-primary hover:underline">
            {isEn ? '← Back to patients' : '→ العودة إلى المرضى'}
          </Link>
          <h1 className="mt-1">{data.patient.name}</h1>
        </div>
        <div className="print:hidden flex flex-wrap gap-2">
          <Button variant="secondary" onClick={exportCsv} data-testid="export-csv-btn">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>CSV</span>
          </Button>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{isEn ? 'Print' : 'طباعة'}</span>
          </Button>
          <Link to={`/plans?patientId=${data.patient.id}`}>
            <Button variant="primary">{isEn ? 'Edit Phased Plan' : 'تعديل الخطة المرحلية'}</Button>
          </Link>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={setTab}
        items={[
          { value: 'overview', label: isEn ? 'Overview' : 'نظرة عامة' },
          { value: 'exercises', label: isEn ? 'Exercises' : 'تحليلات التمارين' },
          { value: 'notes', label: isEn ? 'Notes Inbox' : 'الملاحظات' },
          { value: 'sessions', label: isEn ? 'Sessions' : 'الجلسات' },
        ]}
      />

      {tab === 'overview' ? (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="rounded-lg border border-border bg-surface p-4 space-y-3">
            <h2 className="text-[1rem] font-bold">{isEn ? 'Clinical Profile' : 'الملف العلاجي'}</h2>
            <p className="text-[0.9rem]">{data.patient.notes || '—'}</p>
            <p className="text-[0.875rem] text-muted">
              {isEn ? 'Program:' : 'البرنامج:'}{' '}
              {data.program
                ? isEn
                  ? data.program.program.name_en
                  : data.program.program.name_ar
                : '—'}
            </p>
            <div className="flex gap-2">
              <Badge variant="primary">
                {data.sessionLogs.length} {isEn ? 'sessions logged' : 'جلسات مسجلة'}
              </Badge>
              <Badge
                variant={data.redFlags.some((r) => !r.seen_by_clinician) ? 'danger' : 'neutral'}
              >
                {data.redFlags.filter((r) => !r.seen_by_clinician).length}{' '}
                {isEn ? 'unseen alerts' : 'تنبيهات جديدة'}
              </Badge>
            </div>
          </section>

          <section className="print:hidden rounded-lg border border-border bg-surface p-4 space-y-3">
            <h2 className="text-[1rem] font-bold">
              {isEn ? 'Invite & QR Access' : 'رابط الدعوة و QR'}
            </h2>
            {latestToken ? (
              <div className="flex items-center gap-4">
                {qrUrl ? (
                  <img
                    src={qrUrl}
                    alt="Invite QR"
                    className="h-24 w-24 rounded border border-border"
                  />
                ) : null}
                <div className="space-y-2 min-w-0">
                  <p className="font-mono text-[0.85rem] truncate" dir="ltr">
                    {latestToken}
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      void navigator.clipboard?.writeText(buildInviteLink(latestToken))
                    }
                  >
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    <span>{isEn ? 'Copy Link' : 'نسخ الرابط'}</span>
                  </Button>
                </div>
              </div>
            ) : null}
            <Button
              variant="secondary"
              onClick={async () => {
                await clinicRepository.generateInvite(data.patient.id);
                await load();
              }}
            >
              {isEn ? 'Generate New Invite Token' : 'إنشاء رمز دعوة جديد'}
            </Button>
          </section>

          <section className="print:hidden md:col-span-2 rounded-lg border border-border bg-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[1rem] font-bold">
                {isEn ? 'Red-Flag Alert Thresholds' : 'إعدادات تنبيهات المتابعة'}
              </h2>
              {alertSaved ? (
                <Badge variant="success">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isEn ? 'Saved' : 'تم الحفظ'}</span>
                </Badge>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-3 text-[0.875rem]">
              <label className="space-y-1">
                <span>{isEn ? 'Pain Threshold (1–10)' : 'حد الألم (1–10)'}</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={alertDraft.pain_threshold}
                  onChange={(e) =>
                    setAlertDraft({ ...alertDraft, pain_threshold: Number(e.target.value) || 7 })
                  }
                  className="w-full rounded border border-border bg-bg px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1">
                <span>{isEn ? 'High Pain Repeat Count' : 'تكرار الألم المرتفع'}</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={alertDraft.high_pain_repeat_count}
                  onChange={(e) =>
                    setAlertDraft({
                      ...alertDraft,
                      high_pain_repeat_count: Number(e.target.value) || 2,
                    })
                  }
                  className="w-full rounded border border-border bg-bg px-2.5 py-1.5"
                />
              </label>
              <label className="space-y-1">
                <span>{isEn ? 'Missed Days Threshold' : 'أيام الانقطاع'}</span>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={alertDraft.missed_days_threshold}
                  onChange={(e) =>
                    setAlertDraft({
                      ...alertDraft,
                      missed_days_threshold: Number(e.target.value) || 3,
                    })
                  }
                  className="w-full rounded border border-border bg-bg px-2.5 py-1.5"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-[0.875rem]">
              <input
                type="checkbox"
                checked={alertDraft.notify_on_painful_feedback}
                onChange={(e) =>
                  setAlertDraft({ ...alertDraft, notify_on_painful_feedback: e.target.checked })
                }
              />
              <span>
                {isEn
                  ? 'Flag immediately whenever patient taps "Painful"'
                  : 'تنبيه فوري عند اختيار المريض "مؤلم"'}
              </span>
            </label>
            <Button
              variant="primary"
              onClick={async () => {
                setAlertSaved(false);
                await clinicRepository.updateAlertSettings(alertDraft);
                setAlertSaved(true);
              }}
            >
              {isEn ? 'Save Alert Settings' : 'حفظ إعدادات التنبيه'}
            </Button>
          </section>
        </div>
      ) : null}

      {tab === 'exercises' ? (
        <section className="rounded-lg border border-border bg-surface p-4 overflow-x-auto">
          <h2 className="text-[1rem] font-bold mb-3">
            {isEn ? 'Per-Exercise Adherence & Pain Analytics' : 'تحليلات الالتزام والألم لكل تمرين'}
          </h2>
          <table className="w-full text-start text-[0.875rem]">
            <thead>
              <tr className="border-b border-border text-muted">
                <th className="py-2 text-start">{isEn ? 'Exercise' : 'التمرين'}</th>
                <th className="py-2 text-start">{isEn ? 'Phase' : 'المرحلة'}</th>
                <th className="py-2 text-start">{isEn ? 'Runs' : 'التنفيذ'}</th>
                <th className="py-2 text-start">{isEn ? 'Pain Trend' : 'اتجاه الألم'}</th>
                <th className="py-2 text-start">{isEn ? 'Avg Pain' : 'متوسط الألم'}</th>
                <th className="py-2 text-start">{isEn ? 'Last Note' : 'آخر ملاحظة'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.exerciseAnalytics.map((row) => (
                <tr
                  key={row.exercise_id}
                  onClick={() => setHistoryRow(row)}
                  className="cursor-pointer hover:bg-bg"
                  data-testid={`analytics-row-${row.code}`}
                >
                  <td className="py-2.5 font-semibold">
                    {row.code} — {isEn ? row.name_en : row.name_ar}
                  </td>
                  <td className="py-2.5">
                    {isEn ? PHASE_LABELS[row.phase].en : PHASE_LABELS[row.phase].ar}
                  </td>
                  <td className="py-2.5 tabular-nums">{row.times_done}</td>
                  <td className="py-2.5">
                    <PainSparkline scores={row.pain_trend} />
                  </td>
                  <td className="py-2.5">
                    <Badge variant={row.pain_rising ? 'danger' : 'neutral'}>
                      {row.avg_pain !== null ? `${row.avg_pain.toFixed(1)}/10` : '—'}
                    </Badge>
                  </td>
                  <td className="py-2.5 text-muted truncate max-w-[200px]">
                    {row.last_note ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {tab === 'notes' ? (
        <section className="rounded-lg border border-border bg-surface p-4 space-y-4">
          <div className="space-y-2.5">
            <textarea
              rows={2}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              data-testid="doctor-reply-input"
              placeholder={
                isEn ? 'Write guidance visible to patient...' : 'اكتب توجيهاً يظهر للمريض...'
              }
              className="w-full rounded-md border border-border bg-bg p-3 text-[0.9rem]"
            />
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-[0.875rem]">
                <input
                  type="checkbox"
                  checked={visibleToPatient}
                  onChange={(e) => setVisibleToPatient(e.target.checked)}
                />
                <span>{isEn ? 'Visible on patient Plan screen' : 'يظهر في شاشة خطة المريض'}</span>
              </label>
              <Button
                variant="primary"
                data-testid="send-doctor-reply-btn"
                onClick={async () => {
                  if (!replyText.trim()) return;
                  await clinicRepository.replyToNote({
                    patient_id: data.patient.id,
                    exercise_log_id: null,
                    body: replyText.trim(),
                    visible_to_patient: visibleToPatient,
                  });
                  setReplyText('');
                  await load();
                }}
              >
                {isEn ? 'Send Note' : 'إرسال الملاحظة'}
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            {data.notes.map((n) => (
              <div
                key={n.id}
                className="rounded-md border border-border bg-bg p-3 space-y-1 text-[0.9rem]"
              >
                {n.patient_note ? (
                  <p className="text-muted">
                    <strong>{isEn ? 'Patient:' : 'المريض:'} </strong>
                    {n.patient_note}
                  </p>
                ) : null}
                {n.body ? (
                  <p>
                    <strong>{isEn ? 'Doctor:' : 'الطبيب:'} </strong>
                    {n.body}
                  </p>
                ) : null}
                <div className="flex items-center justify-between text-[0.75rem] text-muted">
                  <span>{n.created_at.slice(0, 16).replace('T', ' ')}</span>
                  {!n.reviewed_at ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await clinicRepository.markNoteReviewed(n.id);
                        await load();
                      }}
                      className="text-primary hover:underline"
                    >
                      {isEn ? 'Mark reviewed' : 'تمت المراجعة'}
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tab === 'sessions' ? (
        <section className="rounded-lg border border-border bg-surface p-4 space-y-4">
          {data.redFlags.length > 0 ? (
            <div className="space-y-2">
              <h3 className="font-bold text-danger">{isEn ? 'Safety Alerts' : 'تنبيهات الأمان'}</h3>
              {data.redFlags.map((flag) => (
                <div
                  key={flag.id}
                  className="flex items-center justify-between rounded-md border border-danger/30 bg-danger-soft p-3 text-[0.875rem]"
                >
                  <span>{flag.details || flag.type}</span>
                  {!flag.seen_by_clinician ? (
                    <Button
                      variant="secondary"
                      onClick={async () => {
                        await clinicRepository.markRedFlagSeen(flag.id);
                        await load();
                      }}
                    >
                      {isEn ? 'Mark seen' : 'تم الاطلاع'}
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : null}

          <div className="space-y-2">
            <h3 className="font-bold">{isEn ? 'Session Logs' : 'سجل الجلسات'}</h3>
            {data.sessionLogs.length === 0 ? (
              <p className="text-muted text-[0.9rem]">
                {isEn ? 'No sessions logged yet.' : 'لا توجد جلسات مسجلة بعد.'}
              </p>
            ) : (
              data.sessionLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between border-b border-border py-2 text-[0.9rem]"
                >
                  <span>{log.started_at.slice(0, 10)}</span>
                  <Badge variant="neutral">{log.status}</Badge>
                </div>
              ))
            )}
          </div>
        </section>
      ) : null}

      {/* Drill-down History Drawer for Selected Exercise */}
      <Sheet
        open={historyRow !== null}
        onOpenChange={(o) => !o && setHistoryRow(null)}
        title={
          historyRow ? `${historyRow.code} — ${isEn ? historyRow.name_en : historyRow.name_ar}` : ''
        }
      >
        {historyRow ? (
          <div className="p-4 space-y-3 max-h-[75dvh] overflow-y-auto">
            {data.exerciseLogs
              .filter((l) => l.exercise_id === historyRow.exercise_id)
              .map((l) => (
                <div
                  key={l.id}
                  className="rounded-lg border border-border bg-surface p-3 space-y-1 text-[0.875rem]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-muted">
                      {l.created_at.slice(0, 16).replace('T', ' ')}
                    </span>
                    <div className="flex gap-1.5">
                      {l.difficulty ? <Badge variant="primary">{l.difficulty}</Badge> : null}
                      {l.pain_during !== null ? (
                        <Badge variant="danger">{l.pain_during}/10</Badge>
                      ) : null}
                    </div>
                  </div>
                  <p>
                    {l.sets_done}/{l.sets_prescribed} sets · {l.reps_done}/{l.reps_prescribed} reps
                  </p>
                  {l.note ? <p className="text-ink font-medium">{l.note}</p> : null}
                </div>
              ))}
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}
