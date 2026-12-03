import test from 'node:test';
import assert from 'node:assert/strict';
import { createBellAudio } from '../src/data/browser/bellAudio.js';
test('bell audio: permission is requested only on opt-in gesture, muted by default, revoked permission blocks playback', async () => {
  let permission = 'default'; let requests = 0; let started = 0;
  const browser = { Notification: { get permission() { return permission; }, async requestPermission() { requests++; permission = 'granted'; return permission; } }, AudioContext: class { state = 'running'; currentTime = 0; destination = {}; async resume() {} createOscillator() { return { frequency: { setValueAtTime() {} }, connect() {}, start() { started++; }, stop() {} }; } createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; } async close() {} } };
  const audio = createBellAudio(browser);
  assert.equal(await audio.play(false), false); assert.equal(requests, 0);
  assert.equal(await audio.activate(), 'granted'); assert.equal(requests, 1);
  assert.equal(await audio.play(true), true); assert.equal(started, 1);
  permission = 'denied'; assert.equal(await audio.play(true), false); assert.equal(started, 1);
  audio.dispose(); assert.equal(await audio.play(true), false);
});
test('bell audio: account disposal while resume is pending never plays previous account audio', async () => {
  let resume; let started = 0;
  const browser = { Notification: { permission: 'granted' }, AudioContext: class { state = 'suspended'; resume() { return new Promise(resolve => { resume = resolve; }); } async close() {} createOscillator() { started++; } } };
  const audio = createBellAudio(browser); const activation = audio.activate(); audio.dispose(); resume();
  assert.equal(await activation, 'unavailable'); assert.equal(started, 0);
});
