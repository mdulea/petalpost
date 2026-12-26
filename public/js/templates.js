// The template catalog shared by every page, the server and the scripts. card.js draws a template's card on a canvas.
import { COLOR_LABELS, STYLE_LABELS, categoryLabel, normalizeLang } from './i18n.js';
import { RO_TEMPLATE_COPY } from './templates-ro.js';

// Each template's artwork is public/art/<id>.webp, a 2:3 sheet. bounds are the top, the bottom and the width of its
// text area on an 800 by 1200 card, and typeface picks the title's face in card.js. colors.bg is the median color of
// the artwork behind the text, which check-contrast.js reads. dark marks artwork that takes the light accents.
export const TEMPLATES = [
  {
    id: 'serena',
    name: 'Serena Rose',
    category: 'Wedding',
    style: 'botanical',
    color: 'blush',
    tagline: 'Garden roses under a gilded arch.',
    typeface: 'script',
    bounds: [246, 955, 466],
    colors: { bg: '#f7f0e5', ink: '#541e2d', accent: '#842038' },
    defaults: {
      eyebrow: 'Together with their families',
      title: 'Sofia & Luca',
      hosts: 'invite you to their wedding',
      date: '2027-06-12',
      time: '16:00',
      venue: 'Villa Serena',
      address: 'Lake Como, Italy',
      message: '',
      rsvp: '',
    },
  },
  {
    id: 'confetti',
    name: 'Birthday confetti',
    category: 'Birthday',
    style: 'playful',
    color: 'blush',
    tagline: 'Pink, gold and ready for cake.',
    typeface: 'display',
    bounds: [315, 965, 550],
    colors: { bg: '#f5e6e2', ink: '#60312d', accent: '#ab3746' },
    defaults: {
      eyebrow: "You're invited to",
      title: 'Mia turns six',
      hosts: 'A birthday party',
      date: '2027-05-22',
      time: '14:00',
      venue: 'Rose Garden',
      address: '24 Willow Lane',
      message: 'Bring your best party hat!',
      rsvp: 'Please reply by May 15',
    },
  },
  {
    id: 'cloud',
    name: 'Over the moon',
    category: 'Baby shower',
    style: 'playful',
    color: 'blue',
    tagline: 'A golden moon among soft clouds.',
    typeface: 'script',
    bounds: [361, 941, 603],
    colors: { bg: '#cbdaec', ink: '#293f5c', accent: '#305581' },
    defaults: {
      eyebrow: 'A little one is on the way',
      title: 'Baby shower',
      hosts: 'for Emma',
      date: '2027-04-04',
      time: '11:30',
      venue: 'The Garden Room',
      address: '7 Maple Road',
      message: '',
      rsvp: 'Kindly reply by March 24',
    },
  },
  {
    id: 'amalfi',
    name: 'Amalfi morning',
    category: 'Brunch',
    style: 'botanical',
    color: 'honey',
    tagline: 'Lemons, blue tiles and a sea view.',
    typeface: 'display',
    bounds: [482, 1090, 585],
    colors: { bg: '#f4ecd8', ink: '#32452d', accent: '#244983' },
    defaults: {
      eyebrow: 'Please join us for',
      title: 'Sunday brunch',
      hosts: 'with Ella & James',
      date: '2027-08-08',
      time: '10:30',
      venue: 'The Lemon Terrace',
      address: '38 Olive Street',
      message: 'Fresh pastries and mimosas',
      rsvp: 'Please reply by August 1',
    },
  },
  {
    id: 'honours',
    name: 'With honours',
    category: 'Graduation',
    style: 'elegant',
    color: 'dark',
    tagline: 'Gold laurels on deep green.',
    dark: true,
    typeface: 'roman',
    bounds: [320, 976, 558],
    colors: { bg: '#0b192f', ink: '#fff8e6', accent: '#f6cc85' },
    defaults: {
      eyebrow: 'Class of 2027',
      title: 'Graduation',
      hosts: 'honoring Alex Morgan',
      date: '2027-06-25',
      time: '17:00',
      venue: 'The Library Hall',
      address: '28 College Lane',
      message: 'Dinner to follow',
      rsvp: 'Please reply by June 10',
    },
  },
  {
    id: 'casa',
    name: 'Casa Toscana',
    category: 'Housewarming',
    style: 'cozy',
    color: 'sage',
    tagline: 'A Tuscan house among the cypresses.',
    typeface: 'italic',
    bounds: [201, 750, 600],
    colors: { bg: '#f8efd6', ink: '#344629', accent: '#7e3a25' },
    defaults: {
      eyebrow: 'Welcome to',
      title: 'Our new home',
      hosts: 'Sophie & Arthur',
      date: '2027-09-11',
      time: '13:00',
      venue: '14 Orchard Lane',
      address: 'Cambridge',
      message: '',
      rsvp: '',
    },
  },
  {
    id: 'birthday',
    name: 'Balloon Bash',
    category: 'Birthday',
    style: 'playful',
    color: 'blush',
    tagline: 'Bright, bouncy, full of cake.',
    typeface: 'modern',
    bounds: [454, 965, 574],
    colors: { bg: '#f3e3e2', ink: '#5a3a35', accent: '#a14b44' },
    defaults: {
      title: 'Mia turns seven',
      hosts: 'Join Mia and her family',
      date: '2027-12-11',
      venue: 'Willow Park Pavilion',
      address: '24 Willow Lane, Portland',
      message: 'Cake, games and a piñata. Bring your best party hat.',
      rsvp: 'RSVP to Ana by December 5',
    },
  },
  {
    id: 'wedding',
    name: 'Sage Vows',
    category: 'Wedding',
    style: 'botanical',
    color: 'sage',
    tagline: 'Soft greenery and golden rings.',
    typeface: 'roman',
    bounds: [210, 907, 583],
    colors: { bg: '#ecebe0', ink: '#3e4a39', accent: '#52704c' },
    defaults: {
      title: 'Elena & Tomas',
      hosts: 'request the pleasure of your company',
      date: '2027-06-19',
      time: '16:30',
      venue: 'The Orchard House',
      address: '118 Cedar Hill Road, Hudson, NY',
      message: 'Ceremony in the garden, followed by dinner and dancing.',
      rsvp: 'Kindly reply by May 1',
    },
  },
  {
    id: 'baby',
    name: 'Little Moon',
    category: 'Baby shower',
    style: 'playful',
    color: 'blue',
    tagline: 'Sleepy clouds and starlight.',
    dark: true,
    typeface: 'italic',
    bounds: [399, 971, 534],
    colors: { bg: '#0f2448', ink: '#faf5ec', accent: '#ffde99' },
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
  },
  {
    id: 'brunch',
    name: 'Garden Tea',
    category: 'Brunch',
    style: 'botanical',
    color: 'honey',
    tagline: 'Daisies, teapots, slow mornings.',
    typeface: 'italic',
    bounds: [478, 1087, 598],
    colors: { bg: '#efe9d7', ink: '#56432e', accent: '#8a5f18' },
    defaults: {
      eyebrow: 'Come for tea and cake',
      title: 'Spring garden brunch',
      hosts: 'hosted by Margot',
      date: '2027-04-17',
      venue: "Margot's back garden",
      address: '41 Primrose Avenue, Bath',
      message: 'Scones, lemon cake and the first flowers of the year.',
      rsvp: 'Text Margot by April 10',
    },
  },
  {
    id: 'graduation',
    name: 'Gold Tassel',
    category: 'Graduation',
    style: 'elegant',
    color: 'dark',
    tagline: 'Evergreen, cream and a touch of gold.',
    dark: true,
    typeface: 'roman',
    bounds: [352, 976, 558],
    colors: { bg: '#0a291c', ink: '#f6efe0', accent: '#e2c27a' },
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
  },
  {
    id: 'housewarming',
    name: 'Home Sweet',
    category: 'Housewarming',
    style: 'cozy',
    color: 'terracotta',
    tagline: 'Terracotta roof, warm windows.',
    typeface: 'italic',
    bounds: [416, 1027, 555],
    colors: { bg: '#ede1d5', ink: '#573a2a', accent: '#95532f' },
    defaults: {
      eyebrow: 'We finally have a porch',
      title: 'Come warm our new home',
      hosts: 'love, Priya and Sam',
      date: '2027-11-20',
      time: '19:00',
      venue: 'Our new place',
      address: '3 Birch Row, Apt 2, Denver',
      message: 'Snacks, drinks and a grand tour of all four rooms.',
      rsvp: 'Let us know by November 14',
    },
  },
  {
    id: 'sprinkle-cake',
    name: 'Sprinkle Cake',
    category: 'Birthday',
    style: 'playful',
    color: 'sage',
    tagline: 'Three tiers and a mint plate.',
    typeface: 'display',
    bounds: [416, 1027, 555],
    colors: { bg: '#dfe9e3', ink: '#2f4a41', accent: '#356b59' },
    defaults: {
      title: 'Theo is turning 30',
      hosts: 'drinks are on Theo',
      date: '2027-03-13',
      time: '20:00',
      venue: 'The Copper Room',
      address: '210 King Street, Toronto',
      message: 'Cake, games and a piñata. Bring your best party hat.',
      rsvp: 'RSVP to Theo by March 6',
    },
  },
  {
    id: 'party-hats',
    name: 'Party Hats',
    category: 'Birthday',
    style: 'playful',
    color: 'lilac',
    tagline: 'Pompoms, streamers, confetti.',
    typeface: 'modern',
    bounds: [170, 797, 552],
    colors: { bg: '#e9e5f0', ink: '#45385e', accent: '#5f4890' },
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
  },
  {
    id: 'gift-wrapped',
    name: 'Gift Wrapped',
    category: 'Birthday',
    style: 'playful',
    color: 'terracotta',
    tagline: 'A pile of presents and bows.',
    typeface: 'script',
    bounds: [416, 1027, 555],
    colors: { bg: '#f4e7de', ink: '#5b3a28', accent: '#9a4f2e' },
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
  },
  {
    id: 'blush-roses',
    name: 'Blush Roses',
    category: 'Wedding',
    style: 'botanical',
    color: 'blush',
    tagline: 'A bouquet of garden roses.',
    typeface: 'display',
    bounds: [246, 955, 466],
    colors: { bg: '#f2e7e6', ink: '#5a3a3c', accent: '#97505a' },
    defaults: {
      title: 'Ines & David',
      hosts: 'request the pleasure of your company',
      date: '2027-09-11',
      time: '15:00',
      venue: 'Villa Rosa',
      address: 'Via dei Fiori 12, Florence',
      message: 'Ceremony in the garden, followed by dinner and dancing.',
      rsvp: 'Kindly reply by July 31',
    },
  },
  {
    id: 'midnight-garden',
    name: 'Midnight Garden',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Navy sky, gold moon, white blooms.',
    dark: true,
    typeface: 'display',
    bounds: [246, 955, 466],
    colors: { bg: '#0b192f', ink: '#f3eee2', accent: '#d9b96b' },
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
  },
  {
    id: 'lavender-fields',
    name: 'Lavender Fields',
    category: 'Wedding',
    style: 'botanical',
    color: 'lilac',
    tagline: 'A tied bundle of lavender.',
    typeface: 'display',
    bounds: [391, 1029, 636],
    colors: { bg: '#e9e6ee', ink: '#433c57', accent: '#5e4f88' },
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
  },
  {
    id: 'candlelight-vows',
    name: 'Candlelight Vows',
    category: 'Wedding',
    style: 'elegant',
    color: 'ivory',
    tagline: 'Ivory tapers, warm brass and greenery.',
    typeface: 'script',
    bounds: [245, 953, 515],
    colors: { bg: '#efe8da', ink: '#2c2a27', accent: '#6e5835' },
    defaults: {
      title: 'Clara & Julian',
      hosts: 'invite you to an evening wedding',
      date: '2027-10-16',
      time: '18:00',
      venue: 'The Conservatory Hall',
      address: '88 Elm Street, Boston',
      message: 'Black tie optional. Cocktails, dinner and dancing to follow.',
      rsvp: 'Kindly reply by September 1',
    },
  },
  {
    id: 'ceremony-arch',
    name: 'Ceremony Arch',
    category: 'Wedding',
    style: 'botanical',
    color: 'ivory',
    tagline: 'A draped floral arch for the vows.',
    typeface: 'display',
    bounds: [450, 1086, 595],
    colors: { bg: '#f0ece6', ink: '#3f3833', accent: '#7b5249' },
    defaults: {
      eyebrow: 'The honor of your presence',
      title: 'Nadia & Lucas',
      hosts: 'as they exchange their vows',
      date: '2027-05-22',
      venue: 'Cedar Brook Chapel',
      address: '412 Meadow Lane, Napa',
      message: 'Garden ceremony under the arch, followed by cocktails on the lawn.',
      rsvp: 'Kindly reply by April 10',
    },
  },
  {
    id: 'tiered-cake',
    name: 'Tiered Cake',
    category: 'Wedding',
    style: 'elegant',
    color: 'blush',
    tagline: 'Three frosted tiers, roses and a gold heart.',
    typeface: 'script',
    bounds: [170, 797, 552],
    colors: { bg: '#f5efea', ink: '#4c3532', accent: '#8c4c52' },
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
  },
  {
    id: 'olive-terracotta',
    name: 'Olive & Terracotta',
    category: 'Wedding',
    style: 'botanical',
    color: 'terracotta',
    tagline: 'Sunlit hills, terracotta arch and olive sprigs.',
    typeface: 'script',
    bounds: [201, 750, 600],
    colors: { bg: '#f5ede7', ink: '#4a3227', accent: '#994a31' },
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
  },
  {
    id: 'velvet-toast',
    name: 'Velvet Toast',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Deep burgundy velvet and a champagne tower.',
    dark: true,
    typeface: 'roman',
    bounds: [370, 1022, 588],
    colors: { bg: '#351e23', ink: '#f8f1e7', accent: '#e6c278' },
    defaults: {
      title: 'Maya & Daniel',
      hosts: 'invite you to toast and dance',
      date: '2027-11-13',
      time: '19:00',
      venue: 'The Grand Ballroom',
      address: '210 Mercer Street, New York',
      message: 'Evening ceremony, champagne tower and late-night dancing.',
      rsvp: 'Kindly reply by October 1',
    },
  },
  {
    id: 'emerald-candelabra',
    name: 'Emerald Candelabra',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Forest velvet and a glowing brass candelabra.',
    dark: true,
    typeface: 'script',
    bounds: [352, 976, 558],
    colors: { bg: '#073228', ink: '#f6f1e6', accent: '#e4c178' },
    defaults: {
      title: 'Sienna & Julian',
      hosts: 'invite you to a candlelit wedding',
      date: '2027-12-04',
      time: '18:30',
      venue: 'The Glass Conservatory',
      address: '140 Park Avenue, Chicago',
      message: 'Black tie optional. Ceremony at dusk, dinner and dancing to follow.',
      rsvp: 'Kindly reply by October 20',
    },
  },
  {
    id: 'noir-laurel',
    name: 'Noir Laurel',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Espresso velvet with a gold laurel crest.',
    dark: true,
    typeface: 'roman',
    bounds: [320, 976, 558],
    colors: { bg: '#0e0c0b', ink: '#f7f2ea', accent: '#e2c07a' },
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
  },
  {
    id: 'velvet-roses',
    name: 'Velvet Roses',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Wine velvet roses tied in gold ribbon.',
    dark: true,
    typeface: 'script',
    bounds: [246, 955, 466],
    colors: { bg: '#3c0515', ink: '#f8f1e7', accent: '#e6c278' },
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
  },
  {
    id: 'gala-chandelier',
    name: 'Gala Chandelier',
    category: 'Wedding',
    style: 'elegant',
    color: 'dark',
    tagline: 'Plum velvet and a crystal chandelier.',
    dark: true,
    typeface: 'roman',
    bounds: [352, 976, 558],
    colors: { bg: '#200f35', ink: '#f7f1eb', accent: '#e6c47e' },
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
  },
  {
    id: 'duckling',
    name: 'Rubber Duck',
    category: 'Baby shower',
    style: 'playful',
    color: 'honey',
    tagline: 'Bath time, bubbles, sunshine yellow.',
    typeface: 'modern',
    bounds: [170, 797, 552],
    colors: { bg: '#f7efd7', ink: '#5a4a22', accent: '#82610e' },
    defaults: {
      eyebrow: 'Please join us for a baby shower',
      title: 'A little duck is on the way',
      hosts: 'honoring Maya',
      date: '2027-03-20',
      time: '13:00',
      venue: 'The Sunroom',
      address: '88 Brook Lane, Austin',
      message: 'Brunch, tiny socks and sweet wishes for the little one.',
      rsvp: 'RSVP to Jess by March 12',
    },
  },
  {
    id: 'bunny-hop',
    name: 'Bunny Hop',
    category: 'Baby shower',
    style: 'playful',
    color: 'blush',
    tagline: 'Floppy ears and a garden of blooms.',
    typeface: 'italic',
    bounds: [416, 1027, 555],
    colors: { bg: '#f2e5e5', ink: '#5c3b40', accent: '#954a5c' },
    defaults: {
      eyebrow: 'Please join us for a baby shower',
      title: 'Some bunny is coming',
      hosts: 'a shower for Olivia',
      date: '2027-04-10',
      time: '12:00',
      venue: 'Peony Tea House',
      address: '7 Bloom Street, Boston',
      message: 'Brunch, tiny socks and sweet wishes for the little one.',
      rsvp: 'RSVP to Nina by April 2',
    },
  },
  {
    id: 'little-bear',
    name: 'Little Bear',
    category: 'Baby shower',
    style: 'playful',
    color: 'ivory',
    tagline: 'A teddy holding a balloon.',
    typeface: 'display',
    bounds: [408, 975, 512],
    colors: { bg: '#eae5db', ink: '#4f3d2e', accent: '#7a5636' },
    defaults: {
      eyebrow: 'Please join us for a baby shower',
      title: 'Beary excited for baby Leo',
      hosts: 'a shower for Hana and Ken',
      date: '2027-02-27',
      time: '14:00',
      venue: 'Maple Hall',
      address: '302 Elm Avenue, Minneapolis',
      message: 'Brunch, tiny socks and sweet wishes for the little one.',
      rsvp: 'RSVP to Aiko by February 20',
    },
  },
  {
    id: 'pancake-stack',
    name: 'Pancake Stack',
    category: 'Brunch',
    style: 'cozy',
    color: 'honey',
    tagline: 'Butter, syrup, fresh berries.',
    typeface: 'display',
    bounds: [170, 797, 552],
    colors: { bg: '#f8eddf', ink: '#5a3e22', accent: '#8a5413' },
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
  },
  {
    id: 'citrus-morning',
    name: 'Citrus Morning',
    category: 'Brunch',
    style: 'playful',
    color: 'honey',
    tagline: 'Lemon and orange slices.',
    typeface: 'modern',
    bounds: [408, 975, 512],
    colors: { bg: '#f4eed9', ink: '#4c4322', accent: '#8a5210' },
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
  },
  {
    id: 'coffee-croissant',
    name: 'Coffee and Croissant',
    category: 'Brunch',
    style: 'cozy',
    color: 'ivory',
    tagline: 'A latte heart and a warm pastry.',
    typeface: 'italic',
    bounds: [416, 1027, 555],
    colors: { bg: '#ebe3da', ink: '#4a3426', accent: '#7a4e33' },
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
  },
  {
    id: 'diploma-blue',
    name: 'Diploma Blue',
    category: 'Graduation',
    style: 'elegant',
    color: 'blue',
    tagline: 'A scroll, a seal and laurels.',
    typeface: 'roman',
    bounds: [416, 1027, 555],
    colors: { bg: '#e5e8ee', ink: '#273452', accent: '#34508a' },
    defaults: {
      eyebrow: 'Join us to celebrate',
      title: 'Dr. Maya Chen',
      hosts: 'on earning her PhD',
      date: '2027-05-22',
      venue: 'Faculty Club Terrace',
      address: '1 University Drive, Ann Arbor',
      message: 'Six years of research, one evening of cake and toasts.',
      rsvp: 'RSVP to Wei by May 14',
    },
  },
  {
    id: 'bright-future',
    name: 'Bright Future',
    category: 'Graduation',
    style: 'playful',
    color: 'terracotta',
    tagline: 'Sunrise over green hills.',
    typeface: 'modern',
    bounds: [170, 797, 552],
    colors: { bg: '#f6eae0', ink: '#57331f', accent: '#9c4522' },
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
  },
  {
    id: 'bookworm',
    name: 'Bookworm',
    category: 'Graduation',
    style: 'cozy',
    color: 'sage',
    tagline: 'A stack of books and an apple.',
    typeface: 'display',
    bounds: [241, 797, 552],
    colors: { bg: '#eaede5', ink: '#33412c', accent: '#4a6a30' },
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
  },
  {
    id: 'plant-parent',
    name: 'Plant Parent',
    category: 'Housewarming',
    style: 'botanical',
    color: 'sage',
    tagline: 'Three pots on a sunny shelf.',
    typeface: 'script',
    bounds: [416, 1027, 555],
    colors: { bg: '#e5ebe2', ink: '#2f4331', accent: '#41693f' },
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
  },
  {
    id: 'new-keys',
    name: 'New Keys',
    category: 'Housewarming',
    style: 'cozy',
    color: 'honey',
    tagline: 'A key ring with a heart tag.',
    typeface: 'italic',
    bounds: [416, 1027, 555],
    colors: { bg: '#f2e9dc', ink: '#563c23', accent: '#875a22' },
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
  },
  {
    id: 'cozy-window',
    name: 'Cozy Window',
    category: 'Housewarming',
    style: 'cozy',
    color: 'dark',
    tagline: 'A glowing window and a sleepy cat.',
    dark: true,
    typeface: 'display',
    bounds: [241, 797, 552],
    colors: { bg: '#262d3a', ink: '#f4eadb', accent: '#e8b866' },
    defaults: {
      eyebrow: 'Lights on, door open',
      title: 'Come see our cozy nest',
      hosts: 'Mira, Tom and Biscuit the cat',
      date: '2027-12-04',
      time: '19:00',
      venue: 'Our place',
      address: '9 Lantern Lane, Burlington, VT',
      message: 'Mulled cider, board games and a very friendly cat.',
      rsvp: 'RSVP to Mira by November 28',
    },
  },
  {
    id: 'botez-porumbel',
    name: 'Porumbel alb',
    category: 'Botez',
    style: 'botanical',
    color: 'blue',
    tagline: 'Porumbel alb, ramură de măslin și cer senin.',
    locales: ['ro'],
    typeface: 'script',
    bounds: [352, 976, 558],
    colors: { bg: '#e7ebee', ink: '#2f4054', accent: '#4a658a' },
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
  },
  {
    id: 'botez-ingeras',
    name: 'Nori și stele',
    category: 'Botez',
    style: 'playful',
    color: 'honey',
    tagline: 'Stele aurii și nori pufoși de botez.',
    locales: ['ro'],
    typeface: 'italic',
    bounds: [361, 941, 603],
    colors: { bg: '#efdfce', ink: '#54422c', accent: '#835815' },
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
  },
  {
    id: 'botez-lumanare',
    name: 'Lumânare cu flori',
    category: 'Botez',
    style: 'elegant',
    color: 'blush',
    tagline: 'Lumânare de botez cu panglică și trandafiri.',
    locales: ['ro'],
    typeface: 'script',
    bounds: [416, 1027, 555],
    colors: { bg: '#efe6e5', ink: '#57383b', accent: '#934b54' },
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
  },
  {
    id: 'botez-leagan',
    name: 'Primul zâmbet',
    category: 'Botez',
    style: 'cozy',
    color: 'sage',
    tagline: 'Leagăn de lemn, flori și steluțe.',
    locales: ['ro'],
    typeface: 'italic',
    bounds: [408, 975, 512],
    colors: { bg: '#e5eae4', ink: '#334535', accent: '#496b48' },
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
  },
  {
    id: 'mot-foarfeca',
    name: 'Foarfecă și șuviță',
    category: 'Moț',
    style: 'playful',
    color: 'terracotta',
    tagline: 'Foarfecă, șuviță de păr și fundă de mătase.',
    locales: ['ro'],
    typeface: 'modern',
    bounds: [416, 1027, 555],
    colors: { bg: '#f2eae3', ink: '#4e3a2e', accent: '#8a4b3a' },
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
  },
  {
    id: 'mot-tava',
    name: 'Tava cu obiecte',
    category: 'Moț',
    style: 'cozy',
    color: 'ivory',
    tagline: 'Tavă cu carte, stilou, bănuț și lingură de lemn.',
    locales: ['ro'],
    typeface: 'display',
    bounds: [241, 797, 552],
    colors: { bg: '#ece9df', ink: '#3e3a2c', accent: '#6b5a1e' },
    defaults: {
      hosts: 'părinții Diana & Andrei, nașii Corina & Paul',
      date: '2027-10-09',
      time: '14:00',
      venue: 'Restaurant Casa Albă',
      address: 'Bulevardul Eroilor 3, Cluj-Napoca',
      message: 'Tăiem moțul, rupem turta și o lăsăm pe Sofia să își aleagă viitorul din tavă.',
      rsvp: 'Confirmări până pe 25 septembrie',
    },
  },
  {
    id: 'mot-turta',
    name: 'Turta',
    category: 'Moț',
    style: 'cozy',
    color: 'terracotta',
    tagline: 'Turtă rotundă cu glazură albă și spice de grâu.',
    locales: ['ro'],
    typeface: 'italic',
    bounds: [170, 797, 552],
    colors: { bg: '#f3eadf', ink: '#4a3426', accent: '#8a4a1c' },
    defaults: {
      hosts: 'părinții Elena & Radu, nașii Maria & Vlad',
      date: '2027-08-21',
      time: '13:30',
      venue: 'Restaurant Hanul Vechi',
      address: 'Strada Mihai Viteazu 8, Brașov',
      message: 'Nașii taie moțul Sofiei și rup turta deasupra capului ei, apoi ne bucurăm la masă.',
      rsvp: 'Confirmă până pe 7 august',
    },
  },
  {
    id: 'mot-primul-an',
    name: 'Primul an',
    category: 'Moț',
    style: 'playful',
    color: 'blue',
    tagline: 'Tort cu lumânarea 1 și baloane colorate.',
    locales: ['ro'],
    typeface: 'modern',
    bounds: [416, 1027, 555],
    colors: { bg: '#e8eaf0', ink: '#33364f', accent: '#4d4f8c' },
    defaults: {
      hosts: 'părinții Oana & Cristi, nașii Laura & Dan',
      date: '2027-11-13',
      time: '12:30',
      venue: 'Restaurant Grădina Verde',
      address: 'Strada Florilor 21, Timișoara',
      message: 'Sofia împlinește un an! Tăiem moțul, rupem turta și suflăm împreună în lumânare.',
      rsvp: 'Confirmări până pe 30 octombrie',
    },
  },
  {
    id: 'cununie-verighete',
    name: 'Verighete de aur',
    category: 'Cununie',
    style: 'elegant',
    color: 'sage',
    tagline: 'Verighete, sigiliu de ceară și eucalipt.',
    locales: ['ro'],
    typeface: 'roman',
    bounds: [408, 975, 512],
    colors: { bg: '#ece9df', ink: '#434937', accent: '#526e4b' },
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
  },
  {
    id: 'cununie-sampanie',
    name: 'Toast de cununie',
    category: 'Cununie',
    style: 'elegant',
    color: 'honey',
    tagline: 'Cupe de șampanie și bule aurii.',
    locales: ['ro'],
    typeface: 'script',
    bounds: [170, 797, 552],
    colors: { bg: '#f1ece2', ink: '#543e29', accent: '#8b5b20' },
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
  },
  {
    id: 'cununie-bujori',
    name: 'Bujori de mai',
    category: 'Cununie',
    style: 'botanical',
    color: 'blush',
    tagline: 'Bujori roz legați cu panglică.',
    locales: ['ro'],
    typeface: 'script',
    bounds: [246, 955, 466],
    colors: { bg: '#f3e8e9', ink: '#5a393d', accent: '#944c57' },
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
  },
  {
    id: 'cununie-seara',
    name: 'Seară de gală',
    category: 'Cununie',
    style: 'elegant',
    color: 'dark',
    tagline: 'Arcadă aurie pe fond verde smarald.',
    locales: ['ro'],
    dark: true,
    typeface: 'roman',
    bounds: [352, 976, 558],
    colors: { bg: '#1a2b27', ink: '#f4efe2', accent: '#e2be74' },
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
const RO_CATEGORIES = [...EN_CATEGORIES, 'Cununie', 'Botez', 'Moț'];

// Occasions in the order their first template appears on English pages.
export const CATEGORIES = EN_CATEGORIES;

// Accent swatches. Templates marked dark render each swatch's light variant so text stays readable.
export const ACCENTS = [
  { hex: '#85223c', name: 'Rose', light: '#ffc2c4' },
  { hex: '#4f6541', name: 'Sage', light: '#c9dda9' },
  { hex: '#3d5f86', name: 'Blue', light: '#acdaf4' },
  { hex: '#8b4f12', name: 'Honey', light: '#f9d296' },
  { hex: '#734f8f', name: 'Lilac', light: '#dfc1f3' },
  { hex: '#28372f', name: 'Evergreen', light: '#ddf1df' },
];
// The accents that invitations stored before the 2027 collection use, in the order of ACCENTS.
const EARLIER_ACCENTS = ['#A44E47', '#52704C', '#4F6993', '#8A5F18', '#7A5A9A', '#2F3D35'];

// The hex of the accent swatch that an untrusted accent names, or null for the template's own accent.
export function accentHex(value) {
  const earlier = EARLIER_ACCENTS.indexOf(value);
  return ACCENTS[earlier]?.hex ?? ACCENTS.find((a) => a.hex === value)?.hex ?? null;
}

// The template feed filters by these values of each template's style and color, in this order. i18n.js holds their
// labels.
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

const plain = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

// Whether every word of query is in the template's name, occasion, style, color or sample title, in English or in
// lang, without regard to case and accents.
/**
 * @param {(typeof TEMPLATES)[number]} template
 * @param {string} query
 * @param {'en' | 'ro'} lang
 */
export function matchesSearch(template, query, lang) {
  const { id, name, category, style, color, defaults } = template;
  const original = TEMPLATES.find((t) => t.id === id);
  const labels = [categoryLabel(category, lang), STYLE_LABELS[lang][style], COLOR_LABELS[lang][color]];
  const text = plain([name, original.name, category, style, color, ...labels, defaults.title].join(' '));
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word));
}

// The designs that the home page hero turns through, and the first four of its signature collection.
export const FEATURED = ['serena', 'wedding', 'midnight-garden', 'amalfi', 'cloud', 'confetti'];
export const SIGNATURE = FEATURED.slice(0, 4);

// The social preview card fans out these three contrasting occasions.
// scripts/og-card.html positions exactly three cards; check-invite.js asserts the count.
export const HERO_TEMPLATES = ['midnight-garden', 'serena', 'amalfi'];
export const RO_HERO_TEMPLATES = ['midnight-garden', 'serena', 'cununie-bujori'];

// The editor opens this template when a link or draft names none or an unknown one.
export const DEFAULT_TEMPLATE = 'serena';

/** @param {string} [lang] */
export const categoriesFor = (lang = 'en') => (normalizeLang(lang) === 'ro' ? RO_CATEGORIES : EN_CATEGORIES);

/** @param {string} [lang] */
export const heroTemplatesFor = (lang = 'en') => (normalizeLang(lang) === 'ro' ? RO_HERO_TEMPLATES : HERO_TEMPLATES);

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
 * Templates of the pages in lang, in catalog order.
 * @param {string} [lang]
 */
export function templatesFor(lang = 'en') {
  const code = normalizeLang(lang);
  return TEMPLATES.filter((t) => !t.locales || t.locales.includes(code)).map((t) => localizeTemplate(t, code));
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

// The date and time as a card prints them, such as "12 June 2027 · 4:00 PM", or either one alone. short abbreviates
// the month, for lists.
/**
 * @param {{ date?: string, time?: string }} event
 * @param {string} [lang]
 * @param {{ short?: boolean }} [options]
 */
export function displayDate({ date, time }, lang = 'en', { short = false } = {}) {
  const ro = normalizeLang(lang) === 'ro';
  const day = date
    ? new Date(`${date}T12:00:00`).toLocaleDateString(ro ? 'ro-RO' : 'en-GB', {
        day: 'numeric',
        month: short ? 'short' : 'long',
        year: 'numeric',
      })
    : '';
  return [day, formatTime(time, ro ? 'ro-RO' : 'en-US')].filter(Boolean).join(' · ');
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

// The color of the accent as rendered on the template's card: a chosen swatch, or the template's own.
export function accentOn(template, hex) {
  const swatch = ACCENTS.find((a) => a.hex === hex);
  return swatch ? swatch[template.dark ? 'light' : 'hex'] : template.colors.accent;
}
