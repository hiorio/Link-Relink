const TRACKING_PARAMETERS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'fbclid',
  'gclid',
  'dclid',
  'msclkid',
]);

export function parseHttpUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export function normalizeUrl(value: string): string {
  const url = parseHttpUrl(value);
  if (!url) {
    throw new Error('HTTP 또는 HTTPS URL이 필요합니다.');
  }

  url.hostname = url.hostname.toLowerCase();
  url.hash = '';

  const parameterKeys: string[] = [];
  url.searchParams.forEach((_value, key) => parameterKeys.push(key));
  for (const key of parameterKeys) {
    if (TRACKING_PARAMETERS.has(key.toLowerCase())) {
      url.searchParams.delete(key);
    }
  }

  normalizeYouTubeUrl(url);

  if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
    url.pathname = url.pathname.replace(/\/+$/, '');
  }

  url.searchParams.sort();
  return url.toString();
}

function normalizeYouTubeUrl(url: URL): void {
  const host = url.hostname.replace(/^www\./, '');
  let videoId: string | null = null;

  if (host === 'youtu.be') {
    videoId = url.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if ((host === 'youtube.com' || host === 'm.youtube.com') && url.pathname === '/watch') {
    videoId = url.searchParams.get('v');
  } else if ((host === 'youtube.com' || host === 'm.youtube.com') && url.pathname.startsWith('/shorts/')) {
    videoId = url.pathname.split('/')[2] ?? null;
  }

  if (!videoId) return;

  url.hostname = 'youtube.com';
  url.pathname = '/watch';
  url.search = '';
  url.searchParams.set('v', videoId);
}
