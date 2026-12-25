// Golf sums: each club goes an exact distance. Going past the flag and coming back is often the clever way.
import { animate, el, hop, pick, range, rounds, sound } from '../core.js';
import { number } from '../words.js';

const SETUP = {1: {clubs: [10, 5, 1], holes: [[9, 11], [14, 19], [6, 16]]}, 2: {clubs: [20, 10, 5, 1], holes: [[19, 21], [29, 39], [34, 45, 49]]}, 3: {clubs: [25, 10, 5, 1], holes: [[35, 40, 45], [55, 60, 65], [70, 80, 85]]}};
// Every shot heads for the flag, from either side. Water costs the shot and sends the ball back.
export const land = (ball, club, hole) => ball + (ball < hole ? club : -club);
export function route(ball, hole, clubs, water = []) {
  const from = new Map([[ball, null]]), line = [ball];
  while (line.length) {
    const here = line.shift();
    if (here === hole) { const out = []; for (let at = hole; from.get(at); at = from.get(at)[0]) out.unshift(from.get(at)[1]); return out; }
    for (const club of clubs) {
      const next = land(here, club, hole);
      if (next < 0 || from.has(next) || water[0] <= next && next <= water[1]) continue;
      from.set(next, [here, club]);
      line.push(next);
    }
  }
  return null;
}
// Every pond that spoils the usual way in, as long as another way in stays short.
export function ponds(hole, clubs) {
  const plain = route(0, hole, clubs), out = [];
  let at = 0;
  for (const club of plain.slice(0, -1)) {
    at = land(at, club, hole);
    for (const water of [[at - 1, at + 1], [at - 2, at], [at, at + 2]]) {
      if (water[0] < 1 || hole >= water[0] - 1 && hole <= water[1] + 1) continue;
      const other = route(0, hole, clubs, water);
      if (other && other.length <= plain.length + 1) out.push(water);
    }
  }
  return out;
}
const shots = n => `${n} ${n === 1 ? 'shot' : 'shots'}`;

export default {
  id: 'golf', title: 'Golf sums', levels: ['Short holes', 'Long holes', 'Watch the water'],
  async start(game) {
    const {level} = game, {clubs, holes} = SETUP[level];
    await rounds(game, 3, ({i, table, check}) => {
      const hole = pick(holes[i]), water = level === 3 ? pick(ponds(hole, clubs)) : [], par = route(0, hole, clubs, water).length, end = hole + clubs[0], gap = end < 35 ? 5 : 10;
      let ball, count, busy, retried = false;
      const x = n => `${3 + n / end * 94}%`;
      const dot = el('i.ball'), flag = el('b.flag', {'--at': x(hole)}, el('span', {}, String(hole)));
      const course = el('div.fairway', {role: 'img', 'aria-label': `The flag is at ${hole}`}, range(Math.floor(end / gap) + 1).map(t => el('small', {'--at': x(t * gap)}, end > 60 && t % 2 ? '' : String(t * gap))),
        water.length ? el('i.pond', {'--at': x(water[0] - .5), '--wide': `${(water[1] - water[0] + 1) / end * 94}%`}) : null, flag, dot);
      const where = el('p.sum'), bag = el('div.choices', {}, clubs.map(club => el('button.choice', {'aria-label': `Hit it ${club}`, 'data-say': `${number(club)}|hit ${number(club)}`, onclick: () => hit(club)}, String(club))));
      const hint = el('button.quiet', {'data-say': 'hint|help|help me', onclick() {
        if (busy) return;
        game.slip();
        const [club] = route(ball, hole, clubs, water), next = land(ball, club, hole);
        game.say(next === hole ? `You need ${Math.abs(hole - ball)}. Hit the ${club}!` : (next > hole) !== (ball > hole) ? `Hit the ${club}. You’ll go ${Math.abs(next - hole)} too far. Then come back!` : `Hit the ${club}. That puts you on ${next}.`);
      }}, 'Give me a hint');
      const show = () => { dot.style.setProperty('--at', x(ball)); where.textContent = level === 1 ? `${Math.abs(hole - ball)} to go` : `Ball at ${ball}, flag at ${hole}`; };
      function tee(text) { ball = 0; count = 0; busy = false; show(); game.say(text); }
      async function hit(club) {
        if (busy) return;
        busy = true;
        count++;
        const from = dot.getBoundingClientRect().x, start = ball, next = land(ball, club, hole);
        const wet = water.length && next >= water[0] && next <= water[1], off = next < 0;
        ball = Math.max(0, next);
        show();
        sound('toss');
        const d = from - dot.getBoundingClientRect().x;
        await animate(dot, [{transform: `translateX(${d}px)`}, {transform: `translate(${d / 2}px, -${club > 1 ? 74 : 8}px)`, easing: 'ease-in'}, {transform: 'none'}], {duration: club > 1 ? 800 : 420, easing: 'ease-out'});
        if (!game.live()) return;
        if (wet || off) {
          sound('bump');
          game.slip();
          game.say(wet ? `Splash! ${next} is in the water. Try another club.` : 'Too far back! Try a smaller club.');
          await game.wait(900);
          ball = start;
          show();
          busy = false;
          return;
        }
        if (ball === hole) {
          sound('paid');
          hop(flag);
          if (count > par + 1 && !retried) {
            retried = true;
            game.slip();
            game.say(`It’s in! That took ${shots(count)}. I can do it in ${par}. Can you?`);
            await game.wait(3600);
            tee(`Flag at ${hole}. Try it in ${shots(par)}.`);
            return;
          }
          game.say(count <= par ? `In the hole in ${shots(count)}! Nobody can do it in fewer.` : `In the hole in ${shots(count)}!`);
          await game.wait(2200);
          check(true);
          return;
        }
        sound('tick');
        const past = ball > hole;
        game.say(level === 1 ? `${past ? 'Past the flag! Come back' : 'Now you need'} ${Math.abs(hole - ball)}.` : past ? `You’re on ${ball}. That’s past the flag!` : `You’re on ${ball}.`);
        busy = false;
      }
      table.append(course, where, bag, hint);
      tee(i ? `The flag is at ${hole}.${water.length ? ' Mind the water!' : ''}` : `Pick how far to hit it. Land right on ${hole}!`);
    });
    game.win();
  }
};
