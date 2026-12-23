// Count, colors and shapes, and patterns: made for players who can't read yet.
import { between, choices, drawing, el, hop, near, pick, range, rounds, shuffle, sound } from '../core.js';
import { number } from '../words.js';

const LADYBUG = `<path d="M50 22c-7-14-18-14-22-10M50 22c7-14 18-14 22-10" fill="none" stroke="#1d2b2a" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="30" r="17" fill="#1d2b2a"/>
<ellipse cx="50" cy="60" rx="35" ry="33" fill="#e8432e"/><path d="M50 28v64" stroke="#1d2b2a" stroke-width="4"/><g fill="#1d2b2a"><circle cx="33" cy="50" r="6"/><circle cx="67" cy="50" r="6"/><circle cx="31" cy="70" r="6"/><circle cx="69" cy="70" r="6"/></g><circle cx="43" cy="27" r="4" fill="#fff"/><circle cx="57" cy="27" r="4" fill="#fff"/>`;
export const count = {
  id: 'count', title: 'Count the ladybugs', levels: ['Up to 3', 'Up to 5', 'Up to 10'],
  async start(game) {
    const top = [3, 5, 10][game.level - 1];
    let last = 0;
    await rounds(game, 3, ({table, check}) => {
      let n;
      do { n = between(Math.max(1, top === 10 ? 5 : 1), top); } while (n === last);
      last = n;
      let seen = 0;
      const answers = el('div');
      const bugs = range(n).map(i => {
        const b = el('button.ladybug', {'aria-label': 'Ladybug', '--tilt': `${between(-25, 25)}deg`, '--i': i, onclick() {
          if (b.dataset.n) return;
          b.dataset.n = ++seen;
          b.append(el('strong', {}, String(seen)));
          hop(b);
          sound('plop', {pitch: 1 + seen * .1});
          if (!game.ears) game.say(String(seen), {show: ''});
          if (seen === n) setTimeout(() => {
            if (!game.live()) return;
            game.want(null);
            answers.append(choices(near(n, 3, 1), (v, c) => check(v === n, c, 'Count them one more time.')));
            game.say('How many ladybugs?', {then: game.ears && 'Say the number.'});
          }, 900);
        }}, drawing(LADYBUG));
        return b;
      });
      table.append(el('div.meadow', {}, bugs), answers);
      let helped = false;
      const next = () => { bugs[seen]?.click(); return true; };
      // Counting out loud, or on the number keys, counts the bugs one at a time.
      game.want({words: range(top).map(i => number(i + 1)), eager: true, on: list => {
        const before = seen;
        for (const word of list) if (seen < n && word === number(seen + 1)) next();
        return seen > before;
      }, mumble: () => helped && seen < n && next(), nudge() {
        if (seen >= n) return false;
        helped = true;
        hop(bugs[seen]);
        game.say(`Say it with me. ${number(seen + 1)}!`);
        return true;
      }});
      game.say(game.ears ? 'Count the ladybugs out loud!' : 'Tap every ladybug!');
    });
    game.say('You counted them all!');
    game.win();
  }
};

const COLORS = {red: '#e8432e', blue: '#2f7de0', yellow: '#ffc533', green: '#3fa34d', purple: '#8a4fc7', orange: '#ff8a3d'};
const SHAPES = {
  circle: '<circle cx="50" cy="50" r="40"/>', square: '<rect x="14" y="14" width="72" height="72" rx="6"/>', triangle: '<path d="M50 10 92 86H8Z" stroke-linejoin="round"/>',
  star: '<path d="m50 6 13 29 32 4-24 21 7 32-28-16-28 16 7-32L5 39l32-4Z"/>', heart: '<path d="M50 90C8 58 4 34 18 20c12-11 26-4 32 8 6-12 20-19 32-8 14 14 10 38-32 70Z"/>', rectangle: '<rect x="6" y="28" width="88" height="44" rx="6"/>'
};
const shape = (kind, color) => drawing(`<g fill="${COLORS[color]}" stroke="#1d2b2a" stroke-width="5">${SHAPES[kind]}</g>`);
export const shapes = {
  id: 'shapes', title: 'Colors and shapes', levels: ['Colors', 'Shapes', 'Both'],
  async start(game) {
    let last = '';
    await rounds(game, 5, ({table, check}) => {
      const cs = shuffle(Object.keys(COLORS)), ss = shuffle(Object.keys(SHAPES));
      let options, words;
      do {
        if (game.level === 1) { cs.push(cs.shift()); options = cs.slice(0, 3).map(c => ['circle', c]); words = `the ${options[0][1]} one`; }
        else if (game.level === 2) { ss.push(ss.shift()); options = ss.slice(0, 3).map(s => [s, cs[0]]); words = `the ${options[0][0]}`; }
        else { ss.push(ss.shift()); cs.push(cs.shift()); options = [[ss[0], cs[0]], [ss[0], cs[1]], [ss[1], cs[0]]]; words = `the ${cs[0]} ${ss[0]}`; }
      } while (words === last);
      last = words;
      const right = options[0];
      if (game.ears) return name(game, table, check, right, options[game.level === 3 ? 2 : 1]);
      table.append(choices(shuffle(options), (v, b) => check(v === right, b, `Find ${words}.`), ([s, c]) => shape(s, c), ([s, c]) => (game.level === 1 ? c : game.level === 2 ? s : `${c} ${s}`)));
      table.firstChild.classList.add('large');
      game.say(`Tap ${words}!`);
    });
    game.win();
  }
};

// Out loud there are no buttons to pick from: the child says what they see.
function name(game, table, check, [kind, color], other) {
  const {level} = game, need = level === 1 ? [color] : level === 2 ? [kind] : [color, kind], got = new Set();
  const card = el('div.choice.solo', {role: 'img', 'aria-label': 'A mystery shape'}, shape(kind, color));
  const what = need.join(' '), done = () => { game.want(null); check(true, card); return true; };
  let helped = false;
  table.append(card);
  game.want({words: level === 1 ? Object.keys(COLORS) : level === 2 ? Object.keys(SHAPES) : [...Object.keys(COLORS), ...Object.keys(SHAPES)], on(list) {
    need.filter(w => list.includes(w)).forEach(w => got.add(w));
    if (got.size === need.length) return done();
    const wrong = list.find(w => !need.includes(w));
    if (wrong) { sound('bump'); game.say(`I heard ${wrong}. Look again!`); } else game.say(got.has(color) ? 'Yes! And what shape is it?' : 'Yes! And what color is it?');
  }, mumble: () => helped && done(), nudge(times) {
    if (times === 1) game.say(level === 1 ? `Is it ${pick([`${color} or ${other[1]}`, `${other[1]} or ${color}`])}?` : level === 2 ? `Is it a ${pick([`${kind} or a ${other[0]}`, `${other[0]} or a ${kind}`])}?` : 'What color is it, and what shape?');
    else { helped = true; game.say(`It’s ${level === 2 ? 'a ' : ''}${what}. Can you say ${what}?`); }
    return true;
  }});
  game.say(['What color is this?', 'What shape is this?', 'What is this? Say the color and the shape.'][level - 1]);
}

const RULES = {1: ['AB'], 2: ['AAB', 'ABB'], 3: ['ABC', 'AABB']};
export const patterns = {
  id: 'patterns', title: 'What comes next?', levels: ['Two', 'Tricky two', 'Three'],
  async start(game) {
    await rounds(game, 4, ({table, check}) => {
      const rule = pick(RULES[game.level]), cs = shuffle(Object.keys(COLORS)), ss = shuffle(Object.keys(SHAPES));
      const parts = Object.fromEntries([...new Set(rule)].map((l, i) => [l, [ss[i], cs[i]]]));
      const long = rule.length * 2 + (rule.length > 2 ? between(0, 1) : between(0, 1) + 1), letter = i => rule[i % rule.length];
      const row = el('div.pattern', {}, range(long).map(i => el('span', {}, shape(...parts[letter(i)]))), el('span.next', {}, '?'));
      const play = async () => {
        for (let i = 0; i < long; i++) { hop(row.children[i], 18); sound('plop', {pitch: 1 + rule.replace(/(.)(?=.*\1)/g, '').indexOf(letter(i)) * .35}); await game.wait(330); }
        hop(row.lastChild, 18);
      };
      const options = shuffle([...Object.keys(parts), ...(rule === 'AB' && game.level > 1 ? ['x'] : [])]);
      table.append(row, choices(options, (l, b) => {
        const right = l === letter(long);
        if (right) row.lastChild.replaceChildren(shape(...parts[l]));
        check(right, b, 'Listen to the pattern again.');
        if (!right) play();
      }, l => shape(...parts[l]), l => parts[l].toReversed().join(' '), l => `${parts[l].toReversed().join(' ')}|${parts[l].join('|')}`));
      table.lastChild.classList.add('large');
      game.say('What comes next?', {then: game.ears && 'Say its color.'});
      play();
    });
    game.win();
  }
};
