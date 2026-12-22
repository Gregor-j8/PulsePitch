import React, { ReactNode, useId } from 'react';
import { InputProps, SelectProps, TextareaProps } from '../../types';

const fieldStyles = (hasError: boolean, className: string) =>
  [
    'w-full px-4 py-2 rounded-lg border bg-surface text-neutral-900',
    hasError
      ? 'border-danger-500 focus:ring-danger-500 focus:border-danger-500'
      : 'border-neutral-300 focus:ring-primary-500 focus:border-primary-500',
    'focus:outline-none focus:ring-2 focus:ring-offset-0',
    'disabled:bg-neutral-100 disabled:cursor-not-allowed',
    'transition-colors duration-200',
    className,
  ].join(' ');

interface FieldWrapperProps {
  fieldId: string;
  label?: string;
  error?: string;
  helperText?: string;
  children: ReactNode;
}

const FieldWrapper = ({ fieldId, label, error, helperText, children }: FieldWrapperProps) => (
  <div className="w-full">
    {label && (
      <label htmlFor={fieldId} className="block text-sm font-medium text-neutral-700 mb-1">
        {label}
      </label>
    )}
    {children}
    {error && (
      <p id={`${fieldId}-message`} className="mt-1 text-sm text-danger-600">
        {error}
      </p>
    )}
    {helperText && !error && (
      <p id={`${fieldId}-message`} className="mt-1 text-sm text-neutral-500">
        {helperText}
      </p>
    )}
  </div>
);

const useFieldId = (id?: string) => {
  const generatedId = useId();
  return id ?? generatedId;
};

const describedBy = (fieldId: string, error?: string, helperText?: string) =>
  error || helperText ? `${fieldId}-message` : undefined;

export const Input: React.FC<InputProps> = ({ id, label, error, helperText, className = '', ...props }) => {
  const fieldId = useFieldId(id);
  return (
    <FieldWrapper fieldId={fieldId} label={label} error={error} helperText={helperText}>
      <input
        id={fieldId}
        className={fieldStyles(!!error, className)}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy(fieldId, error, helperText)}
        {...props}
      />
    </FieldWrapper>
  );
};

export const Select: React.FC<SelectProps> = ({ id, label, error, helperText, options = [], className = '', ...props }) => {
  const fieldId = useFieldId(id);
  return (
    <FieldWrapper fieldId={fieldId} label={label} error={error} helperText={helperText}>
      <select
        id={fieldId}
        className={fieldStyles(!!error, className)}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy(fieldId, error, helperText)}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled} className="text-neutral-900 bg-surface">
            {option.label}
          </option>
        ))}
      </select>
    </FieldWrapper>
  );
};

export const Textarea: React.FC<TextareaProps> = ({ id, label, error, helperText, className = '', ...props }) => {
  const fieldId = useFieldId(id);
  return (
    <FieldWrapper fieldId={fieldId} label={label} error={error} helperText={helperText}>
      <textarea
        id={fieldId}
        className={fieldStyles(!!error, `resize-y ${className}`)}
        aria-invalid={!!error || undefined}
        aria-describedby={describedBy(fieldId, error, helperText)}
        {...props}
      />
    </FieldWrapper>
  );
};

export default Input;
