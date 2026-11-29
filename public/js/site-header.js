// Browser-only module that every page loads from its generated header region in scripts/pages.js. The header gets
// data-scrolled once the page scrolls past 60px, and css/styles.css then shrinks it with transforms alone, so the
// content below never moves. Under reduced motion the header changes size without a transition.
const SHRINK_AFTER = 60;

const header = document.querySelector('.site-header');
let queued = false;

function update() {
  queued = false;
  header.toggleAttribute('data-scrolled', scrollY > SHRINK_AFTER);
}

addEventListener(
  'scroll',
  () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  },
  { passive: true },
);
update();
