// Fails when the home page carousel rules break. Checks: the spring easing starts at 0, ends at 1, settles in under a
// second for the motion sheet's spring and overshoots 1 by less than 1%; a spring with less friction overshoots and
// takes longer; the slot of each card in rings of 1 to 6 cards, with the cards beside the front one at -1 and 1, the
// rest at -2 or 2, and the ring wrapping around both ends.
// Run: pnpm exec node tests/check-carousel.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAROUSEL_SPRING, carouselSlot, springEasing } from '../public/js/carousel.js';

const stopsOf = (easing) => easing.slice('linear('.length, -1).split(', ').map(Number);

test('the carousel spring eases from 0 to 1 in under a second with under 1% overshoot', () => {
  const { easing, duration } = springEasing(CAROUSEL_SPRING);
  const stops = stopsOf(easing);
  assert.equal(stops.length, 41);
  assert.equal(stops[0], 0);
  assert.equal(stops.at(-1), 1);
  assert.ok(duration > 200 && duration < 1000, `${duration}ms`);
  assert.ok(Math.max(...stops) < 1.01, `peak ${Math.max(...stops)}`);
});

test('a spring with less friction overshoots 1 and settles later', () => {
  const stiff = springEasing(CAROUSEL_SPRING);
  const loose = springEasing({ ...CAROUSEL_SPRING, damping: 8 });
  assert.ok(Math.max(...stopsOf(loose.easing)) > 1.1);
  assert.ok(loose.duration > stiff.duration);
});

test('each card gets its slot around the front card, and the ring wraps around', () => {
  const slots = (active, count) => Array.from({ length: count }, (_, i) => carouselSlot(i, active, count));
  assert.deepEqual(slots(0, 1), [0]);
  assert.deepEqual(slots(0, 2), [0, 1]);
  assert.deepEqual(slots(1, 2), [1, 0]);
  assert.deepEqual(slots(0, 3), [0, 1, -1]);
  assert.deepEqual(slots(0, 6), [0, 1, 2, 2, -2, -1]);
  assert.deepEqual(slots(5, 6), [1, 2, 2, -2, -1, 0]);
  assert.deepEqual(slots(2, 6), [-2, -1, 0, 1, 2, 2]);
});
