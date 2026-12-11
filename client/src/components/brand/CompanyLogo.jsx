import { useEffect, useMemo, useState } from 'react';
import { API_BASE_URL } from '@/api/client';
import { cn } from '@/utils/cn';

const resolvedSrcCache = new Map();

function extractDomain(company) {
  const raw = company?.domain || company?.website || '';
  return String(raw)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .replace(/[^a-z0-9.-]/g, '');
}

function getInitials(name = '') {
  const parts = String(name)
    .replace(/\(.*?\)/g, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CO';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function CompanyLogo({ company, size = 'md', className = '' }) {
  const domain = extractDomain(company);
  const slug = company?.slug || '';
  const name = company?.name || 'Company';
  const cacheKey = slug || domain || name.toLowerCase();

  const candidates = useMemo(() => {
    const list = [];
    const baseApi = API_BASE_URL.replace(/\/$/, '');
    const logoDevToken = import.meta.env.VITE_LOGO_DEV_TOKEN;
    if (domain && logoDevToken) {
      list.push(
        `https://img.logo.dev/${encodeURIComponent(domain)}?token=${encodeURIComponent(logoDevToken)}&size=128&fallback=404`
      );
    }
    const storedLogo = String(company?.logoUrl || '').trim();
    const isExternalStored =
      storedLogo.startsWith('https://') &&
      !/white\.(svg|png)/i.test(storedLogo) &&
      !storedLogo.includes('clearbit.com');
    if (domain) {
      const withWww = domain.startsWith('www.') ? domain : `www.${domain}`;
      list.push(
        `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${withWww}&size=128`
      );
    }
    if (slug || domain) {
      list.push(
        `${baseApi}/companies/logo/${encodeURIComponent(slug || domain)}${
          domain ? `?domain=${encodeURIComponent(domain)}` : ''
        }`
      );
    }
    if (isExternalStored) {
      list.push(storedLogo);
    }
    if (domain) {
      list.push(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`);
    }
    return Array.from(new Set(list));
  }, [company?.logoUrl, domain, slug]);

  const cachedUrl = resolvedSrcCache.get(cacheKey);
  const [attemptIdx, setAttemptIdx] = useState(0);
  const [exhausted, setExhausted] = useState(cachedUrl === null || candidates.length === 0);

  useEffect(() => {
    const entry = resolvedSrcCache.get(cacheKey);
    if (entry === null || candidates.length === 0) {
      setExhausted(true);
      setAttemptIdx(0);
    } else if (typeof entry === 'string') {
      const idx = candidates.indexOf(entry);
      setAttemptIdx(idx >= 0 ? idx : 0);
      setExhausted(false);
    } else {
      setAttemptIdx(0);
      setExhausted(false);
    }
  }, [cacheKey, candidates]);

  const sizeClass =
    size === 'sm'
      ? 'h-9 w-9 rounded-xl p-1 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 rounded-2xl p-2 text-base'
        : 'h-11 w-11 rounded-xl p-1.5 text-sm';

  const currentSrc = !exhausted ? candidates[attemptIdx] : null;

  return (
    <div
      className={cn(
        'shrink-0 flex items-center justify-center overflow-hidden bg-white border border-slate-200 dark:border-slate-700 shadow-xs select-none',
        sizeClass,
        className
      )}
      title={name}
    >
      {currentSrc ? (
        <img
          src={currentSrc}
          alt={`${name} official logo`}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
          onLoad={() => {
            resolvedSrcCache.set(cacheKey, currentSrc);
          }}
          onError={() => {
            if (attemptIdx + 1 < candidates.length) {
              setAttemptIdx((prev) => prev + 1);
            } else {
              resolvedSrcCache.set(cacheKey, null);
              setExhausted(true);
            }
          }}
        />
      ) : (
        <span className="font-extrabold tracking-tight text-indigo-700" aria-hidden="true">
          {getInitials(name)}
        </span>
      )}
    </div>
  );
}
