// The botanical artwork and copy of the occasions directory cards, from desktop screen 02: a leafy spray rising from
// the bottom left corner, another hanging from the top right, blossoms in the occasion's colors and, for some
// occasions, a small motif at the top. scripts/pages.js draws one card for each occasion with directoryCard. Every
// shape is inline SVG, so the page loads nothing more.

// The colors of each occasion's spray: two leaf greens, the stem, the blossoms and their centers.
const PALETTES = {
  Wedding: { leaf: ['#93AE87', '#B5C7A8'], stem: '#8FA886', bloom: ['#EBCFC6', '#D9A5A0'], heart: '#C4A35A' },
  Birthday: { leaf: ['#6F8F63', '#93AE87'], stem: '#6F8F63', bloom: ['#E0A189', '#C0705A'], heart: '#D9A84E' },
  'Baby shower': { leaf: ['#A7B8A0', '#C3D0BA'], stem: '#9BAE92', bloom: ['#F0D9A6', '#E8B9A6'], heart: '#C98C8A' },
  Brunch: { leaf: ['#7E9873', '#A7B8A0'], stem: '#7E9873', bloom: ['#F3E4C6', '#E6C98F'], heart: '#C4A35A' },
  Graduation: { leaf: ['#A8785A', '#C79A76'], stem: '#8C6248', bloom: ['#E2C3A4', '#C98C6A'], heart: '#9A6B45' },
  Housewarming: { leaf: ['#5B7A52', '#86A479'], stem: '#5B7A52', bloom: ['#F2DCC8', '#D9A5A0'], heart: '#C4A35A' },
  Botez: { leaf: ['#9DB0BF', '#B9C9C2'], stem: '#8FA3A8', bloom: ['#F4EFE3', '#D7E0EC'], heart: '#C4A35A' },
  Cununie: { leaf: ['#93AE87', '#B5C7A8'], stem: '#8FA886', bloom: ['#F4EFE3', '#E3C9A0'], heart: '#C4A35A' },
  Moț: { leaf: ['#7E9873', '#A7B8A0'], stem: '#7E9873', bloom: ['#E8C4BC', '#D9A84E'], heart: '#C0705A' },
};

// The motif at the top of a card, in a 330 by 220 box.
const MOTIFS = {
  Wedding: `<g transform="translate(165 27) rotate(-12)" fill="none" stroke="#BC9047" stroke-width="2.4">
    <circle cx="-8" r="13"/><circle cx="9" r="13"/><path d="M5-13l-3-5 5-4 5 4-3 5"/></g>`,
  'Baby shower': `<g transform="translate(165 29)"><path d="M-5-21A22 22 0 1 0 17 12Q-10 14-5-21" fill="#D9AF65"/>
    <path d="M9-20l2 7 7 2-7 2-2 7-2-7-7-2 7-2z" fill="#C98C8A"/></g>`,

  Birthday: `<path d="M196 6Q252 36 330 22" fill="none" stroke="#9A6B45" stroke-width="1.2"/>
    ${
      /** @type {[number, number, string][]} */ ([
        [206, 12, '#C0705A'],
        [226, 21, '#93AE87'],
        [246, 27, '#D9A84E'],
        [266, 29, '#D9A5A0'],
        [286, 29, '#7E9873'],
        [306, 26, '#C0705A'],
      ])
        .map(([x, y, fill]) => `<path d="M${x - 7} ${y - 3}l14 1-7 15z" fill="${fill}" opacity=".9"/>`)
        .join('')
    }`,
  Graduation: `<g transform="translate(165 30)"><path d="M-36 0L0-14 36 0 0 14z" fill="#2B2420"/>
    <path d="M-20 7v13q20 10 40 0V7L0 14z" fill="#3A302A"/><path d="M0 0l26 6v20" fill="none" stroke="#C4A35A"
    stroke-width="2"/><rect x="23" y="24" width="6" height="10" rx="2" fill="#C4A35A"/></g>`,
  Housewarming: `<g transform="translate(165 10)"><path d="M-26 22L0 2l26 20v26h-52z" fill="#E8D6BE"/>
    <path d="M-30 24L0 0l30 24" fill="none" stroke="#C0705A" stroke-width="5" stroke-linejoin="round"/>
    <rect x="-6" y="30" width="12" height="18" rx="1.5" fill="#9A6B45"/><rect x="-20" y="26" width="9" height="9"
    fill="#F3E4C6" stroke="#9A6B45"/><rect x="11" y="26" width="9" height="9" fill="#F3E4C6" stroke="#9A6B45"/>
    <ellipse cx="-34" cy="42" rx="10" ry="8" fill="#86A479"/><ellipse cx="34" cy="42" rx="10" ry="8"
    fill="#86A479"/></g>`,
  Brunch: `<g fill="none" stroke="#B9A98F" stroke-width="1.4"><circle cx="300" cy="190" r="30"/>
    <circle cx="300" cy="190" r="20"/><path d="M262 160v60M256 160v14q0 6 6 6t6-6v-14"/></g>`,
  Cununie: `<g fill="none" stroke-width="3"><circle cx="157" cy="26" r="11" stroke="#D4AE62"/>
    <circle cx="173" cy="26" r="11" stroke="#C69C4E"/></g>`,
};

// A pointed leaf with an asymmetric blade and a fine central vein.
const leaf = (x, y, angle, size, fill) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${(size / 10).toFixed(2)})">
    <path d="M-11 0Q-5-8 12-1Q1 8-11 0Z" fill="${fill}"/>
    <path d="M-11 0Q-2 1 8-1" stroke="#FBF7EF" stroke-opacity=".68" stroke-width=".65" fill="none"/>
  </g>`;

const blossom = (x, y, r, fill, heart) =>
  `<g>${[0, 72, 144, 216, 288]
    .map((a) => {
      const rad = (a * Math.PI) / 180;
      return `<circle cx="${(x + Math.sin(rad) * r).toFixed(1)}" cy="${(y - Math.cos(rad) * r).toFixed(1)}" r="${r}" fill="${fill}"/>`;
    })
    .join('')}<circle cx="${x}" cy="${y}" r="${(r * 0.6).toFixed(1)}" fill="${heart}"/></g>`;

// A spray along the quadratic curve from start through control to end, with a pair of leaves at each step and
// blossoms at the given steps.
function spray(p, [sx, sy], [cx, cy], [ex, ey], blooms) {
  const steps = Math.min(9, Math.ceil(Math.hypot(ex - sx, ey - sy) / 17));
  let out = `<path d="M${sx} ${sy}Q${cx} ${cy} ${ex} ${ey}" fill="none" stroke="${p.stem}" stroke-width="1.6"/>`;
  for (let i = 1; i <= steps; i++) {
    const t = i / (steps + 1);
    const x = (1 - t) ** 2 * sx + 2 * (1 - t) * t * cx + t ** 2 * ex;
    const y = (1 - t) ** 2 * sy + 2 * (1 - t) * t * cy + t ** 2 * ey;
    const dx = 2 * (1 - t) * (cx - sx) + 2 * t * (ex - cx);
    const dy = 2 * (1 - t) * (cy - sy) + 2 * t * (ey - cy);
    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
    const size = 16 - t * 7;
    const r = (n) => Math.round(n * 10) / 10;
    out += leaf(
      r(x + 9 * Math.cos(((angle - 44) * Math.PI) / 180)),
      r(y + 9 * Math.sin(((angle - 44) * Math.PI) / 180)),
      Math.round(angle - 44),
      size,
      p.leaf[i % 2],
    );
    out += leaf(
      r(x + 9 * Math.cos(((angle + 44) * Math.PI) / 180)),
      r(y + 9 * Math.sin(((angle + 44) * Math.PI) / 180)),
      Math.round(angle + 44),
      size,
      p.leaf[(i + 1) % 2],
    );
    if (blooms.includes(i)) out += blossom(r(x), r(y), 6.2 - t * 2.2, p.bloom[i % 2], p.heart);
  }
  return out;
}

// Whether an occasion's card has a motif at the top, which moves its text down.
export const hasTopMotif = (category) =>
  ['Wedding', 'Baby shower', 'Graduation', 'Housewarming', 'Cununie'].includes(category);

// The artwork of one occasion card in a 330 by 220 box, sliced to the card's shape.
export function occasionArt(category) {
  const p = PALETTES[category] ?? PALETTES.Wedding;
  return `<svg viewBox="0 0 330 220" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${spray(p, [-6, 226], [10, 130], [58, 40], [2, 5, 8])}
    ${spray(p, [-8, 214], [40, 196], [86, 222], [4])}
    ${spray(p, [-6, -6], [20, 14], [30, 48], [5])}
    ${spray(p, [338, -6], [296, 60], [310, 150], [1, 4, 7])}
    ${spray(p, [338, 228], [306, 186], [270, 176], [3, 7])}
    ${MOTIFS[category] ?? ''}
  </svg>`;
}

// On phones the motif sits between smaller sprays so the occasion remains recognizable.
const thumbMotifs = {
  Birthday: '<g transform="translate(-175 12) scale(.85)">' + MOTIFS.Birthday + '</g>',
  Brunch: '<g transform="translate(-245 -139)">' + MOTIFS.Brunch + '</g>',
};

// The square artwork of an occasion's row on a phone: two crossing sprays with blossoms in a 100 by 100 box.
export function occasionThumb(category) {
  const p = PALETTES[category] ?? PALETTES.Wedding;
  return `<svg class="occasion-directory-thumb" viewBox="0 0 100 100" aria-hidden="true">
    ${spray(p, [5, 96], [0, 40], [45, 6], [2, 5])}
    ${spray(p, [98, 36], [95, 92], [22, 94], [2, 5])}
    ${thumbMotifs[category] ?? `<g transform="translate(-115 19)">${MOTIFS[category] ?? blossom(165, 30, 11, p.bloom[0], p.heart)}</g>`}
  </svg>`;
}

// The plural heading, tag and line of each occasion card, by language.
export const DIRECTORY_COPY = {
  en: {
    explore: 'Explore designs',
    cards: {
      Wedding: ['Weddings', 'Elegant', 'Formal & garden suites'],
      Birthday: ['Birthdays', 'For all ages', 'Milestones & celebrations'],
      'Baby shower': ['Baby showers', 'Sweet & gentle', 'Honor new arrivals'],
      Brunch: ['Brunches', 'Gathering', 'Morning feasts & socials'],
      Graduation: ['Graduations', 'Milestone', 'Honor achievements'],
      Housewarming: ['Housewarmings', 'New beginnings', 'Welcome loved ones'],
    },
  },
  ro: {
    explore: 'Vezi modelele',
    cards: {
      Wedding: ['Nunți', 'Elegant', 'Ceremonie și petrecere'],
      Birthday: ['Zile de naștere', 'Pentru orice vârstă', 'Aniversări și sărbători'],
      'Baby shower': ['Baby shower', 'Dulce și delicat', 'Pentru noul venit'],
      Brunch: ['Brunch', 'Întâlnire', 'Mic dejun cu cei dragi'],
      Graduation: ['Absolviri', 'Reușită', 'Celebrează reușitele'],
      Housewarming: ['Casă nouă', 'Început nou', 'Primește-i pe cei dragi'],
      Cununie: ['Cununie', 'Civilă', 'Ziua în care semnați'],
      Botez: ['Botez', 'Tradiție', 'Sărbătoarea celui mic'],
      Moț: ['Moț', 'Primul an', 'Tradiția primului an'],
    },
  },
};
