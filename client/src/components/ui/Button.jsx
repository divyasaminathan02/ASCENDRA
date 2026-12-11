import { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

const VARIANTS = {
  primary:
    'bg-[#82715D] text-[#FAF6EE] hover:bg-[#6E5E4B] dark:bg-[#D5C4A1] dark:text-[#171613] dark:hover:bg-[#E9E1D3] shadow-sm shadow-black/20 font-semibold',
  secondary:
    'bg-[#EAE1D0] text-[#171613] hover:bg-[#DFD2BA] dark:bg-[#302B25] dark:text-[#E9E1D3] dark:hover:bg-[#3D362E]',
  outline:
    'border border-[#82715D]/40 dark:border-[#D5C4A1]/30 bg-transparent text-[#211D19] dark:text-[#E9E1D3] hover:bg-[#82715D]/10 dark:hover:bg-[#D5C4A1]/10',
  ghost:
    'bg-transparent text-[#3E362C] dark:text-[#C8BCA8] hover:bg-[#82715D]/10 dark:hover:bg-[#302B25]/80',
  amber:
    'bg-[#D5C4A1] text-[#171613] hover:bg-[#E9E1D3] shadow-sm shadow-black/25 font-semibold',
  danger: 'bg-[#B34038] text-white hover:bg-[#99342D] dark:bg-[#C94D44] dark:hover:bg-[#B34038]',
};

const SIZES = {
  sm: 'h-9 px-3.5 text-xs rounded-xl gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-12 px-6 text-base rounded-2xl gap-2.5',
};

export const Button = forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    type = 'button',
    className = '',
    ...props
  },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5C4A1] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#171613] disabled:opacity-55 disabled:pointer-events-none select-none',
        VARIANTS[variant] || VARIANTS.primary,
        SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
});
