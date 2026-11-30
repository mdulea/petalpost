// The confirmation pass that a guest downloads after replying: a card with the summary of passSummary in
// reply-format.js and a button that saves the card as a PNG image. The browser draws the image with the
// html-to-image script of the page, so the pass has no QR code and nothing leaves the device.
import { UI } from './i18n.js';
import { slug } from './invite.js';
import { passSummary } from './reply-format.js';

function line(className, text) {
  const p = document.createElement('p');
  p.className = className;
  p.textContent = text;
  p.hidden = !text;
  return p;
}

// The pass panel for one reply form. show(d, reply, name) fills the card with a saved reply and shows the panel, and
// hide() hides it, such as after the guest withdraws the reply.
export function createPass(lang) {
  const copy = UI[lang].pass;
  const panel = document.createElement('section');
  panel.className = 'pass-panel';
  panel.dataset.pass = '';
  panel.hidden = true;
  const heading = document.createElement('h3');
  heading.textContent = copy.heading;
  const hint = document.createElement('p');
  hint.className = 'hint';
  hint.textContent = copy.hint;
  const card = document.createElement('div');
  card.className = 'pass';
  const button = document.createElement('button');
  button.className = 'btn btn-primary btn-small';
  button.type = 'button';
  button.innerHTML = `<svg class="icon"><use href="#i-download" /></svg>`;
  button.append(copy.download);
  const status = document.createElement('p');
  status.className = 'status';
  status.setAttribute('role', 'status');
  panel.append(heading, hint, card, button, status);

  let filename = 'pass.png';

  function show(d, reply, name) {
    const summary = passSummary(d, reply, name, lang);
    const details = document.createElement('dl');
    details.className = 'pass-details';
    const guestTerm = document.createElement('dt');
    guestTerm.textContent = copy.guest;
    const guestName = document.createElement('dd');
    guestName.textContent = summary.name;
    const replyTerm = document.createElement('dt');
    replyTerm.textContent = copy.reply;
    const replyLines = document.createElement('dd');
    replyLines.append(...summary.lines.map((text) => line('pass-line', text)));
    details.append(guestTerm, guestName, replyTerm, replyLines);
    card.replaceChildren(
      line('pass-eyebrow', summary.eyebrow),
      line('pass-title', summary.title),
      line('pass-when', summary.when),
      line('pass-where', summary.where),
      details,
    );
    filename = `${slug(summary.title)}-pass.png`;
    status.textContent = '';
    panel.hidden = false;
  }

  button.addEventListener('click', async () => {
    if (typeof htmlToImage !== 'object') {
      status.textContent = UI[lang].editor.imageToolLoading;
      return;
    }
    button.disabled = true;
    status.textContent = copy.preparing;
    try {
      await document.fonts.ready;
      const link = document.createElement('a');
      link.download = filename;
      link.href = await htmlToImage.toPng(card, { pixelRatio: 2 });
      link.click();
      status.textContent = copy.downloaded;
    } catch {
      status.textContent = copy.failed;
    } finally {
      button.disabled = false;
    }
  });

  return {
    element: panel,
    show,
    hide: () => {
      panel.hidden = true;
    },
  };
}
