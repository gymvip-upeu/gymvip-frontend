import test from 'node:test';
import assert from 'node:assert/strict';
import { validateImage, uploadAvatar, uploadCommercialImage, requestEmailChange, confirmEmailChange, loadProfileImage } from '../src/data/remote/profileMediaApi.js';

test('image uploads reject unsupported types and enforce separate avatar and gallery limits', () => {
  assert.throws(() => validateImage({ type: 'image/svg+xml', size: 10 }), /JPG o PNG/);
  assert.throws(() => validateImage({ type: 'image/png', size: 3 * 1024 * 1024 }, 2), /2 MB/);
  assert.doesNotThrow(() => validateImage({ type: 'image/jpeg', size: 3 * 1024 * 1024 }, 5));
});

test('avatar and commercial uploads send multipart without JSON content type', async () => {
  const previous = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => { requests.push({ url, options }); return new Response(JSON.stringify({ avatarUrl: '/api/v1/auth/me/avatar', url: '/api/v1/public/media/123' })); };
  try {
    const file = new File(['png'], 'photo.png', { type: 'image/png' });
    await uploadAvatar(file, 'session');
    assert.match(requests[0].url, /\/api\/v1\/auth\/me\/avatar$/);
    assert.equal(requests[0].options.headers.Authorization, 'Bearer session');
    assert.equal(requests[0].options.headers['Content-Type'], undefined);
    assert.equal(requests[0].options.body.get('file').name, 'photo.png');
    await uploadCommercialImage(file, 'session', 'gym-123');
    assert.match(requests[1].url, /commercial-profile\/media\?organizationId=gym-123$/);
  } finally { globalThis.fetch = previous; }
});

test('email verification uses the agreed challenge contract and supports 204 confirmation', async () => {
  const previous = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options });
    return requests.length === 1 ? new Response(JSON.stringify({ challengeId: 'abc', expiresInMinutes: 10 })) : new Response(null, { status: 204 });
  };
  try {
    assert.equal((await requestEmailChange({ newEmail: 'new@example.test', password: 'in-memory-only' }, 'session')).challengeId, 'abc');
    await confirmEmailChange('abc', '123456', 'session');
    assert.match(requests[1].url, /auth\/me\/email-change\/abc\/confirm$/);
    assert.deepEqual(JSON.parse(requests[1].options.body), { code: '123456' });
  } finally { globalThis.fetch = previous; }
});

test('draft media previews use the authenticated organization endpoint and return a revocable blob', async () => {
  const previous = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => { request = { url, options }; return new Response(new Blob(['image'], { type: 'image/png' })); };
  try {
    const result = await loadProfileImage('/api/v1/public/media/123', 'session', 'gym-123');
    assert.match(request.url, /organization\/commercial-profile\/media\/123\?organizationId=gym-123$/);
    assert.equal(request.options.headers.Authorization, 'Bearer session');
    assert.match(result, /^blob:/);
    URL.revokeObjectURL(result);
  } finally { globalThis.fetch = previous; }
});
