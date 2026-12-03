import { Check } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Stepper({ steps = [], currentStep = 0, className = '' }) {
  return (
    <ol className={cn('grid gap-4 sm:grid-cols-4', className)} aria-label="Progress steps">
      {steps.map((step, index) => {
        const isCompleted = index < currentStep;
        const isCurrent = index === currentStep;
        return (
          <li
            key={step.title}
            className={cn(
              'relative flex flex-col gap-2 rounded-2xl border p-4 transition-colors',
              isCurrent
                ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10'
                : isCompleted
                  ? 'border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
            )}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  isCompleted
                    ? 'bg-emerald-600 text-white'
                    : isCurrent
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
              </span>
              <span className="text-sm font-bold text-slate-900 dark:text-white">{step.title}</span>
            </div>
            {step.description && (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {step.description}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
