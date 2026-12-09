import * as RadixSlider from '@radix-ui/react-slider';

export interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  ariaValueText?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-valuetext'?: string;
  disabled?: boolean;
  className?: string;
}

export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 10,
  step = 1,
  ariaLabel,
  ariaLabelledBy,
  ariaValueText,
  'aria-label': ariaLabelAttr,
  'aria-labelledby': ariaLabelledByAttr,
  'aria-valuetext': ariaValueTextAttr,
  disabled = false,
  className = '',
}: SliderProps) {
  const resolvedAriaLabel = ariaLabel ?? ariaLabelAttr;
  const resolvedAriaLabelledBy = ariaLabelledBy ?? ariaLabelledByAttr;
  const resolvedAriaValueText = ariaValueText ?? ariaValueTextAttr;

  return (
    <RadixSlider.Root
      value={[value]}
      onValueChange={(vals) => {
        const next = vals[0];
        if (typeof next === 'number') {
          onValueChange(next);
        }
      }}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      className={[
        'relative flex min-h-[48px] w-full touch-none select-none items-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <RadixSlider.Track className="relative h-2.5 w-full grow overflow-hidden rounded-full bg-surface-2 border border-border">
        <RadixSlider.Range className="absolute h-full bg-primary" />
      </RadixSlider.Track>
      <RadixSlider.Thumb
        aria-label={resolvedAriaLabel}
        aria-labelledby={resolvedAriaLabelledBy}
        aria-valuetext={resolvedAriaValueText}
        className="flex h-12 w-12 min-h-[48px] min-w-[48px] cursor-pointer items-center justify-center rounded-full focus-visible:outline-none"
      >
        <span
          aria-hidden="true"
          className="block h-7 w-7 rounded-full border-2 border-primary bg-bg shadow-sm ui-transition"
        />
      </RadixSlider.Thumb>
    </RadixSlider.Root>
  );
}
