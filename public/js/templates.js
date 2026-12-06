// Template catalog and the invite renderer shared by the landing page and the editor.
import { normalizeLang } from './i18n.js';
import { RO_TEMPLATE_COPY } from './templates-ro.js';

const sparkle = (x, y, r, fill) =>
  `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${fill}"/>`;

const leaf = (x, y, rot, fill, rx = 8, ry = 3.6) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="${fill}"/>`;

const daisy = (x, y, petal, center) => {
  let petals = '';
  for (let a = 0; a < 360; a += 60) {
    petals += `<ellipse cx="${x}" cy="${y - 6}" rx="3.2" ry="6" transform="rotate(${a} ${x} ${y})" fill="${petal}"/>`;
  }
  return `<g>${petals}<circle cx="${x}" cy="${y}" r="3.4" fill="${center}"/></g>`;
};

const rose = (x, y, r, fill, line) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>` +
  `<path d="M${x - r * 0.55} ${y + r * 0.1}a${r * 0.55} ${r * 0.55} 0 1 1 ${r * 0.6} ${r * 0.5}" stroke="${line}" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
  `<path d="M${x - r * 0.2} ${y}a${r * 0.25} ${r * 0.25} 0 1 0 ${r * 0.3} -${r * 0.15}" stroke="${line}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;

// A stem from (x1, y1) to the tip (x2, y2) with buds along its top third.
const lavender = (x1, y1, x2, y2) => {
  const angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 90;
  let buds = '';
  for (let i = 0; i < 6; i++) {
    const t = 1 - i * 0.06;
    const side = i % 2 ? 2.4 : -2.4;
    buds += `<ellipse cx="${x1 + (x2 - x1) * t + side}" cy="${y1 + (y2 - y1) * t}" rx="2.6" ry="4.2" transform="rotate(${angle} ${x1 + (x2 - x1) * t + side} ${y1 + (y2 - y1) * t})" fill="${i % 2 ? '#9A86C4' : '#B3A2D6'}"/>`;
  }
  return `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#7F9A72" stroke-width="1.6"/>${buds}`;
};

const citrus = (x, y, r, rind, flesh) => {
  let segments = '';
  for (let a = 0; a < 180; a += 45) {
    segments += `<path d="M${x} ${y - r + 5}V${y + r - 5}" stroke="#FFF8E0" stroke-width="1.4" transform="rotate(${a} ${x} ${y})"/>`;
  }
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${rind}"/><circle cx="${x}" cy="${y}" r="${r - 3}" fill="#FFF8E0"/><circle cx="${x}" cy="${y}" r="${r - 5}" fill="${flesh}"/>${segments}`;
};

const key = (rot, fill, hole) => `
  <g transform="rotate(${rot} 100 60)">
    <rect x="97" y="88" width="6" height="44" rx="2" fill="${fill}"/>
    <rect x="103" y="116" width="9" height="4" rx="1" fill="${fill}"/><rect x="103" y="124" width="6" height="4" rx="1" fill="${fill}"/>
    <circle cx="100" cy="80" r="11" fill="${fill}"/><circle cx="100" cy="80" r="4" fill="${hole}"/>
  </g>`;

const coupe = (cx, y) => `
  <path d="M${cx - 14} ${y}H${cx + 14}Q${cx + 13} ${y + 13} ${cx} ${y + 14}Q${cx - 13} ${y + 13} ${cx - 14} ${y}Z" fill="#FFFDF8" fill-opacity=".18" stroke="#E6C278" stroke-width="1.5"/>
  <path d="M${cx - 12} ${y + 3.5}H${cx + 12}Q${cx + 11} ${y + 12} ${cx} ${y + 12.8}Q${cx - 11} ${y + 12} ${cx - 12} ${y + 3.5}Z" fill="#E8C06A" fill-opacity=".82"/>
  <path d="M${cx} ${y + 14}V${y + 27}M${cx - 9} ${y + 27}H${cx + 9}" stroke="#E6C278" stroke-width="1.6" stroke-linecap="round"/>`;

const flame = (x, y) => `
  <circle cx="${x}" cy="${y + 4}" r="11" fill="#F6D88C" opacity=".2"/>
  <path d="M${x} ${y - 6}Q${x + 4} ${y + 2} ${x} ${y + 7}Q${x - 4} ${y + 2} ${x} ${y - 6}Z" fill="#EBB253"/>
  <path d="M${x} ${y - 2}Q${x + 2} ${y + 3} ${x} ${y + 5.8}Q${x - 2} ${y + 3} ${x} ${y - 2}Z" fill="#FFF8DC"/>`;

const svg = (body) =>
  `<svg viewBox="0 0 200 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${body}</svg>`;

export const TEMPLATES = [
  {
    id: 'birthday',
    name: 'Balloon Bash',
    category: 'Birthday',
    style: 'playful',
    color: 'blush',
    tagline: 'Bright, bouncy, full of cake.',
    frame: 'blob',
    titleFont: 'display',
    colors: { bg: '#FCEDEA', ink: '#5A3A35', accent: '#A44E47', soft: '#F7DAD5' },
    defaults: {
      eyebrow: "You're invited to",
      title: 'Mia turns seven',
      hosts: 'Join Mia and her family',
      date: '2026-12-12',
      time: '14:00',
      venue: 'Willow Park Pavilion',
      address: '24 Willow Lane, Portland',
      message: 'Cake, games and a piñata. Bring your best party hat.',
      rsvp: 'RSVP to Ana by December 5',
    },
    art: svg(`
      <g stroke="#B9897F" stroke-width="1.4" fill="none">
        <path d="M60 87Q54 104 74 118"/><path d="M102 67Q97 92 100 114"/><path d="M142 82Q150 100 126 118"/>
      </g>
      <ellipse cx="60" cy="56" rx="21" ry="26" fill="#EC9C93"/><path d="M60 82l-4 5h8z" fill="#EC9C93"/>
      <ellipse cx="102" cy="38" rx="19" ry="24" fill="#F2C66D"/><path d="M102 62l-4 5h8z" fill="#F2C66D"/>
      <ellipse cx="142" cy="52" rx="20" ry="25" fill="#9FBF96"/><path d="M142 77l-4 5h8z" fill="#9FBF96"/>
      <ellipse cx="52" cy="46" rx="4.5" ry="8" transform="rotate(20 52 46)" fill="#fff" opacity=".5"/>
      <ellipse cx="95" cy="29" rx="4" ry="7" transform="rotate(20 95 29)" fill="#fff" opacity=".5"/>
      <ellipse cx="134" cy="42" rx="4" ry="7.5" transform="rotate(20 134 42)" fill="#fff" opacity=".5"/>
      <rect x="66" y="116" width="68" height="34" rx="6" fill="#FFF8F1" stroke="#E5C9BC" stroke-width="1.5"/>
      <path d="M66 128V124Q66 116 74 116H126Q134 116 134 124V128q-5 6-10 0q-5 6-10 0q-5 6-10 0q-5 6-10 0q-5 6-10 0q-5 6-10 0q-4 5-8 0Z" fill="#F3B8B0"/>
      <rect x="86" y="102" width="5" height="14" rx="2" fill="#9FBF96"/>
      <rect x="97.5" y="100" width="5" height="16" rx="2" fill="#EC9C93"/>
      <rect x="109" y="102" width="5" height="14" rx="2" fill="#F2C66D"/>
      <ellipse cx="88.5" cy="97" rx="2.4" ry="4" fill="#F2A65A"/>
      <ellipse cx="100" cy="95" rx="2.4" ry="4" fill="#F2A65A"/>
      <ellipse cx="111.5" cy="97" rx="2.4" ry="4" fill="#F2A65A"/>
      <circle cx="80" cy="140" r="2" fill="#9FBF96"/><circle cx="100" cy="138" r="2" fill="#F2C66D"/><circle cx="120" cy="140" r="2" fill="#EC9C93"/>
      ${sparkle(24, 30, 6, '#F2C66D')}${sparkle(176, 110, 5, '#EC9C93')}${sparkle(30, 120, 4, '#9FBF96')}${sparkle(176, 22, 4, '#F2C66D')}
    `),
  },
  {
    id: 'wedding',
    name: 'Sage Vows',
    category: 'Wedding',
    style: 'botanical',
    color: 'sage',
    tagline: 'Soft greenery and golden rings.',
    frame: 'arch',
    titleFont: 'serif',
    colors: { bg: '#F4F2E8', ink: '#3E4A39', accent: '#52704C', soft: '#E3EADB' },
    defaults: {
      eyebrow: 'Together with their families',
      title: 'Elena & Tomas',
      hosts: 'request the pleasure of your company',
      date: '2027-06-19',
      time: '16:30',
      venue: 'The Orchard House',
      address: '118 Cedar Hill Road, Hudson, NY',
      message: 'Ceremony in the garden, followed by dinner and dancing.',
      rsvp: 'Kindly reply by May 1',
    },
    art: svg(`
      <path d="M34 150Q54 108 42 58" stroke="#8FA886" stroke-width="2" fill="none"/>
      ${leaf(40, 132, -60, '#93AE87')}${leaf(52, 120, 30, '#A9C29D')}${leaf(44, 104, -50, '#93AE87')}
      ${leaf(56, 92, 40, '#A9C29D')}${leaf(44, 78, -70, '#93AE87')}${leaf(52, 64, 50, '#A9C29D')}
      <path d="M166 150Q146 108 158 58" stroke="#8FA886" stroke-width="2" fill="none"/>
      ${leaf(160, 132, 60, '#93AE87')}${leaf(148, 120, -30, '#A9C29D')}${leaf(156, 104, 50, '#93AE87')}
      ${leaf(144, 92, -40, '#A9C29D')}${leaf(156, 78, 70, '#93AE87')}${leaf(148, 64, -50, '#A9C29D')}
      <circle cx="87" cy="98" r="25" fill="none" stroke="#D4AE62" stroke-width="6"/>
      <circle cx="113" cy="98" r="25" fill="none" stroke="#C69C4E" stroke-width="6"/>
      <path d="M87 60l7 7-7 9-7-9z" fill="#FFFFFF" stroke="#C69C4E" stroke-width="1.5"/>
      ${sparkle(100, 36, 6, '#D4AE62')}${sparkle(72, 46, 3.5, '#C69C4E')}${sparkle(128, 50, 4, '#D4AE62')}
      ${daisy(40, 150, '#FFFFFF', '#E0B45C')}${daisy(160, 150, '#FFFFFF', '#E0B45C')}
    `),
  },
  {
    id: 'baby',
    name: 'Little Moon',
    category: 'Baby shower',
    style: 'playful',
    color: 'blue',
    tagline: 'Sleepy clouds and starlight.',
    frame: 'circle',
    titleFont: 'display',
    colors: { bg: '#EDF2F7', ink: '#36425C', accent: '#4F6993', soft: '#DCE5F0' },
    defaults: {
      eyebrow: 'Please join us for a baby shower',
      title: 'Oh baby, Noa!',
      hosts: 'honoring Sara and Jon',
      date: '2027-02-06',
      time: '11:00',
      venue: 'Hazel & Rye Café',
      address: '9 Juniper Street, Seattle',
      message: 'Brunch, tiny socks and sweet wishes for the little one.',
      rsvp: 'RSVP to Lena by January 25',
    },
    art: svg(`
      <circle cx="122" cy="62" r="34" fill="#F2D58A"/>
      <circle cx="139" cy="51" r="30" fill="#DCE5F0"/>
      <circle cx="112" cy="70" r="3" fill="#E5C16C"/><circle cx="104" cy="56" r="2" fill="#E5C16C"/>
      <path d="M68 18V44" stroke="#AFC0D8" stroke-width="1.2"/>${sparkle(68, 50, 7, '#F2D58A')}
      <path d="M48 18V30" stroke="#AFC0D8" stroke-width="1.2"/>${sparkle(48, 35, 5, '#FFFFFF')}
      <g fill="#FFFFFF">
        <circle cx="72" cy="114" r="18"/><circle cx="96" cy="104" r="23"/><circle cx="122" cy="114" r="17"/>
        <rect x="54" y="112" width="86" height="20" rx="10"/>
      </g>
      <circle cx="88" cy="114" r="1.8" fill="#36425C"/><circle cx="104" cy="114" r="1.8" fill="#36425C"/>
      <path d="M92 121q4 3 8 0" stroke="#36425C" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <circle cx="82" cy="120" r="3" fill="#F3C6C0" opacity=".8"/><circle cx="110" cy="120" r="3" fill="#F3C6C0" opacity=".8"/>
      ${sparkle(168, 104, 5, '#FFFFFF')}${sparkle(30, 90, 4, '#F2D58A')}${sparkle(160, 138, 3.5, '#F2D58A')}${sparkle(36, 140, 3, '#FFFFFF')}
    `),
  },
  {
    id: 'brunch',
    name: 'Garden Tea',
    category: 'Brunch',
    style: 'botanical',
    color: 'honey',
    tagline: 'Daisies, teapots, slow mornings.',
    frame: 'rect',
    titleFont: 'serif',
    colors: { bg: '#FBF4E2', ink: '#56432E', accent: '#8A5F18', soft: '#F4E7C6' },
    defaults: {
      eyebrow: 'Come for tea and cake',
      title: 'Spring garden brunch',
      hosts: 'hosted by Margot',
      date: '2027-04-17',
      time: '10:30',
      venue: "Margot's back garden",
      address: '41 Primrose Avenue, Bath',
      message: 'Scones, lemon cake and the first flowers of the year.',
      rsvp: 'Text Margot by April 10',
    },
    art: svg(`
      <path d="M150 74q6-8 0-16q-6-8 0-16" stroke="#D8B77A" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <path d="M162 76q6-8 0-16q-6-8 0-16" stroke="#D8B77A" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".6"/>
      <path d="M56 92Q32 98 44 120Q50 126 58 118" fill="none" stroke="#D8B77A" stroke-width="5" stroke-linecap="round"/>
      <path d="M128 98Q150 96 156 80L163 82Q158 110 132 118Z" fill="#FFFAF0" stroke="#D8B77A" stroke-width="2" stroke-linejoin="round"/>
      <ellipse cx="92" cy="106" rx="40" ry="32" fill="#FFFAF0" stroke="#D8B77A" stroke-width="2"/>
      <path d="M68 80Q92 62 116 80Z" fill="#E8A9A0" stroke="#D8B77A" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="92" cy="68" r="5" fill="#E8A9A0" stroke="#D8B77A" stroke-width="2"/>
      <path d="M54 108Q92 122 130 108" stroke="#9FBF96" stroke-width="4" fill="none"/>
      ${daisy(80, 96, '#FFFFFF', '#F2C66D')}${daisy(104, 94, '#F3B8B0', '#F2C66D')}
      <ellipse cx="92" cy="140" rx="54" ry="5" fill="#E9D7A9" opacity=".7"/>
      ${daisy(28, 36, '#FFFFFF', '#F2C66D')}${daisy(176, 130, '#FFFFFF', '#F2C66D')}${daisy(24, 136, '#F3B8B0', '#F2C66D')}
      ${leaf(38, 46, 40, '#9FBF96')}${leaf(166, 140, -30, '#9FBF96')}
      ${sparkle(176, 30, 4, '#E0B45C')}
    `),
  },
  {
    id: 'graduation',
    name: 'Gold Tassel',
    category: 'Graduation',
    style: 'elegant',
    color: 'dark',
    tagline: 'Evergreen, cream and a touch of gold.',
    frame: 'rect',
    titleFont: 'display',
    dark: true,
    colors: { bg: '#2F3D35', ink: '#F6EFE0', accent: '#E2C27A', soft: '#3B4B41' },
    defaults: {
      eyebrow: 'Celebrate the class of 2027',
      title: "Leo's graduation party",
      hosts: 'with the Okafor family',
      date: '2027-06-05',
      time: '18:00',
      venue: 'The Okafor home',
      address: '77 Maple Court, Austin, TX',
      message: 'Dinner, speeches and a slideshow you will not want to miss.',
      rsvp: 'RSVP to Grace by May 28',
    },
    art: svg(`
      <path d="M66 74V100Q100 118 134 100V74L100 88Z" fill="#1E2822"/>
      <path d="M100 38L166 62L100 86L34 62Z" fill="#26332C" stroke="#E2C27A" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="100" cy="62" r="3.5" fill="#E2C27A"/>
      <path d="M100 62Q128 68 146 72V104" stroke="#E2C27A" stroke-width="2" fill="none"/>
      <path d="M142 102h8l2 18h-12z" fill="#E2C27A"/>
      <rect x="44" y="122" width="88" height="16" rx="8" fill="#F6EFE0"/>
      <circle cx="132" cy="130" r="8" fill="#E9E0CC"/>
      <rect x="82" y="119" width="8" height="22" fill="#D98E88"/>
      ${sparkle(30, 30, 6, '#E2C27A')}${sparkle(172, 28, 4, '#F6EFE0')}${sparkle(170, 136, 5, '#E2C27A')}${sparkle(26, 104, 3.5, '#F6EFE0')}
      <circle cx="52" cy="40" r="2" fill="#D98E88"/><circle cx="158" cy="100" r="2" fill="#9FBF96"/><circle cx="40" cy="80" r="2" fill="#E2C27A"/>
    `),
  },
  {
    id: 'housewarming',
    name: 'Home Sweet',
    category: 'Housewarming',
    style: 'cozy',
    color: 'terracotta',
    tagline: 'Terracotta roof, warm windows.',
    frame: 'arch',
    titleFont: 'display',
    colors: { bg: '#F7EBDF', ink: '#573A2A', accent: '#95532F', soft: '#EFDACA' },
    defaults: {
      eyebrow: 'We finally have a porch',
      title: 'Come warm our new home',
      hosts: 'love, Priya and Sam',
      date: '2026-11-21',
      time: '19:00',
      venue: 'Our new place',
      address: '3 Birch Row, Apt 2, Denver',
      message: 'Snacks, drinks and a grand tour of all four rooms.',
      rsvp: 'Let us know by November 14',
    },
    art: svg(`
      <circle cx="130" cy="34" r="5" fill="#FFFFFF" opacity=".8"/><circle cx="138" cy="24" r="7" fill="#FFFFFF" opacity=".7"/>
      <rect x="124" y="44" width="12" height="24" rx="2" fill="#A9654A"/>
      <rect x="60" y="74" width="80" height="66" rx="4" fill="#FBF3EA" stroke="#C99577" stroke-width="2"/>
      <path d="M50 80L100 38L150 80Z" fill="#C27A55" stroke="#C27A55" stroke-width="6" stroke-linejoin="round"/>
      <path d="M100 58c-3-4-9-2-9 2.5c0 4 9 9 9 9s9-5 9-9c0-4.5-6-6.5-9-2.5z" fill="#F3C6C0"/>
      <rect x="68" y="88" width="18" height="18" rx="2" fill="#F2D58A" stroke="#C99577" stroke-width="1.5"/>
      <rect x="114" y="88" width="18" height="18" rx="2" fill="#F2D58A" stroke="#C99577" stroke-width="1.5"/>
      <path d="M77 88V106M68 97H86M123 88V106M114 97H132" stroke="#C99577" stroke-width="1.2"/>
      <path d="M90 140V114Q100 104 110 114V140Z" fill="#9FBF96"/>
      <circle cx="105" cy="126" r="1.8" fill="#FBF3EA"/>
      <path d="M150 128h20l-3 14h-14z" fill="#C27A55"/>
      ${leaf(156, 120, -60, '#93AE87')}${leaf(164, 118, 60, '#A9C29D')}${leaf(160, 110, 0, '#93AE87')}
      <path d="M20 142H180" stroke="#C99577" stroke-width="2" stroke-linecap="round"/>
      ${daisy(36, 134, '#FFFFFF', '#F2C66D')}${sparkle(34, 40, 5, '#F2D58A')}${sparkle(172, 60, 4, '#FFFFFF')}
    `),
  },
  {
    id: 'sprinkle-cake',
    name: 'Sprinkle Cake',
    category: 'Birthday',
    style: 'playful',
    color: 'sage',
    tagline: 'Three tiers and a mint plate.',
    frame: 'rect',
    titleFont: 'display',
    colors: { bg: '#E9F3EE', ink: '#2F4A41', accent: '#356B59', soft: '#D3E8DE' },
    defaults: {
      title: 'Theo is turning 30',
      hosts: 'drinks are on Theo',
      date: '2027-03-13',
      time: '20:00',
      venue: 'The Copper Room',
      address: '210 King Street, Toronto',
      rsvp: 'RSVP to Theo by March 6',
    },
    art: svg(`
      <ellipse cx="100" cy="144" rx="58" ry="6" fill="#BFD9CD"/>
      <rect x="56" y="112" width="88" height="30" rx="6" fill="#FFFFFF" stroke="#E9C7C3" stroke-width="1.5"/>
      <rect x="66" y="86" width="68" height="28" rx="6" fill="#F6C9C4"/>
      <path d="M66 92Q66 86 72 86H128Q134 86 134 92V95q-4 7-8 0q-4 9-9 0q-4 6-8 0q-4 9-9 0q-4 6-8 0q-4 9-9 0q-4 6-8 0q-4 7-9 0Z" fill="#FFFFFF"/>
      <rect x="76" y="62" width="48" height="26" rx="6" fill="#FFFFFF" stroke="#E9C7C3" stroke-width="1.5"/>
      <rect x="97" y="42" width="6" height="20" rx="2" fill="#F2C66D"/><ellipse cx="100" cy="37" rx="3" ry="5" fill="#F2A65A"/>
      <g>
        <rect x="68" y="122" width="7" height="2.4" rx="1.2" transform="rotate(30 71 123)" fill="#356B59"/>
        <rect x="88" y="130" width="7" height="2.4" rx="1.2" transform="rotate(-20 91 131)" fill="#EC9C93"/>
        <rect x="108" y="121" width="7" height="2.4" rx="1.2" transform="rotate(50 111 122)" fill="#F2C66D"/>
        <rect x="126" y="131" width="7" height="2.4" rx="1.2" transform="rotate(-40 129 132)" fill="#7F9CC4"/>
        <rect x="86" y="72" width="7" height="2.4" rx="1.2" transform="rotate(-30 89 73)" fill="#EC9C93"/>
        <rect x="106" y="76" width="7" height="2.4" rx="1.2" transform="rotate(40 109 77)" fill="#356B59"/>
        <rect x="80" y="104" width="7" height="2.4" rx="1.2" transform="rotate(20 83 105)" fill="#FFFFFF"/>
        <rect x="112" y="102" width="7" height="2.4" rx="1.2" transform="rotate(-30 115 103)" fill="#F2C66D"/>
      </g>
      ${sparkle(30, 40, 6, '#F2C66D')}${sparkle(170, 60, 5, '#EC9C93')}${sparkle(160, 24, 3.5, '#356B59')}${sparkle(34, 116, 4, '#7F9CC4')}
    `),
  },
  {
    id: 'party-hats',
    name: 'Party Hats',
    category: 'Birthday',
    style: 'playful',
    color: 'lilac',
    tagline: 'Pompoms, streamers, confetti.',
    frame: 'blob',
    titleFont: 'display',
    colors: { bg: '#F2EDF8', ink: '#45385E', accent: '#5F4890', soft: '#E1D8F0' },
    defaults: {
      eyebrow: 'Hats on, it is party time',
      title: "Lily's big 5",
      hosts: 'with love from Mom and Dad',
      date: '2027-01-23',
      time: '15:00',
      venue: 'Jump Street Play Center',
      address: '58 Oak Boulevard, Chicago',
      message: 'Bouncy castle, pizza and plenty of cupcakes.',
      rsvp: 'RSVP to Kate by January 16',
    },
    art: svg(`
      <path d="M14 34q14-14 28 0t28 0t28 0" stroke="#5F4890" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M110 26q14-14 28 0t28 0t28 0" stroke="#EC9C93" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M66 136L90 52L114 136Z" fill="#F3B8B0"/>
      <path d="M83 78H97M78 100H102M73 122H107" stroke="#FFFFFF" stroke-width="5" opacity=".85"/>
      <circle cx="90" cy="50" r="8" fill="#F2C66D"/>
      <g transform="rotate(18 140 132)">
        <path d="M124 136L140 76L156 136Z" fill="#9FBF96"/>
        <path d="M134 96H146M130 114H150" stroke="#FFFFFF" stroke-width="4" opacity=".85"/>
        <circle cx="140" cy="74" r="6" fill="#EC9C93"/>
      </g>
      <circle cx="40" cy="80" r="3" fill="#F2C66D"/><circle cx="160" cy="58" r="2.5" fill="#5F4890"/><circle cx="34" cy="128" r="2.5" fill="#EC9C93"/>
      <rect x="46" y="104" width="6" height="2.4" rx="1.2" transform="rotate(40 49 105)" fill="#9FBF96"/>
      <rect x="170" y="100" width="6" height="2.4" rx="1.2" transform="rotate(-30 173 101)" fill="#F2C66D"/>
      ${sparkle(56, 64, 5, '#5F4890')}${sparkle(172, 130, 5, '#F2C66D')}${sparkle(122, 54, 3.5, '#EC9C93')}
    `),
  },
  {
    id: 'gift-wrapped',
    name: 'Gift Wrapped',
    category: 'Birthday',
    style: 'playful',
    color: 'terracotta',
    tagline: 'A pile of presents and bows.',
    frame: 'circle',
    titleFont: 'serif',
    colors: { bg: '#FDF1E6', ink: '#5B3A28', accent: '#9A4F2E', soft: '#F6DCC8' },
    defaults: {
      eyebrow: 'Shh, it is a surprise',
      title: "Sam's surprise party",
      hosts: 'please keep it quiet',
      date: '2027-05-08',
      time: '19:30',
      venue: 'Rosie and Ben’s place',
      address: '15 Harbor View, San Diego',
      message: 'Arrive by 7:15 so we can all shout surprise together.',
      rsvp: 'Text Rosie by May 1',
    },
    art: svg(`
      <rect x="56" y="92" width="64" height="48" rx="4" fill="#C9785A"/>
      <rect x="52" y="82" width="72" height="14" rx="3" fill="#D98D6E"/>
      <rect x="84" y="82" width="8" height="58" fill="#F2D58A"/>
      <ellipse cx="80" cy="76" rx="11" ry="6" transform="rotate(-25 80 76)" fill="none" stroke="#F2D58A" stroke-width="4"/>
      <ellipse cx="96" cy="76" rx="11" ry="6" transform="rotate(25 96 76)" fill="none" stroke="#F2D58A" stroke-width="4"/>
      <rect x="120" y="110" width="40" height="30" rx="3" fill="#9FBF96"/>
      <rect x="117" y="103" width="46" height="10" rx="2" fill="#B5D0AC"/>
      <rect x="137" y="103" width="6" height="37" fill="#F3B8B0"/>
      <ellipse cx="134" cy="99" rx="7" ry="4" transform="rotate(-25 134 99)" fill="none" stroke="#F3B8B0" stroke-width="3"/>
      <ellipse cx="146" cy="99" rx="7" ry="4" transform="rotate(25 146 99)" fill="none" stroke="#F3B8B0" stroke-width="3"/>
      <rect x="28" y="120" width="28" height="20" rx="3" fill="#F3B8B0"/>
      <rect x="39" y="120" width="5" height="20" fill="#FFFFFF" opacity=".8"/>
      <path d="M20 140H180" stroke="#E3C1A8" stroke-width="2" stroke-linecap="round"/>
      ${sparkle(140, 60, 6, '#F2C66D')}${sparkle(40, 70, 5, '#C9785A')}${sparkle(166, 84, 3.5, '#9FBF96')}${sparkle(104, 40, 4, '#F2C66D')}
    `),
  },
  {
    id: 'blush-roses',
    name: 'Blush Roses',
    category: 'Wedding',
    style: 'botanical',
    color: 'blush',
    tagline: 'A bouquet of garden roses.',
    frame: 'arch',
    titleFont: 'serif',
    colors: { bg: '#FBF0EF', ink: '#5A3A3C', accent: '#97505A', soft: '#F4DADB' },
    defaults: {
      title: 'Ines & David',
      date: '2027-09-11',
      time: '15:00',
      venue: 'Villa Rosa',
      address: 'Via dei Fiori 12, Florence',
      rsvp: 'Kindly reply by July 31',
    },
    art: svg(`
      ${leaf(56, 110, -30, '#93AE87')}${leaf(144, 112, 30, '#93AE87')}${leaf(60, 78, -60, '#A9C29D')}${leaf(142, 80, 60, '#A9C29D')}
      ${leaf(84, 126, 70, '#93AE87')}${leaf(118, 128, -70, '#A9C29D')}
      ${rose(72, 96, 16, '#F2C3C2', '#C98589')}${rose(128, 98, 17, '#F2C3C2', '#C98589')}
      ${rose(100, 80, 22, '#E8A3A6', '#B86A70')}${rose(98, 114, 13, '#E8A3A6', '#B86A70')}
      <circle cx="56" cy="64" r="3" fill="#FFFFFF"/><circle cx="148" cy="62" r="3" fill="#FFFFFF"/><circle cx="64" cy="132" r="2.5" fill="#FFFFFF"/>
      ${sparkle(100, 38, 5, '#D4AE62')}${sparkle(36, 92, 3.5, '#D4AE62')}${sparkle(166, 94, 3.5, '#D4AE62')}
    `),
  },
  {
    id: 'midnight-garden',
    name: 'Midnight Garden',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Navy sky, gold moon, white blooms.',
    frame: 'circle',
    titleFont: 'serif',
    dark: true,
    colors: { bg: '#26304A', ink: '#F3EEE2', accent: '#D9B96B', soft: '#323E5C' },
    defaults: {
      title: 'Amara & Kofi',
      hosts: 'invite you to dance under the stars',
      date: '2027-08-21',
      time: '19:00',
      venue: 'Starlight Conservatory',
      address: '400 Garden Way, Atlanta',
      message: 'An evening ceremony, dinner by candlelight and dancing until late.',
      rsvp: 'Kindly reply by July 10',
    },
    art: svg(`
      <circle cx="130" cy="54" r="22" fill="#E9D49A"/><circle cx="141" cy="47" r="19" fill="#323E5C"/>
      ${sparkle(60, 36, 5, '#E9D49A')}${sparkle(90, 24, 3, '#FFFFFF')}${sparkle(162, 88, 4, '#FFFFFF')}${sparkle(40, 72, 3, '#FFFFFF')}${sparkle(100, 56, 2.5, '#E9D49A')}
      <path d="M60 160Q66 124 52 96M100 160Q102 120 96 92M140 160Q136 126 150 100" stroke="#6E8F7A" stroke-width="2" fill="none"/>
      ${leaf(58, 124, -60, '#5E7D6A')}${leaf(52, 110, 30, '#6E8F7A')}${leaf(102, 126, 60, '#5E7D6A')}${leaf(94, 110, -40, '#6E8F7A')}
      ${leaf(140, 130, 50, '#5E7D6A')}${leaf(146, 114, -30, '#6E8F7A')}
      ${daisy(52, 94, '#FFFFFF', '#D9B96B')}${daisy(96, 90, '#FFFFFF', '#D9B96B')}${daisy(150, 98, '#FFFFFF', '#D9B96B')}
    `),
  },
  {
    id: 'lavender-fields',
    name: 'Lavender Fields',
    category: 'Wedding',
    style: 'botanical',
    color: 'lilac',
    tagline: 'A tied bundle of lavender.',
    frame: 'rect',
    titleFont: 'serif',
    colors: { bg: '#F3F0F8', ink: '#433C57', accent: '#5E4F88', soft: '#E3DDF0' },
    defaults: {
      title: 'June & Marco',
      hosts: 'are getting married',
      date: '2027-07-03',
      time: '17:00',
      venue: 'Les Champs Farm',
      address: 'Route de Sault, Provence',
      message: 'An outdoor ceremony among the lavender, then dinner at long tables.',
      rsvp: 'Please reply by May 15',
    },
    art: svg(`
      ${lavender(100, 140, 62, 40)}${lavender(100, 140, 80, 30)}${lavender(100, 140, 100, 24)}${lavender(100, 140, 120, 30)}${lavender(100, 140, 138, 40)}
      ${lavender(100, 140, 72, 52)}${lavender(100, 140, 128, 52)}
      <ellipse cx="90" cy="116" rx="11" ry="6" transform="rotate(-20 90 116)" fill="none" stroke="#E8A9A0" stroke-width="3.5"/>
      <ellipse cx="110" cy="116" rx="11" ry="6" transform="rotate(20 110 116)" fill="none" stroke="#E8A9A0" stroke-width="3.5"/>
      <path d="M98 119L88 140M102 119L112 140" stroke="#E8A9A0" stroke-width="3.5" stroke-linecap="round"/>
      ${sparkle(36, 40, 5, '#D4AE62')}${sparkle(168, 60, 4, '#D4AE62')}${sparkle(40, 120, 3.5, '#9A86C4')}${sparkle(164, 128, 3.5, '#9A86C4')}
    `),
  },
  {
    id: 'candlelight-vows',
    name: 'Candlelight Vows',
    category: 'Wedding',
    style: 'elegant',
    color: 'ivory',
    tagline: 'Ivory tapers, warm brass and greenery.',
    frame: 'arch',
    titleFont: 'serif',
    colors: { bg: '#FAF7F1', ink: '#2C2A27', accent: '#6E5835', soft: '#EFE8DA' },
    defaults: {
      eyebrow: 'Together with their families',
      title: 'Clara & Julian',
      hosts: 'invite you to an evening wedding',
      date: '2027-10-16',
      time: '18:00',
      venue: 'The Conservatory Hall',
      address: '88 Elm Street, Boston',
      message: 'Black tie optional. Cocktails, dinner and dancing to follow.',
      rsvp: 'Kindly reply by September 1',
    },
    art: svg(`
      <path d="M40 156V70Q40 18 100 18Q160 18 160 70V156" fill="none" stroke="#D5C49E" stroke-width="1.5" opacity=".75"/>
      <circle cx="84" cy="40" r="18" fill="#F6DF9C" opacity=".35"/>
      <circle cx="118" cy="54" r="16" fill="#F6DF9C" opacity=".35"/>
      <path d="M84 30Q89 39 84 45Q79 39 84 30Z" fill="#E8A94B"/>
      <path d="M84 35Q86.5 40 84 43.5Q81.5 40 84 35Z" fill="#FFF7D6"/>
      <path d="M118 44Q123 53 118 59Q113 53 118 44Z" fill="#E8A94B"/>
      <path d="M118 49Q120.5 54 118 57.5Q115.5 54 118 49Z" fill="#FFF7D6"/>
      <rect x="78.5" y="47" width="11" height="70" rx="2.5" fill="#FFFDF8" stroke="#DDD1BC" stroke-width="1.2"/>
      <rect x="112.5" y="61" width="11" height="56" rx="2.5" fill="#FFFDF8" stroke="#DDD1BC" stroke-width="1.2"/>
      <path d="M73 117H95Q93 123 84 123Q75 123 73 117Z" fill="#C9A55A"/>
      <rect x="82" y="122" width="4" height="16" fill="#B89246"/>
      <ellipse cx="84" cy="139" rx="14" ry="4" fill="#C9A55A"/>
      <path d="M107 117H129Q127 123 118 123Q109 123 107 117Z" fill="#C9A55A"/>
      <rect x="116" y="122" width="4" height="16" fill="#B89246"/>
      <ellipse cx="118" cy="139" rx="14" ry="4" fill="#C9A55A"/>
      <path d="M54 144Q78 136 102 142Q126 136 148 144" stroke="#7E9676" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${leaf(62, 138, -28, '#8EA786', 7.5, 3)}${leaf(74, 144, 20, '#A7BC9E', 7, 2.8)}
      ${leaf(138, 138, 28, '#8EA786', 7.5, 3)}${leaf(126, 144, -20, '#A7BC9E', 7, 2.8)}
      ${leaf(100, 145, -10, '#8EA786', 6.5, 2.8)}
      ${sparkle(56, 52, 4.5, '#CFA85A')}${sparkle(144, 46, 5, '#CFA85A')}${sparkle(102, 26, 3.5, '#CFA85A')}
    `),
  },
  {
    id: 'ceremony-arch',
    name: 'Ceremony Arch',
    category: 'Wedding',
    style: 'botanical',
    color: 'ivory',
    tagline: 'A draped floral arch for the vows.',
    frame: 'rect',
    titleFont: 'serif',
    colors: { bg: '#FBF7F2', ink: '#3F3833', accent: '#7B5249', soft: '#F0E6DC' },
    defaults: {
      eyebrow: 'The honor of your presence',
      title: 'Nadia & Lucas',
      hosts: 'as they exchange their vows',
      date: '2027-05-22',
      time: '16:00',
      venue: 'Cedar Brook Chapel',
      address: '412 Meadow Lane, Napa',
      message: 'Garden ceremony under the arch, followed by cocktails on the lawn.',
      rsvp: 'Kindly reply by April 10',
    },
    art: svg(`
      <path d="M56 142L84 120H116L144 142Z" fill="#E7D8C9" opacity=".65"/>
      <path d="M64 138V74Q64 36 100 36Q136 36 136 74V138" fill="none" stroke="#C5A374" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M70 138V76Q70 43 100 43Q130 43 130 76V138" fill="none" stroke="#D9BE96" stroke-width="1.5"/>
      <path d="M64 72Q85 52 108 42Q125 40 134 64Q113 56 93 61Q76 66 68 128Q58 106 64 72Z" fill="#FFFDF9" opacity=".92"/>
      <path d="M134 66Q143 98 134 130Q129 104 127 74Z" fill="#FFFDF9" opacity=".82"/>
      ${leaf(58, 56, -45, '#88A482', 8, 3.4)}${leaf(74, 41, -18, '#9FB897', 8, 3.4)}${leaf(90, 38, 18, '#88A482', 7, 3)}
      ${leaf(55, 72, -70, '#9FB897', 7, 3)}${leaf(136, 61, 42, '#88A482', 7.5, 3.2)}${leaf(143, 76, 68, '#9FB897', 7, 3)}
      ${rose(70, 51, 10.5, '#EBB5B0', '#BD7772')}${rose(83, 44, 7.5, '#F9EFE4', '#C9B09A')}${rose(62, 64, 7.2, '#F4D1CB', '#C68983')}
      ${rose(136, 70, 9.2, '#EBB5B0', '#BD7772')}${rose(129, 59, 6.8, '#F9EFE4', '#C9B09A')}
      <circle cx="94" cy="130" r="2" fill="#EBB5B0"/><circle cx="107" cy="134" r="1.8" fill="#F4D1CB"/><circle cx="88" cy="136" r="1.6" fill="#FFFDF9"/>
      ${sparkle(36, 52, 4.2, '#D4AE62')}${sparkle(164, 48, 4.2, '#D4AE62')}${sparkle(100, 82, 3.8, '#D4AE62')}
    `),
  },
  {
    id: 'tiered-cake',
    name: 'Tiered Cake',
    category: 'Wedding',
    style: 'elegant',
    color: 'blush',
    tagline: 'Three frosted tiers, roses and a gold heart.',
    frame: 'circle',
    titleFont: 'serif',
    colors: { bg: '#FCF6F2', ink: '#4C3532', accent: '#8C4C52', soft: '#F5E4DC' },
    defaults: {
      eyebrow: 'Celebrate the marriage of',
      title: 'Hannah & Theo',
      hosts: 'dinner, cake and dancing',
      date: '2027-07-17',
      time: '17:30',
      venue: 'Glasshouse Pavilion',
      address: '19 Harbor Road, Newport',
      message: 'Raise a glass with us after the ceremony for dinner and late-night cake.',
      rsvp: 'RSVP by June 1',
    },
    art: svg(`
      <rect x="64" y="132" width="72" height="5" rx="2.5" fill="#CFA963"/>
      <path d="M92 137H108L104 148H96Z" fill="#BE964E"/>
      <ellipse cx="100" cy="149" rx="20" ry="3.5" fill="#CFA963"/>
      <rect x="64" y="102" width="72" height="30" rx="4" fill="#FFFDF9" stroke="#E6D5C8" stroke-width="1.4"/>
      <rect x="74" y="75" width="52" height="27" rx="4" fill="#FFFDF9" stroke="#E6D5C8" stroke-width="1.4"/>
      <rect x="84" y="51" width="32" height="24" rx="4" fill="#FFFDF9" stroke="#E6D5C8" stroke-width="1.4"/>
      <path d="M64 110q6 5 12 0q6 5 12 0q6 5 12 0q6 5 12 0q6 5 12 0q6 5 12 0" fill="none" stroke="#E8C6C0" stroke-width="1.5"/>
      <path d="M74 83q6.5 4.5 13 0q6.5 4.5 13 0q6.5 4.5 13 0q6.5 4.5 13 0" fill="none" stroke="#E8C6C0" stroke-width="1.5"/>
      <path d="M100 32c-2.6-4-8-2.2-8 2 0 4 8 9 8 9s8-5 8-9c0-4.2-5.4-6-8-2z" fill="none" stroke="#CFA963" stroke-width="2.2"/>
      <path d="M100 43V51" stroke="#CFA963" stroke-width="1.8"/>
      ${leaf(82, 74, -35, '#8EA986', 6.5, 2.8)}${leaf(118, 99, 32, '#8EA986', 7, 3)}${leaf(74, 124, -22, '#A5BE9E', 7, 3)}
      ${rose(88, 75, 7, '#E8A6AA', '#B86B72')}${rose(112, 102, 8.5, '#F2C0C2', '#C47D83')}${rose(122, 106, 6, '#E8A6AA', '#B86B72')}
      ${rose(82, 126, 7.5, '#F2C0C2', '#C47D83')}${rose(72, 129, 5.5, '#E8A6AA', '#B86B72')}
      ${sparkle(48, 48, 5, '#D4AE62')}${sparkle(154, 52, 4.5, '#D4AE62')}${sparkle(146, 114, 3.5, '#E8A6AA')}${sparkle(50, 108, 3.5, '#D4AE62')}
    `),
  },
  {
    id: 'olive-terracotta',
    name: 'Olive & Terracotta',
    category: 'Wedding',
    style: 'botanical',
    color: 'terracotta',
    tagline: 'Sunlit hills, terracotta arch and olive sprigs.',
    frame: 'blob',
    titleFont: 'serif',
    colors: { bg: '#FBF4EC', ink: '#4A3227', accent: '#994A31', soft: '#F2DFCD' },
    defaults: {
      eyebrow: 'Save the date',
      title: 'Sofia & Matteo',
      hosts: 'are getting married in Tuscany',
      date: '2027-09-24',
      time: '',
      venue: 'Tenuta del Sole',
      address: 'Via delle Olive 9, Siena',
      message: 'Formal invitation and travel details to follow. We cannot wait to celebrate.',
      rsvp: 'Formal invite to follow',
    },
    art: svg(`
      <path d="M56 156V76Q56 32 100 32Q144 32 144 76V156Z" fill="#DF9A7A" opacity=".32"/>
      <path d="M68 156V80Q68 44 100 44Q132 44 132 80V156Z" fill="#FFF7EE"/>
      <circle cx="100" cy="84" r="19" fill="#E8B66F" opacity=".88"/>
      <path d="M68 128Q88 114 108 124Q122 116 132 124V156H68Z" fill="#D28666" opacity=".55"/>
      <path d="M68 138Q96 126 132 140V156H68Z" fill="#B86B4D" opacity=".5"/>
      <path d="M36 142Q54 104 48 56" stroke="#6E8565" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${leaf(44, 124, -55, '#7E9774', 8.5, 3.2)}${leaf(54, 110, 32, '#95AD8A', 8, 3)}${leaf(46, 94, -48, '#7E9774', 8.5, 3.2)}
      ${leaf(56, 80, 38, '#95AD8A', 8, 3)}${leaf(48, 64, -58, '#7E9774', 7.5, 3)}
      <circle cx="54" cy="96" r="3.4" fill="#5D6F4B"/><circle cx="44" cy="112" r="3.2" fill="#5D6F4B"/>
      <path d="M164 142Q146 104 152 56" stroke="#6E8565" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${leaf(156, 124, 55, '#7E9774', 8.5, 3.2)}${leaf(146, 110, -32, '#95AD8A', 8, 3)}${leaf(154, 94, 48, '#7E9774', 8.5, 3.2)}
      ${leaf(144, 80, -38, '#95AD8A', 8, 3)}${leaf(152, 64, 58, '#7E9774', 7.5, 3)}
      <circle cx="146" cy="96" r="3.4" fill="#5D6F4B"/><circle cx="156" cy="112" r="3.2" fill="#5D6F4B"/>
      ${sparkle(100, 22, 4.5, '#C9894C')}${sparkle(32, 40, 3.5, '#D49B54')}${sparkle(168, 42, 3.5, '#D49B54')}
    `),
  },
  {
    id: 'velvet-toast',
    name: 'Velvet Toast',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Deep burgundy velvet and a champagne tower.',
    frame: 'arch',
    titleFont: 'serif',
    dark: true,
    colors: { bg: '#3B222A', ink: '#F8F1E7', accent: '#E6C278', soft: '#4C2E38' },
    defaults: {
      eyebrow: 'Together with their families',
      title: 'Maya & Daniel',
      hosts: 'invite you to toast and dance',
      date: '2027-11-13',
      time: '19:00',
      venue: 'The Grand Ballroom',
      address: '210 Mercer Street, New York',
      message: 'Evening ceremony, champagne tower and late-night dancing.',
      rsvp: 'Kindly reply by October 1',
    },
    art: svg(`
      <path d="M40 156V70Q40 18 100 18Q160 18 160 70V156" fill="none" stroke="#E6C278" stroke-width="1.2" opacity=".45"/>
      ${coupe(100, 44)}
      ${coupe(85, 75)}${coupe(115, 75)}
      ${coupe(70, 106)}${coupe(100, 106)}${coupe(130, 106)}
      <path d="M52 136H148" stroke="#E6C278" stroke-width="1.4" opacity=".5" stroke-linecap="round"/>
      <circle cx="96" cy="34" r="2.2" fill="#F2D48E" opacity=".9"/>
      <circle cx="105" cy="27" r="1.8" fill="#F2D48E" opacity=".75"/>
      <circle cx="101" cy="38" r="1.5" fill="#FFF8E6" opacity=".85"/>
      ${sparkle(56, 46, 5, '#E6C278')}${sparkle(144, 52, 4.5, '#E6C278')}${sparkle(136, 28, 3, '#F8F1E7')}${sparkle(60, 88, 3.2, '#F8F1E7')}
    `),
  },
  {
    id: 'emerald-candelabra',
    name: 'Emerald Candelabra',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Forest velvet and a glowing brass candelabra.',
    frame: 'arch',
    titleFont: 'serif',
    dark: true,
    colors: { bg: '#1E312B', ink: '#F6F1E6', accent: '#E4C178', soft: '#284038' },
    defaults: {
      eyebrow: 'Together with their families',
      title: 'Sienna & Julian',
      hosts: 'invite you to a candlelit wedding',
      date: '2027-12-04',
      time: '18:30',
      venue: 'The Glass Conservatory',
      address: '140 Park Avenue, Chicago',
      message: 'Black tie optional. Ceremony at dusk, dinner and dancing to follow.',
      rsvp: 'Kindly reply by October 20',
    },
    art: svg(`
      <path d="M40 156V70Q40 18 100 18Q160 18 160 70V156" fill="none" stroke="#E4C178" stroke-width="1.2" opacity=".45"/>
      ${flame(100, 34)}${flame(66, 48)}${flame(134, 48)}
      <rect x="96.5" y="42" width="7" height="46" rx="1.8" fill="#FAF4E6"/>
      <rect x="62.5" y="56" width="7" height="36" rx="1.8" fill="#FAF4E6"/>
      <rect x="130.5" y="56" width="7" height="36" rx="1.8" fill="#FAF4E6"/>
      <path d="M58 92H74Q72 97 66 97Q60 97 58 92Z" fill="#E4C178"/>
      <path d="M92 88H108Q106 93 100 93Q94 93 92 88Z" fill="#E4C178"/>
      <path d="M126 92H142Q140 97 134 97Q128 97 126 92Z" fill="#E4C178"/>
      <path d="M66 96Q66 116 100 116Q134 116 134 96" fill="none" stroke="#D9B467" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M100 93V138" stroke="#E4C178" stroke-width="3" stroke-linecap="round"/>
      <circle cx="100" cy="116" r="4.5" fill="#E4C178"/>
      <path d="M82 140Q100 132 118 140Z" fill="#D9B467"/>
      <rect x="78" y="139" width="44" height="3.5" rx="1.5" fill="#E4C178"/>
      ${sparkle(52, 34, 4.2, '#E4C178')}${sparkle(148, 36, 4.5, '#E4C178')}${sparkle(54, 120, 3, '#F6F1E6')}${sparkle(146, 122, 3.2, '#E4C178')}
    `),
  },
  {
    id: 'noir-laurel',
    name: 'Noir Laurel',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Espresso velvet with a gold laurel crest.',
    frame: 'circle',
    titleFont: 'serif',
    dark: true,
    colors: { bg: '#232022', ink: '#F7F2EA', accent: '#E2C07A', soft: '#302C2F' },
    defaults: {
      eyebrow: 'The honor of your presence',
      title: 'Audrey & Sebastian',
      hosts: 'at the celebration of their marriage',
      date: '2027-11-20',
      time: '19:00',
      venue: 'The Astor Ballroom',
      address: '88 Fifth Avenue, New York',
      message: 'Formal evening ceremony, cocktail hour and seated dinner.',
      rsvp: 'Kindly reply by October 10',
    },
    art: svg(`
      <circle cx="100" cy="80" r="54" fill="none" stroke="#E2C07A" stroke-width="1.2" opacity=".45"/>
      <circle cx="100" cy="80" r="47" fill="none" stroke="#E2C07A" stroke-width="0.9" opacity=".3"/>
      <path d="M88 124Q52 108 54 68Q56 46 74 36" fill="none" stroke="#D9B56B" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M112 124Q148 108 146 68Q144 46 126 36" fill="none" stroke="#D9B56B" stroke-width="1.6" stroke-linecap="round"/>
      ${leaf(62, 108, -62, '#E2C07A', 6.8, 2.6)}${leaf(52, 90, -82, '#CFA95D', 7, 2.7)}${leaf(53, 70, -104, '#E2C07A', 6.8, 2.6)}${leaf(61, 52, -125, '#CFA95D', 6.2, 2.4)}
      ${leaf(73, 114, -18, '#CFA95D', 6, 2.4)}${leaf(62, 98, -32, '#E2C07A', 6, 2.4)}${leaf(62, 78, -50, '#CFA95D', 6, 2.4)}
      ${leaf(138, 108, 62, '#E2C07A', 6.8, 2.6)}${leaf(148, 90, 82, '#CFA95D', 7, 2.7)}${leaf(147, 70, 104, '#E2C07A', 6.8, 2.6)}${leaf(139, 52, 125, '#CFA95D', 6.2, 2.4)}
      ${leaf(127, 114, 18, '#CFA95D', 6, 2.4)}${leaf(138, 98, 32, '#E2C07A', 6, 2.4)}${leaf(138, 78, 50, '#CFA95D', 6, 2.4)}
      <circle cx="91" cy="78" r="17" fill="none" stroke="#E8C984" stroke-width="3.6"/>
      <circle cx="109" cy="78" r="17" fill="none" stroke="#CFA95D" stroke-width="3.6"/>
      <path d="M91 53l4.5 4.5-4.5 6-4.5-6z" fill="#F7F2EA" stroke="#E2C07A" stroke-width="1.1"/>
      <path d="M100 124C92 117 82 121 86 127C89 131 96 128 100 124Z" fill="#E2C07A"/>
      <path d="M100 124C108 117 118 121 114 127C111 131 104 128 100 124Z" fill="#E2C07A"/>
      <path d="M98 126L90 138M102 126L110 138" stroke="#D9B56B" stroke-width="1.8" stroke-linecap="round"/>
      ${sparkle(100, 32, 6, '#E8C984')}${sparkle(78, 36, 3, '#F7F2EA')}${sparkle(122, 36, 3, '#F7F2EA')}
    `),
  },
  {
    id: 'velvet-roses',
    name: 'Velvet Roses',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Wine velvet roses tied in gold ribbon.',
    frame: 'blob',
    titleFont: 'serif',
    dark: true,
    colors: { bg: '#3B222A', ink: '#F8F1E7', accent: '#E6C278', soft: '#4C2E38' },
    defaults: {
      eyebrow: 'With joyful hearts',
      title: 'Elena & Adrian',
      hosts: 'invite you to celebrate their vows',
      date: '2027-10-09',
      time: '18:00',
      venue: 'Villa Bellagio',
      address: '24 Vineyard Crest, Napa',
      message: 'Evening vows in the courtyard, followed by wine and dinner.',
      rsvp: 'Kindly reply by September 1',
    },
    art: svg(`
      <path d="M100 94V142M95 102L82 138M105 102L118 138" stroke="#7E9B84" stroke-width="2" stroke-linecap="round"/>
      ${leaf(58, 92, -40, '#6E8B74', 9, 3.8)}${leaf(142, 92, 40, '#6E8B74', 9, 3.8)}
      ${leaf(68, 58, -62, '#83A189', 8.5, 3.5)}${leaf(132, 58, 62, '#83A189', 8.5, 3.5)}
      ${leaf(74, 114, 58, '#6E8B74', 8, 3.4)}${leaf(126, 114, -58, '#6E8B74', 8, 3.4)}
      ${rose(74, 82, 16, '#B95D6D', '#7C303F')}${rose(126, 82, 16, '#D89A9E', '#995B62')}
      ${rose(100, 62, 20, '#F3E4D8', '#C8AC9B')}${rose(100, 96, 13, '#9E4253', '#64222F')}
      <path d="M100 116C88 109 78 113 82 120C85 124 94 121 100 116Z" fill="none" stroke="#E6C278" stroke-width="2.4"/>
      <path d="M100 116C112 109 122 113 118 120C115 124 106 121 100 116Z" fill="none" stroke="#E6C278" stroke-width="2.4"/>
      <path d="M98 119L88 139M102 119L112 139" stroke="#E6C278" stroke-width="2.2" stroke-linecap="round"/>
      ${sparkle(44, 48, 4.8, '#E6C278')}${sparkle(156, 48, 4.8, '#E6C278')}${sparkle(100, 26, 4.2, '#F8F1E7')}${sparkle(154, 116, 3.5, '#E6C278')}
    `),
  },
  {
    id: 'gala-chandelier',
    name: 'Gala Chandelier',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Plum velvet and a crystal chandelier.',
    frame: 'rect',
    titleFont: 'serif',
    dark: true,
    colors: { bg: '#2A2338', ink: '#F7F1EB', accent: '#E6C47E', soft: '#39304B' },
    defaults: {
      eyebrow: 'Join us for an evening of love',
      title: 'Naomi & Theodore',
      hosts: 'dinner, champagne and dancing',
      date: '2028-01-15',
      time: '19:30',
      venue: 'The Opera Rotunda',
      address: '52 Grand Boulevard, Vienna',
      message: 'Cocktail reception, formal dinner and dancing under the chandelier.',
      rsvp: 'Kindly reply by December 1',
    },
    art: svg(`
      <circle cx="100" cy="84" r="46" fill="#E6C47E" opacity=".09"/>
      <path d="M100 22V106" stroke="#E6C47E" stroke-width="2.4"/>
      <circle cx="100" cy="48" r="4" fill="#E6C47E"/>
      <circle cx="100" cy="112" r="4.5" fill="#F7F1EB" opacity=".9"/>
      <path d="M100 106L96 116L100 124L104 116Z" fill="#E6C47E"/>
      <path d="M100 66Q78 66 64 52" fill="none" stroke="#E6C47E" stroke-width="2"/>
      <path d="M100 66Q122 66 136 52" fill="none" stroke="#E6C47E" stroke-width="2"/>
      <path d="M100 84Q66 84 48 64" fill="none" stroke="#E6C47E" stroke-width="2.2"/>
      <path d="M100 84Q134 84 152 64" fill="none" stroke="#E6C47E" stroke-width="2.2"/>
      <path d="M48 68Q74 96 100 104Q126 96 152 68" fill="none" stroke="#F7F1EB" stroke-width="1.2" stroke-dasharray="1 6" stroke-linecap="round" opacity=".8"/>
      <path d="M64 56Q82 76 100 82Q118 76 136 56" fill="none" stroke="#F7F1EB" stroke-width="1.1" stroke-dasharray="1 5.5" stroke-linecap="round" opacity=".75"/>
      <rect x="45.5" y="54" width="5" height="10" rx="1.2" fill="#FAF4E6"/>
      <rect x="61.5" y="42" width="5" height="10" rx="1.2" fill="#FAF4E6"/>
      <rect x="133.5" y="42" width="5" height="10" rx="1.2" fill="#FAF4E6"/>
      <rect x="149.5" y="54" width="5" height="10" rx="1.2" fill="#FAF4E6"/>
      <path d="M48 45Q50.5 50 48 53Q45.5 50 48 45Z" fill="#F2BE5C"/>
      <path d="M64 33Q66.5 38 64 41Q61.5 38 64 33Z" fill="#F2BE5C"/>
      <path d="M136 33Q138.5 38 136 41Q133.5 38 136 33Z" fill="#F2BE5C"/>
      <path d="M152 45Q154.5 50 152 53Q149.5 50 152 45Z" fill="#F2BE5C"/>
      <path d="M48 72L45.5 79L48 84L50.5 79Z" fill="#F7F1EB" opacity=".85"/>
      <path d="M152 72L149.5 79L152 84L154.5 79Z" fill="#F7F1EB" opacity=".85"/>
      <path d="M74 96L72 102L74 106L76 102Z" fill="#F7F1EB" opacity=".8"/>
      <path d="M126 96L124 102L126 106L128 102Z" fill="#F7F1EB" opacity=".8"/>
      ${sparkle(32, 44, 4, '#E6C47E')}${sparkle(168, 46, 4.2, '#E6C47E')}${sparkle(36, 114, 3.2, '#F7F1EB')}${sparkle(164, 112, 3.4, '#E6C47E')}
    `),
  },
  {
    id: 'duckling',
    name: 'Rubber Duck',
    category: 'Baby shower',
    style: 'playful',
    color: 'honey',
    tagline: 'Bath time, bubbles, sunshine yellow.',
    frame: 'circle',
    titleFont: 'display',
    colors: { bg: '#FFF8DE', ink: '#5A4A22', accent: '#82610E', soft: '#FBEBB5' },
    defaults: {
      title: 'A little duck is on the way',
      hosts: 'honoring Maya',
      date: '2027-03-20',
      time: '13:00',
      venue: 'The Sunroom',
      address: '88 Brook Lane, Austin',
      rsvp: 'RSVP to Jess by March 12',
    },
    art: svg(`
      <circle cx="150" cy="44" r="7" fill="none" stroke="#FFFFFF" stroke-width="2"/><circle cx="164" cy="64" r="4" fill="none" stroke="#FFFFFF" stroke-width="2"/><circle cx="40" cy="54" r="5" fill="none" stroke="#FFFFFF" stroke-width="2"/>
      <path d="M132 98l14-12-4 20z" fill="#F7C948"/>
      <ellipse cx="102" cy="104" rx="36" ry="21" fill="#F7C948"/>
      <circle cx="82" cy="74" r="18" fill="#F7C948"/>
      <path d="M66 74q-12 2-14 7q9 5 16 0z" fill="#EE8A3C"/>
      <circle cx="78" cy="69" r="2.6" fill="#3D2F27"/><circle cx="88" cy="78" r="3.4" fill="#F3B8B0" opacity=".8"/>
      <path d="M102 96q16-8 26 4q-10 12-26 4z" fill="#EBB52E"/>
      <path d="M0 118q12-8 25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0V160H0Z" fill="#A9CBE0"/>
      <path d="M0 132q12-8 25 0t25 0t25 0t25 0t25 0t25 0t25 0t25 0V160H0Z" fill="#8FB8D3"/>
      ${sparkle(30, 96, 4, '#FFFFFF')}${sparkle(170, 100, 5, '#FFFFFF')}
    `),
  },
  {
    id: 'bunny-hop',
    name: 'Bunny Hop',
    category: 'Baby shower',
    style: 'playful',
    color: 'blush',
    tagline: 'Floppy ears and a garden of blooms.',
    frame: 'arch',
    titleFont: 'display',
    colors: { bg: '#FCEEEF', ink: '#5C3B40', accent: '#954A5C', soft: '#F5D8DC' },
    defaults: {
      title: 'Some bunny is coming',
      hosts: 'a shower for Olivia',
      date: '2027-04-10',
      time: '12:00',
      venue: 'Peony Tea House',
      address: '7 Bloom Street, Boston',
      rsvp: 'RSVP to Nina by April 2',
    },
    art: svg(`
      <ellipse cx="84" cy="44" rx="10" ry="28" transform="rotate(-10 84 44)" fill="#FFFFFF" stroke="#E2B9BF" stroke-width="1.5"/>
      <ellipse cx="116" cy="44" rx="10" ry="28" transform="rotate(10 116 44)" fill="#FFFFFF" stroke="#E2B9BF" stroke-width="1.5"/>
      <ellipse cx="84" cy="46" rx="4.5" ry="19" transform="rotate(-10 84 46)" fill="#F3B8C0"/>
      <ellipse cx="116" cy="46" rx="4.5" ry="19" transform="rotate(10 116 46)" fill="#F3B8C0"/>
      <ellipse cx="100" cy="94" rx="34" ry="30" fill="#FFFFFF" stroke="#E2B9BF" stroke-width="1.5"/>
      <circle cx="88" cy="88" r="3" fill="#3D2F27"/><circle cx="112" cy="88" r="3" fill="#3D2F27"/>
      <path d="M96 97h8l-4 4z" fill="#E8A0AC"/>
      <path d="M100 101v4M100 105q-4 4-8 1M100 105q4 4 8 1" stroke="#5C3B40" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <circle cx="80" cy="100" r="4.5" fill="#F3B8C0" opacity=".8"/><circle cx="120" cy="100" r="4.5" fill="#F3B8C0" opacity=".8"/>
      ${daisy(40, 136, '#FFFFFF', '#F2C66D')}${daisy(160, 134, '#F3B8C0', '#F2C66D')}${daisy(130, 146, '#FFFFFF', '#F2C66D')}${daisy(68, 148, '#F3B8C0', '#F2C66D')}
      ${leaf(52, 146, -40, '#9FBF96')}${leaf(148, 146, 40, '#9FBF96')}
      ${sparkle(150, 40, 5, '#F2C66D')}${sparkle(46, 60, 4, '#E8A0AC')}
    `),
  },
  {
    id: 'little-bear',
    name: 'Little Bear',
    category: 'Baby shower',
    style: 'playful',
    color: 'ivory',
    tagline: 'A teddy holding a balloon.',
    frame: 'blob',
    titleFont: 'serif',
    colors: { bg: '#F4EEE5', ink: '#4F3D2E', accent: '#7A5636', soft: '#E8DCCB' },
    defaults: {
      title: 'Beary excited for baby Leo',
      hosts: 'a shower for Hana and Ken',
      date: '2027-02-27',
      time: '14:00',
      venue: 'Maple Hall',
      address: '302 Elm Avenue, Minneapolis',
      rsvp: 'RSVP to Aiko by February 20',
    },
    art: svg(`
      <path d="M150 60Q142 86 130 108" stroke="#B9897F" stroke-width="1.4" fill="none"/>
      <ellipse cx="150" cy="40" rx="16" ry="20" fill="#E8A9A0"/><path d="M150 60l-3 4h6z" fill="#E8A9A0"/>
      <ellipse cx="144" cy="33" rx="3.5" ry="6" transform="rotate(20 144 33)" fill="#FFFFFF" opacity=".5"/>
      <circle cx="74" cy="56" r="12" fill="#C29468"/><circle cx="126" cy="56" r="12" fill="#C29468"/>
      <circle cx="74" cy="56" r="6" fill="#E3C3A0"/><circle cx="126" cy="56" r="6" fill="#E3C3A0"/>
      <ellipse cx="100" cy="132" rx="32" ry="24" fill="#C29468"/><ellipse cx="100" cy="136" rx="17" ry="14" fill="#E3C3A0"/>
      <circle cx="100" cy="80" r="30" fill="#C29468"/>
      <ellipse cx="100" cy="92" rx="13" ry="10" fill="#E8D2B4"/><ellipse cx="100" cy="87" rx="4.5" ry="3.2" fill="#3D2F27"/>
      <path d="M100 90v4q-4 4-7 1M100 94q4 4 7 1" stroke="#3D2F27" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      <circle cx="88" cy="76" r="2.8" fill="#3D2F27"/><circle cx="112" cy="76" r="2.8" fill="#3D2F27"/>
      <circle cx="130" cy="112" r="8" fill="#C29468"/><circle cx="70" cy="116" r="8" fill="#C29468"/>
      ${sparkle(40, 40, 5, '#E0B45C')}${sparkle(170, 100, 4, '#E0B45C')}${sparkle(36, 120, 3.5, '#FFFFFF')}
    `),
  },
  {
    id: 'pancake-stack',
    name: 'Pancake Stack',
    category: 'Brunch',
    style: 'cozy',
    color: 'honey',
    tagline: 'Butter, syrup, fresh berries.',
    frame: 'rect',
    titleFont: 'display',
    colors: { bg: '#FFF5E5', ink: '#5A3E22', accent: '#8A5413', soft: '#F8E2BE' },
    defaults: {
      eyebrow: 'Rise and shine',
      title: 'Pancake Sunday',
      hosts: 'flipped by Jonah',
      date: '2027-03-07',
      time: '10:00',
      venue: "Jonah's kitchen",
      address: '19 Laurel Street, Portland',
      message: 'Stacks of pancakes, strong coffee and a lazy morning.',
      rsvp: 'Text Jonah by March 3',
    },
    art: svg(`
      <ellipse cx="100" cy="140" rx="62" ry="8" fill="#FFFFFF" stroke="#E4CDA6" stroke-width="1.5"/>
      <rect x="54" y="120" width="92" height="15" rx="7.5" fill="#E2A75E"/>
      <rect x="56" y="106" width="88" height="15" rx="7.5" fill="#E9B36B"/>
      <rect x="54" y="92" width="92" height="15" rx="7.5" fill="#E2A75E"/>
      <rect x="57" y="78" width="86" height="15" rx="7.5" fill="#E9B36B"/>
      <path d="M58 84Q58 76 68 76H132Q142 76 142 84V86q-3 8-6 0q-4 12-8 0H108q-3 16-7 0H80q-3 10-6 0H58Z" fill="#B8712A"/>
      <rect x="90" y="66" width="20" height="11" rx="2" fill="#FBE39A"/>
      <circle cx="36" cy="134" r="6" fill="#C9505A"/><circle cx="46" cy="140" r="5" fill="#C9505A"/>
      <circle cx="160" cy="136" r="4.5" fill="#4F6993"/><circle cx="168" cy="130" r="4" fill="#4F6993"/><circle cx="170" cy="140" r="4" fill="#4F6993"/>
      ${leaf(36, 124, -30, '#9FBF96')}
      ${sparkle(40, 50, 5, '#E0B45C')}${sparkle(160, 46, 6, '#E0B45C')}${sparkle(130, 30, 3.5, '#C9505A')}
    `),
  },
  {
    id: 'citrus-morning',
    name: 'Citrus Morning',
    category: 'Brunch',
    style: 'playful',
    color: 'honey',
    tagline: 'Lemon and orange slices.',
    frame: 'blob',
    titleFont: 'serif',
    colors: { bg: '#FEF8E2', ink: '#4C4322', accent: '#8A5210', soft: '#F8EBB6' },
    defaults: {
      eyebrow: 'Mimosas at noon',
      title: 'Citrus garden brunch',
      hosts: 'with Clara and Joe',
      date: '2027-05-16',
      time: '11:30',
      venue: 'The Lemon Grove',
      address: '6 Orchard Road, Santa Barbara',
      message: 'Fresh juice, frittata and a long table under the trees.',
      rsvp: 'RSVP to Clara by May 9',
    },
    art: svg(`
      ${leaf(104, 52, -20, '#7FA676')}${leaf(118, 60, 40, '#93AE87')}${leaf(44, 106, 30, '#93AE87')}${leaf(160, 130, -30, '#7FA676')}
      ${citrus(70, 66, 24, '#E9C23A', '#F6DC6A')}
      ${citrus(130, 96, 28, '#E58A3A', '#F3AE5E')}
      ${citrus(66, 122, 16, '#9FBF5A', '#C5DC86')}
      ${sparkle(160, 40, 5, '#E58A3A')}${sparkle(36, 40, 4, '#E9C23A')}${sparkle(104, 140, 3.5, '#E9C23A')}
    `),
  },
  {
    id: 'coffee-croissant',
    name: 'Coffee and Croissant',
    category: 'Brunch',
    style: 'cozy',
    color: 'ivory',
    tagline: 'A latte heart and a warm pastry.',
    frame: 'arch',
    titleFont: 'display',
    colors: { bg: '#F5EDE4', ink: '#4A3426', accent: '#7A4E33', soft: '#E7D7C6' },
    defaults: {
      eyebrow: 'Coffee first, then catch up',
      title: 'Saturday coffee club',
      hosts: 'brewed by Elif',
      date: '2027-02-13',
      time: '09:30',
      venue: 'Bean & Leaf',
      address: '40 Market Street, Philadelphia',
      message: 'Pastries, coffee and a whole morning to talk.',
      rsvp: 'Text Elif by February 10',
    },
    art: svg(`
      <path d="M78 64q6-8 0-16q-6-8 0-16M92 62q6-8 0-16q-6-8 0-16" stroke="#C9A88A" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <ellipse cx="90" cy="134" rx="44" ry="6" fill="#F6EEE5" stroke="#C9A88A" stroke-width="1.5"/>
      <path d="M118 90q18 0 16 14q-2 12-18 10" stroke="#C9A88A" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M60 80H120V104Q120 130 90 130Q60 130 60 104Z" fill="#FFFFFF" stroke="#C9A88A" stroke-width="2"/>
      <ellipse cx="90" cy="80" rx="30" ry="6" fill="#8A5A3C"/>
      <path d="M90 79c-1.6-2.4-5-1.4-5 1 0 2 5 4 5 4s5-2 5-4c0-2.4-3.4-3.4-5-1z" fill="#E3C8AA"/>
      <path d="M70 104H110" stroke="#E8A9A0" stroke-width="3"/>
      <g stroke="#B9783A" stroke-width="1">
        <ellipse cx="128" cy="130" rx="9" ry="7" transform="rotate(-40 128 130)" fill="#E2A65F"/>
        <ellipse cx="138" cy="122" rx="10" ry="8" transform="rotate(-15 138 122)" fill="#E9B36B"/>
        <ellipse cx="152" cy="120" rx="11" ry="9" fill="#E2A65F"/>
        <ellipse cx="166" cy="122" rx="10" ry="8" transform="rotate(15 166 122)" fill="#E9B36B"/>
        <ellipse cx="176" cy="130" rx="9" ry="7" transform="rotate(40 176 130)" fill="#E2A65F"/>
      </g>
      ${sparkle(150, 50, 5, '#E0B45C')}${sparkle(36, 90, 4, '#C9A88A')}
    `),
  },
  {
    id: 'diploma-blue',
    name: 'Diploma Blue',
    category: 'Graduation',
    style: 'elegant',
    color: 'blue',
    tagline: 'A scroll, a seal and laurels.',
    frame: 'rect',
    titleFont: 'serif',
    colors: { bg: '#EEF2F8', ink: '#273452', accent: '#34508A', soft: '#DCE4F1' },
    defaults: {
      eyebrow: 'Join us to celebrate',
      title: 'Dr. Maya Chen',
      hosts: 'on earning her PhD',
      date: '2027-05-22',
      time: '17:00',
      venue: 'Faculty Club Terrace',
      address: '1 University Drive, Ann Arbor',
      message: 'Six years of research, one evening of cake and toasts.',
      rsvp: 'RSVP to Wei by May 14',
    },
    art: svg(`
      <path d="M30 140Q40 110 58 96M170 140Q160 110 142 96" stroke="#7F9A72" stroke-width="2" fill="none"/>
      ${leaf(36, 126, -50, '#93AE87')}${leaf(46, 112, -40, '#A9C29D')}${leaf(56, 100, -30, '#93AE87')}
      ${leaf(164, 126, 50, '#93AE87')}${leaf(154, 112, 40, '#A9C29D')}${leaf(144, 100, 30, '#93AE87')}
      <rect x="50" y="40" width="100" height="56" rx="4" fill="#FFFDF6" stroke="#C9B98F" stroke-width="1.5"/>
      <ellipse cx="50" cy="68" rx="7" ry="28" fill="#F1EADA" stroke="#C9B98F" stroke-width="1.5"/>
      <ellipse cx="150" cy="68" rx="7" ry="28" fill="#F1EADA" stroke="#C9B98F" stroke-width="1.5"/>
      <path d="M70 56H130M74 66H126M80 76H116" stroke="#AEB9D0" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M114 100l-6 22 8-5 6 7 2-24zM126 100l6 22-8-5-6 7-2-24z" fill="#D98E88"/>
      <circle cx="120" cy="96" r="12" fill="#34508A"/>${sparkle(120, 96, 6, '#E0B45C')}
      ${sparkle(30, 34, 5, '#E0B45C')}${sparkle(172, 30, 4, '#34508A')}
    `),
  },
  {
    id: 'bright-future',
    name: 'Bright Future',
    category: 'Graduation',
    style: 'playful',
    color: 'terracotta',
    tagline: 'Sunrise over green hills.',
    frame: 'arch',
    titleFont: 'display',
    colors: { bg: '#FFF2E8', ink: '#57331F', accent: '#9C4522', soft: '#FBD9C2' },
    defaults: {
      eyebrow: 'The future is bright',
      title: 'Congrats, Jamie!',
      hosts: 'high school class of 2027',
      date: '2027-06-12',
      time: '13:00',
      venue: 'Riverside Park',
      address: 'Picnic Shelter 3, Columbus, OH',
      message: 'Burgers, lawn games and the biggest cake we could find.',
      rsvp: 'RSVP to Lisa by June 5',
    },
    art: svg(`
      <g stroke="#F2B15C" stroke-width="4" stroke-linecap="round">
        <path d="M100 52V40M70 60l-6-10M130 60l6-10M50 80l-10-6M150 80l10-6M44 104H32M156 104h12"/>
      </g>
      <circle cx="100" cy="104" r="36" fill="#F2B15C"/>
      <path d="M0 120Q50 96 100 118T200 112V160H0Z" fill="#9FBF96"/>
      <path d="M0 138Q70 114 130 136T200 130V160H0Z" fill="#7FA676"/>
      <g transform="rotate(-18 58 42)">
        <path d="M58 30L82 40L58 50L34 40Z" fill="#273452"/>
        <path d="M46 45V54Q58 60 70 54V45L58 50Z" fill="#1C2640"/>
        <path d="M58 40Q70 44 74 46V58" stroke="#E0B45C" stroke-width="1.6" fill="none"/>
      </g>
      ${sparkle(160, 30, 5, '#F2B15C')}${sparkle(24, 76, 4, '#9C4522')}${sparkle(176, 60, 3, '#9C4522')}
    `),
  },
  {
    id: 'bookworm',
    name: 'Bookworm',
    category: 'Graduation',
    style: 'cozy',
    color: 'sage',
    tagline: 'A stack of books and an apple.',
    frame: 'blob',
    titleFont: 'display',
    colors: { bg: '#F2F5ED', ink: '#33412C', accent: '#4A6A30', soft: '#DFE7D3' },
    defaults: {
      eyebrow: 'Hit the books, then the party',
      title: 'Ruby graduates!',
      hosts: 'with the Alvarez family',
      date: '2027-05-29',
      time: '16:00',
      venue: 'The Alvarez backyard',
      address: '23 Willow Drive, Phoenix',
      message: 'Tacos, music and a toast to the next chapter.',
      rsvp: 'RSVP to Marta by May 22',
    },
    art: svg(`
      <rect x="50" y="118" width="100" height="20" rx="3" fill="#5A7A3E"/><path d="M58 128H142" stroke="#FFFFFF" stroke-width="1.5" opacity=".6"/>
      <rect x="60" y="99" width="84" height="19" rx="3" fill="#D98E88"/><path d="M68 108H136" stroke="#FFFFFF" stroke-width="1.5" opacity=".6"/>
      <rect x="54" y="80" width="90" height="19" rx="3" fill="#E0B45C"/><path d="M62 89H136" stroke="#FFFFFF" stroke-width="1.5" opacity=".6"/>
      <circle cx="84" cy="66" r="13" fill="#C9505A"/>
      <path d="M84 53q1-6 4-8" stroke="#5A3E22" stroke-width="2" fill="none" stroke-linecap="round"/>${leaf(91, 50, -20, '#7FA676')}
      <circle cx="116" cy="72" r="7" fill="none" stroke="#33412C" stroke-width="2"/><circle cx="134" cy="72" r="7" fill="none" stroke="#33412C" stroke-width="2"/>
      <path d="M123 71q2-2 4 0" stroke="#33412C" stroke-width="2" fill="none"/>
      ${sparkle(40, 50, 5, '#E0B45C')}${sparkle(166, 46, 4, '#4A6A30')}${sparkle(170, 120, 3.5, '#E0B45C')}
    `),
  },
  {
    id: 'plant-parent',
    name: 'Plant Parent',
    category: 'Housewarming',
    style: 'botanical',
    color: 'sage',
    tagline: 'Three pots on a sunny shelf.',
    frame: 'arch',
    titleFont: 'display',
    colors: { bg: '#EEF4EB', ink: '#2F4331', accent: '#41693F', soft: '#DAE7D5' },
    defaults: {
      eyebrow: 'New place, new plants',
      title: 'Housewarming at Kai’s',
      hosts: 'bring a cutting if you like',
      date: '2027-04-24',
      time: '18:00',
      venue: 'Kai’s new flat',
      address: '12 Fern Street, Unit 4, Oakland',
      message: 'Snacks, a plant swap and the first party on the balcony.',
      rsvp: 'Text Kai by April 18',
    },
    art: svg(`
      <path d="M20 140H180" stroke="#B98A6A" stroke-width="4" stroke-linecap="round"/>
      <path d="M100 112Q96 80 80 60M100 112Q104 78 122 56M100 112V50" stroke="#5E8F5A" stroke-width="2" fill="none"/>
      <ellipse cx="80" cy="60" rx="14" ry="9" transform="rotate(-35 80 60)" fill="#5E8F5A"/>
      <ellipse cx="122" cy="56" rx="14" ry="9" transform="rotate(35 122 56)" fill="#6FA06A"/>
      <ellipse cx="100" cy="46" rx="10" ry="14" fill="#6FA06A"/>
      <path d="M84 112h32l-4 26h-24z" fill="#C27A55"/>
      <rect x="40" y="92" width="12" height="28" rx="6" fill="#8DB07E"/>
      <path d="M40 104q-8 0-8-8v-4M52 100q8 0 8-8v-6" stroke="#8DB07E" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="M34 120h24l-3 18h-18z" fill="#E3B49A"/>
      <path d="M142 122h28l-3 16h-22z" fill="#C99577"/>
      <path d="M150 122q-6 10-2 22M160 122q8 12 2 20" stroke="#7FA676" stroke-width="1.6" fill="none"/>
      ${leaf(146, 132, -60, '#7FA676')}${leaf(150, 144, 60, '#93AE87')}${leaf(164, 134, 60, '#7FA676')}${leaf(162, 146, -40, '#93AE87')}
      ${sparkle(160, 50, 5, '#E0B45C')}${sparkle(40, 50, 4, '#E0B45C')}
    `),
  },
  {
    id: 'new-keys',
    name: 'New Keys',
    category: 'Housewarming',
    style: 'cozy',
    color: 'honey',
    tagline: 'A key ring with a heart tag.',
    frame: 'circle',
    titleFont: 'serif',
    colors: { bg: '#FCF2E6', ink: '#563C23', accent: '#875A22', soft: '#F2DFC4' },
    defaults: {
      eyebrow: 'We got the keys',
      title: 'Welcome to our first home',
      hosts: 'Rafa and Lu',
      date: '2027-01-30',
      time: '17:00',
      venue: 'Our first home',
      address: '64 Ashford Road, Baltimore',
      message: 'Pizza, boxes for chairs and a tour of every corner.',
      rsvp: 'Let us know by January 24',
    },
    art: svg(`
      <circle cx="100" cy="52" r="14" fill="none" stroke="#B98A4A" stroke-width="4"/>
      ${key(-26, '#E0B45C', '#F2DFC4')}${key(24, '#C9A35A', '#F2DFC4')}
      <path d="M100 66V92" stroke="#B98A4A" stroke-width="2"/>
      <path d="M100 98c-4-6-13-3.5-13 3 0 6 13 13 13 13s13-7 13-13c0-6.5-9-9-13-3z" fill="#D98E88"/>
      ${sparkle(150, 40, 5, '#E0B45C')}${sparkle(44, 44, 4, '#D98E88')}${sparkle(160, 120, 3.5, '#B98A4A')}${sparkle(36, 120, 3.5, '#E0B45C')}
    `),
  },
  {
    id: 'cozy-window',
    name: 'Cozy Window',
    category: 'Housewarming',
    style: 'cozy',
    color: 'dark',
    tagline: 'A glowing window and a sleepy cat.',
    frame: 'rect',
    titleFont: 'display',
    dark: true,
    colors: { bg: '#2E3442', ink: '#F4EADB', accent: '#E8B866', soft: '#3A4254' },
    defaults: {
      eyebrow: 'Lights on, door open',
      title: 'Come see our cozy nest',
      hosts: 'Mira, Tom and Biscuit the cat',
      date: '2026-12-05',
      time: '19:00',
      venue: 'Our place',
      address: '9 Lantern Lane, Burlington, VT',
      message: 'Mulled cider, board games and a very friendly cat.',
      rsvp: 'RSVP to Mira by November 28',
    },
    art: svg(`
      ${sparkle(30, 30, 3, '#F4EADB')}${sparkle(172, 40, 4, '#E8B866')}${sparkle(24, 90, 2.5, '#F4EADB')}${sparkle(178, 96, 3, '#F4EADB')}
      <rect x="58" y="26" width="84" height="98" rx="6" fill="#F5D899"/>
      <path d="M100 26V124M58 72H142" stroke="#8A6A4A" stroke-width="4"/>
      <rect x="58" y="26" width="84" height="98" rx="6" fill="none" stroke="#8A6A4A" stroke-width="4"/>
      <path d="M52 22H80Q70 60 74 124H52Z" fill="#C98A7A"/>
      <path d="M148 22H120Q130 60 126 124H148Z" fill="#C98A7A"/>
      <rect x="46" y="122" width="108" height="9" rx="2" fill="#8A6A4A"/>
      <rect x="66" y="106" width="8" height="16" rx="1.5" fill="#FFF7EA"/><ellipse cx="70" cy="101" rx="2.6" ry="4.5" fill="#F2A65A"/>
      <ellipse cx="118" cy="114" rx="15" ry="9" fill="#232835"/>
      <circle cx="130" cy="104" r="7.5" fill="#232835"/>
      <path d="M125 99l1-7 4 5zM135 99l-1-7-4 5z" fill="#232835"/>
      <path d="M104 118q-12 4-6 -8" stroke="#232835" stroke-width="4" fill="none" stroke-linecap="round"/>
    `),
  },
  {
    id: 'botez-porumbel',
    name: 'Porumbel alb',
    category: 'Botez',
    style: 'botanical',
    color: 'blue',
    locales: ['ro'],
    tagline: 'Porumbel alb, ramură de măslin și cer senin.',
    frame: 'arch',
    titleFont: 'serif',
    colors: { bg: '#F1F5F8', ink: '#2F4054', accent: '#4A658A', soft: '#DEE8F2' },
    defaults: {
      eyebrow: 'Cu bucurie vă invităm la',
      title: 'Botezul lui Matei',
      hosts: 'părinții Andreea & Vlad, nașii Ioana & Radu',
      date: '2027-05-15',
      time: '11:00',
      venue: 'Biserica Sf. Elefterie',
      address: 'Strada Sf. Elefterie 1, București',
      message: 'După slujbă vă așteptăm la petrecere la Salonul Grădina Dorobanți, de la ora 13:30.',
      rsvp: 'Confirmări până pe 1 mai',
    },
    art: svg(`
      <g fill="#FFFFFF" opacity=".9">
        <circle cx="48" cy="126" r="14"/><circle cx="68" cy="120" r="18"/><circle cx="90" cy="126" r="14"/>
        <circle cx="122" cy="132" r="13"/><circle cx="142" cy="126" r="17"/><circle cx="160" cy="132" r="13"/>
      </g>
      <path d="M58 84Q76 52 104 68Q126 42 152 62Q132 82 114 88Q94 102 68 96Z" fill="#FFFFFF" stroke="#B7CADC" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M98 72Q114 38 144 46Q126 66 112 78Z" fill="#F8FBFD" stroke="#B7CADC" stroke-width="1.5" stroke-linejoin="round"/>
      <circle cx="72" cy="80" r="11" fill="#FFFFFF" stroke="#B7CADC" stroke-width="1.5"/>
      <path d="M62 80l-9 3 9 3Z" fill="#E0B45C"/>
      <circle cx="69" cy="78" r="1.8" fill="#2F4054"/>
      <path d="M56 84Q40 94 28 84" stroke="#7C9A74" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      ${leaf(44, 88, -30, '#8FA886')}${leaf(35, 84, 40, '#A9C29D')}${leaf(27, 83, -20, '#8FA886')}
      ${sparkle(160, 34, 6, '#E0B45C')}${sparkle(36, 40, 4.5, '#E0B45C')}${sparkle(104, 28, 3.5, '#FFFFFF')}${sparkle(170, 96, 4, '#E0B45C')}
    `),
  },
  {
    id: 'botez-ingeras',
    name: 'Nori și stele',
    category: 'Botez',
    style: 'playful',
    color: 'honey',
    locales: ['ro'],
    tagline: 'Stele aurii și nori pufoși de botez.',
    frame: 'circle',
    titleFont: 'display',
    colors: { bg: '#FBF6EC', ink: '#54422C', accent: '#8A5E1A', soft: '#F3E7CE' },
    defaults: {
      eyebrow: 'Vă invităm să ne fiți alături la',
      title: 'Botezul Sofiei',
      hosts: 'cu drag, din partea familiei Ionescu',
      date: '2027-06-12',
      time: '12:00',
      venue: 'Biserica Sf. Nicolae',
      address: 'Strada Bisericii Ortodoxe 12, Cluj-Napoca',
      message: 'Petrecerea continuă de la ora 14:30 la Restaurantul Căsuța din Parc.',
      rsvp: 'Confirmă până pe 1 iunie',
    },
    art: svg(`
      <path d="M66 14V44M100 14V34M136 14V52" stroke="#D4B57A" stroke-width="1.3"/>
      ${sparkle(66, 50, 8, '#E6BE68')}${sparkle(100, 40, 6, '#E6BE68')}${sparkle(136, 58, 7, '#E6BE68')}
      <circle cx="100" cy="84" r="14" fill="none" stroke="#E0B45C" stroke-width="2.2"/>
      <path d="M100 74V94M93 82H107" stroke="#D49E3F" stroke-width="2.6" stroke-linecap="round"/>
      <g fill="#FFFFFF">
        <circle cx="56" cy="118" r="18"/><circle cx="82" cy="110" r="22"/><circle cx="114" cy="112" r="21"/><circle cx="142" cy="118" r="17"/>
        <rect x="44" y="116" width="110" height="20" rx="10"/>
      </g>
      ${sparkle(32, 74, 4, '#E0B45C')}${sparkle(168, 86, 4.5, '#E0B45C')}${sparkle(42, 144, 3, '#D4B57A')}${sparkle(158, 144, 3, '#D4B57A')}
    `),
  },
  {
    id: 'botez-lumanare',
    name: 'Lumânare cu flori',
    category: 'Botez',
    style: 'elegant',
    color: 'blush',
    locales: ['ro'],
    tagline: 'Lumânare de botez cu panglică și trandafiri.',
    frame: 'rect',
    titleFont: 'serif',
    colors: { bg: '#FAF0EE', ink: '#57383B', accent: '#934B54', soft: '#F2DCDF' },
    defaults: {
      eyebrow: 'Sărbătorim creștinarea micuței noastre',
      title: 'Botezul Mariei',
      hosts: 'părinții Elena & Andrei',
      date: '2027-04-18',
      time: '11:30',
      venue: 'Biserica Sf. Gheorghe',
      address: 'Strada Republicii 22, Brașov',
      message: 'Vă așteptăm apoi la masa festivă la Salonul Belvedere, de la ora 14:00.',
      rsvp: 'Confirmări până pe 4 aprilie',
    },
    art: svg(`
      <ellipse cx="100" cy="40" rx="14" ry="18" fill="#FBE5A8" opacity=".55"/>
      <ellipse cx="100" cy="40" rx="6" ry="11" fill="#F2A65A"/>
      <ellipse cx="100" cy="43" rx="3" ry="6" fill="#FFF7D6"/>
      <rect x="86" y="56" width="28" height="86" rx="6" fill="#FFFDF9" stroke="#E2C3C5" stroke-width="1.6"/>
      <path d="M86 92H114V104H86Z" fill="#E8A9A0"/>
      <path d="M96 104l-12 24M104 104l12 24" stroke="#E8A9A0" stroke-width="4" stroke-linecap="round"/>
      ${leaf(72, 90, -40, '#93AE87')}${leaf(128, 92, 40, '#93AE87')}${leaf(76, 108, 30, '#A9C29D')}${leaf(124, 108, -30, '#A9C29D')}
      ${rose(84, 96, 11, '#F2C3C2', '#C98589')}${rose(116, 96, 11, '#F2C3C2', '#C98589')}${rose(100, 94, 13, '#E8A3A6', '#B86A70')}
      ${sparkle(40, 44, 5, '#E0B45C')}${sparkle(162, 52, 4.5, '#E0B45C')}${sparkle(48, 128, 3.5, '#C98589')}${sparkle(154, 126, 3.5, '#C98589')}
    `),
  },
  {
    id: 'botez-leagan',
    name: 'Primul zâmbet',
    category: 'Botez',
    style: 'cozy',
    color: 'sage',
    locales: ['ro'],
    tagline: 'Leagăn de lemn, flori și steluțe.',
    frame: 'blob',
    titleFont: 'display',
    colors: { bg: '#EFF4EE', ink: '#334535', accent: '#496B48', soft: '#DCE8DA' },
    defaults: {
      eyebrow: 'Vă chemăm cu drag la',
      title: 'Botezul lui Luca',
      hosts: 'împreună cu nașii Mara & Mihai',
      date: '2027-07-10',
      time: '10:30',
      venue: 'Catedrala Mitropolitană',
      address: 'Bulevardul Regele Ferdinand I, Timișoara',
      message: 'Continuăm bucuria cu masa de botez la Grădina de Vară, de la ora 13:00.',
      rsvp: 'Confirmă până pe 25 iunie',
    },
    art: svg(`
      <path d="M100 18V36M78 36H122M78 36V50M100 36V54M122 36V50" stroke="#9FBF96" stroke-width="1.6"/>
      ${sparkle(78, 54, 5, '#E0B45C')}${sparkle(100, 58, 6, '#E8A9A0')}${sparkle(122, 54, 5, '#E0B45C')}
      <path d="M56 88H144V112Q144 126 128 126H72Q56 126 56 112Z" fill="#FFFDF7" stroke="#C59B76" stroke-width="2.4"/>
      <path d="M76 88V126M100 88V126M124 88V126" stroke="#C59B76" stroke-width="1.8"/>
      <path d="M58 106Q100 116 142 106V114Q142 125 128 125H72Q58 125 58 114Z" fill="#DCE8DA"/>
      <path d="M46 128Q100 148 154 128" fill="none" stroke="#B68A62" stroke-width="3.6" stroke-linecap="round"/>
      ${daisy(34, 134, '#FFFFFF', '#E0B45C')}${daisy(166, 132, '#FFFFFF', '#E0B45C')}
      ${leaf(44, 140, -30, '#8FA886')}${leaf(156, 138, 30, '#8FA886')}
    `),
  },
  {
    id: 'mot-foarfeca',
    name: 'Foarfecă și șuviță',
    category: 'Moț',
    style: 'playful',
    color: 'terracotta',
    locales: ['ro'],
    tagline: 'Foarfecă, șuviță de păr și fundă de mătase.',
    frame: 'circle',
    titleFont: 'display',
    colors: { bg: '#FBF3EC', ink: '#4E3A2E', accent: '#8A4B3A', soft: '#F3E2D4' },
    defaults: {
      eyebrow: 'Vă invităm cu drag la',
      title: 'Moțul Sofiei',
      hosts: 'părinții Irina & Mihai, nașii Ana & Bogdan',
      date: '2027-09-18',
      time: '13:00',
      venue: 'Restaurant Livada',
      address: 'Strada Livezii 14, Iași',
      message: 'Tăiem moțul Sofiei și rupem turta deasupra capului ei, apoi sărbătorim la masă.',
      rsvp: 'Confirmări până pe 4 septembrie',
    },
    art: svg(`
      <g transform="translate(64 86) rotate(-28)">
        <path d="M0 4L-12 -52Q-5 -51 4 -2Z" fill="#E4E8EC" stroke="#8C96A3" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M0 4L12 -52Q5 -51 -4 -2Z" fill="#D3D9DF" stroke="#8C96A3" stroke-width="1.3" stroke-linejoin="round"/>
        <path d="M-2 4L-9 22M2 4L9 22" stroke="#C98589" stroke-width="4" stroke-linecap="round"/>
        <circle cx="-13" cy="31" r="9" fill="none" stroke="#C98589" stroke-width="4"/>
        <circle cx="13" cy="31" r="9" fill="none" stroke="#C98589" stroke-width="4"/>
        <circle cx="0" cy="0" r="2.6" fill="#8C96A3"/>
      </g>
      <g fill="none" stroke-width="4.2" stroke-linecap="round">
        <path d="M114 36Q126 54 118 76Q110 100 124 124Q130 134 122 138" stroke="#C99A66"/>
        <path d="M120 34Q132 54 124 76Q116 100 130 122Q138 134 130 140" stroke="#DDB688"/>
        <path d="M126 34Q138 54 130 76Q122 100 136 120Q144 132 138 138" stroke="#B4875A"/>
        <path d="M132 36Q143 56 136 76Q129 98 141 116Q146 124 142 130" stroke="#D2A878"/>
      </g>
      <path d="M126 72Q106 56 103 71Q105 86 126 72Z" fill="#EDB3B4" stroke="#C98589" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M126 72Q146 56 149 71Q147 86 126 72Z" fill="#EDB3B4" stroke="#C98589" stroke-width="1.3" stroke-linejoin="round"/>
      <path d="M123 75L113 97M129 75L141 95" stroke="#E8A3A6" stroke-width="4" stroke-linecap="round"/>
      <circle cx="126" cy="73" r="4.6" fill="#C98589"/>
      ${sparkle(70, 30, 5, '#E0B45C')}${sparkle(156, 44, 5, '#E0B45C')}${sparkle(158, 112, 4, '#C98589')}${sparkle(50, 124, 3.5, '#E0B45C')}
    `),
  },
  {
    id: 'mot-tava',
    name: 'Tava cu obiecte',
    category: 'Moț',
    style: 'cozy',
    color: 'ivory',
    locales: ['ro'],
    tagline: 'Tavă cu carte, stilou, bănuț și lingură de lemn.',
    frame: 'arch',
    titleFont: 'serif',
    colors: { bg: '#F5F1E6', ink: '#3E3A2C', accent: '#6B5A1E', soft: '#E9E1CB' },
    defaults: {
      eyebrow: 'Vă invităm cu drag la',
      title: 'Moțul Sofiei',
      hosts: 'părinții Diana & Andrei, nașii Corina & Paul',
      date: '2027-10-09',
      time: '14:00',
      venue: 'Restaurant Casa Albă',
      address: 'Bulevardul Eroilor 3, Cluj-Napoca',
      message: 'Tăiem moțul, rupem turta și o lăsăm pe Sofia să își aleagă viitorul din tavă.',
      rsvp: 'Confirmări până pe 25 septembrie',
    },
    art: svg(`
      <path d="M40 46Q70 62 100 46Q130 62 160 46" fill="none" stroke="#C9A46A" stroke-width="1.4"/>
      ${leaf(56, 52, 20, '#93AE87')}${leaf(84, 52, -20, '#A9C29D')}${leaf(116, 52, 20, '#93AE87')}${leaf(144, 52, -20, '#A9C29D')}
      <ellipse cx="100" cy="114" rx="76" ry="27" fill="#C9A46A"/>
      <ellipse cx="100" cy="110" rx="68" ry="22" fill="#EAD6AA" stroke="#B68E55" stroke-width="1.4"/>
      <g transform="rotate(-10 64 104)">
        <rect x="44" y="92" width="40" height="24" rx="2" fill="#F8F4EA" stroke="#8C96A3" stroke-width="1.2"/>
        <rect x="44" y="89" width="40" height="24" rx="2" fill="#7E9BB8" stroke="#4F6993" stroke-width="1.3"/>
        <path d="M49 93V109" stroke="#FFFDF7" stroke-width="2" stroke-linecap="round"/>
      </g>
      <g transform="rotate(-18 100 98)">
        <rect x="82" y="96" width="34" height="5" rx="2.5" fill="#934B54"/>
        <path d="M116 96l8 2.5-8 2.5Z" fill="#4E3A2E"/>
        <path d="M88 96V93" stroke="#E0B45C" stroke-width="1.6" stroke-linecap="round"/>
      </g>
      <circle cx="102" cy="118" r="8" fill="#E6BE68" stroke="#B88A2E" stroke-width="1.4"/>
      <circle cx="102" cy="118" r="4.4" fill="none" stroke="#B88A2E" stroke-width="1"/>
      <g transform="rotate(22 142 108)">
        <ellipse cx="128" cy="108" rx="10" ry="7" fill="#D2A878" stroke="#9A7150" stroke-width="1.3"/>
        <rect x="137" y="106" width="32" height="4" rx="2" fill="#D2A878" stroke="#9A7150" stroke-width="1"/>
      </g>
      ${sparkle(100, 28, 5, '#E0B45C')}${sparkle(40, 80, 4, '#E0B45C')}${sparkle(164, 78, 4.5, '#E0B45C')}${sparkle(30, 132, 3, '#C9A46A')}${sparkle(170, 134, 3, '#C9A46A')}
    `),
  },
  {
    id: 'mot-turta',
    name: 'Turta',
    category: 'Moț',
    style: 'cozy',
    color: 'terracotta',
    locales: ['ro'],
    tagline: 'Turtă rotundă cu glazură albă și spice de grâu.',
    frame: 'blob',
    titleFont: 'serif',
    colors: { bg: '#FBF1E6', ink: '#4A3426', accent: '#8A4A1C', soft: '#F2DEC8' },
    defaults: {
      eyebrow: 'Vă invităm cu drag la',
      title: 'Moțul Sofiei',
      hosts: 'părinții Elena & Radu, nașii Maria & Vlad',
      date: '2027-08-21',
      time: '13:30',
      venue: 'Restaurant Hanul Vechi',
      address: 'Strada Mihai Viteazu 8, Brașov',
      message: 'Nașii taie moțul Sofiei și rup turta deasupra capului ei, apoi ne bucurăm la masă.',
      rsvp: 'Confirmă până pe 7 august',
    },
    art: svg(`
      <path d="M38 138Q34 108 46 84M162 138Q166 108 154 84" fill="none" stroke="#C99A66" stroke-width="1.8" stroke-linecap="round"/>
      ${leaf(42, 98, -60, '#DDB688', 7, 3.2)}${leaf(50, 98, 60, '#DDB688', 7, 3.2)}${leaf(39, 112, -60, '#DDB688', 7, 3.2)}${leaf(47, 112, 60, '#DDB688', 7, 3.2)}
      ${leaf(158, 98, 60, '#DDB688', 7, 3.2)}${leaf(150, 98, -60, '#DDB688', 7, 3.2)}${leaf(161, 112, 60, '#DDB688', 7, 3.2)}${leaf(153, 112, -60, '#DDB688', 7, 3.2)}
      <ellipse cx="100" cy="134" rx="50" ry="7" fill="#E9D2B8"/>
      <circle cx="100" cy="84" r="50" fill="#B9773E"/>
      <circle cx="100" cy="82" r="45" fill="#CF8E50"/>
      <circle cx="100" cy="82" r="38" fill="none" stroke="#FFF6E8" stroke-width="2.4" stroke-dasharray="0.1 7" stroke-linecap="round"/>
      <circle cx="100" cy="82" r="27" fill="none" stroke="#FFF6E8" stroke-width="1.6"/>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M100 51Q104 47 100 44Q96 47 100 51Z" fill="#FFF6E8" transform="rotate(${a} 100 82)"/>`).join('')}
      ${daisy(100, 82, '#FFF6E8', '#E8A3A6')}
      ${sparkle(40, 40, 5, '#E0B45C')}${sparkle(162, 34, 4.5, '#E0B45C')}${sparkle(170, 64, 3, '#C98589')}${sparkle(30, 64, 3, '#C98589')}
    `),
  },
  {
    id: 'mot-primul-an',
    name: 'Primul an',
    category: 'Moț',
    style: 'playful',
    color: 'blue',
    locales: ['ro'],
    tagline: 'Tort cu lumânarea 1 și baloane colorate.',
    frame: 'rect',
    titleFont: 'display',
    colors: { bg: '#F3F4FA', ink: '#33364F', accent: '#4D4F8C', soft: '#E1E3F3' },
    defaults: {
      eyebrow: 'Vă invităm cu drag la',
      title: 'Moțul Sofiei',
      hosts: 'părinții Oana & Cristi, nașii Laura & Dan',
      date: '2027-11-13',
      time: '12:30',
      venue: 'Restaurant Grădina Verde',
      address: 'Strada Florilor 21, Timișoara',
      message: 'Sofia împlinește un an! Tăiem moțul, rupem turta și suflăm împreună în lumânare.',
      rsvp: 'Confirmări până pe 30 octombrie',
    },
    art: svg(`
      <path d="M44 70Q38 96 58 124M156 64Q164 94 142 122M28 92Q30 112 46 128" fill="none" stroke="#9BA0C4" stroke-width="1.2"/>
      <ellipse cx="44" cy="52" rx="15" ry="18" fill="#E8A3A6"/><path d="M44 70l-3 4h6Z" fill="#E8A3A6"/>
      <ellipse cx="156" cy="46" rx="15" ry="18" fill="#A9BFE6"/><path d="M156 64l-3 4h6Z" fill="#A9BFE6"/>
      <ellipse cx="28" cy="80" rx="10" ry="12" fill="#E6BE68"/><path d="M28 92l-2 3h4Z" fill="#E6BE68"/>
      <path d="M38 44Q40 38 46 37M150 38Q152 32 158 31" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".7"/>
      <ellipse cx="100" cy="136" rx="52" ry="7" fill="#D8DBEE"/>
      <rect x="60" y="98" width="80" height="36" rx="6" fill="#FFFDF8" stroke="#C9CCE4" stroke-width="1.6"/>
      <path d="M60 104Q60 98 66 98H134Q140 98 140 104V108Q133 116 126 108Q119 116 112 108Q105 116 98 108Q91 116 84 108Q77 116 70 108Q65 114 60 108Z" fill="#E8A3A6"/>
      ${[72, 86, 100, 114, 128].map((x) => `<circle cx="${x}" cy="124" r="2.4" fill="#A9BFE6"/>`).join('')}
      <path d="M95 76L103 68H107V98H101V77L97 80Z" fill="#8E90D0" stroke="#4D4F8C" stroke-width="1.2" stroke-linejoin="round"/>
      ${flame(104, 56)}
      ${sparkle(76, 40, 4, '#E0B45C')}${sparkle(128, 76, 4.5, '#E0B45C')}${sparkle(176, 96, 3.5, '#E8A3A6')}${sparkle(174, 132, 3, '#A9BFE6')}
    `),
  },
  {
    id: 'cununie-verighete',
    name: 'Verighete de aur',
    category: 'Cununie',
    style: 'elegant',
    color: 'sage',
    locales: ['ro'],
    tagline: 'Verighete, sigiliu de ceară și eucalipt.',
    frame: 'arch',
    titleFont: 'serif',
    colors: { bg: '#F7F3E8', ink: '#434937', accent: '#526E4B', soft: '#E8E3D0' },
    defaults: {
      eyebrow: 'Vă invităm la cununia noastră civilă',
      title: 'Diana & Alexandru',
      hosts: 'spun „Da!” în fața celor dragi',
      date: '2027-05-22',
      time: '13:00',
      venue: 'Casa Căsătoriilor Sector 1',
      address: 'Bulevardul Mareșal Averescu 17, București',
      message: 'După ceremonie toastăm împreună la Terasa Kiseleff, de la ora 15:00.',
      rsvp: 'Confirmări până pe 8 mai',
    },
    art: svg(`
      <rect x="46" y="72" width="108" height="68" rx="6" fill="#FFFDF8" stroke="#D2C3A3" stroke-width="1.8"/>
      <path d="M48 74l52 38 52-38" fill="none" stroke="#D2C3A3" stroke-width="1.8" stroke-linejoin="round"/>
      <circle cx="100" cy="112" r="12" fill="#D98E88"/>
      <path d="M100 109c-1.8-2.4-5.4-1.4-5.4 1.2 0 2.4 5.4 5.4 5.4 5.4s5.4-3 5.4-5.4c0-2.6-3.6-3.6-5.4-1.2z" fill="#FFF5F3"/>
      <circle cx="88" cy="54" r="19" fill="none" stroke="#D4AE62" stroke-width="5"/>
      <circle cx="112" cy="54" r="19" fill="none" stroke="#C49A48" stroke-width="5"/>
      ${leaf(44, 62, -45, '#8FA886')}${leaf(38, 78, -25, '#A9C29D')}${leaf(156, 62, 45, '#8FA886')}${leaf(162, 78, 25, '#A9C29D')}
      ${sparkle(100, 22, 5, '#D4AE62')}${sparkle(60, 36, 3.5, '#D4AE62')}${sparkle(140, 36, 3.5, '#D4AE62')}
    `),
  },
  {
    id: 'cununie-sampanie',
    name: 'Toast de cununie',
    category: 'Cununie',
    style: 'elegant',
    color: 'honey',
    locales: ['ro'],
    tagline: 'Cupe de șampanie și bule aurii.',
    frame: 'circle',
    titleFont: 'serif',
    colors: { bg: '#FAF4EB', ink: '#543E29', accent: '#8B5B20', soft: '#F1E3CE' },
    defaults: {
      eyebrow: 'Spunem „Da!”',
      title: 'Irina & Ștefan',
      hosts: 'vă așteaptă la cununia civilă',
      date: '2027-06-26',
      time: '14:00',
      venue: 'Primăria Municipiului Sibiu',
      address: 'Piața Mare 2, Sibiu',
      message: 'Sărbătorim cu șampanie și masă festivă la Restaurantul Grădina Veche.',
      rsvp: 'Confirmă până pe 12 iunie',
    },
    art: svg(`
      <g transform="rotate(-14 82 96)">
        <path d="M68 48H92L88 86Q80 96 72 86Z" fill="#FFFDF8" stroke="#C9A26B" stroke-width="1.8"/>
        <path d="M70 64H90L87 84Q80 92 73 84Z" fill="#F5D88E"/>
        <path d="M80 92V128M68 128H92" stroke="#C9A26B" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <g transform="rotate(14 118 96)">
        <path d="M108 48H132L128 86Q120 96 112 86Z" fill="#FFFDF8" stroke="#C9A26B" stroke-width="1.8"/>
        <path d="M110 64H130L127 84Q120 92 113 84Z" fill="#F5D88E"/>
        <path d="M120 92V128M108 128H132" stroke="#C9A26B" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <circle cx="98" cy="34" r="3" fill="#E6BE68"/><circle cx="106" cy="24" r="2.2" fill="#E6BE68"/><circle cx="92" cy="22" r="2" fill="#E8A9A0"/>
      ${sparkle(100, 44, 6, '#E0B45C')}${sparkle(42, 60, 4.5, '#E0B45C')}${sparkle(160, 60, 4.5, '#E0B45C')}
      ${daisy(44, 134, '#FFFFFF', '#E0B45C')}${daisy(156, 134, '#FFFFFF', '#E0B45C')}
    `),
  },
  {
    id: 'cununie-bujori',
    name: 'Bujori de mai',
    category: 'Cununie',
    style: 'botanical',
    color: 'blush',
    locales: ['ro'],
    tagline: 'Bujori roz legați cu panglică.',
    frame: 'blob',
    titleFont: 'serif',
    colors: { bg: '#FCF0F1', ink: '#5A393D', accent: '#944C57', soft: '#F5DCE0' },
    defaults: {
      eyebrow: 'Vă invităm cu drag la cununie',
      title: 'Bianca & Tudor',
      hosts: 'alături de familie și prieteni apropiați',
      date: '2027-05-09',
      time: '12:30',
      venue: 'Starea Civilă Cluj-Napoca',
      address: 'Strada Moților 5, Cluj-Napoca',
      message: 'Vă așteptăm apoi la prânz și șampanie la Bistro Grădina Botanică.',
      rsvp: 'Confirmă până pe 25 aprilie',
    },
    art: svg(`
      <path d="M100 100V146M96 108L82 142M104 108L118 142" stroke="#7F9A72" stroke-width="2.2" stroke-linecap="round"/>
      ${leaf(62, 102, -40, '#8FA886')}${leaf(138, 102, 40, '#8FA886')}${leaf(68, 72, -60, '#A9C29D')}${leaf(132, 72, 60, '#A9C29D')}
      ${rose(76, 86, 17, '#F5C4CC', '#C97A88')}${rose(124, 86, 17, '#F5C4CC', '#C97A88')}${rose(100, 68, 21, '#EC9FAA', '#B86272')}
      <ellipse cx="90" cy="122" rx="10" ry="5" transform="rotate(-18 90 122)" fill="none" stroke="#D98E88" stroke-width="3.2"/>
      <ellipse cx="110" cy="122" rx="10" ry="5" transform="rotate(18 110 122)" fill="none" stroke="#D98E88" stroke-width="3.2"/>
      ${sparkle(42, 42, 4.5, '#E0B45C')}${sparkle(158, 42, 4.5, '#E0B45C')}${sparkle(100, 26, 4, '#D98E88')}
    `),
  },
  {
    id: 'cununie-seara',
    name: 'Seară de gală',
    category: 'Cununie',
    style: 'elegant',
    color: 'dark',
    locales: ['ro'],
    tagline: 'Arcadă aurie pe fond verde smarald.',
    frame: 'rect',
    titleFont: 'serif',
    dark: true,
    colors: { bg: '#243430', ink: '#F4EFE2', accent: '#E2BE74', soft: '#30443F' },
    defaults: {
      eyebrow: 'Cununie civilă și cină festivă',
      title: 'Mara & Cristian',
      hosts: 'vă invită să sărbătorim împreună',
      date: '2027-09-18',
      time: '16:00',
      venue: 'Palatul Culturii',
      address: 'Piața Ștefan cel Mare și Sfânt 1, Iași',
      message: 'Cununia în grădina palatului, urmată de cină și muzică live de la ora 18:30.',
      rsvp: 'Confirmări până pe 1 septembrie',
    },
    art: svg(`
      <path d="M54 142V76Q54 32 100 32Q146 32 146 76V142" fill="none" stroke="#E2BE74" stroke-width="2.4"/>
      <path d="M64 142V78Q64 42 100 42Q136 42 136 78V142" fill="none" stroke="#E2BE74" stroke-width="1" opacity=".6"/>
      ${leaf(56, 120, -45, '#7FA68C')}${leaf(54, 96, -30, '#96B8A1')}${leaf(144, 120, 45, '#7FA68C')}${leaf(146, 96, 30, '#96B8A1')}
      <circle cx="90" cy="96" r="14" fill="none" stroke="#E2BE74" stroke-width="3.6"/>
      <circle cx="110" cy="96" r="14" fill="none" stroke="#D1A95A" stroke-width="3.6"/>
      ${sparkle(100, 62, 6, '#E2BE74')}${sparkle(32, 42, 4, '#F4EFE2')}${sparkle(168, 46, 4.5, '#E2BE74')}${sparkle(166, 124, 3, '#F4EFE2')}
    `),
  },
];

// Later templates in a category inherit unset sample text from the category's first template, in each language.
const categoryDefaults = {};
const roCategoryDefaults = {};
TEMPLATES.forEach((t) => {
  if (!categoryDefaults[t.category]) categoryDefaults[t.category] = t.defaults;
  else t.defaults = { ...categoryDefaults[t.category], ...t.defaults };

  const ro = RO_TEMPLATE_COPY[t.id];
  if (ro) {
    const merged = roCategoryDefaults[t.category] ? { ...roCategoryDefaults[t.category], ...ro.defaults } : ro.defaults;
    if (!roCategoryDefaults[t.category]) roCategoryDefaults[t.category] = merged;
    t.ro = { ...ro, defaults: merged };
  }
});

const EN_CATEGORIES = [
  ...new Set(TEMPLATES.filter((t) => !t.locales || t.locales.includes('en')).map((t) => t.category)),
];
const RO_CATEGORIES = [
  'Wedding',
  'Cununie',
  'Botez',
  'Moț',
  'Birthday',
  'Housewarming',
  'Graduation',
  'Baby shower',
  'Brunch',
];

// Occasions in the order their first template appears on English pages.
export const CATEGORIES = EN_CATEGORIES;

// Accent swatches. Templates marked dark render each swatch's light variant so text stays readable.
export const ACCENTS = [
  { hex: '#A44E47', name: 'Rose', light: '#EBA59E' },
  { hex: '#52704C', name: 'Sage', light: '#A9C99F' },
  { hex: '#4F6993', name: 'Dusk blue', light: '#A9BFE6' },
  { hex: '#8A5F18', name: 'Honey', light: '#E2BC72' },
  { hex: '#7A5A9A', name: 'Lilac', light: '#CDB4EA' },
  { hex: '#2F3D35', name: 'Evergreen', light: '#A8D1B8' },
];

// The text blocks of a card that a host styles in the editor's Design step, and the choices for each style property.
// A block's style holds any of font, size and color, and a property it leaves out keeps the template's look. The
// details block is the date, the venue and the address. font names a face of css/fonts.css, size counts steps from the
// template's size, and color is the template's ink or its accent, whose contrast check-contrast.js checks.
export const TEXT_BLOCKS = ['eyebrow', 'title', 'hosts', 'details', 'message', 'rsvp'];
export const TEXT_STYLE = {
  font: ['serif', 'display', 'script', 'sans'],
  size: [-2, -1, 1, 2],
  color: ['ink', 'accent'],
};
const FONT_FACES = {
  serif: 'font-family:var(--font-serif);font-style:italic;font-weight:600',
  display: 'font-family:var(--font-display);font-style:normal;font-weight:500',
  script: 'font-family:var(--font-script);font-style:normal;font-weight:600',
  sans: 'font-family:var(--font-body);font-style:normal;font-weight:700',
};
const SIZE_SCALES = { '-2': 0.8, '-1': 0.9, 1: 1.12, 2: 1.25 };

// The style attribute of a block from d.styles, or empty when the block keeps the template's look. css/styles.css
// multiplies each block's font size by --block-scale.
function blockStyle(d, block) {
  const s = d.styles?.[block];
  if (!s) return '';
  const rules = [
    FONT_FACES[s.font],
    SIZE_SCALES[s.size] && `--block-scale:${SIZE_SCALES[s.size]}`,
    TEXT_STYLE.color.includes(s.color) && `color:var(--i-${s.color})`,
  ].filter(Boolean);
  return rules.length ? ` style="${rules.join(';')}"` : '';
}

// The template feed filters by these values of each template's style and color, in this order. i18n.js holds their
// labels, and css/styles.css colors the swatch of each color filter.
export const TEMPLATE_STYLES = ['playful', 'botanical', 'elegant', 'cozy'];
export const TEMPLATE_COLORS = ['blush', 'sage', 'blue', 'lilac', 'honey', 'terracotta', 'ivory', 'dark'];

// Whether a template, or a feed card's dataset, passes every filter of the template feed. filters maps occasion, style
// and color to the template's category, style or color key, or to 'all', which passes every template.
/**
 * @param {{ category?: string, style?: string, color?: string }} template
 * @param {{ occasion: string, style: string, color: string }} filters
 */
export const matchesFilters = (template, { occasion, style, color }) =>
  (occasion === 'all' || template.category === occasion) &&
  (style === 'all' || template.style === style) &&
  (color === 'all' || template.color === color);

// The social preview card fans out these three contrasting occasions.
// scripts/og-card.html positions exactly three cards; check-invite.js asserts the count.
export const HERO_TEMPLATES = ['birthday', 'wedding', 'baby'];
export const RO_HERO_TEMPLATES = ['wedding', 'botez-porumbel', 'birthday'];
// The botanical cards that the home page hero fans out, from back to front, in each language.
export const HERO_FAN = {
  en: ['plant-parent', 'blush-roses', 'wedding'],
  ro: ['botez-porumbel', 'blush-roses', 'wedding'],
};

// The editor opens this template when a link or draft names none or an unknown one.
export const DEFAULT_TEMPLATE = 'birthday';

// The template galleries badge these templates as popular.
export const POPULAR_TEMPLATES = ['birthday', 'wedding'];
export const RO_POPULAR_TEMPLATES = ['wedding', 'botez-porumbel', 'cununie-verighete', 'birthday'];

/** @param {string} [lang] */
export const categoriesFor = (lang = 'en') => (normalizeLang(lang) === 'ro' ? RO_CATEGORIES : EN_CATEGORIES);

/** @param {string} [lang] */
export const heroTemplatesFor = (lang = 'en') => (normalizeLang(lang) === 'ro' ? RO_HERO_TEMPLATES : HERO_TEMPLATES);

/** @param {string} [lang] */
export const popularTemplatesFor = (lang = 'en') =>
  normalizeLang(lang) === 'ro' ? RO_POPULAR_TEMPLATES : POPULAR_TEMPLATES;

/**
 * Returns a template with its localized display name, tagline and sample defaults for lang.
 * @param {(typeof TEMPLATES)[number]} template
 * @param {string} [lang]
 */
export function localizeTemplate(template, lang = 'en') {
  if (normalizeLang(lang) !== 'ro' || !template.ro) return template;
  return { ...template, name: template.ro.name, tagline: template.ro.tagline, defaults: template.ro.defaults };
}

/**
 * Templates available on the given locale's landing page and editor picker.
 * Romanian leads with one representative template per local occasion before listing the rest.
 * @param {string} [lang]
 */
export function templatesFor(lang = 'en') {
  const code = normalizeLang(lang);
  if (code === 'en') return TEMPLATES.filter((t) => !t.locales || t.locales.includes('en'));
  const byCategory = new Map(RO_CATEGORIES.map((c) => [c, []]));
  for (const t of TEMPLATES) {
    if (!t.locales || t.locales.includes('ro')) byCategory.get(t.category)?.push(localizeTemplate(t, 'ro'));
  }
  const ordered = [];
  const maxLen = Math.max(...[...byCategory.values()].map((list) => list.length));
  for (let i = 0; i < maxLen; i += 1) {
    for (const c of RO_CATEGORIES) {
      const item = byCategory.get(c)[i];
      if (item) ordered.push(item);
    }
  }
  return ordered;
}

// The site path of a template's link preview image, a 1200 by 630 JPEG that pnpm previews writes into public/, or
// null for an id that names no template.
export const linkPreviewPath = (id) => (TEMPLATES.some((t) => t.id === id) ? `previews/${id}.jpg` : null);

export function getTemplate(id, lang = 'en') {
  const found = TEMPLATES.find((t) => t.id === id) || TEMPLATES.find((t) => t.id === DEFAULT_TEMPLATE);
  return localizeTemplate(found, lang);
}

export function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

export function formatDate(iso, locale) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatTime(hhmm, locale) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  const isRo = typeof locale === 'string' && locale.toLowerCase().startsWith('ro');
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(
    locale,
    isRo ? { hour: '2-digit', minute: '2-digit', hour12: false } : { hour: 'numeric', minute: '2-digit' },
  );
}

// The date and time as one line, such as "Saturday, June 12, 2027 at 4:00 PM", or empty without either.
export function formatWhen(date, time, locale) {
  const dateText = formatDate(date, locale);
  const timeText = formatTime(time, locale);
  const isRo = typeof locale === 'string' && locale.toLowerCase().startsWith('ro');
  return isRo
    ? [dateText, timeText ? `ora ${timeText}` : ''].filter(Boolean).join(', ')
    : [dateText, timeText].filter(Boolean).join(' at ');
}

// The guest view's list items for the sub-events of a record from makeInviteData, in order: each name, its date and
// time, and its venue, leaving out empty lines. Empty without sub-events. locale formats as in renderInvite.
export function renderSchedule(d, locale) {
  return (d.subEvents ?? [])
    .map((s) => {
      const when = formatWhen(s.date, s.time, locale);
      return `<li class="schedule-item">
        ${s.name ? `<h3 class="schedule-name">${escapeHtml(s.name)}</h3>` : ''}
        ${when ? `<p class="schedule-when">${escapeHtml(when)}</p>` : ''}
        ${s.venue ? `<p class="schedule-venue">${escapeHtml(s.venue)}</p>` : ''}
      </li>`;
    })
    .join('');
}

// The card colors as rendered: a known accent swatch replaces the template accent.
export function inviteColors(template, accentHex) {
  const c = template.colors;
  const swatch = ACCENTS.find((a) => a.hex === accentHex);
  return { bg: c.bg, ink: c.ink, accent: swatch ? swatch[template.dark ? 'light' : 'hex'] : c.accent, soft: c.soft };
}

// d: a record from makeInviteData (js/invite.js). Its styles change the font, size and color of each text block.
// The card sizes in container units, so it renders inside its .invite-wrap container:
// a link when href is set, a <span> when inline is set for use inside a <label>, otherwise a <div>.
// label becomes the container's aria-label. decorative hides a sample thumbnail from screen readers.
// locale formats the date and time; it defaults to the browser's, and scripts/pages.js fixes it so its output is
// stable.
// Pages insert the result with mountInvites (js/mount.js), which also fits the text.
/**
 * @param {(typeof TEMPLATES)[number]} template
 * @param {Record<string, any>} d
 * @param {{ href?: string, label?: string, inline?: boolean, decorative?: boolean, locale?: string }} [options]
 */
export function renderInvite(template, d, { href, label, inline, decorative, locale } = {}) {
  const c = inviteColors(template, d.accent);
  const style = `--i-bg:${c.bg};--i-ink:${c.ink};--i-accent:${c.accent};--i-soft:${c.soft}`;
  const when = formatWhen(d.date, d.time, locale);
  const details = blockStyle(d, 'details');
  const tag = href ? 'a' : inline ? 'span' : 'div';
  const attrs =
    (href ? ` href="${escapeHtml(href)}"` : '') +
    (label ? ` aria-label="${escapeHtml(label)}"` : '') +
    (decorative ? ' aria-hidden="true"' : '');

  return `<${tag} class="invite-wrap"${attrs}>
    <article class="invite font-${template.titleFont}" style="${style}">
      <div class="invite-frame frame-${template.frame}">${template.art}</div>
      <div class="invite-body">
        ${d.eyebrow ? `<p class="invite-eyebrow"${blockStyle(d, 'eyebrow')}>${escapeHtml(d.eyebrow)}</p>` : ''}
        <h3 class="invite-title"${blockStyle(d, 'title')}>${escapeHtml(d.title)}</h3>
        ${d.hosts ? `<p class="invite-hosts"${blockStyle(d, 'hosts')}>${escapeHtml(d.hosts)}</p>` : ''}
        <div class="invite-rule" aria-hidden="true"><span></span></div>
        ${when ? `<p class="invite-when"${details}>${escapeHtml(when)}</p>` : ''}
        ${d.venue ? `<p class="invite-venue"${details}>${escapeHtml(d.venue)}</p>` : ''}
        ${d.address ? `<p class="invite-address"${details}>${escapeHtml(d.address)}</p>` : ''}
        ${d.message ? `<p class="invite-message"${blockStyle(d, 'message')}>${escapeHtml(d.message)}</p>` : ''}
        ${d.rsvp ? `<p class="invite-rsvp"${blockStyle(d, 'rsvp')}>${escapeHtml(d.rsvp)}</p>` : ''}
      </div>
    </article></${tag}>`;
}
