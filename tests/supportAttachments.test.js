import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSupportFiles } from '../src/domain/policy/supportAttachments.js';
import { uploadSupportAttachment, downloadSupportAttachment } from '../src/data/remote/supportApi.js';

test('support attachments: validate supported screenshots, size and remaining ticket slots', () => {
  assert.equal(validateSupportFiles([{ type: 'image/png', size: 100 }]), '');
  assert.match(validateSupportFiles([{ type: 'text/html', size: 100 }]), /PNG o JPEG/);
  assert.match(validateSupportFiles([{ type: 'image/png', size: 5 * 1024 * 1024 + 1 }]), /5 MB/);
  assert.match(validateSupportFiles([{ type: 'image/png', size: 100 }], 5), /5 capturas/);
});
test('support attachments: multipart upload preserves request ID and binary download uses authenticated transport', async () => {
  const original = globalThis.fetch; const calls = []; const blob = new Blob(['image'], { type: 'image/png' });
  globalThis.fetch = async (url, options) => { calls.push({ url, options }); return { ok: true, status: 200, json: async () => ({ id: 'attachment' }), blob: async () => blob }; };
  try {
    await uploadSupportAttachment('ticket', new File([blob], 'captura.png', { type: 'image/png' }), 'attempt-1', 'token');
    assert.equal(calls[0].options.headers.Authorization, 'Bearer token');
    assert.equal(calls[0].options.headers['Content-Type'], undefined);
    assert.equal(calls[0].options.body.get('requestId'), 'attempt-1');
    assert.equal(calls[0].options.body.get('file').name, 'captura.png');
    assert.equal(await downloadSupportAttachment('ticket', 'attachment', 'token'), blob);
    assert.match(calls[1].url, /tickets\/ticket\/attachments\/attachment$/);
  } finally { globalThis.fetch = original; }
});
