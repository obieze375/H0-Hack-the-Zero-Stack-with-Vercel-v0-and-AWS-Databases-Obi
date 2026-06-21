/**
 * Real HTTP load test against the deployed API Gateway endpoint.
 *
 * Default profile stays under API Gateway throttling (100 req/s in terraform).
 * Use LOAD_PROFILE=burst to intentionally exceed limits and demonstrate 429 back-pressure.
 *
 * Examples:
 *   API_URL=https://xxx.execute-api.us-east-1.amazonaws.com npm run test:load:api
 *
 *   API_URL=https://xxx.execute-api.us-east-1.amazonaws.com \
 *     ENDPOINT='/leaderboard?limit=25' TOTAL_REQUESTS=10000 TARGET_RPS=80 \
 *     node tests/load/api-http-load.mjs
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const API_URL = process.env.API_URL?.replace(/\/$/, '') || '';
const ENDPOINT = process.env.ENDPOINT || '/health';
const TOTAL_REQUESTS = Number(process.env.TOTAL_REQUESTS || 10_000);
const CONCURRENCY = Number(process.env.CONCURRENCY || 25);
const TARGET_RPS = Number(process.env.TARGET_RPS || 80);
const LOAD_PROFILE = process.env.LOAD_PROFILE || 'sustained';
const MAX_ERROR_RATE = Number(process.env.MAX_ERROR_RATE || 0.02);
const MAX_P95_MS = Number(process.env.MAX_P95_MS || 1000);
const RUN_AS_TEST = process.env.RUN_AS_TEST === '1';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

function createRateLimiter(targetRps) {
  if (!targetRps || targetRps <= 0) {
    return async () => {};
  }

  const intervalMs = 1000 / targetRps;
  let nextSlotAt = performance.now();

  return async () => {
    const now = performance.now();
    if (now < nextSlotAt) {
      await sleep(nextSlotAt - now);
    }
    nextSlotAt = Math.max(performance.now(), nextSlotAt) + intervalMs;
  };
}

async function runHttpLoad({
  apiUrl,
  endpoint,
  totalRequests,
  concurrency,
  targetRps = 0,
  loadProfile = 'sustained',
}) {
  const targetUrl = `${apiUrl}${endpoint}`;
  const allLatencies = [];
  const successLatencies = [];
  let successes = 0;
  let failures = 0;
  let throttled = 0;
  let hardFailures = 0;
  let inFlight = 0;
  let nextRequest = 0;
  const waitForRateLimit =
    loadProfile === 'burst' ? async () => {} : createRateLimiter(targetRps);
  const started = performance.now();

  await new Promise((resolve) => {
    const launch = () => {
      while (inFlight < concurrency && nextRequest < totalRequests) {
        nextRequest += 1;
        inFlight += 1;

        (async () => {
          await waitForRateLimit();
          return requestOnce(targetUrl);
        })().then((result) => {
          allLatencies.push(result.elapsedMs);
          if (result.ok) {
            successes += 1;
            successLatencies.push(result.elapsedMs);
          } else {
            failures += 1;
            if (!result.throttled) {
              hardFailures += 1;
            }
          }
          if (result.throttled) {
            throttled += 1;
          }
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

  allLatencies.sort((a, b) => a - b);
  successLatencies.sort((a, b) => a - b);
  const elapsedMs = performance.now() - started;
  const completed = successes + failures;
  const errorRate = completed === 0 ? 1 : failures / completed;
  const hardErrorRate = completed === 0 ? 1 : hardFailures / completed;
  const successLatencyP95 = percentile(successLatencies, 95);

  const passCriteria =
    loadProfile === 'burst'
      ? {
          mode: 'burst',
          note:
            'Burst mode expects API Gateway 429 throttling. Pass if hard failures stay low.',
          maxHardErrorRate: MAX_ERROR_RATE,
          maxP95Ms: MAX_P95_MS,
          met:
            hardErrorRate <= MAX_ERROR_RATE &&
            (successLatencies.length === 0 || successLatencyP95 <= MAX_P95_MS),
        }
      : {
          mode: 'sustained',
          note:
            'Sustained mode rate-limits the client to stay under API Gateway throttling.',
          maxHardErrorRate: MAX_ERROR_RATE,
          maxP95Ms: MAX_P95_MS,
          met:
            hardErrorRate <= MAX_ERROR_RATE &&
            (successLatencies.length === 0 || successLatencyP95 <= MAX_P95_MS),
        };

  return {
    targetUrl,
    endpoint,
    loadProfile,
    targetRps: loadProfile === 'burst' ? 0 : targetRps,
    totalRequests,
    concurrency,
    completed,
    successes,
    failures,
    throttled,
    hardFailures,
    errorRate: Number(errorRate.toFixed(4)),
    hardErrorRate: Number(hardErrorRate.toFixed(4)),
    requestsPerSecond: Number((completed / (elapsedMs / 1000)).toFixed(2)),
    successfulRequestsPerSecond: Number(
      (successes / (elapsedMs / 1000)).toFixed(2),
    ),
    elapsedMs: Number(elapsedMs.toFixed(2)),
    latencyMs: {
      all: {
        min: Number((allLatencies[0] || 0).toFixed(2)),
        p50: Number(percentile(allLatencies, 50).toFixed(2)),
        p95: Number(percentile(allLatencies, 95).toFixed(2)),
        p99: Number(percentile(allLatencies, 99).toFixed(2)),
        max: Number((allLatencies[allLatencies.length - 1] || 0).toFixed(2)),
      },
      successfulOnly: {
        min: Number((successLatencies[0] || 0).toFixed(2)),
        p50: Number(percentile(successLatencies, 50).toFixed(2)),
        p95: Number(successLatencyP95.toFixed(2)),
        p99: Number(percentile(successLatencies, 99).toFixed(2)),
        max: Number(
          (successLatencies[successLatencies.length - 1] || 0).toFixed(2),
        ),
      },
    },
    passCriteria,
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
    targetRps: TARGET_RPS,
    loadProfile: LOAD_PROFILE,
  });

  console.log(JSON.stringify(report, null, 2));

  if (!report.passCriteria.met) {
    if (report.throttled > 0 && report.loadProfile === 'sustained') {
      console.error(
        '\nHint: many 429 responses usually means the client exceeded API Gateway throttling.',
      );
      console.error(
        'Keep TARGET_RPS at or below your terraform api_throttling_rate_limit (default 100),',
      );
      console.error(
        'or raise api_throttling_rate_limit in terraform.tfvars and run terraform apply.',
      );
    }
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

export { percentile, runHttpLoad, createRateLimiter };
