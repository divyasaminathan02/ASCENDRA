import { Card, CardContent } from './Card';
import { Badge } from './Badge';
import { cn } from '@/utils/cn';

export function Stat({ label, value, helper, badge, badgeVariant = 'primary', icon: Icon, className = '' }) {
  return (
    <Card className={cn('hover:border-[#82715D]/50 dark:hover:border-[#D5C4A1]/40', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6C5D4B] dark:text-[#9B8D7A]">
              {label}
            </p>
            <div className="font-sans text-2xl sm:text-3xl font-extrabold text-[#171613] dark:text-[#E9E1D3] tracking-tight">
              {value}
            </div>
          </div>
          {Icon && (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#D5C4A1]/25 text-[#5A4D3E] dark:bg-[#302B25] dark:text-[#D5C4A1] border border-[#D5C4A1]/20">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
        </div>
        {(helper || badge) && (
          <div className="mt-3 flex items-center justify-between gap-2">
            {helper && <span className="text-xs text-[#5A4D3E] dark:text-[#A99B87]">{helper}</span>}
            {badge && <Badge variant={badgeVariant}>{badge}</Badge>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
