#!/usr/bin/env node
/**
 * Seed demo users + scores through the real API so DynamoDB and CloudWatch
 * metrics have something to show in the AWS Console.
 *
 * Usage:
 *   API_URL=https://xxx.execute-api.us-east-1.amazonaws.com node scripts/seed-demo-data.mjs
 *
 * Optional:
 *   USER_COUNT=20 LEADERBOARD_READS=50 node scripts/seed-demo-data.mjs
 */
const API_URL = process.env.API_URL?.replace(/\/$/, '') || '';
const USER_COUNT = Number(process.env.USER_COUNT || 10);
const LEADERBOARD_READS = Number(process.env.LEADERBOARD_READS || 25);
const PASSWORD = process.env.SEED_PASSWORD || 'DemoPass123!';

async function api(path, options = {}, token) {
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `${path} failed (${response.status})`);
  }
  return payload;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function seedUser(index) {
  const username = `pilot_${String(index).padStart(3, '0')}`;
  const email = `${username}@demo.flappybirdfork.com`;
  const score = Math.floor(Math.random() * 40) + 1;

  let token;
  try {
    const registered = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, username, password: PASSWORD }),
    });
    token = registered.token;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.toLowerCase().includes('already')) {
      throw error;
    }
    const loggedIn = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier: email, password: PASSWORD }),
    });
    token = loggedIn.token;
  }

  await api(
    '/scores',
    {
      method: 'POST',
      body: JSON.stringify({ score }),
    },
    token,
  );

  return { username, email, score };
}

async function main() {
  if (!API_URL) {
    throw new Error(
      'Set API_URL to your Terraform api_endpoint, e.g. API_URL=https://xxx.execute-api.us-east-1.amazonaws.com',
    );
  }

  console.log(`Seeding ${USER_COUNT} demo pilots against ${API_URL}`);
  const created = [];

  for (let i = 1; i <= USER_COUNT; i += 1) {
    const pilot = await seedUser(i);
    created.push(pilot);
    console.log(`  ✓ ${pilot.username} score=${pilot.score}`);
    await sleep(100);
  }

  console.log(`\nGenerating ${LEADERBOARD_READS} leaderboard reads...`);
  for (let i = 0; i < LEADERBOARD_READS; i += 1) {
    await api('/leaderboard?limit=25');
    await sleep(40);
  }

  const leaderboard = await api('/leaderboard?limit=10');
  console.log('\nTop pilots:');
  for (const entry of leaderboard.entries || []) {
    console.log(`  #${entry.rank} ${entry.username} — ${entry.bestScore}`);
  }

  console.log('\nDone. Check CloudWatch in 2-5 minutes:');
  console.log('  AWS Console → CloudWatch → Metrics → DynamoDB → TableName');
  console.log('  Metrics: ConsumedReadCapacityUnits, ConsumedWriteCapacityUnits');
  console.log('\nOr run:');
  console.log('  MINUTES_AGO=15 ./scripts/cloudwatch-load-report.sh');
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
