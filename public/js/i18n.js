// Locale metadata, route pairings and UI copy shared by browser modules, static page generation and the RSVP API.
// No DOM access, so Node scripts and server/api.js import it directly; tests/check-dom-free.js enforces it.

export const LANGS = ['en', 'ro'];

const roPlural = new Intl.PluralRules('ro-RO');
// A Romanian count with its noun. one is the phrase for 1 and many the plural noun, as in "o zi", "3 zile" and
// "20 de zile". Counts in the plural category other, such as 20 and 120, take "de".
const roCount = (count, [one, many]) =>
  ({ one, few: `${count} ${many}` })[roPlural.select(count)] ?? `${count} de ${many}`;
// The time left in a result of countdown() in countdown.js, as in "3 days" and "3 zile".
const enLeft = ({ unit, count }) => `${count} ${unit === 'days' ? 'day' : 'hour'}${count === 1 ? '' : 's'}`;
const roLeft = ({ unit, count }) => roCount(count, unit === 'days' ? ['o zi', 'zile'] : ['o oră', 'ore']);

/** @param {string} [lang] */
export const normalizeLang = (lang) => (typeof lang === 'string' && lang.toLowerCase().startsWith('ro') ? 'ro' : 'en');

/** @param {string} [lang] */
export const localeOf = (lang) => (normalizeLang(lang) === 'ro' ? 'ro-RO' : 'en-US');

// Every English and Romanian page and its reciprocal alternate. Occasions and guides unique to Romanian have en: null.
// guide: true marks the hand-written guides.
export const ROUTE_PAIRS = [
  { key: 'home', en: 'index.html', ro: 'ro/index.html', indexed: true },
  { key: 'occasions', en: 'occasions.html', ro: 'ro/ocazii.html', indexed: true },
  { key: 'templates', en: 'templates.html', ro: 'ro/modele.html', indexed: true },
  { key: 'template', en: 'template.html', ro: 'ro/model.html', indexed: false },
  { key: 'editor', en: 'editor.html', ro: 'ro/editor.html', indexed: true },
  { key: 'manage', en: 'manage.html', ro: 'ro/manage.html', indexed: false },
  { key: 'birthday', en: 'birthday-invitations.html', ro: 'ro/invitatii-zi-de-nastere.html', indexed: true },
  { key: 'wedding', en: 'wedding-invitations.html', ro: 'ro/invitatii-nunta.html', indexed: true },
  { key: 'baby-shower', en: 'baby-shower-invitations.html', ro: 'ro/invitatii-baby-shower.html', indexed: true },
  { key: 'brunch', en: 'brunch-invitations.html', ro: 'ro/invitatii-brunch.html', indexed: true },
  { key: 'graduation', en: 'graduation-invitations.html', ro: 'ro/invitatii-absolvire.html', indexed: true },
  { key: 'housewarming', en: 'housewarming-invitations.html', ro: 'ro/invitatii-casa-noua.html', indexed: true },
  { key: 'botez', en: null, ro: 'ro/invitatii-botez.html', indexed: true },
  { key: 'cununie', en: null, ro: 'ro/invitatii-cununie.html', indexed: true },
  { key: 'mot', en: null, ro: 'ro/invitatii-mot.html', indexed: true },
  { key: 'wording', en: 'invitation-wording.html', ro: 'ro/text-invitatii.html', indexed: true, guide: true },
  {
    key: 'when-to-send',
    en: 'when-to-send-invitations.html',
    ro: 'ro/cand-sa-trimiti-invitatiile.html',
    indexed: true,
    guide: true,
  },
  { key: 'digital-or-printed', en: null, ro: 'ro/invitatii-digitale-sau-tiparite.html', indexed: true, guide: true },
  { key: 'about', en: 'about.html', ro: 'ro/despre.html', indexed: true },
  { key: 'help', en: 'help.html', ro: 'ro/ajutor.html', indexed: true },
  { key: 'ended', en: 'invitation-ended.html', ro: 'ro/invitatie-incheiata.html', indexed: false },
  { key: 'privacy', en: 'privacy.html', ro: 'ro/confidentialitate.html', indexed: true },
  { key: 'terms', en: 'terms.html', ro: 'ro/termeni.html', indexed: true },
  { key: 'sign-in', en: 'sign-in.html', ro: 'ro/autentificare.html', indexed: false },
  { key: 'sign-up', en: 'sign-up.html', ro: 'ro/creare-cont.html', indexed: false },
  { key: 'verify-email', en: 'verify-email.html', ro: 'ro/confirmare-email.html', indexed: false },
  { key: 'my-invitations', en: 'my-invitations.html', ro: 'ro/invitatiile-mele.html', indexed: false },
  { key: 'reset-password', en: 'reset-password.html', ro: 'ro/resetare-parola.html', indexed: false },
  { key: 'account-settings', en: 'account-settings.html', ro: 'ro/setari-cont.html', indexed: false },
];

/** @param {string} file */
export const canonicalPath = (file) => {
  if (file === 'index.html') return '/';
  if (file.endsWith('/index.html')) return `/${file.slice(0, -'index.html'.length)}`;
  return `/${file}`;
};

// The path of the page of route key in lang.
/**
 * @param {string} key
 * @param {'en' | 'ro'} lang
 */
export const pagePath = (key, lang) => canonicalPath(ROUTE_PAIRS.find((r) => r.key === key)[lang]);

/** @param {string} file */
export const fileLang = (file) => (file.startsWith('ro/') ? 'ro' : 'en');

/** @param {string} file */
export const routeForFile = (file) => ROUTE_PAIRS.find((pair) => pair.en === file || pair.ro === file) || null;

// Alternate links for <head>. Paired indexed pages emit en, ro and x-default (en); RO-only pages emit self ro only.
/**
 * @param {string} file
 * @param {string} origin
 */
export function alternatesFor(file, origin) {
  const pair = routeForFile(file);
  if (!pair || !pair.indexed) return [];
  if (pair.en && pair.ro) {
    const enUrl = `${origin}${canonicalPath(pair.en)}`;
    const roUrl = `${origin}${canonicalPath(pair.ro)}`;
    return [
      { hreflang: 'en', href: enUrl },
      { hreflang: 'ro', href: roUrl },
      { hreflang: 'x-default', href: enUrl },
    ];
  }
  const lang = pair.ro ? 'ro' : 'en';
  const target = pair.ro || pair.en;
  return [{ hreflang: lang, href: `${origin}${canonicalPath(target)}` }];
}

// Target path for the opposite-language switcher button on any page.
/** @param {string} file */
export function languageSwitchHref(file) {
  const lang = fileLang(file);
  const other = lang === 'ro' ? 'en' : 'ro';
  const pair = routeForFile(file);
  if (pair?.[other]) return canonicalPath(pair[other]);
  return other === 'ro' ? '/ro/' : '/';
}

// Path the Romanian language banner opens, or null when the banner stays hidden. It shows on an English page whose
// head has a Romanian alternate, to a browser that lists Romanian among its preferred languages, until the visitor
// closes it. alternate is that link's absolute href or null; the path keeps the link on the current origin.
/** @param {{ lang: string, languages: readonly string[], alternate: string | null, closed: boolean }} page */
export function romanianBannerHref({ lang, languages, alternate, closed }) {
  if (lang !== 'en' || !alternate || closed || !languages.some((l) => normalizeLang(l) === 'ro')) return null;
  return new URL(alternate).pathname;
}

export const CATEGORY_LABELS = {
  en: {
    Birthday: 'Birthday',
    Wedding: 'Wedding',
    'Baby shower': 'Baby shower',
    Brunch: 'Brunch',
    Graduation: 'Graduation',
    Housewarming: 'Housewarming',
  },
  ro: {
    Wedding: 'Nuntă',
    Cununie: 'Cununie',
    Botez: 'Botez',
    Moț: 'Moț',
    Birthday: 'Zi de naștere',
    Housewarming: 'Casă nouă',
    Graduation: 'Absolvire',
    'Baby shower': 'Baby shower',
    Brunch: 'Brunch',
  },
};

/**
 * @param {string} category
 * @param {string} [lang]
 */
export const categoryLabel = (category, lang = 'en') => CATEGORY_LABELS[normalizeLang(lang)][category] ?? category;

// Labels of the template styles and colors in templates.js, which the template feed filters by.
export const STYLE_LABELS = {
  en: { playful: 'Playful', botanical: 'Botanical', elegant: 'Elegant', cozy: 'Cozy' },
  ro: { playful: 'Jucăuș', botanical: 'Botanic', elegant: 'Elegant', cozy: 'Primitor' },
};

export const COLOR_LABELS = {
  en: {
    blush: 'Blush',
    sage: 'Sage',
    blue: 'Blue',
    lilac: 'Lilac',
    honey: 'Honey',
    terracotta: 'Terracotta',
    ivory: 'Ivory',
    dark: 'Dark',
  },
  ro: {
    blush: 'Roz pudrat',
    sage: 'Verde salvie',
    blue: 'Albastru',
    lilac: 'Lila',
    honey: 'Miere',
    terracotta: 'Teracotă',
    ivory: 'Ivoriu',
    dark: 'Închis',
  },
};

export const ACCENT_LABELS = {
  en: {
    '#A44E47': 'Rose',
    '#52704C': 'Sage',
    '#4F6993': 'Dusk blue',
    '#8A5F18': 'Honey',
    '#7A5A9A': 'Lilac',
    '#2F3D35': 'Evergreen',
  },
  ro: {
    '#A44E47': 'Trandafiriu',
    '#52704C': 'Salvie',
    '#4F6993': 'Albastru ardezie',
    '#8A5F18': 'Miere',
    '#7A5A9A': 'Liliac',
    '#2F3D35': 'Verde brad',
  },
};

/**
 * @param {string} hex
 * @param {string} [lang]
 */
export const accentLabel = (hex, lang = 'en') => ACCENT_LABELS[normalizeLang(lang)][hex] ?? hex;

// Labels of the envelope style choices in envelope.js, by property.
export const ENVELOPE_LABELS = {
  en: {
    color: {
      cream: 'Cream',
      ochre: 'Ochre',
      sage: 'Sage',
      rose: 'Rose',
      blue: 'Blue',
      lilac: 'Lilac',
      forest: 'Forest green',
    },
    liner: { botanical: 'Leaves', floral: 'Flowers', dots: 'Dots', stripes: 'Stripes', plain: 'Plain' },
    seal: { gold: 'Gold', sage: 'Sage', burgundy: 'Burgundy', bronze: 'Bronze', rose: 'Rose' },
    emblem: {
      leaf: 'Leaf',
      flower: 'Flower',
      laurel: 'Laurel',
      rings: 'Rings',
      heart: 'Heart',
      star: 'Star',
      initial: 'Initials',
    },
  },
  ro: {
    color: {
      cream: 'Crem',
      ochre: 'Ocru',
      sage: 'Salvie',
      rose: 'Roz',
      blue: 'Albastru',
      lilac: 'Lila',
      forest: 'Verde brad',
    },
    liner: { botanical: 'Frunze', floral: 'Flori', dots: 'Buline', stripes: 'Dungi', plain: 'Simplu' },
    seal: { gold: 'Auriu', sage: 'Salvie', burgundy: 'Vișiniu', bronze: 'Bronz', rose: 'Roz' },
    emblem: {
      leaf: 'Frunză',
      flower: 'Floare',
      laurel: 'Lauri',
      rings: 'Verighete',
      heart: 'Inimă',
      star: 'Stea',
      initial: 'Inițiale',
    },
  },
};

// Strings that scripts write into pages, one group per feature in each language. Both languages have the same keys.
export const UI = {
  en: {
    templateFeed: {
      filters: 'Filters',
      all: 'All',
      occasion: 'Occasion',
      style: 'Style',
      color: 'Color',
      count: (n) => `Showing ${n} template${n === 1 ? '' : 's'}`,
      none: 'No template matches these filters.',
      clear: 'Show all templates',
    },
    help: {
      count: (n) => `${n} answer${n === 1 ? '' : 's'}`,
      none: 'No answer matches your search. Write to us and we will help.',
    },
    editor: {
      envelopePreview: ({ color, liner, seal, emblem }) =>
        `Envelope: ${color}. Liner: ${liner}. Seal: ${seal}, ${emblem}.`,
      defaultSwatch: 'Template default',
      charsLeft: (n) => `${n} left`,
      resetConfirm: 'Replace all your text with the template sample?',
      resetDone: 'Text reset to the template sample.',
      copyPrompt: 'Copy this link:',
      imageToolLoading: 'The image tool is still loading. Try again in a moment.',
      preparingImage: 'Preparing the image.',
      downloaded: 'Invite downloaded.',
      inviteShared: 'Invite shared.',
      downloadFailed: 'The download failed. Try again, or take a screenshot of the preview.',
      guestListDate: 'Add an event date before publishing a guest-list invitation.',
      publish: 'Publish',
      publishChanges: 'Publish changes',
      publishing: 'Publishing.',
      publishedHeading: 'Invitation published',
      changesPublishedHeading: 'Changes published',
      storageRefused:
        'This browser cannot keep the invitation. After a reload, Publish makes a new invitation, and this one stays in My invitations.',
      deletedOnServer: 'This invitation was deleted with its replies. Publish again to make a new invitation link.',
      eventLinkCopied: 'Invitation link copied. Paste it into a message to your guests.',
      eventLinkShared: 'Invitation link shared.',
      // The studio toolbar, the text blocks list and the envelope view, from desktop screens 08 and 11.
      saving: 'Saving',
      saved: 'Saved',
      zoom: (percent) => `${percent}%`,
      blocks: {
        eyebrow: 'Opening line',
        title: 'Event name',
        hosts: 'Hosted by',
        details: 'Date, venue and address',
        message: 'Short note',
        rsvp: 'How to reply',
      },
    },
    // The guest view of a published invitation and its reply form.
    guest: {
      // The argument is a result of countdown() in countdown.js.
      countdown: ({ unit, count }) => `Starts in ${count} ${unit === 'days' ? 'day' : 'hour'}${count === 1 ? '' : 's'}`,
      replyErrors: (limits) => ({
        name: 'Enter your name.',
        attending: 'Choose whether you will attend.',
        partySize: `Enter a number from 1 to ${limits.partySize}.`,
        note: `Use at most ${limits.note} characters.`,
      }),
      sampleReply:
        'Sample reply checked locally. Nothing was sent. Use Make your own to collect real replies and track headcount.',
      sendingReply: 'Sending your reply.',
      replySent: 'Reply sent',
      replyUpdated: 'Reply updated',
      replyLinkCopied: 'Edit link copied. Keep it to change your reply later.',
      missingHeading: 'This invitation does not exist',
      endedHeading: 'This invitation has ended',
      loadFailedHeading: 'The invitation could not be loaded',
      defaultGuestHeading: 'You are invited',
      savedReplyShown: 'Your saved reply is shown. Change it and send it again.',
      noSavedReply: 'No reply is saved under this link yet. Send the form to save one.',
      withdrawConfirm: 'Withdraw your reply? The host will no longer see it.',
      withdrawingReply: 'Withdrawing your reply.',
      brokenHeading: 'This invite link is incomplete',
      brokenMessage: 'This invite link is incomplete. Ask the host to send the whole link again.',
      openingHeading: 'Opening the invitation',
      sampleNotice: 'Sample invitation. Replies submitted here are not saved.',
      replyLinkUnavailable:
        'This link no longer works. Use the personal link the host sent you to view or change your reply.',
    },
    // The confirmation pass that a guest downloads after replying, in pass.js.
    pass: {
      heading: 'Your confirmation pass',
      hint: 'Keep a picture of your reply with your answers and seats.',
      guest: 'Guest',
      reply: 'Reply',
      attending: 'Attending',
      declined: 'Not attending',
      seats: (n) => `Seats: ${n}`,
      download: 'Download the pass',
      preparing: 'Preparing the pass.',
      downloaded: 'Pass downloaded.',
      failed: 'The download failed. Try again, or take a screenshot of the pass.',
    },
    // The wishes form and the tracker's visibility and moderation controls.
    wishes: {
      sent: 'Your wish was sent.',
      empty: 'No wishes yet.',
      hide: 'Hide wish',
      show: 'Show wish',
      hideFrom: (name) => `Hide wish from ${name}`,
      showFrom: (name) => `Show wish from ${name}`,
      shared: 'The tree is visible to guests.',
      private: 'The tree is visible only to hosts.',
      storage: 'Allow site storage in your browser to send a wish.',
    },
    // The registry links in the editor's Details step and on the guest page.
    registry: {
      link: (n) => ({ name: `Registry link ${n}`, remove: 'Remove', removeLabel: `Remove registry link ${n}` }),
      title: 'Title',
      url: 'Address',
      note: 'Note (optional)',
      invalid: 'Give each registry link an address that starts with https://, or remove the link.',
      heading: 'Gift registry',
      open: 'Open the registry',
      openLabel: (title) => `Open ${title} in a new tab`,
    },
    // The labels of the sealed envelope on the guest page, in opening.js.
    opening: {
      open: 'Open the invitation',
      skip: 'Skip the animation',
      tap: 'Tap to open the envelope',
      next: 'Tap to continue',
    },
    personal: {
      greeting: (name) => `Hello, ${name}!`,
      reminder: 'Please let us know if you can come.',
      updateHeading: 'Update from the host',
      unavailable: 'This link no longer works. Ask the host for a new one.',
      noReply: 'No reply yet',
      showFriend: 'Show a friend',
      viewShared: 'View link shared.',
      viewCopied: 'View link copied.',
      heading: 'Reply to the host',
      attending: 'Will you come?',
      yes: 'Yes, I will come',
      no: 'No, I cannot come',
      seats: 'People in your party, you included',
      note: 'Note (optional)',
      noteHint: 'Dietary needs or a message. Visible only to the host.',
      send: 'Send reply',
      withdraw: 'Withdraw my reply',
      withdrawn: 'Reply withdrawn',
    },
    seating: {
      add: 'Add table',
      name: 'Table name or number',
      capacity: 'Capacity',
      save: 'Save table',
      remove: 'Remove table',
      removeConfirm: 'Remove this table? Its parties will be unassigned.',
      picker: 'Move to table',
      unassigned: 'Unassigned',
      unassignedCount: (n) =>
        n === 0 ? 'Every party has a table.' : `${n} ${n === 1 ? 'party has' : 'parties have'} no table yet.`,
      move: 'Move party',
      seats: (filled, free) => `${filled} filled, ${free} free`,
      over: (seats) => `Over capacity by ${seats}`,
      partySeats: (seats) => `${seats} ${seats === 1 ? 'seat' : 'seats'}`,
      declined: 'Declined',
      publish: 'Publish seating plan',
      unpublish: 'Unpublish seating plan',
      unpublished: 'Guests do not see their table yet.',
      published: 'Guests see their table on their personal link.',
      guestHeading: 'Your table',
      invalid: 'Enter a name and a valid number of seats for the table.',
    },
    guestList: {
      invalidName: (max) => `Enter a name of up to ${max} characters on each line.`,
      csvColumns: ['Name', 'Status', 'Seats', 'Attending', 'Note'],
      csvFile: 'petalpost-guest-list',
      replied: 'Replied',
      limit: (max) => `The guest list can have up to ${max} parties.`,
      rename: 'Rename',
      renamePrompt: 'Enter the new party name.',
      renameInvalid: (max) => `Enter a party name of 1 to ${max} characters.`,
      delete: 'Delete party',
      confirmDelete: (name) => `Delete "${name}" and its reply?`,
      partial: 'Some parties were added. The remaining names are still in the form.',
      retryPaste: 'Try adding again with the same names and seats, or reload to check which parties were added.',
      acceptedSeats: (n) => (n === 1 ? 'accepted seat' : 'accepted seats'),
      declinedParties: (n) => (n === 1 ? 'declined party' : 'declined parties'),
      pendingParties: (n) => (n === 1 ? 'party without a reply' : 'parties without a reply'),
      defaultSeats: (n) => `Default seats: ${n}`,
      language: { en: 'English', ro: 'Romanian' },
      answer: (yes, n) => `Replied. ${yes ? 'Yes' : 'No'}, ${n} ${n === 1 ? 'person' : 'people'}.`,
      overBy: (n) => `Over by ${n}`,
      noReply: 'No reply yet',
      notOpened: 'Not opened',
      opened: 'Opened',
      firstOpened: (time) => `First opened ${time}`,
      lastOpened: (time) => `Last opened ${time}`,
      seatsLabel: 'Reply seats',
      saveSeats: 'Save seats',
      seatsSaved: 'Seats updated.',
      link: 'Personal link',
      copy: 'Copy message',
      copied: 'Message copied.',
      copyPrompt: 'Copy this message:',
      whatsapp: 'Send on WhatsApp',
      remind: 'Remind on WhatsApp',
      reminderUsed: 'WhatsApp opened',
      revoke: 'Revoke personal link',
      regenerate: 'Regenerate personal link',
      revokeConfirm: 'Revoke this personal link? It will stop working.',
      regenerateConfirm: 'Generate a new personal link? Any earlier link will stop working.',
      revoked: 'Personal link revoked.',
      regenerated: 'Personal link regenerated.',
      preview: 'Preview as this guest',
      editReply: 'Edit reply',
      saveReply: 'Save reply',
      cancel: 'Cancel',
      replySaved: 'Reply saved.',
      attending: 'Will they come?',
      yes: 'Yes',
      no: 'No',
      seats: 'People attending',
      note: 'Note',
      openCurrent: 'Anyone with the invitation link can reply.',
      guestListCurrent: 'Only guests with a personal link can reply.',
      switchToOpenConfirm: 'Switch to open mode? Anyone with the invitation link will be able to reply.',
      switchConfirm:
        'Switch this invitation to the guest-list mode? Your invitation link and earlier replies stay, and the public link stops taking new replies.',
      attachTo: 'Attach to party',
      attach: 'Attach',
      attached: 'Reply attached to party.',
      noPartyToAttach: 'Add a party without a reply to attach this reply.',
    },
    // The guest-list CSV import of the Guests tab. An error names the problem in one row of the file.
    guestImport: {
      tooBig: 'Choose a CSV file of up to 1 MB.',
      unreadable: 'This file cannot be read. Choose a CSV file.',
      empty: 'The file has no parties.',
      column: (n) => `Column ${n}`,
      notInFile: 'Not in the file',
      errors: {
        name: (max) => `Enter a name of up to ${max} characters.`,
        seats: (max) => `Enter seats from 1 to ${max}.`,
        lang: 'Enter English or Romanian.',
      },
      ready: (n) => `${n} ${n === 1 ? 'party is' : 'parties are'} ready to import.`,
      skipped: (n) => `${n} ${n === 1 ? 'row has an error and is skipped' : 'rows have errors and are skipped'}.`,
      submit: (n) => `Import ${n} ${n === 1 ? 'party' : 'parties'}`,
      added: (n) => `${n} ${n === 1 ? 'party' : 'parties'} added to the guest list.`,
      retry: 'Import again to add the rest. A party already added is not added twice.',
    },
    deadline: {
      none: 'No RSVP deadline is set. Replies stay open until the invitation ends.',
      open: (date) => `Replies close on ${date} at 23:59 Europe/Bucharest time.`,
      closed: (date) => `Replies are closed. The RSVP deadline passed on ${date}.`,
      guestOpen: (date) => `Please reply by ${date}.`,
      saved: 'RSVP deadline saved.',
      cleared: 'RSVP deadline cleared. Replies are open.',
    },
    partyUpdate: {
      invalid: (max) => `Enter an update of 1 to ${max} characters.`,
      saved: 'Update saved.',
      removed: 'Update removed.',
      removeConfirm: 'Remove the update from every personal link and view link?',
    },
    // The countdowns to the RSVP deadline and the deletion of a guest list, and the tracker's nudges. A left argument
    // is a result of countdown() in countdown.js.
    countdowns: {
      deadline: (left) => `Replies close in ${enLeft(left)}.`,
      pending: (n) => `${n} ${n === 1 ? 'party has' : 'parties have'} not replied.`,
      deletion: (left) => `The guest list and its replies are deleted in ${enLeft(left)}.`,
      deletionDue: 'The guest list and its replies are deleted within a day.',
      download: 'Download the guest-list CSV to keep a copy.',
    },
    // The progress ring of the tracker's Overview tab: part of whole parties replied, or part of whole replies said
    // yes.
    // The Overview tab of the tracker, from desktop screen 13: the stat cards, the breakdown and the recent replies.
    overview: {
      attending: 'Attending',
      declined: 'Declined',
      pending: 'Pending',
      repliesTitle: 'Replies',
      guests: 'Guests',
      seats: 'Seats',
      parties: 'Parties',
      noReply: 'No reply',
      replies: 'Replies',
      received: 'Received',
      daysLeft: (n) => (n === 1 ? 'Day left' : 'Days left'),
      hoursLeft: (n) => (n === 1 ? 'Hour left' : 'Hours left'),
      untilEvent: 'Until the event',
      noDate: 'No date set',
      eventPassed: 'The event has passed',
      totalInvited: 'Parties invited',
      totalReplies: 'Replies',
      legendAttending: (n) => `Attending (${n})`,
      legendDeclined: (n) => `Declined (${n})`,
      legendPending: (n) => `Pending (${n})`,
      answerYes: 'Attending',
      answerNo: 'Declined',
    },
    // The editor fields and buttons of sub-event n, counted from 1.
    subEvents: {
      part: (n) => ({
        legend: `Part ${n}`,
        name: 'Name',
        date: 'Date',
        time: 'Start time',
        venue: 'Venue',
        up: 'Up',
        down: 'Down',
        remove: 'Remove',
        upLabel: `Move part ${n} up`,
        downLabel: `Move part ${n} down`,
        removeLabel: `Remove part ${n}`,
      }),
    },
    // The answers of a reply to each sub-event in the reply forms, the tracker and the CSV files. A sub-event appears
    // under its name, or as part n, counted from 1, when it has none. An answer argument is {attending, partySize},
    // and a totals argument is a result of subEventTally in rsvp.js. The tracker's totals add pending from
    // partySubEventTally in guest-list.js.
    subEventReplies: {
      untitled: (n) => `Part ${n}`,
      yes: 'Yes',
      no: 'No',
      people: 'People attending',
      error: (limit) => `Answer each part, with 1 to ${limit} people for each part you come to.`,
      noAnswer: 'No answer',
      answer: ({ attending, partySize: n }) => (attending ? `Yes, ${n} ${n === 1 ? 'person' : 'people'}` : 'No'),
      line: (name, answer) => `${name}: ${answer}`,
      totals: ({ name, yes, no, attending, unanswered, pending = 0 }) =>
        `${name}: ${attending} ${attending === 1 ? 'person' : 'people'} attending, ${yes} yes, ${no} no${unanswered ? `, ${unanswered} without an answer` : ''}${pending ? `, ${pending} ${pending === 1 ? 'party' : 'parties'} without a reply` : ''}`,
      csvAnswer: (name) => `${name}: attending`,
      csvPeople: (name) => `${name}: people`,
      csvTotal: 'Total',
      seatsBySubEvent: 'Use Edit reply to change the people at each part.',
      invitedTo: 'Invited to',
      saveInvited: 'Save parts',
      invitedSaved: 'Parts saved.',
      chooseOne: 'Choose at least one part.',
      bulkInvitedTo: 'Invite the shown parties to',
      bulkSave: 'Apply to the shown parties',
      bulkNone: 'No parties match the search and filter.',
      bulkSaved: (n) => `Parts saved for ${n} ${n === 1 ? 'party' : 'parties'}.`,
    },
    // The menu options in the editor, and the meal counts of a reply in the reply forms, the tracker and the CSV files.
    // An option appears under its name, or as option n, counted from 1, when it has none. A count argument and a totals
    // argument are {name, count} of one option, and counts joins the count texts of every option.
    menu: {
      untitled: (n) => `Option ${n}`,
      option: (n) => ({ name: `Menu option ${n}`, remove: 'Remove', removeLabel: `Remove menu option ${n}` }),
      legend: 'Menu',
      hint: 'Give the number of people for each menu option. The numbers add up to the people attending.',
      error: 'Give the number of people for each menu option, adding up to the people attending.',
      count: ({ name, count }) => `${count} ${name}`,
      counts: (list) => `Menu: ${list}`,
      noCounts: 'Menu: not given',
      totals: ({ name, count }) => `${name}: ${count} ${count === 1 ? 'meal' : 'meals'}`,
      missing: (n) => `${n} attending ${n === 1 ? 'reply' : 'replies'} without menu counts`,
      csvCount: (name) => `${name}: meals`,
    },
    // The custom questions in the editor, and a reply's answers to them in the reply forms and the tracker. A question
    // appears as its text, or as question n, counted from 1, when it has none.
    questions: {
      untitled: (n) => `Question ${n}`,
      question: (n) => ({ name: `Question ${n}`, remove: 'Remove', removeLabel: `Remove question ${n}` }),
      hint: 'Optional.',
      error: (limit) => `Use at most ${limit} characters in each answer.`,
    },
    manage: {
      defaultHeading: 'Your invitation',
      replyOne: 'reply',
      replyMany: 'replies',
      yesOne: 'yes',
      yesMany: 'yes',
      noOne: 'no',
      noMany: 'no',
      attendingOne: 'person attending',
      attendingMany: 'people attending',
      personOne: 'person',
      personMany: 'people',
      yesCount: (n) => `Yes, ${n} ${n === 1 ? 'person' : 'people'}`,
      no: 'No',
      replied: 'Replied',
      changed: 'Changed',
      loading: 'Loading the replies.',
      missingHeading: 'This invitation does not exist',
      endedHeading: 'This invitation has ended',
      loadFailedHeading: 'The invitation could not be loaded',
      eventLinkCopied: 'Invitation link copied. Paste it into a message to your guests.',
      copyPrompt: 'Copy this link:',
      deleteConfirm: 'Delete this invitation and all its replies? This cannot be undone.',
      deletedHeading: 'Invitation deleted',
      deletedMessage: 'The invitation and all its replies are deleted from Petalpost.',
      incompleteHeading: 'This management link is incomplete',
      incompleteMessage: 'This management link is incomplete. Open the whole link from where you saved it.',
      claiming: 'Adding the invitation to your account.',
      claimFailedHeading: 'This management link does not work',
    },
    coHosts: {
      acceptHeading: 'Co-host invite',
      acceptAs: (email) => `Accept this invite as ${email}.`,
      remove: 'Remove',
      removeMember: (email) => `Remove ${email}`,
      revoke: 'Revoke link',
      pending: (date) => `Link expires on ${date}`,
      copied: 'Link copied.',
      copyManually: 'Select and copy the link.',
    },
    endInvitation: {
      description: 'Guests lose access to the invitation. You can still see their replies in the tracker.',
      confirm: 'End this invitation? Guests will lose access.',
      ended: 'The invitation has ended.',
    },
    myInvitations: {
      loading: 'Loading your invitations.',
      untitled: 'Untitled invitation',
      noUpcoming: 'You have no upcoming invitations. Make one in the editor and publish it.',
      noPast: 'You have no past invitations.',
      noDrafts: 'You have no drafts. While you are signed in, the editor saves every change here.',
      draft: 'Draft',
      changes: 'Unpublished changes',
      deleteDraft: (title) => `Delete the draft ${title}`,
      deleteDraftConfirm: 'Delete this draft? This cannot be undone.',
      deleteChangesConfirm: 'Delete these unpublished changes? The published invitation stays as it is.',
      draftDeleted: 'The draft is deleted.',
    },
    account: {
      sent: (email) => `We sent an email to ${email}. Open the link in it to continue.`,
      signedIn: 'You are signed in.',
      wait: (seconds) => `Too many failed sign-ins. Try again in ${seconds} seconds.`,
      confirming: 'Confirming your email address.',
      confirmed: 'Your email address is confirmed.',
      unconfirmed: (email) =>
        `Open the link in the email we sent to ${email}. The link works for 1 hour. If it has expired, send a new one.`,
      resent: (email) => `We sent a new link to ${email}. It works for 1 hour.`,
      resetSent: (email) => `If ${email} has a Petalpost account, we sent a link to it. The link works for 1 hour.`,
      newPassword: 'Choose a new password of at least 10 characters.',
      passwordReset: 'Your password is changed. Sign in with the new password.',
      loading: 'Loading your account.',
      emailSent: (email) =>
        `We sent a link to ${email}. Your address changes when you open it. The link works for 1 hour.`,
      passwordChanged: 'Your password is changed. Every other device is signed out.',
      deleteConfirm: 'Delete the account with all its invitations and their replies?',
    },
    // Excel in English uses a comma between values.
    csv: {
      separator: ',',
      columns: ['Name', 'Attending', 'Party size', 'Note', 'Replied', 'Changed'],
      yes: 'Yes',
      no: 'No',
      notInvited: 'Not invited',
      file: 'petalpost-replies',
    },
    rsvp: {
      offline: 'Petalpost could not be reached. Check your connection and try again.',
      unexpected: 'Something went wrong on the server. Try again in a minute.',
    },
    report: {
      subject: 'Report of an invitation',
      body: (url) =>
        [
          `Invitation: ${url}`,
          '',
          'Why this content is illegal, with the law or rule it breaks:',
          '',
          '',
          'Your name:',
          'Your email address:',
          '',
          'I am reporting this in good faith and believe that the information above is accurate and complete.',
        ].join('\n'),
    },
  },
  ro: {
    templateFeed: {
      filters: 'Filtre',
      all: 'Toate',
      occasion: 'Ocazie',
      style: 'Stil',
      color: 'Culoare',
      count: (n) => `Se afișează ${roCount(n, ['un model', 'modele'])}`,
      none: 'Niciun model nu se potrivește acestor filtre.',
      clear: 'Arată toate modelele',
    },
    help: {
      count: (n) => roCount(n, ['un răspuns', 'răspunsuri']),
      none: 'Niciun răspuns nu se potrivește căutării. Scrie-ne și te ajutăm.',
    },
    editor: {
      envelopePreview: ({ color, liner, seal, emblem }) =>
        `Plic: ${color}. Căptușeală: ${liner}. Sigiliu: ${seal}, ${emblem}.`,
      defaultSwatch: 'Culoarea modelului',
      charsLeft: (n) => (n === 1 ? 'Mai rămâne 1' : `Mai rămân ${n}`),
      resetConfirm: 'Înlocuiești tot textul cu exemplul modelului?',
      resetDone: 'Textul a fost resetat la exemplul modelului.',
      copyPrompt: 'Copiază acest link:',
      imageToolLoading: 'Instrumentul pentru imagine încă se încarcă. Încearcă din nou imediat.',
      preparingImage: 'Se pregătește imaginea.',
      downloaded: 'Invitația a fost descărcată.',
      inviteShared: 'Invitația a fost distribuită.',
      downloadFailed: 'Descărcarea a eșuat. Încearcă din nou sau fă o captură de ecran.',
      guestListDate: 'Adaugă data evenimentului înainte de a publica o invitație cu listă de invitați.',
      publish: 'Publică',
      publishChanges: 'Publică modificările',
      publishing: 'Se publică.',
      publishedHeading: 'Invitație publicată',
      changesPublishedHeading: 'Modificări publicate',
      storageRefused:
        'Acest browser nu poate păstra invitația. După o reîncărcare, Publică face o invitație nouă, iar aceasta rămâne în Invitațiile mele.',
      deletedOnServer: 'Această invitație a fost ștearsă împreună cu răspunsurile. Publică din nou pentru un link nou.',
      eventLinkCopied: 'Linkul invitației a fost copiat. Trimite-l într-un mesaj invitaților.',
      eventLinkShared: 'Linkul invitației a fost distribuit.',
      // The studio toolbar, the text blocks list and the envelope view, from desktop screens 08 and 11.
      saving: 'Se salvează',
      saved: 'Salvat',
      zoom: (percent) => `${percent}%`,
      blocks: {
        eyebrow: 'Rândul de deschidere',
        title: 'Numele evenimentului',
        hosts: 'Gazdele',
        details: 'Data, locul și adresa',
        message: 'Nota scurtă',
        rsvp: 'Cum se răspunde',
      },
    },
    // The guest view of a published invitation and its reply form.
    guest: {
      // The argument is a result of countdown() in countdown.js.
      countdown: ({ unit, count }) =>
        `Începe peste ${roCount(count, unit === 'days' ? ['o zi', 'zile'] : ['o oră', 'ore'])}`,
      replyErrors: (limits) => ({
        name: 'Scrie-ți numele.',
        attending: 'Alege dacă participi.',
        partySize: `Scrie un număr de la 1 la ${limits.partySize}.`,
        note: `Folosește cel mult ${limits.note} de caractere.`,
      }),
      sampleReply:
        'Răspunsul demonstrativ a fost verificat local. Nimic nu a fost trimis. Apasă „Creează invitația ta” pentru răspunsuri reale.',
      sendingReply: 'Se trimite răspunsul.',
      replySent: 'Răspuns trimis',
      replyUpdated: 'Răspuns actualizat',
      replyLinkCopied: 'Linkul de modificare a fost copiat. Păstrează-l pentru a schimba răspunsul mai târziu.',
      missingHeading: 'Această invitație nu există',
      endedHeading: 'Această invitație s-a încheiat',
      loadFailedHeading: 'Invitația nu a putut fi încărcată',
      defaultGuestHeading: 'Ești invitat',
      savedReplyShown: 'Este afișat răspunsul tău salvat. Modifică-l și trimite-l din nou.',
      noSavedReply: 'Încă nu există un răspuns salvat la acest link. Trimite formularul pentru a-l salva.',
      withdrawConfirm: 'Retragi răspunsul? Gazda nu îl va mai vedea.',
      withdrawingReply: 'Se retrage răspunsul.',
      brokenHeading: 'Acest link de invitație este incomplet',
      brokenMessage: 'Acest link de invitație este incomplet. Roagă gazda să trimită din nou linkul întreg.',
      openingHeading: 'Se deschide invitația',
      sampleNotice: 'Invitație demonstrativă. Răspunsurile trimise aici nu se salvează.',
      replyLinkUnavailable:
        'Acest link nu mai funcționează. Folosește linkul personal trimis de gazdă pentru a vedea sau modifica răspunsul.',
    },
    // The labels of the sealed envelope on the guest page, in opening.js.
    pass: {
      heading: 'Confirmarea ta',
      hint: 'Păstrează o imagine a răspunsului tău, cu răspunsurile și locurile.',
      guest: 'Invitat',
      reply: 'Răspuns',
      attending: 'Particip',
      declined: 'Nu particip',
      seats: (n) => `Locuri: ${n}`,
      download: 'Descarcă confirmarea',
      preparing: 'Se pregătește confirmarea.',
      downloaded: 'Confirmare descărcată.',
      failed: 'Descărcarea a eșuat. Încearcă din nou sau fă o captură de ecran a confirmării.',
    },
    wishes: {
      sent: 'Urarea ta a fost trimisă.',
      empty: 'Încă nu sunt urări.',
      hide: 'Ascunde urarea',
      show: 'Arată urarea',
      hideFrom: (name) => `Ascunde urarea de la ${name}`,
      showFrom: (name) => `Arată urarea de la ${name}`,
      shared: 'Invitații pot vedea copacul.',
      private: 'Doar gazdele pot vedea copacul.',
      storage: 'Permite stocarea locală în browser pentru a trimite o urare.',
    },
    registry: {
      link: (n) => ({ name: `Lista de cadouri ${n}`, remove: 'Șterge', removeLabel: `Șterge lista de cadouri ${n}` }),
      title: 'Titlu',
      url: 'Adresă',
      note: 'Notă (opțional)',
      invalid: 'Dă fiecărei liste de cadouri o adresă care începe cu https:// sau șterge lista.',
      heading: 'Lista de cadouri',
      open: 'Deschide lista',
      openLabel: (title) => `Deschide ${title} într-o filă nouă`,
    },
    opening: {
      open: 'Deschide invitația',
      skip: 'Sari peste animație',
      tap: 'Atinge pentru a deschide plicul',
      next: 'Atinge pentru a continua',
    },
    personal: {
      greeting: (name) => `Bună, ${name}!`,
      reminder: 'Te rugăm să ne spui dacă poți veni.',
      updateHeading: 'Mesaj nou de la gazdă',
      unavailable: 'Acest link nu mai funcționează. Cere-i gazdei un link nou.',
      noReply: 'Fără răspuns',
      showFriend: 'Arată invitația unui prieten',
      viewShared: 'Linkul de vizualizare a fost trimis.',
      viewCopied: 'Linkul de vizualizare a fost copiat.',
      heading: 'Confirmă participarea',
      attending: 'Vei participa?',
      yes: 'Da, voi veni',
      no: 'Nu pot ajunge',
      seats: 'Număr de persoane, inclusiv tu',
      note: 'Notă (opțional)',
      noteHint: 'Restricții alimentare sau un mesaj. Doar gazda îl vede.',
      send: 'Trimite răspunsul',
      withdraw: 'Retrage răspunsul',
      withdrawn: 'Răspuns retras',
    },
    seating: {
      add: 'Adaugă o masă',
      name: 'Numele sau numărul mesei',
      capacity: 'Număr de locuri',
      save: 'Salvează masa',
      remove: 'Elimină masa',
      removeConfirm: 'Elimini masa? Grupurile de la această masă vor rămâne fără masă.',
      picker: 'Mută la masă',
      unassigned: 'Fără masă',
      unassignedCount: (n) =>
        n === 0
          ? 'Fiecare grup are o masă.'
          : n === 1
            ? 'Un grup nu are încă masă.'
            : `${roCount(n, ['grup', 'grupuri'])} nu au încă masă.`,
      move: 'Mută grupul',
      seats: (filled, free) => `${filled} locuri ocupate, ${free} libere`,
      over: (seats) => `Peste capacitate cu ${roCount(seats, ['1 loc', 'locuri'])}`,
      partySeats: (seats) => roCount(seats, ['1 loc', 'locuri']),
      declined: 'A refuzat',
      publish: 'Publică planul meselor',
      unpublish: 'Retrage planul meselor',
      unpublished: 'Invitații nu își văd încă masa.',
      published: 'Invitații își văd masa pe linkul personal.',
      guestHeading: 'Masa ta',
      invalid: 'Introdu un nume și un număr valid de locuri pentru masă.',
    },
    guestList: {
      invalidName: (max) => `Introdu un nume de cel mult ${max} de caractere pe fiecare rând.`,
      csvColumns: ['Nume', 'Stare', 'Locuri', 'Participă', 'Notă'],
      csvFile: 'petalpost-lista-invitati',
      replied: 'A răspuns',
      limit: (max) => `Lista de invitați poate avea cel mult ${max} de grupuri.`,
      rename: 'Redenumește',
      renamePrompt: 'Introdu noul nume al grupului.',
      renameInvalid: (max) => `Introdu un nume de grup de 1 până la ${max} de caractere.`,
      delete: 'Șterge grupul',
      confirmDelete: (name) => `Ștergi grupul „${name}” și răspunsul lui?`,
      partial: 'Unele grupuri au fost adăugate. Numele rămase sunt încă în formular.',
      retryPaste:
        'Încearcă din nou cu aceleași nume și locuri sau reîncarcă pagina ca să vezi ce grupuri au fost adăugate.',
      acceptedSeats: (n) => (n === 1 ? 'loc confirmat' : 'locuri confirmate'),
      declinedParties: (n) => (n === 1 ? 'grup a refuzat' : 'grupuri au refuzat'),
      pendingParties: (n) => (n === 1 ? 'grup fără răspuns' : 'grupuri fără răspuns'),
      defaultSeats: (n) => `Locuri implicite: ${n}`,
      language: { en: 'Engleză', ro: 'Română' },
      answer: (yes, n) => `A răspuns. ${yes ? 'Da' : 'Nu'}, ${n} ${n === 1 ? 'persoană' : 'persoane'}.`,
      overBy: (n) => `Cu ${n} în plus`,
      noReply: 'Fără răspuns',
      notOpened: 'Nedeschis',
      opened: 'Deschis',
      firstOpened: (time) => `Deschis prima dată ${time}`,
      lastOpened: (time) => `Ultima deschidere ${time}`,
      seatsLabel: 'Locuri confirmate',
      saveSeats: 'Salvează locurile',
      seatsSaved: 'Locurile au fost actualizate.',
      link: 'Link personal',
      copy: 'Copiază mesajul',
      copied: 'Mesajul a fost copiat.',
      copyPrompt: 'Copiază acest mesaj:',
      whatsapp: 'Trimite pe WhatsApp',
      remind: 'Trimite un memento pe WhatsApp',
      reminderUsed: 'WhatsApp a fost deschis',
      revoke: 'Revocă linkul personal',
      regenerate: 'Generează un link personal nou',
      revokeConfirm: 'Revoci linkul personal? Nu va mai funcționa.',
      regenerateConfirm: 'Generezi un link personal nou? Linkurile anterioare nu vor mai funcționa.',
      revoked: 'Linkul personal a fost revocat.',
      regenerated: 'Noul link personal a fost generat.',
      preview: 'Previzualizează ca acest invitat',
      editReply: 'Modifică răspunsul',
      saveReply: 'Salvează răspunsul',
      cancel: 'Anulează',
      replySaved: 'Răspunsul a fost salvat.',
      attending: 'Participă?',
      yes: 'Da',
      no: 'Nu',
      seats: 'Număr de persoane',
      note: 'Notă',
      openCurrent: 'Oricine are linkul invitației poate răspunde.',
      guestListCurrent: 'Doar invitații cu un link personal pot răspunde.',
      switchToOpenConfirm: 'Treci la modul deschis? Oricine are linkul invitației va putea răspunde.',
      switchConfirm:
        'Treci această invitație la modul listă de invitați? Linkul invitației și răspunsurile anterioare rămân, iar linkul public nu va mai primi răspunsuri noi.',
      attachTo: 'Asociază unui grup',
      attach: 'Asociază',
      attached: 'Răspunsul a fost asociat grupului.',
      noPartyToAttach: 'Adaugă un grup fără răspuns ca să asociezi acest răspuns.',
    },
    guestImport: {
      tooBig: 'Alege un fișier CSV de cel mult 1 MB.',
      unreadable: 'Fișierul nu poate fi citit. Alege un fișier CSV.',
      empty: 'Fișierul nu are niciun grup.',
      column: (n) => `Coloana ${n}`,
      notInFile: 'Nu există în fișier',
      errors: {
        name: (max) => `Introdu un nume de cel mult ${max} de caractere.`,
        seats: (max) => `Introdu între 1 și ${max} de locuri.`,
        lang: 'Introdu engleză sau română.',
      },
      ready: (n) => `${roCount(n, ['Un grup este pregătit', 'grupuri sunt pregătite'])} pentru import.`,
      skipped: (n) => `${roCount(n, ['Un rând are o eroare și este omis', 'rânduri au erori și sunt omise'])}.`,
      submit: (n) => `Importă ${roCount(n, ['un grup', 'grupuri'])}`,
      added: (n) => `${roCount(n, ['Un grup a fost adăugat', 'grupuri au fost adăugate'])} pe lista de invitați.`,
      retry: 'Importă din nou ca să adaugi restul. Un grup deja adăugat nu se adaugă a doua oară.',
    },
    deadline: {
      none: 'Nu este setat niciun termen de confirmare. Confirmările rămân deschise până la încheierea invitației.',
      open: (date) => `Confirmările se închid pe ${date} la 23:59, ora Europe/Bucharest.`,
      closed: (date) => `Confirmările sunt închise. Termenul de confirmare a trecut pe ${date}.`,
      guestOpen: (date) => `Te rugăm să confirmi până pe ${date}.`,
      saved: 'Termenul de confirmare a fost salvat.',
      cleared: 'Termenul de confirmare a fost șters. Confirmările sunt deschise.',
    },
    partyUpdate: {
      invalid: (max) => `Introdu un mesaj de 1 până la ${max} de caractere.`,
      saved: 'Mesajul a fost salvat.',
      removed: 'Mesajul a fost șters.',
      removeConfirm: 'Ștergi mesajul de pe toate linkurile personale și linkurile de vizualizare?',
    },
    // The countdowns to the RSVP deadline and the deletion of a guest list, and the tracker's nudges. A left argument
    // is a result of countdown() in countdown.js.
    countdowns: {
      deadline: (left) => `Confirmările se închid peste ${roLeft(left)}.`,
      pending: (n) => `Încă nu ${n === 1 ? 'a' : 'au'} răspuns ${roCount(n, ['un grup', 'grupuri'])}.`,
      deletion: (left) => `Lista de invitați și răspunsurile ei se șterg peste ${roLeft(left)}.`,
      deletionDue: 'Lista de invitați și răspunsurile ei se șterg în cel mult o zi.',
      download: 'Descarcă lista de invitați în format CSV ca să păstrezi o copie.',
    },
    // The progress ring of the tracker's Overview tab: part of whole parties replied, or part of whole replies said
    // yes.
    // The Overview tab of the tracker, from desktop screen 13: the stat cards, the breakdown and the recent replies.
    overview: {
      attending: 'Participă',
      declined: 'Au refuzat',
      pending: 'În așteptare',
      repliesTitle: 'Răspunsuri',
      guests: 'Invitați',
      seats: 'Locuri',
      parties: 'Grupuri',
      noReply: 'Fără răspuns',
      replies: 'Răspunsuri',
      received: 'Primite',
      daysLeft: (n) => (n === 1 ? 'Zi rămasă' : 'Zile rămase'),
      hoursLeft: (n) => (n === 1 ? 'Oră rămasă' : 'Ore rămase'),
      untilEvent: 'Până la eveniment',
      noDate: 'Fără dată',
      eventPassed: 'Evenimentul a trecut',
      totalInvited: 'Grupuri invitate',
      totalReplies: 'Răspunsuri',
      legendAttending: (n) => `Participă (${n})`,
      legendDeclined: (n) => `Au refuzat (${n})`,
      legendPending: (n) => `În așteptare (${n})`,
      answerYes: 'Participă',
      answerNo: 'A refuzat',
    },
    // The editor fields and buttons of sub-event n, counted from 1.
    subEvents: {
      part: (n) => ({
        legend: `Momentul ${n}`,
        name: 'Nume',
        date: 'Data',
        time: 'Ora (24h)',
        venue: 'Locație',
        up: 'Sus',
        down: 'Jos',
        remove: 'Șterge',
        upLabel: `Mută momentul ${n} mai sus`,
        downLabel: `Mută momentul ${n} mai jos`,
        removeLabel: `Șterge momentul ${n}`,
      }),
    },
    // The answers of a reply to each sub-event in the reply forms, the tracker and the CSV files. A sub-event appears
    // under its name, or as part n, counted from 1, when it has none. An answer argument is {attending, partySize},
    // and a totals argument is a result of subEventTally in rsvp.js. The tracker's totals add pending from
    // partySubEventTally in guest-list.js.
    subEventReplies: {
      untitled: (n) => `Momentul ${n}`,
      yes: 'Da',
      no: 'Nu',
      people: 'Număr de persoane',
      error: (limit) => `Răspunde pentru fiecare moment, cu 1 până la ${limit} persoane la fiecare moment la care vii.`,
      noAnswer: 'Fără răspuns',
      answer: ({ attending, partySize: n }) => (attending ? `Da, ${roCount(n, ['o persoană', 'persoane'])}` : 'Nu'),
      line: (name, answer) => `${name}: ${answer}`,
      totals: ({ name, yes, no, attending, unanswered, pending = 0 }) =>
        `${name}: ${roCount(attending, ['o persoană confirmată', 'persoane confirmate'])}, ${yes} da, ${no} nu${unanswered ? `, ${unanswered} fără răspuns` : ''}${pending ? `, ${roCount(pending, ['un grup care nu a răspuns', 'grupuri care nu au răspuns'])}` : ''}`,
      csvAnswer: (name) => `${name}: participă`,
      csvPeople: (name) => `${name}: persoane`,
      csvTotal: 'Total',
      seatsBySubEvent: 'Folosește „Modifică răspunsul” ca să schimbi numărul de persoane la fiecare moment.',
      invitedTo: 'Invitați la',
      saveInvited: 'Salvează momentele',
      invitedSaved: 'Momentele au fost salvate.',
      chooseOne: 'Alege cel puțin un moment.',
      bulkInvitedTo: 'Invită grupurile afișate la',
      bulkSave: 'Aplică grupurilor afișate',
      bulkNone: 'Niciun grup nu corespunde căutării și filtrului.',
      bulkSaved: (n) => `Momentele au fost salvate pentru ${roCount(n, ['un grup', 'grupuri'])}.`,
    },
    // The menu options in the editor, and the meal counts of a reply in the reply forms, the tracker and the CSV files.
    // An option appears under its name, or as option n, counted from 1, when it has none. A count argument and a totals
    // argument are {name, count} of one option, and counts joins the count texts of every option.
    menu: {
      untitled: (n) => `Felul ${n}`,
      option: (n) => ({
        name: `Felul de meniu ${n}`,
        remove: 'Șterge',
        removeLabel: `Șterge felul de meniu ${n}`,
      }),
      legend: 'Meniu',
      hint: 'Scrie numărul de persoane pentru fiecare fel de meniu. Totalul este egal cu numărul de persoane care vin.',
      error: 'Scrie numărul de persoane pentru fiecare fel de meniu, cu un total egal cu numărul de persoane care vin.',
      count: ({ name, count }) => `${count} ${name}`,
      counts: (list) => `Meniu: ${list}`,
      noCounts: 'Meniu: nespecificat',
      totals: ({ name, count }) => `${name}: ${roCount(count, ['un meniu', 'meniuri'])}`,
      missing: (n) => `${roCount(n, ['un răspuns', 'răspunsuri'])} cu participare fără meniu`,
      csvCount: (name) => `${name}: meniuri`,
    },
    // The custom questions in the editor, and a reply's answers to them in the reply forms and the tracker. A question
    // appears as its text, or as question n, counted from 1, when it has none.
    questions: {
      untitled: (n) => `Întrebarea ${n}`,
      question: (n) => ({ name: `Întrebarea ${n}`, remove: 'Șterge', removeLabel: `Șterge întrebarea ${n}` }),
      hint: 'Opțional.',
      error: (limit) => `Folosește cel mult ${limit} de caractere în fiecare răspuns.`,
    },
    manage: {
      defaultHeading: 'Invitația ta',
      replyOne: 'răspuns',
      replyMany: 'răspunsuri',
      yesOne: 'confirmare',
      yesMany: 'confirmări',
      noOne: 'refuz',
      noMany: 'refuzuri',
      attendingOne: 'persoană confirmată',
      attendingMany: 'persoane confirmate',
      personOne: 'persoană',
      personMany: 'persoane',
      yesCount: (n) => `Da, ${n} ${n === 1 ? 'persoană' : 'persoane'}`,
      no: 'Nu',
      replied: 'A răspuns',
      changed: 'Modificat',
      loading: 'Se încarcă răspunsurile.',
      missingHeading: 'Această invitație nu există',
      endedHeading: 'Această invitație s-a încheiat',
      loadFailedHeading: 'Invitația nu a putut fi încărcată',
      eventLinkCopied: 'Linkul invitației a fost copiat. Trimite-l într-un mesaj invitaților.',
      copyPrompt: 'Copiază acest link:',
      deleteConfirm: 'Ștergi această invitație și toate răspunsurile ei? Acțiunea nu poate fi anulată.',
      deletedHeading: 'Invitație ștearsă',
      deletedMessage: 'Invitația și toate răspunsurile au fost șterse de pe Petalpost.',
      incompleteHeading: 'Acest link de administrare este incomplet',
      incompleteMessage: 'Acest link de administrare este incomplet. Deschide linkul întreg de unde l-ai salvat.',
      claiming: 'Se adaugă invitația în contul tău.',
      claimFailedHeading: 'Acest link de administrare nu funcționează',
    },
    coHosts: {
      acceptHeading: 'Invitație de coorganizare',
      acceptAs: (email) => `Accepți invitația cu adresa ${email}.`,
      remove: 'Elimină',
      removeMember: (email) => `Elimină ${email}`,
      revoke: 'Retrage linkul',
      pending: (date) => `Linkul expiră la ${date}`,
      copied: 'Link copiat.',
      copyManually: 'Selectează și copiază linkul.',
    },
    endInvitation: {
      description:
        'Invitații pierd accesul la invitație. Poți vedea în continuare răspunsurile în pagina de organizare.',
      confirm: 'Închei această invitație? Invitații vor pierde accesul.',
      ended: 'Invitația s-a încheiat.',
    },
    myInvitations: {
      loading: 'Se încarcă invitațiile.',
      untitled: 'Invitație fără titlu',
      noUpcoming: 'Nu ai invitații care urmează. Creează una în editor și publică-o.',
      noPast: 'Nu ai invitații trecute.',
      noDrafts: 'Nu ai ciorne. Cât ești conectat, editorul salvează aici fiecare modificare.',
      draft: 'Ciornă',
      changes: 'Modificări nepublicate',
      deleteDraft: (title) => `Șterge ciorna ${title}`,
      deleteDraftConfirm: 'Ștergi această ciornă? Acțiunea nu poate fi anulată.',
      deleteChangesConfirm: 'Ștergi aceste modificări nepublicate? Invitația publicată rămâne neschimbată.',
      draftDeleted: 'Ciorna a fost ștearsă.',
    },
    account: {
      sent: (email) => `Am trimis un email la ${email}. Deschide linkul din el ca să continui.`,
      signedIn: 'Te-ai conectat.',
      wait: (seconds) => `Prea multe încercări greșite. Încearcă din nou peste ${seconds} secunde.`,
      confirming: 'Confirmăm adresa de email.',
      confirmed: 'Adresa de email este confirmată.',
      unconfirmed: (email) =>
        `Deschide linkul din emailul trimis la ${email}. Linkul funcționează o oră. Dacă a expirat, trimite unul nou.`,
      resent: (email) => `Am trimis un link nou la ${email}. Funcționează o oră.`,
      resetSent: (email) =>
        `Dacă ${email} are un cont Petalpost, am trimis un link la această adresă. Linkul funcționează o oră.`,
      newPassword: 'Alege o parolă nouă de cel puțin 10 caractere.',
      passwordReset: 'Parola a fost schimbată. Conectează-te cu parola nouă.',
      loading: 'Se încarcă contul.',
      emailSent: (email) =>
        `Am trimis un link la ${email}. Adresa se schimbă când îl deschizi. Linkul funcționează o oră.`,
      passwordChanged: 'Parola a fost schimbată. Celelalte dispozitive au fost deconectate.',
      deleteConfirm: 'Ștergi contul cu toate invitațiile și răspunsurile lor?',
    },
    // Excel in Romanian uses the comma as the decimal mark and a semicolon between values.
    csv: {
      separator: ';',
      columns: ['Nume', 'Participă', 'Persoane', 'Notă', 'A răspuns', 'Modificat'],
      yes: 'Da',
      no: 'Nu',
      notInvited: 'Neinvitat',
      file: 'petalpost-raspunsuri',
    },
    rsvp: {
      offline: 'Petalpost nu a putut fi contactat. Verifică conexiunea și încearcă din nou.',
      unexpected: 'A apărut o eroare pe server. Încearcă din nou peste un minut.',
    },
    report: {
      subject: 'Raportare invitație',
      body: (url) =>
        [
          `Invitație: ${url}`,
          '',
          'De ce acest conținut este ilegal, cu legea sau regula încălcată:',
          '',
          '',
          'Numele tău:',
          'Adresa ta de email:',
          '',
          'Raportez acest conținut cu bună-credință și cred că informațiile de mai sus sunt exacte și complete.',
        ].join('\n'),
    },
  },
};

/**
 * Localized API error strings for server/api.js.
 * @param {string} lang
 * @param {{
 *   replyNameLimit: number, partySizeLimit: number, replyNoteLimit: number, replyAnswerLimit: number,
 *   dailyEvents: number,
 *   eventResponses: number, partyNameLimit: number, partySeatsLimit: number,
 *   eventParties: number, updateNoticeLimit: number, passwordMin: number, passwordMax: number,
 *   signUpsPerDay: number, draftsLimit: number,
 *   wishes: {name: number, text: number, perBrowser: number}
 * }} limits
 */
export function apiMessages(
  lang,
  {
    replyNameLimit,
    partySizeLimit,
    replyNoteLimit,
    replyAnswerLimit,
    dailyEvents,
    eventResponses,
    partyNameLimit,
    partySeatsLimit,
    eventParties,
    updateNoticeLimit,
    passwordMin,
    passwordMax,
    signUpsPerDay,
    draftsLimit,
    wishes,
  },
) {
  if (normalizeLang(lang) === 'ro') {
    return {
      storage: 'Stocarea nu este disponibilă acum. Nimic nu a fost modificat. Încearcă din nou peste un minut.',
      path: 'Această adresă nu face parte din API-ul Petalpost.',
      method: 'Această adresă nu acceptă acest tip de cerere.',
      id: 'Acest link este incomplet sau deteriorat. Copiază linkul întreg și încearcă din nou.',
      unauthorized: 'Această acțiune necesită linkul privat. Deschide linkul întreg și încearcă din nou.',
      tooLarge: 'Cererea este prea mare.',
      body: 'Cererea nu a putut fi citită.',
      version: 'Versiunea trebuie să fie un număr întreg pozitiv.',
      invite: 'Invitația conține câmpuri lipsă, prea lungi sau nepermise.',
      guestListDate: UI.ro.editor.guestListDate,
      reply: `Introdu un nume de cel mult ${replyNameLimit} de caractere, un răspuns și un număr de persoane între 1 și ${partySizeLimit} dacă participi. Nota poate avea cel mult ${replyNoteLimit} de caractere. O invitație cu momente are nevoie de un răspuns pentru fiecare moment. O invitație cu meniu are nevoie de numărul de persoane pentru fiecare fel de meniu, cu un total egal cu numărul de persoane. Un răspuns la o întrebare a gazdei poate avea cel mult ${replyAnswerLimit} de caractere.`,
      eventMissing: 'Această invitație nu există. Este posibil să fi fost ștearsă.',
      eventEnded: 'Această invitație s-a încheiat.',
      replyMissing: 'Acest răspuns nu există. Este posibil să fi fost retras sau șters împreună cu invitația.',
      wishMissing: 'Această urare nu mai este disponibilă.',
      wishInvalid: `Introdu un nume de cel mult ${wishes.name} de caractere și o urare de cel mult ${wishes.text} de caractere.`,
      wishBrowserLimit: `Ai trimis deja ${wishes.perBrowser} urări din acest browser pentru invitație.`,
      wishIpLimit: 'Această conexiune a trimis prea multe urări astăzi. Încearcă din nou mâine.',
      replyIpLimit:
        'Această conexiune a trimis prea multe răspunsuri la această invitație astăzi. Încearcă din nou mâine.',
      wishChanged: 'Această urare a fost deja trimisă. Încearcă din nou pentru a trimite alta.',
      verifyCoHost: 'Confirmă adresa de e-mail ca să accepți invitația de coorganizare.',
      coHostInviteMissing: 'Linkul de coorganizare a expirat, a fost folosit sau a fost retras.',
      coHostAlreadyOwner: 'Această invitație îți aparține deja.',
      eventForbidden: 'Acest link nu oferă acces la această invitație.',
      replyForbidden: 'Acest link nu oferă acces la acest răspuns.',
      eventChanged:
        'Această invitație a fost modificată în alt browser de la ultima publicare. O nouă publicare înlocuiește acele modificări.',
      replyChanged: 'Acest răspuns a fost modificat în alt browser. Este afișat cel mai recent răspuns.',
      dailyEvents: `Ai publicat deja ${dailyEvents} invitații azi. Încearcă din nou mâine.`,
      verifyFirst: 'Confirmă adresa de email înainte să publici prima invitație.',
      verifyClaim: 'Confirmă adresa de email înainte să adaugi această invitație în contul tău.',
      claimOwned:
        'Acest link de administrare nu mai funcționează, deoarece invitația aparține unui cont. Conectează-te cu acel cont ca să o deschizi.',
      eventFull: `Această invitație are deja ${eventResponses} răspunsuri, limita maximă acceptată.`,
      guestListReply: 'Această invitație primește confirmări doar prin linkurile personale trimise de gazdă.',
      replyLinkUnavailable: UI.ro.guest.replyLinkUnavailable,
      modeHasParties: 'Nu poți reveni la modul deschis după ce ai adăugat grupuri pe lista de invitați.',
      party: `Introdu un nume de 1 până la ${partyNameLimit} de caractere și alege între 1 și ${partySeatsLimit} de locuri.`,
      partyName: UI.ro.guestList.renameInvalid(partyNameLimit),
      partyMissing: 'Grupul nu mai există pe lista de invitați.',
      partyMode: 'Doar invitațiile cu listă de invitați pot avea linkuri personale.',
      updateMode: 'Doar invitațiile cu listă de invitați pot avea mesaje noi.',
      updateNotice: UI.ro.partyUpdate.invalid(updateNoticeLimit),
      partyLimit: UI.ro.guestList.limit(eventParties),
      partyId: 'Grupul nu a putut fi adăugat. Încearcă din nou.',
      partyHasReply: 'Acest grup are deja un răspuns.',
      replyAttached: 'Acest răspuns este deja asociat unui alt grup.',
      personalLink: UI.ro.personal.unavailable,
      partyLinkChanged: 'Linkul personal s-a schimbat. Verifică linkul actual.',
      partyReply: `Alege un răspuns și între 1 și ${partySeatsLimit} de locuri dacă participi. Nota poate avea cel mult ${replyNoteLimit} de caractere. O invitație cu momente are nevoie de un răspuns pentru fiecare moment. O invitație cu meniu are nevoie de numărul de persoane pentru fiecare fel de meniu, cu un total egal cu numărul de locuri. Un răspuns la o întrebare a gazdei poate avea cel mult ${replyAnswerLimit} de caractere.`,
      partySeats: `Introdu un număr de locuri între 0 și ${partySeatsLimit}.`,
      partyMeals: 'Introdu numărul de persoane pentru fiecare fel de meniu, cu un total egal cu numărul de locuri.',
      partySeatsBySubEvent: UI.ro.subEventReplies.seatsBySubEvent,
      partySubEvents: 'Alege cel puțin un moment al acestei invitații pentru fiecare grup.',
      deadline: 'Alege o dată calendaristică validă pentru termenul de confirmare.',
      deadlineMode: 'Doar invitațiile cu listă de invitați pot avea un termen de confirmare.',
      deadlinePassed: 'Confirmările sunt închise deoarece termenul de confirmare a trecut.',
      table: UI.ro.seating.invalid,
      tableMode: 'Mesele sunt disponibile doar pentru invitațiile cu listă de invitați.',
      tableMissing: 'Masa nu mai este disponibilă.',
      tableChanged: 'Masa a fost modificată. Verifică detaliile actuale.',
      origin: 'Această cerere nu vine de pe o pagină Petalpost. Reîncarcă pagina și încearcă din nou.',
      email: 'Introdu o adresă de email validă.',
      passwordLength: `Alege o parolă de ${passwordMin} până la ${passwordMax} de caractere.`,
      commonPassword: 'Această parolă este printre cele mai folosite. Alege alta.',
      signUpLimit: `Această conexiune a creat deja ${signUpsPerDay} conturi azi. Încearcă din nou mâine.`,
      signIn: 'Adresa de email sau parola nu este corectă.',
      signInWait: 'Prea multe încercări greșite. Așteaptă puțin și încearcă din nou.',
      signedOut: 'Nu ești conectat. Conectează-te și încearcă din nou.',
      verifyLink: 'Acest link de confirmare a expirat sau a fost deja folosit. Conectează-te și cere un link nou.',
      alreadyVerified: 'Această adresă de email este deja confirmată.',
      resendLimit: 'Ai cerut deja mai multe linkuri noi azi. Încearcă din nou mâine.',
      mail: 'Emailul nu a putut fi trimis. Încearcă din nou peste un minut.',
      resetLink: 'Acest link de resetare a expirat sau a fost deja folosit. Cere unul nou.',
      password: 'Parola nu este corectă.',
      emailTaken: 'Această adresă de email are deja un cont Petalpost.',
      draftMissing: 'Această ciornă nu mai există. Este posibil să fi fost publicată sau ștearsă.',
      draftLimit: `Ai deja ${draftsLimit} de ciorne. Publică sau șterge una din Invitațiile mele și încearcă din nou.`,
    };
  }
  return {
    storage: 'Storage is unavailable right now. Nothing was changed. Try again in a minute.',
    path: 'This address is not part of the Petalpost API.',
    method: 'This address does not accept that request.',
    id: 'This link is incomplete or damaged. Copy the whole link and try again.',
    unauthorized: 'This action needs the private link. Open the whole link and try again.',
    tooLarge: 'The request is too large.',
    body: 'The request could not be read.',
    version: 'The version must be a positive whole number.',
    invite: 'The invitation has fields that are missing, too long or not allowed.',
    guestListDate: UI.en.editor.guestListDate,
    reply: `Enter a name of up to ${replyNameLimit} characters, an answer, and a party size from 1 to ${partySizeLimit} when attending. A note can have up to ${replyNoteLimit} characters. An invitation with parts needs an answer for each part. An invitation with a menu needs the number of people for each menu option, adding up to the party size. An answer to a question from the host can have up to ${replyAnswerLimit} characters.`,
    eventMissing: 'This invitation does not exist. It may have been deleted.',
    eventEnded: 'This invitation has ended.',
    replyMissing: 'This reply does not exist. It may have been withdrawn or deleted with the invitation.',
    wishMissing: 'This wish is no longer available.',
    wishInvalid: `Enter a name of up to ${wishes.name} characters and a wish of up to ${wishes.text} characters.`,
    wishBrowserLimit: `You have already sent ${wishes.perBrowser} wishes from this browser for this invitation.`,
    wishIpLimit: 'This connection has sent too many wishes today. Try again tomorrow.',
    replyIpLimit: 'This connection has sent too many replies to this invitation today. Try again tomorrow.',
    wishChanged: 'This wish was already sent. Try again to send a new one.',
    verifyCoHost: 'Verify your email address to accept the co-host invite.',
    coHostInviteMissing: 'This co-host invite link has expired, has been used or has been revoked.',
    coHostAlreadyOwner: 'You already own this invitation.',
    eventForbidden: 'This link does not give access to this invitation.',
    replyForbidden: 'This link does not give access to this reply.',
    eventChanged:
      'This invitation changed in another browser since you last published. Publishing again replaces those changes.',
    replyChanged: 'This reply changed in another browser. The latest answer is shown.',
    dailyEvents: `You have published ${dailyEvents} invitations today. Try again tomorrow.`,
    verifyFirst: 'Confirm your email address before you publish your first invitation.',
    verifyClaim: 'Confirm your email address before you add this invitation to your account.',
    claimOwned:
      'This management link no longer works, because the invitation belongs to an account. Sign in with that account to open it.',
    eventFull: `This invitation already has ${eventResponses} replies, the most it can take.`,
    guestListReply: 'This invitation takes replies only through the personal links the host sends.',
    replyLinkUnavailable: UI.en.guest.replyLinkUnavailable,
    modeHasParties: 'You cannot switch back to the open mode once parties exist on the guest list.',
    party: `Enter a name of 1 to ${partyNameLimit} characters and choose between 1 and ${partySeatsLimit} seats.`,
    partyName: UI.en.guestList.renameInvalid(partyNameLimit),
    partyMissing: 'The party is no longer on the guest list.',
    partyMode: 'Only guest-list invitations can have personal links.',
    updateMode: 'Only guest-list invitations can have updates.',
    updateNotice: UI.en.partyUpdate.invalid(updateNoticeLimit),
    partyLimit: UI.en.guestList.limit(eventParties),
    partyId: 'The party could not be added. Try again.',
    partyHasReply: 'This party already has a reply.',
    replyAttached: 'This reply is already attached to another party.',
    personalLink: UI.en.personal.unavailable,
    partyLinkChanged: 'The personal link changed. Check the current link.',
    partyReply: `Choose an answer and between 1 and ${partySeatsLimit} seats when attending. A note can have up to ${replyNoteLimit} characters. An invitation with parts needs an answer for each part. An invitation with a menu needs the number of people for each menu option, adding up to the seats. An answer to a question from the host can have up to ${replyAnswerLimit} characters.`,
    partySeats: `Enter a number of seats from 0 to ${partySeatsLimit}.`,
    partyMeals: 'Enter the number of people for each menu option, adding up to the seats.',
    partySeatsBySubEvent: UI.en.subEventReplies.seatsBySubEvent,
    partySubEvents: 'Choose at least one part of this invitation for each party.',
    deadline: 'Choose a valid calendar date for the RSVP deadline.',
    deadlineMode: 'Only guest-list invitations can have an RSVP deadline.',
    deadlinePassed: 'Replies are closed because the RSVP deadline has passed.',
    table: UI.en.seating.invalid,
    tableMode: 'Tables are available only for guest-list invitations.',
    tableMissing: 'The table is no longer available.',
    tableChanged: 'The table changed. Check its current details.',
    origin: 'This request did not come from a Petalpost page. Reload the page and try again.',
    email: 'Enter a valid email address.',
    passwordLength: `Choose a password of ${passwordMin} to ${passwordMax} characters.`,
    commonPassword: 'This password is one of the most common passwords. Choose another one.',
    signUpLimit: `This connection has created ${signUpsPerDay} accounts today. Try again tomorrow.`,
    signIn: 'The email address or the password is wrong.',
    signInWait: 'Too many failed sign-ins. Wait a moment and try again.',
    signedOut: 'You are signed out. Sign in and try again.',
    verifyLink: 'This confirmation link has expired or was already used. Sign in and ask for a new one.',
    alreadyVerified: 'This email address is already confirmed.',
    resendLimit: 'You have asked for several new links today. Try again tomorrow.',
    mail: 'The email could not be sent. Try again in a minute.',
    resetLink: 'This reset link has expired or was already used. Ask for a new one.',
    password: 'The password is wrong.',
    emailTaken: 'This email address already has a Petalpost account.',
    draftMissing: 'This draft no longer exists. It may have been published or deleted.',
    draftLimit: `You already have ${draftsLimit} drafts. Publish or delete one in My invitations and try again.`,
  };
}
