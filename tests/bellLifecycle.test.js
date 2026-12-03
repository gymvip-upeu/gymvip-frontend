import test from 'node:test';
import assert from 'node:assert/strict';
import { createBellSession } from '../src/presentation/model/bellSession.js';

const feed = (ids, failedSources = []) => ({ items: ids.map(id => ({ id, source: 'support' })), succeededSources: failedSources.length ? [] : ['support'], failedSources, sourceErrors: [], requiresCompanySelection: false });
test('bell session: first load, partial failure, mark read and repeated polls do not replay sounds', async () => {
  let result = feed(['a']); let sound = 0; const timers = [];
  const bell = createBellSession({ load: async () => result, seen: new Set(), persistSeen() {}, onNew: () => sound++, schedule: fn => { timers.push(fn); return timers.length; }, cancel() {} });
  await bell.refresh(); assert.equal(bell.snapshot().unreadCount, 1); assert.equal(sound, 0);
  result = feed(['a', 'b']); await timers.shift()(); assert.equal(sound, 1); assert.equal(bell.snapshot().unreadCount, 2);
  await bell.refresh(); assert.equal(sound, 1);
  result = feed([], ['support']); await bell.refresh(); assert.equal(bell.snapshot().unreadCount, 2);
  bell.markSeen(['b']); assert.equal(bell.snapshot().unreadCount, 1);
  result = feed(['a', 'b']); await bell.refresh(); assert.equal(sound, 1);
  bell.stop();
});
test('bell session: late account response and scheduled work cannot update or sound after disposal', async () => {
  let resolve; let changes = 0; let sound = 0;
  const bell = createBellSession({ load: () => new Promise(done => { resolve = done; }), onChange: () => changes++, onNew: () => sound++, schedule: () => 1, cancel() {} });
  const request = bell.refresh(); bell.stop(); const before = changes; resolve(feed(['private'])); await request;
  assert.equal(changes, before); assert.equal(sound, 0); assert.equal(bell.snapshot().items.length, 0);
});
test('bell session: recovered source establishes its own baseline and duplicate IDs count once', async () => {
  let result = feed([], ['support']); let sound = 0;
  const bell = createBellSession({ load: async () => result, onNew: () => sound++, schedule: () => 1, cancel() {} });
  await bell.refresh(); result = feed(['a', 'a']); await bell.refresh();
  assert.equal(sound, 0); assert.equal(bell.snapshot().unreadCount, 1);
  result = feed(['a', 'b']); await bell.refresh(); assert.equal(sound, 1); bell.stop();
});
test('bell session: same canonical notice remains one read item when its inbox source temporarily fails', async () => {
  let result = { ...feed([]), items: [{ id: 'same', source: 'inbox', isRead: true }], succeededSources: ['inbox'] };
  const bell = createBellSession({ load: async () => result, schedule: () => 1, cancel() {} });
  await bell.refresh();
  result = { ...feed([], ['inbox']), items: [{ id: 'same', source: 'commercialChanges' }], succeededSources: ['commercialChanges'] };
  await bell.refresh(); assert.equal(bell.snapshot().items.length, 1); assert.equal(bell.snapshot().unreadCount, 0); bell.stop();
});
test('bell session: authoritative inbox count includes unpreviewed notices and decreases only for confirmed visible reads', async () => {
  const result = { ...feed([]), items: [{ id: 'inbox_a', source: 'inbox', isRead: false }, { id: 'order_a', source: 'orders' }], succeededSources: ['inbox', 'orders'], inboxUnreadCount: 130 };
  const bell = createBellSession({ load: async () => result, schedule: () => 1, cancel() {} });
  await bell.refresh(); assert.equal(bell.snapshot().unreadCount, 131);
  bell.markSeen(['inbox_a']); assert.equal(bell.snapshot().unreadCount, 130);
  bell.markSeen(['inbox_a']); assert.equal(bell.snapshot().unreadCount, 130);
  bell.markSeen(['order_a']); assert.equal(bell.snapshot().unreadCount, 129); bell.stop();
});
