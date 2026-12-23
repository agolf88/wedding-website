// Everything that can stand in for a mouse: words, claps, keys and a game controller. They all press the same buttons.
// A button says what it answers to: data-say="yum|yes". data-many: several can be said in a row. data-bang: a clap presses it.
import { animate, calm, range, voice } from './core.js';
import { ears } from './ears.js';
import { number, plain } from './words.js';

// How small children often say them.
const ALSO = {three: ['free', 'tree'], red: ['wed'], one: ['won'], blue: ['boo'], yes: ['yeah', 'yep'], okay: ['ok']};

const shown = node => !node.disabled && node.checkVisibility();
const scope = () => document.querySelector('dialog[open]') ?? (document.getElementById('play').hidden ? document.body : document.getElementById('play'));
let map = new Map(), wants = null, steady = {key: '', at: 0}, waiting = 0, nudges = 0, lastUse = 0, mumbled = false;

export const hands = {
  onheard() {}, onmiss() {}, onnudge() {}, onwake() {}, onsleep() {},
  // Listen for words that aren't on a button: {words, on(list), eager, mumble(), nudge(times), live()}
  want(spec) { wants = spec; plan(); },
  plan, asked() { waiting = performance.now(); nudges = 0; mumbled = false; }
};
const listener = () => (wants && wants.live() ? wants : null);

function plan() {
  const next = new Map(), add = (phrase, value) => {
    const clean = plain(phrase).split(' ').filter(ears.knows).join(' ');
    for (const p of [clean, ...(ALSO[clean] ?? [])]) if (p && !next.has(p)) next.set(p, {...value, phrase: clean});
  };
  const spec = listener(), dialog = document.querySelector('dialog[open]');
  spec && !dialog && spec.words.forEach(word => add(word, {word}));
  const nodes = [...scope().querySelectorAll('[data-say]')];
  if (dialog && !document.getElementById('play').hidden) nodes.push(document.getElementById('back'));
  let numbers = false;
  for (const node of nodes) {
    if (!shown(node)) continue;
    numbers ||= node.dataset.num !== undefined;
    node.dataset.say.split('|').forEach(p => add(p, {node}));
  }
  // Know the other numbers too, so a wrong number is heard as itself and not as the nearest answer.
  if (numbers) range(21).forEach(n => add(number(n), {miss: true}));
  map = next;
  ears.listen([...map.keys()]);
}
let planned;
new MutationObserver(() => { clearTimeout(planned); planned = setTimeout(plan, 40); })
  .observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['data-say', 'disabled', 'hidden', 'open', 'data-band']});

// The phrases in what was heard, longest first, and how many words weren't ours.
export function read(text, known) {
  const words = text.split(' ').filter(Boolean), found = [];
  let other = 0;
  for (let i = 0; i < words.length;) {
    let n = Math.min(4, words.length - i);
    while (n && !known.has(words.slice(i, i + n).join(' '))) n--;
    if (n) found.push(words.slice(i, i + n).join(' ')); else if (words[i] === '[unk]') other++;
    i += n || 1;
  }
  return {found, other};
}

function press(node) {
  if (!node.isConnected || !shown(node)) return;
  hands.asked();
  if (!calm.matches) animate(node, [{filter: 'brightness(1.25)', scale: 1.08}, {filter: 'none', scale: 1}], {duration: 420});
  node.click();
}
function act(found) {
  const things = found.map(p => map.get(p)).filter(Boolean);
  if (!things.length) return;
  lastUse = performance.now();
  const many = things.some(t => t.node?.dataset.many !== undefined), chosen = many ? things : things.slice(-1);
  hands.onheard((many ? things : chosen).map(t => t.phrase).join(' '));
  const words = things.filter(t => t.word).map(t => t.word);
  if (words.length && !chosen[0].node) { hands.asked(); listener()?.on(words); return; }
  for (const t of chosen) t.miss ? hands.onmiss(t.phrase) : t.node && press(t.node);
}

ears.onwords = (text, final) => {
  const {found, other} = read(text, map), now = performance.now(), spec = listener();
  if (spec?.eager && found.length && !(other > 1) && found.every(p => map.get(p).word)) {
    if (spec.on(found.map(p => map.get(p).word))) { hands.onheard(map.get(found.at(-1)).phrase); hands.asked(); lastUse = now; }
    if (!final) return;
  }
  if (final) {
    steady.key = '';
    if (other > 1 && other >= found.length) return;       // people talking nearby
    if (found.length) { if (!spec?.eager || !found.every(p => map.get(p).word)) go(found, other); }
    else if (other) { mumbled = true; if (spec?.mumble?.()) { hands.asked(); lastUse = now; } }
    return;
  }
  // Answer as soon as the words hold still, without waiting for the silence after them.
  if (!found.length || other || found.some(p => map.get(p).node?.dataset.many !== undefined)) { steady.key = ''; return; }
  const key = found.join(' '), last = found.at(-1), longer = [...map.keys()].some(p => p !== last && p.startsWith(last + ' '));
  if (key !== steady.key) steady = {key, at: now};
  else if (now - steady.at > (longer ? 700 : 320)) { steady.key = ''; ears.forget(); go(found, other); }
};
function go(found, other) {
  if (other && map.get(found.at(-1)).node?.id === 'back') return;   // leaving a game needs to be said clearly
  act(found);
}
ears.onbang = () => {
  const node = [...scope().querySelectorAll('[data-bang]')].find(shown);
  if (!node) return;
  lastUse = performance.now();
  ears.deaf(260);                                         // the crack it makes isn't another clap
  press(node);
};

setInterval(() => {
  if (!ears.on) return;
  const now = performance.now();
  if (voice.busy) { waiting = now; return; }
  if (now - lastUse > 180000) { ears.sleep(); hands.onsleep(); return; }
  if (nudges < 2 && now - waiting > (nudges ? 14000 : mumbled ? 4500 : 10000)) {
    const times = nudges + 1;
    if (!listener()?.nudge?.(times)) hands.onnudge(times);
    nudges = times; mumbled = false; waiting = now;     // speaking counts as a new question, so set these last
  }
}, 400);

/* ---- keys and controllers ---- */
const WAY = {ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right'};
const seen = () => [...scope().querySelectorAll('button, a[href]')].filter(n => shown(n) && n.id !== 'ear');
function first() {
  const all = seen(), pick = s => all.find(n => n.matches(s));
  return pick('.arena .choice, .arena .cell, .arena .col, .arena .food, .arena .lamp, .arena .faces button') ?? pick('dialog .go, .arena .go') ?? pick('.tile') ?? all[0];
}
function focus(node) { node?.focus(); node?.scrollIntoView({block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth'}); }
export function move(way) {
  const now = document.activeElement, here = now?.matches?.('button, a[href]') && scope().contains(now) && shown(now) ? now : null;
  if (!here) return focus(first());
  const a = here.getBoundingClientRect(), x = a.x + a.width / 2, y = a.y + a.height / 2, side = way === 'left' || way === 'right', sign = way === 'left' || way === 'up' ? -1 : 1;
  let best, least = Infinity;
  for (const n of seen()) {
    const b = n.getBoundingClientRect(), dx = b.x + b.width / 2 - x, dy = b.y + b.height / 2 - y;
    const along = (side ? dx : dy) * sign, across = Math.abs(side ? dy : dx);
    if (n === here || along < 8 || across > along * 2.5) continue;
    if (along + across * 2 < least) { least = along + across * 2; best = n; }
  }
  focus(best);
}
const arrow = way => (map.get(way)?.node ? act([way]) : move(way));
function enter() {
  const now = document.activeElement;
  if (now?.matches?.('button, a[href]') && scope().contains(now) && shown(now)) press(now);
  else if (map.get('go')?.node) act(['go']);
  else { const main = seen().find(n => n.matches('dialog .go, dialog .boulder, .arena .go, #listen')); main ? press(main) : focus(first()); }
}
let typed = '', typing;
function digit(d) {
  typed += d;
  clearTimeout(typing);
  const send = () => { const word = number(Number(typed)); typed = ''; if (map.has(word)) act([word]); };
  // Wait for a second digit only when an answer could have one.
  const longer = typed !== '0' && typed.length < 2 && range(10).some(k => map.get(number(Number(typed + k)))?.node);
  longer ? typing = setTimeout(send, 700) : send();
}
const usingKeys = () => { document.body.classList.add('keys'); lastUse = performance.now(); };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, textarea, select') || ['Shift', 'Tab', 'Escape'].includes(e.key)) return;
  if (ears.state === 'asleep' || ears.wanted && ears.state === 'off') { e.preventDefault(); if (!e.repeat) hands.onwake(); return; }
  plan();                                                 // quick fingers can beat the timer that does this
  if (WAY[e.key]) arrow(WAY[e.key]);
  else if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) enter(); }
  else if (/^\d$/.test(e.key)) digit(e.key);
  else if (e.key === 'Backspace') act(['oops']);
  else return;
  usingKeys();
  e.preventDefault();
});
addEventListener('pointerdown', () => { lastUse = performance.now(); document.body.classList.remove('keys'); });

const PAD = {0: enter, 1: () => { const d = document.querySelector('dialog[open]'), b = document.getElementById('back'); d ? d.close() : shown(b) && press(b); }, 9: enter, 12: () => arrow('up'), 13: () => arrow('down'), 14: () => arrow('left'), 15: () => arrow('right')};
let held = new Set(), polling = false;
function poll() {
  const down = new Set();
  for (const pad of navigator.getGamepads()) {
    if (!pad) continue;
    pad.buttons.forEach((b, i) => { if (b.pressed) down.add(i); });
    const [x = 0, y = 0] = pad.axes;
    if (Math.max(Math.abs(x), Math.abs(y)) > .6) down.add(Math.abs(x) > Math.abs(y) ? (x < 0 ? 14 : 15) : y < 0 ? 12 : 13);
  }
  if (document.hasFocus()) for (const i of down) if (!held.has(i) && PAD[i]) {
    if (ears.state === 'asleep') hands.onwake(); else { plan(); PAD[i](); }
    usingKeys();
  }
  held = down;
  if (navigator.getGamepads().some(Boolean)) requestAnimationFrame(poll); else polling = false;
}
addEventListener('gamepadconnected', () => { if (!polling) { polling = true; poll(); } });
