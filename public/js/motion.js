export const COUNT_SPRING = { stiffness: 120, damping: 14 };

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function stopMotion(elements) {
  for (const element of elements) {
    for (const animation of element.getAnimations()) animation.cancel();
  }
}

export function animate(elements, keyframes, options) {
  stopMotion(elements);
  if (reducedMotion()) return Promise.resolve();
  const animations = elements.map((element) => element.animate(keyframes, options));
  return Promise.allSettled(animations.map((animation) => animation.finished));
}

export function springValue(from, to, t, { stiffness, damping } = COUNT_SPRING) {
  const decay = damping / 2;
  const omega = Math.sqrt(stiffness - decay * decay);
  return to + (from - to) * Math.exp(-decay * t) * (Math.cos(omega * t) + (decay / omega) * Math.sin(omega * t));
}

export function springSettle(from, to, { stiffness, damping } = COUNT_SPRING) {
  const decay = damping / 2;
  const omega = Math.sqrt(stiffness - decay * decay);
  const amplitude = Math.abs(from - to) * Math.hypot(1, decay / omega);
  return amplitude > 0.5 ? Math.log(amplitude / 0.5) / decay : 0;
}

const rolls = new WeakMap();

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

const ROW_STAGGER = 30;
const ROW_RISE = 12;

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
