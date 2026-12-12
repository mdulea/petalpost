// Fails when the spring easing breaks. Checks: the easing starts at 0, ends at 1, settles in under a second for a
// spring of mass 1, tension 180 and friction 25 and overshoots 1 by less than 1%; a spring with less friction
// overshoots and takes longer.
// Run: pnpm exec node tests/check-spring.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { springEasing } from '../public/js/spring.js';

const SPRING = { mass: 1, stiffness: 180, damping: 25 };

const stopsOf = (easing) => easing.slice('linear('.length, -1).split(', ').map(Number);

test('the spring eases from 0 to 1 in under a second with under 1% overshoot', () => {
  const { easing, duration } = springEasing(SPRING);
  const stops = stopsOf(easing);
  assert.equal(stops.length, 41);
  assert.equal(stops[0], 0);
  assert.equal(stops.at(-1), 1);
  assert.ok(duration > 200 && duration < 1000, `${duration}ms`);
  assert.ok(Math.max(...stops) < 1.01, `peak ${Math.max(...stops)}`);
});

test('a spring with less friction overshoots 1 and settles later', () => {
  const stiff = springEasing(SPRING);
  const loose = springEasing({ ...SPRING, damping: 8 });
  assert.ok(Math.max(...stopsOf(loose.easing)) > 1.1);
  assert.ok(loose.duration > stiff.duration);
});
