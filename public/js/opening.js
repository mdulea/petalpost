// The envelope opening of a published invitation on the guest page, from the 4-guest motion sheets. The invitation
// card waits in its sealed envelope until the guest presses the open button with a tap, a click or a key. Then the
// seal glows, the seal breaks in two, the flap unfolds 180 degrees in 400ms, and the card slides out and scales to its
// full size as the envelope fades. The skip button shows the card at once. It runs only in the browser.
import { renderSealedEnvelope } from './envelope.js';
import { animate, reducedMotion, stopMotion } from './motion.js';

// The card's scale inside the envelope and its rise out of the pocket, as a share of its own height.
const INSIDE = 'scale(0.44)';
const RISEN = 'translateY(-26%) scale(0.44)';
const FLAP = (angle) => `perspective(900px) rotateX(${angle}deg)`;
// The seal glow pulse, and the break, which starts 50ms before the glow ends.
const GLOW = [
  { filter: 'drop-shadow(0 0 0 rgba(255, 214, 128, 0))' },
  { filter: 'drop-shadow(0 0 14px rgba(255, 214, 128, 0.95))' },
];
const GLOW_MS = 300;
const BREAK_DELAY = GLOW_MS - 50;
const breakHalf = (side) => [
  { transform: 'none', opacity: 1 },
  { transform: `translate(${side * 22}%, 10%) rotate(${side * 16}deg)`, opacity: 0 },
];

// Seals card, the invitation card in its .preview-stage, in the envelope of style with the seal initial, and moves
// focus to the open button. copy holds the open and skip labels. Returns false and leaves the card as it is under
// reduced motion. The sequence plays at most once: the open button starts it, and it or the skip button ends with the
// envelope removed, the card at its full size and focus on the card.
export function sealCard(card, style, initial, copy) {
  if (reducedMotion()) return false;
  const stage = card.parentElement;
  stage.insertAdjacentHTML('beforeend', renderSealedEnvelope(style, initial, copy));
  stage.classList.add('is-sealed');
  const parts = [.../** @type {NodeListOf<HTMLElement>} */ (stage.querySelectorAll('.opening-part'))];
  const part = (name) => parts.find((element) => element.classList.contains(`opening-${name}`));
  const seal = part('seal');
  const halves = /** @type {HTMLElement[]} */ ([...seal.children]);
  let started = false;
  let done = false;

  function finish() {
    if (done) return;
    done = true;
    const focused = stage.contains(document.activeElement);
    stopMotion([card, seal, ...halves, ...parts]);
    for (const element of parts) element.remove();
    stage.classList.remove('is-sealed', 'is-opening', 'is-open', 'is-out');
    if (focused) {
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
    }
  }

  async function play() {
    if (started) return;
    started = true;
    stage.classList.add('is-opening');
    await Promise.all([
      animate([seal], GLOW, { duration: GLOW_MS, easing: 'ease-out', fill: 'forwards' }),
      ...halves.map((half, index) =>
        animate([half], breakHalf(index ? 1 : -1), {
          duration: 350,
          delay: BREAK_DELAY,
          easing: 'ease-out',
          fill: 'forwards',
        }),
      ),
    ]);
    if (done) return;
    await animate([part('flap')], [{ transform: FLAP(0) }, { transform: FLAP(180) }], {
      duration: 400,
      easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      fill: 'forwards',
    });
    if (done) return;
    stage.classList.add('is-open');
    await animate([card], [{ transform: INSIDE }, { transform: RISEN }], {
      duration: 450,
      easing: 'ease-in-out',
      fill: 'forwards',
    });
    if (done) return;
    stage.classList.add('is-out');
    await Promise.all([
      animate([card], [{ transform: RISEN }, { transform: 'none' }], {
        duration: 500,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      }),
      animate(
        parts.filter((element) => element !== part('flap')),
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: 300, easing: 'ease-out', fill: 'forwards' },
      ),
      animate(
        [part('flap')],
        [
          { transform: FLAP(180), opacity: 1 },
          { transform: FLAP(180), opacity: 0 },
        ],
        {
          duration: 300,
          easing: 'ease-out',
          fill: 'forwards',
        },
      ),
    ]);
    finish();
  }

  part('open').addEventListener('click', play);
  part('skip').addEventListener('click', finish);
  part('open').focus({ preventScroll: true });
  return true;
}
