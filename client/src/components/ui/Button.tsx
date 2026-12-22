import { LoaderCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'sm' | 'md';

/**
 * The one button look of the site (and of the app's AppButton): a pill.
 * Primary: solid brand fill (mint with dark text in the dark theme, green with white text in the light one).
 * Secondary: transparent with a hairline ring. Ghost: text only, tinted on hover.
 */
const variants: Record<ButtonVariant, string> = {
  primary:
    'mk-primary disabled:opacity-50 aria-busy:opacity-100',
  secondary:
    'bg-transparent text-ink ring-1 ring-line hover:bg-brand-500/[0.06] hover:ring-brand-400 disabled:opacity-50',
  ghost: 'bg-transparent text-muted hover:bg-brand-500/[0.08] hover:text-ink disabled:opacity-50',
};

const sizes: Record<ButtonSize, string> = {
  md: 'min-h-11 px-5 text-[0.9375rem] sm:text-sm',
  sm: 'min-h-9 px-3.5 text-sm',
};

/** Classes for anything that should look like a button, e.g. a `<Link>` call to action. */
export function buttonClasses({
  variant = 'primary',
  size = 'md',
  className = '',
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}): string {
  return `inline-flex items-center justify-center gap-2 rounded-full font-semibold no-underline transition touch-manipulation active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: ReactNode;
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loadingText,
  className = '',
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      // Full width on phones, own width from sm up, unless the caller asks for w-full (form submits).
      className={buttonClasses({
        variant,
        size,
        className: `w-full ${/(^|\s)w-full(\s|$)/.test(className) ? '' : 'sm:w-auto'} ${className}`,
      })}
      disabled={disabled || isLoading}
      aria-busy={isLoading}
      {...props}
    >
      {isLoading ? (
        <>
          <LoaderCircle className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
          {/* One row: the label and any icon stay next to the spinner instead of wrapping. */}
          <span className="inline-flex min-w-0 items-center gap-2">{loadingText ?? children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
