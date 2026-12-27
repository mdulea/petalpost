// Guest view mode of editor.html and ro/editor.html: published invitation links, personal links, view links, share
// links and the sample. The invitation starts from its sealed envelope, which opening.js opens, and the reply form
// follows the event details. editor.js loads it without the host editor. Any 410 answer means the invitation ended
// while the page was open, and opens the ended page in its place.
import { createClient, createCounter } from './api-client.js';
import { countdown, eventStart, isDeadlinePassed } from './countdown.js';
import { canShareLink, copyLink, createLimitAlert, openPanel, shareLinkNative } from './editor-shared.js';
import { tableStyle } from './envelope.js';
import { notify } from './dialog.js';
import { icon } from './glyphs.js';
import { guestMarkup } from './guest-markup.js';
import { mountGuestCard, previewReply } from './guest-preview.js';
import { classifyGuestLink, resolveGuestLoad, shouldReloadOnHashChange } from './guest-route.js';
import { showGuestWishes } from './guest-wishes.js';
import { UI, pagePath } from './i18n.js';
import {
  calendarEntries,
  collectsReplies,
  editorUrl,
  eventLink,
  googleCalendarLink,
  makeInviteData,
  menuLabels,
  outlookCalendarLink,
  questionLabels,
  reportLink,
  subEventLabels,
} from './invite.js';
import { wireEnvelope } from './opening.js';
import { createPass } from './pass.js';
import { showPersonalSections } from './personal/sections.js';
import { replyDraft, tabStorage } from './reply-draft.js';
import { createReplyFields } from './reply-fields.js';
import { REPLY_LIMITS, newId, newSecret, responseLink, viewLink, viewLinkSecret } from './rsvp.js';
import { displayDate, escapeHtml, getTemplate } from './templates.js';

export function initGuestView({ state, lang, locale }) {
  const editorCopy = UI[lang].editor;
  const guestCopy = UI[lang].guest;
  const cardCopy = UI[lang].guestCard;
  const personalCopy = UI[lang].personal;
  const client = createClient(fetch, { lang, onEnded: () => location.replace(pagePath('ended', lang)) });
  const countAction = createCounter((url, data) => navigator.sendBeacon(url, data), lang);
  const main = document.getElementById('main');
  main.className = 'guestPage';

  /** @type {ReturnType<typeof setInterval>} */
  let countdownTimer;

  // The page of an invitation that does not show: its heading and message in place of everything else.
  // advice says what the guest can do next, above a link home.
  function showMessage(heading, message = '', advice = '') {
    clearInterval(countdownTimer);
    document.title = `${heading} | Petalpost`;
    main.innerHTML = `<div class="empty guestMessage">${icon('mail', 32)}<h1></h1><p id="status" role="status"></p></div>`;
    main.querySelector('h1').textContent = heading;
    main.querySelector('p').textContent = message;
    if (!advice) return;
    const next = document.createElement('p');
    next.textContent = advice;
    const home = document.createElement('a');
    home.className = 'btn outline';
    home.href = pagePath('home', lang);
    home.textContent = guestCopy.home;
    main.firstElementChild.append(next, home);
  }

  // The calendar links of each entry, under one "Add to calendar" menu with the calendar file last.
  function calendarMenu() {
    const entries = calendarEntries(state.d);
    /** @type {[string, (d: any, entry: any) => string][]} */
    const services = [
      ['Google Calendar', googleCalendarLink],
      ['Outlook', outlookCalendarLink],
    ];
    return `<details class="drop calendar"><summary class="textLink">${cardCopy.calendar}</summary><div>${entries
      .map(
        (entry) =>
          (entries.length > 1 ? `<p class="calendarName">${escapeHtml(entry.name)}</p>` : '') +
          services
            .map(([service, link]) => {
              const label = entries.length > 1 ? ` aria-label="${escapeHtml(`${service}, ${entry.name}`)}"` : '';
              return `<a href="${escapeHtml(link(state.d, entry))}" target="_blank" rel="noopener"${label}>${service}</a>`;
            })
            .join(''),
      )
      .join('')}<button type="button" data-act="calendar">${cardCopy.calendarFile}</button></div></details>`;
  }

  // Shows the sealed invitation. replies puts the reply form, or the note about replies, beside the card, and
  // canReply adds the shortcut to it.
  /** @param {{ party?: string, replies: boolean, canReply?: boolean }} options */
  function showInvitation({ party = '', replies, canReply = replies }) {
    const template = getTemplate(state.t, lang);
    document.title = `${state.d.title || guestCopy.defaultGuestHeading} | Petalpost`;
    const banner = state.sample
      ? `<div class="guestBanner"><span>${guestCopy.sampleNotice}</span><a class="btn small" href="${escapeHtml(editorUrl(state.t, lang))}">${UI[lang].gallery.use}</a></div>`
      : '';
    main.innerHTML = `<div id="guest" style="${tableStyle(template)}">${banner}${guestMarkup(template, state.d, {
      lang,
      party,
      replies,
      canReply,
      calendar: calendarMenu(),
    })}</div>`;
    const root = document.getElementById('guest');
    const sections = /** @type {HTMLTemplateElement} */ (document.getElementById('guestSections'));
    root.querySelector('.guestReply').append(sections.content.cloneNode(true));
    // Only guests of a published invitation count. The sample invitation and the host's share link send nothing.
    mountGuestCard(root, template, state.d, { onCalendar: () => state.event && countAction('calendar_add') });
    wireEnvelope(root);
    document.addEventListener('click', (e) => {
      const menu = /** @type {HTMLDetailsElement} */ (root.querySelector('.calendar'));
      const target = /** @type {Element} */ (e.target);
      if (menu && (!menu.contains(target) || target.closest('.calendar a, .calendar button'))) menu.open = false;
    });
    showCountdown(root);
    document.getElementById('replyCta').hidden = !state.event;
    if (state.event) {
      /** @type {HTMLAnchorElement} */ (document.getElementById('reportLink')).href = reportLink(
        eventLink(location.origin, state.event, lang),
        lang,
      );
    }
    return root;
  }

  function showCountdown(root) {
    const line = document.createElement('p');
    line.className = 'meta';
    line.id = 'countdown';
    line.innerHTML = `${icon('clock')}<span></span>`;
    root.querySelector('.meta')?.after(line);
    const start = eventStart(state.d);
    const refresh = () => {
      const left = countdown(start, new Date());
      line.hidden = !left;
      if (left) line.lastElementChild.textContent = guestCopy.countdown(left);
      else clearInterval(countdownTimer);
    };
    clearInterval(countdownTimer);
    refresh();
    if (!line.hidden) countdownTimer = setInterval(refresh, 60 * 1000);
  }

  function showNotice(text) {
    const line = document.getElementById('replyNotice');
    line.textContent = text;
    line.hidden = false;
  }

  // The reply form of the open mode. credential is the edit link's {id, secret}, or null for a new reply.
  async function showOpenReply(credential) {
    const form = /** @type {HTMLFormElement} */ (document.getElementById('rsvpForm'));
    const status = document.getElementById('rsvpStatus');
    const linkInput = /** @type {HTMLInputElement} */ (document.getElementById('replyLink'));
    const send = /** @type {HTMLButtonElement} */ (document.getElementById('sendReply'));
    const withdraw = /** @type {HTMLButtonElement} */ (document.getElementById('withdrawReply'));
    const saved = document.getElementById('replySaved');
    const savedLine = document.getElementById('replySavedLine');
    const withdrawn = document.getElementById('replyWithdrawn');
    const outcome = /** @type {HTMLElement} */ (saved.querySelector('.outcome'));
    const cred = { ...(credential ?? { id: newId(), secret: newSecret() }), version: null };
    const pass = createPass(lang);
    saved.append(pass.element);
    const fields = createReplyFields({
      lang,
      limit: REPLY_LIMITS.partySize,
      subEvents: subEventLabels(state.d, lang),
      menu: menuLabels(state.d, lang),
      questions: questionLabels(state.d, lang),
      prefix: 'open',
      answerPrefix: 'answer',
      mealPrefix: 'meals',
      existing: {
        form,
        nameInput: /** @type {HTMLInputElement} */ (document.getElementById('guestName')),
        attendingField: /** @type {HTMLElement} */ (form.querySelector('[role="radiogroup"]')),
        partySizeInput: /** @type {HTMLSelectElement} */ (document.getElementById('partySize')),
        noteInput: /** @type {HTMLTextAreaElement} */ (document.getElementById('guestNote')),
      },
      inlineErrors: true,
      liveRegion: createLimitAlert(),
    });
    fields.fill(null, 1);
    // A new reply keeps its draft under the invitation. Once sent, the draft goes with the reply's edit link, which the
    // address holds from then on, so a reload after a failed send still finds it.
    const draftOf = (replyId = '') => replyDraft(tabStorage(), [state.event, replyId].filter(Boolean).join(':'));
    let draft = draftOf(credential?.id);
    const keepDraft = () => draft.save(fields.read(), cred.version);
    form.addEventListener('input', keepDraft);
    form.addEventListener('change', keepDraft);
    function restoreDraft() {
      const kept = draft.load(cred.version);
      if (!kept) return;
      fields.fill(kept, 1);
      status.textContent = guestCopy.draftKept;
    }
    if (!credential) restoreDraft();
    if (state.d.deadline) {
      const line = document.getElementById('replyBy');
      line.textContent = cardCopy.replyBy(displayDate({ date: state.d.deadline }, lang));
      line.hidden = false;
    }
    form.hidden = false;

    // The pass is for a guest who comes. The shortcut under the card leads to the form, or to the saved reply.
    const shortcut = document.querySelector('#guest [data-act="toReply"]');
    function showReplied(reply) {
      if (reply?.attending) pass.show(state.d, reply, reply.name);
      else pass.hide();
      if (shortcut) shortcut.lastChild.textContent = reply ? cardCopy.yourReply : cardCopy.toReply;
    }

    const replyLink = () => responseLink(location.origin, state.event, cred.id, cred.secret, lang);
    // Shows the saved reply with its edit link in place of the form.
    function showSaved(heading, line) {
      linkInput.value = replyLink();
      outcome.textContent = heading;
      savedLine.textContent = line;
      form.hidden = true;
      openPanel(saved);
    }
    function takeConflict(result) {
      if (result.status === 409) {
        cred.version = result.data.version;
        fields.fill(result.data, 1);
      }
      saved.hidden = true;
      form.hidden = false;
      status.textContent = result.message;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const { reply, invalid } = fields.validate();
      fields.showErrors(invalid);
      status.textContent = '';
      if (!reply) return;
      history.replaceState(null, '', replyLink());
      draft.clear();
      draft = draftOf(cred.id);
      keepDraft();
      send.disabled = true;
      status.textContent = guestCopy.sendingReply;
      const result = await client.saveReply(state.event, cred, reply);
      send.disabled = false;
      if (!result.ok) {
        takeConflict(result);
        return;
      }
      draft.clear();
      cred.version = result.data.version;
      status.textContent = '';
      showReplied(reply);
      showSaved(reply.attending ? personalCopy.thanks : personalCopy.thanksDeclined, personalCopy.saved);
    });
    document.getElementById('changeReply').addEventListener('click', () => {
      saved.hidden = true;
      form.hidden = false;
      fields.focusName();
    });
    withdraw.addEventListener('click', async () => {
      if (!window.confirm(guestCopy.withdrawConfirm)) return;
      withdraw.disabled = true;
      savedLine.textContent = guestCopy.withdrawingReply;
      const result = await client.withdrawReply(state.event, cred);
      withdraw.disabled = false;
      if (!result.ok) {
        takeConflict(result);
        return;
      }
      draft.clear();
      Object.assign(cred, { id: newId(), secret: newSecret(), version: null });
      draft = draftOf();
      history.replaceState(null, '', eventLink(location.origin, state.event, lang));
      form.reset();
      fields.fill(null, 1);
      showReplied(null);
      status.textContent = '';
      saved.hidden = true;
      openPanel(withdrawn);
    });
    document.getElementById('replyAgain').addEventListener('click', () => {
      withdrawn.hidden = true;
      form.hidden = false;
      fields.focusName();
    });
    document
      .getElementById('copyReplyLink')
      .addEventListener('click', () =>
        copyLink(linkInput.value, editorCopy.copyPrompt, () => notify(guestCopy.replyLinkCopied)),
      );

    if (!credential) return;
    const loaded = await client.loadReply(state.event, cred);
    if (!loaded.ok) {
      status.textContent = loaded.status === 404 ? guestCopy.noSavedReply : loaded.message;
      restoreDraft();
      return;
    }
    cred.version = loaded.data.version;
    fields.fill(loaded.data, 1);
    showReplied(loaded.data);
    linkInput.value = replyLink();
    outcome.textContent = guestCopy.savedHeading;
    savedLine.textContent = '';
    form.hidden = true;
    saved.hidden = false;
    restoreDraft();
  }

  const headingFor = (kind) =>
    kind === 'ended'
      ? guestCopy.endedHeading
      : kind === 'missing'
        ? guestCopy.missingHeading
        : guestCopy.loadFailedHeading;

  async function openEvent(route) {
    if (route.kind === 'malformedParty') {
      showMessage(guestCopy.loadFailedHeading, personalCopy.unavailable);
      return;
    }
    const result =
      route.kind === 'view'
        ? await client.loadPartyView(route.eventId, route.credential)
        : route.kind === 'personal'
          ? await client.loadParty(route.eventId, route.credential)
          : await client.loadEvent(route.eventId);
    const resolved = resolveGuestLoad(route, result);
    if (resolved.kind === 'unavailable' || resolved.kind === 'error') {
      const advice = resolved.heading === 'missing' ? guestCopy.missingAdvice : '';
      showMessage(headingFor(resolved.heading), resolved.message, advice);
      return;
    }

    const template = getTemplate(resolved.data.t, lang);
    state.t = template.id;
    state.d = makeInviteData(template, resolved.data.d, lang);
    const collects = collectsReplies(state.d);
    const closed = isDeadlinePassed(state.d.deadline);

    if (resolved.kind === 'view' || resolved.kind === 'personal') {
      const replies = collects && resolved.kind === 'personal';
      showInvitation({ party: resolved.data.name, replies, canReply: replies && !resolved.data.deadlineClosed });
      const page = {
        client,
        eventId: state.event,
        credential: route.credential,
        copy: personalCopy,
        guestCopy,
        lang,
        locale,
        replies,
        unavailable: (message, heading = guestCopy.loadFailedHeading) => showMessage(heading, message),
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
          const copied = () => notify(personalCopy.viewCopied);
          if (!canShareLink) return copyLink(cachedViewUrl, editorCopy.copyPrompt, copied);
          return shareLinkNative(
            state,
            lang,
            editorCopy.copyPrompt,
            cachedViewUrl,
            () => notify(personalCopy.viewShared),
            copied,
          );
        };
      }
      showPersonalSections(resolved.data, page, resolved.kind === 'view');
    } else {
      const guestList = resolved.kind === 'guestListPublic';
      showInvitation({ replies: collects, canReply: collects && !guestList && !closed });
      if (resolved.showReplyLinkUnavailable) showNotice(guestCopy.replyLinkUnavailable);
      else if (collects && guestList) showNotice(cardCopy.usePersonalLink);
      else if (collects && closed) showNotice(cardCopy.deadlinePassed);
      else if (collects) void showOpenReply(resolved.loadReplyCredential);
    }
    showGuestWishes({ client, eventId: state.event, lang, locale });
  }

  if (state.broken) {
    showMessage(guestCopy.brokenHeading, guestCopy.brokenMessage);
    return;
  }
  if (state.event) {
    const route = classifyGuestLink({ eventId: state.event, hash: location.hash });
    showMessage(guestCopy.openingHeading);
    openEvent(route);
    window.addEventListener('hashchange', () => {
      if (shouldReloadOnHashChange(route, location.hash)) location.reload();
    });
    return;
  }
  // The sample's form records nothing, and a #d= share link shows the invitation alone.
  const root = showInvitation({ replies: state.sample });
  if (state.sample) root.querySelector('.guestReply').prepend(previewReply(state.d));
}
