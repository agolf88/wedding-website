// The grown-up side of the Taste test: a week of dinners, a shopping list, and what each child said.
import { el, sound, store } from '/kids/js/core.js';

const $ = id => document.getElementById(id);
const API = '/kids-club/api/dinner', TICKS = 'kids:v1:bought';
const list = names => (names.length < 3 ? names.join(' and ') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1));
let data, busy = false;

async function call(body) {
  const response = await fetch(API, body ? {method: 'POST', redirect: 'manual', headers: {'Content-Type': 'application/json', 'X-Kids': '1'}, body: JSON.stringify(body)} : {redirect: 'manual', cache: 'no-store'});
  if (response.type === 'opaqueredirect') { location.reload(); throw new Error('signed-out'); }
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(reply.error ?? 'busy');
  return reply;
}
async function send(body, then) {
  if (busy) return;
  busy = true;
  $('trouble').textContent = '';
  document.body.setAttribute('aria-busy', 'true');
  try { await flush(); data = await call(body); show(); then?.(); } catch (e) {
    $('trouble').textContent = e.message === 'empty' ? 'Type at least one food first.' : 'That didn’t save. Wait a moment and try again.';
    $('trouble').scrollIntoView({block: 'nearest'});
  }
  busy = false;
  document.body.removeAttribute('aria-busy');
}

/* Kitchen taps are gathered up and saved together. */
let taps = new Map(), later;
async function flush() {
  clearTimeout(later);
  const now = taps;
  taps = new Map();
  for (const have of [true, false]) {
    const ids = [...now].filter(([, v]) => v === have).map(([id]) => id);
    if (ids.length) data = await call({do: 'kitchen', ids, have});
    if (ids.length && have && [...now.values()].includes(false)) await new Promise(r => setTimeout(r, 1100));
  }
}
function tap(id, have) {
  taps.set(id, have);
  clearTimeout(later);
  later = setTimeout(() => flush().then(show).catch(() => { $('trouble').textContent = 'Your kitchen didn’t save. Reload the page and try again.'; }), 1500);
}

const plate = n => (n.main.startsWith('x-') ? el('span.plate.noted', {}, n.name) : el('img.plate', {src: `/kids/food/${n.main}.webp`, alt: '', width: 440, height: 440, loading: 'lazy'}));
function day(i) {
  const d = new Date(data.start);
  d.setDate(d.getDate() + i);
  const today = new Date().toDateString() === d.toDateString();
  return (today ? 'Tonight, ' : '') + d.toLocaleDateString('en-US', {weekday: 'long', month: 'short', day: 'numeric'});
}
function week() {
  const nights = data.nights;
  $('week').replaceChildren(...(nights.length ? nights.map((n, i) => el('li.night', {}, plate(n), el('div', {},
    el('p.day', {}, day(i), n.ready ? el('span.ready', {}, 'You have what you need') : null),
    el('h3', {}, n.name),
    el('p', {}, n.where ? ['Eat out or order in: ', n.where.url ? el('a', {href: n.where.url, target: '_blank', rel: 'noopener noreferrer'}, n.where.name) : n.where.name, '.'] : [n.sideNames.length ? `With ${list(n.sideNames.map(s => s.toLowerCase()))}. ` : '', `About ${n.mins} minutes.`], n.treatName ? ` Treat: ${n.treatName.toLowerCase()}.` : null),
    n.notes.length ? el('ul', {}, n.notes.map(t => el('li', {}, t))) : null,
    el('button.quiet', {'aria-label': `Swap ${n.name} for something else`, onclick: () => send({do: 'swap', night: i}, () => $('week').children[i]?.querySelector('button').focus())}, 'Swap this')))) : [el('li', {}, el('p', {}, 'No plan yet. Press “Plan the week” to get one.'))]));
}
const STORES = {costco: 'Costco', grocery: 'Grocery store'};
function shop() {
  const groups = data.shopping.filter(g => g.items.length), ticked = new Set(store.get(TICKS) ?? []);
  if (!groups.length) { $('shop').replaceChildren(el('p', {}, data.nights.length ? 'You have everything for this week.' : 'Your list shows up here once there’s a plan.')); return; }
  const all = groups.flatMap(g => g.items.map(i => i.id)), done = el('button.go', {onclick() {
    const ids = all.filter(i => ticked.has(i));
    if (ids.length) send({do: 'kitchen', ids, have: true}, () => store.set(TICKS, []));
  }}, 'Put ticked in kitchen');
  const text = () => groups.map(g => `${STORES[g.at]}\n${g.items.map(i => '- ' + i.name).join('\n')}`).join('\n\n');
  const share = el('button.quiet', {async onclick() {
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({title: 'Shopping list', text: text()});
      else { await navigator.clipboard.writeText(text()); share.textContent = 'Copied'; setTimeout(() => { share.textContent = 'Copy the list'; }, 1600); }
    } catch (e) { if (e.name !== 'AbortError') share.textContent = 'Copying was blocked'; }
  }}, navigator.share && matchMedia('(pointer: coarse)').matches ? 'Send the list' : 'Copy the list');
  const ready = () => { done.disabled = !all.some(i => ticked.has(i)); };
  ready();
  $('shop').replaceChildren(...groups.flatMap(g => [el('h3', {}, STORES[g.at]), el('div', {}, g.items.map(i => el('label', {}, el('input', {type: 'checkbox', checked: ticked.has(i.id), onchange(e) {
    ticked[e.target.checked ? 'add' : 'delete'](i.id);
    store.set(TICKS, [...ticked]);
    ready();
  }}), el('span', {}, el('strong', {}, i.name), `For ${list(i.use.map(u => u.toLowerCase()))}`))))]), el('div.row', {}, done, share));
}
function said() {
  $('said').replaceChildren(...data.report.map(k => el('div.kid', {}, el('h3', {}, k.name), el('p', {}, k.rated ? `Has answered about ${k.rated} of ${k.total} foods.` : 'Hasn’t played the Taste test yet. Play as them, then open it.'),
    k.rated || k.wish ? el('dl', {}, k.wish?.length ? el('div', {}, el('dt', {}, 'Made this dinner'), el('dd', {}, list(k.wish))) : null, k.yum.length ? el('div', {}, el('dt', {}, 'Yum'), el('dd', {}, k.yum.join(', '))) : null, k.no.length ? el('div', {}, el('dt', {}, 'No thanks'), el('dd', {}, k.no.join(', '))) : null) : null)));
  $('next').replaceChildren(...(data.tryNext.length ? [el('h3', {}, 'They want to try'), el('ul', {}, data.tryNext.slice(0, 12).map(f => el('li', {}, el('strong', {}, f.name), ` (${list(f.who)})`, f.where.length ? [' at ', ...f.where.flatMap((p, i) => [i ? ' or ' : '', el('a', {href: p.url, target: '_blank', rel: 'noopener noreferrer'}, p.name)])] : null)))] : []));
}
function kitchen() {
  const chip = i => el(`button${i.soon ? '.soon' : ''}`, {'aria-pressed': String(i.have), onclick(e) {
    const have = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(have));
    e.currentTarget.classList.remove('soon');
    tap(i.id, have);
  }}, i.name);
  const soon = data.kitchen.filter(i => i.have && i.soon), have = data.kitchen.filter(i => i.have && !i.soon), out = data.kitchen.filter(i => !i.have), open = $('kitchen').querySelector('details')?.open ?? !have.length;
  $('kitchen').replaceChildren(...[soon.length ? [el('h3', {}, 'Use these soon'), el('div.chips', {}, soon.map(chip))] : [], have.length ? [el('h3', {}, 'You have'), el('div.chips', {}, have.map(chip))] : [], el('details.fold', {open}, el('summary', {}, `Things you don’t have (${out.length})`), el('div.chips', {}, out.map(chip)))].flat());
}
function rules() {
  const {nights, out, avoid} = data.settings;
  const many = el('select', {name: 'nights'}, [1, 2, 3, 4, 5, 6, 7].map(n => el('option', {value: String(n), selected: n === nights}, String(n))));
  const away = el('input', {type: 'checkbox', checked: out}), boxes = data.allergens.map(a => el('input', {type: 'checkbox', value: a, checked: avoid.includes(a)}));
  $('rules').replaceChildren(el('label.pick', {}, 'Dinners to plan', many), el('label', {}, away, 'Make the last one a restaurant night'),
    el('fieldset', {}, el('legend', {}, 'Never plan food with'), el('div.ticks', {}, boxes.map(b => el('label', {}, b, b.value[0].toUpperCase() + b.value.slice(1)))), el('p', {}, 'This is based on usual recipes. For an allergy, always read the label and ask the restaurant.')),
    el('button.quiet', {type: 'submit'}, 'Save rules'));
  $('rules').onsubmit = e => { e.preventDefault(); send({do: 'settings', nights: Number(many.value), out: away.checked, avoid: boxes.filter(b => b.checked).map(b => b.value)}, () => { $('rules').querySelector('button').textContent = 'Saved'; }); };
}
function add() {
  const text = el('textarea', {name: 'foods', maxLength: 3000, spellcheck: true}), kind = el('select', {name: 'kind'}, [['main', 'Main dishes'], ['side', 'Sides'], ['treat', 'Treats']].map(([v, n]) => el('option', {value: v}, n)));
  $('add').replaceChildren(el('label', {}, 'Foods', text), el('label', {}, 'These are', kind), el('button.quiet', {type: 'submit'}, 'Add them'));
  $('add').onsubmit = e => { e.preventDefault(); send({do: 'add', text: text.value, kind: kind.value}); };
  $('added').replaceChildren(...(data.added.length ? [el('h3', {}, 'You added'), el('p', {}, 'Tap one to remove it.'), el('div.chips', {}, data.added.map(f => el('button', {'aria-label': `Remove ${f.name}`, onclick: () => send({do: 'remove', id: f.id})}, f.name)))] : []));
}
function show() {
  const planned = data.nights.length, heard = data.report.filter(k => k.rated);
  $('about').textContent = heard.length ? `Built from what ${list(heard.map(k => k.name))} said in the Taste test, and what’s in your kitchen.` : 'Built from what’s in your kitchen for now. It gets better once the kids play the Taste test.';
  $('make').hidden = false;
  $('make').textContent = planned ? 'Plan a new week' : 'Plan the week';
  $('main').hidden = false;
  week(); shop(); said(); kitchen(); rules(); add();
}
$('make').onclick = () => send({do: 'make'}, () => { sound('whisk'); });
addEventListener('pagehide', () => { if (taps.size) flush().catch(() => {}); });
try { data = await call(); show(); } catch (e) {
  $('about').textContent = e.message === 'grownups' ? 'This page is for the family’s grown-ups. If you’re playing as a child, open the player menu in the kids zone and go back to grown-up first.' : 'The dinner plan didn’t load. Check your internet and reload the page.';
}
