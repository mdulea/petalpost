// The site's motion rules. All motion uses the Web Animations API, a new animation on an element cancels the ones
// running on it, and nothing animates when the visitor asks for reduced motion. The reduced-motion rules in
// css/styles.css cover the CSS transitions and keyframe animations. The spring math needs no DOM, so the Node checks
// run it; the module is listed in tests/check-dom-free.js.

// The spring of a count that rolls up to a new value, from the 3-host motion sheet. The mass is 1.
export const COUNT_SPRING = { stiffness: 120, damping: 14 };

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Cancels the animations running on each element.
export function stopMotion(elements) {
  for (const element of elements) {
    for (const animation of element.getAnimations()) animation.cancel();
  }
}

// Cancels the animations running on each element and plays the keyframes on it with the options. The promise
// resolves once every new animation has finished or been cancelled, and at once under reduced motion, which starts
// no animation.
export function animate(elements, keyframes, options) {
  stopMotion(elements);
  if (reducedMotion()) return Promise.resolve();
  const animations = elements.map((element) => element.animate(keyframes, options));
  return Promise.allSettled(animations.map((animation) => animation.finished));
}

// The value at t seconds of a unit-mass spring released at rest at from and pulled toward to. The spring must be
// underdamped, damping² < 4 · stiffness, as COUNT_SPRING is, so the value overshoots to and settles on it.
export function springValue(from, to, t, { stiffness, damping } = COUNT_SPRING) {
  const decay = damping / 2;
  const omega = Math.sqrt(stiffness - decay * decay);
  return to + (from - to) * Math.exp(-decay * t) * (Math.cos(omega * t) + (decay / omega) * Math.sin(omega * t));
}

// The seconds after which springValue(from, to, t) stays within half a unit of to, so its rounded value stays at to.
export function springSettle(from, to, { stiffness, damping } = COUNT_SPRING) {
  const decay = damping / 2;
  const omega = Math.sqrt(stiffness - decay * decay);
  const amplitude = Math.abs(from - to) * Math.hypot(1, decay / omega);
  return amplitude > 0.5 ? Math.log(amplitude / 0.5) / decay : 0;
}

// The clock of the running roll on each element.
const rolls = new WeakMap();

// Rolls the whole number in element up from from to to on COUNT_SPRING. An animation without keyframes on element
// keeps the time, so stopMotion and a later countUp on element end the roll. The element shows to at once under
// reduced motion and once the roll ends or stops, unless a later countUp took the element over.
export function countUp(element, from, to) {
  stopMotion([element]);
  rolls.delete(element);
  element.textContent = String(to);
  const seconds = springSettle(from, to);
  if (reducedMotion() || seconds === 0) return;
  const clock = element.animate([], { duration: seconds * 1000 });
  rolls.set(element, clock);
  const frame = () => {
    if (rolls.get(element) !== clock) return;
    if (clock.playState !== 'running') {
      element.textContent = String(to);
      return;
    }
    element.textContent = String(Math.round(springValue(from, to, Number(clock.currentTime) / 1000)));
    requestAnimationFrame(frame);
  };
  element.textContent = String(from);
  requestAnimationFrame(frame);
}

// The delay between the starts of rows that move into place, and the offset a newly shown row rises from, from the
// 3-host motion sheet.
export const ROW_STAGGER = 30;
const ROW_RISE = 12;

// Slides each element that moved into its place: from its earlier top in tops, a Map of each element shown before to
// its getBoundingClientRect().top, or up from ROW_RISE px below with a fade in for an element without one. An element
// at its earlier top stays still. Each slide starts ROW_STAGGER ms after the one before, in the order of elements, and
// eases past its place and back as the sheet's spring does. Nothing moves under reduced motion.
export function staggerInto(elements, tops) {
  stopMotion(elements);
  if (reducedMotion()) return;
  let index = 0;
  for (const element of elements) {
    const before = tops.get(element);
    const offset = before === undefined ? ROW_RISE : before - element.getBoundingClientRect().top;
    if (offset === 0) continue;
    element.animate(
      [
        { transform: `translateY(${offset}px)`, opacity: before === undefined ? 0 : 1 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 400, delay: index++ * ROW_STAGGER, easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)', fill: 'backwards' },
    );
  }
}
