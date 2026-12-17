import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, generate, type Question } from '../src/questions.ts';
import { createSession, next, skip, submit, summary, type Session } from '../src/session.ts';
import { createHint, touchFruit } from '../src/hints.ts';
import {
  activeRound, draftFor, endReview, originalIndex, pending, restoreProgress,
  startReview, startRound, water, type Progress,
} from '../src/progress.ts';

const plus: Question = { a: 8, b: 5, op: '+', answer: 13 };
const minus: Question = { a: 5, b: 2, op: '−', answer: 3 };
const saved = (p: Progress): Progress => JSON.parse(JSON.stringify(p));
const reload = (p: Progress) => restoreProgress(saved(p));

function solve(s: Session) {
  assert.ok(submit(s, s.records[s.index].question.answer));
  next(s);
}

// Q2 needed a retry, Q7 used help before entering a correct answer, Q12 was skipped.
function example() {
  const p = restoreProgress(null);
  const s = createSession(p.settings, generate(p.settings).questions);
  startRound(p, s);
  for (const [i, record] of s.records.entries()) {
    if (i === 1) submit(s, record.question.answer + 1);
    if (i === 6) record.helped = true;
    if (i === 11) skip(s);
    else solve(s);
  }
  return p;
}

test('15-question example: review maps to the original pots and never changes original scores or order', () => {
  const p = example();
  const original = saved(p).session!;
  const stats = summary(original);
  assert.deepEqual([stats.independent, stats.withHelp, stats.skipped, stats.firstCorrect], [13, 1, 1, 13]);
  assert.equal(stats.solved + stats.skipped, 15);
  assert.deepEqual(water(p), [5, 5, 4]);
  assert.deepEqual(pending(p), [11, 1, 6]);
  p.settings.count = 20;
  p.settings.input = 'choices';
  startReview(p);
  startReview(p);
  assert.equal(p.reviews.length, 1);
  const s = activeRound(p)!;
  assert.deepEqual(s.settings, original.settings);
  assert.deepEqual(s.records.map(r => r.question), [11, 1, 6].map(i => original.records[i].question));
  assert.equal(originalIndex(p), 11);
  assert.equal(s.records[0].attempts, 0);
  submit(s, s.records[0].question.answer);
  assert.deepEqual(water(p), [5, 5, 5]);
  assert.deepEqual(pending(p), [1, 6]);
  const resumed = reload(p);
  assert.equal(activeRound(resumed)!.records[0].status, 'correct');
  assert.deepEqual(water(resumed), [5, 5, 5]);
  next(s);
  assert.equal(originalIndex(p), 1);
  solve(s);
  assert.equal(originalIndex(p), 6);
  solve(s);
  assert.equal(activeRound(p), p.session);
  assert.deepEqual(water(p), [5, 5, 5]);
  assert.deepEqual(pending(p), []);
  assert.deepEqual(p.session, original);
  assert.equal(summary(s).firstCorrect, 3);
  startReview(p);
  assert.equal(p.reviews.length, 1);
  assert.deepEqual(reload(p), p);
});

test('twenty problems give four pots, with exactly one drop per solved problem', () => {
  const p = restoreProgress(null);
  p.settings.count = 20;
  const s = createSession(p.settings, generate(p.settings).questions);
  startRound(p, s);
  assert.deepEqual(water(p), [0, 0, 0, 0]);
  for (const [index, r] of s.records.entries()) {
    assert.ok(submit(s, r.question.answer));
    assert.ok(!submit(s, r.question.answer));
    assert.equal(water(p)[Math.floor(index / 5)], index % 5 + 1);
    const before = water(p);
    next(s);
    assert.deepEqual(water(p), before);
  }
  assert.deepEqual(water(reload(p)), [5, 5, 5, 5]);
  startReview(p);
  assert.equal(p.reviews.length, 0);
});

test('early exit keeps partial results, no invented skips, repeat until one question remains', () => {
  const p = example();
  startReview(p);
  const first = activeRound(p)!;
  solve(first);
  submit(first, first.records[1].question.answer + 1);
  draftFor(p).entry = String(first.records[1].firstAnswer);
  endReview(p);
  assert.equal(p.draft, null);
  assert.equal(first.completed, false);
  assert.equal(summary(first).skipped, 0);
  assert.deepEqual(first.records.map(r => r.status), ['correct', 'retry', 'answering']);
  const resumed = reload(p);
  assert.equal(activeRound(resumed), resumed.session);
  assert.deepEqual(pending(resumed), [1, 6]);
  startReview(resumed);
  const second = activeRound(resumed)!;
  skip(second);
  solve(second);
  assert.deepEqual(pending(resumed), [1]);
  startReview(resumed);
  const last = activeRound(resumed)!;
  assert.equal(last.records.length, 1);
  assert.equal(draftFor(resumed).review, 3);
  solve(last);
  const done = reload(resumed);
  assert.equal(done.draft, null);
  assert.equal(done.reviews.length, 3);
  assert.deepEqual(pending(done), []);
  assert.deepEqual(water(done), [5, 5, 5]);
  assert.deepEqual(done.session, p.session);
});

test('skipping an entire round or skipping again in review never grows a plant', () => {
  const p = restoreProgress(null);
  const s = createSession(p.settings, generate(p.settings).questions);
  startRound(p, s);
  submit(s, s.records[0].question.answer + 1);
  s.records[0].helped = true;
  skip(s);
  startReview(p);
  assert.equal(p.reviews.length, 0);
  while (!s.completed) skip(s);
  startReview(p);
  const review = activeRound(p)!;
  while (!review.completed) skip(review);
  assert.deepEqual(water(reload(p)), [0, 0, 0]);
  assert.deepEqual(pending(p), [...s.records.keys()]);
  assert.equal(summary(s).helped, 1);
  assert.equal(summary(s).skipped, 15);
});

test('new round clears old review and drafts without losing parent preferences', () => {
  const p = example();
  p.autoNext = p.autoRead = p.sound = false;
  startReview(p);
  draftFor(p);
  const s = createSession(p.settings, [plus]);
  startRound(p, s);
  assert.deepEqual(reload(p), { ...p, reviews: [], draft: null, session: s, autoNext: false, autoRead: false, sound: false });
  assert.deepEqual(water(p), [0]);
});

test('legacy short rounds retain options, retries, sound and parent settings; revealed advances once', () => {
  const s = createSession({ ...DEFAULT_SETTINGS, input: 'choices' }, [minus, plus, minus]);
  s.records[0].options = [4, 2, 3];
  submit(s, 2);
  submit(s, 4);
  const old = JSON.parse(JSON.stringify(s));
  old.records[0].status = 'revealed';
  const p = restoreProgress({ session: old, settings: DEFAULT_SETTINGS, soundEnabled: false });
  assert.equal(p.settings.input, 'keypad');
  assert.equal(activeRound(p)!.settings.input, 'choices');
  assert.deepEqual(p.session!.records[0], { ...s.records[0], status: 'skipped' });
  assert.equal(p.session!.index, 1);
  assert.equal(reload(p).session!.index, 1);
  assert.equal(p.session!.records.length, 3);
  assert.equal(p.sound, false);
  assert.ok(p.autoRead && p.autoNext);
  assert.equal(old.records[0].status, 'revealed');
});

test('old sessions with no new fields and invalid saved values fall back independently', () => {
  const defaults = restoreProgress(null);
  assert.deepEqual(defaults.settings, DEFAULT_SETTINGS);
  assert.ok(defaults.autoNext && defaults.autoRead && defaults.sound);
  assert.deepEqual(water(defaults), []);
  assert.deepEqual(pending(defaults), []);
  assert.equal(activeRound(defaults), null);
  const broken = restoreProgress({ session: { records: [null] }, settings: {}, autoNext: 'false', soundEnabled: false });
  assert.deepEqual(broken, { ...defaults, sound: false });
  const s = createSession({ ...DEFAULT_SETTINGS, count: 20 }, [plus]);
  submit(s, 0);
  const p = restoreProgress({ session: s });
  assert.deepEqual(p.session, s);
  assert.equal(p.settings.count, 20);
  assert.equal(draftFor(p).entry, '');
});

test('two-digit prefix and ordered berry taps survive reload and reset on moving to a new problem', () => {
  const s = createSession(DEFAULT_SETTINGS, [plus, minus]);
  const p = restoreProgress({ session: s });
  const draft = draftFor(p);
  draft.entry = '1';
  draft.hint = createHint(plus);
  draft.hint.combined = true;
  p.session!.records[0].helped = true;
  touchFruit(draft.hint, 7);
  touchFruit(draft.hint, 3);
  const resumed = reload(p);
  const restored = draftFor(resumed);
  assert.deepEqual(restored, draft);
  assert.equal(restored.hint!.question, resumed.session!.records[0].question);
  assert.equal(touchFruit(restored.hint!, 7), 1);
  assert.equal(touchFruit(restored.hint!, 2), 3);
  assert.equal(resumed.session!.records[0].attempts, 0);
  solve(resumed.session!);
  assert.equal(reload(resumed).draft, null);
  assert.deepEqual(draftFor(resumed), { review: 0, index: 1, entry: '', open: false, hint: null });
});

test('active review draft keeps the selected wrong option and removed positions even after closing help', () => {
  const s = createSession({ ...DEFAULT_SETTINGS, input: 'choices' }, [minus]);
  s.records[0].options = [2, 3, 4];
  skip(s);
  const p = restoreProgress({ session: s });
  startReview(p);
  const review = activeRound(p)!;
  review.records[0].helped = true;
  const draft = draftFor(p);
  draft.hint = createHint(minus);
  touchFruit(draft.hint, 4);
  submit(review, 2);
  draft.entry = '2';
  draft.open = true;
  const resumed = reload(p);
  assert.deepEqual(draftFor(resumed), draft);
  assert.deepEqual(activeRound(resumed)!.records[0].options, [2, 3, 4]);
  draft.open = false;
  assert.deepEqual(draftFor(reload(p)), draft);
  touchFruit(draft.hint, 1);
  touchFruit(draft.hint, 2);
  assert.deepEqual(draftFor(reload(p)).hint!.counted, [2]);
});

test('malformed or stale drafts are discarded without losing valid attempts or progress', () => {
  const p = restoreProgress({ session: createSession(DEFAULT_SETTINGS, [minus, plus]) });
  const record = p.session!.records[0];
  record.helped = true;
  submit(p.session!, 4);
  const draft = draftFor(p);
  draft.entry = '4';
  draft.hint = createHint(minus);
  draft.open = true;
  const cases: Partial<typeof draft>[] = [
    { review: 1 }, { index: 1 }, { entry: '3' }, { entry: '-1' }, { entry: '999' }, { hint: null },
    { hint: { ...draft.hint, question: plus } },
    { hint: { ...draft.hint, removed: [4, 5] } },
    { hint: { ...draft.hint, removed: [0, 0] } },
    { hint: { ...draft.hint, removed: [1, 2, 3] } },
    { hint: { ...draft.hint, counted: [1] } },
    { hint: { ...draft.hint, removed: [0, 1], counted: [1] } },
    { hint: { ...draft.hint, removed: [0, 1], counted: [2, 2] } },
    { hint: { ...draft.hint, combined: true } },
  ];
  for (const change of cases) {
    const restored = reload({ ...p, draft: { ...draft, ...change } });
    assert.equal(restored.draft, null);
    assert.deepEqual(restored.session, p.session);
  }
  solve(p.session!);
  p.session!.records[1].helped = true;
  const second = draftFor(p);
  second.hint = { ...createHint(plus), counted: [0] };
  assert.equal(reload(p).draft, null);
});

test('a broken review cannot add water or erase an intact main session', () => {
  const p = example();
  startReview(p);
  solve(activeRound(p)!);
  for (const invalidate of [
    (p: Progress) => { p.reviews[0].indices[0] = 20; },
    (p: Progress) => { p.reviews[0].indices[1] = 11; },
    (p: Progress) => { p.reviews[0].indices.reverse(); },
    (p: Progress) => { p.reviews[0].session.settings.input = 'choices'; },
    (p: Progress) => { p.reviews[0].session.records[0].question = p.session!.records[0].question; },
    (p: Progress) => { p.reviews[0].session.records[0].attempts = 0; },
    (p: Progress) => { p.reviews[0].session.records[0].status = 'answering'; },
    (p: Progress) => { p.reviews[0].session.completed = true; },
    (p: Progress) => { p.reviews[0].session.records[2].status = 'correct'; },
  ]) {
    const broken = saved(p);
    invalidate(broken);
    const recovered = restoreProgress(broken);
    assert.deepEqual(recovered.session, p.session);
    assert.deepEqual(recovered.reviews, []);
    assert.deepEqual(water(recovered), [5, 5, 4]);
    assert.deepEqual(pending(recovered), [11, 1, 6]);
  }
});
