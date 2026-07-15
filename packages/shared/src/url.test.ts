import { describe, expect, it } from 'vitest';
import { normalizeUrl, parseHttpUrl } from './url';

describe('parseHttpUrl', () => {
  it('HTTP와 HTTPS만 허용한다', () => {
    expect(parseHttpUrl('https://example.com/a')).not.toBeNull();
    expect(parseHttpUrl('http://example.com')).not.toBeNull();
    expect(parseHttpUrl('ftp://example.com')).toBeNull();
    expect(parseHttpUrl('not a url')).toBeNull();
  });
});

describe('normalizeUrl', () => {
  it('호스트, fragment, 추적 파라미터와 끝 슬래시를 보수적으로 정규화한다', () => {
    expect(
      normalizeUrl('HTTPS://Example.COM:443/news/?utm_source=test&id=42#heading'),
    ).toBe('https://example.com/news?id=42');
  });

  it('사이트 고유 쿼리는 유지하고 정렬한다', () => {
    expect(normalizeUrl('https://example.com/search?b=2&q=hello&a=1')).toBe(
      'https://example.com/search?a=1&b=2&q=hello',
    );
  });

  it.each([
    'https://youtu.be/abc123?utm_source=x',
    'https://www.youtube.com/watch?v=abc123&feature=share',
    'https://m.youtube.com/shorts/abc123?si=test',
  ])('유튜브 URL을 통합한다: %s', (input) => {
    expect(normalizeUrl(input)).toBe('https://youtube.com/watch?v=abc123');
  });
});
