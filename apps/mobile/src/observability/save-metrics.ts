import type { SaveSource } from '@link-reminder/shared';

interface SaveMetric {
  source: SaveSource;
  localStorageMs: number;
  feedbackMs: number;
}

const samples: SaveMetric[] = [];

export function recordSaveMetric(metric: SaveMetric): void {
  samples.push(metric);
  if (samples.length > 100) samples.shift();

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const feedback = samples.map((sample) => sample.feedbackMs).sort((a, b) => a - b);
    const p95Index = Math.max(0, Math.ceil(feedback.length * 0.95) - 1);
    console.info('[save-feedback]', {
      source: metric.source,
      localStorageMs: Math.round(metric.localStorageMs),
      feedbackMs: Math.round(metric.feedbackMs),
      sampleCount: feedback.length,
      feedbackP95Ms: Math.round(feedback[p95Index] ?? 0),
    });
  }
}
