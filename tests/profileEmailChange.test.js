import test from 'node:test';
import assert from 'node:assert/strict';
import { emailChangeError, validateNewEmail } from '../src/pages/profile/emailChangeValidation.js';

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
