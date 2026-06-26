import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
}

export default function Button({
  children,
  variant = 'primary',
  loading = false,
  className = '',
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const baseStyle =
    'inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all active:scale-[0.98] disabled:active:scale-100 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2';

  const variants = {
    primary:
      'bg-primary-600 text-white shadow-lg shadow-primary-600/25 hover:bg-primary-700 focus-visible:outline-primary-600',
    secondary:
      'bg-secondary-600 text-white shadow-lg shadow-secondary-600/25 hover:bg-secondary-700 focus-visible:outline-secondary-600',
    ghost:
      'border border-cockpit-border bg-cockpit-surface text-cockpit-text hover:bg-cockpit-surface-raised hover:text-white focus-visible:outline-primary-500',
    danger:
      'bg-error text-white shadow-lg shadow-error/25 hover:bg-error/90 focus-visible:outline-error',
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${baseStyle} ${variants[variant]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
