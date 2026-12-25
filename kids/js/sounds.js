/* Sounds from Bencho (https://bencho.dev/sounds), a pick from the repo radar. Synthesised, so there are no audio files.
   Changed for this site: eleven of the thirty sounds, as plain JavaScript.

MIT License

Copyright (c) 2026 Lorenzo Cabra

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

---

Not covered by this licence: the Bencho name and the goat mark, and the
photographs shown on bencho.dev (none are included here). Third-party
material keeps its own licence; see THIRD_PARTY.md.

   Plop is rebuilt from cuelume by Daniel Belyi (MIT, (c) 2026 Daniel Belyi). */
const SOUNDS = {
  plop: [ { hz: 480, to: 300, glide: 18, ms: 23, gain: 0.064, atk: 1 }, { hz: 600, to: 900, glide: 40, ms: 61, gain: 0.015, atk: 12 }, { hz: 960, to: 600, glide: 18, ms: 18, gain: 0.016, atk: 1 }, ],
  tick: [ { hz: 196, to: 130, ms: 150, gain: 0.07, wave: "sine", cut: 900 }, ],
  paid: [ { hz: 587, ms: 170, gain: 0.05, wave: "sine", cut: 2600, atk: 5 }, { hz: 880, ms: 460, gain: 0.046, wave: "sine", cut: 2800, atk: 6, at: 95 }, { hz: 1760, ms: 300, gain: 0.009, wave: "sine", atk: 8, at: 100 }, ],
  landed: [ { hz: 330, to: 620, ms: 120, gain: 0.018, wave: "triangle", cut: 1400, atk: 30 }, { hz: 784, ms: 120, gain: 0.04, wave: "sine", cut: 2600, atk: 4, at: 70 }, { hz: 1047, ms: 130, gain: 0.04, wave: "sine", cut: 2800, atk: 4, at: 140 }, { hz: 1319, ms: 520, gain: 0.044, wave: "sine", cut: 3000, atk: 5, at: 210 }, { hz: 2638, ms: 320, gain: 0.007, wave: "sine", atk: 8, at: 215 }, ],
  bump: [ { hz: 208, to: 165, ms: 120, gain: 0.03, wave: "sine", cut: 520, atk: 10 }, ],
  crinkle: [ { hz: 3400, ms: 22, gain: 0.05, at: 0, q: 2, noise: "bandpass", atk: 1 }, { hz: 2600, ms: 18, gain: 0.04, at: 34, q: 2, noise: "bandpass", atk: 1 }, { hz: 4200, ms: 16, gain: 0.035, at: 61, q: 2, noise: "bandpass", atk: 1 }, { hz: 3000, ms: 24, gain: 0.045, at: 92, q: 2, noise: "bandpass", atk: 1 }, ],
  step: [ { hz: 227, to: 114, ms: 311, gain: 0.051, wave: "sine", cut: 820, atk: 90 }, ],
  perk: [ { hz: 330, ms: 360, gain: 0.053, wave: "sine", cut: 560, atk: 90 }, ],
  toss: [ { hz: 1100, to: 520, ms: 170, gain: 0.03, q: 0.8, noise: "bandpass", atk: 40, lin: true }, ],
  boot: [ { hz: 291, ms: 360, gain: 0.043, wave: "sine", cut: 560, atk: 90 }, ],
  // Bell and coin are not from Bencho.
  bell: [ { hz: 523, ms: 900, gain: 0.06, wave: "sine", atk: 4 }, { hz: 1046, ms: 500, gain: 0.02, wave: "sine", atk: 3 }, { hz: 1580, ms: 240, gain: 0.008, wave: "sine", atk: 2 }, ],
  coin: [ { hz: 1480, ms: 90, gain: 0.03, wave: "sine", atk: 2 }, { hz: 1976, ms: 260, gain: 0.028, wave: "sine", atk: 2, at: 55 }, ],
  whisk: [ { hz: 124, to: 65, ms: 130, gain: 0.067, wave: "sine", cut: 560, atk: 50 }, ],
};
let ctx, noise;

export function play(name, {volume = 1, pitch = 1} = {}) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  ctx ??= new Audio();
  if (ctx.state === 'suspended') ctx.resume();
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  for (const n of SOUNDS[name]) {
    const t0 = ctx.currentTime + 0.005 + (n.at ?? 0) / 1000, t1 = t0 + n.ms / 1000, tg = n.glide ? t0 + n.glide / 1000 : t1;
    let src, head;
    if (n.noise) {
      src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      head = ctx.createBiquadFilter();
      head.type = n.noise;
      if (n.q !== undefined) head.Q.value = n.q;
      src.connect(head);
    } else {
      src = head = ctx.createOscillator();
      src.type = n.wave ?? 'sine';
    }
    const freq = head.frequency;
    freq.setValueAtTime(n.hz * pitch, t0);
    if (n.to) freq.exponentialRampToValueAtTime(n.to * pitch, tg);
    const node = ctx.createGain();
    const peak = (n.gain ?? 0.05) * volume, atk = t0 + Math.min((n.atk ?? 4) / 1000, n.ms / 1000 * 0.6);
    node.gain.setValueAtTime(0.0001, t0);
    node.gain[n.lin ? 'linearRampToValueAtTime' : 'exponentialRampToValueAtTime'](peak, atk);
    node.gain.exponentialRampToValueAtTime(0.0001, t1);
    if (n.cut) {
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = n.cut;
      head.connect(low);
      head = low;
    }
    head.connect(node).connect(ctx.destination);
    src.start(t0);
    src.stop(t1 + 0.02);
  }
}
