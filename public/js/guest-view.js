// Guest view mode for editor.html and ro/editor.html (published invitation links, personal links, view links,
// share links, and sample links). Runs without initializing the host editor or rendering the template gallery.
// A published invitation's card opens from its envelope, in opening.js. Any 410 answer means the invitation ended
// while the page was open, and opens the ended page in its place.
import { createClient, createCounter } from './api-client.js';
import { countdown, eventStart } from './countdown.js';
import {
  RISE,
  canShareLink,
  copyLink,
  createLimitAlert,
  createStatus,
  openPanel,
  renderInviteCard,
  setOutcome,
  shareLinkNative,
  showOutcome,
} from './editor-shared.js';
import { envelopeStyle, initialsOf } from './envelope.js';
import { classifyGuestLink, resolveGuestLoad, shouldReloadOnHashChange } from './guest-route.js';
import { showGuestWishes } from './guest-wishes.js';
import { UI, pagePath } from './i18n.js';
import {
  buildIcs,
  calendarEntries,
  eventLink,
  googleCalendarLink,
  guestRegistry,
  makeInviteData,
  mapLink,
  menuLabels,
  outlookCalendarLink,
  questionLabels,
  reportLink,
  slug,
  subEventLabels,
} from './invite.js';
import { animate } from './motion.js';
import { sealCard } from './opening.js';
import { createPass } from './pass.js';
import { showPersonalSections } from './personal/sections.js';
import { createReplyFields } from './reply-fields.js';
import { REPLY_LIMITS, newId, newSecret, responseLink, viewLink, viewLinkSecret } from './rsvp.js';
import { formatWhen, getTemplate } from './templates.js';

export function initGuestView({ state, lang, locale }) {
  const editorCopy = UI[lang].editor;
  const guestCopy = UI[lang].guest;
  const personalCopy = UI[lang].personal;

  const previewCard = document.getElementById('previewCard');
  const setStatus = createStatus(document.getElementById('status'));
  const client = createClient(fetch, { lang, onEnded: () => location.replace(pagePath('ended', lang)) });
  const countAction = createCounter((url, data) => navigator.sendBeacon(url, data), lang);

  document.body.classList.add('view-mode');
  document.body.classList.toggle('invite-hidden', state.broken || Boolean(state.event));

  // One calendar entry's list item: its name when the invitation has several entries, then its Google Calendar and
  // Outlook links, which open in a new tab.
  function calendarItem(entry, named) {
    const item = document.createElement('li');
    if (named) {
      const name = document.createElement('span');
      name.className = 'calendar-name';
      name.textContent = entry.name;
      item.append(name);
    }
    for (const [service, href] of [
      ['Google Calendar', googleCalendarLink(state.d, entry)],
      ['Outlook', outlookCalendarLink(state.d, entry)],
    ]) {
      const link = document.createElement('a');
      link.className = 'btn btn-ghost btn-small';
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = service;
      if (named) link.setAttribute('aria-label', `${service}, ${entry.name}`);
      item.append(link);
    }
    return item;
  }

  // The When and where panel: the date, the place, the calendar links and file, and the directions link, which opens
  // in a new tab. Hidden when the invitation has neither a date nor an address.
  function renderWhenWhereAndDirections() {
    const d = state.d;
    const entries = calendarEntries(d);
    const mapUrl = mapLink(d);
    const map = /** @type {HTMLAnchorElement} */ (document.getElementById('openMap'));
    map.hidden = !mapUrl;
    if (mapUrl) map.href = mapUrl;
    const when = document.getElementById('whereWhen');
    when.textContent = formatWhen(d.date, d.time, locale);
    when.hidden = !when.textContent;
    const place = document.getElementById('wherePlace');
    place.textContent = [d.venue, d.address].filter(Boolean).join(', ');
    place.hidden = !place.textContent;
    document.getElementById('calendarLinks').hidden = !entries.length;
    document
      .getElementById('calendarList')
      .replaceChildren(...entries.map((entry) => calendarItem(entry, entries.length > 1)));
    document.getElementById('whenWhere').hidden = !entries.length && !mapUrl;
  }

  // The registry panel: one card for each registry link with an https address, whose link opens the address in a new
  // tab without access to this page and without sending this page's address. Hidden without such links.
  function renderRegistry() {
    const copy = UI[lang].registry;
    const links = guestRegistry(state.d);
    document.getElementById('registryList').replaceChildren(
      ...links.map((link) => {
        const item = document.createElement('li');
        item.className = 'registry-card';
        const title = document.createElement('h3');
        title.textContent = link.title || new URL(link.url).hostname;
        item.append(title);
        if (link.note) {
          const note = document.createElement('p');
          note.textContent = link.note;
          item.append(note);
        }
        const open = document.createElement('a');
        open.className = 'btn btn-primary btn-small';
        open.href = link.url;
        open.target = '_blank';
        open.rel = 'noopener noreferrer';
        open.textContent = copy.open;
        open.setAttribute('aria-label', copy.openLabel(title.textContent));
        item.append(open);
        return item;
      }),
    );
    document.getElementById('registry').hidden = !links.length;
  }

  function render() {
    // Fill the When and where panel before mountInvites forces layout so setting href does not trigger a button CSS
    // transition.
    renderWhenWhereAndDirections();
    renderRegistry();
    renderInviteCard(previewCard, state, lang, locale);
  }

  function revealInvite() {
    animate([previewCard], RISE, { duration: 400, easing: 'ease-out' });
  }

  // After the opening screen: the reply form of the invitation link or the personal link, or else the card, comes
  // into view and takes focus.
  function showReplyArea() {
    const area = ['rsvpForm', 'personalSections']
      .map((id) => document.getElementById(id))
      .find((element) => element && !element.hidden);
    const target = area ?? previewCard;
    target.scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }

  function setHeading(heading) {
    document.title = `${heading} | Petalpost`;
    document.querySelector('.editor-head h1').textContent = heading;
  }

  const countdownEl = document.getElementById('countdown');
  /** @type {ReturnType<typeof setInterval>} */
  let countdownTimer;
  function showCountdown() {
    const start = eventStart(state.d);
    const refresh = () => {
      const left = countdown(start, new Date());
      countdownEl.hidden = !left;
      if (left) countdownEl.textContent = guestCopy.countdown(left);
      else clearInterval(countdownTimer);
    };
    clearInterval(countdownTimer);
    refresh();
    if (!countdownEl.hidden) countdownTimer = setInterval(refresh, 60 * 1000);
  }

  // Calendar file built from the invite fields. The panel shows the button only when the invitation has a date.
  document.getElementById('addCalendar').addEventListener('click', () => {
    const ics = buildIcs(state.d, new Date());
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    link.download = `${slug(state.d.title)}.ics`;
    link.click();
    // Only guests of a published invitation count. The sample invitation and the host's preview send nothing.
    if (state.event) countAction('calendar_add');
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });

  // Open-mode reply form controls (prepared only when an open-mode or sample form is shown).
  const rsvpForm = /** @type {HTMLFormElement} */ (document.getElementById('rsvpForm'));
  const rsvpStatus = document.getElementById('rsvpStatus');
  const replyLinkInput = /** @type {HTMLInputElement} */ (document.getElementById('replyLink'));
  const sendReply = /** @type {HTMLButtonElement} */ (document.getElementById('sendReply'));
  const nameInput = /** @type {HTMLInputElement} */ (document.getElementById('guestName'));
  const partySizeInput = /** @type {HTMLInputElement} */ (document.getElementById('partySize'));
  const noteInput = /** @type {HTMLTextAreaElement} */ (document.getElementById('guestNote'));
  const attendingField = /** @type {HTMLElement} */ (rsvpForm.querySelector('[role="radiogroup"]'));
  const withdrawButton = /** @type {HTMLButtonElement} */ (document.getElementById('withdrawReply'));
  const replySavedPanel = document.getElementById('replySaved');
  const withdrawnPanel = document.getElementById('replyWithdrawn');

  const limitAlert = createLimitAlert();

  /** @type {ReturnType<typeof createReplyFields> | null} */
  let openReplyFields = null;

  function setupOpenReplyForm(initialCred) {
    const replyCred = { ...(initialCred ?? { id: newId(), secret: newSecret() }), version: null };
    const pass = createPass(lang);
    replySavedPanel.append(pass.element);
    openReplyFields = createReplyFields({
      lang,
      limit: REPLY_LIMITS.partySize,
      subEvents: subEventLabels(state.d, lang),
      menu: menuLabels(state.d, lang),
      questions: questionLabels(state.d, lang),
      prefix: 'open',
      answerPrefix: 'answer',
      mealPrefix: 'meals',
      existing: { form: rsvpForm, nameInput, attendingField, partySizeInput, noteInput },
      inlineErrors: true,
      liveRegion: limitAlert,
    });
    openReplyFields.fill(null, 1);

    const replyLink = () => responseLink(location.origin, state.event, replyCred.id, replyCred.secret, lang);
    const showReplyLink = () => {
      replyLinkInput.value = replyLink();
      replySavedPanel.hidden = false;
    };

    rsvpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { reply, invalid } = openReplyFields.validate();
      openReplyFields.showErrors(invalid);
      setOutcome(replySavedPanel, null);
      if (!reply) {
        rsvpStatus.textContent = '';
        return;
      }
      if (state.sample) {
        rsvpStatus.textContent = guestCopy.sampleReply;
        return;
      }
      history.replaceState(null, '', replyLink());
      sendReply.disabled = true;
      rsvpStatus.textContent = guestCopy.sendingReply;
      const created = replyCred.version === null;
      const result = await client.saveReply(state.event, replyCred, reply);
      sendReply.disabled = false;
      if (result.ok) {
        replyCred.version = result.data.version;
        showReplyLink();
        pass.show(state.d, reply, reply.name);
        rsvpStatus.textContent = '';
        showOutcome(replySavedPanel, created ? guestCopy.replySent : guestCopy.replyUpdated);
        return;
      }
      if (result.status === 409) {
        replyCred.version = result.data.version;
        openReplyFields.fill(result.data, 1);
      }
      rsvpStatus.textContent = result.message;
    });

    withdrawButton.addEventListener('click', async () => {
      if (!window.confirm(guestCopy.withdrawConfirm)) return;
      withdrawButton.disabled = true;
      setOutcome(replySavedPanel, null);
      rsvpStatus.textContent = guestCopy.withdrawingReply;
      const result = await client.withdrawReply(state.event, replyCred);
      withdrawButton.disabled = false;
      if (result.ok) {
        Object.assign(replyCred, { id: newId(), secret: newSecret(), version: null });
        history.replaceState(null, '', eventLink(location.origin, state.event, lang));
        rsvpForm.reset();
        openReplyFields.fill(null, 1);
        replySavedPanel.hidden = true;
        pass.hide();
        rsvpStatus.textContent = '';
        rsvpForm.hidden = true;
        openPanel(withdrawnPanel);
        return;
      }
      if (result.status === 409) {
        replyCred.version = result.data.version;
        openReplyFields.fill(result.data, 1);
      }
      rsvpStatus.textContent = result.message;
    });

    document.getElementById('replyAgain').addEventListener('click', () => {
      withdrawnPanel.hidden = true;
      rsvpForm.hidden = false;
      openReplyFields.focusName();
    });

    document.getElementById('copyReplyLink').addEventListener('click', () =>
      copyLink(replyLinkInput.value, editorCopy.copyPrompt, () => {
        rsvpStatus.textContent = guestCopy.replyLinkCopied;
      }),
    );

    return { replyCred, showReplyLink, pass };
  }

  const headingFor = (kind) =>
    kind === 'ended'
      ? guestCopy.endedHeading
      : kind === 'missing'
        ? guestCopy.missingHeading
        : guestCopy.loadFailedHeading;

  async function openEvent(route) {
    const unavailable = (message, heading = guestCopy.loadFailedHeading) => {
      setHeading(heading);
      setStatus(message, { keep: true });
      document.body.classList.add('invite-hidden');
      for (const id of [
        'personalSections',
        'countdown',
        'whenWhere',
        'registry',
        'guestWishes',
        'replyCta',
        'reportRow',
      ]) {
        document.getElementById(id).hidden = true;
      }
      clearInterval(countdownTimer);
    };

    if (route.kind === 'malformedParty') {
      unavailable(personalCopy.unavailable);
      return;
    }

    const result =
      route.kind === 'view'
        ? await client.loadPartyView(route.eventId, route.credential)
        : route.kind === 'personal'
          ? await client.loadParty(route.eventId, route.credential)
          : await client.loadEvent(route.eventId);

    const resolved = resolveGuestLoad(route, result);
    if (resolved.kind === 'unavailable') {
      unavailable(resolved.message, headingFor(resolved.heading));
      return;
    }
    if (resolved.kind === 'error') {
      setHeading(headingFor(resolved.heading));
      setStatus(resolved.message, { keep: true });
      return;
    }

    const template = getTemplate(resolved.data.t, lang);
    state.t = template.id;
    state.d = makeInviteData(template, resolved.data.d, lang);
    setHeading(state.d.title || guestCopy.defaultGuestHeading);
    document.body.classList.remove('invite-hidden');
    render();
    showGuestWishes({ client, eventId: state.event, lang, locale });
    // Every link of a published invitation starts from its envelope, on its own screen. Moving on from the screen
    // brings the reply form, or the invitation when there is none, into view.
    const sealed = sealCard(previewCard, envelopeStyle(template, state.d), initialsOf(state.d), UI[lang].opening, {
      screen: true,
      onClose: showReplyArea,
    });
    if (!sealed) revealInvite();
    showCountdown();
    /** @type {HTMLAnchorElement} */ (document.getElementById('reportLink')).href = reportLink(
      eventLink(location.origin, state.event, lang),
      lang,
    );
    document.getElementById('replyCta').hidden = false;
    document.getElementById('reportRow').hidden = false;

    if (resolved.kind === 'view' || resolved.kind === 'personal') {
      const page = {
        client,
        eventId: state.event,
        credential: route.credential,
        copy: personalCopy,
        guestCopy,
        lang,
        locale,
        unavailable,
      };
      if (resolved.kind === 'personal') {
        // Compute the guest's view link lazily only when they ask to share it.
        let cachedViewUrl = null;
        page.shareView = async () => {
          cachedViewUrl ??= viewLink(
            eventLink(location.origin, state.event, lang),
            route.credential.id,
            await viewLinkSecret(route.credential.secret, route.credential.id),
          );
          const copied = () => setStatus(personalCopy.viewCopied);
          if (canShareLink) {
            return shareLinkNative(
              state,
              lang,
              editorCopy.copyPrompt,
              cachedViewUrl,
              () => setStatus(personalCopy.viewShared),
              copied,
            );
          }
          return copyLink(cachedViewUrl, editorCopy.copyPrompt, copied);
        };
      }
      showPersonalSections(resolved.data, page, resolved.kind === 'view');
      return;
    }

    if (resolved.kind === 'guestListPublic') {
      rsvpForm.hidden = true;
      const guestListNotice = document.getElementById('guestListNotice');
      guestListNotice.hidden = false;
      if (resolved.showReplyLinkUnavailable) guestListNotice.textContent = guestCopy.replyLinkUnavailable;
      return;
    }

    const { replyCred, showReplyLink, pass } = setupOpenReplyForm(resolved.loadReplyCredential);
    rsvpForm.hidden = false;
    document.getElementById('guestListNotice').hidden = true;
    if (!resolved.loadReplyCredential) return;
    const saved = await client.loadReply(state.event, replyCred);
    if (saved.status === 404) {
      rsvpStatus.textContent = guestCopy.noSavedReply;
      return;
    }
    if (!saved.ok) {
      rsvpStatus.textContent = saved.message;
      return;
    }
    replyCred.version = saved.data.version;
    openReplyFields.fill(saved.data, 1);
    showReplyLink();
    pass.show(state.d, saved.data, saved.data.name);
    rsvpStatus.textContent = guestCopy.savedReplyShown;
  }

  if (state.broken) {
    setHeading(guestCopy.brokenHeading);
    setStatus(guestCopy.brokenMessage, { keep: true });
    return;
  }

  if (state.event) {
    const route = classifyGuestLink({ eventId: state.event, hash: location.hash });
    setHeading(guestCopy.openingHeading);
    openEvent(route);
    window.addEventListener('hashchange', () => {
      if (shouldReloadOnHashChange(route, location.hash)) location.reload();
    });
    return;
  }

  if (state.sample) {
    setHeading(state.d.title || guestCopy.defaultGuestHeading);
    const sampleNotice = document.getElementById('sampleNotice');
    sampleNotice.textContent = guestCopy.sampleNotice;
    sampleNotice.hidden = false;
    setupOpenReplyForm(null);
    rsvpForm.hidden = false;
    render();
    revealInvite();
    showCountdown();
    return;
  }

  // Legacy #d= share link.
  setHeading(state.d.title || guestCopy.defaultGuestHeading);
  render();
  revealInvite();
  showCountdown();
}
