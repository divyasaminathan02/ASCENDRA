import { cn } from '@/utils/cn';

export function Tabs({ tabs = [], activeTab, onChange, className = '' }) {
  return (
    <div
      role="tablist"
      aria-label="Section tabs"
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-2xl bg-[#EAE1D0] dark:bg-[#302B25] p-1 border border-[#82715D]/20 dark:border-[#D5C4A1]/15',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all',
              isActive
                ? 'bg-[#FAF6EE] dark:bg-[#171613] text-[#171613] dark:text-[#D5C4A1] shadow-sm border border-[#D5C4A1]/25'
                : 'text-[#5A4D3E] dark:text-[#A99B87] hover:text-[#171613] dark:hover:text-[#E9E1D3]'
            )}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
