import { cn } from '@/utils/cn';

export function Card({ children, glass = false, className = '', ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200/80 dark:border-slate-800 transition-colors',
        glass
          ? 'glass-surface shadow-glass dark:shadow-glass-dark'
          : 'bg-white dark:bg-slate-900 shadow-sm',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={cn('px-6 pt-6 pb-2', className)}>{children}</div>;
}

export function CardTitle({ children, className = '' }) {
  return (
    <h3 className={cn('text-lg font-bold text-slate-900 dark:text-slate-100', className)}>
      {children}
    </h3>
  );
}

export function CardDescription({ children, className = '' }) {
  return (
    <p className={cn('text-sm text-slate-600 dark:text-slate-400 mt-1', className)}>{children}</p>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={cn('p-6', className)}>{children}</div>;
}

export function CardFooter({ children, className = '' }) {
  return (
    <div
      className={cn(
        'px-6 py-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between',
        className
      )}
    >
      {children}
    </div>
  );
}
