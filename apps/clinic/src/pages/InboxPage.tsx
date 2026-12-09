import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ClinicianNote, ClinicianProfile, PatientSummary } from '@tamreenak/core';
import { Badge, Button } from '@tamreenak/ui';
import { clinicRepository } from '@/repositories/httpClinicRepository';

export function InboxPage({ profile }: { profile: ClinicianProfile }) {
  const isEn = profile.locale === 'en';
  const [notes, setNotes] = useState<Array<ClinicianNote & { patient_name: string }>>([]);
  const [patients, setPatients] = useState<PatientSummary[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const [inboxNotes, patientList] = await Promise.all([
      clinicRepository.listInboxNotes(),
      clinicRepository.listPatients(),
    ]);
    setNotes(inboxNotes);
    setPatients(patientList);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const flaggedPatients = patients.filter((p) => p.unseen_red_flags_count > 0);

  return (
    <div className="space-y-6">
      <h1>{isEn ? 'Inbox & Alerts' : 'صندوق الوارد والتنبيهات'}</h1>

      <section className="space-y-3">
        <h2 className="text-[1rem] font-bold">
          {isEn ? 'Patients Needing Attention' : 'مرضى يحتاجون متابعة'}
        </h2>
        {flaggedPatients.length === 0 ? (
          <p className="text-[0.9rem] text-muted">
            {isEn ? 'All clear.' : 'لا توجد تنبيهات جديدة.'}
          </p>
        ) : (
          flaggedPatients.map((p) => (
            <div
              key={p.patient.id}
              className="flex items-center justify-between rounded-lg border border-danger/30 bg-danger-soft p-4"
            >
              <div>
                <Link
                  to={`/patients/${p.patient.id}`}
                  className="font-bold text-ink hover:underline"
                >
                  {p.patient.name}
                </Link>
                <p className="text-[0.875rem] text-danger">
                  {isEn ? 'Unseen alerts:' : 'تنبيهات غير مقروءة:'} {p.unseen_red_flags_count}
                </p>
              </div>
              <Link to={`/patients/${p.patient.id}`}>
                <Button variant="secondary">{isEn ? 'Review' : 'مراجعة'}</Button>
              </Link>
            </div>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[1rem] font-bold">
          {isEn ? 'Notes & Messages' : 'الملاحظات والرسائل'}
        </h2>
        {notes.length === 0 ? (
          <p className="text-[0.9rem] text-muted">
            {isEn ? 'No notes yet.' : 'لا توجد ملاحظات بعد.'}
          </p>
        ) : (
          notes.map((n) => (
            <div
              key={n.id}
              className="rounded-lg border border-border bg-surface p-4 space-y-2.5"
              data-testid={`inbox-note-${n.id}`}
            >
              <div className="flex items-center justify-between gap-2">
                <Link to={`/patients/${n.patient_id}`} className="font-bold hover:underline">
                  {n.patient_name}
                </Link>
                {n.reviewed_at ? (
                  <Badge variant="neutral">{isEn ? 'Reviewed' : 'تمت المراجعة'}</Badge>
                ) : (
                  <Badge variant="warning">{isEn ? 'Needs review' : 'بانتظار المراجعة'}</Badge>
                )}
              </div>

              {n.patient_note ? (
                <p className="rounded bg-bg px-3 py-2 text-[0.9rem] text-ink">
                  <strong>{isEn ? 'Patient note: ' : 'ملاحظة المريض: '}</strong>
                  {n.patient_note}
                </p>
              ) : null}

              {n.body ? <p className="text-[0.9rem] text-primary">{n.body}</p> : null}

              {!n.reviewed_at ? (
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={replyDrafts[n.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [n.id]: e.target.value }))
                    }
                    placeholder={
                      isEn ? 'Quick reply visible to patient...' : 'رد سريع يظهر للمريض...'
                    }
                    className="flex-1 min-w-[200px] rounded-md border border-border bg-bg px-3 py-1.5 text-[0.875rem]"
                  />
                  <Button
                    variant="primary"
                    onClick={async () => {
                      const reply = (replyDrafts[n.id] ?? '').trim();
                      if (reply) {
                        await clinicRepository.replyToNote({
                          patient_id: n.patient_id,
                          exercise_log_id: n.exercise_log_id,
                          exercise_id: n.exercise_id,
                          patient_note: n.patient_note,
                          body: reply,
                          visible_to_patient: true,
                        });
                      }
                      await clinicRepository.markNoteReviewed(n.id);
                      await load();
                    }}
                  >
                    {isEn ? 'Send & Mark Reviewed' : 'إرسال وإنهاء المراجعة'}
                  </Button>
                </div>
              ) : null}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
