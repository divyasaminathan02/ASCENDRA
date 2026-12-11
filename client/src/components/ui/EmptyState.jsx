import { Sparkles } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon = Sparkles,
  title = 'Nothing here yet',
  description = 'Items you add or unlock will appear right here.',
  actionLabel,
  onAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-[#82715D]/40 dark:border-[#D5C4A1]/25 bg-[#F1E9D8]/50 dark:bg-[#211D19]/70 px-6 py-12">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D5C4A1]/25 text-[#5A4D3E] dark:bg-[#302B25] dark:text-[#D5C4A1] border border-[#D5C4A1]/20 mb-4">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-editorial text-lg font-semibold text-[#171613] dark:text-[#E9E1D3]">
        {title}
      </h3>
      <p className="mt-1.5 max-w-md text-sm text-[#5A4D3E] dark:text-[#A99B87]">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} size="sm" className="mt-5">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
