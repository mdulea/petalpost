// Paints invitation cards on canvases, for the previews and the PNG download. A card is its template's artwork, a
// paper grain and the text that card-layout.js places. It runs only in the browser.
import { FACES, layoutCard } from './card-layout.js';
import { normalizeLang } from './i18n.js';
import { makeInviteData, slug } from './invite.js';
import { displayDate, getTemplate } from './templates.js';

const pageLang = () => normalizeLang(document.documentElement.lang);
const pictures = new Map();
function picture(path) {
  if (!pictures.has(path)) {
    const img = new Image();
    img.src = path;
    const loaded = img.decode().then(() => img);
    // A failed load is forgotten, so the next paint tries again.
    loaded.catch(() => pictures.delete(path));
    pictures.set(path, loaded);
  }
  return pictures.get(path);
}

let fontsLoaded;
const loadFonts = () =>
  (fontsLoaded ??= Promise.all(
    ['400 32px DM', '600 32px DM', '400 32px Reader', 'italic 32px Reader', '500 32px Reader', '32px Script'].map(
      (font) => document.fonts.load(font),
    ),
  ));

const measureWith = (ctx) => (font, spacing, text) => {
  ctx.font = font;
  ctx.letterSpacing = `${spacing}px`;
  return ctx.measureText(text).width;
};

// The foil ornament that separates the names from the event information.
function drawOrnament(ctx, y, scale, dark) {
  ctx.save();
  ctx.translate(400, y - 34 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = ctx.strokeStyle = dark ? '#f5cc84' : '#ad7846';
  ctx.lineWidth = 1.5;
  for (let side = 0; side < 2; side++) {
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(91, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(10, -1, 13, -9);
    ctx.quadraticCurveTo(5, -9, 0, 0);
    ctx.fill();
    ctx.scale(-1, 1);
  }
  ctx.fillRect(-2, 1, 4, 4);
  ctx.restore();
}

const GILDING = ['#d4a467', '#ffedb9', '#dfb675', '#fff2c9', '#edcc92'];
function gilding(ctx, y, step) {
  const gradient = ctx.createLinearGradient(130, y, 650, y + step);
  GILDING.forEach((color, i) => gradient.addColorStop(i / (GILDING.length - 1), color));
  return gradient;
}

function drawText(ctx, template, d, lang) {
  const { blocks, scale, width } = layoutCard(template, d, measureWith(ctx), lang);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const block of blocks) {
    let { y } = block;
    if (block.ornament) drawOrnament(ctx, y, scale, template.dark);
    ctx.letterSpacing = `${block.spacing}px`;
    for (const line of block.lines) {
      const ampersand = line.text === '&';
      ctx.font = ampersand ? FACES.script.replace('@', String(block.size * 0.59)) : block.font;
      if (ampersand) ctx.fillStyle = template.dark ? '#f5d490' : '#9a652e';
      else ctx.fillStyle = block.gilded ? gilding(ctx, y, line.step) : block.color;
      const middle = !ampersand && block.face === 'script' ? 0.56 : 0.55;
      ctx.fillText(line.text, 400, y + line.step * middle, width);
      y += line.step;
    }
  }
  return blocks;
}

const revisions = new WeakMap();

// Paints the card of template with the record d on canvas, resolution pixels wide. Resolves the placed text blocks,
// or null when a later paint of the same canvas took over. The canvas's label becomes the event's main facts.
/**
 * @param {HTMLCanvasElement} canvas
 * @param {any} template
 * @param {Record<string, any>} d
 * @param {{ resolution?: number, lang?: string }} [options]
 */
export async function paintCard(canvas, template, d, { resolution = 720, lang = pageLang() } = {}) {
  const revision = (revisions.get(canvas) ?? 0) + 1;
  revisions.set(canvas, revision);
  const [art, stock] = await Promise.all([
    picture(`/art/${template.id}.webp`),
    picture('/art/stock.webp'),
    loadFonts(),
  ]);
  if (revisions.get(canvas) !== revision) return null;
  canvas.width = resolution;
  canvas.height = resolution * 1.5;
  const label = [d.title, displayDate(d, lang), d.venue, d.address].filter(Boolean).join(', ');
  if (label) canvas.setAttribute('aria-label', label);
  const ctx = canvas.getContext('2d');
  ctx.scale(resolution / 800, resolution / 800);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(art, 0, 0, 800, 1200);
  ctx.save();
  ctx.globalAlpha = template.dark ? 0.39 : 0.38;
  ctx.globalCompositeOperation = 'soft-light';
  ctx.fillStyle = ctx.createPattern(stock, 'repeat');
  ctx.fillRect(0, 0, 800, 1200);
  ctx.restore();
  const blocks = drawText(ctx, template, d, lang);
  canvas.dataset.painted = '';
  return blocks;
}

// Created on first use, so the Node checks can load the modules that import this one.
let observer;
const samples = () =>
  (observer ??= new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        const canvas = /** @type {HTMLCanvasElement} */ (target);
        const template = getTemplate(canvas.dataset.template, pageLang());
        const resolution = canvas.closest('.hero, .detail') ? 900 : 540;
        paintCard(canvas, template, makeInviteData(template, undefined, pageLang()), { resolution }).catch(() => {});
      }
    },
    { rootMargin: '320px' },
  ));

// Paints every template sample in root once it nears the viewport.
/** @param {ParentNode} [root] */
export function paintSamples(root = document) {
  for (const canvas of root.querySelectorAll('canvas[data-template]')) samples().observe(canvas);
}

export async function cardCanvas(template, d, lang = pageLang()) {
  const canvas = document.createElement('canvas');
  await paintCard(canvas, template, d, { resolution: 1600, lang });
  return canvas;
}

// The invitation as a PNG file of 1600 by 2400 pixels.
export async function cardFile(template, d, lang = pageLang()) {
  const canvas = await cardCanvas(template, d, lang);
  /** @type {Blob | null} */
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('The browser returned no image.');
  return new File([blob], `${slug(d.title)}.png`, { type: 'image/png' });
}

// Saves blob on the device under name.
export function saveFile(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
