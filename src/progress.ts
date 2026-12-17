import { restoreHint, type HintState } from './hints.ts';
import { DEFAULT_SETTINGS, isSettings, type Settings } from './questions.ts';
import { assessEntry, createSession, restoreSession, type Session } from './session.ts';

export interface Review {
  session: Session;
  indices: number[]; // Positions in the original worksheet, even in a one-question review.
  exited?: true;
}

export interface Draft {
  review: number; // Zero for the original, otherwise the one-based review number.
  index: number;
  entry: string;
  open: boolean;
  hint: HintState | null;
}

export interface Progress {
  settings: Settings;
  sound: boolean;
  autoRead: boolean;
  autoNext: boolean;
  session: Session | null;
  reviews: Review[];
  draft: Draft | null;
}

function activeReview(p: Progress): Review | undefined {
  const last = p.reviews.at(-1);
  return last && !last.exited && !last.session.completed ? last : undefined;
}

export function activeRound(p: Progress): Session | null {
  return activeReview(p)?.session ?? p.session;
}

export function originalIndex(p: Progress): number {
  const review = activeReview(p);
  return review ? review.indices[review.session.index] : p.session?.index ?? -1;
}

export function startRound(p: Progress, session: Session): void {
  p.session = session;
  p.reviews = [];
  p.draft = null;
}

function solvedInReview(reviews: Review[]): Set<number> {
  const solved = new Set<number>();
  for (const { session, indices } of reviews) {
    session.records.forEach((r, i) => {
      if (r.status === 'correct') solved.add(indices[i]);
    });
  }
  return solved;
}

/** One drop per solved original position, including a just-solved question before advancing. */
export function water(p: Progress): number[] {
  if (!p.session) return [];
  const pots = Array<number>(Math.ceil(p.session.records.length / 5)).fill(0);
  const reviewed = solvedInReview(p.reviews);
  p.session.records.forEach((r, i) => {
    if (r.status === 'correct' || reviewed.has(i)) pots[Math.floor(i / 5)]++;
  });
  return pots;
}

function reviewOrder(original: Session): number[] {
  const skipped: number[] = [];
  const practice: number[] = [];
  original.records.forEach((r, i) => {
    if (r.status === 'skipped') skipped.push(i);
    else if (r.status === 'correct' && (r.helped || r.firstAnswer !== r.question.answer)) practice.push(i);
  });
  return [...skipped, ...practice];
}

export function pending(p: Progress): number[] {
  if (!p.session) return [];
  const reviewed = solvedInReview(p.reviews);
  return reviewOrder(p.session).filter(i => !reviewed.has(i));
}

export function startReview(p: Progress): void {
  const original = p.session;
  if (!original?.completed || activeReview(p)) return;
  const indices = pending(p);
  if (!indices.length) return;
  const records = indices.map(i => original.records[i]);
  const session = createSession(original.settings, records.map(r => ({ ...r.question })));
  records.forEach((r, i) => { session.records[i].options = [...r.options]; });
  p.reviews.push({ session, indices });
  p.draft = null;
}

/** Retain the actual attempts and any earned drops; unanswered items remain pending. */
export function endReview(p: Progress): void {
  const review = activeReview(p);
  if (!review) return;
  review.exited = true;
  p.draft = null;
}

export function draftFor(p: Progress): Draft {
  const session = activeRound(p)!;
  const review = session === p.session ? 0 : p.reviews.length;
  const index = session.index;
  const record = session.records[index];
  const correct = record.status === 'correct';
  if (!p.draft || p.draft.review !== review || p.draft.index !== index || correct) {
    const entry = correct ? String(record.question.answer) : '';
    p.draft = { review, index, entry, open: false, hint: null };
  }
  return p.draft;
}

function restoreDraft(p: Progress, saved: Draft | null | undefined): Draft | null {
  const session = activeRound(p);
  if (!session || session.completed || !saved || saved.index !== session.index
      || saved.review !== (session === p.session ? 0 : p.reviews.length)
      || typeof saved.open !== 'boolean' || typeof saved.entry !== 'string') return null;
  const r = session.records[session.index];
  // A solved page always renders its recorded answer, never a hint or editable draft.
  if (r.status === 'correct') return null;
  const { entry, index, review, open } = saved;
  if (entry) {
    if (!/^(0|[1-9]\d?)$/.test(entry) || Number(entry) === r.question.answer) return null;
    if (session.settings.input === 'choices') {
      if (r.status !== 'retry' || !r.options.includes(Number(entry))) return null;
    } else {
      if (entry.length > 1 && assessEntry(entry[0], r.question.answer) !== 'incomplete') return null;
      if (assessEntry(entry, r.question.answer) === 'wrong' && r.status !== 'retry') return null;
    }
  }
  const hint = restoreHint(r.question, saved.hint);
  if ((hint && !r.helped) || (!hint && (open || saved.hint !== null))) return null;
  return { review, index, entry, open, hint };
}

// A review must match the exact pending list at its start. On corruption, retain
// the original and all earlier verified rounds, never rebind later indices.
function restoreReviews(original: Session, saved: Review[]): Review[] {
  const verified: Review[] = [];
  let expected = reviewOrder(original);
  for (const item of saved) {
    if (!item || !Array.isArray(item.indices) || item.indices.length !== expected.length
        || item.indices.some((n, i) => n !== expected[i])
        || (item.exited !== undefined && item.exited !== true)) break;
    const session = restoreSession(item.session);
    if (!session || session.records.length !== expected.length
        || (item.exited && session.completed)
        || (!item.exited && !session.completed && item !== saved.at(-1))) break;
    const settings = original.settings;
    if (settings.level !== session.settings.level || settings.input !== session.settings.input
        || settings.operation !== session.settings.operation || settings.count !== session.settings.count) break;
    if (session.records.some(({ question: q }, i) => {
      const source = original.records[expected[i]].question;
      return source.a !== q.a || source.op !== q.op || source.b !== q.b;
    })) break;
    const review: Review = { session, indices: expected };
    if (item.exited) review.exited = true;
    verified.push(review);
    expected = expected.filter((_, i) => session.records[i].status !== 'correct');
  }
  return verified;
}

export function restoreProgress(value: unknown): Progress {
  const saved = value as (Partial<Progress> & { soundEnabled?: boolean }) | null;
  const session = restoreSession(saved?.session);
  const settings = isSettings(saved?.settings) ? saved.settings : session?.settings ?? DEFAULT_SETTINGS;
  const p: Progress = {
    settings: { ...settings },
    sound: typeof saved?.sound === 'boolean' ? saved.sound : saved?.soundEnabled !== false,
    autoRead: saved?.autoRead !== false,
    autoNext: saved?.autoNext !== false,
    session,
    reviews: session?.completed && Array.isArray(saved?.reviews) ? restoreReviews(session, saved.reviews) : [],
    draft: null,
  };
  p.draft = restoreDraft(p, saved?.draft);
  return p;
}
