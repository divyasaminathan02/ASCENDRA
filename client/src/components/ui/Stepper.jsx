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
                ? 'border-[#82715D] dark:border-[#D5C4A1] bg-[#D5C4A1]/15 dark:bg-[#302B25]'
                : isCompleted
                  ? 'border-[#2F7A57]/40 dark:border-[#79B88E]/40 bg-[#FAF6EE] dark:bg-[#211D19]'
                  : 'border-[#82715D]/20 dark:border-[#D5C4A1]/15 bg-[#FAF6EE] dark:bg-[#211D19]'
            )}
          >
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                  isCompleted
                    ? 'bg-[#2F7A57] dark:bg-[#79B88E] text-white dark:text-[#171613]'
                    : isCurrent
                      ? 'bg-[#82715D] dark:bg-[#D5C4A1] text-white dark:text-[#171613]'
                      : 'bg-[#EAE1D0] dark:bg-[#302B25] text-[#5A4D3E] dark:text-[#A99B87]'
                )}
              >
                {isCompleted ? <Check className="h-4 w-4" aria-hidden="true" /> : index + 1}
              </span>
              <span className="text-sm font-bold text-[#171613] dark:text-[#E9E1D3]">
                {step.title}
              </span>
            </div>
            {step.description && (
              <p className="text-xs leading-relaxed text-[#5A4D3E] dark:text-[#A99B87]">
                {step.description}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
