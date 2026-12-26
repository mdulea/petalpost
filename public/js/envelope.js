// The envelope style of an invitation: its choices, each template's default and the markup that css/stationery.css
// folds, lines and seals. The same markup shows in the galleries, the editor and the guest page. No DOM access, so
// tests/check-invite.js runs it in Node.
import { UI, normalizeLang } from './i18n.js';
import { escapeHtml } from './templates.js';

// The paper of each envelope color and the wax of each seal color. Both lists share their names and order.
export const PAPER = {
  rose: '#d29a93',
  sage: '#98a78b',
  blue: '#92abc3',
  honey: '#dabb86',
  lilac: '#b6a4c6',
  evergreen: '#38534a',
  terracotta: '#b77053',
  champagne: '#e7d8c0',
  navy: '#33405c',
  burgundy: '#692434',
};
export const WAX = {
  rose: '#802336',
  sage: '#506b4a',
  blue: '#334e76',
  honey: '#c0924a',
  lilac: '#865985',
  evergreen: '#25443c',
  terracotta: '#964d31',
  champagne: '#ad7442',
  navy: '#253454',
  burgundy: '#5c1829',
};

// The choices of each envelope style property, in the editor's order. i18n.js holds their labels. An invitation's
// d.envelope holds any of these properties, and a property it leaves out keeps the template's default.
export const ENVELOPE_STYLE = {
  color: Object.keys(PAPER),
  liner: ['petals', 'stars', 'stripe', 'floral', 'dots', 'plain'],
  seal: Object.keys(WAX),
  emblem: ['leaf', 'heart', 'initial', 'flower', 'laurel', 'rings', 'star', 'none'],
};

// The names that invitations stored before the 2027 collection use, and the choice that took each one's place.
const RENAMED = {
  color: { cream: 'champagne', ochre: 'honey', forest: 'evergreen' },
  liner: { botanical: 'petals', stripes: 'stripe' },
  seal: { gold: 'honey', bronze: 'champagne' },
};

// The current name of an untrusted envelope style choice, or null for an unknown one.
export function envelopeChoice(property, value) {
  const renamed = RENAMED[property];
  const name = renamed && Object.hasOwn(renamed, value) ? renamed[value] : value;
  return ENVELOPE_STYLE[property].includes(name) ? name : null;
}

// The most characters of the host's own initials that the initial emblem stamps, such as "C&J". d.envelope may also
// hold initials: the trimmed text, without control characters, of 1 to SEAL_INITIALS_LIMIT characters.
export const SEAL_INITIALS_LIMIT = 3;

// The trimmed initials of untrusted text, or null when the text is empty, too long or holds a control character.
export function sealInitials(text) {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  const length = Array.from(trimmed).length;
  return length > 0 && length <= SEAL_INITIALS_LIMIT && !/\p{Cc}/u.test(trimmed) ? trimmed : null;
}

// The first letters of the two names in a title, such as "SL" for "Sofia & Luca", or one letter for one name.
export const monogram = (title) =>
  (title ?? '')
    .trim()
    .split(/\s*&\s*|\s+(?:and|și)\s+/i)
    .slice(0, 2)
    .map((name) => Array.from(name.trim())[0] ?? '')
    .join('')
    .toLocaleUpperCase();

// The initials the seal of an invitation stamps: the host's own, or else the monogram of its title.
export const initialsOf = (d) => d?.envelope?.initials ?? monogram(d?.title);

// A template's default envelope style follows its feed color, with its own paper and wax for the designs that need a
// closer match. Weddings and civil ceremonies take the initials of the couple.
const BY_COLOR = {
  blush: ['rose', 'rose'],
  sage: ['sage', 'evergreen'],
  blue: ['blue', 'blue'],
  honey: ['honey', 'champagne'],
  lilac: ['lilac', 'lilac'],
  terracotta: ['terracotta', 'terracotta'],
  ivory: ['champagne', 'honey'],
  dark: ['navy', 'honey'],
};
const BY_TEMPLATE = {
  serena: ['burgundy', 'honey'],
  amalfi: ['navy', 'honey'],
  baby: ['navy', 'honey'],
  'midnight-garden': ['navy', 'honey'],
  'lavender-fields': ['lilac', 'honey'],
  confetti: ['rose', 'honey'],
  'velvet-roses': ['burgundy', 'honey'],
  'velvet-toast': ['burgundy', 'honey'],
  graduation: ['evergreen', 'honey'],
  'emerald-candelabra': ['evergreen', 'honey'],
  'cununie-seara': ['evergreen', 'honey'],
  'noir-laurel': ['champagne', 'navy'],
  'tiered-cake': ['champagne', 'rose'],
  'bunny-hop': ['rose', 'lilac'],
};

/** @param {{ id: string, category: string, color: string, style: string, dark?: boolean }} template */
export function templateEnvelope(template) {
  const [color, seal] = BY_TEMPLATE[template.id] ?? BY_COLOR[template.color];
  const liner = template.dark
    ? 'stars'
    : template.style === 'playful' || template.id === 'amalfi'
      ? 'stripe'
      : 'petals';
  return { color, liner, seal, emblem: ['Wedding', 'Cununie'].includes(template.category) ? 'initial' : 'leaf' };
}

// The envelope style as rendered: the template's default with each property of d.envelope in its place.
/**
 * @param {Parameters<typeof templateEnvelope>[0]} template
 * @param {Record<string, any>} d
 */
export const envelopeStyle = (template, d) => ({ ...templateEnvelope(template), ...d.envelope });

// The custom properties of the tabletop under a template's card: the hue of the peony photo or the plain linen, and
// the face and color of the titles printed around the envelope.
const TONES = {
  blush: [0, 1],
  sage: [66, 0.5],
  honey: [21, 0.94],
  blue: [212, 0.55],
  lilac: [279, 0.64],
  ivory: [19, 0.45],
  dark: [-23, 0.6],
  terracotta: [12, 1.05],
};
const FLORAL = [
  'serena',
  'blush-roses',
  'cununie-bujori',
  'velvet-roses',
  'midnight-garden',
  'candlelight-vows',
  'brunch',
];
const HEADINGS = {
  script: '400 1em Script,cursive',
  italic: 'italic 400 1em var(--serif)',
  modern: '600 1em DM,sans-serif',
};
export function tableStyle(template) {
  const [hue, saturation] = TONES[template.color];
  const surface = FLORAL.includes(template.id) ? '' : '--table:var(--linen);--petals:none;';
  const heading = HEADINGS[template.typeface] ?? '400 1em var(--serif)';
  const print = template.dark ? '#6d4933' : template.colors.accent;
  return `${surface}--heading:${heading};--hue:${hue}deg;--saturation:${saturation};--print:${print}`;
}

const stroked = (body, size = 64) =>
  `<svg aria-hidden="true" viewBox="0 0 ${size} ${size}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7">${body}</svg>`;

export const SPRIG = stroked(
  '<path d="M16 59C20 37 37 25 43 19M41 21Q43 10 55 4Q51 17 41 21ZM30 33C24 22 29 15 31 11C34 17 34 25 30 33ZM20 47Q11 38 14 26Q22 34 20 47ZM31 34Q45 21 55 25Q46 34 31 34ZM21 48Q30 38 44 41Q34 49 21 48Z"/>',
);

// The emblems other than the initials, in the line weight of the sprig.
const petalsAround = (count, d) =>
  Array.from({ length: count }, (_, i) => `<path transform="rotate(${(360 / count) * i} 32 32)" d="${d}"/>`).join('');
const EMBLEMS = {
  leaf: SPRIG,
  heart: stroked('<path d="M12 21S2 15 2 8.5C2 3 9 1 12 6c3-5 10-3 10 2.5C22 15 12 21 12 21Z"/>', 24),
  flower: stroked(`${petalsAround(6, 'M32 26C24 19 26 7 32 5C38 7 40 19 32 26Z')}<circle cx="32" cy="32" r="5"/>`),
  laurel: stroked(
    '<path d="M32 57C14 52 8 34 15 14M32 57C50 52 56 34 49 14M15 14Q7 13 5 5Q14 5 15 14ZM11 27Q3 25 2 17Q10 18 11 27ZM11 39Q4 38 1 31Q9 30 11 39ZM17 50Q9 51 5 45Q12 42 17 50ZM49 14Q57 13 59 5Q50 5 49 14ZM53 27Q61 25 62 17Q54 18 53 27ZM53 39Q60 38 63 31Q55 30 53 39ZM47 50Q55 51 59 45Q52 42 47 50Z"/>',
  ),
  rings: stroked(
    '<circle cx="23" cy="38" r="16"/><circle cx="41" cy="38" r="16"/><path d="M23 22l-6-7 3-5h6l3 5ZM17 15h12"/>',
  ),
  star: stroked('<path d="M32 5l8 18 19 2-14 13 4 20-17-10-17 10 4-20L5 25l19-2Z"/>'),
};

// The canvas that card.js paints. It paints a canvas with data-template by itself, as the sample of that template.
export const renderCard = (template, label, { sample = false } = {}) =>
  `<canvas role="img" aria-label="${escapeHtml(label)}" class="card" width="480" height="720"${
    sample ? ` data-template="${template.id}"` : ''
  }></canvas>`;

// The sealed envelope of an invitation. filled puts the invitation card inside it, for the opening on the guest page.
/**
 * @param {any} template
 * @param {Record<string, any>} d
 * @param {{ filled?: boolean }} [options]
 */
export function renderEnvelope(template, d, { filled = false } = {}) {
  const style = envelopeStyle(template, d);
  const initials = Array.from(initialsOf(d)).slice(0, SEAL_INITIALS_LIMIT).join('');
  const stamped = style.emblem === 'initial';
  const compact = stamped && Array.from(initials).length > 2 ? ' compact' : '';
  const wax =
    style.emblem === 'none'
      ? ''
      : `<span class="wax"><span class="seal${compact}">${stamped ? escapeHtml(initials) : EMBLEMS[style.emblem]}</span></span>`;
  return `<span aria-hidden="true" class="envelope" style="--paper-color:${PAPER[style.color]};--wax:${WAX[style.seal]}">
    <span class="innerPocket ${style.liner}"></span>
    ${filled ? `<span class="letter"><span class="insert">${renderCard(template, d.title)}</span></span>` : ''}
    <span class="fold leftFold"></span><span class="fold rightFold"></span>
    <span class="fold baseFold"></span>
    ${filled ? '<span class="castShadow"></span>' : ''}
    <span class="flap">
      <span class="fold flapFront">
        <svg class="goldEdge" viewBox="0 0 600 400"><path d="M-8 -14L285 204Q300 216 315 204L608 -14" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>
        ${wax}
      </span>
      <span class="fold flapBack"><span class="lining ${style.liner}"></span></span>
    </span>
  </span>`;
}

// The card in front of its sealed envelope, as the galleries and the editor's last step show it.
/**
 * @param {any} template
 * @param {Record<string, any>} d
 * @param {{ sample?: boolean, lang?: string }} [options]
 */
export const renderSuite = (template, d, { sample = false, lang = 'en' } = {}) =>
  `<span class="suite">${renderEnvelope(template, d)}${renderCard(
    template,
    d.title || UI[normalizeLang(lang)].myInvitations.untitled,
    { sample },
  )}</span>`;

// The petals that settle on the tabletop once.
export const PETALS = '<span class="petalDrift" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
