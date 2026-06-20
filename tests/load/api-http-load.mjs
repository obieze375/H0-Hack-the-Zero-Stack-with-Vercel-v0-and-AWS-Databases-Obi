/**
 * Real HTTP load test against the deployed API Gateway endpoint.
 *
 * Use this to prove the ranked/leaderboard path survives production traffic and
 * to generate numbers you can correlate with CloudWatch during a demo.
 *
 * Examples:
 *   API_URL=https://xxx.execute-api.us-east-1.amazonaws.com \
 *     node tests/load/api-http-load.mjs
 *
 *   API_URL=https://xxx.execute-api.us-east-1.amazonaws.com \
 *     ENDPOINT=/leaderboard?limit=25 TOTAL_REQUESTS=100000 CONCURRENCY=200 \
 *     node tests/load/api-http-load.mjs
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const API_URL = process.env.API_URL?.replace(/\/$/, '') || '';
const ENDPOINT = process.env.ENDPOINT || '/health';
const TOTAL_REQUESTS = Number(process.env.TOTAL_REQUESTS || 10_000);
const CONCURRENCY = Number(process.env.CONCURRENCY || 100);
const MAX_ERROR_RATE = Number(process.env.MAX_ERROR_RATE || 0.02);
const MAX_P95_MS = Number(process.env.MAX_P95_MS || 1000);
const RUN_AS_TEST = process.env.RUN_AS_TEST === '1';

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1),
  );
  return sorted[index];
}

async function requestOnce(url) {
  const started = performance.now();
  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { accept: 'application/json' },
    });
    const elapsedMs = performance.now() - started;
    const body = await response.text();
    return {
      ok: response.ok,
      status: response.status,
      elapsedMs,
      throttled: response.status === 429,
      bodyPreview: body.slice(0, 120),
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      elapsedMs: performance.now() - started,
      throttled: false,
      error: error instanceof Error ? error.message : 'request failed',
    };
  }
}

async function runHttpLoad({
  apiUrl,
  endpoint,
  totalRequests,
  concurrency,
}) {
  const targetUrl = `${apiUrl}${endpoint}`;
  const latencies = [];
  let successes = 0;
  let failures = 0;
  let throttled = 0;
  let inFlight = 0;
  let nextRequest = 0;
  const started = performance.now();

  await new Promise((resolve) => {
    const launch = () => {
      while (inFlight < concurrency && nextRequest < totalRequests) {
        const requestId = nextRequest;
        nextRequest += 1;
        inFlight += 1;

        requestOnce(targetUrl).then((result) => {
          latencies.push(result.elapsedMs);
          if (result.ok) successes += 1;
          else failures += 1;
          if (result.throttled) throttled += 1;
          inFlight -= 1;

          if (successes + failures === totalRequests) {
            resolve();
            return;
          }
          launch();
        });
      }
    };

    launch();
  });

  latencies.sort((a, b) => a - b);
  const elapsedMs = performance.now() - started;
  const completed = successes + failures;
  const errorRate = completed === 0 ? 1 : failures / completed;

  return {
    targetUrl,
    endpoint,
    totalRequests,
    concurrency,
    completed,
    successes,
    failures,
    throttled,
    errorRate: Number(errorRate.toFixed(4)),
    requestsPerSecond: Number((completed / (elapsedMs / 1000)).toFixed(2)),
    elapsedMs: Number(elapsedMs.toFixed(2)),
    latencyMs: {
      min: Number((latencies[0] || 0).toFixed(2)),
      p50: Number(percentile(latencies, 50).toFixed(2)),
      p95: Number(percentile(latencies, 95).toFixed(2)),
      p99: Number(percentile(latencies, 99).toFixed(2)),
      max: Number((latencies[latencies.length - 1] || 0).toFixed(2)),
    },
    passCriteria: {
      maxErrorRate: MAX_ERROR_RATE,
      maxP95Ms: MAX_P95_MS,
      met:
        errorRate <= MAX_ERROR_RATE &&
        percentile(latencies, 95) <= MAX_P95_MS,
    },
  };
}

async function main() {
  if (!API_URL) {
    throw new Error(
      'Set API_URL to your Terraform api_endpoint before running the HTTP load test.',
    );
  }

  const report = await runHttpLoad({
    apiUrl: API_URL,
    endpoint: ENDPOINT,
    totalRequests: TOTAL_REQUESTS,
    concurrency: CONCURRENCY,
  });

  console.log(JSON.stringify(report, null, 2));

  if (!report.passCriteria.met) {
    process.exitCode = 1;
  }
}

if (RUN_AS_TEST) {
  test('http load test runner validates math helpers', () => {
    assert.equal(percentile([10, 20, 30], 50), 20);
    assert.equal(percentile([10, 20, 30], 95), 30);
  });
} else {
  await main();
}

export { percentile, runHttpLoad };
