// Injects the icon sprite once per page. Reference an icon with <svg class="icon"><use href="#i-name"/></svg>.
import { GLYPHS } from './glyphs.js';

document.body.insertAdjacentHTML(
  'afterbegin',
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${Object.entries(GLYPHS)
    .map(([name, body]) => `<symbol id="i-${name}" viewBox="0 0 24 24">${body}</symbol>`)
    .join('')}</svg>`,
);
