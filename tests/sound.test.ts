import test from 'node:test';
import assert from 'node:assert/strict';
import { speak, stopSpeech } from '../src/sound.ts';

test('new counting, mute and navigation cancel pending narration; a question schedules in order', async () => {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  const events: string[] = [];
  const requests = new Map<string, (response: unknown) => void>();
  const nodes: { start: number; stopped: boolean }[] = [];
  class FakeAudio {
    state = 'suspended'; currentTime = 10; destination = {};
    resume() { events.push('resume'); this.state = 'running'; return Promise.resolve(); }
    decodeAudioData() { return Promise.resolve({duration:.4}); }
    createBufferSource() {
      const node = {start:0, stopped:false};
      return {buffer:null, onended:null, connect(){},disconnect(){},
        start(at:number){node.start=at;nodes.push(node);},stop(){node.stopped=true;}};
    }
  }
  Object.assign(globalThis, {window:{AudioContext:FakeAudio},fetch:(url:string)=>{
    events.push(`fetch:${url}`);
    return new Promise(resolve=>requests.set(url,resolve));
  }});
  const flush = () => new Promise(resolve=>setImmediate(resolve));
  const finish = (clip:string) => requests.get(`./audio/gemini/${clip}.wav`)!({ok:true,arrayBuffer:()=>Promise.resolve(new ArrayBuffer(4))});
  try {
    speak('1'); speak('2');
    assert.equal(events[0], 'resume');
    finish('number-1'); await flush(); assert.equal(nodes.length,0);
    finish('number-2'); await flush(); assert.equal(nodes.length,1);
    stopSpeech(); assert.ok(nodes[0].stopped);
    speak('3'); stopSpeech(); finish('number-3'); await flush(); assert.equal(nodes.length,1);
    speak('4加5等于多少？');
    for(const clip of ['number-4','plus','number-5','question']) finish(clip);
    await flush(); assert.equal(nodes.length,5);
    assert.ok(nodes.slice(1).every((n,i,all)=>i===0||n.start>all[i-1].start));
    stopSpeech(); assert.ok(nodes.every(n=>n.stopped));
    speak('6'); requests.get('./audio/gemini/number-6.wav')!({ok:false}); await flush();
    const before=events.length; speak('6'); assert.equal(events.length,before+1);
    finish('number-6'); await flush();
  } finally {
    stopSpeech(); Object.assign(globalThis,{window:previousWindow,fetch:previousFetch});
  }
});

const flush = () => new Promise(resolve => setImmediate(resolve));

async function playback(t: test.TestContext) {
  const sound: typeof import('../src/sound.ts') = await import(`../src/sound.ts?${encodeURIComponent(t.name)}`);
  let elapsed = 0;
  const queue = new Map<number, FrameRequestCallback>();
  let frameId = 0;
  const nodes: FakeSource[] = [];
  class FakeSource {
    kind: string;
    frequency = {};
    disconnected = false;
    startAt = 0;
    stopAt: number | null = null;
    onended?: () => void;
    constructor(kind: string) { this.kind = kind; }
    start(at: number) { this.startAt = at; nodes.push(this); }
    stop(at = 0) { this.stopAt = at; }
    connect() {}
    disconnect() { this.disconnected = true; }
  }
  const active = {
    state: 'running',
    currentTime: 8,
    destination: {},
    resume() { this.state = 'running'; return Promise.resolve(); },
    createBufferSource: () => new FakeSource('voice'),
    createOscillator: () => new FakeSource('tone'),
    createGain: () => ({
      connect() {}, disconnect() {},
      gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
    }),
    decodeAudioData: (duration: number) => Promise.resolve({ duration }),
  };
  const durations = new Map([['number-4', .71], ['plus', .51], ['number-6', .56], ['question', 1.48]]);
  const mocks = {
    window: {AudioContext: function () { return active; }},
    requestAnimationFrame: (cb: FrameRequestCallback) => { queue.set(++frameId, cb); return frameId; },
    cancelAnimationFrame: (id: number) => { queue.delete(id); },
    fetch: (url: string) => Promise.resolve({
      ok: true,
      arrayBuffer: () => Promise.resolve(durations.get(url.split('/').at(-1)!.slice(0, -4)) ?? .8),
    }),
  };
  t.mock.method(performance, 'now', () => elapsed);
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  Object.assign(globalThis, mocks);
  t.after(() => {
    sound.stopSpeech();
    for (const name of Object.keys(mocks)) {
      if (previous[name]) Object.defineProperty(globalThis, name, previous[name]);
      else Reflect.deleteProperty(globalThis, name);
    }
  });
  function tick(time: number) {
    active.currentTime = time;
    const frames = [...queue.values()];
    queue.clear();
    frames.forEach(callback => callback(time * 1000));
  }
  return { sound, active, nodes, tick, queue, setElapsed: (ms: number) => { elapsed = ms; } };
}

test('segment highlight follows actual clip starts, ends and interruptions, never a stale onended', async t => {
  const { sound, nodes, tick, queue } = await playback(t);
  const seen: (number | null)[] = [];
  const options = { onSegment: (i: number | null) => seen.push(i) };
  sound.speak('4加6等于多少？', options);
  await flush();
  tick(8);
  assert.deepEqual(seen, []);
  tick(8.04);
  tick(8.5);
  tick(8.78);
  tick(9.32);
  tick(9.94);
  assert.deepEqual(seen, [0, 1, 2, 3]);
  sound.speak('1', options);
  assert.deepEqual(seen, [0, 1, 2, 3, null]);
  await flush();
  tick(10);
  assert.equal(seen.at(-1), 0);
  nodes[3].onended!();
  assert.equal(seen.at(-1), 0);
  nodes[4].onended!();
  assert.equal(seen.at(-1), null);
  assert.equal(queue.size, 0);
});

test('feedback chime and speech do not overlap and both stop on mute', async t => {
  const { sound, nodes } = await playback(t);
  sound.playFeedback(true, '真棒！', 1500);
  await flush();
  assert.deepEqual(nodes.map(n => n.kind), ['tone', 'tone', 'tone', 'voice']);
  assert.ok(nodes[3].startAt > nodes[2].stopAt!);
  sound.stopSpeech();
  assert.ok(nodes.every(n => n.stopAt === 0 && n.disconnected));
  sound.playTap();
  await flush();
  assert.equal(nodes.length, 5);
  sound.playFeedback(false, '再试试。');
  assert.equal(nodes[4].stopAt, 0);
  await flush();
  assert.deepEqual(nodes.slice(5).map(n => n.kind), ['tone', 'tone', 'voice']);
});

test('no voice if the remaining time, after network or initial delay, would truncate a clip', async t => {
  const { sound, nodes, setElapsed } = await playback(t);
  sound.playFeedback(true, '真棒！', 1500);
  setElapsed(900);
  await flush();
  assert.deepEqual(nodes.map(n => n.kind), ['tone', 'tone', 'tone']);
  sound.speak('1', { delayMs: 400, deadlineMs: 1000 });
  await flush();
  assert.equal(nodes.length, 3);
  sound.speak('1', { delayMs: 400, deadlineMs: 1500 });
  await flush();
  assert.equal(nodes.length, 4);
  assert.equal(nodes[3].startAt, 8.4);
});

test('stopping before audio resume prevents both late cues and late narration', async t => {
  const { sound, active, nodes } = await playback(t);
  let unlock!: () => void;
  active.state = 'suspended';
  active.resume = () => new Promise(resolve => { unlock = resolve; });
  sound.playFeedback(true, '真棒！');
  sound.stopSpeech();
  active.state = 'running';
  unlock();
  await flush();
  assert.deepEqual(nodes, []);
});

test('unavailable audio never blocks the game or schedules highlights', async t => {
  const { sound, queue } = await playback(t);
  Object.assign(globalThis, { window: {} });
  sound.prepareAudio();
  sound.speak('4加6等于多少？', { onSegment() { assert.fail(); } });
  sound.playFeedback(true);
  sound.playTap();
  await flush();
  assert.equal(queue.size, 0);
});
