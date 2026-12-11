import { cn } from '@/utils/cn';

const BADGE_VARIANTS = {
  neutral:
    'bg-[#EAE1D0] text-[#3E362C] dark:bg-[#302B25] dark:text-[#E9E1D3] border-[#82715D]/25 dark:border-[#D5C4A1]/20',
  primary:
    'bg-[#D5C4A1]/30 text-[#302B25] dark:bg-[#D5C4A1]/15 dark:text-[#D5C4A1] border-[#82715D]/35 dark:border-[#D5C4A1]/35',
  violet:
    'bg-[#82715D]/15 text-[#4D3F30] dark:bg-[#82715D]/25 dark:text-[#E9E1D3] border-[#82715D]/35 dark:border-[#82715D]/40',
  amber:
    'bg-[#D5C4A1]/40 text-[#211D19] dark:bg-[#D5C4A1]/20 dark:text-[#D5C4A1] border-[#B39463]/45',
  success:
    'bg-[#2F7A57]/12 text-[#235F43] dark:bg-[#79B88E]/15 dark:text-[#9FD6B0] border-[#2F7A57]/30 dark:border-[#79B88E]/30',
  warning:
    'bg-[#B37424]/15 text-[#7A4D12] dark:bg-[#D5C4A1]/15 dark:text-[#D5C4A1] border-[#B37424]/30',
  danger:
    'bg-[#B34038]/12 text-[#912E27] dark:bg-[#E07D75]/15 dark:text-[#F09E97] border-[#B34038]/30 dark:border-[#E07D75]/30',
};

export function Badge({ children, variant = 'neutral', className = '' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight',
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral,
        className
      )}
    >
      {children}
    </span>
  );
}
