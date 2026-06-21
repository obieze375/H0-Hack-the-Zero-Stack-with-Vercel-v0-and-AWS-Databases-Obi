/**
 * Real HTTP load test against the deployed API Gateway endpoint.
 *
 * Default profile paces requests to stay under API Gateway throttling and burst limits.
 * Use LOAD_PROFILE=burst to intentionally exceed limits and demonstrate 429 back-pressure.
 */
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const API_URL = process.env.API_URL?.replace(/\/$/, '') || '';
const ENDPOINT = process.env.ENDPOINT || '/health';
const TOTAL_REQUESTS = Number(process.env.TOTAL_REQUESTS || 10_000);
const CONCURRENCY = Number(process.env.CONCURRENCY || 8);
const TARGET_RPS = Number(process.env.TARGET_RPS || 50);
const LOAD_PROFILE = process.env.LOAD_PROFILE || 'sustained';
const MAX_RETRIES = Number(process.env.MAX_RETRIES || 3);
const MAX_ERROR_RATE = Number(process.env.MAX_ERROR_RATE || 0.02);
const MAX_P95_MS = Number(process.env.MAX_P95_MS || 1000);
const RUN_AS_TEST = process.env.RUN_AS_TEST === '1';
const IS_CLI = process.argv[1] === fileURLToPath(import.meta.url);

const RETRYABLE_STATUSES = new Set([0, 429, 502, 503, 504]);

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

function recordStatus(counts, status) {
  const key = status === 0 ? 'network_error' : String(status);
  counts[key] = (counts[key] || 0) + 1;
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
      retryable: RETRYABLE_STATUSES.has(response.status),
      bodyPreview: body.slice(0, 120),
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      elapsedMs: performance.now() - started,
      throttled: false,
      retryable: true,
      error: error instanceof Error ? error.message : 'request failed',
    };
  }
}

async function requestWithRetries(url, maxRetries) {
  let attempt = 0;
  let lastResult = null;

  while (attempt <= maxRetries) {
    lastResult = await requestOnce(url);
    if (lastResult.ok || !lastResult.retryable || attempt === maxRetries) {
      return { ...lastResult, attempts: attempt + 1 };
    }
    await sleep(50 * 2 ** attempt + Math.random() * 25);
    attempt += 1;
  }

  return { ...lastResult, attempts: attempt + 1 };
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
  maxRetries = MAX_RETRIES,
}) {
  const targetUrl = `${apiUrl}${endpoint}`;
  const allLatencies = [];
  const successLatencies = [];
  const statusCounts = {};
  let successes = 0;
  let failures = 0;
  let throttled = 0;
  let serviceUnavailable = 0;
  let hardFailures = 0;
  let retriesUsed = 0;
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
          return requestWithRetries(targetUrl, maxRetries);
        })().then((result) => {
          allLatencies.push(result.elapsedMs);
          recordStatus(statusCounts, result.status);
          if (result.attempts > 1) {
            retriesUsed += result.attempts - 1;
          }

          if (result.ok) {
            successes += 1;
            successLatencies.push(result.elapsedMs);
          } else {
            failures += 1;
            if (result.status === 503) {
              serviceUnavailable += 1;
            }
            if (!result.throttled && result.status !== 503) {
              hardFailures += 1;
            } else if (result.status === 503) {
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
            'Burst mode expects API Gateway 429/503 back-pressure. Pass if hard failures stay low.',
          maxHardErrorRate: MAX_ERROR_RATE,
          maxP95Ms: MAX_P95_MS,
          met:
            hardErrorRate <= MAX_ERROR_RATE &&
            (successLatencies.length === 0 || successLatencyP95 <= MAX_P95_MS),
        }
      : {
          mode: 'sustained',
          note:
            'Sustained mode paces requests and retries transient 503/429 responses.',
          maxHardErrorRate: MAX_ERROR_RATE,
          maxP95Ms: MAX_P95_MS,
          met:
            errorRate <= MAX_ERROR_RATE &&
            (successLatencies.length === 0 || successLatencyP95 <= MAX_P95_MS),
        };

  return {
    targetUrl,
    endpoint,
    loadProfile,
    targetRps: loadProfile === 'burst' ? 0 : targetRps,
    totalRequests,
    concurrency,
    maxRetries,
    completed,
    successes,
    failures,
    throttled,
    serviceUnavailable,
    hardFailures,
    retriesUsed,
    statusCounts,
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
    maxRetries: MAX_RETRIES,
  });

  console.log(JSON.stringify(report, null, 2));

  if (!report.passCriteria.met) {
    if (report.serviceUnavailable > 0) {
      console.error(
        '\nHint: 503 responses mean API Gateway burst/concurrency was exceeded.',
      );
      console.error(
        'Lower HTTP_CONCURRENCY (try 5) and HTTP_TARGET_RPS (try 40), or raise',
      );
      console.error(
        'api_throttling_burst_limit in terraform.tfvars and run terraform apply.',
      );
    } else if (report.throttled > 0 && report.loadProfile === 'sustained') {
      console.error(
        '\nHint: 429 responses mean the client exceeded API Gateway steady-state throttling.',
      );
      console.error(
        'Lower TARGET_RPS or raise api_throttling_rate_limit in terraform.tfvars.',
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

  test('requestWithRetries retries retryable statuses', async () => {
    let calls = 0;
    const original = globalThis.fetch;
    globalThis.fetch = async () => {
      calls += 1;
      if (calls < 3) {
        return { ok: false, status: 503, text: async () => '' };
      }
      return { ok: true, status: 200, text: async () => '{"ok":true}' };
    };

    try {
      const result = await requestWithRetries('https://example.test/health', 3);
      assert.equal(result.ok, true);
      assert.equal(result.attempts, 3);
    } finally {
      globalThis.fetch = original;
    }
  });
} else if (IS_CLI) {
  await main();
}

export {
  percentile,
  runHttpLoad,
  createRateLimiter,
  requestWithRetries,
  requestOnce,
};
