import { cn } from '@/utils/cn';

export function Card({ children, glass = false, className = '', ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-[#82715D]/25 dark:border-[#D5C4A1]/15 transition-colors',
        glass
          ? 'glass-surface shadow-glass dark:shadow-glass-dark'
          : 'bg-[#FAF6EE] dark:bg-[#211D19] shadow-sm',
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
    <h3 className={cn('font-editorial text-lg font-semibold text-[#171613] dark:text-[#E9E1D3]', className)}>
      {children}
    </h3>
  );
}

export function CardDescription({ children, className = '' }) {
  return (
    <p className={cn('text-sm text-[#5A4D3E] dark:text-[#A99B87] mt-1', className)}>{children}</p>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={cn('p-6', className)}>{children}</div>;
}

export function CardFooter({ children, className = '' }) {
  return (
    <div
      className={cn(
        'px-6 py-4 border-t border-[#82715D]/15 dark:border-[#D5C4A1]/10 flex items-center justify-between',
        className
      )}
    >
      {children}
    </div>
  );
}
