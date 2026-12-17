import { basket, berry, icon, pot, rabbit, type Mood } from './art.ts';
import { hintStage, type HintState } from './hints.ts';
import { activeRound, draftFor, originalIndex, pending, water, type Progress } from './progress.ts';
import { assessEntry } from './session.ts';

export function soundButton(p: Progress) {
  return `<button class="round speaker" data-action="sound" aria-pressed="${p.sound}"
    aria-label="${p.sound ? '关闭声音' : '打开声音'}">${icon(p.sound ? 'sound' : 'silent')}</button>`;
}

function header(p: Progress) {
  return `<header class="entry-tools">
    <button data-action="parents" class="round adults">${icon('adults')}家长区</button>
    ${soundButton(p)}</header>`;
}

// The five drops map to the original problems, including gaps that can be filled later.
function garden(p: Progress, current = -1, watered = false) {
  const open = pending(p).filter(i => p.session!.records[i].status === 'skipped');
  return `<div class="pots">${water(p).map((n,i) => {
    const active = i === current;
    const missing = open.filter(index => Math.floor(index / 5) === i).length;
    return `<div class="plant ${active ? 'active' : ''} ${active && watered ? 'watered' : ''}"
      role="img" aria-label="第${i+1}盆，${n === 5 ? '开花了' : n+'滴水'}${missing ? '，可补'+missing+'滴水' : ''}">
      ${pot(n,i)}
      ${active && watered ? icon('drop','falling') : ''}
      ${missing || active ? `<div class="drops" aria-hidden="true">${Array.from({length:5}, (_,j) =>
        icon('drop',j < n ? 'full' : '')).join('')}</div>` : ''}
    </div>`;
  }).join('')}</div>`;
}

function sparkles() {
  return '<span class="sparkles" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';
}

export function home(p: Progress) {
  const round = activeRound(p);
  const resume = round && !round.completed;
  return `<main class="scene home">
    ${header(p)}
    <section class="welcome ${resume ? 'resuming' : ''}">
      <h1 class="title" aria-label="数学小花园"><span>数学</span><span>小花园</span></h1>
      <div class="mascot">
        ${sparkles()}
        <button class="hello" data-action="hello" aria-label="和小兔打招呼">${rabbit('hello')}</button>
        ${resume ? garden(p) : ''}
      </div>
      <button class="go" data-action="${resume ? 'resume' : 'start'}">${icon('play')}${resume ? '继续玩' : '开始玩'}</button>
    </section>
    ${round?.completed ? `<button class="round garden-link" data-action="garden">${icon('flower')}我的花园</button>` : ''}
  </main>`;
}

export function results(p: Progress, celebrate: boolean) {
  const todo = pending(p);
  const fill = todo.some(i => p.session!.records[i].status === 'skipped');
  const grown = water(p).some(Boolean);
  return `<main class="scene results ${celebrate && grown ? 'celebrate' : ''}">
    ${header(p)}
    <section class="welcome">
      <h1 class="title">${grown ? '我的' : '小兔的'}<span>小花园</span></h1>
      <div class="harvest">
        ${grown ? sparkles() : ''}
        ${rabbit(grown ? 'clap' : 'hello')}${garden(p)}
      </div>
      <div class="play-again">
        ${todo.length ? `<button class="go" data-action="review" aria-label="${fill ? '补一补' : '再数数'}，共${todo.length}题">
           ${fill ? icon('drop') : basket()}${fill ? '补一补' : '再数数'}<b>${todo.length}</b></button>` : ''}
        <button class="${todo.length ? 'round' : 'go'}" data-action="again">${icon('again')}再玩</button>
        <button class="round" data-action="home">${icon('home')}回家</button>
      </div>
    </section>
  </main>`;
}

export function instruction(h: HintState) {
  const q = h.question;
  switch (hintStage(h)) {
    case 'combine': return '把两篮草莓合在一起，再点一点，数一数。';
    case 'remove': return `先拿走${q.b}颗草莓。`;
    case 'count': return q.answer === 0 ? '看看篮子，还有吗？' : '点一点，数一数。';
  }
}

export function hintPanel(h: HintState) {
  const stage = hintStage(h);
  const q = h.question;
  const total = q.op === '+' ? q.a + q.b : q.a;
  const empty = stage === 'count' && !q.answer;
  const group = (n: number) => `<div class="tray ${n > 0 && n <= 3 ? 'small' : ''}">${n ? Array.from({length:n},berry).join('') : basket(false)}</div>`;
  const fruit = (i: number) => {
    const order = h.counted.indexOf(i) + 1;
    if (i >= total || h.removed.includes(i)) return `<span class="slot ${i < total ? 'taken' : ''}" aria-hidden="true"></span>`;
    const label = stage === 'remove' ? '拿走一颗草莓' : order ? `第${order}颗，再听一次` : '点一颗草莓';
    return `<button class="fruit ${order ? 'counted' : ''}" data-action="fruit" data-value="${i}"
        aria-label="${label}">${berry()}${order ? `<b aria-hidden="true">${order}</b>` : ''}</button>`;
  };
  const target = stage === 'remove' ?
    `<div class="target" aria-label="已拿走${h.removed.length}颗，需要拿走${q.b}颗">
      ${basket(!!h.removed.length)}<span aria-hidden="true">${h.removed.length} / ${q.b}</span>
      ${q.b <= 5 ? `<div class="${q.b <= 2 ? 'small-target' : ''}" aria-hidden="true">${Array.from({length:q.b},(_,i)=>
         i < h.removed.length ? berry() : '<i></i>').join('')}</div>` : ''}</div>` : '';
  const stageIcon = stage === 'remove' ? target : stage === 'combine' ?
    `<button class="join" data-action="combine">${icon('combine')}合一起</button>` :
    `<span class="cue">${icon('point')}${empty ? '还有吗' : '数一数'}</span>`;
  const frames = Array.from({length: Math.ceil(total/10)}, (_,f) =>
    `<div class="ten">${Array.from({length:10},(_,i) => fruit(f*10+i)).join('')}</div>`).join('');
  return `<section class="hint" aria-label="动手数一数">
    <div class="hint-tools">
      <button data-action="reset" aria-label="重新数">${icon('again')}</button>
      <button data-action="hint-read" aria-label="重听提示">${icon('wave')}</button>
      ${stageIcon}
      <button data-action="fold" aria-label="收起提示">${icon('cross')}</button>
    </div>
    <div class="hint-scroll">
      ${stage === 'combine' ? `<div class="groups">${group(q.a)}<span>+</span>${group(q.b)}</div>` :
        empty ? `<div class="empty" role="img" aria-label="空篮子">${basket(false)}<span>?</span></div>` :
        `<div class="frames ${total > 10 ? 'pair' : ''}">${frames}</div>`}
    </div>
  </section>`;
}

function keypad(values: number[], choices: boolean, locked: boolean, wrong: string) {
  const keys = choices ? values : [1,2,3,4,5,6,7,8,9,'delete',0];
  return `<section class="controls ${choices ? 'choices' : 'keypad'}" aria-label="作答区域">
    ${keys.map(n => {
      const erase = n === 'delete';
      const mistake = choices && wrong === String(n);
      const label = erase ? '删除一位' : choices ? '选'+n : n;
      return `<button class="key ${erase ? 'erase' : ''} ${mistake ? 'incorrect' : ''}"
        data-action="${choices ? 'choose' : 'key'}" data-value="${n}" aria-label="${label}" ${locked ? 'disabled' : ''}>
        <span>${erase ? icon('erase') : n}${mistake ? icon('cross') : ''}</span></button>`;
    }).join('')}
  </section>`;
}

export type Reaction = 'water' | 'bloom' | 'happy' | 'retry' | 'invite' | '';
export function quiz(p: Progress, reaction: Reaction) {
  const s = activeRound(p)!;
  const r = s.records[s.index];
  const q = r.question;
  const {entry, open, hint} = draftFor(p);
  const done = r.status === 'correct';
  const wrong = !done && r.status === 'retry' && !!entry && (s.settings.input === 'choices' || assessEntry(entry, q.answer) === 'wrong');
  const partial = entry && !wrong && !done;
  const help = !done && open && hint;
  const need = r.attempts >= 2 && !done && !r.helped;
  const mood: Mood = done ? (reaction === 'bloom' ? 'water' : 'happy') :
    help ? 'count' : need && wrong ? 'help' : wrong ? 'think' : 'read';
  const potIndex = Math.floor(originalIndex(p)/5);
  const finished = s.index + Number(done);
  const end = s.index === s.records.length-1;
  const read = `<button class="reader" data-action="read-question" aria-label="小兔再读一遍题目" ${done ? 'disabled' : ''}>
    ${rabbit(mood)}
    ${done ? sparkles() : `<span>${icon('wave')}</span>`}
  </button>`;
  const equation = `<div class="equation ${String(q.a).length+String(q.b).length > 2 ? 'long' : ''}" aria-hidden="true">
    <span data-part="0">${q.a}</span><span data-part="1" class="op">${q.op}</span>
    <span data-part="2">${q.b}</span><span data-part="3" class="op">=</span>
    <span ${!entry ? 'data-part="3"' : ''} class="answer ${done ? 'correct' : wrong ? 'incorrect' : ''}">
      ${done ? q.answer : entry || '?'}${partial ? '<i></i>' : ''}
      ${done || wrong ? `<b>${icon(done ? 'tick' : 'cross')}</b>` : ''}
    </span>
  </div>`;
  const actions = done ? `<button class="go next" data-action="next" ${reaction ? 'disabled' : ''}>
      ${icon(end ? 'flower' : 'next',end ? 'last' : '')}${end ? '小花园' : '下一题'}</button>` :
    `<button class="help ${need ? 'invite' : ''}" data-action="help">${basket()}帮帮我</button>`;
  const skipButton = '<button class="skip" data-action="skip" aria-label="跳过这道题">'+icon('skip')+'跳过</button>';
  return `<main class="scene quiz ${help ? 'helping' : ''} ${done ? 'success' : ''}" data-reaction="${reaction}">
    <header class="quiz-tools">
      <button class="round" data-action="pause" aria-label="暂停练习">${icon('pause')}</button>
      <div class="tracker">
        ${garden(p,potIndex,reaction === 'water' || reaction === 'bloom')}
        <span role="progressbar" aria-label="${s === p.session ? '练习' : '复习'}进度" aria-valuemin="0"
          aria-valuemax="${s.records.length}" aria-valuenow="${finished}">
          ${s.index+1} <small>/ ${s.records.length}</small>
        </span>
      </div>
      ${soundButton(p)}
    </header>
    <div class="playfield ${s.settings.input === 'choices' ? 'choice-mode' : ''}">
      <section class="problem">
        <h1 tabindex="-1" class="sr-only">第${s.index+1}题，${q.a}${q.op === '+' ? '加' : '减'}${q.b}等于多少？</h1>
        ${read}${equation}
        ${help ? hintPanel(help) : `<div class="actions">${actions}</div>`}
        ${done ? '' : skipButton}
      </section>
      ${keypad(r.options,s.settings.input === 'choices',done,wrong ? entry : '')}
    </div>
  </main>`;
}

export function pause(review: boolean) {
  return `<div class="pause-menu">
    ${rabbit('hello')}
    <button class="go" data-action="close" autofocus>${icon('play')}继续</button>
    <div><button class="round" data-action="home">${icon('home')}回家</button>
      <button class="round" data-action="parents">${icon('adults')}家长区</button></div>
    ${review ? '<button class="button secondary" data-action="end-review">结束复习，回花园</button>' : ''}
  </div>`;
}
