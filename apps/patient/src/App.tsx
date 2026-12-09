import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ConsentGate } from '@/features/auth/ConsentGate';
import { InviteSignInPage } from '@/features/auth/InviteSignInPage';
import { PinLockGate } from '@/features/auth/PinLockGate';
import { useSessionAuth } from '@/features/auth/useSessionAuth';
import { PlanPage } from '@/features/patient/PlanPage';

const PlaySessionPage = lazy(() =>
  import('@/features/player/PlaySessionPage').then((m) => ({ default: m.PlaySessionPage })),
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
const MediaBoardPage = lazy(() =>
  import('@/features/dev/MediaBoardPage').then((m) => ({ default: m.MediaBoardPage })),
);

function RouteLoading() {
  return (
    <div className="min-h-screen bg-bg text-ink p-6">
      <div className="mx-auto max-w-2xl h-32 rounded-lg bg-surface animate-pulse" />
    </div>
  );
}

export function App() {
  const { initialize } = useSessionAuth();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <BrowserRouter>
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/invite" element={<InviteSignInPage />} />
          <Route path="/invite/:token" element={<InviteSignInPage />} />

          <Route
            path="/"
            element={
              <ConsentGate>
                <PinLockGate>
                  <PlanPage />
                </PinLockGate>
              </ConsentGate>
            }
          />
          <Route
            path="/play/:sessionId"
            element={
              <ConsentGate>
                <PinLockGate>
                  <PlaySessionPage />
                </PinLockGate>
              </ConsentGate>
            }
          />
          <Route
            path="/progress"
            element={
              <ConsentGate>
                <PinLockGate>
                  <ProgressPage />
                </PinLockGate>
              </ConsentGate>
            }
          />
          <Route
            path="/install"
            element={
              <ConsentGate>
                <PinLockGate>
                  <InstallGuidePage />
                </PinLockGate>
              </ConsentGate>
            }
          />
          <Route
            path="/settings"
            element={
              <ConsentGate>
                <PinLockGate>
                  <SettingsPage />
                </PinLockGate>
              </ConsentGate>
            }
          />

          {import.meta.env.DEV ? (
            <Route path="/dev/media-board" element={<MediaBoardPage />} />
          ) : null}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
