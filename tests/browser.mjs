// Use an isolated browser profile. Fixtures and the accelerated clock never enter the app.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { chromium, webkit } from 'playwright';
import { preview } from 'vite';
import { DEFAULT_SETTINGS, generate } from '../src/questions.ts';
import { createSession, next, submit } from '../src/session.ts';

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } });
const safariEngine = process.argv.includes('--webkit');
const browser = await (safariEngine ? webkit : chromium).launch();
const errors = [];
const out = safariEngine ? 'artifacts/webkit' : 'artifacts/ui';
mkdirSync(out, { recursive: true });
try {
  const url = server.resolvedUrls.local[0];
  const page = await browser.newPage({ hasTouch:true, viewport: { width:1024, height:600 } });
  page.setDefaultTimeout(4000);
  page.on('pageerror', err => errors.push(String(err)));
  page.on('response', res => { if(res.status() >= 400) errors.push(res.url()); });
  const $ = selector => page.locator(selector);
  const button = (action, n) => $(`[data-action="${action}"]${n == null ? '' : `[data-value="${n}"]`}`).first();
  const click = (action, n) => button(action,n).click();
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('math-garden-v1')));
  const label = () => $('.answer').innerText();
  const type = async n => { for (const digit of String(n)) await click('key',digit); };
  const plus = (a,b) => ({a,b,op:'+',answer:a+b});
  const minus = (a,b) => ({a,b,op:'−',answer:a-b});
  const screen = (width,height) => page.setViewportSize({width,height});

  async function example(q, { index=0, input='keypad', count=15, autoRead=false, autoNext=false } = {}) {
    const settings = {...DEFAULT_SETTINGS, level:'challenge', input, count};
    const session = createSession(settings,generate(settings).questions);
    for(let i=0;i<index;i++) {
      submit(session,session.records[i].question.answer);
      next(session);
    }
    session.records[index].question = q;
    if (input==='choices' && !q.answer) session.records[index].options = [2,0,1];
    await page.evaluate(d => localStorage.setItem('math-garden-v1', JSON.stringify(d)), {settings,autoRead,autoNext,session});
    await page.reload();
    await click('resume');
    await page.evaluate(() => document.fonts.ready);
  }

  await page.goto(url);
  assert.equal(await $('.home .go').count(),1);
  assert.equal(await $('input').count(),0);
  await click('start');
  assert.deepEqual((await saved()).settings, DEFAULT_SETTINGS);
  await $('.speaking').first().waitFor();
  await click('sound');
  assert.equal(await $('.speaking').count(),0);
  await click('sound');
  assert.equal(await $('.speaking').count(),0);
  await click('read-question');
  await $('.speaking').first().waitFor();
  await click('pause');
  await $('dialog [data-action=parents]').click();
  await $('input[name=count][value="20"]').check();
  await $('.parent-dialog .dialog-close').click();
  await click('home');
  await click('resume');
  assert.equal((await saved()).session.records.length,15);
  assert.equal((await saved()).settings.count,20);
  console.log('T01, T10: defaults, one-tap entry, voice, mute, parent preferences');

  for(const [width,height] of [[1024,600],[390,844],[320,568],[667,375],[800,600],[1024,768],[1180,820]]) {
    await screen(width,height);
    const folder = `${out}/${width}x${height}`;
    mkdirSync(folder,{recursive:true});
    async function shot(name) {
      const issues = await page.evaluate(() => {
        const issues = [];
        if(document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) issues.push('page overflow');
        for(const el of document.querySelectorAll('button:not(:disabled)')) {
          const r = el.getBoundingClientRect();
          if(r.left<-.5 || r.right>innerWidth+.5 || (!el.closest('.hint-scroll') && (r.top<-.5 || r.bottom>innerHeight+.5))) issues.push('offscreen '+el.dataset.action);
          if(r.width<43.9 || r.height<43.9 || (el.classList.contains('key') && r.height<51.9)) issues.push('small '+el.dataset.action);
          if(!el.closest('.hint-scroll') && !el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))) issues.push('blocked '+el.dataset.action);
        }
        return issues;
      });
      await page.screenshot({path:`${folder}/${name}.png`});
      assert.deepEqual(issues,[],folder+'/'+name+': '+issues);
    }
    await example(plus(3,5),{index:2,autoRead:true});
    await $('.speaking').first().waitFor();
    await shot('D2');
    await type(8);
    assert.equal(await $('.speaking').count(),0);
    await button('next').waitFor();
    await shot('D3');
    await page.evaluate(() => localStorage.removeItem('math-garden-v1'));
    await page.reload();
    await shot('D1');
    await example(minus(4,4),{index:5});
    await type(7);
    await page.waitForTimeout(310);
    await shot('D4');
    await type(9);
    assert.equal((await saved()).session.records[5].helped,false);
    await click('help');
    for(let i=0;i<4;i++) await click('fruit',i);
    await $('.empty').waitFor();
    await shot('empty');
    await type(0);
    assert.equal(await $('.incorrect,.hint').count(),0);
    assert.equal(await label(),'0');
    await example(minus(5,2),{index:7});
    await click('help');
    await click('fruit',1);
    await page.waitForTimeout(320);
    await shot('D5');
    await example(minus(20,20),{index:11,count:20});
    await click('help');
    await shot('full');
    const overflow = await $('.hint-scroll').evaluate(e => e.scrollHeight - e.clientHeight);
    if(height>=600) assert.equal(overflow,0);
    await button('fruit',19).scrollIntoViewIfNeeded();
    await button('fruit',19).tap();
    assert.deepEqual((await saved()).draft.hint.removed,[19]);
    await button('fruit',18).focus();
    await page.keyboard.press('Enter');
    assert.equal(await $('.fruit:focus').getAttribute('data-value'),'17');
    assert.ok(await $('.fruit:focus').evaluate(e => {
      const tray = e.closest('.hint-scroll').getBoundingClientRect();
      const r = e.getBoundingClientRect();
      return r.top >= tray.top-1 && r.bottom <= tray.bottom+1;
    }));
    await example(plus(8,5));
    await type(1);
    await shot('part');
    await example(plus(3,2),{input:'choices',index:4});
    await click('help');
    await shot('choices');
    await example(plus(3,5),{index:14});
    await click('skip');
    await shot('D6');
    console.log(width,height,'D1–D6 and edge cases, full tray scroll range',overflow);
  }

  await screen(1024,600);
  await example(plus(8,5),{autoNext:true});
  await page.keyboard.press('1');
  await click('read-question');
  await $('.speaking').first().waitFor();
  assert.equal(await $('.answer[data-part]').count(),0);
  assert.equal(await $('[data-part="3"]').innerText(),'=');
  await page.waitForTimeout(1600);
  assert.equal((await saved()).session.records[0].attempts,0);
  await page.keyboard.press('Backspace');
  assert.equal(await label(),'?');
  await type(1);
  await click('help');
  await click('combine');
  for (const i of [4,2,4]) await click('fruit',i);
  await click('fold');
  await click('help');
  await click('pause');
  await page.keyboard.press('Escape');
  await screen(390,844);
  await click('sound');
  await page.reload();
  await click('resume');
  assert.deepEqual((await saved()).draft.hint.counted,[4,2]);
  assert.equal((await saved()).draft.entry,'1');
  assert.equal(await $('.counted').count(),2);
  await click('reset');
  assert.equal(await $('.counted').count(),0);
  await type(3);
  await click('pause');
  await page.waitForTimeout(1700);
  await $('.pause-menu .go').click();
  assert.equal((await saved()).session.index,0);
  await page.reload();
  await click('resume');
  await page.keyboard.press('Enter');
  assert.equal((await saved()).session.index,1);
  assert.equal(await label(),'?');
  assert.equal(await $('.hint').count(),0);
  await example(minus(4,4),{input:'choices'});
  for(const n of [1,2,1]) await click('choose',n);
  assert.equal(await $('.key.incorrect').count(),1);
  await click('help');
  await click('fold');
  await click('choose',0);
  assert.equal(await $('.incorrect').count(),0);
  assert.deepEqual((await saved()).session.records[0].options,[2,0,1]);
  await example(minus(5,2));
  await click('help');
  await click('fruit',3);
  await click('fruit',0);
  await click('fruit',2);
  await type(9);
  assert.deepEqual((await saved()).draft.hint.removed,[3,0]);
  assert.deepEqual((await saved()).draft.hint.counted,[2]);
  await type(3);
  assert.equal(await $('.incorrect,.hint').count(),0);
  await example(minus(20,0));
  await click('help');
  assert.equal(await $('.target').count(),0);
  await type(20);
  assert.equal(await $('.answer.correct').count(),1);
  await example(plus(0,0));
  await click('help');
  await click('combine');
  await $('.empty').waitFor();
  assert.equal(await label(),'?');
  await type(0);
  await example(plus(6,5),{autoNext:true,autoRead:true});
  await type(11);
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('math-garden-v1')).session.index===1);
  assert.equal(await label(),'?');
  assert.equal((await saved()).session.records[0].attempts,1);
  console.log('T02–T09: partial digits, repeated digit, retry, choice, help, pause, rotation, restore and real auto-advance');

  // Accelerate long rounds after checking real timers and audio above.
  await page.clock.install();
  await page.emulateMedia({reducedMotion:'reduce'});
  await screen(1024,600);
  await example(plus(3,5),{autoNext:true});
  await click('sound');
  await type(8);
  await page.clock.fastForward(940);
  await page.keyboard.press('Enter');
  await page.clock.runFor(2100);
  assert.equal((await saved()).session.index,1);
  assert.equal(await label(),'?');
  const item = (await saved()).session.records[1].question;
  await type(item.answer);
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
    delete document.hidden;
  });
  await page.clock.runFor(3000);
  assert.equal((await saved()).session.index,1);
  assert.ok(await button('next').isEnabled());
  await example(plus(3,5),{autoNext:true});
  await click('sound');
  for(const [i,r] of (await saved()).session.records.entries()){
    if(i===1) await type(9 === r.question.answer ? 8 : 9);
    if(i===6) { await click('help'); await click('fold'); }
    if(i===11) await click('skip');
    else { await type(r.question.answer); await page.clock.runFor(2400); }
  }
  const original=(await saved()).session;
  assert.ok(original.completed);
  await click('parents');
  assert.deepEqual(await $('.parent-records dd').allTextContents(),['13','1','1']);
  assert.match(await $('.parent-records').innerText(),/首次答对 13 题/);
  await click('print-current');
  async function pdf(name, rows) {
    assert.deepEqual(await $('#paper-preview .paper:first-child li span').allTextContents(),
      rows.map(({question:q})=>q.a+' '+q.op+' '+q.b+' ='));
    assert.equal(await $('#include-answers').isChecked(),false);
    await $('#print-name').fill('小兔练习纸');
    for (const count of [1,2]) {
      if(count===2) {
        await $('#include-answers').check();
        assert.deepEqual(await $('.answer-paper li b').allTextContents(),rows.map(r=>String(r.question.answer)));
      }
      if (safariEngine) continue; // page.pdf is Chromium only.
      const bytes=await page.pdf({path:`${out}/${name}-${count}.pdf`,preferCSSPageSize:true});
      assert.equal(bytes.toString('latin1').match(/\/Type\s*\/Page\b/g).length,count);
    }
    await click('print-back');
    assert.ok(!JSON.stringify(await saved()).includes('小兔练习纸'));
  }
  await pdf('original',original.records);
  await click('review');
  for (let i=0;i<3;i++){
    const review=(await saved()).reviews[0];
    assert.deepEqual(review.indices,[11,1,6]);
    await type(review.session.records[i].question.answer);
    assert.equal(await $('.blossom').count(),3);
    assert.equal(await $('.watered').count(),Number(i===0));
    await page.clock.runFor(2400);
  }
  assert.deepEqual((await saved()).session,original);
  assert.equal(await button('review').count(),0);
  await example(plus(3,5),{count:20,input:'choices',autoNext:true});
  await click('sound');
  for (const r of (await saved()).session.records) {
    await click('choose',r.question.answer);
    await page.clock.runFor(2400);
  }
  assert.equal(await $('.blossom').count(),4);
  await click('parents'); await click('print-current');
  await pdf('twenty',(await saved()).session.records);
  await example(plus(3,5),{index:14});
  await click('skip'); await click('parents'); await click('print-review');
  await pdf('review',[(await saved()).session.records[14]]);
  await click('review');
  await type(8);
  await page.clock.runFor(4000);
  assert.equal(await $('.quiz').count(),1);
  await click('next');
  assert.equal(await $('.results .blossom').count(),3);
  await click('again');
  for(let i=0;i<15;i++) await click('skip');
  assert.equal(await $('.blossom,.celebrate').count(),0);
  assert.equal((await saved()).session.completed,true);
  assert.equal(await $('button:not([aria-label]):empty').count(),0);
  console.log('T05–T06, T11, T13: manual/auto race, simulated hidden page, 15+3, 20 choices, 1 review, skipped round and print preview');

  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked')}}));
  await page.reload();
  await click('parents');
  await $('.parent-warning').waitFor();
  await $('.parent-dialog .dialog-close').click();
  await button('start').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Enter');
  assert.equal(await $('dialog[open]').count(),0);
  await page.keyboard.press('9');
  await $('.answer.correct,.answer.incorrect').first().waitFor();
  assert.deepEqual(errors,[]);
  console.log('T12, T14: blocked storage, keyboard and reduced motion. Hardware and screen readers require separate validation.');
} finally {
  await browser.close();
  server.httpServer.close();
}
