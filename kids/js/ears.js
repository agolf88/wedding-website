// The microphone. Listening happens on this device: sound goes to voice/ear-worker.js and nowhere else, and is never kept.
import { store, voice } from './core.js';

const WANTED = 'kids:v1:ears';
// Children's voices are higher than the ones the speech model learned from. Playing them to it a fifth slower brings them down to where it hears well.
const SLOWER = .8;
let worker, loading, known, stream, ctx, rate = 48000, turn = 0, phrases = [], stale = true, floor = 300, deafUntil = 0, lastBang = 0;

export const ears = {
  state: 'off',                                           // off, waking, on, asleep
  wanted: store.get(WANTED) === true,
  progress: 0, level: 0,
  onstate() {}, onwords() {}, onbang() {}, onlevel() {},
  get on() { return this.state === 'on'; },
  knows: word => !known || known.has(word),

  load() {
    return loading ??= new Promise((done, fail) => {
      worker = new Worker(new URL('../voice/ear-worker.js', import.meta.url));
      worker.onerror = () => fail(new Error('worker'));
      worker.onmessage = ({data}) => {
        if (data.progress) { ears.progress = data.progress; ears.onstate(); }
        else if (data.ready) { known = new Set(data.words.split('\n')); done(); }
        else if (data.error) { console.warn('ears:', data.error); fail(new Error(data.error)); }
        else if (data.turn === turn) ears.onwords(data.final ?? data.partial, data.final !== undefined);
      };
      worker.postMessage({load: true});
    }).catch(e => { worker?.terminate(); loading = null; ears.progress = 0; throw e; });
  },

  // Returns nothing when it worked, or the reason it didn't: 'no', 'none' or 'broken'.
  async wake() {
    if (this.on || this.state === 'waking') return;
    set('waking');
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw Object.assign(new Error(), {name: 'NotFoundError'});
      if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';       // or an iPhone goes quiet
      ctx = new AudioContext();                           // made during the tap, which iPhones insist on
      const heard = this.load();
      heard.catch(() => {});
      stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1}});
      await ctx.audioWorklet.addModule(new URL('../voice/ear-tap.js', import.meta.url));
      await heard;
      if (this.state !== 'waking') { close(); return; }   // turned off while it was loading
      await ctx.resume();
      rate = Math.max(16000, Math.round(ctx.sampleRate * SLOWER));
      const tap = new AudioWorkletNode(ctx, 'ear-tap'), silent = new GainNode(ctx, {gain: 0});
      ctx.createMediaStreamSource(stream).connect(tap).connect(silent).connect(ctx.destination);
      tap.port.onmessage = ({data}) => hear(data);
      stream.getAudioTracks()[0].onended = () => ears.sleep();
      phrases = []; stale = true;
      store.set(WANTED, this.wanted = true);
      set('on');
    } catch (e) {
      close();
      set('off');
      return {NotAllowedError: 'no', SecurityError: 'no', NotFoundError: 'none'}[e.name] ?? 'broken';
    }
  },
  sleep() { if (this.on || this.state === 'waking') { close(); set('asleep'); } },
  off() { close(); store.set(WANTED, this.wanted = false); set('off'); },

  // Listen only for these phrases.
  listen(list) {
    if (!this.on || list.length === phrases.length && list.every((p, i) => p === phrases[i])) return;
    phrases = list;
    worker.postMessage({phrases, rate, turn: ++turn});
  },
  forget() { if (this.on) worker.postMessage({cut: ++turn}); },
  deaf(ms) { deafUntil = Math.max(deafUntil, performance.now() + ms); }
};
function set(state) { ears.state = state; ears.onstate(); }
function close() {
  stream?.getTracks().forEach(t => { t.onended = null; t.stop(); });
  if (ctx && ctx.state !== 'closed') ctx.close();
  stream = ctx = null;
  if (navigator.audioSession) navigator.audioSession.type = 'auto';
}
function hear(sound) {
  if (!ears.on) return;
  let sum = 0;
  for (let i = 0; i < sound.length; i += 4) sum += sound[i] * sound[i];
  const loud = Math.sqrt(sum / (sound.length / 4)), now = performance.now();
  // The mole's own voice must not count as an answer.
  if (voice.busy) ears.deaf(250);
  if (now < deafUntil) { stale = true; ears.level = 0; ears.onlevel(); return; }
  if (stale) { stale = false; ears.forget(); }
  if (loud > 1300 && loud > floor * 4 && now - lastBang > 450) { lastBang = now; ears.onbang(); }
  floor += (loud - floor) * (loud > floor ? .01 : .2);
  ears.level = Math.min(loud / 4000, 1);
  ears.onlevel();
  if (phrases.length) worker.postMessage({sound}, [sound.buffer]);
}
