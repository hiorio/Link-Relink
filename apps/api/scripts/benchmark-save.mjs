import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

const apiUrl = process.env.API_URL ?? 'http://localhost:3000';
const requests = Number(process.env.BENCH_REQUESTS ?? 100);
const concurrency = Number(process.env.BENCH_CONCURRENCY ?? 10);
const deviceId = randomUUID();

const authResponse = await fetch(`${apiUrl}/v1/auth/anonymous`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ deviceId, platform: 'web', appVersion: 'benchmark' }),
});
if (!authResponse.ok) throw new Error(`Anonymous auth failed: ${authResponse.status}`);
const { accessToken } = await authResponse.json();

const durations = [];
let next = 0;

await Promise.all(
  Array.from({ length: concurrency }, async () => {
    while (next < requests) {
      const index = next++;
      const startedAt = performance.now();
      const response = await fetch(`${apiUrl}/v1/user-links`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          url: `https://example.com/benchmark/${index}`,
          clientRequestId: randomUUID(),
          source: 'in_app',
          sharedAt: new Date().toISOString(),
        }),
      });
      if (!response.ok) throw new Error(`Save failed: ${response.status}`);
      await response.arrayBuffer();
      durations.push(performance.now() - startedAt);
    }
  }),
);

durations.sort((a, b) => a - b);
const percentile = (p) => durations[Math.max(0, Math.ceil(durations.length * p) - 1)];
console.log(
  JSON.stringify(
    {
      requests,
      concurrency,
      p50Ms: Number(percentile(0.5).toFixed(1)),
      p95Ms: Number(percentile(0.95).toFixed(1)),
      maxMs: Number(percentile(1).toFixed(1)),
    },
    null,
    2,
  ),
);
