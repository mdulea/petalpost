import { UI } from '../i18n.js';
import { renderDeadline } from './deadline.js';
import { renderReply } from './reply.js';

function renderShare(_party, page) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'textLink';
  button.textContent = page.copy.showFriend;
  button.addEventListener('click', page.shareView);
  return button;
}

function renderTable(party, { lang }) {
  if (!party.table) return null;
  const panel = document.createElement('section');
  panel.className = 'guestSection';
  panel.id = 'personalTable';
  panel.setAttribute('aria-labelledby', 'personalTableHeading');
  const heading = document.createElement('h2');
  heading.id = 'personalTableHeading';
  heading.textContent = UI[lang].seating.guestHeading;
  const name = document.createElement('p');
  name.textContent = party.table;
  panel.append(heading, name);
  return panel;
}

const sectionsFor = ({ replies }) =>
  replies ? [renderShare, renderDeadline, renderTable, renderReply] : [renderShare, renderTable];

function renderUpdate(updateNotice, copy) {
  const panel = document.createElement('section');
  panel.className = 'guestSection party-update';
  panel.id = 'partyUpdate';
  const heading = document.createElement('h2');
  heading.textContent = copy.updateHeading;
  const text = document.createElement('p');
  text.textContent = updateNotice;
  panel.append(heading, text);
  return panel;
}

export function showPersonalSections(party, page, viewOnly) {
  const container = document.getElementById('personalSections');
  const greeting = document.createElement('h2');
  greeting.textContent = page.copy.greeting(party.name);
  container.replaceChildren(greeting);
  if (party.updateNotice) container.append(renderUpdate(party.updateNotice, page.copy));
  if (!viewOnly) {
    const deadlineClosedListeners = [];
    let closed = Boolean(party.deadlineClosed);
    let closedMessage = null;
    const sectionPage = {
      ...page,
      onDeadlineClosed(listener) {
        deadlineClosedListeners.push(listener);
        if (closed) listener(closedMessage);
      },
      closeDeadline(message = null) {
        const alreadyClosed = closed;
        closed = true;
        if (message) closedMessage = message;
        if (alreadyClosed && !message) return;
        for (const listener of deadlineClosedListeners) listener(closedMessage);
      },
    };
    container.append(
      ...sectionsFor(page)
        .map((render) => render(party, sectionPage))
        .filter(Boolean),
    );
  }
  container.hidden = false;
}
