import { useId } from 'react';
import { cn } from '@/utils/cn';

export function AscendraLogo({ size = 'md', showTagline = false, className = '' }) {
  const gradId = useId();
  const sizes = {
    sm: { icon: 28, text: 'text-base', sub: 'text-[10px]' },
    md: { icon: 34, text: 'text-xl', sub: 'text-[11px]' },
    lg: { icon: 42, text: 'text-2xl', sub: 'text-xs' },
  };
  const cfg = sizes[size] || sizes.md;

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradId} x1="8" y1="56" x2="56" y2="8" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4f46e5" />
            <stop offset="100%" stopColor="#7c3aed" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${gradId})`} />
        <path
          d="M16 46h8v-9h9v-9h9v-9"
          stroke="#ffffff"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M35 19h11v11"
          stroke="#fbbf24"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            'font-extrabold tracking-tight bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-500 dark:from-indigo-400 dark:via-violet-400 dark:to-amber-300 bg-clip-text text-transparent',
            cfg.text
          )}
        >
          ASCENDRA
        </span>
        {showTagline && (
          <span className={cn('font-medium text-slate-500 dark:text-slate-400 mt-0.5', cfg.sub)}>
            Rise ready.
          </span>
        )}
      </div>
    </div>
  );
}
