// DOM-free rules of the home page card carousel. landing.js moves the cards; css/styles.css places each slot.

// The carousel spring from the motion sheet: mass 1.0, tension 180, friction 25.
export const CAROUSEL_SPRING = { mass: 1, stiffness: 180, damping: 25 };

// The horizontal drag in CSS pixels past which a released swipe moves to the next or previous card.
export const SWIPE_THRESHOLD = 120;

// A CSS easing that follows a damped spring released from 0 towards 1 with no starting velocity, and the time in
// milliseconds the spring takes to settle within 0.1% of 1. The easing is a linear() function with 41 points at even
// intervals over that time, rounded to 4 decimals, so it works in CSS transitions and in the Web Animations API.
export function springEasing({ mass, stiffness, damping }) {
  const points = 40;
  const dt = 1 / 1000;
  let x = 0;
  let v = 0;
  const trace = [0];
  // Semi-implicit Euler in steps of 1ms, stopped once position and velocity settle or after 5 seconds.
  while (trace.length < 5000 && (Math.abs(1 - x) > 0.001 || Math.abs(v) > 0.001)) {
    v += ((-stiffness * (x - 1) - damping * v) / mass) * dt;
    x += v * dt;
    trace.push(x);
  }
  const last = trace.length - 1;
  const stops = Array.from({ length: points + 1 }, (_, i) =>
    i === points ? 1 : Math.round(trace[Math.round((i * last) / points)] * 10000) / 10000,
  );
  return { easing: `linear(${stops.join(', ')})`, duration: last };
}

// The slot of the card at index when the card at active is in front, in a ring of count cards: 0 in front, -1 and 1
// beside it, and -2 or 2 for every card further away, which css/styles.css hides behind the side cards. A ring of
// two cards puts the other card at 1.
export function carouselSlot(index, active, count) {
  let offset = (((index - active) % count) + count) % count;
  if (offset > count / 2) offset -= count;
  return Math.max(-2, Math.min(2, offset));
}
