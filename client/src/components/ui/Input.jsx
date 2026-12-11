import { forwardRef, useId } from 'react';
import { cn } from '@/utils/cn';

export const Input = forwardRef(function Input(
  { label, error, hint, leftIcon: LeftIcon, rightSlot, id, className = '', ...props },
  ref
) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wider text-[#5A4D3E] dark:text-[#D5C4A1]/90"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {LeftIcon && (
          <LeftIcon
            className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#82715D] dark:text-[#9B8D7A]"
            aria-hidden="true"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={cn(
            'w-full h-11 rounded-xl border bg-[#FFFDF8] dark:bg-[#171613]/90 text-sm text-[#171613] dark:text-[#E9E1D3] placeholder:text-[#82715D]/70 dark:placeholder:text-[#82715D] transition-colors',
            'border-[#82715D]/35 dark:border-[#D5C4A1]/20 focus:border-[#82715D] dark:focus:border-[#D5C4A1] focus:ring-2 focus:ring-[#D5C4A1]/25 focus:outline-none',
            LeftIcon ? 'pl-10' : 'pl-3.5',
            rightSlot ? 'pr-11' : 'pr-3.5',
            error && 'border-[#B34038] dark:border-[#E07D75] focus:border-[#E07D75] focus:ring-[#E07D75]/20',
            className
          )}
          {...props}
        />
        {rightSlot && <div className="absolute right-2.5 flex items-center">{rightSlot}</div>}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#B34038] dark:text-[#E07D75]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p id={hintId} className="text-xs text-[#6C5D4B] dark:text-[#9B8D7A]">
          {hint}
        </p>
      )}
    </div>
  );
});
