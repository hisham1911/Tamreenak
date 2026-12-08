import {
  AlertTriangle,
  Check,
  ClipboardEdit,
  Copy,
  Eye,
  KeyRound,
  Plus,
  QrCode,
  Search,
  ShieldBan,
  UserPlus,
  Users,
} from 'lucide-react';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateShort, formatDigits, formatPercent } from '@/i18n/formatters';
import { getRepository } from '@/repositories';
import type { InviteToken, Locale, PatientSummary } from '@/types/domain';
import { useTherapistContext } from './TherapistLayout';

interface CreatedInviteState {
  patientName: string;
  inviteUrl: string;
  qrDataUrl: string;
  expiresAt: string;
  inviteId: string;
}

function getInviteStatus(
  token: InviteToken,
  nowMs: number,
): 'active' | 'redeemed' | 'revoked' | 'expired' {
  if (token.revoked_at) return 'revoked';
  if (token.redeemed_at) return 'redeemed';
  if (Date.parse(token.expires_at) <= nowMs) return 'expired';
  return 'active';
}

function buildInviteUrl(rawToken: string): string {
  if (typeof window === 'undefined') {
    return `/invite/${encodeURIComponent(rawToken)}`;
  }
  return `${window.location.origin}/invite/${encodeURIComponent(rawToken)}`;
}

function todayDateInputValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function PatientsListPage() {
  const { t, i18n } = useTranslation();
  const { therapistId, locale, numeralStyle, refreshRedFlags } = useTherapistContext();

  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [invitesByPatient, setInvitesByPatient] = useState<Record<string, InviteToken[]>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const hasLoadedRef = useRef<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyRedFlags, setOnlyRedFlags] = useState<boolean>(false);
  const [expandedInvitesPatientId, setExpandedInvitesPatientId] = useState<string | null>(null);

  // New Patient Dialog state
  const [newPatientOpen, setNewPatientOpen] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>('');
  const [phoneInput, setPhoneInput] = useState<string>('');
  const [whatsappInput, setWhatsappInput] = useState<string>('+201000000000');
  const [patientLocale, setPatientLocale] = useState<Locale>('ar');
  const [startDateInput, setStartDateInput] = useState<string>(() => todayDateInputValue());
  const [notesInput, setNotesInput] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Invite / QR preview state (used both after New Patient creation and for Generate New Invite)
  const [invitePreview, setInvitePreview] = useState<CreatedInviteState | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [busyInviteActionId, setBusyInviteActionId] = useState<string | null>(null);

  const loadPatientsAndInvites = useCallback(async () => {
    if (!hasLoadedRef.current) {
      setLoading(true);
    }
    setError(null);
    try {
      const repo = await getRepository();
      const summaries = await repo.listTherapistPatients(therapistId);
      setPatients(summaries);

      const inviteEntries = await Promise.all(
        summaries.map(async (summary) => {
          const tokens = await repo.listInviteTokens(summary.patient.id);
          return [summary.patient.id, tokens] as const;
        }),
      );
      setInvitesByPatient(Object.fromEntries(inviteEntries));
      hasLoadedRef.current = true;
      await refreshRedFlags();
    } catch (err) {
      setError(err instanceof Error ? err.message : i18n.t('common.error'));
    } finally {
      setLoading(false);
    }
  }, [i18n, therapistId, refreshRedFlags]);

  useEffect(() => {
    void loadPatientsAndInvites();
  }, [loadPatientsAndInvites]);

  const filteredPatients = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return patients.filter((item) => {
      if (onlyRedFlags && item.unseen_red_flags_count === 0) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        item.patient.name,
        item.patient.phone ?? '',
        item.patient.whatsapp_number,
        item.active_program_name_ar ?? '',
        item.active_program_name_en ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [patients, searchQuery, onlyRedFlags]);

  const openQrForToken = useCallback(
    async (patientName: string, rawToken: string, invite: InviteToken) => {
      const inviteUrl = buildInviteUrl(rawToken);
      const qrDataUrl = await QRCode.toDataURL(inviteUrl, { width: 220, margin: 2 });
      setCopiedUrl(false);
      setInvitePreview({
        patientName,
        inviteUrl,
        qrDataUrl,
        expiresAt: invite.expires_at,
        inviteId: invite.id,
      });
    },
    [],
  );

  const handleCreatePatient = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setFormError(locale === 'ar' ? 'يرجى إدخال اسم المريض.' : 'Please enter the patient name.');
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      const repo = await getRepository();
      const { patient, invite, rawToken } = await repo.createPatientWithInvite(therapistId, {
        name: trimmedName,
        phone: phoneInput.trim() ? phoneInput.trim() : null,
        whatsapp_number: whatsappInput.trim(),
        locale: patientLocale,
        notes: notesInput.trim(),
        start_date: startDateInput || todayDateInputValue(),
      });

      await openQrForToken(patient.name, rawToken, invite);
      setNameInput('');
      setPhoneInput('');
      setWhatsappInput('+201000000000');
      setNotesInput('');
      setStartDateInput(todayDateInputValue());
      await loadPatientsAndInvites();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateNewInvite = async (patientId: string, patientName: string) => {
    setBusyInviteActionId(patientId);
    try {
      const repo = await getRepository();
      const { invite, rawToken } = await repo.generateInviteToken(therapistId, patientId);
      const tokens = await repo.listInviteTokens(patientId);
      setInvitesByPatient((prev) => ({ ...prev, [patientId]: tokens }));
      setExpandedInvitesPatientId(patientId);
      await openQrForToken(patientName, rawToken, invite);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusyInviteActionId(null);
    }
  };

  const handleRevokeInvite = async (patientId: string, inviteId: string) => {
    setBusyInviteActionId(inviteId);
    try {
      const repo = await getRepository();
      await repo.revokeInviteToken(inviteId);
      const tokens = await repo.listInviteTokens(patientId);
      setInvitesByPatient((prev) => ({ ...prev, [patientId]: tokens }));
      if (invitePreview?.inviteId === inviteId) {
        setInvitePreview(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.error'));
    } finally {
      setBusyInviteActionId(null);
    }
  };

  const handleCopyInviteUrl = async (url: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopiedUrl(true);
        window.setTimeout(() => setCopiedUrl(false), 2000);
      } catch {
        // Ignore clipboard denial
      }
    }
  };

  const nowMs = Date.now();
  const totalUnseenAlerts = patients.reduce((acc, p) => acc + p.unseen_red_flags_count, 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-ink">{t('therapist.patients')}</h1>
          <p className="text-[0.9rem] text-muted">
            {locale === 'ar'
              ? 'متابعة الالتزام الأسبوعي، تنبيهات الألم، وروابط الدعوة الآمنة.'
              : 'Track 7-day adherence, safety red flags, and passwordless invite links.'}
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => {
            setInvitePreview(null);
            setFormError(null);
            setNewPatientOpen(true);
          }}
          className="min-h-[44px]"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{t('therapist.newPatient')}</span>
        </Button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-3">
        <div className="relative min-w-[220px] flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              locale === 'ar'
                ? 'ابحث بالاسم أو رقم الواتساب أو البرنامج...'
                : 'Search by patient name, WhatsApp, or program...'
            }
            aria-label={locale === 'ar' ? 'بحث في المرضى' : 'Search patients'}
            className="min-h-[44px] w-full rounded-md border border-border bg-bg ps-9 pe-3 py-2 text-[0.95rem] text-ink"
          />
        </div>

        <button
          type="button"
          onClick={() => setOnlyRedFlags((prev) => !prev)}
          aria-pressed={onlyRedFlags}
          className={[
            'inline-flex min-h-[44px] items-center gap-2 rounded-md border px-3 py-2 text-[0.9rem] font-medium ui-transition',
            onlyRedFlags
              ? 'border-danger bg-danger-soft text-danger'
              : 'border-border bg-bg text-ink hover:bg-surface-2',
          ].join(' ')}
        >
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          <span>
            {locale === 'ar' ? 'تنبيهات السلامة فقط' : 'Red flags only'}
            {totalUnseenAlerts > 0 ? ` (${formatDigits(totalUnseenAlerts, numeralStyle)})` : ''}
          </span>
        </button>
      </div>

      {error ? (
        <div className="rounded-lg border border-border bg-danger-soft p-4 text-[0.95rem] text-danger">
          {error}
        </div>
      ) : null}

      {/* Patients Roster */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-16 rounded-lg border border-border bg-surface animate-pulse" />
          <div className="h-16 rounded-lg border border-border bg-surface animate-pulse" />
        </div>
      ) : filteredPatients.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" aria-hidden="true" />}
          title={locale === 'ar' ? 'لا يوجد مرضى مطابقون' : 'No matching patients'}
          description={
            locale === 'ar'
              ? 'أضف مريضاً جديداً لإنشاء رابط دعوة ورمز QR، أو عدّل كلمات البحث.'
              : 'Create a new patient to generate an invite link & QR code, or clear your filter.'
          }
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setInvitePreview(null);
                setNewPatientOpen(true);
              }}
              className="min-h-[44px]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t('therapist.newPatient')}</span>
            </Button>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-bg">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-b border-border bg-surface text-[0.85rem] font-semibold text-muted">
                  <th className="px-4 py-3 text-start">{locale === 'ar' ? 'المريض' : 'Patient'}</th>
                  <th className="px-4 py-3 text-start">{t('therapist.adherence')}</th>
                  <th className="px-4 py-3 text-start">{t('therapist.lastPain')}</th>
                  <th className="px-4 py-3 text-start">
                    {locale === 'ar' ? 'آخر نشاط' : 'Last Active'}
                  </th>
                  <th className="px-4 py-3 text-start">{t('therapist.redFlags')}</th>
                  <th className="px-4 py-3 text-end">
                    {locale === 'ar' ? 'الإجراءات' : 'Actions'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-[0.95rem]">
                {filteredPatients.map((summary) => {
                  const { patient } = summary;
                  const tokens = invitesByPatient[patient.id] ?? [];
                  const activeTokens = tokens.filter(
                    (tok) => getInviteStatus(tok, nowMs) === 'active',
                  );
                  const isInvitesExpanded = expandedInvitesPatientId === patient.id;
                  const programName =
                    locale === 'ar'
                      ? summary.active_program_name_ar
                      : summary.active_program_name_en;

                  return (
                    <tr key={patient.id} className="align-top hover:bg-surface/60 ui-transition">
                      <td className="px-4 py-3.5">
                        <div className="space-y-1">
                          <Link
                            to={`/therapist/patients/${patient.id}`}
                            className="font-semibold text-ink hover:text-primary ui-transition"
                          >
                            {patient.name}
                          </Link>
                          <p className="text-[0.825rem] text-muted">
                            {programName ??
                              (locale === 'ar' ? 'بدون برنامج نشط' : 'No active program')}
                          </p>
                          <p className="text-[0.8rem] text-muted tabular-nums" dir="ltr">
                            {patient.whatsapp_number || patient.phone || '—'}
                          </p>
                        </div>

                        {isInvitesExpanded ? (
                          <div className="mt-3 rounded-md border border-border bg-surface p-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-[0.825rem] font-semibold text-ink">
                                {locale === 'ar' ? 'رموز الدعوة' : 'Invite Tokens'}
                              </span>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={busyInviteActionId === patient.id}
                                onClick={() =>
                                  void handleGenerateNewInvite(patient.id, patient.name)
                                }
                                className="min-h-[38px] px-3 py-1 text-[0.825rem]"
                              >
                                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{locale === 'ar' ? 'إنشاء دعوة جديدة' : 'New Invite'}</span>
                              </Button>
                            </div>

                            {tokens.length === 0 ? (
                              <p className="text-[0.825rem] text-muted">
                                {locale === 'ar' ? 'لا توجد دعوات بعد.' : 'No invite tokens yet.'}
                              </p>
                            ) : (
                              <ul className="space-y-2">
                                {tokens.map((tok) => {
                                  const status = getInviteStatus(tok, nowMs);
                                  const badgeVariant =
                                    status === 'active'
                                      ? 'success'
                                      : status === 'redeemed'
                                        ? 'primary'
                                        : 'neutral';
                                  const statusLabel =
                                    locale === 'ar'
                                      ? status === 'active'
                                        ? 'نشط'
                                        : status === 'redeemed'
                                          ? 'مُستخدم'
                                          : status === 'revoked'
                                            ? 'ملغى'
                                            : 'منتهي'
                                      : status;

                                  return (
                                    <li
                                      key={tok.id}
                                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-bg px-2.5 py-2 text-[0.825rem]"
                                    >
                                      <div className="flex flex-wrap items-center gap-2">
                                        <Badge variant={badgeVariant}>{statusLabel}</Badge>
                                        <span className="text-muted tabular-nums">
                                          {locale === 'ar' ? 'ينتهي:' : 'Expires:'}{' '}
                                          {formatDateShort(tok.expires_at, locale, numeralStyle)}
                                        </span>
                                      </div>

                                      <div className="flex flex-wrap items-center gap-1.5">
                                        {status === 'active' && tok.preview_token ? (
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                              void openQrForToken(
                                                patient.name,
                                                tok.preview_token ?? '',
                                                tok,
                                              )
                                            }
                                            className="min-h-[36px] px-2.5 py-1 text-[0.8rem]"
                                          >
                                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                                            <span>QR</span>
                                          </Button>
                                        ) : null}
                                        {status === 'active' ? (
                                          <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={busyInviteActionId === tok.id}
                                            onClick={() =>
                                              void handleRevokeInvite(patient.id, tok.id)
                                            }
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
                          </div>
                        ) : null}
                      </td>

                      <td className="px-4 py-3.5 tabular-nums">
                        <Badge
                          variant={
                            summary.adherence_7d_pct >= 70
                              ? 'success'
                              : summary.adherence_7d_pct > 0
                                ? 'warning'
                                : 'neutral'
                          }
                        >
                          {formatPercent(summary.adherence_7d_pct, locale, numeralStyle)}
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5 tabular-nums">
                        {summary.last_pain_score !== null ? (
                          <Badge variant={summary.last_pain_score >= 7 ? 'danger' : 'neutral'}>
                            {formatDigits(summary.last_pain_score, numeralStyle)} /{' '}
                            {formatDigits(10, numeralStyle)}
                          </Badge>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-[0.875rem] text-muted tabular-nums">
                        {summary.last_active_at
                          ? formatDateShort(summary.last_active_at, locale, numeralStyle)
                          : locale === 'ar'
                            ? 'لم يبدأ بعد'
                            : 'Not yet'}
                      </td>

                      <td className="px-4 py-3.5">
                        {summary.unseen_red_flags_count > 0 ? (
                          <Badge variant="danger" className="tabular-nums">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {formatDigits(summary.unseen_red_flags_count, numeralStyle)}{' '}
                              {locale === 'ar' ? 'جديد' : 'unseen'}
                            </span>
                          </Badge>
                        ) : (
                          <span className="text-[0.85rem] text-muted">
                            {locale === 'ar' ? 'لا يوجد' : 'None'}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Link
                            to={`/therapist/patients/${patient.id}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-[0.85rem] font-medium text-ink hover:bg-surface-2 ui-transition"
                          >
                            <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
                            <span>{locale === 'ar' ? 'التفاصيل' : 'Details'}</span>
                          </Link>

                          <Link
                            to={`/therapist/programs/${patient.id}`}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 py-1.5 text-[0.85rem] font-medium text-ink hover:bg-surface ui-transition"
                          >
                            <ClipboardEdit className="h-4 w-4 text-primary" aria-hidden="true" />
                            <span>{locale === 'ar' ? 'البرنامج' : 'Program'}</span>
                          </Link>

                          <button
                            type="button"
                            onClick={() =>
                              setExpandedInvitesPatientId((prev) =>
                                prev === patient.id ? null : patient.id,
                              )
                            }
                            aria-expanded={isInvitesExpanded}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 py-1.5 text-[0.85rem] font-medium text-ink hover:bg-surface ui-transition"
                          >
                            <QrCode className="h-4 w-4 text-muted" aria-hidden="true" />
                            <span>
                              {locale === 'ar' ? 'الدعوات' : 'Invites'} (
                              {formatDigits(activeTokens.length, numeralStyle)})
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Patient Radix Dialog */}
      <Dialog
        open={newPatientOpen}
        onOpenChange={setNewPatientOpen}
        title={t('therapist.newPatient')}
        description={
          locale === 'ar'
            ? 'أدخل بيانات المريض لإنشاء رابط دعوة ورمز QR صالح لمدة 14 يوماً.'
            : 'Create a patient record and generate a revocable 14-day invite link & QR code.'
        }
      >
        <form onSubmit={(e) => void handleCreatePatient(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-patient-name" className="block text-[0.9rem] font-semibold">
              {locale === 'ar' ? 'اسم المريض' : 'Patient Name'}
            </label>
            <input
              id="new-patient-name"
              type="text"
              required
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder={locale === 'ar' ? 'مثال: سارة محمود' : 'e.g. Sara Mahmoud'}
              className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="new-patient-whatsapp" className="block text-[0.9rem] font-semibold">
                {locale === 'ar' ? 'رقم واتساب' : 'WhatsApp Number'}
              </label>
              <input
                id="new-patient-whatsapp"
                type="tel"
                dir="ltr"
                value={whatsappInput}
                onChange={(e) => setWhatsappInput(e.target.value)}
                placeholder="+201000000000"
                className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-patient-phone" className="block text-[0.9rem] font-semibold">
                {locale === 'ar' ? 'هاتف إضافي (اختياري)' : 'Phone (Optional)'}
              </label>
              <input
                id="new-patient-phone"
                type="tel"
                dir="ltr"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink tabular-nums"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="new-patient-locale" className="block text-[0.9rem] font-semibold">
                {locale === 'ar' ? 'لغة التطبيق للمريض' : 'Preferred Language'}
              </label>
              <select
                id="new-patient-locale"
                value={patientLocale}
                onChange={(e) => setPatientLocale(e.target.value as Locale)}
                className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
              >
                <option value="ar">العربية (RTL)</option>
                <option value="en">English (LTR)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="new-patient-start-date" className="block text-[0.9rem] font-semibold">
                {locale === 'ar' ? 'تاريخ البدء' : 'Start Date'}
              </label>
              <input
                id="new-patient-start-date"
                type="date"
                dir="ltr"
                value={startDateInput}
                onChange={(e) => setStartDateInput(e.target.value)}
                className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="new-patient-notes" className="block text-[0.9rem] font-semibold">
              {locale === 'ar' ? 'ملاحظات سريرية' : 'Clinical Notes'}
            </label>
            <textarea
              id="new-patient-notes"
              rows={3}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder={
                locale === 'ar'
                  ? 'مثال: آلام أسفل الظهر دون أعراض عصبية...'
                  : 'e.g. Mechanical lower back discomfort, focus on gentle mobility...'
              }
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-[0.95rem] text-ink"
            />
          </div>

          {formError ? <p className="text-[0.875rem] text-danger">{formError}</p> : null}

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setNewPatientOpen(false)}
              className="min-h-[44px]"
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={submitting}
              className="min-h-[44px]"
            >
              {locale === 'ar' ? 'حفظ وإنشاء رابط الدعوة' : 'Create & Generate Invite'}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Invite URL & QR Preview Dialog */}
      <Dialog
        open={invitePreview !== null}
        onOpenChange={(open) => {
          if (!open) setInvitePreview(null);
        }}
        title={t('therapist.inviteQr')}
        description={
          invitePreview
            ? `${invitePreview.patientName} — ${locale === 'ar' ? 'ينتهي في' : 'Expires'} ${formatDateShort(invitePreview.expiresAt, locale, numeralStyle)}`
            : undefined
        }
      >
        {invitePreview ? (
          <div className="space-y-4">
            <div className="flex justify-center rounded-lg border border-border bg-bg p-4">
              <img
                src={invitePreview.qrDataUrl}
                alt={`QR code for ${invitePreview.patientName}`}
                width={220}
                height={220}
                className="h-[220px] w-[220px]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="invite-url-readonly"
                className="block text-[0.85rem] font-semibold text-muted"
              >
                {locale === 'ar' ? 'رابط الدعوة الخاص بالمريض' : 'Patient Invite Link'}
              </label>
              <input
                id="invite-url-readonly"
                type="text"
                readOnly
                dir="ltr"
                value={invitePreview.inviteUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="min-h-[44px] w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-[0.85rem] text-ink"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleCopyInviteUrl(invitePreview.inviteUrl)}
                className="min-h-[44px]"
              >
                {copiedUrl ? (
                  <Check className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Copy className="h-4 w-4" aria-hidden="true" />
                )}
                <span>
                  {copiedUrl
                    ? locale === 'ar'
                      ? 'تم نسخ الرابط'
                      : 'Copied!'
                    : t('therapist.copyLink')}
                </span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setInvitePreview(null);
                  setNewPatientOpen(false);
                }}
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
