import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { voiceClipsFor } from '../src/voice.ts';
import { pool } from '../src/questions.ts';

const directory = new URL('../public/audio/gemini/', import.meta.url);
const phrases = {
  '真棒！': 'correct', '再试试。': 'retry', '小花园长大啦！': 'celebrate',
  '一起玩吧！': 'welcome', '一起数数吧！': 'invite', '你做到了！': 'succeeded',
  '数得真好！': 'well-counted', '小花开啦！': 'bloom', '下次再玩吧！': 'bye',
  '看看篮子，还有吗？': 'hint-empty-v2', '把两篮草莓合在一起，再点一点，数一数。': 'hint-combine',
  '点一点，数一数。': 'hint-count-v2', '先拿走两颗草莓。': 'take-two', '拿走两颗': 'taken-two',
};
const manifest = JSON.parse(readFileSync(new URL('manifest.json', directory), 'utf8'));

test('every legal question and counting instruction resolves to reusable Gemini clips', () => {
  for (const q of pool('challenge')) {
    const clips = voiceClipsFor(`${q.a}${q.op === '+' ? '加' : '减'}${q.b}等于多少？`);
    assert.deepEqual(clips, [`number-${q.a}`, q.op === '+' ? 'plus' : 'minus', `number-${q.b}`, 'question']);
    assert.equal(clips.length, 4); // Reads a question, never its result.
  }
  for (let n = 0; n <= 20; n++) {
    assert.deepEqual(voiceClipsFor(String(n)), [`number-${n}`]);
    assert.deepEqual(voiceClipsFor(`先拿走${n}颗草莓。`), n === 2 ? ['take-two'] : ['take-first', `number-${n}`, 'strawberries']);
    assert.deepEqual(voiceClipsFor(`拿走${n}颗`), n === 2 ? ['taken-two'] : ['taken', `number-${n}`, 'pieces']);
  }
  assert.deepEqual(voiceClipsFor('21'), []);
  assert.deepEqual(voiceClipsFor('99加99等于多少？'), []);
});

test('every fixed phrase maps back to the same recorded text and the new hint scripts', () => {
  for (const [text, clip] of Object.entries(phrases)) {
    assert.deepEqual(voiceClipsFor(text.replace('两颗', '2颗')), [clip]);
    assert.equal(manifest.clips[clip].text, text);
  }
  assert.ok(!JSON.stringify(manifest).includes('回去填答案'));
});

test('published Gemini catalog contains all required audible WAVs and no extra recordings', () => {
  assert.equal(manifest.model, 'gemini-3.8-flash-tts');
  assert.equal(manifest.voice, 'Sulafat');
  const needed = new Set(['plus', 'minus', 'question', 'take-first', 'taken', 'pieces', 'strawberries', ...Object.values(phrases)]);
  for (let n = 0; n <= 20; n++) needed.add(`number-${n}`);
  assert.deepEqual(new Set(Object.keys(manifest.clips)), needed);
  assert.deepEqual(readdirSync(directory).filter(n => n.endsWith('.wav')).sort(), [...needed].map(name => `${name}.wav`).sort());
  for (const name of needed) {
    const item = manifest.clips[name];
    assert.equal(item.file, `${name}.wav`);
    const wav = readFileSync(new URL(item.file, directory));
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF', name);
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE', name);
    assert.equal(wav.readUInt16LE(22), 1, name);
    assert.equal(wav.readUInt32LE(24), 24000, name);
    assert.equal(wav.readUInt16LE(34), 16, name);
    const seconds = (wav.length - 44) / wav.readUInt32LE(28);
    assert.ok(seconds > .1 && seconds < 15, `${name}: ${seconds}s`);
    // Reserve the opening chime and time before the next automatic question.
    if (['correct', 'succeeded', 'well-counted'].includes(name)) assert.ok(seconds <= 1.2, name);
    if (name === 'bloom') assert.ok(seconds <= 1.9, name);
    let peak = 0;
    for (let i = 44; i + 1 < wav.length; i += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(i)));
    assert.ok(peak > 1000, `${name} is silent`);
  }
});
