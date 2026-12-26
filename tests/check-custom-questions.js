// Fails when the host's custom questions or a guest's answers to them break. Checks: the editor actions on custom
// questions, which keep each question's id, cut its text to 100 characters, stop at 3 and leave a record without
// questions unchanged; readPublished, which refuses malformed questions; makeReply with questions, whose answers are
// optional, trimmed, at most 100 code points, kept when the reply declines, and dropped when empty or for another
// question; the answer lines; open-mode replies through the API in English and Romanian, with the answers in the
// reply edit link and management reads and a refused answer that is too long; a reply saved before a question
// existed, which has no answer to it; personal-link and host replies of a guest-list party, whose answers the seat
// editor keeps; the replies CSV and the guest-list CSV with a column for each question.
// Each API test uses fresh random ids and client IPs in the shared migrated in-memory PGlite database of
// tests/api-setup.js.
// Run: pnpm exec node tests/check-custom-questions.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { guestListCsv, repliesCsv } from '../public/js/csv.js';
import {
  addQuestion,
  makeInviteData,
  MAX_QUESTIONS,
  QUESTION_LIMIT,
  questionIds,
  questionLabels,
  readPublished,
  removeQuestion,
  resetWording,
  updateQuestion,
} from '../public/js/invite.js';
import { questionLines } from '../public/js/reply-format.js';
import { makeReply, newId, partyLinkSecret } from '../public/js/rsvp.js';
import { getTemplate } from '../public/js/templates.js';
import { guest, host, setup } from './api-setup.js';

const song = { id: 'song', text: 'Which song gets you dancing?' };
const arrival = { id: 'arrival', text: 'Arrival time' };
const untitled = { id: 'blank', text: '' };
const wedding = (questions, extra = {}, lang = 'en') => ({
  t: 'wedding',
  d: makeInviteData(getTemplate('wedding', lang), { title: 'Ana & Mihai', questions, ...extra }, lang),
});

test('the editor adds, changes and removes questions, keeps their ids and stops at 3', () => {
  const state = wedding(undefined);
  assert.equal(Object.hasOwn(state.d, 'questions'), false);
  assert.equal(addQuestion(state), true);
  const [first] = questionIds(state.d);
  assert.match(first, /^[A-Za-z0-9_-]{22}$/);
  assert.equal(updateQuestion(state, 0, 'Song? '.repeat(20)), true);
  assert.deepEqual(state.d.questions, [{ id: first, text: 'Song? '.repeat(20).slice(0, QUESTION_LIMIT) }]);
  while (addQuestion(state));
  assert.equal(state.d.questions.length, MAX_QUESTIONS);
  assert.equal(updateQuestion(state, MAX_QUESTIONS, 'Arrival'), false);
  assert.equal(removeQuestion(state, 0), true);
  assert.equal(questionIds(state.d).includes(first), false);
  resetWording(state);
  assert.equal(Object.hasOwn(state.d, 'questions'), true);
  // A repeated or malformed id gets a new one.
  const repaired = questionIds(makeInviteData(getTemplate('wedding'), { questions: [song, song, { id: 'a b' }] }));
  assert.equal(repaired[0], 'song');
  assert.equal(new Set(repaired).size, 3);
  assert.deepEqual(questionLabels(wedding([song, untitled]).d, 'ro'), [
    { id: 'song', name: song.text },
    { id: 'blank', name: 'Întrebarea 2' },
  ]);
});

test('readPublished keeps valid questions and refuses malformed ones', () => {
  const record = wedding([song, arrival]);
  assert.deepEqual(readPublished(record)?.d.questions, [song, arrival]);
  const without = wedding(undefined);
  assert.equal(Object.hasOwn(readPublished(without).d, 'questions'), false);
  assert.equal(Object.hasOwn(readPublished({ ...without, d: { ...without.d, questions: [] } }).d, 'questions'), false);
  const four = [song, arrival, untitled, { id: 'four', text: '' }];
  for (const questions of [
    four,
    [{ ...song, text: 'x'.repeat(QUESTION_LIMIT + 1) }],
    [song, song],
    [{ ...song, extra: 1 }],
    [{ id: 'a b', text: '' }],
    [{ id: 'song', text: 3 }],
    'song',
  ]) {
    assert.equal(readPublished({ ...record, d: { ...record.d, questions } }), null, JSON.stringify(questions));
  }
});

test('makeReply keeps optional answers of up to 100 code points and refuses others', () => {
  const options = { questionIds: ['song', 'arrival'] };
  const base = { name: 'Sam', attending: true, partySize: 2 };
  assert.deepEqual(
    makeReply({ ...base, questionAnswers: { song: '  Dancing Queen ', arrival: ' ', gone: 'x' } }, options).reply,
    { ...base, questionAnswers: { song: 'Dancing Queen' }, note: '' },
  );
  assert.deepEqual(makeReply(base, options).reply, { ...base, note: '' });
  assert.deepEqual(makeReply({ ...base, questionAnswers: { song: '' } }, options).reply, { ...base, note: '' });
  assert.equal(
    makeReply({ ...base, questionAnswers: { song: '🎂'.repeat(100) } }, options).reply?.questionAnswers.song.length,
    200,
  );
  const declined = { name: 'Ana', attending: false, partySize: 0, questionAnswers: { arrival: 'Late' } };
  assert.deepEqual(makeReply(declined, options).reply?.questionAnswers, { arrival: 'Late' });
  for (const questionAnswers of [{ song: 'x'.repeat(101) }, { song: 'a\nb' }, { song: 3 }, ['x'], 'song']) {
    assert.deepEqual(makeReply({ ...base, questionAnswers }, options), { reply: null, invalid: ['questionAnswers'] });
  }
  // Without questions the reply has no answers, whatever the source holds.
  assert.equal(Object.hasOwn(makeReply({ ...base, questionAnswers: { song: 'x' } }).reply, 'questionAnswers'), false);
});

test('the answer lines show each answered question in order and nothing for the others', () => {
  const labels = questionLabels(wedding([song, arrival, untitled]).d, 'en');
  const reply = { questionAnswers: { arrival: '19:30', song: 'Dancing Queen', blank: 'Yes' } };
  assert.deepEqual(questionLines(labels, reply), [
    'Which song gets you dancing? Dancing Queen',
    'Arrival time: 19:30',
    'Question 3: Yes',
  ]);
  assert.deepEqual(questionLines(labels, { attending: true }), []);
  assert.deepEqual(questionLines(labels, null), []);
});

const tooLong = {
  en: 'An answer to a question from the host can have up to 100 characters.',
  ro: 'Un răspuns la o întrebare a gazdei poate avea cel mult 100 de caractere.',
};

for (const lang of ['en', 'ro']) {
  test(`in ${lang}, an open-mode reply answers questions, and a long answer is refused`, async () => {
    const { client } = await setup();
    const browser = client(undefined, lang);
    const guests = client(newId(), lang);
    const cred = host();
    await browser.publish(cred, wedding([song, arrival], {}, lang));
    const reply = guest();
    const long = await guests.saveReply(cred.id, reply, {
      name: 'Sam',
      attending: true,
      partySize: 1,
      questionAnswers: { song: 'x'.repeat(101) },
    });
    assert.equal(long.status, 400);
    assert.ok(long.message.endsWith(tooLong[lang]), long.message);
    const sam = { name: 'Sam', attending: true, partySize: 1, questionAnswers: { song: 'Dancing Queen' }, note: '' };
    assert.equal((await guests.saveReply(cred.id, reply, sam)).status, 201);
    assert.deepEqual((await guests.loadReply(cred.id, reply)).data, { ...sam, version: 1 });
    reply.version = 1;
    const changed = { ...sam, questionAnswers: { arrival: '20:00' } };
    assert.equal((await guests.saveReply(cred.id, reply, changed)).status, 200);
    const managed = (await browser.loadResponses(cred)).data.responses;
    assert.deepEqual(managed[0].questionAnswers, { arrival: '20:00' });
  });
}

test('a reply saved before the host added a question has no answer to it', async () => {
  const { client } = await setup();
  const browser = client();
  const guests = client(newId());
  const cred = host();
  await browser.publish(cred, wedding(undefined));
  const reply = guest();
  await guests.saveReply(cred.id, reply, { name: 'Sam', attending: true, partySize: 2 });
  cred.version = 1;
  await browser.publish(cred, wedding([song]));
  const managed = (await browser.loadResponses(cred)).data;
  assert.equal(Object.hasOwn(managed.responses[0], 'questionAnswers'), false);
  assert.deepEqual(questionLines(questionLabels(managed.d, 'en'), managed.responses[0]), []);
});

test('a guest-list party answers through its personal link, the host edits it, and the seat editor keeps it', async () => {
  const { client } = await setup();
  const tracker = client();
  const cred = host();
  await tracker.publish(cred, wedding([song], { mode: 'guestList' }));
  const id = newId();
  await tracker.addParty(cred, id, { name: 'Familia Popescu', defaultSeats: 2 });
  const personal = { id, secret: await partyLinkSecret(cred.secret, id, 'personal'), version: undefined };
  const guests = client(newId(), 'ro');
  const answers = { song: 'Hora' };
  const saved = await guests.savePartyReply(cred.id, personal, {
    attending: true,
    partySize: 2,
    questionAnswers: answers,
  });
  assert.equal(saved.status, 201);
  const loaded = (await guests.loadParty(cred.id, personal)).data.reply;
  assert.deepEqual(loaded.questionAnswers, answers);
  const seats = await tracker.setPartySeats(cred, id, { partySize: 3, version: loaded.version });
  assert.equal(seats.status, 200);
  const listed = (await tracker.loadResponses(cred)).data.parties[0].reply;
  assert.deepEqual([listed.partySize, listed.questionAnswers], [3, answers]);
  const edited = await tracker.saveHostPartyReply(cred, id, {
    attending: true,
    partySize: 3,
    questionAnswers: { song: 'Sârba' },
    note: '',
    version: seats.data.version,
  });
  assert.equal(edited.status, 200);
  assert.deepEqual((await tracker.loadResponses(cred)).data.parties[0].reply.questionAnswers, { song: 'Sârba' });
});

test('the replies CSV and the guest-list CSV add a column for each question', () => {
  const questions = questionLabels(wedding([song, arrival]).d, 'en');
  const at = '2027-01-02T10:00:00.000Z';
  const sam = {
    name: 'Sam',
    attending: true,
    partySize: 1,
    questionAnswers: { song: 'Dancing Queen, ABBA' },
    note: '',
    createdAt: at,
    updatedAt: at,
  };
  const lines = (csv) => csv.slice(1).split('\r\n');
  const [header, row] = lines(repliesCsv([sam], 'en', [], [], questions));
  assert.equal(header, 'Name,Attending,Party size,Which song gets you dancing?,Arrival time,Note,Replied,Changed');
  assert.match(row, /^Sam,Yes,1,"Dancing Queen, ABBA",,,/);
  const parties = [
    { name: 'Familia Popescu', defaultSeats: 2, reply: { ...sam, partySize: 2 }, subEvents: [] },
    { name: 'Familia Radu', defaultSeats: 3, reply: null, subEvents: [] },
  ];
  const guestList = lines(guestListCsv(parties, 'ro', [], [], questions));
  assert.ok(guestList[0].endsWith(';Which song gets you dancing?;Arrival time;Notă'), guestList[0]);
  assert.ok(guestList[1].endsWith(';Dancing Queen, ABBA;;'), guestList[1]);
  assert.ok(guestList[2].endsWith(';;;'), guestList[2]);
});
