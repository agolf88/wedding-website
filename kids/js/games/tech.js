// Digger bot (giving a robot steps, then loops) and Secret lights (counting the way a computer does).
import { animate, drawing, el, hop, range, shake, sound } from '../core.js';
import { number } from '../words.js';

/* S start, G gem, # boulder. `slots` is the longest program; `times` lets the whole program repeat. */
export const MAPS = {
  1: [{map: ['....', 'S..G', '....', '....'], slots: 4}, {map: ['S...', '....', '..G.', '....'], slots: 5}, {map: ['..G.', '.#..', '.#..', 'S...'], slots: 6}],
  2: [{map: ['S#...', '.#.#.', '...#G', '.###.', '.....'], slots: 10}, {map: ['...#G', '.#.#.', '.#...', '.####', 'S....'], slots: 12}, {map: ['G.#..', '#..#.', '##..#', '.##..', '...#S'], slots: 9}],
  3: [{map: ['.....', '.....', '...G.', '.....', 'S....'], slots: 2, times: 4}, {map: ['S....', '.....', '.....', '.....', '..G..'], slots: 3, times: 4}, {map: ['S....', '.....', '.....', '.....', '....G'], slots: 2, times: 4}]
};
const STEP = {up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1]};
const TURN = {up: 0, right: 90, down: 180, left: 270};
const arrow = way => drawing(`<path transform="rotate(${TURN[way]} 50 50)" d="M50 12 86 52H64v36H36V52H14Z"/>`, '0 0 100 100', 'arrow');
export const find = (map, what) => { for (const [r, row] of map.entries()) if (row.includes(what)) return [r, row.indexOf(what)]; };
// Follows a program. Returns every step taken; the last one says how it ended.
export function follow(map, program, times = 1) {
  let [r, c] = find(map, 'S');
  const path = [];
  for (let t = 0; t < times; t++) for (const [n, way] of program.entries()) {
    const r2 = r + STEP[way][0], c2 = c + STEP[way][1], cell = map[r2]?.[c2];
    if (!cell || cell === '#') { path.push({n, t, r, c, way, end: 'bump'}); return path; }
    [r, c] = [r2, c2];
    path.push({n, t, r, c, way, end: cell === 'G' ? 'gem' : ''});
    if (cell === 'G') return path;
  }
  return path;
}
const BOT = '<rect x="14" y="60" width="72" height="26" rx="13" fill="#1d2b2a"/><circle cx="30" cy="73" r="6" fill="#fff"/><circle cx="70" cy="73" r="6" fill="#fff"/><rect x="20" y="24" width="60" height="42" rx="12" fill="#ffc533"/><rect x="30" y="34" width="40" height="18" rx="9" fill="#1d2b2a"/><circle cx="42" cy="43" r="5" fill="#8ff0e2"/><circle cx="58" cy="43" r="5" fill="#8ff0e2"/><path d="M50 24V10" stroke="#1d2b2a" stroke-width="5"/><circle cx="50" cy="9" r="6" fill="#e8432e"/>';
const GEM = '<path fill="#5fd3c6" stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round" d="M30 22h40l18 24-38 42L12 46Z"/><path fill="none" stroke="#1d2b2a" stroke-width="3" d="M12 46h76M36 46l14 42 14-42-14-24Z"/>';
const BOULDER = '<path fill="#8d99a0" stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round" d="m22 80-10-26 18-32 32-8 24 24 2 30-16 14Z"/><path fill="none" stroke="#1d2b2a" stroke-width="3" d="m34 34 14 12-6 16"/>';
export const robot = {
  id: 'robot', title: 'Digger bot', levels: ['First steps', 'Around the rocks', 'Loops'],
  async start(game) {
    const maps = MAPS[game.level];
    const pips = el('div.pips', {'aria-hidden': 'true'}, maps.map(() => el('i'))), table = el('div.table');
    game.root.replaceChildren(pips, table);
    for (const [n, {map, slots, times}] of maps.entries()) {
      await new Promise(done => {
        const size = map.length, program = [];
        let loops = 1, busy = false;
        const cells = map.flatMap(row => [...row].map(c => el('span', {}, c === '#' ? drawing(BOULDER) : c === 'G' ? drawing(GEM) : null)));
        const bot = el('b.bot', {}, drawing(BOT)), board = el('div.map', {'--n': size}, cells);
        const at = (r, c) => cells[r * size + c], home = () => { at(...find(map, 'S')).append(bot); };
        const tape = el('div.tape', {'--slots': slots, 'aria-label': 'Your steps'});
        const showTape = () => tape.replaceChildren(...range(slots).map(i => el('button', {disabled: !program[i], 'data-say': i === program.length - 1 ? 'oops|undo|take it back' : null, 'aria-label': program[i] ? `Remove ${program[i]}` : 'Empty step', onclick() { if (!busy) { program.splice(i, 1); showTape(); } }}, program[i] ? arrow(program[i]) : null)));
        const pad = el('div.pad', {}, ['up', 'left', 'down', 'right'].map(way => el(`button.${way}`, {'aria-label': way, 'data-say': `${way}|go ${way}`, 'data-many': true, onclick(e) {
          if (busy) return;
          if (program.length === slots) { shake(tape); game.say(times ? 'Your list is full. Can the robot do the same steps again?' : game.ears ? 'Your list is full. Say go, or say oops to take one out.' : 'Your list is full. Tap a step to take it out.'); return; }
          program.push(way); sound('tick'); showTape();
        }}, arrow(way))));
        const loop = times && el('div.loop', {role: 'group', 'aria-label': 'How many times'}, el('span', {}, 'Do it'), range(times).map(i => el('button', {'aria-pressed': String(!i), 'data-say': i ? `${number(i + 1)} times|do it ${number(i + 1)} times` : 'one time', onclick(e) {
          if (busy) return;
          loops = i + 1;
          sound('tick');
          loop.querySelectorAll('button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
        }}, `${i + 1}×`)));
        const run = el('button.go', {'data-say': 'go|run|start', async onclick() {
          if (busy || !program.length) { if (!busy) game.say(game.ears ? 'Give me some steps first. Say up, down, left or right.' : 'Tap some arrows first.'); return; }
          busy = true; run.disabled = true;
          const path = follow(map, program, loops);
          for (const s of path) {
            [...tape.children].forEach((b, i) => b.classList.toggle('now', i === s.n));
            const from = bot.getBoundingClientRect();
            if (s.end === 'bump') { sound('bump'); await shake(bot); break; }
            at(s.r, s.c).append(bot);
            const to = bot.getBoundingClientRect();
            sound('step');
            await animate(bot, [{transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`}, {transform: 'none'}], {duration: 340});
            await game.wait(90);
          }
          if (path.at(-1).end === 'gem') {
            pips.children[n].classList.add('on');
            sound('paid'); hop(bot, 34);
            game.say(times ? 'A loop! Programmers use loops so they don’t have to write the same thing again.' : 'Your program worked!');
            await game.wait(times ? 3000 : 1600);
            return done();
          }
          game.say(path.at(-1).end === 'bump' ? 'Bump! Find the step that needs fixing. That’s called debugging.' : 'Almost. It needs more steps.');
          await game.wait(700);
          home(); [...tape.children].forEach(b => b.classList.remove('now'));
          busy = false; run.disabled = false;
        }}, 'Run');
        table.replaceChildren(el('div.robot', {}, board, el('div.panel', {}, tape, loop || null, pad, run)));
        home(); showTape();
        game.say(times && !n ? 'Only a few steps fit now. Pick steps the robot can do again and again.' : n ? 'Here’s a new map. Get to the gem!' : game.ears ? 'Tell the robot its steps: up, down, left or right. Then say go!' : 'Tap arrows to make a list of steps. Then press Run.');
      });
    }
    game.win();
  }
};

const BULB = '<path class="glass" stroke="#1d2b2a" stroke-width="5" d="M50 8c22 0 36 16 36 35 0 15-9 22-14 32H28C23 65 14 58 14 43 14 24 28 8 50 8Z"/><path d="M32 82h36M36 92h28" stroke="#1d2b2a" stroke-width="7" stroke-linecap="round"/>';
const WORDS = ['GEM', 'DIG', 'BED', 'KID', 'ICE', 'EGG'];
export const lights = {
  id: 'lights', title: 'Secret lights', levels: ['3 lights', '4 lights', 'Secret words'],
  async start(game) {
    const {level} = game, sizes = level === 1 ? [4, 2, 1] : [8, 4, 2, 1], top = sizes[0] * 2 - 1;
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    const targets = level === 3 ? [...word].map(c => c.charCodeAt(0) - 64) : (level === 1 ? [[1, 2, 4], [3], [5, 6], [7]] : [[8, 9], [5, 6, 7], [10, 12], [11, 13, 14], [15]]).map(l => l[Math.floor(Math.random() * l.length)]);
    const pips = el('div.pips', {'aria-hidden': 'true'}, targets.map(() => el('i'))), table = el('div.table');
    game.root.replaceChildren(pips, table);
    for (const [n, target] of targets.entries()) {
      await new Promise(done => {
        const on = sizes.map(() => false);
        let over = false;
        const total = el('strong.count', {}, '0');
        const lamps = sizes.map((size, i) => el('button.lamp', {'aria-pressed': 'false', 'aria-label': `Light worth ${size}`, 'data-say': number(size), async onclick(e) {
          if (over) return;
          on[i] = !on[i];
          e.currentTarget.setAttribute('aria-pressed', String(on[i]));
          sound(on[i] ? 'boot' : 'tick', {volume: .7, pitch: 1.4 - i * .1});
          const now = sizes.reduce((s, v, k) => s + (on[k] ? v : 0), 0);
          total.textContent = now;
          if (now !== target) { if (now > target) game.say(`${now} is too much. Turn one off.`); return; }
          over = true;
          pips.children[n].classList.add('on');
          sound('perk');
          lamps.forEach((l, k) => { if (on[k]) hop(l); });
          game.say(level === 3 ? `${target} is the letter ${word[n]}!` : `Yes! ${sizes.filter((_, k) => on[k]).join(' and ')} ${on.filter(Boolean).length > 1 ? 'make' : 'is'} ${target}.`);
          await game.wait(2000);
          done();
        }}, drawing(BULB), el('span', {}, String(size))));
        const goal = level === 3
          ? el('div.goal', {}, el('div.word', {}, [...word].map((c, i) => el('span', {}, i < n ? c : i === n ? '?' : ''))), el('p.sum.big', {}, String(target)))
          : el('p.sum.big', {}, String(target));
        const key = level === 3 && el('div.key', {'aria-label': 'Letter code'}, range(top).map(i => el('span', {}, el('b', {}, String.fromCharCode(65 + i)), String(i + 1))));
        table.replaceChildren(goal, el('div.lamps', {}, lamps), el('p.now', {}, 'Your lights: ', total), ...(key ? [key] : []));
        game.say(level === 3 ? `Crack the secret word! Make ${target}, then find its letter.` : n ? `Now make ${target}.` : `Each light is worth a number. Turn on lights to make ${target}. Computers count this way!`, {then: game.ears && !n && 'Say a light’s number to turn it on.'});
      });
    }
    if (level === 3) { game.say(`The secret word is ${word.toLowerCase()}!`); await game.wait(1800); }
    game.win();
  }
};
