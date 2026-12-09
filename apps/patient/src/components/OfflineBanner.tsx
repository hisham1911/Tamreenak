import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { patientRepository } from '@/repositories';

export function OfflineBanner() {
  const { t } = useTranslation();
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      void patientRepository.flushOutbox();
    };
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-border bg-primary-soft px-4 py-2.5 text-[0.9rem] text-ink"
    >
      <div className="mx-auto flex max-w-2xl items-center gap-2.5">
        <WifiOff className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <span>{t('app.offlineBanner')}</span>
      </div>
    </div>
  );
}
