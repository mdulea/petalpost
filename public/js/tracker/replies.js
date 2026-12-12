// The tracker section of an open invitation's replies: the totals, the reply list, a refresh and the CSV download.
// With sub-events, the totals add a line for each sub-event, and each reply and the CSV add the answer to each. With
// menu options, the totals add the meals of each option, and each reply and the CSV add its meal counts. With custom
// questions, each reply and the CSV add its answers.
import { repliesCsv, repliesCsvName } from '../csv.js';
import { menuLabels, questionLabels, subEventLabels } from '../invite.js';
import { replyTotals } from '../overview.js';
import { answerLine, mealLine, questionLines } from '../reply-format.js';
import { answerTo, subEventTally } from '../rsvp.js';
import { downloadCsv } from './download.js';
import { answerTotals, mealTotals } from './reply-summary.js';
import { renderTotals } from './totals.js';

// The replies of the last load, which the CSV download writes.
let loadedReplies = [];
let loadedLabels = [];
let loadedMenu = [];
let loadedQuestions = [];

// Guest names and notes are untrusted text, so every value enters the page as textContent.
function item(className, ...parts) {
  const li = document.createElement('li');
  li.className = className;
  for (const [tag, text] of parts) {
    const el = document.createElement(tag);
    el.textContent = text;
    li.append(el);
  }
  return li;
}

function init({ lang, load }) {
  document.getElementById('refresh').addEventListener('click', load);
  document.getElementById('downloadCsv').addEventListener('click', () => {
    downloadCsv(
      repliesCsv(loadedReplies, lang, loadedLabels, loadedMenu, loadedQuestions),
      repliesCsvName(lang, new Date()),
    );
  });
}

function show(view, { copy, formatTime, lang }) {
  const { responses, invite } = view;
  const labels = subEventLabels(invite, lang);
  const menu = menuLabels(invite, lang);
  const questions = questionLabels(invite, lang);
  renderTotals(document.getElementById('totals'), replyTotals(view, lang));
  document.getElementById('totals').append(
    ...answerTotals(
      labels,
      subEventTally(
        labels.map(({ id }) => id),
        responses,
      ),
      lang,
    ),
    ...mealTotals(menu, responses, lang),
  );
  document
    .getElementById('responseList')
    .replaceChildren(
      ...responses.map((r) =>
        item(
          'reply',
          ['strong', r.name],
          ['span', r.attending ? copy.yesCount(r.partySize) : copy.no],
          ...labels.map(({ id, name }) => ['span', answerLine(name, answerTo(r, id), lang)]),
          ...(mealLine(menu, r, lang) ? [['span', mealLine(menu, r, lang)]] : []),
          ...questionLines(questions, r).map((line) => ['span', line]),
          ...(r.note ? [['p', r.note]] : []),
          ['span', `${r.updatedAt === r.createdAt ? copy.replied : copy.changed} ${formatTime(r.updatedAt)}`],
        ),
      ),
    );
  document.getElementById('noReplies').hidden = responses.length > 0;
  loadedReplies = responses;
  loadedLabels = labels;
  loadedMenu = menu;
  loadedQuestions = questions;
}

export const section = { id: 'replies', modes: ['open'], init, show };
