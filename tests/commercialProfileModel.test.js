import { serializeSchedule } from '../src/data/mapper/commercialProfileMapper.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readServices, readSchedule, validateCommercialProfile, safeMediaUrl, moveItem } from '../src/domain/model/commercialProfile.js';

test('legacy amenities migrate to individual service cards without losing titles', () => {
  assert.deepEqual(readServices(null, '["Musculación","Entrenamiento funcional"]'), [
    { title: 'Musculación', description: '', imageUrl: '', videoUrl: '' },
    { title: 'Entrenamiento funcional', description: '', imageUrl: '', videoUrl: '' },
  ]);
  assert.equal(readServices('[{"title":"Yoga","description":"Clase guiada"}]', '[]')[0].description, 'Clase guiada');
});

test('opening intervals round trip and legacy weekday hours remain editable', () => {
  const schedule = readSchedule('{"weekdays":"06:00–22:00","saturday":"07:00 - 12:00 | 16:00 - 20:00","sunday":"Cerrado"}');
  assert.equal(schedule.monday.intervals[0].open, '06:00');
  assert.equal(schedule.sunday.closed, true);
  assert.equal(JSON.parse(serializeSchedule(schedule)).saturday, '07:00 - 12:00 | 16:00 - 20:00');
});

test('publishing rejects overlap, missing service title and unsafe media', () => {
  const base = { headline: 'GYM VIP', services: [], gallery: [], hours: readSchedule(null), websiteUrl: '' };
  base.hours.monday = { closed: false, intervals: [{ open: '09:00', close: '13:00' }, { open: '12:00', close: '14:00' }] };
  assert.match(validateCommercialProfile(base), /superponen/);
  base.hours.monday.closed = true;
  assert.match(validateCommercialProfile({ ...base, services: [{ title: '', description: 'Clase' }] }), /título/);
  assert.match(validateCommercialProfile({ ...base, gallery: ['javascript:alert(1)'] }), /imagen/);
});

test('media allow only server media paths or credential-free HTTPS', () => {
  assert.equal(safeMediaUrl('/api/v1/public/media/123'), '/api/v1/public/media/123');
  assert.equal(safeMediaUrl('https://images.example/gym.jpg'), 'https://images.example/gym.jpg');
  for (const value of ['data:image/svg+xml,a', 'http://images.example/a', 'https://user:pass@example.com/a', '//example.com/a']) assert.equal(safeMediaUrl(value), '');
});

test('photo reorder preserves every asset and ignores out of range movement', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c'], 2, -1), ['a', 'c', 'b']);
  assert.deepEqual(moveItem(['a', 'b'], 0, -1), ['a', 'b']);
});

test('legacy hours with incomplete intervals are preserved for explicit correction', () => {
  const raw = '06:00 - 12:00 | desde las 14 hasta las 22';
  const hours = readSchedule(JSON.stringify({ monday: raw }));
  assert.equal(hours.monday.unrecognized, raw);
  assert.equal(JSON.parse(serializeSchedule(hours)).monday, raw);
});
