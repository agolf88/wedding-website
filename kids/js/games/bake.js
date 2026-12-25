// Cupcake shop: listen to an order, copy one from a picture, then make one from memory.
import { drawing, el, hop, pick, rounds, shuffle, sound } from '../core.js';
import { AVATARS, head } from '../avatars.js';

const LINE = 'stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
const CUP = {red: '#e8432e', green: '#6dbe45', purple: '#8a4fc7', orange: '#ff8a3d'};
const FROSTING = {pink: '#ff9dbb', chocolate: '#7a4526', yellow: '#ffd95e', blue: '#8fd0dd'};
const TOP = {
  cherry: `<path d="M60 14C62 2 70-4 78-6" fill="none" ${LINE}/><circle cx="60" cy="18" r="10" fill="#e8432e" ${LINE}/>`,
  candle: `<rect x="54" y="-2" width="12" height="28" rx="3" fill="#fffaf0" ${LINE}/><path d="M60-18c8 8 6 14 0 14s-8-6 0-14Z" fill="#ff8a1f" ${LINE}/>`,
  star: `<path d="m60-6 6 11 12 2-9 9 2 12-11-6-11 6 2-12-9-9 12-2Z" fill="#ffc533" ${LINE}/>`,
  strawberry: `<path d="M44 8c8-6 24-6 32 0 2 12-8 22-16 24C52 30 42 20 44 8Z" fill="#e8432e" ${LINE}/><path d="M46 6h28L60 14Z" fill="#6dbe45" ${LINE}/>`
};
const part = {
  cup: c => `<path d="M28 78h64l-10 44H38Z" fill="${CUP[c]}" ${LINE}/><path d="m44 80 5 40m22-40-5 40" fill="none" ${LINE}/>`,
  frosting: f => `<path d="M22 78c-12-2-12-19 2-21-2-13 12-17 18-14 2-12 10-18 18-21 8 3 16 9 18 21 6-3 20 1 18 14 14 2 14 19 2 21-8 5-15 1-19-2-6 6-14 5-19 1-5 4-13 5-19-1-4 3-11 7-19 2Z" fill="${FROSTING[f]}" ${LINE}/>`,
  top: t => TOP[t]
};
const CAKE = `<path d="M27 80c-6-14 3-27 14-27h38c11 0 20 13 14 27Z" fill="#f0c27b" ${LINE}/>`;
const EMPTY = '<path d="M28 78h64l-10 44H38Z" fill="#fffefb" stroke="#1d2b2a" stroke-width="4" stroke-dasharray="7 7" stroke-linejoin="round"/>';
const cupcake = ({cup, frosting, top}) => drawing((frosting ? '' : CAKE) + (cup ? part.cup(cup) : EMPTY) + (frosting ? part.frosting(frosting) : '') + (top ? part.top(top) : ''), '4 -24 112 150', 'cupcake');
const CROP = {cup: '20 70 80 60', frosting: '8 16 104 70', top: '32 -24 56 60'};
const ALL = {cup: Object.keys(CUP), frosting: Object.keys(FROSTING), top: Object.keys(TOP)};
const called = {cup: c => `${c} cup`, frosting: f => `${f} frosting`, top: t => t};
const PROMPT = {cup: 'Which cup?', frosting: 'Which frosting?', top: 'What goes on top?'};

export default {
  id: 'bake', title: 'Cupcake shop', levels: ['Listen', 'Copy', 'Remember'],
  async start(game) {
    const {level} = game, guests = shuffle(AVATARS);
    await rounds(game, 3, ({i, table, check}) => {
      const want = Object.fromEntries(Object.entries(ALL).map(([k, list]) => [k, pick(list)]));
      const made = level === 1 ? {cup: want.cup} : {}, steps = level === 1 ? ['frosting', 'top'] : ['cup', 'frosting', 'top'];
      const guest = el('div.guest', {}, head(guests[i])), order = el('div.order', {role: 'img', 'aria-label': 'The cupcake to make'}), plate = el('div.plate'), tray = el('div.tray-of');
      const show = () => plate.replaceChildren(cupcake(made));
      let hiding;
      const cover = () => { order.classList.add('hidden'); peek.hidden = false; };
      const peek = el('button.quiet', {'data-say': 'peek|peek again|look again', hidden: true, onclick() { reveal(); }}, 'Peek again');
      const reveal = () => { clearTimeout(hiding); order.classList.remove('hidden'); peek.hidden = true; hiding = setTimeout(() => { if (game.live()) cover(); }, 2600); };
      if (level > 1) order.append(cupcake(want));
      table.append(el('div.counter', {}, guest, level > 1 ? order : null, plate), tray, ...(level === 3 ? [peek] : []));
      show();
      const line = k => (level > 1 ? PROMPT[k] : k === 'frosting' ? `I want ${want.frosting} frosting, please!` : `Now put a ${want.top} on top!`);
      function step(n) {
        const k = steps[n];
        if (!k) {
          tray.replaceChildren();
          clearTimeout(hiding);
          order.classList.remove('hidden');
          peek.hidden = true;
          hop(guest);
          sound('paid');
          game.say(pick(['Yum! Thank you!', 'Mmm, that’s just right!', 'Wow! You’re a great baker!']));
          game.wait(1300).then(() => check(true));
          return;
        }
        const options = shuffle([want[k], ...shuffle(ALL[k].filter(v => v !== want[k])).slice(0, 2)]);
        let done = false;
        tray.replaceChildren(el('div.choices.large', {}, options.map((v, at) => {
          const b = el('button.choice', {'aria-label': called[k](v), 'data-say': `${called[k](v)}|${v}`, 'data-badge': at + 1, async onclick() {
            if (done) return;
            if (v !== want[k]) { check(false, b, level === 1 ? line(k) : level === 2 ? 'Look at the picture.' : 'Not that one. You can peek!'); return; }
            done = true;
            made[k] = v;
            show();
            hop(plate, 16);
            sound('plop', {pitch: 1 + n * .2});
            await game.wait(650);
            step(n + 1);
          }}, drawing(part[k](v), CROP[k]));
          return b;
        })));
        if (n) game.say(line(k));
      }
      step(0);
      if (level === 3) reveal();
      game.say(level === 1 ? line('frosting') : level === 2 ? 'Make one just like this! Which cup?' : 'Look closely and remember it! Which cup?');
    });
    game.say('All the cupcakes are ready!');
    game.win();
  }
};
