// Covers invitation records, links, metadata, sharing, rendering and template catalogs.
// Run: pnpm exec node tests/check-invite.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as templates from '../public/js/templates.js';
import * as invite from '../public/js/invite.js';
import * as envelope from '../public/js/envelope.js';
import { ENVELOPE_LABELS, UI, apiMessages, romanianBannerHref } from '../public/js/i18n.js';

const ctx = { ...templates, ...invite };

test('the party update message greets each party in its language and includes the update and personal link', () => {
  const text = 'The party starts at 19:00.';
  const en = 'https://petalpost.example/e/event#p=party.secret';
  const ro = 'https://petalpost.example/ro/e/event#p=party.secret';
  assert.deepEqual(
    [
      invite.updateMessage({ name: 'Sam', lang: 'en' }, text, en),
      invite.updateMessage({ name: 'Ana', lang: 'ro' }, text, ro),
    ],
    [
      `Hello, Sam!\nUpdate from the host\nThe party starts at 19:00.\n${en}`,
      `Bună, Ana!\nMesaj nou de la gazdă\nThe party starts at 19:00.\n${ro}`,
    ],
  );
});

// Compares JSON at call time, because later steps change the records under test.
const check = (name, actual, expected) => {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  test(name, () => assert.equal(a, e));
};

// Share links and the load order: a link wins, then the stored draft, then ?t= switches the template.
const BASE = 'https://petalpost.example/editor.html';
const hashOf = (link) => link.slice(link.indexOf('#'));
const searchOf = (link) => link.slice(link.indexOf('?')).split('#')[0];
const fresh = (id) => ({ t: id, d: ctx.makeInviteData(ctx.getTemplate(id)) });
for (const t of ctx.TEMPLATES) {
  check(`${t.id} defaults survive a share link`, ctx.openInvite({ hash: hashOf(ctx.shareLink(BASE, fresh(t.id))) }), {
    ...fresh(t.id),
    guest: false,
    sample: false,
    broken: false,
    event: null,
    publishedEvent: null,
  });
}
const zoe = {
  t: 'birthday',
  d: ctx.makeInviteData(ctx.getTemplate('birthday'), { message: 'Café, a piñata and 🎂' }),
};
const zoeLink = ctx.shareLink(BASE, zoe);
check('a share link opens the guest view of the page', zoeLink.startsWith(`${BASE}?view=1#d=`), true);
check(
  'non-ASCII text survives a share link',
  ctx.openInvite({ hash: hashOf(zoeLink) }).d.message,
  'Café, a piñata and 🎂',
);
const opened = ctx.openInvite({ search: searchOf(zoeLink), hash: hashOf(zoeLink) });
check('a share link opens as a guest', [opened.guest, opened.d.message], [true, 'Café, a piñata and 🎂']);
check(
  'an editor link opens its template for the owner',
  [ctx.openInvite({ search: searchOf(ctx.editorUrl('wedding')) })].map((s) => [s.t, s.guest])[0],
  ['wedding', false],
);
const styled = {
  t: 'birthday',
  d: ctx.makeInviteData(ctx.getTemplate('birthday'), {
    styles: { title: { font: 'script', size: 2, color: 'accent' } },
  }),
};
check('a share link keeps the text style', ctx.openInvite({ hash: hashOf(ctx.shareLink(BASE, styled)) }).d.styles, {
  title: { font: 'script', size: 2, color: 'accent' },
});
const enveloped = {
  t: 'birthday',
  d: ctx.makeInviteData(ctx.getTemplate('birthday'), { envelope: { color: 'sage', emblem: 'initial' } }),
};
check(
  'a share link keeps the envelope style',
  ctx.openInvite({ hash: hashOf(ctx.shareLink(BASE, enveloped)) }).d.envelope,
  { color: 'sage', emblem: 'initial' },
);
check(
  'a link made before this change still opens',
  ctx.openInvite({
    hash: '#d=eyJ0IjoiYmlydGhkYXkiLCJkIjp7InRpdGxlIjoiQ2Fmw6kgcGnDsWF0YSIsImFjY2VudCI6IiM1MjcwNEMifX0',
  }),
  {
    t: 'birthday',
    d: ctx.makeInviteData(ctx.getTemplate('birthday'), { title: 'Café piñata', accent: '#52704C' }),
    guest: false,
    sample: false,
    broken: false,
    event: null,
    publishedEvent: null,
  },
);
for (const bad of ['', '%%%', 'abc', 'bm90IGpzb24']) {
  check(`malformed hash "${bad}" opens a new invite`, ctx.openInvite({ hash: `#d=${bad}`, search: '?t=wedding' }), {
    ...fresh('wedding'),
    guest: false,
    sample: false,
    broken: false,
    event: null,
    publishedEvent: null,
  });
}
const draft = JSON.stringify({ t: 'birthday', d: { title: 'Zoe turns 30' } });
check('a share link wins over the stored draft', ctx.openInvite({ hash: hashOf(zoeLink), draft }), {
  ...ctx.openInvite({ hash: hashOf(zoeLink) }),
});
const switched = ctx.openInvite({ hash: '', draft, search: '?t=graduation' });
check(
  '?t= switches the stored draft and keeps its edits',
  [switched.t, switched.d.title, switched.d.venue],
  ['graduation', 'Zoe turns 30', 'The Okafor home'],
);
check('a stored draft reopens as the same record', ctx.openInvite({ draft: ctx.draftOf(zoe) }), {
  ...zoe,
  guest: false,
  sample: false,
  broken: false,
  event: null,
  publishedEvent: null,
});
// A messaging app can cut a long share link; the guest must not see the sample or this browser's own draft as the
// invite.
const cut = hashOf(zoeLink).slice(0, 40);
for (const hash of [cut, '#d=%%%', '']) {
  check(
    `a guest link with hash "${hash.slice(0, 12)}" opens as broken, without the stored draft`,
    ctx.openInvite({ search: '?view=1', hash, draft }),
    { ...fresh('birthday'), guest: true, sample: false, broken: true, event: null, publishedEvent: null },
  );
}
check('a share link opens as not broken', opened.broken, false);
check('an unreadable draft opens a new invite for ?t=', ctx.openInvite({ hash: '', draft: '{', search: '?t=baby' }), {
  ...fresh('baby'),
  guest: false,
  sample: false,
  broken: false,
  event: null,
  publishedEvent: null,
});

// Invite records.
const birthday = ctx.getTemplate('birthday');
check(
  'a draft with an impossible month retains the template date',
  ctx.openInvite({ draft: '{"t":"birthday","d":{"date":"2026-99-99","title":"Zoe turns 30"}}' }).d,
  { ...birthday.defaults, title: 'Zoe turns 30', accent: null, mode: 'open' },
);
check(
  'a new record is the template sample with the default accent, the open mode and no text style',
  ctx.makeInviteData(birthday),
  {
    ...birthday.defaults,
    accent: null,
    mode: 'open',
  },
);
check(
  'a record keeps string fields and a known accent, and drops the photo position of an older draft',
  ctx.makeInviteData(birthday, { title: 'Zoe turns 30', photoY: '20', accent: '#52704C' }),
  { ...birthday.defaults, title: 'Zoe turns 30', accent: '#52704C', mode: 'open' },
);
check(
  'a record drops non-string fields and unknown accents',
  ctx.makeInviteData(birthday, { title: 7, accent: '#000000', extra: 'x' }),
  { ...birthday.defaults, accent: null, mode: 'open' },
);
check(
  'a record keeps the known style properties of known text blocks and leaves out empty styles',
  ctx.makeInviteData(birthday, {
    styles: {
      title: { font: 'script', size: '-1', color: 'accent' },
      hosts: { font: 'comic', size: 3, color: '#000000' },
      details: { size: 2, extra: 'x' },
      footer: { font: 'serif' },
    },
  }).styles,
  { title: { font: 'script', size: -1, color: 'accent' }, details: { size: 2 } },
);
check(
  'a record without a valid style has no styles key',
  [{ styles: { hosts: { font: 'comic' } } }, { styles: 'serif' }, { styles: null }].map((source) =>
    Object.hasOwn(ctx.makeInviteData(birthday, source), 'styles'),
  ),
  [false, false, false],
);
check(
  'a record keeps the known envelope style properties and has no envelope key without one',
  [
    { envelope: { color: 'forest', liner: 'plain', seal: 'bronze', emblem: 'heart', extra: 'x' } },
    { envelope: { color: 'black', seal: 'rose' } },
    { envelope: { color: 'black' } },
    { envelope: 'cream' },
    { envelope: null },
  ].map((source) => ctx.makeInviteData(birthday, source).envelope),
  [
    { color: 'forest', liner: 'plain', seal: 'bronze', emblem: 'heart' },
    { seal: 'rose' },
    undefined,
    undefined,
    undefined,
  ],
);
check(
  'a record keeps the guest-list mode and gives an unknown or missing mode the open mode',
  [{ mode: 'guestList' }, { mode: 'private' }, {}, undefined].map((s) => ctx.makeInviteData(birthday, s).mode),
  ['guestList', 'open', 'open', 'open'],
);
check(
  'the mode of stored invitation data is open without a known mode',
  [{ mode: 'guestList' }, { mode: 'open' }, { mode: 'private' }, {}, null].map(ctx.modeOf),
  ['guestList', 'open', 'open', 'open', 'open'],
);

// Published records: readPublished takes exactly the text fields, the accent and an optional mode.
const { mode: _mode, ...publishedFields } = ctx.makeInviteData(birthday);
const published = (d) => ctx.readPublished({ t: 'birthday', d })?.d.mode ?? null;
check(
  'a published record keeps its mode, and one without a mode gets the open mode',
  [
    published({ ...publishedFields, mode: 'guestList' }),
    published({ ...publishedFields, mode: 'open' }),
    published(publishedFields),
  ],
  ['guestList', 'open', 'open'],
);
check(
  'a published record with an unknown mode or an extra field is refused',
  [
    published({ ...publishedFields, mode: 'private' }),
    published({ ...publishedFields, mode: null }),
    published({ ...publishedFields, extra: 'open' }),
  ],
  [null, null, null],
);
const publishedStyles = (styles) => ctx.readPublished({ t: 'birthday', d: { ...publishedFields, styles } })?.d.styles;
check(
  'a published record keeps valid text styles, leaves out empty ones and refuses malformed ones',
  [
    publishedStyles({ title: { font: 'script', size: -2, color: 'ink' }, details: { size: 1 } }),
    publishedStyles({}),
    ...[
      { footer: { font: 'serif' } },
      { title: {} },
      { title: { font: 'comic' } },
      { title: { size: '1' } },
      { title: { size: 3 } },
      { title: { color: '#000000' } },
      { title: { font: 'serif', weight: 700 } },
      [],
      'serif',
    ].map((styles) => ctx.readPublished({ t: 'birthday', d: { ...publishedFields, styles } })),
  ],
  [{ title: { font: 'script', size: -2, color: 'ink' }, details: { size: 1 } }, undefined, ...Array(9).fill(null)],
);
const publishedEnvelope = (value) =>
  ctx.readPublished({ t: 'birthday', d: { ...publishedFields, envelope: value } })?.d.envelope ?? null;
check(
  'a published record keeps a valid envelope style and refuses an empty or malformed one',
  [
    publishedEnvelope({ color: 'cream', liner: 'floral', seal: 'gold', emblem: 'leaf' }),
    publishedEnvelope({ seal: 'burgundy' }),
    ctx.readPublished({ t: 'birthday', d: publishedFields }).d.envelope,
    ...[{}, { color: 'black' }, { seal: 'gold', size: 2 }, [], 'cream', null].map(publishedEnvelope),
  ],
  [
    { color: 'cream', liner: 'floral', seal: 'gold', emblem: 'leaf' },
    { seal: 'burgundy' },
    undefined,
    ...Array(6).fill(null),
  ],
);

test('every template has a valid default envelope style in both languages', () => {
  for (const lang of ['en', 'ro']) {
    const list = ctx.templatesFor(lang);
    assert.ok(list.length > 0);
    for (const template of list) {
      const style = envelope.templateEnvelope(template);
      assert.deepEqual(Object.keys(style).sort(), Object.keys(envelope.ENVELOPE_STYLE).sort(), template.id);
      for (const [property, value] of Object.entries(style)) {
        assert.ok(envelope.ENVELOPE_STYLE[property].includes(value), `${template.id} ${property} ${value}`);
      }
    }
  }
  assert.equal(new Set([...ctx.templatesFor('en'), ...ctx.templatesFor('ro')].map((t) => t.id)).size, 45);
});

test('the envelope style puts each chosen property in place of the template default', () => {
  const wedding = ctx.getTemplate('wedding');
  const d = ctx.makeInviteData(wedding, { envelope: { liner: 'dots' } });
  assert.deepEqual(envelope.envelopeStyle(wedding, d), { ...envelope.templateEnvelope(wedding), liner: 'dots' });
  assert.deepEqual(envelope.envelopeStyle(wedding, ctx.makeInviteData(wedding)), envelope.templateEnvelope(wedding));
});

test('the envelope draws its paper, liner and seal, and the initial emblem stamps the escaped host initials', () => {
  const style = { color: 'sage', liner: 'botanical', seal: 'burgundy', emblem: 'initial' };
  const html = envelope.renderEnvelope(style, 'C&J');
  assert.match(html, new RegExp(envelope.PAPER.sage));
  assert.match(html, /url\(#env-liner-botanical\)/);
  assert.match(html, new RegExp(envelope.WAX.burgundy));
  assert.match(html, /class="seal-initials seal-initials-3"[^>]*>C&amp;J<\/text>/);
  assert.match(envelope.renderSeal(style, 'É'), /seal-initials-1[^>]*>É<\/text>/);
  assert.match(envelope.renderSeal(style, '<'), />&lt;<\/text>/);
  assert.doesNotMatch(envelope.renderSeal(style, ''), /<text/);
  assert.doesNotMatch(envelope.renderEnvelopeArt({ ...style, liner: 'plain' }), /<pattern/);
  const closed = envelope.renderClosedEnvelope(style, 'AB');
  assert.match(closed, /class="envelope envelope-closed"/);
  assert.match(closed, /seal-initials-2[^>]*>AB<\/text>/);
  for (const emblem of envelope.ENVELOPE_STYLE.emblem.filter((e) => e !== 'initial')) {
    assert.match(envelope.renderSeal({ ...style, emblem }, ''), /<g fill="#FFF8EC"[^>]*>\s*<(path|g|ellipse)/, emblem);
  }
});

test('the seal takes 1 to 3 characters of trimmed initials without control characters, and no template default', () => {
  assert.deepEqual(
    [' C&J ', 'M', 'ÉT', 'ABCD', '', '   ', 'A\u0007', 42, null].map((text) => envelope.sealInitials(text)),
    ['C&J', 'M', 'ÉT', null, null, null, null, null, null],
  );
  const birthday = ctx.getTemplate('birthday');
  assert.equal(envelope.initialsOf(ctx.makeInviteData(birthday)), '');
  const d = ctx.makeInviteData(birthday, { envelope: { emblem: 'initial', initials: ' M&A ' } });
  assert.deepEqual(d.envelope, { emblem: 'initial', initials: 'M&A' });
  assert.equal(envelope.initialsOf(d), 'M&A');
  assert.deepEqual(ctx.makeInviteData(birthday, { envelope: { initials: 'TOOLONG' } }).envelope, undefined);
  for (const template of ctx.TEMPLATES) {
    assert.ok(!Object.hasOwn(envelope.templateEnvelope(template), 'initials'), template.id);
  }
  const state = { t: 'birthday', d: ctx.makeInviteData(birthday) };
  assert.equal(ctx.setEnvelope(state, 'initials', 'AB'), true);
  assert.equal(state.d.envelope.initials, 'AB');
  ctx.setEnvelope(state, 'initials', '');
  assert.equal(state.d.envelope, undefined);
  const read = (initials) => ctx.readPublished({ t: 'birthday', d: { ...publishedFields, envelope: { initials } } });
  assert.deepEqual(read('AB')?.d.envelope, { initials: 'AB' });
  assert.equal(read(' AB'), null);
  assert.equal(read('ABCD'), null);
});

test('the sealed envelope draws its paper, liner and seal in two halves, and escapes its labels', () => {
  const style = { color: 'rose', liner: 'floral', seal: 'burgundy', emblem: 'initial' };
  const html = envelope.renderSealedEnvelope(style, 'E', { open: 'Open <it>', skip: 'Skip' });
  for (const part of ['back', 'liner', 'pocket', 'flap', 'seal', 'open', 'skip']) {
    assert.match(html, new RegExp(`class="opening-part opening-${part}[ "]`), part);
  }
  assert.equal(html.split(`fill="${envelope.PAPER.rose}"`).length - 1, 4);
  assert.match(html, /url\(#opening-liner-back\)/);
  assert.match(html, /url\(#opening-liner-flap\)/);
  assert.equal(html.split('class="opening-seal-half"').length - 1, 2);
  assert.equal(html.split(`fill="${envelope.WAX.burgundy}"`).length - 1, 2);
  assert.match(html, />Open &lt;it&gt;</);
  assert.doesNotMatch(
    envelope.renderSealedEnvelope({ ...style, liner: 'plain' }, 'E', { open: '', skip: '' }),
    /<pattern/,
  );
});

const long = 'x'.repeat(500);
check(
  'an over-long title in a share link is cut to its limit',
  ctx.openInvite({ hash: hashOf(ctx.shareLink(BASE, { t: 'birthday', d: { ...birthday.defaults, title: long } })) }).d
    .title,
  long.slice(0, ctx.FIELD_LIMITS.title),
);
check(
  'a field shows no count up to 80% of its limit, the characters left above it and 0 past it',
  [0, 40, 41, 50, 51].map((length) => ctx.charsLeft(length, 50)),
  [null, null, 9, 0, 0],
);
check(
  'every template sample fits its limits',
  ctx.TEMPLATES.flatMap((t) =>
    Object.entries(ctx.FIELD_LIMITS)
      .filter(([f, max]) => max && (t.defaults[f] || '').length > max)
      .map(([f]) => `${t.id}.${f}`),
  ),
  [],
);
check(
  'a record holds exactly the editable names',
  Object.keys(ctx.makeInviteData(birthday)).sort(),
  [...ctx.EDITABLE].sort(),
);

// Date and time keep the editor input formats, YYYY-MM-DD and HH:MM. Anything else is the template sample; a cleared
// input stays empty.
const linked = (d) =>
  ctx.openInvite({ hash: hashOf(ctx.shareLink(BASE, { t: 'birthday', d: { ...birthday.defaults, ...d } })) }).d;
check(
  'a share link with an unreadable time shows the template time',
  linked({ time: 'abc' }).time,
  birthday.defaults.time,
);
check(
  'a share link with an unreadable time renders no invalid time',
  ctx.renderInvite(birthday, linked({ time: 'abc' })).includes('Invalid'),
  false,
);
for (const bad of ['abc', '2026-02-31', '2026-12-12T10:00']) {
  check(
    `a share link with the date "${bad}" shows the template date`,
    linked({ date: bad }).date,
    birthday.defaults.date,
  );
}
check(
  'a share link with month zero retains the template date',
  ctx.openInvite({ hash: '#d=eyJ0IjoiYmlydGhkYXkiLCJkIjp7ImRhdGUiOiIyMDI2LTAwLTAxIiwidGl0bGUiOiJab2UgdHVybnMgMzAifX0' })
    .d,
  { ...birthday.defaults, title: 'Zoe turns 30', accent: null, mode: 'open' },
);
check(
  'a share link with a cleared date and time keeps them empty',
  [linked({ date: '', time: '' }).date, linked({ date: '', time: '' }).time],
  ['', ''],
);

// Template switching keeps edits and replaces untouched sample text.
const state = { t: 'birthday', d: ctx.makeInviteData(birthday, { title: 'Zoe turns 30' }) };
ctx.switchTemplate(state, 'graduation');
check('switching templates keeps an edited title', state.d.title, 'Zoe turns 30');
check('switching templates replaces untouched sample text', state.d.venue, 'The Okafor home');
check('switching templates updates the template id', state.t, 'graduation');
const cleared = { t: 'birthday', d: ctx.makeInviteData(birthday, { venue: '', date: '' }) };
ctx.switchTemplate(cleared, 'graduation');
check('switching templates keeps a cleared field empty', [cleared.d.venue, cleared.d.date], ['', '']);
check(
  'switching templates keeps the record shape',
  Object.keys(cleared.d),
  Object.keys(ctx.makeInviteData(ctx.getTemplate('graduation'))),
);
const clearedDraft = ctx.draftOf({ t: 'birthday', d: ctx.makeInviteData(birthday, { hosts: '' }) });
check(
  'a draft opened with ?t= keeps a cleared field empty',
  ctx.openInvite({ search: '?t=graduation', draft: clearedDraft }).d.hosts,
  '',
);

// Editor input goes through the record rules; a cleared field stays cleared.
const typed = { t: 'birthday', d: ctx.makeInviteData(birthday) };
check(
  'typing into a field updates it',
  [ctx.updateInvite(typed, 'title', 'Zoe turns 30'), typed.d.title],
  [true, 'Zoe turns 30'],
);
check('clearing a field keeps it empty', [ctx.updateInvite(typed, 'venue', ''), typed.d.venue], [true, '']);
check(
  'a style select sets one property of a text block and keeps the others',
  [
    ctx.setTextStyle(typed, 'title', 'font', 'script'),
    ctx.setTextStyle(typed, 'title', 'size', '2'),
    ctx.setTextStyle(typed, 'title', 'font', ''),
    typed.d.styles,
  ],
  [true, true, true, { title: { size: 2 } }],
);
check(
  'a style select for an unknown block or property changes nothing',
  [
    ctx.setTextStyle(typed, 'footer', 'font', 'serif'),
    ctx.setTextStyle(typed, 'title', 'weight', '700'),
    typed.d.styles,
  ],
  [false, false, { title: { size: 2 } }],
);
check(
  'the template look of every property removes the styles key',
  [ctx.setTextStyle(typed, 'title', 'size', ''), Object.hasOwn(typed.d, 'styles')],
  [true, false],
);
check(
  'an envelope choice sets one property, an empty value gives it back to the template, and an unknown one is refused',
  [
    ctx.setEnvelope(typed, 'seal', 'rose'),
    ctx.setEnvelope(typed, 'liner', 'stripes'),
    ctx.setEnvelope(typed, 'seal', ''),
    ctx.setEnvelope(typed, 'ribbon', 'red'),
    typed.d.envelope,
    ctx.setEnvelope(typed, 'liner', ''),
    Object.hasOwn(typed.d, 'envelope'),
  ],
  [true, true, true, false, { liner: 'stripes' }, true, false],
);
check(
  'a known accent is kept and the default accent is null',
  [ctx.updateInvite(typed, 'accent', '#52704C'), typed.d.accent, ctx.updateInvite(typed, 'accent', ''), typed.d.accent],
  [true, '#52704C', true, null],
);
check(
  'an unknown accent falls back to the template accent',
  [ctx.updateInvite(typed, 'accent', '#000000'), typed.d.accent],
  [true, null],
);
check(
  'an unknown field changes nothing',
  [ctx.updateInvite(typed, 'photoY', '20'), typed.d.photoY, typed.d.title],
  [false, undefined, 'Zoe turns 30'],
);

const edited = {
  t: 'birthday',
  d: ctx.makeInviteData(birthday, {
    title: 'Zoe turns 30',
    accent: '#52704C',
    mode: 'guestList',
    styles: { title: { font: 'script' } },
    envelope: { color: 'forest' },
  }),
};
ctx.resetInvite(edited);
check(
  'reset restores the sample text, keeps the mode, and clears the accent, the text style and the envelope',
  edited,
  {
    t: 'birthday',
    d: { ...ctx.makeInviteData(birthday), mode: 'guestList' },
  },
);

// Storage: the owner's draft survives a reload; the guest view never writes.
// memory() has the localStorage shape and refuses values longer than limit, as a full localStorage does.
const memory = (limit = Infinity) => {
  const items = new Map();
  return {
    items,
    getItem: (k) => items.get(k) ?? null,
    setItem: (k, v) => {
      if (String(v).length > limit) throw new Error('QuotaExceededError');
      items.set(k, String(v));
    },
    removeItem: (k) => {
      items.delete(k);
    },
  };
};
const owner = { ...ctx.openInvite({ hash: hashOf(zoeLink) }), guest: false };
const guestStore = memory();
const guest = { ...owner, guest: true };
ctx.saveDraft(guest, guestStore);
check('the guest view writes nothing', guestStore.items.size, 0);
const ownerStore = memory();
ctx.saveDraft(owner, ownerStore);
check('the owner draft survives a reload', ctx.openInvite(ctx.storedInvite(ownerStore)), owner);

// Copy wording to editor: a guide's wording replaces the draft's text and keeps everything else.
const WORDING = {
  eyebrow: 'Please join us for',
  title: 'Lena and Omar',
  hosts: 'With love',
  message: 'Hi',
  rsvp: 'Reply',
};
const DRAFT_ID = 'BBBBBBBBBBBBBBBBBBBBBB';
// The editor address opens the copied draft by its id, so a signed-in editor, which moves the browser's draft to the
// account under that id, opens it too.
test("copied wording replaces the stored draft's text and keeps its id, template, details and colors", () => {
  const store = memory();
  const draft = { ...ctx.openInvite({ search: '?t=wedding' }), draftId: DRAFT_ID };
  ctx.updateInvite(draft, 'venue', 'The Old Mill');
  ctx.updateInvite(draft, 'accent', ctx.ACCENTS[1].hex);
  ctx.saveDraft(draft, store);
  assert.equal(ctx.copyWording(store, { ...WORDING, venue: 'Ignored' }, 'birthday'), `/editor.html?draft=${DRAFT_ID}`);
  const opened = ctx.openInvite(ctx.storedInvite(store));
  assert.equal(opened.t, 'wedding');
  assert.equal(opened.draftId, DRAFT_ID);
  assert.deepEqual(opened.d, { ...draft.d, ...WORDING });
});

test('copied wording without a draft starts the given template, in the page language', () => {
  const store = memory();
  const path = ctx.copyWording(store, { title: 'Nunta Elenei' }, 'cununie-verighete', 'ro');
  const opened = ctx.openInvite({ ...ctx.storedInvite(store, 'ro'), lang: 'ro' });
  assert.equal(path, `/ro/editor.html?draft=${opened.draftId}`);
  assert.match(opened.draftId, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(opened.t, 'cununie-verighete');
  assert.equal(opened.d.title, 'Nunta Elenei');
  assert.equal(store.items.has('petalpost:draft'), false);
});

test('copied wording that storage refuses opens the editor with the draft after #d=', () => {
  const path = ctx.copyWording(memory(0), WORDING, 'wedding');
  assert.match(path, /^\/editor\.html#d=/);
  const opened = ctx.openInvite({ hash: path.slice(path.indexOf('#')) });
  assert.equal(opened.guest, false);
  assert.equal(opened.t, 'wedding');
  assert.equal(opened.d.title, WORDING.title);
});

// Published events: an invitation link opens the event as a guest; the owner's browser keeps the event identity
// {id, secret, version} under its own key, and the guest view never reads or writes it.
const EVENT_ID = 'AAAAAAAAAAAAAAAAAAAAAA';
const identity = { id: EVENT_ID, secret: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJ-_01234', version: 3 };
const stored = JSON.stringify(identity);
check(
  'an /e/<id> invitation link opens its event as a guest, without the stored draft or event identity',
  ctx.openInvite({
    pathname: ctx.eventLink('', EVENT_ID),
    draft,
    publishedEvent: stored,
  }),
  {
    ...fresh('birthday'),
    guest: true,
    sample: false,
    broken: false,
    event: EVENT_ID,
    publishedEvent: null,
  },
);
// Sample guest mode: ?view=1&sample=1 renders the requested or default template without owner state or server events.
check(
  'sample guest mode loads the default template and ignores stored owner state and event id',
  ctx.openInvite({
    search: `?view=1&sample=1&e=${EVENT_ID}`,
    draft,
    publishedEvent: stored,
  }),
  { ...fresh('birthday'), guest: true, sample: true, broken: false, event: null, publishedEvent: null },
);
check(
  'sample guest mode accepts an optional ?t= template override',
  ctx.openInvite({ search: '?view=1&sample=1&t=wedding' }),
  { ...fresh('wedding'), guest: true, sample: true, broken: false, event: null, publishedEvent: null },
);
check(
  'sample guest mode falls back to the default template for an unknown ?t=',
  ctx.openInvite({ search: '?view=1&sample=1&t=unknown-template' }),
  { ...fresh('birthday'), guest: true, sample: true, broken: false, event: null, publishedEvent: null },
);
check(
  'a valid #d= share link wins over sample=1',
  ctx.openInvite({ search: '?view=1&sample=1', hash: hashOf(zoeLink) }),
  {
    ...zoe,
    d: { ...zoe.d },
    guest: true,
    sample: false,
    broken: false,
    event: null,
    publishedEvent: null,
  },
);
check(
  'a malformed #d= share link with sample=1 and e= opens as broken',
  ctx.openInvite({ search: `?view=1&sample=1&e=${EVENT_ID}`, hash: cut }),
  { ...fresh('birthday'), guest: true, sample: false, broken: true, event: null, publishedEvent: null },
);
check(
  'sample=1 is ignored outside guest view',
  ctx.openInvite({ search: '?sample=1', draft, publishedEvent: stored }),
  {
    t: 'birthday',
    d: ctx.makeInviteData(ctx.getTemplate('birthday'), { title: 'Zoe turns 30' }),
    guest: false,
    sample: false,
    broken: false,
    event: null,
    publishedEvent: identity,
  },
);
check(
  'a legacy ?view=1&e=<id> invitation link still opens its event as a guest',
  ctx.openInvite({
    search: `?view=1&e=${EVENT_ID}`,
    draft,
    publishedEvent: stored,
  }),
  {
    ...fresh('birthday'),
    guest: true,
    sample: false,
    broken: false,
    event: EVENT_ID,
    publishedEvent: null,
  },
);
for (const path of ['/e/', '/e/short', `/e/${EVENT_ID}A`, `/e/${EVENT_ID.slice(1)}+`, `/e/${EVENT_ID}/extra`]) {
  check(
    `an /e/ path "${path}" opens as broken without stored owner state`,
    [ctx.openInvite({ pathname: path, draft, publishedEvent: stored })].map((s) => [
      s.guest,
      s.broken,
      s.event,
      s.publishedEvent,
    ])[0],
    [true, true, null, null],
  );
}
for (const id of ['', 'short', `${EVENT_ID}A`, `${EVENT_ID.slice(1)}+`]) {
  check(
    `a legacy invitation link with event id "${id}" opens as broken`,
    [ctx.openInvite({ search: `?view=1&e=${encodeURIComponent(id)}` })].map((s) => [s.broken, s.event])[0],
    [true, null],
  );
}
// The message a WhatsApp link prefills, decoded.
const whatsappText = (link) => {
  const url = new URL(link);
  return [url.origin + url.pathname, url.searchParams.get('text')];
};
const INVITATION = 'https://www.petalpost.ro/e/AAAAAAAAAAAAAAAAAAAAAA';
const zoeParty = { title: 'Zoe turns 30', date: '2026-12-12', time: '14:00', venue: 'Willow Park', address: '' };
check(
  'whatsappLink prefills the title, the date and venue line and the invitation link on separate lines',
  whatsappText(ctx.whatsappLink(ctx.makeInviteData(birthday, zoeParty), 'en-US', INVITATION)),
  ['https://wa.me/', `Zoe turns 30\nSaturday, December 12, 2026 at 2:00 PM · Willow Park\n${INVITATION}`],
);
check(
  'whatsappLink leaves out a missing date, a missing venue and a line with neither',
  [
    { ...zoeParty, date: '', time: '' },
    { ...zoeParty, venue: '' },
    { ...zoeParty, date: '', time: '', venue: '' },
  ].map((d) => whatsappText(ctx.whatsappLink(ctx.makeInviteData(birthday, d), 'en-US', INVITATION))[1]),
  [
    `Zoe turns 30\nWillow Park\n${INVITATION}`,
    `Zoe turns 30\nSaturday, December 12, 2026 at 2:00 PM\n${INVITATION}`,
    `Zoe turns 30\n${INVITATION}`,
  ],
);
check(
  'whatsappLink formats a Romanian message in Romanian',
  whatsappText(
    ctx.whatsappLink(
      ctx.makeInviteData(
        ctx.getTemplate('botez-porumbel', 'ro'),
        { title: 'Botezul lui Matei', date: '2027-05-15', time: '14:30', venue: 'Biserica Sf. Nicolae', address: '' },
        'ro',
      ),
      'ro-RO',
      'https://www.petalpost.ro/ro/e/AAAAAAAAAAAAAAAAAAAAAA',
    ),
  )[1],
  'Botezul lui Matei\nsâmbătă, 15 mai 2027, ora 14:30 · Biserica Sf. Nicolae\nhttps://www.petalpost.ro/ro/e/AAAAAAAAAAAAAAAAAAAAAA',
);
const PERSONAL_EN = `${INVITATION}#p=BBBBBBBBBBBBBBBBBBBBBB.secret`;
const PERSONAL_RO = 'https://www.petalpost.ro/ro/e/AAAAAAAAAAAAAAAAAAAAAA#p=BBBBBBBBBBBBBBBBBBBBBB.secret';
check(
  'reminderMessage asks the party to reply through its personal link in English and Romanian',
  [
    ctx.reminderMessage({ name: 'Anna & Tom', lang: 'en' }, PERSONAL_EN),
    ctx.reminderMessage({ name: 'Familia Radu', lang: 'ro' }, PERSONAL_RO),
  ],
  [
    `Hello, Anna & Tom!
Please let us know if you can come.
${PERSONAL_EN}`,
    `Bună, Familia Radu!
Te rugăm să ne spui dacă poți veni.
${PERSONAL_RO}`,
  ],
);
check(
  'personalMessage builds a greeting, details and personal link in English and Romanian',
  [
    ctx.personalMessage({ name: 'Anna & Tom', lang: 'en' }, ctx.makeInviteData(birthday, zoeParty), PERSONAL_EN),
    ctx.personalMessage(
      { name: 'Familia Radu', lang: 'ro' },
      ctx.makeInviteData(
        ctx.getTemplate('botez-porumbel', 'ro'),
        { title: 'Botezul lui Matei', date: '2027-05-15', time: '14:30', venue: 'Biserica Sf. Nicolae', address: '' },
        'ro',
      ),
      PERSONAL_RO,
    ),
  ],
  [
    `Hello, Anna & Tom!\nZoe turns 30\nSaturday, December 12, 2026 at 2:00 PM · Willow Park\n${PERSONAL_EN}`,
    `Bună, Familia Radu!\nBotezul lui Matei\nsâmbătă, 15 mai 2027, ora 14:30 · Biserica Sf. Nicolae\n${PERSONAL_RO}`,
  ],
);
check(
  'personalMessage leaves out empty date and venue lines and whatsappUrl encodes the same text',
  (() => {
    const message = ctx.personalMessage(
      { name: 'Anna & Tom', lang: 'en' },
      ctx.makeInviteData(birthday, { ...zoeParty, date: '', time: '', venue: '' }),
      PERSONAL_EN,
    );
    return [message, whatsappText(ctx.whatsappUrl(message))];
  })(),
  [
    `Hello, Anna & Tom!\nZoe turns 30\n${PERSONAL_EN}`,
    ['https://wa.me/', `Hello, Anna & Tom!\nZoe turns 30\n${PERSONAL_EN}`],
  ],
);
check(
  'eventPreviewMeta builds title and description from title, date, time and venue',
  ctx.eventPreviewMeta(
    ctx.makeInviteData(birthday, {
      title: 'Zoe turns 30',
      date: '2026-12-12',
      time: '14:00',
      venue: 'Willow Park Pavilion',
    }),
  ),
  {
    title: 'Zoe turns 30',
    pageTitle: 'Zoe turns 30 | Petalpost',
    details: 'Saturday, December 12, 2026 at 2:00 PM · Willow Park Pavilion',
    description: 'Saturday, December 12, 2026 at 2:00 PM · Willow Park Pavilion',
  },
);
check(
  'eventPreviewMeta falls back to address when venue is empty, and to generic copy when empty',
  [
    ctx.eventPreviewMeta(
      ctx.makeInviteData(birthday, {
        title: 'Zoe turns 30',
        date: '2026-12-12',
        time: '',
        venue: '',
        address: '24 Willow Lane',
      }),
    ),
    ctx.eventPreviewMeta(ctx.makeInviteData(birthday, { title: '', date: '', time: '', venue: '', address: '' })),
  ],
  [
    {
      title: 'Zoe turns 30',
      pageTitle: 'Zoe turns 30 | Petalpost',
      details: 'Saturday, December 12, 2026 · 24 Willow Lane',
      description: 'Saturday, December 12, 2026 · 24 Willow Lane',
    },
    {
      title: 'You are invited',
      pageTitle: 'You are invited | Petalpost',
      details: '',
      description: 'You are invited. Open the invitation to see the details and reply.',
    },
  ],
);
check(
  'the owner reopens the stored event identity',
  ctx.openInvite({ draft, publishedEvent: stored }).publishedEvent,
  identity,
);
check(
  'a stored event identity that never got a version reopens',
  ctx.openInvite({ publishedEvent: JSON.stringify({ ...identity, version: null }) }).publishedEvent,
  { ...identity, version: null },
);
for (const [label, value] of Object.entries({
  'unreadable JSON': '{',
  'a short secret': JSON.stringify({ ...identity, secret: 'abc' }),
  'a malformed id': JSON.stringify({ ...identity, id: 'x' }),
  'a version of 0': JSON.stringify({ ...identity, version: 0 }),
  'a version given as text': JSON.stringify({ ...identity, version: '3' }),
  'no version': JSON.stringify({ id: identity.id, secret: identity.secret }),
})) {
  check(
    `a stored event identity with ${label} is dropped`,
    ctx.openInvite({ publishedEvent: value }).publishedEvent,
    null,
  );
}
const eventStore = memory();
const publisher = { ...ctx.openInvite({}), publishedEvent: identity };
ctx.savePublishedEvent(publisher, eventStore);
check(
  'a saved event identity survives a reload, next to the draft',
  ctx.openInvite(ctx.storedInvite(eventStore)).publishedEvent,
  identity,
);
ctx.savePublishedEvent({ ...publisher, publishedEvent: null }, eventStore);
check('forgetting the event identity removes it', ctx.storedInvite(eventStore).publishedEvent, null);
const guestEventStore = memory();
ctx.savePublishedEvent({ ...publisher, guest: true }, guestEventStore);
check('the guest view never writes an event identity', guestEventStore.items.size, 0);

// Guest directions link: Google Maps directions to the address, or null without an address.
check(
  'an address becomes encoded map directions',
  ctx.mapLink({ address: '1 Main St, Café & Co' }),
  'https://www.google.com/maps/dir/?api=1&destination=1%20Main%20St%2C%20Caf%C3%A9%20%26%20Co',
);
check('an empty address has no map link', [ctx.mapLink({ address: '' }), ctx.mapLink({})], [null, null]);

// Rendered invites carry their sizing container, which may be a link.
const sample = ctx.makeInviteData(birthday);
check(
  'an invite renders inside its sizing container',
  /^<div class="invite-wrap">\s*<article class="invite /.test(ctx.renderInvite(birthday, sample)),
  true,
);
check(
  'the sizing container can be a labelled link with escaped attributes',
  /^<a class="invite-wrap" href="editor.html\?t=a&amp;b" aria-label="Use the &quot;Bash&quot; template">/.test(
    ctx.renderInvite(birthday, sample, { href: 'editor.html?t=a&b', label: 'Use the "Bash" template' }),
  ),
  true,
);
check(
  'the sizing container can be a span inside a label',
  /^<span class="invite-wrap">/.test(ctx.renderInvite(birthday, sample, { inline: true })),
  true,
);
check(
  'a decorative invite is hidden from screen readers',
  /^<div class="invite-wrap" aria-hidden="true">/.test(ctx.renderInvite(birthday, sample, { decorative: true })),
  true,
);
check(
  'a styled block renders its font, size step and color, and the details style reaches the date, venue and address',
  (() => {
    const html = ctx.renderInvite(birthday, {
      ...sample,
      styles: { title: { font: 'script', size: 2, color: 'accent' }, details: { size: -1 } },
    });
    return [
      html.match(/<h3 class="invite-title"([^>]*)>/)[1],
      ['when', 'venue', 'address'].map((c) => html.match(new RegExp(`<p class="invite-${c}"([^>]*)>`))[1]),
      html.match(/<p class="invite-hosts"([^>]*)>/)[1],
    ];
  })(),
  [
    ' style="font-family:var(--font-script);font-style:normal;font-weight:600;--block-scale:1.25;color:var(--i-accent)"',
    Array(3).fill(' style="--block-scale:0.9"'),
    '',
  ],
);
check(
  'the hero templates exist',
  ctx.HERO_TEMPLATES.map((id) => ctx.getTemplate(id).id),
  ctx.HERO_TEMPLATES,
);
check('there are three hero templates, one per card of the social preview card', ctx.HERO_TEMPLATES.length, 3);
const ids = ctx.TEMPLATES.map((t) => t.id);
check('the default template exists', ids.includes(ctx.DEFAULT_TEMPLATE), true);
check(
  'an unknown template id opens the default template',
  ctx.getTemplate('no-such-template').id,
  ctx.DEFAULT_TEMPLATE,
);
check(
  'the popular templates exist',
  (ctx.POPULAR_TEMPLATES || [null]).filter((id) => !ids.includes(id)),
  [],
);
check(
  'template ids are unique',
  ids.filter((id, i, ids) => ids.indexOf(id) !== i),
  [],
);

// Calendar file: events last three hours and may end the next day.
const now = new Date('2026-10-30T09:15:00Z');
const lines = (data) => ctx.buildIcs(data, now).split('\r\n');
const afternoon = lines({ title: 'Mia turns seven', date: '2026-12-12', time: '14:00' });
check(
  'a 14:00 event starts at 14:00',
  afternoon.find((l) => l.startsWith('DTSTART')),
  'DTSTART:20261212T140000',
);
check(
  'a 14:00 event ends at 17:00',
  afternoon.find((l) => l.startsWith('DTEND')),
  'DTEND:20261212T170000',
);
check(
  'the stamp is the given time',
  afternoon.find((l) => l.startsWith('DTSTAMP')),
  'DTSTAMP:20261030T091500Z',
);
const late = lines({ title: 'New year', date: '2026-12-31', time: '23:30' });
check(
  'a 23:30 event ends at 02:30 the next day',
  late.find((l) => l.startsWith('DTEND')),
  'DTEND:20270101T023000',
);
check(
  'an event without a time starts at noon',
  lines({ date: '2026-12-12' }).find((l) => l.startsWith('DTSTART')),
  'DTSTART:20261212T120000',
);
check(
  'summary text is escaped',
  lines({ title: 'Tea; cake, games', date: '2026-12-12' }).find((l) => l.startsWith('SUMMARY')),
  'SUMMARY:Tea\\; cake\\, games',
);
check(
  'a lone carriage return in the title cannot end a calendar line',
  ctx.buildIcs({ title: 'Tea\rATTENDEE:evil', date: '2026-12-12' }, now).replaceAll('\r\n', '').includes('\r'),
  false,
);
check(
  'a carriage return and line feed in the venue become one escaped break',
  lines({ title: 'Tea', venue: 'Hall\r\nDoor', date: '2026-12-12' }).find((l) => l.startsWith('LOCATION')),
  'LOCATION:Hall\\nDoor',
);
check(
  'the calendar file shows alarms one day and two hours before the event',
  afternoon.slice(afternoon.indexOf('BEGIN:VALARM'), afternoon.indexOf('END:VEVENT')),
  [
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    'DESCRIPTION:Mia turns seven',
    'END:VALARM',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT2H',
    'DESCRIPTION:Mia turns seven',
    'END:VALARM',
  ],
);
check('an event without a date has no calendar file', ctx.buildIcs({ title: 'Tea' }, now), null);
check(
  'every template sample has a calendar file',
  ctx.TEMPLATES.filter((t) => !ctx.buildIcs(ctx.makeInviteData(t), now)).map((t) => t.id),
  [],
);

// RFC 5545 section 3.1: lines stay within 75 octets; a longer one continues after a line break and one space.
const longestIcs = ctx.buildIcs(
  ctx.makeInviteData(birthday, {
    title: 'é'.repeat(48),
    hosts: 'Hosts, '.repeat(9),
    address: '🎂'.repeat(45),
    message: 'Café; '.repeat(19),
    rsvp: 'r'.repeat(40),
  }),
  now,
);
check(
  'no calendar line is longer than 75 octets',
  longestIcs
    .split('\r\n')
    .map((l) => new TextEncoder().encode(l).length)
    .filter((n) => n > 75),
  [],
);
check(
  'unfolding a calendar line restores its text',
  longestIcs
    .replace(/\r\n /g, '')
    .split('\r\n')
    .find((l) => l.startsWith('LOCATION')),
  `LOCATION:Willow Park Pavilion\\, ${'🎂'.repeat(45)}`,
);

// Calendar links: Google Calendar and Outlook.com open a new event with the same entry as the calendar file.
const tea = {
  title: 'Tea & cake',
  hosts: 'Ana',
  message: 'Bring a hat',
  rsvp: '',
  venue: 'Hall',
  address: '1 Main St',
  date: '2026-12-31',
  time: '23:30',
};
const [teaEntry] = ctx.calendarEntries(tea);
const query = (link) => Object.fromEntries(new URL(link).searchParams);
check(
  'the Google Calendar link fills the title, the three-hour floating times, the details and the place',
  [new URL(ctx.googleCalendarLink(tea, teaEntry)).origin, query(ctx.googleCalendarLink(tea, teaEntry))],
  [
    'https://calendar.google.com',
    {
      action: 'TEMPLATE',
      text: 'Tea & cake',
      dates: '20261231T233000/20270101T023000',
      details: 'Ana\nBring a hat',
      location: 'Hall, 1 Main St',
    },
  ],
);
check(
  'the Outlook link fills the title, the three-hour floating times, the details and the place',
  [new URL(ctx.outlookCalendarLink(tea, teaEntry)).origin, query(ctx.outlookCalendarLink(tea, teaEntry))],
  [
    'https://outlook.live.com',
    {
      path: '/calendar/action/compose',
      rru: 'addevent',
      subject: 'Tea & cake',
      startdt: '2026-12-31T23:30:00',
      enddt: '2027-01-01T02:30:00',
      body: 'Ana\nBring a hat',
      location: 'Hall, 1 Main St',
    },
  ],
);
check(
  'each sub-event with a date has its own calendar entry and the invitation without a date has none',
  [
    ctx
      .calendarEntries({
        ...tea,
        subEvents: [
          { name: 'Church', date: '2026-12-30', time: '12:00', venue: 'Chapel' },
          { name: 'Later', date: '', time: '', venue: '' },
          { name: 'Party', date: '2026-12-31', time: '', venue: '' },
        ],
      })
      .map((e) => [e.name, e.summary, e.location, query(ctx.googleCalendarLink(tea, e)).dates]),
    ctx.calendarEntries({ title: 'Tea' }),
  ],
  [
    [
      ['Church', 'Tea & cake: Church', 'Chapel', '20261230T120000/20261230T150000'],
      ['Party', 'Tea & cake: Party', 'Hall, 1 Main St', '20261231T120000/20261231T150000'],
    ],
    [],
  ],
);

test('the report link mails the contact address with the invitation link and the elements of a DSA notice', () => {
  const link = ctx.reportLink('https://www.petalpost.ro/e/AAAAAAAAAAAAAAAAAAAAAA');
  const url = new URL(link);
  const body = url.searchParams.get('body');
  assert.deepEqual(
    {
      scheme: url.protocol,
      to: url.pathname,
      subject: url.searchParams.get('subject'),
      link: body.includes('https://www.petalpost.ro/e/AAAAAAAAAAAAAAAAAAAAAA'),
      elements: ['Why this content is illegal', 'Your name:', 'Your email address:', 'good faith'].map((word) =>
        body.includes(word),
      ),
    },
    {
      scheme: 'mailto:',
      to: ctx.CONTACT,
      subject: 'Report of an invitation',
      link: true,
      elements: [true, true, true, true],
    },
  );
});

// Romanian localization: copy coverage, string key parity, sample limits, 24-hour time formatting, locale-scoped
// storage, diacritic slugs and Romanian DSA notice.
check(
  'every bilingual template has Romanian localization copy',
  ctx.TEMPLATES.filter((t) => (!t.locales || (t.locales.includes('en') && t.locales.includes('ro'))) && !t.ro).map(
    (t) => t.id,
  ),
  [],
);
// The key paths of a string group. A function counts by the keys of what it returns for an empty argument, and a
// list counts by its length.
const keyPaths = (value, path = '') => {
  if (typeof value === 'function') return keyPaths(value({}), `${path}()`);
  if (Array.isArray(value)) return [`${path}[${value.length}]`];
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => keyPaths(v, `${path}.${k}`));
  return [path];
};
const apiLimits = {
  replyNameLimit: 1,
  partySizeLimit: 1,
  replyNoteLimit: 1,
  replyAnswerLimit: 1,
  dailyEvents: 1,
  eventResponses: 1,
  partyNameLimit: 1,
  partySeatsLimit: 1,
  eventParties: 1,
  updateNoticeLimit: 1,
  passwordMin: 1,
  passwordMax: 1,
  signUpsPerDay: 1,
  draftsLimit: 1,
  wishes: { name: 80, text: 280, perBrowser: 3 },
};
const parityGaps = (groups) => {
  const [en, ro] = [keyPaths(groups.en), keyPaths(groups.ro)];
  return [
    ...en.filter((p) => !ro.includes(p)).map((p) => `ro lacks ${p}`),
    ...ro.filter((p) => !en.includes(p)).map((p) => `en lacks ${p}`),
  ];
};
check('every UI string group has the same keys in English and Romanian', parityGaps(UI), []);
test('every envelope style choice has a label in English and Romanian', () => {
  for (const lang of ['en', 'ro']) {
    for (const [property, values] of Object.entries(envelope.ENVELOPE_STYLE)) {
      assert.deepEqual(Object.keys(ENVELOPE_LABELS[lang][property]), values, `${lang} ${property}`);
    }
  }
});
check(
  'the API error messages have the same keys in English and Romanian',
  parityGaps({ en: apiMessages('en', apiLimits), ro: apiMessages('ro', apiLimits) }),
  [],
);
check(
  'the key parity check names a key that one language lacks',
  parityGaps({ en: { guest: { a: 'A', b: () => ({ c: 'C' }) } }, ro: { guest: { b: () => ({}) }, extra: 'E' } }),
  ['ro lacks .guest.a', 'ro lacks .guest.b().c', 'en lacks .extra'],
);
const roCategories = ctx.categoriesFor('ro');
check(
  'the Romanian occasions put Moț right after Botez and the English catalog leaves Moț out',
  [
    roCategories.indexOf('Moț') - roCategories.indexOf('Botez'),
    ctx
      .templatesFor('ro')
      .filter((t) => t.category === 'Moț')
      .map((t) => t.id),
    ctx.categoriesFor('en').includes('Moț'),
    ctx.templatesFor('en').filter((t) => t.category === 'Moț').length,
  ],
  [1, ['mot-foarfeca', 'mot-tava', 'mot-turta', 'mot-primul-an'], false, 0],
);
check(
  'every Romanian template sample fits its limits',
  ctx.templatesFor('ro').flatMap((t) =>
    Object.entries(ctx.FIELD_LIMITS)
      .filter(([f, max]) => max && (t.defaults[f] || '').length > max)
      .map(([f]) => `${t.id}.${f}`),
  ),
  [],
);
check(
  'Romanian hero and popular templates exist and there are three hero templates',
  [
    ctx.RO_HERO_TEMPLATES.length,
    ctx.RO_HERO_TEMPLATES.map((id) => ctx.getTemplate(id, 'ro').id),
    ctx.RO_POPULAR_TEMPLATES.filter((id) => !ids.includes(id)),
  ],
  [3, ctx.RO_HERO_TEMPLATES, []],
);
check(
  'renderInvite formats Romanian dates and 24-hour times with ora',
  (() => {
    const html = ctx.renderInvite(
      ctx.getTemplate('botez-porumbel', 'ro'),
      ctx.makeInviteData(ctx.getTemplate('botez-porumbel', 'ro'), { date: '2027-05-15', time: '14:30' }, 'ro'),
      { locale: 'ro-RO' },
    );
    return [html.includes('ora 14:30'), /\b(AM|PM)\b/.test(html)];
  })(),
  [true, false],
);
check(
  'slug strips Romanian diacritics cleanly',
  ctx.slug('Botezul lui Matei — Nuntă și Cununie'),
  'botezul-lui-matei-nunta-si-cununie',
);
check(
  'editorUrl targets /ro/editor.html for Romanian',
  ctx.editorUrl('botez-porumbel', 'ro'),
  '/ro/editor.html?t=botez-porumbel',
);
test('Romanian drafts stay isolated from English drafts in storage', () => {
  const map = new Map();
  const store = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
  const en = ctx.openInvite({ search: '?t=birthday', lang: 'en' });
  const ro = ctx.openInvite({ search: '?t=botez-porumbel', lang: 'ro' });
  ctx.saveDraft(en, store, 'en');
  ctx.saveDraft(ro, store, 'ro');
  assert.equal(ctx.openInvite({ ...ctx.storedInvite(store, 'en'), lang: 'en' }).d.title, 'Mia turns seven');
  assert.equal(ctx.openInvite({ ...ctx.storedInvite(store, 'ro'), lang: 'ro' }).d.title, 'Botezul lui Matei');
});
test('Romanian report link uses Romanian subject and DSA elements', () => {
  const link = ctx.reportLink('https://www.petalpost.ro/ro/e/AAAAAAAAAAAAAAAAAAAAAA', 'ro');
  const url = new URL(link);
  const body = url.searchParams.get('body');
  assert.deepEqual(
    {
      subject: url.searchParams.get('subject'),
      elements: ['De ce acest conținut este ilegal', 'Numele tău:', 'Adresa ta de email:', 'bună-credință'].map(
        (word) => body.includes(word),
      ),
    },
    { subject: 'Raportare invitație', elements: [true, true, true, true] },
  );
});
check(
  'a /ro/e/<id> invitation link opens its event as a Romanian guest, and eventPreviewMeta formats 24-hour time',
  [
    ctx.openInvite({ pathname: ctx.eventLink('', EVENT_ID, 'ro'), lang: 'ro' }).event,
    ctx
      .eventPreviewMeta(
        ctx.makeInviteData(
          ctx.getTemplate('botez-porumbel', 'ro'),
          { title: 'Botezul lui Matei', date: '2027-05-15', time: '14:30', venue: 'Biserica Sf. Elefterie' },
          'ro',
        ),
        'ro-RO',
      )
      .description.includes('ora 14:30 · Biserica Sf. Elefterie'),
  ],
  [EVENT_ID, true],
);

// The banner shows on an English page with a Romanian alternate, to a browser that prefers Romanian, until it is
// closed.
test('the Romanian language banner links the Romanian alternate only for Romanian browsers on open English pages', () => {
  const page = {
    lang: 'en',
    languages: ['en-US', 'ro-RO'],
    alternate: 'https://www.petalpost.ro/ro/invitatii-nunta.html',
    closed: false,
  };
  assert.equal(romanianBannerHref(page), '/ro/invitatii-nunta.html');
  assert.equal(romanianBannerHref({ ...page, languages: ['ro'] }), '/ro/invitatii-nunta.html');
  assert.equal(romanianBannerHref({ ...page, alternate: 'https://www.petalpost.ro/ro/' }), '/ro/');
  assert.equal(romanianBannerHref({ ...page, languages: ['en-US'] }), null);
  assert.equal(romanianBannerHref({ ...page, languages: [] }), null);
  assert.equal(romanianBannerHref({ ...page, lang: 'ro' }), null);
  assert.equal(romanianBannerHref({ ...page, alternate: null }), null);
  assert.equal(romanianBannerHref({ ...page, closed: true }), null);
});

test('validateUpdateNotice normalizes line breaks, counts code points and rejects control characters', () => {
  assert.deepEqual(invite.validateUpdateNotice(null), { ok: true, value: null });
  assert.deepEqual(invite.validateUpdateNotice('  Line 1\r\nLine 2\r '), { ok: true, value: 'Line 1\nLine 2' });
  const maxEmoji = '🎉'.repeat(invite.UPDATE_NOTICE_LIMIT);
  assert.deepEqual(invite.validateUpdateNotice(maxEmoji), { ok: true, value: maxEmoji });
  for (const bad of ['', '   ', `${maxEmoji}x`, 'a\tb', 'a\0b', 'a\x07b', '\uD800', 123, undefined]) {
    assert.deepEqual(invite.validateUpdateNotice(bad), { ok: false, value: null });
  }
});

test('normalizePartySubEvents validates subsets and stores all sub-events as the default empty list', () => {
  const d = {
    subEvents: [
      { id: 'civil', name: 'Civil' },
      { id: 'church', name: 'Church' },
      { id: 'dinner', name: 'Dinner' },
    ],
  };
  assert.deepEqual(invite.normalizePartySubEvents(d, ['dinner', 'civil']), ['civil', 'dinner']);
  assert.deepEqual(invite.normalizePartySubEvents(d, ['dinner', 'civil', 'church']), []);
  for (const bad of [[], ['unknown'], ['civil', 'civil'], ['civil', 'unknown'], null, 'civil']) {
    assert.equal(invite.normalizePartySubEvents(d, bad), null);
  }
  assert.equal(invite.normalizePartySubEvents({}, ['1']), null);
});
