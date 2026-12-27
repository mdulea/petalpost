export function wireEnvelope(root, { onOpen = undefined } = {}) {
  const welcome = root.querySelector('.welcome');

  const body = root.querySelector('.guestBody');
  const dialog = root.closest('dialog');

  const trigger = welcome.querySelector('.openEnvelope');
  const letter = welcome.querySelector('.letter');

  const skip = welcome.querySelector('[data-act=skipOpening]');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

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
    body.querySelector('h1').focus({ preventScroll: true });
    onOpen?.();

    if (!start || !scene || !start.width || reduce.matches) return;
    const print = body.querySelector('.guestArt .card');
    const end = print.getBoundingClientRect();
    if (!end.width) return;

    const backdrop = welcome.cloneNode(false);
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
    const motion = letter.getAnimations().find((animation) => animation.animationName === 'withdraw');
    if (!motion) {
      finish();
      return;
    }
    current = motion;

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
