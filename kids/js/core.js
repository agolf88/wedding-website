// Small helpers shared by the page and every game.
import { play } from './sounds.js';
import { number } from './words.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const pick = list => list[Math.floor(Math.random() * list.length)];
export const between = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const shuffle = list => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = between(0, i); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
export const range = n => Array.from({length: n}, (_, i) => i);

// el('button.big', {onclick, 'aria-label': 'Go', '--i': 3}, 'text', child)
export function el(spec, props = {}, ...children) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag);
  if (classes.length) node.className = classes.join(' ');
  if (tag === 'button') node.type = 'button';
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false || value === null) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key.startsWith('--')) node.style.setProperty(key, value);
    else if (key in node && !key.startsWith('aria')) node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return node;
}

// Only ever called with drawings written in this folder, never with text from a person or a server.
export function drawing(markup, box = '0 0 100 100', className = '') {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="${box}" aria-hidden="true" focusable="false">${markup}</svg>`;
  const svg = t.content.firstChild;
  if (className) svg.setAttribute('class', className);
  return svg;
}

/* Sound and speech. Most players can't read yet, so every instruction is also spoken by the device's own voice. */
const QUIET = 'kids:v1:quiet';
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: play on without saving */ } }
};
export { store };
export const voice = {
  quiet: store.get(QUIET) === true,
  toggle() {
    this.quiet = !this.quiet;
    store.set(QUIET, this.quiet);
    if (this.quiet) this.stop();
    return this.quiet;
  },
  talking: null, hold: false,
  get busy() { return this.hold || !!this.talking; },     // the microphone waits while this is true
  stop() { this.hold = false; window.speechSynthesis?.cancel(); this.talking?.(); },
  // Resolves when it has been said, or cut short.
  say(text) {
    this.talking?.();
    if (this.quiet || !window.speechSynthesis || !text) return Promise.resolve();
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    // Prefer a voice that runs on this device.
    const voices = speechSynthesis.getVoices().filter(v => v.lang.startsWith('en'));
    const best = voices.find(v => v.localService && v.lang === 'en-US') || voices.find(v => v.localService);
    if (best) u.voice = best;
    u.lang = 'en-US';
    u.rate = 0.92;
    u.pitch = 1.1;
    return new Promise(resolve => {
      const done = () => { clearTimeout(late); if (this.talking === done) this.talking = null; resolve(); };
      const late = setTimeout(done, 1500 + text.split(' ').length * 550);   // some browsers forget to say they finished
      this.talking = done;
      u.onend = u.onerror = done;
      speechSynthesis.speak(u);
    });
  }
};
// Browsers allow sound only after the first tap.
export const sound = (name, options) => { if (!voice.quiet && navigator.userActivation?.hasBeenActive !== false) { try { play(name, options); } catch { /* no audio here */ } } };

export function animate(node, frames, options) {
  if (calm.matches) return Promise.resolve();
  return node.animate(frames, {easing: 'cubic-bezier(0.22, 1, 0.36, 1)', ...options}).finished.catch(() => {});
}
export const hop = (node, height = 22) => animate(node, [
  {transform: 'translateY(0) scale(1.08, .9)'}, {transform: `translateY(-${height}px) scale(.94, 1.08)`, offset: .45},
  {transform: 'translateY(0) scale(1.06, .94)', offset: .8}, {transform: 'none'}], {duration: 460});
export const shake = node => animate(node, [0, -8, 7, -5, 4, 0].map(x => ({transform: `translateX(${x}px)`})), {duration: 380});

// Move an element to a new parent and let it glide there.
export function glide(node, parent, options = {}) {
  const a = node.getBoundingClientRect();
  parent.append(node);
  const b = node.getBoundingClientRect();
  return animate(node, [{transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)`}, {transform: 'none'}], {duration: 650, ...options});
}

/* A burst of gravel and gems. One canvas, drawn only while something is moving. */
let canvas, bits = [], running = false;
export function burst(x = innerWidth / 2, y = innerHeight / 2, colors = ['#ffc533', '#ff6b3d', '#5fd3c6', '#ffffff', '#6dbe45'], count = 60) {
  if (calm.matches) return;
  if (!canvas) document.body.append(canvas = el('canvas.burst', {'aria-hidden': 'true'}));
  // A dialog sits above everything else, so the burst has to be inside it to be seen.
  (document.querySelector('dialog[open]') || document.body).append(canvas);
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = innerWidth * scale;
  canvas.height = innerHeight * scale;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 12;
    bits.push({x, y, dx: Math.cos(a) * v, dy: Math.sin(a) * v - 7, r: 5 + Math.random() * 9, a, spin: (Math.random() - .5) * .3, c: pick(colors), n: between(3, 6)});
  }
  if (running) return;
  running = true;
  let last = performance.now();
  const frame = now => {
    const step = Math.min((now - last) / 16.7, 3), c = canvas.getContext('2d');
    last = now;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter(b => b.y < innerHeight + 40);
    for (const b of bits) {
      b.dy += .42 * step; b.x += b.dx * step; b.y += b.dy * step; b.a += b.spin * step;
      c.fillStyle = b.c;
      c.beginPath();
      for (let i = 0; i < b.n; i++) c.lineTo(b.x + Math.cos(b.a + i / b.n * 6.283) * b.r, b.y + Math.sin(b.a + i / b.n * 6.283) * b.r);
      c.fill();
    }
    if (bits.length) requestAnimationFrame(frame); else running = false;
  };
  requestAnimationFrame(frame);
}

/* Big answer buttons. onpick gets the value and its button. A number answers to itself; anything else to `say` and to its place. */
export function choices(values, onpick, show = v => String(v), label, say = label) {
  return el('div.choices', {}, values.map((v, i) => {
    const place = typeof v === 'number' ? {'data-say': number(v), 'data-num': ''} : {'data-say': `${say?.(v) ?? ''}|${number(i + 1)}`, 'data-badge': i + 1};
    const b = el('button.choice', {'aria-label': label?.(v), '--i': i, ...place, onclick: () => onpick(v, b)}, show(v));
    return b;
  }));
}

export const near = (answer, count = 3, low = 0) => {
  const out = new Set([answer]);
  while (out.size < count) { const n = answer + pick([-3, -2, -1, 1, 2, 3]); if (n >= low) out.add(n); }
  return shuffle(out);
};

/* Plays `count` questions in a row. A wrong answer is never the end: it shakes, gives a hint and waits. */
export async function rounds(game, count, ask) {
  const pips = el('div.pips', {'aria-hidden': 'true'}, range(count).map(() => el('i')));
  const table = el('div.table');
  game.root.replaceChildren(pips, table);
  for (let i = 0; i < count; i++) {
    table.replaceChildren();
    game.want(null);
    await new Promise(done => {
      let over = false;
      ask({
        i, table,
        async check(right, button, hint) {
          if (over) return;
          if (!right) { game.slip(); sound('bump'); shake(button); button.classList.add('no'); if (hint) game.say(hint); return; }
          over = true;
          button?.classList.add('yes');
          pips.children[i].classList.add('on');
          sound('perk', {pitch: 1 + i * .07});
          if (button) hop(button);
          await game.wait(900);
          done();
        }
      });
    });
  }
}
