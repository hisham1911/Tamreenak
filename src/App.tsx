import { Suspense, lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConsentGate } from '@/features/auth/ConsentGate';
import { PinLockGate } from '@/features/auth/PinLockGate';
import { TodayPage } from '@/features/patient/TodayPage';

const InviteSignInPage = lazy(() =>
  import('@/features/auth/InviteSignInPage').then((m) => ({ default: m.InviteSignInPage })),
);
const SessionPlayerPage = lazy(() =>
  import('@/features/player/SessionPlayerPage').then((m) => ({ default: m.SessionPlayerPage })),
);
const ProgressPage = lazy(() =>
  import('@/features/patient/ProgressPage').then((m) => ({ default: m.ProgressPage })),
);
const InstallGuidePage = lazy(() =>
  import('@/features/patient/InstallGuidePage').then((m) => ({ default: m.InstallGuidePage })),
);
const SettingsPage = lazy(() =>
  import('@/features/patient/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const TherapistLayout = lazy(() =>
  import('@/features/therapist/TherapistLayout').then((m) => ({ default: m.TherapistLayout })),
);
const PoseEditorPage = lazy(() =>
  import('@/features/dev/PoseEditorPage').then((m) => ({ default: m.PoseEditorPage })),
);
const ContactSheetPage = lazy(() =>
  import('@/features/dev/ContactSheetPage').then((m) => ({ default: m.ContactSheetPage })),
);

function LoadingFallback() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6 text-muted">
      {t('common.loading')}
    </div>
  );
}

function PatientRoute({ children }: { children: React.ReactNode }) {
  return (
    <PinLockGate>
      <ConsentGate>{children}</ConsentGate>
    </PinLockGate>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingFallback />}>
        <Routes>
          <Route path="/invite" element={<InviteSignInPage />} />
          <Route path="/invite/:token" element={<InviteSignInPage />} />

          <Route
            path="/"
            element={
              <PatientRoute>
                <TodayPage />
              </PatientRoute>
            }
          />
          <Route
            path="/play/:sessionId"
            element={
              <PatientRoute>
                <SessionPlayerPage />
              </PatientRoute>
            }
          />
          <Route
            path="/progress"
            element={
              <PatientRoute>
                <ProgressPage />
              </PatientRoute>
            }
          />
          <Route
            path="/install"
            element={
              <PatientRoute>
                <InstallGuidePage />
              </PatientRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <PatientRoute>
                <SettingsPage />
              </PatientRoute>
            }
          />

          <Route path="/therapist/*" element={<TherapistLayout />} />

          <Route path="/dev" element={<Navigate to="/dev/contact-sheet" replace />} />
          <Route path="/dev/pose-editor" element={<PoseEditorPage />} />
          <Route path="/dev/contact-sheet" element={<ContactSheetPage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
