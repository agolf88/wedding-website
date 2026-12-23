// Taste test: find out what a player likes to eat. The answers feed the family's dinner plan.
import { animate, drawing, el, hop, shuffle, sound } from '../core.js';
import { number, plain } from '../words.js';
import { ears } from '../ears.js';

const face = (fill, mouth, eyes = '<circle cx="34" cy="42" r="6"/><circle cx="66" cy="42" r="6"/>') => drawing(
  `<circle cx="50" cy="50" r="44" fill="${fill}" stroke="#1d2b2a" stroke-width="5"/><g fill="#1d2b2a">${eyes}</g><g fill="none" stroke="#1d2b2a" stroke-width="6" stroke-linecap="round">${mouth}</g>`);
export const FACES = {
  y: {name: 'Yum', hear: 'yum|yummy|yes|I like it', say: 'Yum!', draw: () => face('#ffc533', '<path d="M26 56c6 22 42 22 48 0Z" fill="#e8432e"/><path d="M26 40q8-12 16 0M58 40q8-12 16 0"/>', '')},
  o: {name: 'It’s OK', hear: 'okay|it’s okay|so so', say: 'It’s OK.', draw: () => face('#a8dbe0', '<path d="M32 66h36"/>')},
  t: {name: 'Want to try', hear: 'try it|want to try|I want to try it|maybe', say: 'You want to try it. Brave!', draw: () => face('#b5e07c', '<circle cx="50" cy="68" r="8"/><path d="M26 26q8-8 16-2M58 24q8-6 16 2"/>')},
  n: {name: 'No thanks', hear: 'no thanks|no|yuck|no thank you', say: 'No thanks. That’s fine!', draw: () => face('#ffa08a', '<path d="M32 70q18-16 36 0"/>')}
};
const FROM = {Vegetable: 'a vegetable', Fruit: 'a fruit', Pastry: 'a pastry', Dessert: 'a dessert', Added: 'from your family'};
const from = f => FROM[f.cuisine] ?? `${f.cuisine} food`;

let catalog;
async function load(game) {
  catalog ??= await (await fetch('/kids/foods.json')).json();
  // No raw fish for the littlest players.
  return [...catalog.foods, ...game.food.extra()].filter(f => !(f.raw && game.band === 'little'));
}
export function photo(food, eager) {
  return food.id.startsWith('x-') ? el('span.dish.noted', {}, food.name)
    : el('img.dish', {src: `/kids/food/${food.id}.webp`, alt: '', width: 440, height: 440, loading: eager ? 'eager' : 'lazy', draggable: false});
}
// A dish answers to its name, to any word in it the others on the table don't share, and to its place.
const listen = (foods, i) => {
  const words = f => plain(f.name).split(' ').filter(w => w.length > 2 && !['with', 'and', 'the'].includes(w) && ears.knows(w));
  const others = foods.filter((_, k) => k !== i).flatMap(words);
  return {'data-say': [plain(foods[i].name), ...words(foods[i]).filter(w => !others.includes(w)), number(i + 1)].join('|'), 'data-badge': i + 1};
};
// One main, one treat, one side, and so on, new foods first, and no cuisine twice in a row while there's a choice.
function mix(foods, count, tastes) {
  const pools = ['main', 'treat', 'main', 'side'], left = shuffle(foods).sort((a, b) => !!tastes[a.id] - !!tastes[b.id]);
  const out = [];
  while (out.length < count && left.length) {
    const kind = pools[out.length % pools.length], last = out.filter(f => f.kind === kind).at(-1)?.cuisine;
    let i = left.findIndex(f => f.kind === kind && f.cuisine !== last && !tastes[f.id]);
    if (i < 0) i = left.findIndex(f => f.kind === kind);
    out.push(left.splice(Math.max(i, 0), 1)[0]);
  }
  return out;
}

async function tasting(game, foods) {
  const list = mix(foods, game.band === 'little' ? 5 : 8, game.food.tastes());
  const pips = el('div.pips', {'aria-hidden': 'true'}, list.map(() => el('i'))), table = el('div.table');
  game.root.replaceChildren(pips, table);
  const liked = [];
  for (const [n, food] of list.entries()) {
    const plate = el('figure.food', {}, photo(food, true), el('figcaption', {}, el('strong', {}, food.name), from(food)));
    const answer = await new Promise(done => {
      let over = false;
      table.replaceChildren(plate, el('div.faces', {}, Object.entries(FACES).map(([key, f]) => el('button', {'data-say': f.hear, async onclick(e) {
        if (over) return;
        over = true;
        const b = e.currentTarget;
        b.classList.add('yes');
        sound(key === 'n' ? 'tick' : 'perk', {pitch: {y: 1.2, t: 1.1, o: 1, n: 1}[key]});
        game.say(f.say, {show: ''});
        hop(b);
        const a = plate.getBoundingClientRect(), z = b.getBoundingClientRect();
        await game.wait(420);
        animate(plate, [{transform: 'none', opacity: 1}, {transform: `translate(${z.x + z.width / 2 - a.x - a.width / 2}px, ${z.y + z.height / 2 - a.y - a.height / 2}px) scale(.08) rotate(20deg)`, opacity: .4}], {duration: 380, easing: 'ease-in', fill: 'forwards'});
        await game.wait(380);
        done(key);
      }}, f.draw(), f.name))));
      animate(plate, [{transform: 'translateY(-60px) rotate(-6deg)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 420});
      game.say(n ? `${food.name}?` : `${food.name}. Do you like it?`, {show: n ? 'Do you like it?' : game.ears ? 'Do you like it? Say yum, okay, try it or no thanks.' : 'Do you like it? Tap a face.', then: game.ears && !n && 'Say yum, okay, try it, or no thanks.'});
    });
    game.food.save({tastes: {[food.id]: answer}});
    if (answer === 'y' || answer === 't') liked.push(food);
    pips.children[n].classList.add('on');
  }
  if (liked.length) {
    const row = el('div.liked', {}, liked.map(f => photo(f)));
    table.replaceChildren(row);
    [...row.children].forEach((p, i) => animate(p, [{transform: 'scale(0)'}, {transform: 'none'}], {duration: 380, delay: i * 90, fill: 'backwards'}));
    game.say('Look at everything you picked!');
    await game.wait(2200);
  }
  game.win();
}

async function versus(game, foods) {
  const tastes = game.food.tastes(), ok = foods.filter(f => tastes[f.id] !== 'n'), pairs = [];
  for (const kind of shuffle(['main', 'main', 'treat', 'side', 'main', 'treat'])) {
    const used = pairs.flat(), two = shuffle(ok.filter(f => f.kind === kind && !used.includes(f))).slice(0, 2);
    if (two.length === 2) pairs.push(two);
  }
  if (!pairs.length) pairs.push(shuffle(foods).slice(0, 2));       // someone who said no to everything
  const pips = el('div.pips', {'aria-hidden': 'true'}, pairs.map(() => el('i'))), table = el('div.table');
  game.root.replaceChildren(pips, table);
  for (const [n, pair] of pairs.entries()) {
    await new Promise(done => {
      let over = false;
      const cards = pair.map((f, i) => el('button.food', {...listen(pair, i), async onclick() {
        if (over) return;
        over = true;
        sound('perk', {pitch: 1 + n * .08});
        cards[i].classList.add('yes');
        hop(cards[i]);
        animate(cards[1 - i], [{transform: 'none', opacity: 1}, {transform: `translateY(60px) rotate(${i ? -12 : 12}deg)`, opacity: 0}], {duration: 420, fill: 'forwards'});
        game.food.save({picks: {[f.id]: Math.min((game.food.picks()[f.id] ?? 0) + 1, 99)}});
        pips.children[n].classList.add('on');
        game.say(`${f.name}!`, {show: ''});
        await game.wait(1000);
        done();
      }}, photo(f, true), el('strong', {}, f.name)));
      table.replaceChildren(el('div.versus', {}, cards[0], el('span', {}, 'or'), cards[1]));
      cards.forEach((c, i) => animate(c, [{transform: `translateX(${i ? 80 : -80}px)`, opacity: 0}, {transform: 'none', opacity: 1}], {duration: 420}));
      game.say(`${pair[0].name}, or ${pair[1].name}?`, {show: 'Which one would you eat tonight?'});
    });
  }
  game.win();
}

async function dinner(game, foods) {
  const tastes = game.food.tastes(), rank = f => ({y: 0, t: 1, o: 2}[tastes[f.id]] ?? 3), meal = {};
  const spots = {main: el('div.spot.main'), side: el('div.spot.side'), treat: el('div.spot.treat')};
  const tray = el('div.tray', {role: 'img', 'aria-label': 'Your plate'}, Object.values(spots)), table = el('div.table');
  game.root.replaceChildren(tray, table);
  for (const [kind, ask] of [['main', 'Pick your dinner.'], ['side', 'Now something to go with it.'], ['treat', 'And a treat!']]) {
    const options = shuffle(foods.filter(f => f.kind === kind && tastes[f.id] !== 'n')).sort((a, b) => rank(a) - rank(b)).slice(0, 6);
    if (!options.length) options.push(...shuffle(foods.filter(f => f.kind === kind)).slice(0, 3));
    await new Promise(done => {
      let over = false;
      const menu = shuffle(options), row = el('div.menu', {}, menu.map((f, i) => el('button.food', {...listen(menu, i), async onclick() {
        if (over) return;
        over = true;
        meal[kind] = f;
        const pic = photo(f, true);
        spots[kind].replaceChildren(pic);
        sound('landed');
        animate(pic, [{transform: 'translateY(120px) scale(.6)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 460});
        game.say(f.name, {show: ''});
        await game.wait(900);
        done();
      }}, photo(f, true), el('strong', {}, f.name))));
      table.replaceChildren(row);
      game.say(game.ears ? `${ask} ${menu.map(f => f.name).join(', ')}.` : ask, {show: ask});
    });
  }
  game.food.save({wish: Object.fromEntries(Object.entries(meal).map(([k, f]) => [k, f.id]))});
  table.replaceChildren(el('p.sum', {}, `${meal.main.name}, ${meal.side.name.toLowerCase()} and ${meal.treat.name.toLowerCase()}`));
  hop(tray);
  game.say('What a dinner! Tell your grown-up what you made.');
  await game.wait(2600);
  game.win();
}

export default {
  id: 'taste', title: 'Taste test', levels: ['Do you like it?', 'This or that', 'Make a dinner'],
  async start(game) {
    let foods;
    try { foods = await load(game); } catch { game.say('The kitchen is closed right now. Check your internet and come back.'); return; }
    if (!game.live()) return;
    await [tasting, versus, dinner][game.level - 1](game, foods);
  }
};
