import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { ClinicianProfile, Locale } from '@tamreenak/core';
import { ClinicShell } from '@/components/ClinicShell';
import { InboxPage } from '@/pages/InboxPage';
import { LibraryPage } from '@/pages/LibraryPage';
import { LoginPage } from '@/pages/LoginPage';
import { PatientDetailPage } from '@/pages/PatientDetailPage';
import { PatientsPage } from '@/pages/PatientsPage';
import { PlansPage } from '@/pages/PlansPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { clinicRepository } from '@/repositories';

export function App() {
  const routerBasename = import.meta.env.BASE_URL.replace(/\/$/, '');
  const [profile, setProfile] = useState<ClinicianProfile | null>(
    () => clinicRepository.getStoredSession()?.clinician ?? null,
  );

  const syncProfile = () => {
    const stored = clinicRepository.getStoredSession();
    if (!stored) {
      setProfile(null);
      return;
    }
    setProfile(stored.clinician);
    clinicRepository
      .getSettings()
      .then(setProfile)
      .catch(() => setProfile(null));
  };

  useEffect(() => {
    syncProfile();
  }, []);

  const handleLocaleChange = async (locale: Locale) => {
    if (!profile) return;
    const updated = await clinicRepository.updateSettings({ locale });
    setProfile(updated);
  };

  return (
    <BrowserRouter basename={routerBasename || undefined}>
      <Routes>
        <Route path="/login" element={<LoginPage onAuthenticated={syncProfile} />} />
        <Route
          path="/*"
          element={
            !profile ? (
              <Navigate to="/login" replace />
            ) : (
              <ClinicShell profile={profile} onLocaleChange={(loc) => void handleLocaleChange(loc)}>
                <Routes>
                  <Route path="/" element={<PatientsPage profile={profile} />} />
                  <Route
                    path="/patients/:patientId"
                    element={<PatientDetailPage profile={profile} />}
                  />
                  <Route path="/plans" element={<PlansPage profile={profile} />} />
                  <Route path="/library" element={<LibraryPage profile={profile} />} />
                  <Route path="/inbox" element={<InboxPage profile={profile} />} />
                  <Route
                    path="/settings"
                    element={<SettingsPage profile={profile} onUpdated={setProfile} />}
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </ClinicShell>
            )
          }
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
