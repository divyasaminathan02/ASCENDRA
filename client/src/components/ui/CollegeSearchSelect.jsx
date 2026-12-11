import { useEffect, useMemo, useState } from 'react';
import { Building2, Check, ChevronDown, MapPin, RefreshCw, Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';

const ORIGIN_LABELS = {
  officially_verified: 'Verified',
  source_imported: 'Directory',
  community_contributed: 'Community',
  demo_data: 'Demo',
};

/**
 * Searchable College Autocomplete backed by live MongoDB /api/auth/colleges records.
 * Supports server-side debounced search (via onSearchChange) as well as local filtering,
 * single selection (Current Student / Alumni), and multi-college shortlisting (Incoming Student).
 */
export function CollegeSearchSelect({
  label = 'College',
  colleges = [],
  isLoading = false,
  isFetching = false,
  isError = false,
  onRetry,
  onSearchChange,
  multiple = false,
  value,
  onChange,
  placeholder = 'Search by college name, code, or city...',
  error,
  hint,
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCache, setSelectedCache] = useState({});

  useEffect(() => {
    if (!colleges?.length) return;
    setSelectedCache((prev) => {
      const next = { ...prev };
      for (const c of colleges) {
        if (c?.id) next[c.id] = c;
      }
      return next;
    });
  }, [colleges]);

  useEffect(() => {
    if (!onSearchChange) return undefined;
    const timer = setTimeout(() => {
      onSearchChange(search.trim());
    }, 240);
    return () => clearTimeout(timer);
  }, [search, onSearchChange]);

  const selectedIds = useMemo(() => {
    if (multiple) return Array.isArray(value) ? value : [];
    return value ? [value] : [];
  }, [multiple, value]);

  const selectedColleges = useMemo(
    () =>
      selectedIds
        .map((id) => colleges.find((c) => c.id === id) || selectedCache[id])
        .filter(Boolean),
    [colleges, selectedCache, selectedIds]
  );

  const filteredColleges = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = !q || onSearchChange
      ? colleges
      : colleges.filter((c) =>
          [c.name, c.code, c.city, c.state, c.location].some((v) =>
            String(v || '')
              .toLowerCase()
              .includes(q)
          )
        );
    const seen = new Set();
    return list.filter((c) => {
      if (!c?.id || seen.has(c.id)) return false;
      seen.add(c.id);
      return true;
    });
  }, [colleges, search, onSearchChange]);

  const toggleItem = (college) => {
    setSelectedCache((prev) => ({ ...prev, [college.id]: college }));
    if (multiple) {
      const next = selectedIds.includes(college.id)
        ? selectedIds.filter((item) => item !== college.id)
        : [...selectedIds, college.id];
      onChange?.(next);
    } else {
      onChange?.(college.id);
      setOpen(false);
    }
  };

  return (
    <div className="w-full space-y-1.5 relative">
      {label && (
        <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A4D3E] dark:text-[#D5C4A1]/90">
          {label}
        </label>
      )}

      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          'w-full min-h-[2.75rem] flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-sm transition-colors',
          'bg-[#FFFDF8] dark:bg-[#171613]/90 text-[#171613] dark:text-[#E9E1D3]',
          error
            ? 'border-[#B34038] dark:border-[#E07D75]'
            : 'border-[#82715D]/35 dark:border-[#D5C4A1]/20 hover:border-[#82715D] dark:hover:border-[#D5C4A1]/50'
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Building2 className="h-4 w-4 text-[#82715D] dark:text-[#D5C4A1] shrink-0" />
          {isLoading && !colleges.length ? (
            <span className="text-[#82715D]">Loading approved colleges...</span>
          ) : selectedColleges.length === 0 ? (
            <span className="text-[#82715D] truncate">{placeholder}</span>
          ) : !multiple ? (
            <span className="truncate font-medium">
              {selectedColleges[0].name} ({selectedColleges[0].code})
            </span>
          ) : (
            <span className="truncate font-medium">
              {selectedColleges.length} college{selectedColleges.length > 1 ? 's' : ''} shortlisted
            </span>
          )}
        </div>
        <ChevronDown
          className={cn('h-4 w-4 text-[#82715D] transition-transform shrink-0', open && 'rotate-180')}
        />
      </button>

      {/* Selected chips for multi-select */}
      {multiple && selectedColleges.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {selectedColleges.map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D5C4A1]/35 bg-[#D5C4A1]/15 px-2.5 py-0.5 text-xs font-medium text-[#211D19] dark:text-[#E9E1D3]"
            >
              <span>{c.name}</span>
              <button
                type="button"
                onClick={() => toggleItem(c)}
                aria-label={`Remove ${c.name}`}
                className="hover:text-[#E07D75]"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Dropdown panel */}
      {open && (
        <div className="mt-1 rounded-2xl border border-[#82715D]/35 dark:border-[#D5C4A1]/25 bg-[#FAF6EE] dark:bg-[#211D19] shadow-2xl overflow-hidden z-40">
          <div className="p-2.5 border-b border-[#82715D]/20 dark:border-[#D5C4A1]/15 flex items-center gap-2">
            <Search className="h-4 w-4 text-[#82715D] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Indian colleges by name, acronym, city, or state..."
              className="w-full bg-transparent text-sm text-[#171613] dark:text-[#E9E1D3] placeholder:text-[#82715D] focus:outline-none"
              autoFocus
            />
            {isFetching && <span className="text-[11px] text-[#D5C4A1]">Searching...</span>}
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-xs text-[#82715D] hover:text-[#D5C4A1]"
              >
                Clear
              </button>
            )}
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-[#82715D]/10 dark:divide-[#D5C4A1]/10">
            {isLoading && !colleges.length ? (
              <div className="p-4 text-center text-xs text-[#82715D]">Loading colleges...</div>
            ) : isError ? (
              <div className="p-4 text-center space-y-2">
                <p className="text-xs text-[#E07D75]">Unable to load colleges from server.</p>
                {onRetry && (
                  <button
                    type="button"
                    onClick={() => onRetry()}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D5C4A1] underline"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </button>
                )}
              </div>
            ) : filteredColleges.length === 0 ? (
              <div className="p-4 text-center text-xs text-[#82715D]">
                No matching colleges found. Try searching by full institution name or city.
              </div>
            ) : (
              filteredColleges.map((c) => {
                const isSelected = selectedIds.includes(c.id);
                const originBadge = ORIGIN_LABELS[c.dataOrigin] || (c.isSample ? 'Demo' : 'Verified');
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleItem(c)}
                    className={cn(
                      'w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-3 transition-colors',
                      isSelected
                        ? 'bg-[#D5C4A1]/20 dark:bg-[#302B25]'
                        : 'hover:bg-[#EAE1D0]/60 dark:hover:bg-[#302B25]/60'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#171613] dark:text-[#E9E1D3] truncate">
                        {c.name}
                      </p>
                      <p className="text-[11px] text-[#6C5D4B] dark:text-[#9B8D7A] flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-[#82715D] dark:text-[#D5C4A1]">
                          {c.code}
                        </span>
                        {(c.location || c.city || c.state) && (
                          <>
                            <span>•</span>
                            <MapPin className="h-3 w-3 inline" />
                            <span>{c.location || [c.city, c.state].filter(Boolean).join(', ')}</span>
                          </>
                        )}
                        <span>•</span>
                        <span className="text-[#82715D]">{originBadge}</span>
                      </p>
                    </div>
                    {isSelected && (
                      <Check className="h-4 w-4 text-[#82715D] dark:text-[#D5C4A1] shrink-0" />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {isError && !open && (
        <p className="text-xs text-[#E07D75] flex items-center justify-between gap-2">
          <span>Could not load approved colleges.</span>
          {onRetry && (
            <button type="button" onClick={() => onRetry()} className="underline font-semibold">
              Retry
            </button>
          )}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-[#B34038] dark:text-[#E07D75]">
          {error}
        </p>
      )}
      {!error && hint && <p className="text-xs text-[#6C5D4B] dark:text-[#9B8D7A]">{hint}</p>}
    </div>
  );
}
