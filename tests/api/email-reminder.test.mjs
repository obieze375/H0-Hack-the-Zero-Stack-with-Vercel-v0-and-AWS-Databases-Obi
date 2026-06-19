import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildUsernameReminder } from '../../infra/lambda/api/email.mjs';

test('buildUsernameReminder includes the full username', () => {
  const reminder = buildUsernameReminder('sky_pilot_42');
  assert.equal(reminder, 'Your username is: sky_pilot_42');
});

test('buildUsernameReminder trims whitespace', () => {
  const reminder = buildUsernameReminder('  pilot_one  ');
  assert.equal(reminder, 'Your username is: pilot_one');
});
