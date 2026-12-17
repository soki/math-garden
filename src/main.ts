import '@fontsource/nunito/latin-900.css';
import './style.css';
import { playFeedback, playTap, prepareAudio, speak, stopSpeech } from './sound.ts';
import { berry, icon } from './art.ts';
import { choices, generate, isSettings, LEVELS } from './questions.ts';
import { assessEntry, createSession, next, skip, submit } from './session.ts';
import { createHint, hintStage, touchFruit } from './hints.ts';
import { activeRound, draftFor, endReview, originalIndex, restoreProgress, startReview, startRound, water } from './progress.ts';
import { home, instruction, pause, quiz, results, soundButton, type Reaction } from './view.ts';
import { parentContent, PrintPreview } from './parents.ts';
import { Advance } from './advance.ts';

const app = document.querySelector<HTMLDivElement>('#app')!;
const live = document.querySelector<HTMLElement>('#status')!;
const storageKey = 'math-garden-v1';
let storageUnavailable = false;
function load() {
  let raw: string | null = null;
  try { raw = localStorage.getItem(storageKey); } catch { storageUnavailable = true; }
  try { return restoreProgress(JSON.parse(raw || 'null')); }
  catch { return restoreProgress(null); }
}
const p = load();
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ ...p, version: 2, soundEnabled: p.sound }));
  } catch { storageUnavailable = true; }
}

const advance = new Advance();
let page: 'home' | 'quiz' | 'results' = 'home';
let preview: PrintPreview | null = null;
let epoch = 0;
const round = () => activeRound(p)!;
const record = () => round().records[round().index];
const openDialog = () => app.querySelector<HTMLDialogElement>('dialog[open]');
const practicing = () => page === 'quiz' && !preview && !openDialog() && !document.hidden;
const buttonFor = (action: string) => app.querySelector<HTMLButtonElement>(`[data-action="${action}"]`);
const focus = (el?: HTMLElement | null) => el?.focus({preventScroll:true});

function enableNext() {
  const button = buttonFor('next');
  if (button) button.disabled = false;
}
function interrupt() {
  epoch++;
  advance.cancel();
  stopSpeech();
  // A completed question interrupted by a parent, printing or the background stays put.
  enableNext();
}
function render(reaction: Reaction = '', celebrate = false) {
  const active = document.activeElement as HTMLElement;
  const action = active?.dataset.action;
  const value = active?.dataset.value;
  const offset = app.querySelector('.hint-scroll')?.scrollTop || 0;
  app.innerHTML = preview ? preview.render() : page === 'home' ? home(p)
    : page === 'results' ? results(p, celebrate) : quiz(p, reaction);
  const scroll = app.querySelector('.hint-scroll');
  if (scroll) scroll.scrollTop = offset;
  if (action) {
    const target = Array.from(app.querySelectorAll<HTMLButtonElement>('button[data-action]'))
      .find(b => b.dataset.action === action && b.dataset.value === value && !b.disabled);
    focus(target);
  }
}
function navigate(target: typeof page, celebrate = false) {
  interrupt();
  page = target;
  live.textContent = '';
  render('', celebrate);
  window.scrollTo(0,0);
  const h1 = app.querySelector('h1');
  if (h1) { h1.tabIndex = -1; focus(h1); }
  persist();
}
function refreshSound() {
  const speaker = buttonFor('sound');
  if (speaker) speaker.outerHTML = soundButton(p);
  if (!p.sound) stopSpeech();
  else prepareAudio();
  persist();
}

function read() {
  if (!p.sound || !practicing() || record().status === 'correct') return;
  const q = record().question;
  const parts = app.querySelectorAll<HTMLElement>('[data-part]');
  speak(`${q.a}${q.op === '+' ? '加' : '减'}${q.b}等于多少？`, {
    onSegment(index) {
      parts.forEach(el => el.classList.toggle('speaking', String(index) === el.dataset.part));
    },
  });
}

function enterQuestion() {
  const s = round();
  if (!s || s.completed) return;
  const r = record();
  if (!r.options.length && s.settings.input === 'choices') {
    r.options = choices(r.question, LEVELS.find(l => l.id === s.settings.level)!.max);
  }
  if (p.sound) prepareAudio();
  navigate('quiz');
  if (r.status === 'correct') {
    live.textContent = '答对了，可以继续';
    focus(buttonFor('next'));
  } else if (p.autoRead && !p.draft?.entry && !p.draft?.open) read();
}
function start() {
  const g = generate(p.settings);
  startRound(p, createSession(p.settings, g.questions, g.notice));
  enterQuestion();
}
function proceed(skipping = false) {
  if (!practicing()) return;
  const s = round();
  const solved = record().status === 'correct';
  if (s.completed || (skipping ? solved : !solved || buttonFor('next')?.disabled)) return;
  interrupt();
  if (skipping) skip(s);
  else next(s);
  p.draft = null;
  if (!s.completed) return enterQuestion();
  navigate('results', !skipping);
  if (p.sound && !skipping) speak('小花园长大啦！');
  if (p.sound && skipping && !water(p).some(Boolean)) speak('下次再玩吧！');
}

function answer(value: string) {
  const s = round();
  const r = record();
  if (r.status === 'correct' || s.completed) return;
  stopSpeech();
  const d = draftFor(p);
  if (s.settings.input === 'choices') {
    if (!r.options.includes(Number(value))) return;
    d.entry = value;
  } else if (value === 'clear' || value === 'delete') {
    d.entry = value === 'clear' ? '' : d.entry.slice(0,-1);
  } else {
    if (!/^\d$/.test(value)) return;
    const rejected = assessEntry(d.entry, r.question.answer) === 'wrong';
    d.entry = rejected ? value : d.entry + value;
  }
  if (s.settings.input === 'keypad' && assessEntry(d.entry, r.question.answer) === 'incomplete') {
    live.textContent = d.entry ? `已输入${d.entry}，请继续输入` : '请作答';
    render();
    persist();
    if (p.sound) playTap();
    return;
  }
  const pot = Math.floor(originalIndex(p)/5);
  const before = water(p)[pot];
  if (!submit(s, Number(d.entry))) return;
  if (r.status === 'retry') {
    const invite = r.attempts === 2 && !r.helped;
    live.textContent = `${d.entry}，再试试${invite ? '，可以打开帮帮我' : ''}`;
    render(invite ? 'invite' : 'retry');
    persist();
    if (p.sound) playFeedback(false, invite ? '一起数数吧！' : '再试试。');
    return;
  }
  const grew = water(p)[pot] > before;
  const bloom = grew && before === 4;
  const duration = bloom ? 2200 : 1500;
  const praise = bloom ? '小花开啦！' : d.hint?.counted.length ? '数得真好！' :
    r.attempts > 1 || r.helped || s.index % 2 ? '你做到了！' : '真棒！';
  const ticket = ++epoch;
  live.textContent = `${d.entry}，答对了${bloom ? '，小花开啦' : ''}`;
  render(bloom ? 'bloom' : grew ? 'water' : 'happy');
  persist();
  if (p.sound) playFeedback(true, praise, p.autoNext ? duration : undefined);
  advance.afterAnswer(p.autoNext, duration, () => {
    enableNext();
    if (document.activeElement === document.body) focus(buttonFor('next'));
  }, () => {
    if (ticket === epoch && s === activeRound(p) && record() === r) proceed();
  });
}

function helpAction(action: string, value: string, keyboard: boolean) {
  const r = record();
  if (r.status === 'correct') return;
  const d = draftFor(p);
  stopSpeech();
  if (action === 'help') {
    r.helped = true;
    d.hint ??= createHint(r.question);
    d.open = true;
  }
  if (!d.open || !d.hint) return;
  let h = d.hint;
  let cue: string | undefined;
  let moved: DOMRect | undefined;
  if (action === 'fold') d.open = false;
  if (action === 'reset') h = d.hint = createHint(r.question);
  if (action === 'combine') h.combined = true;
  if (action === 'fruit') {
    const removing = hintStage(h) === 'remove';
    const n = touchFruit(h, Number(value));
    if (n === null) return;
    if (removing) {
      moved = app.querySelector(`[data-action="fruit"][data-value="${value}"]`)?.getBoundingClientRect();
      if (hintStage(h) === 'remove') cue = `拿走${n}颗`;
    } else cue = String(n);
  }
  if (action !== 'hint-read') {
    render();
    persist();
    if (action === 'fold') focus(buttonFor('help'));
    if (action === 'help' || action === 'combine') focus(buttonFor('combine') || buttonFor('fruit') || buttonFor('fold'));
    if (action === 'reset' || action === 'combine') app.querySelector('.hint-scroll')?.scrollTo(0,0);
    if (moved) {
      flyBerry(moved);
      if (keyboard) {
        const fruit = [...app.querySelectorAll<HTMLButtonElement>('.fruit')];
        const adjacent = fruit.find(b => Number(b.dataset.value) > Number(value)) ?? fruit.at(-1);
        const target = adjacent ?? buttonFor('fold');
        focus(target);
        target?.scrollIntoView({block:'nearest'});
      }
    }
  }
  if (d.open) {
    live.textContent = cue || instruction(h);
    if (p.sound) speak(live.textContent);
  } else live.textContent = '已收起提示';
}
function flyBerry(from: DOMRect) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hint = app.querySelector<HTMLElement>('.hint')!;
  const to = hint.querySelector('.target .basket, .cue, .empty')?.getBoundingClientRect();
  const wrap = document.createElement('div');
  wrap.innerHTML = berry();
  const sprite = wrap.firstElementChild as SVGElement;
  if (!to || !sprite.animate) return;
  sprite.classList.add('flying');
  sprite.style.left = from.left + 'px';
  sprite.style.top = from.top + 'px';
  app.append(sprite);
  sprite.animate([{transform:'scale(.95)'},{transform:`translate(${to.left-from.left}px,${to.top-from.top}px) scale(.4)`,opacity:0}],
    {duration:300,easing:'ease-out'}).onfinish = () => sprite.remove();
}

function dialog(content: string, title: string, cls = '') {
  interrupt();
  const layer = document.createElement('dialog');
  layer.className = cls;
  layer.setAttribute('aria-label',title);
  layer.innerHTML = `<button class="dialog-close" data-action="close" aria-label="关闭">${icon('cross')}</button>${content}`;
  layer.addEventListener('close', () => layer.remove());
  app.append(layer);
  layer.showModal();
}
function showParents() {
  persist();
  dialog(parentContent(p, storageUnavailable), '家长区', 'parent-dialog');
}

app.addEventListener('change', event => {
  const input = event.target as HTMLInputElement;
  if (!input.closest('.parent-dialog')) return;
  const key = input.name;
  if (key === 'sound' || key === 'autoRead' || key === 'autoNext') {
    p[key] = input.checked;
    if (key === 'sound') refreshSound();
  } else {
    const updated = { ...p.settings, [key]: key === 'count' ? Number(input.value) : input.value };
    if (isSettings(updated)) p.settings = updated;
  }
  persist();
});
app.addEventListener('input', event => preview?.input(event.target as HTMLInputElement));
window.addEventListener('beforeprint', () => {
  interrupt();
  (preview ?? new PrintPreview()).sync(p);
});
const clearPaper = () => document.querySelector('#print-root')!.replaceChildren();
window.addEventListener('afterprint', clearPaper);
window.addEventListener('pagehide', interrupt);
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });

// A pointer already down when the question changed must not answer the new one.
const gestures = new Map<number, number>();
app.addEventListener('pointerdown', e => gestures.set(e.pointerId, epoch));
app.addEventListener('pointercancel', e => gestures.delete(e.pointerId));
app.addEventListener('click', event => {
  const button = (event.target as Element).closest<HTMLButtonElement>('button[data-action]');
  if (!button || button.disabled) return;
  if ('pointerId' in event && event.detail) {
    const id = (event as PointerEvent).pointerId;
    const started = gestures.get(id);
    gestures.delete(id);
    if (started !== undefined && started !== epoch) return;
  }
  const { action, value = '' } = button.dataset;
  switch (action) {
    case 'sound': p.sound = !p.sound; refreshSound(); focus(buttonFor('sound')); return;
    case 'hello':
      if (p.sound) speak('一起玩吧！');
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
        button.querySelector('.bunny')?.animate?.([{transform:'rotate(-6deg)'},{transform:'rotate(6deg)'},{transform:'none'}], {duration:520});
      return;
    case 'close': button.closest('dialog')?.close(); return;
    case 'home': navigate('home'); return;
    case 'garden': navigate('results'); return;
    case 'parents': showParents(); return;
    case 'start': case 'again': case 'replace': start(); return;
    case 'resume': enterQuestion(); return;
    case 'review': startReview(p); enterQuestion(); return;
    case 'end-review': endReview(p); navigate('results'); return;
    case 'new-round': {
      const s = activeRound(p);
      if (!s || s.completed) return start();
      dialog(`<h2>开始新一轮？</h2><p>将替换正在进行的${s === p.session ? '练习' : '复习和原轮记录'}（第 ${s.index+1} / ${s.records.length} 题）。</p>
        <button class="button primary" autofocus data-action="close">保留进度</button>
        <button class="button secondary" data-action="replace">开始新一轮</button>`, '替换练习');
      return;
    }
    case 'print-new': case 'print-current': case 'print-review':
      interrupt();
      preview = new PrintPreview();
      preview.open(p, action === 'print-new' ? 'new' : action === 'print-review' ? 'review' : 'current');
      render(); window.scrollTo(0,0); focus(buttonFor('print-back')); return;
    case 'print-back':
      preview = null; clearPaper(); navigate(page); return;
    case 'regenerate': preview?.regenerate(); render(); return;
    case 'print': window.print(); return;
  }
  if (!practicing()) return;
  switch (action) {
    case 'pause': dialog(pause(round() !== p.session), '休息一下', 'pause-dialog'); break;
    case 'next': proceed(); break;
    case 'skip': proceed(true); break;
    case 'read-question': read(); break;
    case 'key': case 'choose': answer(value); break;
    case 'help': case 'fold': case 'combine': case 'reset': case 'hint-read': case 'fruit':
      helpAction(action,value,event.detail === 0); break;
  }
});
document.addEventListener('keydown', e => {
  if (!practicing() || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.repeat && ['Enter',' '].includes(e.key)) { e.preventDefault(); return; }
  if (e.key === 'Escape') { buttonFor('pause')?.click(); return; }
  if (round().settings.input === 'keypad' && (/^\d$/.test(e.key) || ['Backspace','Delete'].includes(e.key))) {
    e.preventDefault();
    if (!e.repeat) answer(e.key === 'Delete' ? 'clear' : e.key === 'Backspace' ? 'delete' : e.key);
  } else if (e.key === 'Enter' && record().status === 'correct' && !(e.target as Element).closest('button')) {
    e.preventDefault();
    proceed();
  }
});
render();
