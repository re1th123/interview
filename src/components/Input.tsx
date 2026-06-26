import React, { forwardRef } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  suffix?: React.ReactNode;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, helperText, error, suffix, className = '', disabled, id, ...props }, ref) => {
    const inputId = id || `input-${Math.random().toString(36).substr(2, 9)}`;

    return (
      <div className="w-full space-y-1.5 text-left">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold uppercase tracking-wider text-cockpit-label select-none"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          <input
            ref={ref}
            id={inputId}
            disabled={disabled}
            className={`w-full rounded-lg border bg-cockpit-bg px-3 py-2.5 text-sm text-cockpit-text transition-all focus:outline-none focus:ring-1 ${
              error
                ? 'border-error focus:border-error focus:ring-error'
                : 'border-cockpit-border-subtle focus:border-primary-500 focus:ring-primary-500'
            } ${disabled ? 'opacity-40 cursor-not-allowed bg-cockpit-surface-raised' : ''} ${className}`}
            {...props}
          />
          {suffix && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center z-10">
              {suffix}
            </div>
          )}
        </div>

        {error && (
          <p className="text-xs text-error font-medium animate-fade-in" role="alert">
            {error}
          </p>
        )}
        {!error && helperText && (
          <p className="text-xs text-cockpit-dim">
            {helperText}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;
