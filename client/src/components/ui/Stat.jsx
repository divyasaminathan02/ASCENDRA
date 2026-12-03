import { Card, CardContent } from './Card';
import { Badge } from './Badge';
import { cn } from '@/utils/cn';

export function Stat({ label, value, helper, badge, badgeVariant = 'primary', icon: Icon, className = '' }) {
  return (
    <Card className={cn('hover:border-indigo-200 dark:hover:border-indigo-500/40', className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {label}
            </p>
            <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {value}
            </div>
          </div>
          {Icon && (
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
        </div>
        {(helper || badge) && (
          <div className="mt-3 flex items-center justify-between gap-2">
            {helper && <span className="text-xs text-slate-600 dark:text-slate-400">{helper}</span>}
            {badge && <Badge variant={badgeVariant}>{badge}</Badge>}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
