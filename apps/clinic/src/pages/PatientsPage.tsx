import { Copy, Plus, User } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { ClinicianProfile, PatientSummary } from '@tamreenak/core';
import { Badge, Button, Dialog, EmptyState } from '@tamreenak/ui';
import { clinicRepository } from '@/repositories/httpClinicRepository';

export function PatientsPage({ profile }: { profile: ClinicianProfile }) {
  const { t } = useTranslation();
  const isEn = profile.locale === 'en';

  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [notes, setNotes] = useState('');
  const [createdToken, setCreatedToken] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPatients(await clinicRepository.listPatients());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const res = await clinicRepository.createPatientWithInvite({
      name: name.trim(),
      phone: whatsapp.trim() || null,
      whatsapp_number: whatsapp.trim(),
      locale: profile.locale,
      notes: notes.trim(),
      start_date: new Date().toISOString().slice(0, 10),
    });
    setCreatedToken(res.rawToken);
    setName('');
    setWhatsapp('');
    setNotes('');
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1>{t('patients.title')}</h1>
        <Button variant="primary" onClick={() => setCreateOpen(true)} data-testid="add-patient-btn">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{t('patients.add')}</span>
        </Button>
      </div>

      {loading ? (
        <div className="h-32 rounded-lg bg-surface animate-pulse" />
      ) : patients.length === 0 ? (
        <EmptyState
          icon={<User className="h-6 w-6" aria-hidden="true" />}
          title={isEn ? 'No patients yet' : 'لا يوجد مرضى بعد'}
          description={
            isEn ? 'Add a patient to generate an invite link.' : 'أضف مريضاً لإنشاء رابط دعوة.'
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {patients.map((item) => (
            <Link
              key={item.patient.id}
              to={`/patients/${item.patient.id}`}
              className="rounded-lg border border-border bg-surface p-4 hover:border-primary ui-transition space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold text-ink">{item.patient.name}</p>
                {item.unseen_red_flags_count > 0 ? (
                  <Badge variant="danger">{item.unseen_red_flags_count}</Badge>
                ) : null}
              </div>
              <p className="text-[0.875rem] text-muted">{item.patient.notes || '—'}</p>
              <div className="flex flex-wrap gap-2 text-[0.8rem] text-muted">
                <span>
                  {isEn ? '7d Adherence:' : 'التزام 7 أيام:'} {item.adherence_7d_pct}%
                </span>
                <span>·</span>
                <span>
                  {isEn ? 'Latest Pain:' : 'آخر ألم:'}{' '}
                  {item.last_pain_score !== null ? `${item.last_pain_score}/10` : '—'}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Dialog
        open={createOpen}
        onOpenChange={(o) => {
          setCreateOpen(o);
          if (!o) setCreatedToken(null);
        }}
        title={t('patients.add')}
      >
        {createdToken ? (
          <div className="space-y-4">
            <p className="text-[0.9rem] text-muted">
              {isEn
                ? 'Share this one-time invite token with the patient:'
                : 'شارك رمز الدعوة مع المريض:'}
            </p>
            <div
              className="flex items-center justify-between rounded-md border border-border bg-bg p-3 font-mono text-[0.9rem]"
              dir="ltr"
            >
              <span className="truncate">{createdToken}</span>
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(createdToken)}
                className="text-primary"
                aria-label="Copy invite token"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>
            <Button
              variant="primary"
              fullWidth
              onClick={() => {
                setCreateOpen(false);
                setCreatedToken(null);
              }}
            >
              {t('common.back')}
            </Button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
            <div>
              <label className="block text-[0.875rem] font-medium mb-1">{t('patients.name')}</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-md border border-border bg-bg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-[0.875rem] font-medium mb-1">
                {t('patients.whatsapp')}
              </label>
              <input
                type="text"
                dir="ltr"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                className="w-full rounded-md border border-border bg-bg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-[0.875rem] font-medium mb-1">
                {t('patients.notes')}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-md border border-border bg-bg px-3 py-2"
              />
            </div>
            <Button type="submit" variant="primary" fullWidth>
              {t('patients.createInvite')}
            </Button>
          </form>
        )}
      </Dialog>
    </div>
  );
}
