import { useId } from 'react';
import { cn } from '@/utils/cn';

export function AscendraLogo({ size = 'md', showTagline = false, lightText = false, className = '' }) {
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
            <stop offset="0%" stopColor="#171613" />
            <stop offset="100%" stopColor="#302B25" />
          </linearGradient>
        </defs>
        <rect
          width="64"
          height="64"
          rx="16"
          fill={`url(#${gradId})`}
          stroke="#D5C4A1"
          strokeWidth="2.5"
        />
        <path
          d="M16 46h8v-9h9v-9h9v-9"
          stroke="#E9E1D3"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M35 19h11v11"
          stroke="#D5C4A1"
          strokeWidth="4.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            'font-editorial font-bold tracking-[0.06em]',
            lightText
              ? 'text-[#E9E1D3]'
              : 'text-[#171613] dark:text-[#E9E1D3]',
            cfg.text
          )}
        >
          ASCENDRA
        </span>
        {showTagline && (
          <span
            className={cn(
              'font-medium tracking-wider uppercase mt-0.5',
              lightText ? 'text-[#D5C4A1]' : 'text-[#82715D] dark:text-[#D5C4A1]',
              cfg.sub
            )}
          >
            Rise ready.
          </span>
        )}
      </div>
    </div>
  );
}
