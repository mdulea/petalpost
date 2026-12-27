// The animated invitation as one HTML file that opens offline: the envelope, its opening and the event details, without
// a reply form. It is built in the browser at the press of the download, from the site's own stylesheets, artwork and
// fonts, and holds no editor data. It runs only in the browser.
import { cardCanvas, saveFile } from './card.js';
import { tableStyle } from './envelope.js';
import { guestMarkup } from './guest-markup.js';
import { UI } from './i18n.js';
import { buildIcs, slug } from './invite.js';
import { wireEnvelope } from './opening.js';
import { displayDate, escapeHtml } from './templates.js';

const STYLESHEETS = ['/css/fonts.css', '/css/site.css', '/css/studio.css', '/css/stationery.css'];
const LICENSES = ['/fonts/dm-sans-OFL.txt', '/fonts/great-vibes-OFL.txt', '/fonts/newsreader-OFL.txt'];

async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} answered ${response.status}.`);
  return response;
}

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const URLS = /url\((['"]?)(\/[^'")]+)\1\)/g;

// The stylesheets as one text. Every file they name becomes a data URL on :root, once, however often it is used.
async function inlineStyles() {
  const css = (await Promise.all(STYLESHEETS.map(async (path) => (await load(path)).text()))).join('\n');
  const paths = [...new Set([...css.matchAll(URLS)].map((match) => match[2]))];
  const files = new Map(
    await Promise.all(
      paths.map(async (path) => /** @type {const} */ ([path, await toDataUrl(await (await load(path)).blob())])),
    ),
  );
  return css.replace(URLS, (_, _quote, path) => `url("${files.get(path)}")`);
}

// Downloads the invitation of template and d as petal-<title>.html, in lang.
export async function downloadKeepsake(template, d, lang) {
  const [styles, canvas, licenses] = await Promise.all([
    inlineStyles(),
    cardCanvas(template, d, lang),
    Promise.all(LICENSES.map(async (path) => (await load(path)).text())),
  ]);
  const ics = buildIcs(d, new Date());
  const calendar = ics
    ? `<a class="textLink" download="${slug(d.title)}.ics" href="data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}">${UI[lang].guestCard.calendar}</a>`
    : '';
  const root = document.createElement('div');
  root.id = 'guest';
  root.style.cssText = tableStyle(template);
  root.innerHTML = guestMarkup(template, d, { lang, replies: false, calendar });
  const print = document.createElement('img');
  print.className = 'card';
  print.alt = [d.eyebrow, d.title, d.hosts, displayDate(d, lang), d.venue, d.address, d.message, d.rsvp]
    .filter(Boolean)
    .join(', ');
  print.src = canvas.toDataURL('image/webp', 0.94);
  root.querySelector('.guestArt canvas').replaceWith(print);
  const title = escapeHtml(d.title.trim() || UI[lang].myInvitations.untitled);
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>${title}</title><style>${styles}</style></head>
<body><main class="guestPage">${root.outerHTML}</main>
<noscript><style>.welcome{display:none}#guest .guestBody[hidden]{display:block}</style></noscript>
<script>
const guest = document.querySelector('#guest');
guest.querySelector('.letter canvas').replaceWith(guest.querySelector('.guestArt img').cloneNode());
(${wireEnvelope.toString()})(guest);
</script>
<script type="text/plain" id="font-licenses">${licenses.join('\n\n').replaceAll('</', '<\\/')}</script></body></html>`;
  saveFile(new Blob([html], { type: 'text/html;charset=utf-8' }), `petalpost-${slug(d.title)}.html`);
}
