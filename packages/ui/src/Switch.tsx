import * as RadixSwitch from '@radix-ui/react-switch';

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  ariaLabel?: string;
  disabled?: boolean;
}

export function Switch({ checked, onCheckedChange, id, ariaLabel, disabled = false }: SwitchProps) {
  return (
    <RadixSwitch.Root
      id={id}
      checked={checked}
      onCheckedChange={onCheckedChange}
      disabled={disabled}
      aria-label={ariaLabel}
      className="touch-target inline-flex items-center justify-center rounded-full focus-visible:outline-none disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={[
          'relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border p-0.5 ui-transition',
          checked
            ? 'border-primary bg-primary justify-end'
            : 'border-border bg-surface-2 justify-start',
        ].join(' ')}
      >
        <RadixSwitch.Thumb className="block h-6 w-6 rounded-full bg-bg shadow-sm ui-transition" />
      </span>
    </RadixSwitch.Root>
  );
}
