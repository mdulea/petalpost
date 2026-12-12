// The tracker section for sharing the public invitation link.
import { localeOf } from '../i18n.js';
import { MODES, eventLink, whatsappLink } from '../invite.js';

const input = () => /** @type {HTMLInputElement} */ (document.getElementById('eventLink'));

function init({ copy, setStatus }) {
  document.getElementById('copyEventLink').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(input().value);
      setStatus(copy.eventLinkCopied);
    } catch {
      window.prompt(copy.copyPrompt, input().value);
    }
  });
}

function show({ invite, mode }, { lang, cred }) {
  input().value = eventLink(location.origin, cred.id, lang);
  /** @type {HTMLAnchorElement} */ (document.getElementById('whatsappEventLink')).href = whatsappLink(
    invite,
    localeOf(lang),
    input().value,
  );
  document.getElementById('eventLinkNoReplies').hidden = mode !== 'guestList';
}

export const section = { id: 'invitationLink', modes: MODES, init, show };
