import type { ReactNode } from 'react';

type BadgeProps = {
  children: ReactNode;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'expense';
};

const tones = {
  neutral: 'bg-brand-50 text-brand-500',
  success: 'bg-brand-500/15 text-brand-500',
  warning: 'text-muted ring-1 ring-line',
  danger: 'bg-red-500/10 text-red-500',
  expense: 'bg-expense-soft text-expense',
} as const;

export function Badge({ children, tone = 'neutral' }: BadgeProps) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}
