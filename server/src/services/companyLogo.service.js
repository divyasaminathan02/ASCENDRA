const LOGO_CACHE = new Map();
const MAX_CACHE_ITEMS = 600;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function setCachedEntry(key, value) {
  if (LOGO_CACHE.size >= MAX_CACHE_ITEMS) {
    const oldestKey = LOGO_CACHE.keys().next().value;
    if (oldestKey) LOGO_CACHE.delete(oldestKey);
  }
  LOGO_CACHE.set(key, { ...value, cachedAt: Date.now() });
}

export function sanitizeDomain(raw = '') {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .replace(/[^a-z0-9.-]/g, '');
  if (!cleaned || !cleaned.includes('.')) return '';
  return cleaned;
}

export function buildCandidateLogoUrls(domain) {
  const clean = sanitizeDomain(domain);
  if (!clean) return [];
  const withWww = clean.startsWith('www.') ? clean : `www.${clean}`;
  return [
    `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${withWww}&size=128`,
    `https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${clean}&size=128`,
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(clean)}&sz=128`,
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(clean)}.ico`,
  ];
}

export async function resolveCachedCompanyLogo(domain) {
  const clean = sanitizeDomain(domain);
  if (!clean) return null;

  const cached = LOGO_CACHE.get(clean);
  if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return cached.ok ? cached : null;
  }

  const candidates = buildCandidateLogoUrls(clean);
  for (const url of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; AscendraLogoResolver/1.0)',
          Accept: 'image/avif,image/webp,image/png,image/svg+xml,image/*,*/*;q=0.8',
        },
      });
      if (!response.ok) continue;
      const contentType = response.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) continue;
      const arrayBuf = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      // Skip empty or tiny 1x1 placeholder responses
      if (buffer.length < 100) continue;

      const entry = { ok: true, buffer, contentType, sourceUrl: url };
      setCachedEntry(clean, entry);
      return entry;
    } catch {
      // Try next official fallback URL
    } finally {
      clearTimeout(timer);
    }
  }

  setCachedEntry(clean, { ok: false });
  return null;
}
