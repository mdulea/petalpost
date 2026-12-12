// The envelope style of an invitation: its choices, each template's default and the envelope markup. No DOM access, so
// tests/check-invite.js runs it in Node.
import { escapeHtml } from './templates.js';

// The choices of each envelope style property, in the editor's order. i18n.js holds their labels. An invitation's
// d.envelope holds any of these properties, and a property it leaves out keeps the template's default.
export const ENVELOPE_STYLE = {
  color: ['cream', 'ochre', 'sage', 'rose', 'blue', 'lilac', 'forest'],
  liner: ['botanical', 'floral', 'dots', 'stripes', 'plain'],
  seal: ['gold', 'sage', 'burgundy', 'bronze', 'rose'],
  emblem: ['leaf', 'flower', 'laurel', 'rings', 'heart', 'star', 'initial'],
};

// The most characters of the host's own initials that the initial emblem stamps, such as "C&J". d.envelope may also
// hold initials: the trimmed text, without control characters, of 1 to SEAL_INITIALS_LIMIT characters. Templates have
// no default initials, so the initial emblem stays blank until the host types them.
export const SEAL_INITIALS_LIMIT = 3;

// The trimmed initials of untrusted text, or null when the text is empty, too long or holds a control character.
export function sealInitials(text) {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  const length = Array.from(trimmed).length;
  return length > 0 && length <= SEAL_INITIALS_LIMIT && !/\p{Cc}/u.test(trimmed) ? trimmed : null;
}

// The initials the seal of an invitation stamps, or an empty string.
export const initialsOf = (d) => d?.envelope?.initials ?? '';

// The paper of each envelope color and the wax of each seal color.
export const PAPER = {
  cream: '#F4ECDD',
  ochre: '#DDB06A',
  sage: '#B4C3AC',
  rose: '#E3BBB3',
  blue: '#BCCADD',
  lilac: '#D2C4DE',
  forest: '#4A6345',
};
export const WAX = {
  gold: '#C4A35A',
  sage: '#5B7A52',
  burgundy: '#6E2A35',
  bronze: '#9A6B45',
  rose: '#C98C8A',
};

// A template's default envelope style follows its feed color and style, in templates.js, so every template has one in
// both languages.
const BY_COLOR = {
  blush: { color: 'rose', seal: 'burgundy' },
  sage: { color: 'sage', seal: 'gold' },
  blue: { color: 'blue', seal: 'bronze' },
  lilac: { color: 'lilac', seal: 'gold' },
  honey: { color: 'ochre', seal: 'burgundy' },
  terracotta: { color: 'cream', seal: 'burgundy' },
  ivory: { color: 'cream', seal: 'gold' },
  dark: { color: 'forest', seal: 'gold' },
};
const BY_STYLE = {
  playful: { liner: 'dots', emblem: 'heart' },
  botanical: { liner: 'botanical', emblem: 'leaf' },
  elegant: { liner: 'floral', emblem: 'laurel' },
  cozy: { liner: 'stripes', emblem: 'flower' },
};

/** @param {{ color: string, style: string }} template */
export const templateEnvelope = (template) => ({ ...BY_COLOR[template.color], ...BY_STYLE[template.style] });

// The envelope style as rendered: the template's default with each property of d.envelope in its place.
/**
 * @param {{ color: string, style: string }} template
 * @param {Record<string, any>} d
 */
export const envelopeStyle = (template, d) => ({ ...templateEnvelope(template), ...d.envelope });

// Each liner pattern draws in its own colors, so two envelopes with one liner may share its pattern id on a page.
const LINERS = {
  botanical: `width="36" height="36"><rect width="36" height="36" fill="#2F3D35"/>
      <ellipse cx="10" cy="10" rx="7" ry="3" transform="rotate(-35 10 10)" fill="#7FA68C"/>
      <ellipse cx="27" cy="26" rx="7" ry="3" transform="rotate(30 27 26)" fill="#96B8A1"/>
      <circle cx="28" cy="8" r="2.2" fill="#C4A35A"/><circle cx="9" cy="28" r="1.6" fill="#D9A5A0"/>`,
  floral: `width="40" height="40"><rect width="40" height="40" fill="#F4E3DC"/>
      <g fill="#C98C8A"><circle cx="12" cy="8" r="3.4"/><circle cx="16" cy="12" r="3.4"/><circle cx="12" cy="16" r="3.4"/>
      <circle cx="8" cy="12" r="3.4"/></g><circle cx="12" cy="12" r="2.2" fill="#C4A35A"/>
      <ellipse cx="30" cy="30" rx="6" ry="2.6" transform="rotate(-30 30 30)" fill="#A7B8A0"/>`,
  dots: `width="24" height="24"><rect width="24" height="24" fill="#FDF9F2"/>
      <circle cx="6" cy="6" r="3" fill="#D9A84E"/><circle cx="18" cy="18" r="3" fill="#C0705A"/>`,
  stripes: `width="16" height="16" patternTransform="rotate(45)"><rect width="16" height="16" fill="#FAF3E8"/>
      <rect width="7" height="16" fill="#A7B8A0"/>`,
};
const PLAIN_LINER = '#FDF9F2';
const linerPattern = (liner, id) =>
  LINERS[liner] ? `<pattern id="${id}" patternUnits="userSpaceOnUse" ${LINERS[liner]}</pattern>` : '';
const linerFill = (liner, id) => (LINERS[liner] ? `url(#${id})` : PLAIN_LINER);

// A round sample of a liner for its choice in the editor.
export function renderLinerSwatch(liner) {
  const id = `env-swatch-${liner}`;
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><defs>${linerPattern(liner, id)}</defs>
    <circle cx="24" cy="24" r="22.5" fill="${linerFill(liner, id)}" stroke="#E3D6C3"/></svg>`;
}

// The open envelope: the raised flap and the back, both lined, then the front pocket. The seal sits where the pocket
// meets, 206 of 300 units down.
export function renderEnvelopeArt(style) {
  const paper = PAPER[style.color];
  const id = `env-liner-${style.liner}`;
  const liner = linerFill(style.liner, id);
  return `<svg class="envelope-art" viewBox="0 0 320 300" aria-hidden="true">
    <defs>${linerPattern(style.liner, id)}</defs>
    <path d="M20 108L160 8l140 100z" fill="${paper}"/><path d="M20 108L160 8l140 100z" fill="#2B1D17" opacity=".08"/>
    <path d="M36 106L160 20l124 86z" fill="${liner}"/>
    <rect x="20" y="100" width="280" height="190" rx="6" fill="${paper}"/>
    <rect x="32" y="104" width="256" height="120" fill="${liner}"/>
    <path d="M20 112l140 94 140-94v172a6 6 0 0 1-6 6H26a6 6 0 0 1-6-6z" fill="${paper}"/>
    <path d="M20 112l140 94 140-94" fill="none" stroke="#2B1D17" stroke-opacity=".12" stroke-width="1.5"/>
    <path d="M22 288l112-84M298 288l-112-84" fill="none" stroke="#2B1D17" stroke-opacity=".08" stroke-width="1.5"/>
  </svg>`;
}

const EMBLEMS = {
  leaf: `<path d="M30 45V17" stroke-width="1.8"/><g stroke="none">
      <ellipse cx="25" cy="23" rx="5.5" ry="2.2" transform="rotate(35 25 23)"/>
      <ellipse cx="35" cy="23" rx="5.5" ry="2.2" transform="rotate(-35 35 23)"/>
      <ellipse cx="25" cy="31" rx="5.5" ry="2.2" transform="rotate(35 25 31)"/>
      <ellipse cx="35" cy="31" rx="5.5" ry="2.2" transform="rotate(-35 35 31)"/>
      <ellipse cx="25" cy="39" rx="5" ry="2" transform="rotate(35 25 39)"/>
      <ellipse cx="35" cy="39" rx="5" ry="2" transform="rotate(-35 35 39)"/></g>`,
  flower: `<g stroke="none"><circle cx="30" cy="22" r="5"/><circle cx="37.6" cy="27.5" r="5"/>
      <circle cx="34.7" cy="36.5" r="5"/><circle cx="25.3" cy="36.5" r="5"/><circle cx="22.4" cy="27.5" r="5"/></g>
      <circle cx="30" cy="30" r="3.4" fill="#fff" fill-opacity=".35" stroke="none"/>`,
  heart: `<path stroke="none" d="M30 42c-9-6-13-11-13-16a6.5 6.5 0 0 1 13-2 6.5 6.5 0 0 1 13 2c0 5-4 10-13 16z"/>`,
  laurel: `<g fill="none" stroke-width="1.6"><path d="M30 44C21 40 17 32 19 20"/><path d="M30 44C39 40 43 32 41 20"/></g>
      <g stroke="none">
      <ellipse cx="18.5" cy="25" rx="4.2" ry="1.8" transform="rotate(-70 18.5 25)"/>
      <ellipse cx="20" cy="32" rx="4.2" ry="1.8" transform="rotate(-50 20 32)"/>
      <ellipse cx="24" cy="38.5" rx="4.2" ry="1.8" transform="rotate(-25 24 38.5)"/>
      <ellipse cx="41.5" cy="25" rx="4.2" ry="1.8" transform="rotate(70 41.5 25)"/>
      <ellipse cx="40" cy="32" rx="4.2" ry="1.8" transform="rotate(50 40 32)"/>
      <ellipse cx="36" cy="38.5" rx="4.2" ry="1.8" transform="rotate(25 36 38.5)"/></g>`,
  rings: `<g fill="none" stroke-width="2.6"><circle cx="25.5" cy="32" r="8"/><circle cx="34.5" cy="32" r="8"/></g>
      <path stroke="none" d="M25.5 19l2.6 2.6-2.6 3-2.6-3z"/>`,
  star: `<path stroke="none" d="M30 16l3.6 9.4 10 .5-7.8 6.3 2.6 9.7L30 36.4l-8.4 5.5 2.6-9.7-7.8-6.3 10-.5z"/>`,
};

// The wax seal stamped with its emblem, drawn twice: a dark copy below and a light copy on top, so it shows on light
// and dark wax. The initial emblem stamps initials, the host's own from initialsOf, in a size that fits their length,
// and a blank seal without them.
export function renderSeal(style, initials) {
  const length = Array.from(initials ?? '').length;
  const emblem =
    style.emblem === 'initial'
      ? length > 0 &&
        `<text class="seal-initials seal-initials-${length}" x="30" y="${[38.5, 36.5, 35][length - 1]}" text-anchor="middle"
          stroke="none">${escapeHtml(initials)}</text>`
      : EMBLEMS[style.emblem];
  return `<svg class="envelope-seal-art" viewBox="0 0 60 60" aria-hidden="true">
    <path fill="${WAX[style.seal]}" d="M30 3c6 0 8 3 12 4s8 3 10 7 1 9 2 12-1 9-3 12-3 8-7 10-8 2-12 4-7 1-11-1-8-3-11-6-4-6-6-10-1-8-1-12 2-8 4-11 5-6 9-8 7-1 11-1z"/>
    <circle cx="30" cy="30" r="19" fill="#2B1D17" fill-opacity=".12" stroke="#2B1D17" stroke-opacity=".22"/>
    <g transform="translate(0 .8)" fill="#2B1D17" stroke="#2B1D17" opacity=".4" stroke-linecap="round">${emblem}</g>
    <g fill="#FFF8EC" stroke="#FFF8EC" opacity=".5" stroke-linecap="round">${emblem}</g>
    <ellipse cx="22" cy="16" rx="9" ry="5" transform="rotate(-25 22 16)" fill="#fff" opacity=".22"/>
  </svg>`;
}

// The envelope of an envelope style with its seal on top. css/styles.css stacks the art layers and places the seal.
export function renderEnvelope(style, initials) {
  return `<div class="envelope">${renderEnvelopeArt(style)}<span class="envelope-seal">${renderSeal(style, initials)}</span></div>`;
}

// The back of the sealed envelope, as a guest first sees it: the pocket and the closed flap in one 320 by 224 box.
export function renderClosedArt(style) {
  const paper = PAPER[style.color];
  return `<svg class="envelope-art" viewBox="0 0 320 224" aria-hidden="true">
    <rect width="320" height="224" rx="6" fill="${paper}"/>
    <path d="M4 220l124-100M316 220L192 120" fill="none" stroke="#2B1D17" stroke-opacity=".08" stroke-width="1.5"/>
    <path d="M0 0h320L172 144q-12 8-24 0z" fill="${paper}"/>
    <path d="M0 0h320L172 144q-12 8-24 0z" fill="#2B1D17" opacity=".05"/>
    <path d="M0 0l148 144q12 8 24 0L320 0" fill="none" stroke="#2B1D17" stroke-opacity=".14" stroke-width="1.5"/>
  </svg>`;
}

// The sealed envelope with the seal at the flap's tip, 140 of 224 units down. css/styles.css places the seal.
export function renderClosedEnvelope(style, initials) {
  return `<div class="envelope envelope-closed">${renderClosedArt(style)}<span class="envelope-seal">${renderSeal(style, initials)}</span></div>`;
}

// The sealed envelope that the guest page draws around the invitation card, in a 320 by 224 box: the back, its liner,
// the front pocket, the closed flap with the liner on its inside, and the seal at the flap's tip in two halves. Each
// layer is its own element, so css/styles.css stacks the card between the liner and the pocket. The open button
// covers the card and holds its label, and the skip button sits below it. Every layer has the class opening-part.
export function renderSealedEnvelope(style, initials, { open, skip }) {
  const paper = PAPER[style.color];
  const layer = (name, viewBox, body) =>
    `<svg class="opening-part opening-${name}" viewBox="${viewBox}" aria-hidden="true">${body}</svg>`;
  const half = `<span class="opening-seal-half">${renderSeal(style, initials)}</span>`;
  return `${layer(
    'back',
    '0 0 320 224',
    `<rect width="320" height="224" rx="6" fill="${paper}"/>
      <rect width="320" height="224" rx="6" fill="#2B1D17" opacity=".1"/>`,
  )}
    ${layer(
      'liner',
      '0 0 320 224',
      `<defs>${linerPattern(style.liner, 'opening-liner-back')}</defs>
      <rect x="12" y="8" width="296" height="160" fill="${linerFill(style.liner, 'opening-liner-back')}"/>`,
    )}
    ${layer(
      'pocket',
      '0 0 320 224',
      `<path d="M0 0l160 136L320 0v218a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z" fill="${paper}"/>
      <path d="M0 0l160 136L320 0" fill="none" stroke="#2B1D17" stroke-opacity=".12" stroke-width="1.5"/>
      <path d="M4 220l124-100M316 220L192 120" fill="none" stroke="#2B1D17" stroke-opacity=".08" stroke-width="1.5"/>`,
    )}
    <div class="opening-part opening-flap" aria-hidden="true">
      <svg class="opening-flap-out" viewBox="0 0 320 150"><path d="M0 0h320L172 144q-12 8-24 0z" fill="${paper}"/>
        <path d="M0 0h320L172 144q-12 8-24 0z" fill="#2B1D17" opacity=".05"/>
        <path d="M0 0l148 144q12 8 24 0L320 0" fill="none" stroke="#2B1D17" stroke-opacity=".14" stroke-width="1.5"/></svg>
      <svg class="opening-flap-in" viewBox="0 0 320 150"><defs>${linerPattern(style.liner, 'opening-liner-flap')}</defs>
        <path d="M0 150h320L172 6q-12-8-24 0z" fill="${paper}"/>
        <path d="M16 150h288L166 18q-6-4-12 0z" fill="${linerFill(style.liner, 'opening-liner-flap')}"/></svg>
    </div>
    <div class="opening-part opening-seal" aria-hidden="true">${half}${half}</div>
    <button class="opening-part opening-open" type="button"><span class="btn btn-primary">${escapeHtml(open)}</span></button>
    <button class="opening-part opening-skip btn btn-ghost btn-small" type="button">${escapeHtml(skip)}</button>`;
}
