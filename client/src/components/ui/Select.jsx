import { forwardRef, useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

export const Select = forwardRef(function Select(
  { label, error, hint, options = [], placeholder, id, className = '', children, ...props },
  ref
) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const errorId = `${selectId}-error`;

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-semibold uppercase tracking-wider text-[#5A4D3E] dark:text-[#D5C4A1]/90"
        >
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'w-full h-11 appearance-none rounded-xl border bg-[#FFFDF8] dark:bg-[#171613]/90 pl-3.5 pr-10 text-sm text-[#171613] dark:text-[#E9E1D3] transition-colors',
            'border-[#82715D]/35 dark:border-[#D5C4A1]/20 focus:border-[#82715D] dark:focus:border-[#D5C4A1] focus:ring-2 focus:ring-[#D5C4A1]/25 focus:outline-none',
            error && 'border-[#B34038] dark:border-[#E07D75]',
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {children ||
            options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#82715D]"
          aria-hidden="true"
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#B34038] dark:text-[#E07D75]">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-[#6C5D4B] dark:text-[#9B8D7A]">{hint}</p>}
    </div>
  );
});
