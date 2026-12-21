import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { priority, similarity, meters, normalizePhone } from './logic.js';

test('priority remains bounded and labels hazards', () => {
  assert.ok(priority('Roads & Potholes', 'urgent accident near school').score <= 100);
  assert.equal(priority('Roads & Potholes', 'urgent accident near school').label, 'High');
  assert.equal(priority('Drainage & Sewage', 'urgent open manhole danger', 0, 3).label, 'Critical');
  assert.equal(priority('Others', 'small park bench paint').label, 'Low');
});

test('similarity compares word sets', () => {
  assert.equal(similarity('broken street lamp', 'broken street lamp'), 1);
  assert.equal(similarity('road', 'water'), 0);
});

test('distance between same point is zero', () => assert.ok(meters(13, 80, 13, 80) < 1));

test('indian mobile number normalisation', () => {
  assert.equal(normalizePhone('+91 98765 43210'), '9876543210');
  assert.equal(normalizePhone('09876543210'), '9876543210');
  assert.equal(normalizePhone('5876543210'), null);
  assert.equal(normalizePhone('12345'), null);
});
