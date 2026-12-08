import * as RadixDialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}

export function Sheet({ open, onOpenChange, title, description, children }: SheetProps) {
  const { t } = useTranslation();

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-modal-backdrop bg-ink/45" />
        <RadixDialog.Content className="fixed inset-x-0 bottom-0 z-modal mx-auto flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-lg border border-b-0 border-border bg-bg text-start focus:outline-none">
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-border" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="space-y-1">
              <RadixDialog.Title className="text-[1.25rem] font-bold text-ink">
                {title}
              </RadixDialog.Title>
              {description ? (
                <RadixDialog.Description className="text-[0.9rem] text-muted">
                  {description}
                </RadixDialog.Description>
              ) : null}
            </div>
            <RadixDialog.Close
              aria-label={t('common.close')}
              className="touch-target inline-flex items-center justify-center rounded-md text-muted hover:bg-surface hover:text-ink ui-transition shrink-0"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </RadixDialog.Close>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
