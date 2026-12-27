import { answerLines, answerTotalLines, mealTotalLines } from '../reply-format.js';

export function answerList(labels, reply, lang) {
  const list = document.createElement('ul');
  list.className = 'sub-event-replies';
  for (const text of answerLines(labels, reply, lang)) {
    const item = document.createElement('li');
    item.textContent = text;
    list.append(item);
  }
  return list;
}

export function answerTotals(labels, tallies, lang) {
  return answerTotalLines(labels, tallies, lang).map((text) => {
    const item = document.createElement('li');
    item.className = 'total total-line';
    item.textContent = text;
    return item;
  });
}

export function mealTotals(labels, replies, lang) {
  return mealTotalLines(labels, replies, lang).map((text) => {
    const item = document.createElement('li');
    item.className = 'total total-line meal-total';
    item.textContent = text;
    return item;
  });
}
