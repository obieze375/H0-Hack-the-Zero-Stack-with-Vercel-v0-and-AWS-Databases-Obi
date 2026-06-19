import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildUsernameHint } from '../../infra/lambda/api/email.mjs';

test('buildUsernameHint returns a partial clue without exposing full username', () => {
  const hint = buildUsernameHint('sky_pilot_42');
  assert.match(hint, /starts with "sk"/);
  assert.match(hint, /ends with "42"/);
  assert.match(hint, /12 characters/);
  assert.doesNotMatch(hint, /sky_pilot_42/);
});

test('buildUsernameHint handles short usernames', () => {
  const hint = buildUsernameHint('ab');
  assert.match(hint, /2 character/);
});
