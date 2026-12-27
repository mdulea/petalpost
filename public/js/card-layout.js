import { accentOn, displayDate } from './templates.js';

export const FACES = {
  serif: '400 @px Reader,serif',
  italic: 'italic 400 @px Reader,serif',
  sans: '400 @px DM,sans-serif',
  script: '400 @px Script,cursive',
  bold: '600 @px DM,sans-serif',
};
const TITLE_FACES = { script: 'script', italic: 'italic', modern: 'bold' };
const TITLE_SIZES = { roman: 99, display: 114, italic: 108, modern: 90 };

function wrapLines(measure, value, width) {
  const lines = [];
  for (const paragraph of value.trim().split('\n')) {
    let line = '';
    for (const [part] of paragraph.trim().matchAll(/[^\s-]*-+|[^\s-]+\s*|\s+/g)) {
      const word = part.trimEnd();
      const space = part === word ? '' : ' ';
      const joined = line + word;
      if (measure(joined) <= width) {
        line = joined + space;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = '';
      for (const char of word) {
        if (line && measure(line + char) > width) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
      line += space;
    }
    if (line.trim()) lines.push(line.trimEnd());
  }
  return lines;
}

function cardBlocks(template, d, lang) {
  const couple = ['Wedding', 'Cununie'].includes(template.category);
  const roman = template.typeface === 'roman';
  const formal = couple || roman;
  const colors = { ink: template.colors.ink, accent: accentOn(template, d.accent) };
  const upper = (text) => (text ?? '').toLocaleUpperCase();
  const title = roman ? upper(d.title) : (d.title ?? '');
  const titleSize = template.typeface === 'script' ? (couple ? 158 : 119) : TITLE_SIZES[template.typeface];

  const rows = [
    ['eyebrow', upper(d.eyebrow), formal ? 'serif' : 'bold', formal ? 23 : 22, 0, 'ink', 2.45],
    [
      'title',
      couple ? title.replace(/\s+&\s+/, '\n&\n') : title,
      TITLE_FACES[template.typeface] ?? 'serif',
      titleSize,
      39,
      'accent',
      roman ? 3.1 : -1.5,
    ],
    ['hosts', d.hosts, roman ? 'script' : 'italic', roman ? 49 : 38, 25, 'ink', 0],
    ['date', upper(displayDate(d, lang)), 'serif', 34, 72, 'accent', 2.4, true],
    ['venue', d.venue, 'serif', 42, 18, 'ink', 0],
    ['address', d.address, 'sans', 27, 8, 'ink', 0],
    ['message', d.message, 'italic', 34, 30, 'ink', 0],
    ['rsvp', d.rsvp, 'bold', 24, 31, 'accent', 0.6],
  ];
  return rows
    .filter(([, text]) => text?.trim())
    .map(([id, text, face, size, gap, color, spacing, ornament = false]) => ({
      id,
      text,
      face,
      size,
      gap,
      ornament,
      color: colors[color],
      gilded: id === 'title' && Boolean(template.dark) && !d.accent,
      spacing: face === 'script' ? 0 : spacing,
    }));
}

export function layoutCard(template, d, measure, lang = 'en') {
  const couple = ['Wedding', 'Cununie'].includes(template.category);
  const [top, bottom, width] = template.bounds;
  const blocks = cardBlocks(template, d, lang);
  const place = (scale) => {
    let height = 0;
    const placed = blocks.map((block) => {
      const spacing = block.spacing * scale;
      let size = block.size * scale;
      const fontAt = (px) => FACES[block.face].replace('@', String(px));
      if (block.id === 'title') {
        const chunks = block.text.split(couple ? /\n/ : /\s+/);
        const widest = Math.max(...chunks.map((text) => measure(fontAt(size), spacing, text)));
        size *= Math.max(0.46, Math.min(1, (width - 22) / widest));
      }
      const font = fontAt(size);
      const ratio = block.face === 'script' ? 1.13 : block.id === 'title' ? 1.06 : 1.21;
      const lines = wrapLines((text) => measure(font, spacing, text), block.text, width).map((text) => ({
        text,
        step: size * (text === '&' ? 0.64 : ratio),
      }));
      const start = height + (height > 0 ? block.gap * scale : 0);
      height = start + lines.reduce((sum, line) => sum + line.step, 0);
      return { ...block, font, size, spacing, start, lines, ornament: block.ornament && start > 0 };
    });
    return { placed, height };
  };
  let scale = 1;
  let result = place(scale);
  while (result.height > bottom - top && scale > 0.08) {
    scale *= 0.975;
    result = place(scale);
  }
  const base = top + (bottom - top - result.height) / 2;
  return { scale, width, blocks: result.placed.map(({ start, ...block }) => ({ ...block, y: base + start })) };
}

export function blockAt(blocks, y) {
  const hit = blocks.find((block) => {
    const height = block.lines.reduce((sum, line) => sum + line.step, 0);
    return y >= block.y - 14 && y <= block.y + height + 14;
  });
  return hit?.id ?? null;
}
