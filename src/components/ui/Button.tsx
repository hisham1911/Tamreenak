import { forwardRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-primary-ink hover:bg-primary-hover border border-transparent',
  accent: 'bg-accent text-accent-ink hover:bg-accent-hover border border-transparent',
  secondary: 'bg-surface-2 text-ink hover:bg-border border border-border',
  outline: 'bg-bg text-ink hover:bg-surface border border-border',
  ghost: 'bg-transparent text-ink hover:bg-surface border border-transparent',
  danger: 'bg-danger text-primary-ink hover:opacity-90 border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-[48px] min-w-[48px] px-4 py-2 text-[0.95rem] font-medium',
  md: 'min-h-[48px] min-w-[48px] px-5 py-3 text-[1rem] font-semibold',
  lg: 'min-h-[56px] min-w-[48px] px-6 py-3.5 text-[1.15rem] font-bold',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      fullWidth = false,
      loading = false,
      disabled,
      className = '',
      type = 'button',
      children,
      ...rest
    },
    ref,
  ) => {
    const isDisabled = Boolean(disabled || loading);
    const accentContrastClass =
      variant === 'accent' && size !== 'lg' ? 'bg-accent-hover hover:bg-accent-hover' : '';

    return (
      <button
        ref={ref}
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={[
          'inline-flex items-center justify-center gap-2 rounded-lg ui-transition select-none',
          'disabled:opacity-50 disabled:pointer-events-none',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          accentContrastClass,
          fullWidth ? 'w-full' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

Button.displayName = 'Button';
