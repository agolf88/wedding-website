// The page itself: the dig, the games' stage, the rock collection, and who is playing.
import { animate, burst, calm, drawing, el, hop, shake, sound, store, voice } from './core.js';
import { ears } from './ears.js';
import { hands } from './hands.js';
import { ALL, ROCKS, model, mole, rockPicture } from './rocks.js';
import { AVATARS, head } from './avatars.js';
import { count, patterns, shapes } from './games/little.js';
import { quick } from './games/quick.js';
import { combine, report } from './games/quick-facts.js';
import { frames, sprint, tricks } from './games/math.js';
import { lights, robot } from './games/tech.js';
import taste from './games/taste.js';
import bake from './games/bake.js';
import peek from './games/peek.js';
import bells from './games/bells.js';
import magic from './games/magic.js';
import golf from './games/golf.js';
import shop from './games/shop.js';
import tictactoe from './games/tictactoe.js';
import lastrock from './games/lastrock.js';
import four from './games/four.js';

const GAMES = [count, shapes, patterns, peek, bells, taste, bake, tictactoe, lastrock, four, quick, frames, tricks, sprint, golf, magic, shop, robot, lights];
const FRESH = ['peek', 'bells', 'bake', 'golf', 'magic', 'shop'];      // wear a sticker until a level is won
const LAYER = {count: 'meadow', shapes: 'meadow', patterns: 'meadow', peek: 'meadow', bells: 'meadow', taste: 'kitchen', bake: 'kitchen', tictactoe: 'clay', lastrock: 'clay', four: 'clay', quick: 'stone', frames: 'stone', tricks: 'stone', sprint: 'stone', golf: 'stone', magic: 'stone', shop: 'stone', robot: 'core', lights: 'core'};
const $ = id => document.getElementById(id);
const API = '/kids-club/api/';

/* ---- who is playing, and what they have found ---- */
const GUEST = 'guest';
const empty = () => ({stars: {}, best: {}, math: [], tastes: {}, picks: {}, unsent: {}});
const read = id => ({...empty(), ...store.get('kids:v1:' + id)});
let me = null;                                            // what the server says, or null when nobody is signed in
let player, progress;
// Another tab may have saved since this one started, so its stars are kept too.
const save = () => store.set('kids:v1:' + player.id, join(progress, read(player.id)));
const starsOf = (stars, game) => stars[game] ?? 0;
const total = stars => GAMES.reduce((n, g) => n + [1, 2, 4].filter(b => starsOf(stars, g.id) & b).length, 0);

function join(into, from) {                               // stars only ever add up
  for (const [g, v] of Object.entries(from.stars ?? {})) into.stars[g] = (into.stars[g] ?? 0) | v;
  for (const [g, v] of Object.entries(from.best ?? {})) into.best[g] = Math.max(into.best[g] ?? 0, v);
  into.math = combine(into.math, from.math);
  return into;
}
function become(id, details) {
  everything = false;
  player = {id, name: '', avatar: 'mole', band: 'big', ...details};
  progress = read(id);
}
function guest() { become(GUEST, store.get('kids:v1:guest-look') ?? {}); }

async function ask(action, body) {
  if (body && me && ['stars', 'tastes', 'plays', 'profile', 'erase'].includes(action)) body = {...body, forPlayer: player.id};
  const response = await fetch(API + action, body === undefined ? {redirect: 'manual', cache: 'no-store'}
    : {method: 'POST', redirect: 'manual', keepalive: action === 'plays', headers: {'Content-Type': 'application/json', 'X-Kids': '1'}, body: JSON.stringify(body)});
  if (response.type === 'opaqueredirect') throw Object.assign(new Error('signed out'), {code: 'signed-out'});
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error), {code: data.error});
  return data;
}

let arrived;
async function load() {
  // Someone taken off the list goes back to the door. Otherwise a lost connection still lets them play on this device.
  try { me = await ask('me'); } catch (e) { me = null; if (e.code === 'approval') location.replace('/kids-club/ask/'); }
  arrived = true;
  if (!me) { guest(); show(); return; }
  become(me.player.id, me.player);
  const before = JSON.stringify([me.stars, me.best, me.math ?? []]);
  join(progress, me);
  // The server has the newest food answers, except for any this device couldn't send.
  progress.tastes = {...me.tastes, ...progress.unsent.tastes};
  progress.picks = {...me.picks, ...progress.unsent.picks};
  save();
  show();
  if (JSON.stringify([progress.stars, progress.best, progress.math]) !== before) sendStars();
  sendFood();
  sendPlays();
}
async function sendStars() {
  if (!me) return;
  try { await ask('stars', {stars: progress.stars, best: progress.best, math: progress.math}); } catch { /* sent again on the next visit */ }
}
/* What the family's own children play, so their grown-ups can see what's too easy, too hard or a favorite: game, level, won or not,
   seconds with the page open, slips, and the minute it began. Nobody else's games are recorded. */
const DRAFT = 'kids:v1:playing', playsOf = id => store.get('kids:v1:plays:' + id) ?? [];
let playing = null, sendingPlays = false, playsLater;
const seconds = p => Math.min(900, Math.round((p.ms + (p.since ? performance.now() - p.since : 0)) / 1000));
function keep(who, play) {
  if (play.w || play.s >= 5) store.set('kids:v1:plays:' + who, [...playsOf(who), play].slice(-100));
}
function started(game, level) {
  finished(0);
  if (player.managed) playing = {who: player.id, g: game.id, l: level, m: 0, at: Math.floor(Date.now() / 60000), ms: 0, since: document.hidden ? 0 : performance.now()};
}
function finished(w) {
  if (!playing) return;
  const {who, g, l, m, at} = playing;
  keep(who, {g, l, w, s: seconds(playing), m: Math.min(m, 99), at});
  playing = null;
  store.set(DRAFT, null);
  clearTimeout(playsLater);
  playsLater = setTimeout(sendPlays, 4000);
}
// A tablet often just goes dark in the middle of a game. The draft counts next time if nobody comes back to it.
function pausePlay(hidden) {
  if (!playing) return;
  if (!hidden) { playing.since = performance.now(); store.set(DRAFT, null); return; }
  playing.ms = seconds(playing) * 1000;
  playing.since = 0;
  const {who, g, l, m, at} = playing;
  store.set(DRAFT, {who, play: {g, l, w: 0, s: seconds(playing), m: Math.min(m, 99), at}});
}
{ const left = store.get(DRAFT); if (left) { keep(left.who, left.play); store.set(DRAFT, null); } }
async function sendPlays() {
  clearTimeout(playsLater);
  if (!me || !player.managed || sendingPlays) return;
  const who = player.id, sending = playsOf(who).slice(0, 40);
  if (!sending.length) return;
  sendingPlays = true;
  let sent = false;
  try { await ask('plays', {plays: sending}); sent = true; } catch (e) { sent = e.code === 'bad'; /* anything else waits for the next visit */ }
  if (sent) store.set('kids:v1:plays:' + who, playsOf(who).slice(sending.length));
  sendingPlays = false;
}
let later;
async function sendFood() {
  clearTimeout(later);
  if (!me || !Object.keys(progress.unsent).length) return;
  const sending = progress.unsent, who = progress;
  who.unsent = {};
  try { await ask('tastes', sending); } catch (e) {
    if (e.code !== 'bad') who.unsent = {tastes: {...sending.tastes, ...who.unsent.tastes}, picks: {...sending.picks, ...who.unsent.picks}, ...(who.unsent.wish || sending.wish ? {wish: who.unsent.wish ?? sending.wish} : {})};
  }
  if (who === progress) save();
}
const food = {
  tastes: () => progress.tastes, picks: () => progress.picks, extra: () => me?.foods ?? [],
  save({tastes = {}, picks = {}, wish}) {
    Object.assign(progress.tastes, tastes);
    Object.assign(progress.picks, picks);
    if (me) {
      const u = progress.unsent;
      progress.unsent = {tastes: {...u.tastes, ...tastes}, picks: {...u.picks, ...picks}, ...(wish || u.wish ? {wish: wish ?? u.wish} : {})};
      clearTimeout(later);
      later = setTimeout(sendFood, 15000);
    }
    save();
  }
};

/* ---- the dig ---- */
let everything = false;
function show() {
  document.body.dataset.band = player.band;
  $('fast-track').hidden = !(player.managed && player.band === 'big');
  document.body.classList.toggle('all', everything);
  const button = $('me');
  button.querySelector('.head').replaceChildren(head(player.avatar));
  button.querySelector('.who').textContent = player.name || (me ? 'My player' : 'Pick a player');
  $('sign').hidden = !!me || !arrived;
  button.toggleAttribute('data-waiting', !!me?.waiting);
  document.querySelectorAll('.tile').forEach(t => {
    const mask = starsOf(progress.stars, t.dataset.game), n = [1, 2, 4].filter(b => mask & b).length;
    t.querySelectorAll('.digs i').forEach((d, i) => d.classList.toggle('on', !!(mask & 1 << i)));
    t.toggleAttribute('data-new', FRESH.includes(t.dataset.game) && !mask);
    t.setAttribute('aria-description', `${n} of 3 rocks found`);
  });
  if (shelfSeen) shelf();
}

let shelfSeen = false;
function shelf() {
  const found = total(progress.stars);
  $('tally').textContent = found ? `You’ve found ${found} of ${ALL.length}. Tap one to pick it up.` : 'Win a level to dig up the first one.';
  $('slots').replaceChildren(...ALL.map(rock => {
    const have = starsOf(progress.stars, rock.game) & 1 << rock.level - 1, game = GAMES.find(g => g.id === rock.game);
    return have
      ? el('button.slot', {'aria-label': rock.name, onclick: () => hold(rock)}, rockPicture(rock, 120))
      : el('a.slot', {href: `#/play/${rock.game}/${rock.level}`, 'aria-label': `A hidden rock. Win ${game.title}, level ${rock.level}`}, rockPicture({...rock, c: '#4d3c55', hidden: true}, 120));
  }));
}

const CROSS = '<path fill="none" stroke="currentColor" stroke-width="13" stroke-linecap="round" d="m22 22 56 56m0-56L22 78"/>';
const closer = dialog => el('button.round.close', {'aria-label': 'Close', 'data-say': 'close', onclick: () => dialog.close()}, drawing(CROSS));
function spinning(rock, dialog) {
  const canvas = el('canvas.find', {width: 512, height: 512, role: 'img', 'aria-label': rock.name}), m = model(canvas, rock, {zoom: 3.9});
  m.spin();
  dialog.addEventListener('close', () => m.stop(), {once: true});
  return canvas;
}
function hold(rock) {
  const d = $('rock');
  d.replaceChildren(closer(d), el('div.dug', {}, spinning(rock, d), el('h2', {id: 'rock-title'}, rock.name), el('p', {}, rock.fact)));
  d.showModal();
  sound('toss');
  speakIn(d, `${rock.name}. ${rock.fact}`);
}

/* ---- playing ---- */
let run = null, cameFrom = null, digby;
const speak = (text, shown = text) => {
  if (shown) { $('line').textContent = shown; run.last = text; }
  hands.asked();
  voice.say(text);
};
// What a dialog says, so it can be said again.
let lastIn = '';
const speakIn = (dialog, text) => { lastIn = text; hands.asked(); voice.say(text); };
function begin(level) {
  const {game} = run;
  if (run.token) run.token.live = false;
  voice.stop();
  hands.want(null);
  sendFood();
  const token = run.token = {live: true};
  run.level = level;
  started(game, level);
  const root = el(`div.game.game-${game.id}`);
  $('arena').replaceChildren(root);
  $('levels').replaceChildren(...game.levels.map((name, i) => el('button', {'aria-pressed': String(i + 1 === level), 'data-say': `level ${['one', 'two', 'three'][i]}`, onclick: () => begin(i + 1)},
    el(`i${starsOf(progress.stars, game.id) & 1 << i ? '.on' : ''}`, {'aria-hidden': 'true'}), name)));
  Promise.resolve(game.start({
    root, level, food, math: progress.math, band: player.band, ears: ears.on,
    live: () => token.live,
    slip() { if (token.live && playing) playing.m++; },
    want: spec => { if (token.live) hands.want(spec && {...spec, live: () => token.live}); },
    wait: ms => new Promise(done => setTimeout(() => { if (token.live) done(); }, ms)),
    say(text, {show, then} = {}) { if (token.live) speak(then ? `${text} ${then}` : text, show ?? (then ? `${text} ${then}` : text)); },
    best(score) {
      const old = progress.best[game.id] ?? 0;
      if (score <= old) return false;
      progress.best[game.id] = Math.min(score, 99);
      save();
      return old > 0;
    },
    win(marks) {
      if (!token.live) return;
      token.live = false;
      if (game === quick && playing) playing.m = [...marks].filter(c => c === 'h').length;
      finished(1);
      if (game === quick) {
        const recent = combine(progress.math, read(player.id).math);
        progress.math = combine(recent, [{n: (recent.at(-1)?.n ?? 0) + 1, marks}]);
      }
      prize(game, level);
    }
  })).catch(error => { console.error(error); if (token.live) speak('Oops, that broke. Try again!'); });
}
const nextLevel = id => { const mask = starsOf(progress.stars, id); return player.band === 'little' ? (mask & 1 ? (mask & 2 ? 3 : 2) : 1) : [1, 2, 3].find(l => !(mask & 1 << l - 1)) ?? 3; };

function prize(game, level) {
  const bit = 1 << level - 1, fresh = !(starsOf(progress.stars, game.id) & bit), rock = ROCKS[game.id][level - 1];
  progress.stars[game.id] = starsOf(progress.stars, game.id) | bit;
  save();
  sendStars();
  sendFood();
  digby?.jump();
  const d = $('prize'), buttons = el('div.row', {},
    level < 3 ? el('button.go', {'data-say': 'next|next level|yes', onclick() { d.close(); begin(level + 1); }}, 'Next level') : el('button.go', {'data-say': 'new game|next|pick a new game|yes', onclick() { d.close(); leave(); }}, 'Pick a new game'),
    el('button.quiet', {'data-say': 'play again|again', onclick() { d.close(); begin(level); }}, 'Play again'));
  const reveal = first => {
    d.replaceChildren(closer(d), el('div.dug', {}, spinning(rock, d), el('h2', {id: 'prize-title'}, first ? `${rock.name}!` : 'You did it again!'), el('p', {}, first ? rock.fact : `${rock.name} is already in your collection.`), buttons));
    const canvas = d.querySelector('.find');
    animate(canvas, [{transform: 'scale(.2) rotate(-90deg)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 700, easing: 'cubic-bezier(.34, 1.56, .64, 1)'});
    const b = canvas.getBoundingClientRect();
    burst(b.x + b.width / 2, b.y + b.height / 2);
    sound('paid');
    speakIn(d, `${first ? `You found ${rock.name}! ${rock.fact}` : 'You did it again!'}${ears.on ? ` Say ${level < 3 ? 'next' : 'new game'}, or play again.` : ''}`);
    buttons.firstChild.focus({preventScroll: true});
  };
  if (!d.open) d.showModal();
  if (!fresh) { reveal(false); return; }
  let hits = 0;
  const boulder = el('button.boulder', {'aria-label': 'Tap the rock to crack it open', 'data-hits': '0', 'data-bang': true, 'data-say': 'crack|smash|bang|boom|dig', onclick() {
    hits++;
    boulder.dataset.hits = hits;
    const b = boulder.getBoundingClientRect();
    burst(b.x + b.width / 2, b.y + b.height / 2, ['#8d99a0', '#5d6a72', '#c9d1d4'], 10 * hits);
    sound(hits < 3 ? 'crinkle' : 'landed', {pitch: 1 - hits * .1});
    if (hits >= 3) { d.removeEventListener('cancel', open); reveal(true); } else shake(boulder);
  }}, drawing('<path class="body" fill="#8d99a0" stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round" d="m18 84-10-30 14-32 32-12 28 18 10 34-16 24Z"/><path class="body" fill="#a9b4ba" d="m24 28 28-12 18 12-26 10Z"/><path class="c1" fill="none" stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round" d="m46 12 6 18-12 14 10 14"/><path class="c2" fill="none" stroke="#1d2b2a" stroke-width="4" stroke-linejoin="round" d="m50 58-14 12 4 16M50 58l20 8 18-6M40 44 16 40"/>'));
  const open = e => { e.preventDefault(); d.removeEventListener('cancel', open); reveal(true); };   // Escape opens it too, so nothing is lost
  d.addEventListener('cancel', open);
  const how = ears.on ? 'Clap three times to crack it open!' : 'Tap the rock three times.';
  d.replaceChildren(el('div.dug', {}, el('h2', {id: 'prize-title'}, 'You dug something up!'), boulder, el('p', {}, how)));
  boulder.focus({preventScroll: true});
  sound('boot');
  speakIn(d, `You dug something up! ${how}`);
}

function paint(change, from) {
  const box = from?.getBoundingClientRect();
  document.documentElement.style.setProperty('--x', box ? `${box.x + box.width / 2}px` : '50%');
  document.documentElement.style.setProperty('--y', box ? `${box.y + box.height / 2}px` : '50%');
  if (!document.startViewTransition || calm.matches) { change(); return Promise.resolve(); }
  const t = document.startViewTransition(change);
  t.ready.catch(() => {});
  return t.updateCallbackDone.catch(() => {});
}
let here = null;
function route() {
  if (!arrived || location.hash === here) return;                     // a hash change arrives as two events
  here = location.hash;
  const [, id, level] = /^#\/play\/([a-z]+)(?:\/([123]))?$/.exec(location.hash) ?? [];
  const game = GAMES.find(g => g.id === id);
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  touring++;
  if (game) {
    const from = document.activeElement?.closest?.('.tile, .slot');
    if (!run) cameFrom = {y: scrollY, id};
    if (run?.token) run.token.live = false;
    run = {game, last: ''};
    paint(() => {
      ['home', 'grownups'].forEach(k => { $(k).hidden = true; });
      document.querySelector('.bar').hidden = true;
      $('play').hidden = false;
      $('play').dataset.layer = LAYER[id];
      $('play-title').textContent = game.title;
      document.title = `${game.title}, Kids zone`;
      scrollTo(0, 0);
      digby ??= mole($('coach'));
      begin(Number(level) || nextLevel(id));
    }, from).then(() => $('play-title').focus({preventScroll: true}));
    return;
  }
  if (run) {
    if (run.token) run.token.live = false;
    finished(0);
    run = null;
    atHome();
    voice.stop();
    sendFood();
    paint(() => {
      $('arena').replaceChildren();
      $('play').hidden = true;
      ['home', 'grownups'].forEach(k => { $(k).hidden = false; });
      document.querySelector('.bar').hidden = false;
      document.title = 'Kids zone';
      show();
      if (cameFrom.y) scrollTo(0, cameFrom.y);
      else document.querySelector(`.tile[data-game=${cameFrom.id}]`)?.scrollIntoView({block: 'center', behavior: 'instant'});
    }).then(() => document.querySelector(`.tile[data-game=${cameFrom.id}]`)?.focus({preventScroll: true})).then(() => { if (ears.on) tour(layers().findIndex(l => l.querySelector(`[data-game=${cameFrom.id}]`))); });
  }
  if (location.hash === '#hello') { history.replaceState(null, '', location.pathname); here = ''; people(); }
}
function leave() { history.pushState(null, '', location.pathname); route(); }

/* ---- choosing a player, signing in, and a grown-up playing as their child ---- */
const TROUBLE = {
  wrong: 'That passcode isn’t right. Try again.', locked: 'Too many tries. Wait 15 minutes, then try again.', bad: 'Use 4 to 8 numbers.',
  'player-changed': 'The player changed in another tab. Reload before playing.',
  'signed-out': 'You’re signed out. Close this and sign in again.', 'no-passcode': 'Set a passcode first.'
};
const trouble = e => TROUBLE[e.code] ?? 'That didn’t save. Check your internet and try again.';
const picker = (cls, options, now, choose) => {
  const box = el(`div.${cls}`, {role: 'group'});
  box.append(...options.map(([value, label, ...inside]) => el('button', {'aria-label': label, 'aria-pressed': String(value === now), onclick(e) {
    box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
    sound('plop');
    choose(value);
  }}, ...inside)));
  return box;
};
let lookLater;
function look(change) {
  Object.assign(player, change);
  everything = false;
  if (!me) store.set('kids:v1:guest-look', {avatar: player.avatar, band: player.band});
  else {
    const mine = {avatar: player.avatar, band: player.band};
    clearTimeout(lookLater);
    lookLater = setTimeout(() => ask('profile', mine).catch(() => {}), 700);
  }
  show();
}
const code = (name, label, onenter) => el('label.field', {}, label, el('input', {type: 'password', name, inputMode: 'numeric', autocomplete: 'off', maxLength: 8, onkeydown(e) { if (e.key === 'Enter') onenter(); }}));

async function switchTo(id, passcode, note) {
  try {
    clearTimeout(lookLater);
    await sendFood();
    await sendPlays();
    await ask('switch', {player: id, passcode});
  } catch (e) { note.textContent = trouble(e); shake(note); return; }
  await load();
  sound('paid');
  const d = $('player');
  if (id === null) { people(); return; }
  d.close();
  voice.say(`Hi ${player.name}!`);
  const b = $('me').getBoundingClientRect();
  hop($('me'));
  burst(b.x + b.width / 2, b.y + b.height / 2, undefined, 30);
}
function grownup() {
  const note = el('p.trouble', {role: 'alert'}), spot = el('div');
  const passcode = change => {
    const old = change && code('old', 'Passcode now', () => set()), fresh = code('fresh', 'New passcode, 4 to 8 numbers', () => set());
    async function set() {
      note.textContent = '';
      try { await ask('passcode', {passcode: fresh.querySelector('input').value, ...(change ? {old: old.querySelector('input').value} : {})}); } catch (e) { note.textContent = trouble(e); shake(note); return; }
      me.hasPasscode = true;
      people();
    }
    spot.replaceChildren(...[old, fresh, el('button.go', {onclick: set}, 'Save passcode')].filter(Boolean));
    spot.querySelector('input').focus();
  };
  const playAs = kid => {
    note.textContent = '';
    const go = () => switchTo(kid.id, input.querySelector('input').value, note), input = code('passcode', `Passcode to play as ${kid.name}`, go);
    spot.replaceChildren(input, el('button.go', {onclick: go}, `Play as ${kid.name}`));
    input.querySelector('input').focus();
  };
  const section = el('section', {}, el('h3', {}, 'Your children'), el('div.kids-list', {}, me.children.map(kid => el('div.kid', {}, head(kid.avatar),
    el('div', {}, el('strong', {}, kid.name), `${total(kid.stars)} of ${ALL.length} rocks`),
    el('button.quiet', {disabled: !me.hasPasscode, 'aria-label': `Play as ${kid.name}`, onclick: () => playAs(kid)}, 'Play'),
    kid.band === 'big' || kid.math?.length ? el('p.math-note', {}, report(kid.math)) : null))));
  const tools = el('section', {}, spot, note, me.hasPasscode ? el('button.linkish', {onclick: () => passcode(true)}, 'Change the passcode') : null);
  if (!me.hasPasscode) { passcode(false); spot.prepend(el('p', {}, 'Set a passcode first. You’ll type it whenever you hand the game to a child.')); }
  const door = me.waiting === undefined ? null : el('section', {}, el('h3', {}, 'Who can play'), el('p.small', {}, me.waiting ? `${me.waiting} ${me.waiting === 1 ? 'person is' : 'people are'} waiting for you.` : 'Invite people, or see who’s let in.'),
    el('div.row', {}, el(me.waiting ? 'a.go' : 'a.quiet', {href: '/kids-club/people/'}, me.waiting ? 'See who’s asking' : 'Manage people')));
  return [me.waiting && door, section, tools, !me.waiting && door, el('section', {}, el('h3', {}, 'Dinner'), el('p.small', {}, 'See what they like, plan the week and get a shopping list.'), el('div.row', {}, el('a.go', {href: '/kids-club/dinner/'}, 'Open the dinner plan')))];
}
function people() {
  const d = $('player'), parts = [];
  const looks = [el('section', {}, el('h3', {}, 'Pick your picture'), picker('heads', AVATARS.map(a => [a, a, head(a)]), player.avatar, avatar => look({avatar}))),
    !player.managed && el('section', {}, el('h3', {}, 'How old are you?'), picker('bands', [['little', '2 to 4', '2 to 4'], ['big', '5 or older', '5 or older']], player.band, band => look({band})))];
  const left = me ? read(GUEST) : null, waiting = left && total(left.stars);
  if (me?.switched) {
    const note = el('p.trouble', {role: 'alert'});
    parts.push(el('h2', {id: 'player-title'}, `Hi ${player.name}!`), ...looks, el('section', {}, el('button.quiet', {onclick: () => switchTo(null, undefined, note)}, 'Back to grown-up'), note));
  } else if (me) {
    parts.push(el('h2', {id: 'player-title'}, player.name ? `Hi ${player.name}!` : 'You’re signed in'));
    if (me.grownup) parts.push(...grownup().filter(Boolean));
    parts.push(...looks);
    if (waiting) parts.push(el('section', {}, el('button.quiet', {onclick() {
      join(progress, left);
      store.set('kids:v1:guest', empty());
      save(); sendStars(); show(); people();
      sound('paid');
    }}, `Add the ${waiting} ${waiting === 1 ? 'rock' : 'rocks'} found on this device`)));
    const erase = el('button.linkish', {async onclick() {
      if (erase.dataset.sure !== '1') { erase.dataset.sure = '1'; erase.textContent = 'Tap again to erase your rocks and answers for good'; return; }
      try { await ask('erase', {}); } catch (e) { erase.textContent = trouble(e); return; }
      store.set('kids:v1:' + player.id, progress = empty()); store.set('kids:v1:plays:' + player.id, []); await load(); people();
    }}, 'Erase what I saved');
    parts.push(el('section.row', {}, el('a.linkish', {href: '/cdn-cgi/access/logout'}, 'Sign out'), erase));
  } else {
    parts.push(el('h2', {id: 'player-title'}, 'Who’s playing?'), ...looks,
      el('section', {}, el('p', {}, 'Your player didn’t load, so new rocks stay on this device for now. Ask a grown-up to sign in again.'), el('div.row', {}, el('a.go', {href: '/kids-club/'}, 'Sign in with Google'))));
  }
  d.replaceChildren(closer(d), ...parts);
  if (!d.open) d.showModal();
}

/* ---- playing without a mouse: the mole listens ---- */
const CALLED = {count: 'ladybugs', shapes: 'colors and shapes', patterns: 'patterns', peek: 'hide and seek', bells: 'rainbow bells', taste: 'taste test', bake: 'cupcake shop', tictactoe: 'tic tac toe', lastrock: 'last rock', four: 'four in a row', quick: 'quick math', frames: 'flash frames', tricks: 'math tricks', sprint: 'rocket sums', golf: 'golf sums', magic: 'mind reader', shop: 'rock shop', robot: 'digger bot', lights: 'secret lights'};
const layers = () => [...document.querySelectorAll('.layer')].filter(l => l.checkVisibility());
let touring = 0, stop = 0;
// Reads out the games in one layer, hopping each as it is named.
async function tour(n) {
  const mine = ++touring, all = layers();
  stop = (Math.max(n, 0) + all.length) % all.length;
  const layer = all[stop], still = () => mine === touring && !run && ears.on;
  atHome();
  layer.scrollIntoView({block: 'start', behavior: calm.matches ? 'auto' : 'smooth'});
  hands.asked();
  voice.stop();
  voice.hold = true;
  await voice.say('What do you want to play?');
  for (const tile of layer.querySelectorAll('.tile')) {
    if (!still()) break;
    hop(tile);
    await Promise.all([voice.say(CALLED[tile.dataset.game]), new Promise(r => setTimeout(r, 500))]);
  }
  if (still() && all.length > 1) await voice.say('Or say more.');
  if (mine === touring) voice.hold = false;
  hands.asked();
}
const HOME = {more: () => tour(stop + 1), 'more games': () => tour(stop + 1), 'go back': () => tour(stop - 1), hello: () => $('digby').click(), 'my rocks': rocks};
function rocks() {
  touring++;
  document.querySelector('.shelf').scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth'});
  const found = total(progress.stars);
  voice.say(found ? `You’ve found ${found} ${found === 1 ? 'rock' : 'rocks'}! Say more to hear the games.` : 'No rocks yet. Win a level to dig one up! Say more to hear the games.');
}
function atHome() { hands.want({words: Object.keys(HOME), live: () => !run, on: list => HOME[list.at(-1)]()}); }

const STATES = {off: 'Play by talking', waking: 'Waking up my ears', on: 'I’m listening', asleep: 'Napping. Tap or press any key'};
const DEAF = {no: 'I can’t hear you yet. Ask a grown-up to allow the microphone.', none: 'I can’t find a microphone. You can use the arrow keys and the space bar.', broken: 'My ears didn’t load. Check your internet and try again.'};
let captionLater;
function caption(text, ms) {
  $('heard').textContent = text;
  $('heard').classList.toggle('idle', text === STATES.off);
  clearTimeout(captionLater);
  if (ms) captionLater = setTimeout(() => { $('heard').textContent = ears.on ? '' : STATES[ears.state]; }, ms);
}
ears.onstate = () => {
  const {state} = ears, b = $('ear');
  document.body.dataset.ears = state;
  b.setAttribute('aria-pressed', String(state === 'on'));
  b.setAttribute('aria-label', state === 'on' ? 'Stop listening' : 'Play by talking');
  b.style.setProperty('--got', ears.progress);
  $('listen').lastChild.textContent = state === 'on' ? 'Hear the games' : state === 'waking' ? 'Waking up…' : 'Play by talking';
  caption(state === 'waking' && ears.progress < 1 ? `${STATES.waking}, ${Math.round(ears.progress * 100)}%` : STATES[state], state === 'on' ? 2500 : 0);
};
ears.onlevel = () => { $('ear').style.setProperty('--loud', ears.level); $('ear').classList.toggle('open', !voice.busy); };
async function wake() {
  if (ears.on || ears.state === 'waking') return;
  if (voice.quiet) { voice.toggle(); quiet(); }
  voice.say('One moment. I’m waking up my ears!');
  const wrong = await ears.wake();
  if (wrong) { ears.wanted = false; caption(DEAF[wrong], 9000); voice.say(DEAF[wrong]); return; }
  if (!ears.on) return;
  sound('perk');
  hands.plan();
  if (document.querySelector('dialog[open]')) return;
  if (run) begin(run.level); else {
    await voice.say($('fast-track').hidden ? 'Now I can hear you!' : 'Say quick math for a challenge!');
    if (!run) tour($('fast-track').hidden ? 0 : layers().findIndex(l => l.classList.contains('stone')));
  }
}
hands.onwake = wake;
hands.onsleep = () => voice.say('I’ll take a nap. Tap or press any key to wake me up.');
hands.onheard = text => { touring++; voice.hold = false; if (ears.on) caption(`I heard “${text}”`, 2500); };
hands.onmiss = text => { hands.asked(); sound('bump'); voice.say(`I heard ${text}. Look again!`); };
hands.onnudge = () => { if (document.querySelector('dialog[open]')) voice.say(lastIn); else if (run) voice.say(run.last); else tour(stop); };
$('ear').addEventListener('click', () => { if (ears.on || ears.state === 'waking') { voice.stop(); ears.off(); if (run?.token.live) begin(run.level); } else wake(); });
$('listen').addEventListener('click', () => (ears.on ? tour(0) : wake()));
// Someone who played by talking last time only has to press something. Sound can't start before that.
addEventListener('click', e => { if ((ears.state === 'asleep' || ears.wanted && ears.state === 'off') && e.isTrusted && !e.target.closest?.('#ear, #listen, dialog, .bar')) wake(); });
// Keeps the microphone button above an open prize.
new MutationObserver(() => { if ($('ear-spot').matches(':popover-open')) $('ear-spot').hidePopover(); $('ear-spot').showPopover?.(); })
  .observe(document.body, {subtree: true, attributes: true, attributeFilter: ['open']});
document.querySelectorAll('.tile').forEach(t => { t.dataset.say = {count: 'ladybugs|lady bugs|the ladybugs|ladybug', shapes: 'colors and shapes|colors|shapes', patterns: 'patterns|pattern|what comes next', peek: 'hide and seek|hide', bells: 'rainbow bells|bells|music', bake: 'cupcake shop|cupcakes|cupcake', taste: 'taste test|food', tictactoe: 'tic tac toe', lastrock: 'last rock', four: 'four in a row', quick: 'quick math|quick|math', frames: 'flash frames|frames', tricks: 'math tricks|tricks', sprint: 'rocket sums|rocket', golf: 'golf sums|golf', magic: 'mind reader|magic', shop: 'rock shop|shop', robot: 'digger bot|robot', lights: 'secret lights|lights'}[t.dataset.game]; });

/* ---- start ---- */
guest();
show();
atHome();
const loading = load();
const hero = mole(document.querySelector('.digby canvas'));
$('digby').addEventListener('click', () => {
  const words = hero?.line() ?? 'Let’s dig!', bubble = document.querySelector('.bubble');
  hero?.jump();
  bubble.textContent = words;
  sound('boot', {pitch: 1.3});
  voice.say(words);
  clearTimeout(bubble.timer);
  bubble.timer = setTimeout(() => { bubble.textContent = ''; }, 2600);
});
document.querySelectorAll('.fossil').forEach(f => f.addEventListener('click', () => {
  sound('crinkle');
  animate(f, [{transform: 'none'}, {transform: 'rotate(-14deg) scale(1.2)'}, {transform: 'rotate(12deg) scale(1.2)'}, {transform: 'none'}], {duration: 600});
  voice.say(f.dataset.fact);
  document.querySelector('.fact')?.remove();
  const note = el('p.fact', {role: 'status'}, f.dataset.fact);
  f.parentElement.append(note);
  const at = f.offsetLeft + f.offsetWidth / 2;
  note.style.left = `${Math.max(12, Math.min(at - note.offsetWidth / 2, f.parentElement.offsetWidth - note.offsetWidth - 12))}px`;
  note.style.bottom = `${f.parentElement.offsetHeight - f.offsetTop + 10}px`;
  animate(note, [{transform: 'translateY(16px) scale(.8)', opacity: 0}, {transform: 'none', opacity: 1}], {duration: 300});
  setTimeout(() => note.remove(), 6000);
}));
const quiet = () => { $('quiet').setAttribute('aria-pressed', String(voice.quiet)); $('quiet').setAttribute('aria-label', voice.quiet ? 'Turn sound on' : 'Turn sound off'); };
quiet();
$('quiet').addEventListener('click', () => { voice.toggle(); quiet(); sound('plop'); });
$('again').addEventListener('click', () => { hop($('again'), 8); if (run?.last) { hands.asked(); voice.say(run.last); } });
$('back').addEventListener('click', leave);
$('me').addEventListener('click', () => loading.then(people));
$('sign').addEventListener('click', () => loading.then(people));
$('more').addEventListener('click', () => { everything = true; show(); });
$('dig-in').addEventListener('click', e => { e.preventDefault(); document.querySelector('.meadow').scrollIntoView({behavior: calm.matches ? 'auto' : 'smooth'}); document.querySelector('.tile').focus({preventScroll: true}); });
$('prize').addEventListener('close', () => { voice.stop(); if (run?.token && !run.token.live && !$('play').hidden) queueMicrotask(() => { if (run?.token && !run.token.live) begin(run.level); }); });
$('rock').addEventListener('close', () => voice.stop());
document.querySelectorAll('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && d.id !== 'prize') d.close(); }));
new IntersectionObserver(([e], o) => { if (e.isIntersecting) { shelfSeen = true; shelf(); o.disconnect(); } }, {rootMargin: '600px'}).observe($('slots'));
addEventListener('hashchange', route);
addEventListener('popstate', route);
document.addEventListener('visibilitychange', () => { pausePlay(document.hidden); if (document.hidden) { voice.stop(); ears.sleep(); sendFood(); sendPlays(); } });
$('ear-spot').showPopover?.();
ears.onstate();
if (ears.wanted) { ears.load().catch(() => {}); caption('Tap or press any key, then talk to me!'); }
loading.then(route);
