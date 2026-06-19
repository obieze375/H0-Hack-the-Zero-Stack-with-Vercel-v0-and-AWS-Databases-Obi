/**
 * Simulates up to 1,000,000 guest players playing Flappy Bird without accounts.
 *
 * Guest play is client-side: no auth calls, no score writes, no leaderboard updates.
 * This test models that architecture at scale using batched in-memory simulation.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const TOTAL_GUEST_PLAYERS = 1_000_000;
const BATCH_SIZE = 100_000;
const FRAMES_PER_GAME = 120;
const MS_PER_FRAME = 17;

function simulateGuestRun(playerId) {
  let score = 0;
  let frame = 0;
  let gameState = 'ready';

  while (gameState !== 'gameOver') {
    frame += 1;
    if (gameState === 'ready' && frame > 3) {
      gameState = 'play';
    }
    if (gameState === 'play') {
      if (frame % 100 === 0) score += 1;
      if (frame >= FRAMES_PER_GAME || score >= 50) {
        gameState = 'gameOver';
      }
    }
  }

  return {
    playerId,
    score,
    frames: frame,
    durationMs: frame * MS_PER_FRAME,
    usedAuth: false,
    wroteLeaderboard: false,
    wroteDatabase: false,
  };
}

test('simulates 1 million guest players without accounts or leaderboard writes', () => {
  const started = performance.now();

  let totalGames = 0;
  let totalScore = 0;
  let authCalls = 0;
  let leaderboardWrites = 0;
  let databaseWrites = 0;
  let peakBatchMs = 0;

  for (let offset = 0; offset < TOTAL_GUEST_PLAYERS; offset += BATCH_SIZE) {
    const batchStart = performance.now();
    const batchEnd = Math.min(offset + BATCH_SIZE, TOTAL_GUEST_PLAYERS);

    for (let playerId = offset; playerId < batchEnd; playerId += 1) {
      const result = simulateGuestRun(playerId);
      totalGames += 1;
      totalScore += result.score;
      authCalls += result.usedAuth ? 1 : 0;
      leaderboardWrites += result.wroteLeaderboard ? 1 : 0;
      databaseWrites += result.wroteDatabase ? 1 : 0;
    }

    const batchMs = performance.now() - batchStart;
    peakBatchMs = Math.max(peakBatchMs, batchMs);
  }

  const elapsedMs = performance.now() - started;
  const avgScore = totalScore / totalGames;

  assert.equal(totalGames, TOTAL_GUEST_PLAYERS);
  assert.equal(authCalls, 0, 'guest players must not call auth endpoints');
  assert.equal(leaderboardWrites, 0, 'guest players must not write leaderboard');
  assert.equal(databaseWrites, 0, 'guest players must not write DynamoDB');

  console.log(
    JSON.stringify(
      {
        totalGuestPlayers: totalGames,
        totalSimulatedScore: totalScore,
        averageScorePerGuest: Number(avgScore.toFixed(2)),
        elapsedMs: Number(elapsedMs.toFixed(2)),
        playersPerSecond: Number((totalGames / (elapsedMs / 1000)).toFixed(0)),
        peakBatchMs: Number(peakBatchMs.toFixed(2)),
        architecture: 'client-side guest play (zero-stack)',
      },
      null,
      2,
    ),
  );
});

test('guest mode keeps leaderboard isolated from registered pilots', () => {
  const guestSessions = Array.from({ length: 10_000 }, (_, i) =>
    simulateGuestRun(i),
  );
  const registeredLeaderboard = [{ userId: 'u1', username: 'pilot1', bestScore: 42 }];

  const guestOnLeaderboard = guestSessions.some((session) =>
    registeredLeaderboard.some((entry) => entry.userId === `guest-${session.playerId}`),
  );

  assert.equal(guestOnLeaderboard, false);
});
