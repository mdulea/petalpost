// The opening of an invitation: the guest presses the envelope or its button, the seal gives, the flap swings up and
// the card turns out of the pocket, then lands in its place on the page. css/stationery.css holds the motion. The
// skip button and reduced motion go straight to the page, and "View envelope" seals it again.
// wireEnvelope also runs by itself in the downloaded invitation of keepsake.js, so it uses nothing outside its body.

/**
 * @param {HTMLElement} root The guest page or preview, with its .welcome and .guestBody.
 * @param {{ onOpen?: () => void }} [options] onOpen runs each time the page shows.
 */
export function wireEnvelope(root, { onOpen } = {}) {
  /** @type {HTMLElement} */
  const welcome = root.querySelector('.welcome');
  /** @type {HTMLElement} */
  const body = root.querySelector('.guestBody');
  const dialog = root.closest('dialog');
  /** @type {HTMLElement} */
  const trigger = welcome.querySelector('.openEnvelope');
  const letter = welcome.querySelector('.letter');
  /** @type {HTMLElement} */
  const skip = welcome.querySelector('[data-act=skipOpening]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  /** @type {NodeListOf<HTMLElement>} */
  const buttons = welcome.querySelectorAll('[data-act=unseal]');
  let current = null;

  function finish(land = false) {
    if (welcome.hidden) return;
    current = null;
    const start = land && letter.querySelector('.card').getBoundingClientRect();
    const scene = land && welcome.getBoundingClientRect();
    welcome.hidden = true;
    welcome.classList.remove('opening');
    skip.hidden = true;
    for (const button of buttons) button.inert = false;
    body.hidden = false;
    if (!root.isConnected || (dialog && !dialog.open)) return;
    if (dialog) dialog.scrollTop = 0;
    else window.scrollTo(0, 0);
    /** @type {HTMLElement} */ (body.querySelector('h2')).focus({ preventScroll: true });
    onOpen?.();

    // Keep the print in place as the page switches to the event layout, then ease it to the actual position of the
    // final card on this device.
    if (!start || !scene || !start.width || reduce.matches) return;
    const print = body.querySelector('.guestArt .card');
    const end = print.getBoundingClientRect();
    if (!end.width) return;
    // Fade the tabletop behind the moving card as the details come into view.
    const backdrop = /** @type {HTMLElement} */ (welcome.cloneNode(false));
    backdrop.hidden = false;
    backdrop.inert = true;
    backdrop.classList.add('landingTable');
    backdrop.style.cssText = `left:${scene.left}px;top:${scene.top}px;width:${scene.width}px;height:${scene.height}px`;
    backdrop.append(welcome.querySelector('.petalDrift').cloneNode(true));
    body.append(backdrop);
    const removeTable = () => backdrop.remove();
    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], 520).finished.then(removeTable, removeTable);
    const dx = start.left - end.left + (start.width - end.width) / 2;
    const dy = start.top - end.top + (start.height - end.height) / 2;
    print.animate(
      [{ transform: `translate(${dx}px,${dy}px) scale(${start.width / end.width})` }, { transform: 'none' }],
      { duration: 690, easing: 'cubic-bezier(.22,.74,.22,1)' },
    );
  }

  function open() {
    if (welcome.hidden || current) return;
    if (reduce.matches) {
      finish();
      return;
    }
    const scene = welcome.getBoundingClientRect();
    const envelope = trigger.getBoundingClientRect();
    const center = scene.top + scene.height / 2 - (envelope.top + envelope.height / 2);
    // The sideways card is 62% of the envelope width before turning upright.
    const zoom = Math.min(
      1.46,
      (scene.width - 44) / (0.62 * envelope.width),
      (scene.height - 44) / (0.93 * envelope.width),
    );
    welcome.style.setProperty('--center', `${center}px`);
    welcome.style.setProperty('--travel', `${scene.height / 2 + envelope.width * 0.85}px`);
    welcome.style.setProperty('--zoom', String(zoom));
    welcome.classList.add('opening');
    for (const button of buttons) button.inert = true;
    skip.hidden = false;
    skip.focus({ preventScroll: true });
    const motion = letter
      .getAnimations()
      .find((animation) => /** @type {CSSAnimation} */ (animation).animationName === 'withdraw');
    if (!motion) {
      finish();
      return;
    }
    current = motion;
    // Ignore a canceled animation from a previous replay.
    motion.finished.then(
      () => {
        if (motion === current) finish(true);
      },
      () => {
        if (motion === current) finish();
      },
    );
  }

  for (const button of buttons) button.addEventListener('click', open);
  skip.addEventListener('click', () => finish());
  body.querySelector('[data-act=seal]').addEventListener('click', () => {
    body.hidden = true;
    welcome.hidden = false;
    trigger.focus({ preventScroll: true });
    if (dialog) dialog.scrollTop = 0;
    else window.scrollTo(0, 0);
  });
}
