import test from 'node:test';
import assert from 'node:assert/strict';
import { requestEmailChange } from '../src/data/remote/profileMediaApi.js';
import { emailChangeError, validateNewEmail } from '../src/presentation/pages/profile/emailChangeValidation.js';

test('normalizes the new and current addresses before comparing them', () => {
  assert.deepEqual(validateNewEmail('  NEW@Example.COM  ', 'current@example.com'), { email: 'new@example.com' });
  assert.match(validateNewEmail('  CURRENT@Example.COM ', ' Current@example.com ').error, /Ningún cambio pendiente/i);
  assert.match(validateNewEmail('not-an-email', 'current@example.com').error, /dirección de correo válida/i);
});

test('email change errors never reproduce the server body or distinguish unavailable accounts', () => {
  const privateBody = 'Account private@example.test already exists OTP=098722';
  const unavailable = emailChangeError({ status: 409, code: 'EMAIL_ALREADY_EXISTS', message: privateBody }, false);
  assert.equal(unavailable, emailChangeError({ status: 400, code: 'EMAIL_CHANGE_DESTINATION_UNAVAILABLE', message: privateBody }, false));
  assert.doesNotMatch(unavailable, /private|098722|exists/i);
  assert.match(emailChangeError({ status: 429 }, false), /espera/i);
  assert.match(emailChangeError({ status: 503, message: privateBody }, false), /correo actual/i);
});

test('a pending email delivery can be verified only when the server returns its challenge', async () => {
  const previous = globalThis.fetch;
  const payload = { newEmail: 'new@example.test', password: 'test-password' };
  const challengeId = '843500cd-9d02-4e56-9ee3-f8b07f170212';
  const failure = { code: 'EMAIL_CHANGE_DELIVERY_UNKNOWN', message: 'provider private text' };
  try {
    globalThis.fetch = async () => Response.json({ ...failure, challengeId, expiresInMinutes: 3 }, { status: 409 });
    assert.deepEqual(await requestEmailChange(payload, 'session'), { challengeId, expiresInMinutes: 3, deliveryState: 'UNKNOWN' });
    globalThis.fetch = async () => Response.json(failure, { status: 409 });
    await assert.rejects(requestEmailChange(payload, 'session'), error => error.code === failure.code && !error.message.includes(failure.message));
  } finally {
    globalThis.fetch = previous;
  }
});
