import type { Question } from './questions.ts';
export interface HintState { question: Question; combined: boolean; removed: number[]; counted: number[] }
export function createHint(question: Question): HintState {
  return { question, combined: false, removed: [], counted: [] };
}
export function hintStage(hint: HintState): 'combine' | 'remove' | 'count' {
  const q = hint.question;
  if (q.op === '+' && !hint.combined) return 'combine';
  if (q.op === '−' && hint.removed.length < q.b) return 'remove';
  return 'count';
}
export function touchFruit(hint: HintState, index: number): number | null {
  const q = hint.question;
  const total = q.op === '+' ? q.a + q.b : q.a;
  if (!Number.isInteger(index) || index < 0 || index >= total) return null;
  const stage = hintStage(hint);
  if (stage === 'combine') return null;
  if (stage === 'remove') {
    if (hint.removed.includes(index)) return null;
    hint.removed.push(index);
    return hint.removed.length;
  }
  if (hint.removed.includes(index)) return null;
  if (!hint.counted.includes(index)) hint.counted.push(index);
  return hint.counted.indexOf(index) + 1;
}

/** Rebuild from the current question and accept only moves a child can actually make. */
export function restoreHint(question: Question, value: unknown): HintState | null {
  const saved = value as Partial<HintState> | null;
  const q = saved?.question;
  if (!saved || !q || q.op !== question.op || q.a !== question.a || q.b !== question.b
      || q.answer !== question.answer || typeof saved.combined !== 'boolean'
      || (question.op === '−' && saved.combined)
      || !Array.isArray(saved.removed) || !Array.isArray(saved.counted)) return null;

  const hint = createHint(question);
  hint.combined = saved.combined;
  for (const i of saved.removed) {
    if (hintStage(hint) !== 'remove' || touchFruit(hint, i) === null) return null;
  }
  for (const i of saved.counted) {
    const next = hint.counted.length + 1;
    if (hintStage(hint) !== 'count' || touchFruit(hint, i) !== next) return null;
  }
  return hint;
}
