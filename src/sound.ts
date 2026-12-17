import { voiceClipsFor } from './voice.ts';

interface SpeechOptions {
  onSegment?: (index: number | null) => void;
  /** Earliest start and latest finish, both relative to the user's action. */
  delayMs?: number;
  deadlineMs?: number;
}

let context: AudioContext | undefined;
const buffers = new Map<string, Promise<AudioBuffer>>();
const sources = new Set<AudioScheduledSourceNode>();
let request = 0;
let clearHighlight: (() => void) | undefined;

// Resume inside the user gesture, before any network round trips on mobile.
function unlock() {
  const Audio = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Audio) return;
  context ??= new Audio();
  return { active: context, ready: context.state === 'running' ? Promise.resolve() : context.resume() };
}

export function prepareAudio(): void {
  try { void unlock()?.ready.catch(() => {}); } catch { /* Silent mode still works. */ }
}

export function stopSpeech(): void {
  request++;
  clearHighlight?.();
  for (const source of sources) {
    try { source.stop(); } catch { /* Already ended. */ }
    source.disconnect();
  }
  sources.clear();
}

function decode(active: AudioContext, clip: string): Promise<AudioBuffer> {
  let buffer = buffers.get(clip);
  if (!buffer) {
    buffer = fetch(`${import.meta.env?.BASE_URL || './'}audio/gemini/${clip}.wav`)
      .then(response => {
        if (!response.ok) throw new Error('Voice clip unavailable');
        return response.arrayBuffer();
      })
      .then(data => active.decodeAudioData(data))
      .catch(error => { buffers.delete(clip); throw error; });
    buffers.set(clip, buffer);
  }
  return buffer;
}

// The audio clock accounts for variable segment lengths and suspended playback.
function highlight(active: AudioContext, segments: { start: number; end: number }[], notify: NonNullable<SpeechOptions['onSegment']>) {
  let previous: number | null = null;
  let frame: number;
  const update = () => {
    const now = active.currentTime;
    const index = segments.findIndex(segment => now >= segment.start && now < segment.end);
    const current = index < 0 ? null : index;
    if (current !== previous) {
      previous = current;
      notify(current);
    }
    frame = requestAnimationFrame(update);
  };
  clearHighlight = () => {
    cancelAnimationFrame(frame);
    clearHighlight = undefined;
    if (previous !== null) notify(null);
  };
  frame = requestAnimationFrame(update);
}

function tones(active: AudioContext, notes: number[]): number {
  const start = active.currentTime;
  const duration = notes.length === 1 ? .075 : .1;
  let end = start;
  notes.forEach((frequency, index) => {
    const at = start + index * .075;
    const oscillator = active.createOscillator();
    const volume = active.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(.075, at + .012);
    volume.gain.exponentialRampToValueAtTime(.001, at + duration);
    oscillator.connect(volume);
    volume.connect(active.destination);
    sources.add(oscillator);
    oscillator.onended = () => {
      sources.delete(oscillator);
      oscillator.disconnect();
      volume.disconnect();
    };
    end = at + duration;
    oscillator.start(at);
    oscillator.stop(end);
  });
  return end;
}

// A tap, feedback or spoken instruction supersedes the entire previous action.
async function play(text: string, options: SpeechOptions, notes: number[] = []) {
  stopSpeech();
  const id = request;
  const elapsedFrom = performance.now();
  const remaining = () => (options.deadlineMs ?? Infinity) - (performance.now() - elapsedFrom);
  try {
    const clips = voiceClipsFor(text);
    if (!clips.length && !notes.length) return;
    const audio = unlock();
    if (!audio) return;
    const { active, ready } = audio;
    const current = () => id === request && active.state === 'running';
    // Do not hold the immediate sound cue for a slow or missing voice clip.
    const intro = ready.then(() => current() && notes.length && remaining() > 0 ? tones(active, notes) : 0);
    const [toneEnd, loaded] = await Promise.all([intro, Promise.all(clips.map(clip => decode(active, clip)))]);
    if (!current() || !loaded.length) return;

    const gap = .035;
    const delay = (options.delayMs ?? 0) - (performance.now() - elapsedFrom);
    let start = Math.max(active.currentTime + Math.max(.02, delay / 1000), toneEnd + .015);
    const duration = loaded.reduce((sum, buffer) => sum + buffer.duration, gap * (loaded.length - 1));
    if ((start - active.currentTime + duration) * 1000 > remaining()) return;

    const segments = loaded.map((buffer, index) => {
      const source = active.createBufferSource();
      source.buffer = buffer;
      source.connect(active.destination);
      sources.add(source);
      source.onended = () => {
        sources.delete(source);
        source.disconnect();
        if (id === request && index === loaded.length - 1) clearHighlight?.();
      };
      source.start(start);
      const segment = { start, end: start + buffer.duration };
      start = segment.end + gap;
      return segment;
    });
    if (options.onSegment) highlight(active, segments, options.onSegment);
  } catch { /* Fail silently if audio is blocked, missing or undecodable. */ }
}

export function speak(text: string, options: SpeechOptions = {}): void {
  void play(text, options);
}

export function playFeedback(correct: boolean, text = '', deadlineMs?: number): void {
  void play(text, { deadlineMs }, correct ? [523.25, 659.25, 783.99] : [220, 185]);
}

export function playTap(): void {
  void play('', {}, [440]);
}
