// The envelope opening, from the 4-guest motion sheets and the unsealing video. The invitation card waits in its
// sealed envelope until the guest presses the open button with a tap, a click or a key. Then the seal glows, cracks
// in two with a few crumbs of wax, the flap unfolds 180 degrees in 400ms, and the card slides out of the pocket and
// scales to its full size as the envelope sinks and fades. The skip button shows the card at once. It runs only in
// the browser.
//
// A published invitation opens on its own screen over the guest page, on a desktop and a phone alike: the envelope
// fills the screen, and once the card is out, a press anywhere moves on to the page with the reply form. An occasion
// page opens its sample card in place, inside the card's .preview-stage.
import { WAX, renderSealedEnvelope } from './envelope.js';
import { animate, reducedMotion, stopMotion } from './motion.js';

const flapTransform = (angle) => `perspective(900px) rotateX(${angle}deg)`;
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
// The crumbs of wax that fall from the crack: each one's drift across and down, in seal widths, and its size in
// percent of the seal.
const CRUMBS = [
  [-0.42, 0.9, 7],
  [-0.2, 1.2, 5],
  [0.05, 1.05, 6],
  [0.24, 1.3, 4],
  [0.4, 0.95, 6],
  [-0.08, 1.45, 4],
];

// The card's place inside the envelope and its rise out of the pocket. In place the card is as wide as the envelope,
// so a scale of 0.44 fits it; on the opening screen the envelope is wider than the card, so scale follows from both
// widths. The rise is a share of the card's own height.
function cardMotion(card, stage, screen) {
  if (!screen) return { inside: 'scale(0.44)', risen: 'translateY(-26%) scale(0.44)' };
  const envelope = /** @type {HTMLElement} */ (stage.querySelector('.opening-back')).getBoundingClientRect().width;
  const scale = ((0.64 * envelope) / (1.4 * card.getBoundingClientRect().width)).toFixed(4);
  return { inside: `scale(${scale})`, risen: `translateY(-30%) scale(${scale})` };
}

// The opening screen: a dialog that holds a copy of the card and the hint below it.
function openScreen(card, copy) {
  const screen = document.createElement('div');
  screen.className = 'opening-screen';
  screen.setAttribute('role', 'dialog');
  screen.setAttribute('aria-modal', 'true');
  screen.setAttribute('aria-label', copy.open);
  const stage = document.createElement('div');
  stage.className = 'opening-stage';
  const copyCard = document.createElement('div');
  copyCard.className = 'preview-card opening-card';
  copyCard.innerHTML = card.innerHTML;
  stage.append(copyCard);
  const hint = document.createElement('p');
  hint.className = 'opening-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = `<svg class="icon" viewBox="0 0 24 24"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V11m0-1a1.5 1.5 0 0 1 3 0v4.5a6.5 6.5 0 0 1-6.5 6.5h-.6a6 6 0 0 1-4.6-2.2L4 15.6a1.6 1.6 0 0 1 2.4-2.1L9 16"/></svg><span></span>`;
  hint.querySelector('span').textContent = copy.tap;
  screen.append(stage, hint);
  document.body.append(screen);
  document.documentElement.classList.add('has-opening');
  return { screen, stage, card: copyCard, hint };
}

// Seals card, the invitation card in its .preview-stage, in the envelope of style with the seal initials, and moves
// focus to the open button. copy holds the open, skip, tap and next labels. Returns false and leaves the card as it
// is under reduced motion. The sequence plays at most once: the open button starts it, and the skip button ends it
// with the envelope removed and the card at its full size. In place the sequence ends there, with focus on the card.
// With screen, the card opens on the opening screen, a press there after the card is out or the skip button closes the
// screen, and onClose runs once it is gone.
export function sealCard(card, style, initials, copy, { focusOpen = true, screen = false, onClose = () => {} } = {}) {
  if (reducedMotion()) return false;
  const opening = screen ? openScreen(card, copy) : null;
  const stage = opening ? opening.stage : card.parentElement;
  const sealed = opening ? opening.card : card;
  stage.insertAdjacentHTML('beforeend', renderSealedEnvelope(style, initials, copy));
  stage.classList.add('is-sealed');
  const { inside, risen } = cardMotion(sealed, stage, screen);
  sealed.style.transform = inside;
  const parts = [.../** @type {NodeListOf<HTMLElement>} */ (stage.querySelectorAll('.opening-part'))];
  const part = (name) => parts.find((element) => element.classList.contains(`opening-${name}`));
  const [seal, flap, open, skip] = ['seal', 'flap', 'open', 'skip'].map(part);
  const halves = /** @type {HTMLElement[]} */ ([...seal.children]);
  seal.style.setProperty('--wax', WAX[style.seal]);
  // The skip button sits in a corner of the screen, outside the stage that moves.
  if (opening) opening.screen.prepend(skip);
  let started = false;
  let done = false;

  // Removes the opening screen with a fade, gives focus back to the page and runs onClose.
  async function closeScreen() {
    if (!opening || !opening.screen.isConnected) return;
    stopMotion([sealed, seal, ...halves, ...parts]);
    await animate([opening.screen], [{ opacity: 1 }, { opacity: 0 }], {
      duration: 350,
      easing: 'ease-out',
      fill: 'forwards',
    });
    opening.screen.remove();
    document.documentElement.classList.remove('has-opening');
    onClose();
  }

  function finish() {
    if (done) return;
    done = true;
    if (opening) {
      closeScreen();
      return;
    }
    const focused = stage.contains(document.activeElement);
    stopMotion([sealed, seal, ...halves, ...parts]);
    for (const element of parts) element.remove();
    sealed.style.transform = '';
    stage.classList.remove('is-sealed', 'is-opening', 'is-open', 'is-out');
    if (focused) {
      sealed.tabIndex = -1;
      sealed.focus({ preventScroll: true });
    }
  }

  // The crumbs of the crack fall below the seal and fade.
  function crumble() {
    const crumbs = CRUMBS.map(([x, y, size]) => {
      const crumb = document.createElement('span');
      crumb.className = 'opening-crumb';
      crumb.style.width = `${size}%`;
      seal.append(crumb);
      crumb.animate(
        [
          { transform: 'translate(-50%, -50%)', opacity: 1 },
          { transform: `translate(calc(-50% + ${x * 100}%), calc(-50% + ${y * 900}%)) rotate(120deg)`, opacity: 0 },
        ],
        { duration: 700, delay: BREAK_DELAY, easing: 'cubic-bezier(0.3, 0, 0.8, 0.6)', fill: 'both' },
      );
      return crumb;
    });
    return crumbs;
  }

  async function play() {
    if (started) {
      // On the opening screen, a press after the card is out moves on to the page.
      if (opening && stage.classList.contains('is-revealed')) finish();
      return;
    }
    started = true;
    stage.classList.add('is-opening');
    opening?.hint.classList.add('is-hidden');
    if (opening) crumble();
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
    await animate([flap], [{ transform: flapTransform(0) }, { transform: flapTransform(180) }], {
      duration: 400,
      easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      fill: 'forwards',
    });
    if (done) return;
    // The open flap keeps its angle while the envelope fades.
    flap.style.transform = flapTransform(180);
    stage.classList.add('is-open');
    await animate([sealed], [{ transform: inside }, { transform: risen }], {
      duration: opening ? 650 : 450,
      easing: 'ease-in-out',
      fill: 'forwards',
    });
    if (done) return;
    stage.classList.add('is-out');
    const envelope = parts.filter((element) => element !== open && element !== skip);
    await Promise.all([
      animate([sealed], [{ transform: risen }, { transform: 'none' }], {
        duration: opening ? 700 : 500,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
        fill: 'forwards',
      }),
      animate(
        opening ? envelope : parts,
        [
          { opacity: 1, translate: '0 0' },
          { opacity: 0, translate: opening ? '0 30%' : '0 0' },
        ],
        { duration: opening ? 500 : 300, easing: 'ease-out', fill: 'forwards' },
      ),
    ]);
    if (!opening) {
      finish();
      return;
    }
    if (done) return;
    // The card stays on the screen until the guest moves on.
    stage.classList.add('is-revealed');
    opening.hint.querySelector('span').textContent = copy.next;
    opening.hint.classList.remove('is-hidden');
    open.setAttribute('aria-label', copy.next);
    open.focus({ preventScroll: true });
  }

  skip.addEventListener('click', finish);
  if (opening) {
    // A press anywhere on the screen but the skip button opens the envelope, and later moves on.
    opening.screen.addEventListener('click', (e) => {
      if (!skip.contains(/** @type {Node} */ (e.target))) play();
    });
    opening.screen.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') finish();
    });
  } else {
    open.addEventListener('click', play);
  }
  if (focusOpen || opening) open.focus({ preventScroll: true });
  return true;
}
