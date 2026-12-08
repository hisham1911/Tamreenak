import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  hideCloseButton?: boolean;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  hideCloseButton = false,
}: DialogProps) {
  const { t } = useTranslation();

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-modal-backdrop bg-ink/45" />
        <RadixDialog.Content className="fixed start-1/2 top-1/2 z-modal w-[calc(100%-2rem)] max-w-lg -translate-y-1/2 ltr:-translate-x-1/2 rtl:translate-x-1/2 rounded-lg border border-border bg-bg p-6 text-start shadow-sm focus:outline-none">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="space-y-1">
              <RadixDialog.Title className="text-[1.25rem] font-bold text-ink">
                {title}
              </RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="text-[0.95rem] text-muted">
                  {description}
                </RadixDialog.Description>
              ) : null}
            </div>
            {!hideCloseButton ? (
              <RadixDialog.Close
                aria-label={t('common.close')}
                className="touch-target inline-flex items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink ui-transition shrink-0"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </RadixDialog.Close>
            ) : null}
          </div>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
