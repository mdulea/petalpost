// The one place where a host sends an invitation, in the dialog that the Share button of the editor and of the tracker
// opens. The host picks a form, the link, the image or the animated file, and one button sends it. The link form
// publishes first when guests would not see the current invitation, and then leads with WhatsApp. It runs only in the
// browser.
import { cardFile, saveFile } from './card.js';
import { notify, openDialog } from './dialog.js';
import { canShareLink, copyLink, shareLinkNative } from './editor-shared.js';
import { icon } from './glyphs.js';
import { UI, localeOf } from './i18n.js';
import { eventPreviewMeta, whatsappLink } from './invite.js';
import { downloadKeepsake } from './keepsake.js';
import { displayDate, escapeHtml } from './templates.js';

const FORMATS = ['link', 'image', 'animated'];

const canShareFile = (() => {
  if (!canShareLink || typeof navigator.canShare !== 'function') return false;
  try {
    return navigator.canShare({ files: [new File([], 'invite.png', { type: 'image/png' })] });
  } catch {
    return false;
  }
})();

/**
 * Opens the sheet. The functions give the current values, because the sheet stays open across a publish.
 * @param {object} page
 * @param {string} page.lang
 * @param {() => {template: any, d: Record<string, any>}} page.invitation
 * @param {() => {url: string, tracker?: string} | null} page.live the published links, or null before the first publish
 * @param {() => boolean} [page.changed] whether guests see an earlier version
 * @param {() => {field: string, kind: string, value: string}[]} [page.checks] points to check before sending
 * @param {(field: string) => void} [page.edit] opens the field of a check, after the sheet closes
 * @param {() => Promise<{ok: boolean, message: string}>} [page.publish]
 * @param {boolean} [page.needsAccount] whether publishing may lead to the account pages first
 * @param {(action: string) => void} page.countAction
 */
export function openShareSheet({
  lang,
  invitation,
  live,
  changed = () => false,
  checks = () => [],
  edit = () => {},
  publish = async () => ({ ok: false, message: '' }),
  needsAccount = false,
  countAction,
}) {
  const copy = UI[lang].share;
  const words = UI[lang].editor;
  let format = 'link';
  let message = '';
  let busy = false;

  const modal = openDialog(
    `<h2>${copy.heading}</h2>
    <form id="shareForm" novalidate>
      <fieldset class="formats"><legend class="visually-hidden">${copy.formats}</legend>${FORMATS.map(
        (value) =>
          `<label><input type="radio" name="format" value="${value}"${value === format ? ' checked' : ''}><span><strong>${copy.format[value]}</strong><span>${copy.formatHint[value]}</span></span></label>`,
      ).join('')}</fieldset>
      <div id="shareStep"></div>
    </form>`,
    'shareSheet',
    copy.heading,
  );
  const form = /** @type {HTMLFormElement} */ (modal.querySelector('#shareForm'));
  const step = /** @type {HTMLElement} */ (form.querySelector('#shareStep'));

  function checkList() {
    const points = checks();
    if (!points.length) return '';
    return `<div class="shareChecks" id="shareChecks"><p>${icon('alert', 18)}<strong>${copy.checkHeading}</strong></p><ul>${points
      .map(({ field, kind, value }) => {
        const shown = /^\d{4}-\d{2}-\d{2}$/.test(value) ? displayDate({ date: value }, lang) : value;
        return `<li><span>${escapeHtml(copy[kind](shown))}</span><button type="button" class="textLink" data-act="edit" data-value="${field}" aria-label="${escapeHtml(`${copy.edit}: ${shown}`)}">${copy.edit}</button></li>`;
      })
      .join('')}</ul></div>`;
  }

  // The published links. WhatsApp leads, unless a changed invitation has to go out first, or guests reply only through
  // the personal links of the guest list.
  /**
   * @param {{url: string, tracker?: string}} published
   * @param {boolean} stale
   */
  function links({ url, tracker }, stale) {
    const { d } = invitation();
    const guestList = d.mode === 'guestList';
    const personal = guestList && Boolean(tracker);
    const whatsapp = `<a class="btn${stale || personal ? ' outline' : ''}" id="whatsappEventLink" href="${escapeHtml(whatsappLink(d, localeOf(lang), url))}" target="_blank" rel="noopener">${copy.whatsapp}</a>`;
    const guests = tracker
      ? `<a class="btn${personal && !stale ? '' : ' outline'}" id="trackerLink" href="${escapeHtml(tracker)}">${personal ? copy.addGuests : copy.tracker}</a>`
      : '';
    return `${guestList ? `<p class="shareNote" id="eventLinkNoReplies">${copy.guestListNote}</p>` : ''}
      ${personal ? guests + whatsapp : whatsapp}
      <div class="row links"><button type="button" class="textLink" data-act="copyLink">${icon('copy', 17)}${copy.copyLink}</button>
      ${canShareLink ? `<button type="button" class="textLink" data-act="shareLink">${icon('share', 17)}${copy.otherApps}</button>` : ''}
      <a class="textLink" id="eventLink" href="${escapeHtml(url)}" target="_blank" rel="noopener">${icon('open', 17)}${copy.openLink}</a></div>
      ${personal ? '' : guests}`;
  }

  function show() {
    if (!form.isConnected) return;
    if (format !== 'link') {
      const send = format === 'animated' ? copy.saveAnimated : canShareFile ? copy.sendImage : copy.saveImage;
      step.innerHTML = `${checkList()}<button type="submit" class="btn" id="shareFile">${icon(format === 'image' && canShareFile ? 'share' : 'download')}${send}</button>`;
      return;
    }
    const published = live();
    const stale = Boolean(published) && changed();
    const sent = Boolean(published) && !stale;
    const points = sent ? '' : checkList();
    const account = needsAccount && !published;
    let label = copy.getLink;
    if (busy) label = words.publishing;
    else if (account) label = copy.account;
    else if (points) label = copy.sendAnyway;
    else if (stale) label = copy.sendChanges;
    step.innerHTML = `${points}
      ${account ? `<p class="shareNote">${copy.accountNote}</p>` : ''}
      ${stale ? `<p class="shareNote">${copy.staleNote}</p>` : ''}
      <div id="published" tabindex="-1"${sent ? ' class="sent"' : ''}>
        <p id="publishStatus" role="status">${sent ? icon('check') : ''}${escapeHtml(message || (sent ? copy.ready : ''))}</p>
        ${sent ? '' : `<button type="submit" class="btn" id="publish"${busy ? ' disabled' : ''}>${label}</button>`}
        ${published ? links(published, stale) : ''}
      </div>`;
  }

  async function sendLink() {
    busy = true;
    message = words.publishing;
    show();
    const result = await publish();
    busy = false;
    message = result.message;
    show();
    // The step is new after a publish, so the focus goes to the links, or back to the button when it failed.
    if (form.isConnected) {
      /** @type {HTMLElement} */ (step.querySelector(result.ok ? '#published' : '#publish'))?.focus();
    }
  }

  const saveImage = (file) => {
    saveFile(file, file.name);
    countAction('png_download');
    notify(words.downloaded);
  };
  async function sendImage() {
    const { template, d } = invitation();
    const file = await cardFile(template, d, lang);
    if (!canShareFile) return saveImage(file);
    try {
      await navigator.share({ files: [file], title: eventPreviewMeta(d, localeOf(lang)).title });
      countAction('png_share');
      notify(words.inviteShared);
    } catch (error) {
      if (error?.name !== 'AbortError') saveImage(file);
    }
  }
  async function saveAnimated() {
    const { template, d } = invitation();
    notify(copy.preparing);
    await downloadKeepsake(template, d, lang);
    notify(copy.animatedSaved);
  }

  form.addEventListener('change', (e) => {
    const input = /** @type {HTMLInputElement} */ (e.target);
    if (input.name !== 'format') return;
    format = input.value;
    show();
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    if (format === 'link') {
      if (!step.querySelector('#publish')) return;
      return sendLink();
    }
    const button = /** @type {HTMLButtonElement} */ (step.querySelector('#shareFile'));
    button.disabled = true;
    try {
      await (format === 'image' ? sendImage() : saveAnimated());
    } catch {
      notify(words.downloadFailed);
    } finally {
      button.disabled = false;
    }
  });
  const copied = () => {
    countAction('invitation_link_copy');
    notify(words.eventLinkCopied);
  };
  const shared = () => {
    countAction('invitation_link_share');
    notify(words.eventLinkShared);
  };
  step.addEventListener('click', (e) => {
    const pressed = /** @type {HTMLElement} */ (/** @type {Element} */ (e.target).closest('[data-act]'));
    const { act, value } = pressed?.dataset ?? {};
    if (act === 'edit') {
      modal.close();
      edit(value);
    } else if (act === 'copyLink') copyLink(live().url, words.copyPrompt, copied);
    else if (act === 'shareLink') {
      shareLinkNative(invitation(), lang, words.copyPrompt, live().url, shared, copied);
    }
  });
  show();
}
