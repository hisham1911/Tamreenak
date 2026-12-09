import * as RadixTabs from '@radix-ui/react-tabs';
import type { ReactNode } from 'react';

export interface TabItem {
  value: string;
  label: string;
  content?: ReactNode;
}

export interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  items: TabItem[];
  ariaLabel?: string;
  className?: string;
}

export function Tabs({ value, onValueChange, items, ariaLabel, className = '' }: TabsProps) {
  return (
    <RadixTabs.Root
      value={value}
      onValueChange={onValueChange}
      className={['w-full', className].filter(Boolean).join(' ')}
    >
      <RadixTabs.List
        aria-label={ariaLabel}
        className="flex flex-wrap gap-1.5 rounded-lg border border-border bg-surface p-1.5"
      >
        {items.map((item) => (
          <RadixTabs.Trigger
            key={item.value}
            value={item.value}
            className="min-h-[48px] min-w-[48px] flex-1 rounded-md px-3 py-2 text-[0.95rem] font-semibold text-muted ui-transition hover:text-ink data-[state=active]:bg-bg data-[state=active]:text-ink data-[state=active]:border data-[state=active]:border-border"
          >
            {item.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
      {items.map((item) =>
        item.content !== undefined ? (
          <RadixTabs.Content
            key={item.value}
            value={item.value}
            className="mt-4 focus:outline-none"
          >
            {item.content}
          </RadixTabs.Content>
        ) : null,
      )}
    </RadixTabs.Root>
  );
}
