import React, { forwardRef } from 'react';

const FormInput = forwardRef(function FormInput(
  { label, error, hint, id, className = '', as = 'input', icon: Icon, ...props },
  ref
) {
  const inputId = id || props.name;
  const Component = as;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
          {props.required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        )}
        <Component
          ref={ref}
          id={inputId}
          className={`input-field ${Icon ? 'pl-10' : ''} ${
            error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : ''
          } ${as === 'textarea' ? 'min-h-[100px] resize-y' : ''}`}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
          {...props}
        />
      </div>
      {error && (
        <p id={`${inputId}-error`} className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
      {!error && hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
});

export default FormInput;
