import './parents.css';
import { icon } from './art.ts';
import { activeRound, pending, type Progress } from './progress.ts';
import { generate, LEVELS, type Question, type Settings } from './questions.ts';
import { summary, type Session } from './session.ts';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]!);
}

const operation = { mixed: '加减混合', add: '加法', subtract: '减法' };

function settingsPanel(p: Progress) {
  function option(key: keyof Settings, value: string | number, label: string) {
    return `<label><input type="radio" name="${key}" value="${value}" ${p.settings[key] === value ? 'checked' : ''}>
      <span>${label}</span></label>`;
  }
  function toggle(key: 'sound' | 'autoRead' | 'autoNext', label: string) {
    return `<label><input type="checkbox" name="${key}" ${p[key] ? 'checked' : ''}>${label}</label>`;
  }
  return `<fieldset class="parent-toggles"><legend>声音和节奏</legend>
      ${toggle('sound', '开启声音')}${toggle('autoRead', '自动读题')}${toggle('autoNext', '自动下一题')}
    </fieldset>
    <p>关闭声音会同时关闭朗读和音效。自动读题从下一题开始，自动翻题从下次答对开始。</p>
    <fieldset><legend>下一轮难度</legend>
      <div class="parent-options parent-levels">${LEVELS.map(level => option('level', level.id,
        `${icon(level.icon)}<strong>${level.name}</strong><small>${level.description}</small>`)).join('')}
      </div>
    </fieldset>
    <div class="parent-setup">
      <fieldset><legend>练什么</legend><div class="parent-options">
        ${Object.entries(operation).map(([id, label]) => option('operation', id, label)).join('')}
      </div></fieldset>
      <fieldset><legend>题量</legend><div class="parent-options">
        ${option('count', 15, '15 题')}${option('count', 20, '20 题')}
      </div></fieldset>
      <fieldset><legend>怎么答</legend><div class="parent-options">
        ${option('input', 'keypad', '数字键盘')}${option('input', 'choices', '选一选')}
      </div></fieldset>
    </div>
    <p>难度、运算、题量和答题方式只用于新练习和新卷。</p>`;
}

function records(round: Session, title: string, indices?: number[]) {
  const stats = summary(round);
  const { level, operation: op, input } = round.settings;
  const description = LEVELS.find(l => l.id === level)!.description;
  const number = (name: string, count: number) => `<div><dt>${name}</dt><dd>${count}</dd></div>`;
  return `<section class="parent-records">
    <h3>${title}<small>已完成 ${stats.solved + stats.skipped} / ${round.records.length} 题</small></h3>
    ${!indices ? `<p>${description} · ${operation[op]} · ${input === 'keypad' ? '数字键盘' : '选一选'}</p>` : ''}
    <dl>${number('独立完成', stats.independent)}${number('借助提示完成', stats.withHelp)}${number('跳过', stats.skipped)}</dl>
    <p>首次答对 ${stats.firstCorrect} 题　重试 ${stats.retried} 题　打开提示 ${stats.helped} 题</p>
    ${round.notice ? `<p>${escapeHtml(round.notice)}</p>` : ''}
    <details>
      <summary>查看${indices ? '复习' : '原轮'}作答明细与答案</summary>
      <ol>${round.records.map((record, index) => {
        const q = record.question;
        const result = record.status === 'correct' ? (record.helped ? '辅助完成' : '独立完成')
          : record.status === 'skipped' ? '跳过' : '未完成';
        const first = record.firstAnswer === null ? '未提交' : `首次填 ${record.firstAnswer}，共 ${record.attempts} 次`;
        return `<li><div><b>${index + 1}.　${q.a} ${q.op} ${q.b} = ${q.answer}</b>
          ${indices ? `<small>原卷第 ${indices[index] + 1} 题</small>` : ''}</div>
          <span>${result} · ${first}${record.helped ? ' · 看过提示' : ''}</span></li>`;
      }).join('')}</ol>
    </details>
  </section>`;
}

// Keep an in-progress review fixed, even if several of its questions are now solved.
function reviewSheet(p: Progress) {
  const last = p.reviews.at(-1);
  if (last && activeRound(p) === last.session) return { label: '本次复习', indices: last.indices };
  const remaining = pending(p);
  if (remaining.length) return { label: '待复习题', indices: remaining };
  if (last) return { label: '最近一次复习', indices: last.indices };
  return null;
}

export function parentContent(p: Progress, storageUnavailable: boolean) {
  const round = p.session;
  const review = round?.completed && reviewSheet(p);
  const todo = round?.completed ? pending(p).map(index => index + 1) : [];
  const finished = activeRound(p)?.completed;
  const warning = '这个浏览器暂时不能保存进度。仍可练习和打印，刷新后可能无法继续。';
  return `<div class="parent-content">
    <h2>家长区</h2>
    ${storageUnavailable ? `<p class="parent-warning" role="alert">${warning}</p>` : ''}
    ${settingsPanel(p)}
    <div class="parent-actions">
      <button class="button primary" data-action="close">完成</button>
      <button class="button secondary" data-action="new-round">开始新一轮</button>
      ${finished ? '<button class="button secondary" data-action="garden">查看花园</button>' : ''}
    </div>
    <section>
      <h3>${icon('print')} 练习纸</h3>
      <div class="parent-actions">
        <button class="button secondary" data-action="print-new">按设置出新卷</button>
        ${round ? '<button class="button secondary" data-action="print-current">打印本轮</button>' : ''}
        ${review ? `<button class="button secondary" data-action="print-review">打印${review.label} · ${review.indices.length} 题</button>` : ''}
      </div>
      <p>在预览中填写姓名、选择是否附答案。姓名只用于本次打印。</p>
    </section>
    ${round ? records(round, '原轮记录') : ''}
    ${round?.completed ? `<p>${todo.length
      ? `待复习 ${todo.length} 题，按原卷第 ${todo.join('、')} 题的顺序练习。先补跳过的题，再练首次答错或看过提示的题。`
      : '没有待复习的题目。'}</p>` : ''}
    ${p.reviews.map(({ session, indices, exited }, i) => records(session,
      `复习记录 ${i + 1}${exited ? ' · 已退出' : session.completed ? '' : ' · 进行中'}`, indices)).join('')}
    ${round ? `<p>独立完成包括自己重试后答对。首次答对、重试和打开提示分别统计，可以重叠。重试指同一题提交过多次。复习不改变原轮成绩。</p>` : ''}
    <p>${storageUnavailable ? '' : '设置和记录只保存在本浏览器。'}开始新一轮会替换原轮和复习记录。</p>
    ${round ? '<div class="parent-actions"><button class="button secondary" data-action="close">返回</button></div>' : ''}
  </div>`;
}

type Source = 'new' | 'current' | 'review';
interface Worksheet {
  settings: Settings;
  questions: Question[];
  notice: string;
  label: string;
  date: string;
  source: Source;
}

function makeSheet(p: Progress, source: Source): Worksheet {
  const date = new Intl.DateTimeFormat('zh-CN').format(new Date());
  const round = p.session;
  if (round && source !== 'new') {
    const review = source === 'review' && reviewSheet(p);
    const rows = review ? review.indices.map(i => round.records[i]) : round.records;
    return {
      source, date, label: review ? review.label : '本轮练习', settings: { ...round.settings },
      questions: rows.map(row => row.question), notice: review ? '' : round.notice,
    };
  }
  const settings = { ...p.settings };
  return { source: 'new', date, label: '新练习卷', settings, ...generate(settings) };
}

// Kept outside progress so names and answers never enter a child's saved session.
export class PrintPreview {
  private sheet?: Worksheet;
  private name = '';
  private answers = false;

  open(p: Progress, source: Source) {
    this.name = '';
    this.answers = false;
    this.sheet = makeSheet(p, source);
  }

  regenerate() {
    if (this.sheet?.source === 'new') Object.assign(this.sheet, generate(this.sheet.settings));
  }

  private paper(sheet: Worksheet, answers: boolean) {
    const { questions, settings, date, label } = sheet;
    const level = LEVELS.find(l => l.id === settings.level)!;
    return `<section class="paper ${answers ? 'answer-paper' : ''}" aria-label="${answers ? '练习答案页' : '练习题目页'}">
      <div class="paper-header"><h2>数学小花园 · ${answers ? '答案' : label}</h2>${icon('flower')}</div>
      <div class="paper-info"><span>姓名　${escapeHtml(this.name) || '____________'}</span><span>日期　${date}</span></div>
      <p class="paper-meta">${level.description}　${operation[settings.operation]}　${questions.length} 题</p>
      <ol class="paper-questions">${questions.map((q, index) =>
        `<li><small>${index + 1}.</small><span>${q.a} ${q.op} ${q.b} =</span><b>${answers ? q.answer : ''}</b></li>`
      ).join('')}</ol>
      <div class="paper-footer"><span>数学小花园 · ${label}</span><span>${answers ? '答案页' : '练习页'}</span></div>
    </section>`;
  }

  private pages(sheet: Worksheet) {
    return this.paper(sheet, false) + (this.answers ? this.paper(sheet, true) : '');
  }

  render() {
    const sheet = this.sheet!;
    return `<main class="print-main">
      <button class="print-back" data-action="print-back">${icon('back')}返回</button>
      <div class="print-toolbar">
        <h1>${sheet.label} · ${sheet.questions.length} 题</h1>
        <div class="print-actions">
          ${sheet.source === 'new' ? '<button class="button secondary" data-action="regenerate">换一套题</button>' : ''}
          <button class="button primary" data-action="print">${icon('print')}打印 / 保存 PDF</button>
        </div>
      </div>
      <div class="print-settings">
        <label>姓名（选填）<input id="print-name" autocomplete="off" maxlength="20" placeholder="小朋友的名字" value="${escapeHtml(this.name)}"></label>
        <label><input type="checkbox" id="include-answers" ${this.answers ? 'checked' : ''}>附上单独的答案页</label>
      </div>
      ${sheet.notice ? `<p>${escapeHtml(sheet.notice)}</p>` : ''}
      <p>打印和预览使用同一套题。请选择 A4 竖向、100% 缩放，关闭浏览器页眉和页脚。</p>
      <div id="paper-preview">${this.pages(sheet)}</div>
    </main>`;
  }

  input(target: HTMLInputElement) {
    if (!this.sheet) return;
    if (target.id === 'print-name') this.name = target.value;
    else if (target.id === 'include-answers') this.answers = target.checked;
    else return;
    document.querySelector('#paper-preview')!.innerHTML = this.pages(this.sheet);
  }

  sync(p: Progress) {
    // Browser-menu printing can start without visiting the preview first.
    const source = !p.session ? 'new' : activeRound(p) === p.session ? 'current' : 'review';
    const sheet = this.sheet ?? makeSheet(p, source);
    document.querySelector('#print-root')!.innerHTML = this.pages(sheet);
  }
}
