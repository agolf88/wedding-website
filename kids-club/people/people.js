// The owner's list: who is waiting, who is let in, and inviting someone before they ask.
import { el } from '/kids/js/core.js';

const $ = id => document.getElementById(id);
const API = '/kids-club/api/people', LINK = location.origin + '/kids/';
const TROUBLE = {bad: 'That doesn’t look like an email address.', family: 'They’re family, so they’re always let in.', approval: 'You’re signed out. Reload the page.'};
const phone = navigator.share && matchMedia('(pointer: coarse)').matches;
let people, busy = false;

async function call(body) {
  const response = await fetch(API, body ? {method: 'POST', redirect: 'manual', headers: {'Content-Type': 'application/json', 'X-Kids': '1'}, body: JSON.stringify(body)} : {redirect: 'manual', cache: 'no-store'});
  if (response.type === 'opaqueredirect') { location.reload(); throw new Error('signed-out'); }
  const reply = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(reply.error ?? 'busy');
  return reply;
}
// The saved list can take a minute to catch up, so this page keeps its own copy right.
async function decide(what, person) {
  if (busy) return;
  busy = true;
  $('trouble').textContent = '';
  try {
    const saved = (await call({do: what, email: person.email, name: person.name})).person;
    people = people.filter(p => p.email !== (saved ?? person).email);
    if (saved) people.unshift(saved);
    show();
    return saved ?? true;
  } catch (e) {
    $('trouble').textContent = TROUBLE[e.message] ?? 'That didn’t save. Wait a moment and try again.';
    $('trouble').scrollIntoView({block: 'nearest'});
  } finally { busy = false; }
}
const day = at => new Date(at).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
const ACTIONS = {
  ask: [['go', 'Let in', 'yes'], ['quiet', 'Say no', 'no']],
  yes: [['quiet', 'Remove', 'clear']],
  no: [['quiet', 'Let in', 'yes'], ['quiet', 'Forget', 'clear']]
};
const SINCE = {ask: 'Asked', yes: 'Let in', no: 'Refused'};
function row(p) {
  return el('li', {}, el('div.who', {}, el('strong', {}, p.name || p.email), p.name ? el('div', {}, p.email) : null, `${SINCE[p.state]} ${day(p.at)}`),
    el('div.row', {}, ACTIONS[p.state].map(([look, label, what]) => el(`button.${look}`, {'aria-label': `${label}: ${p.name || p.email}`, async onclick() {
      if (await decide(what, p)) (p.state === 'no' ? $('fold').querySelector('summary') : $('h-' + p.state)).focus();
    }}, label))));
}
function show() {
  const of = state => people.filter(p => p.state === state), n = of('ask').length;
  $('about').textContent = n ? `${n} ${n === 1 ? 'person is' : 'people are'} waiting for you.` : 'Nobody is waiting. New requests show up here.';
  $('ask').replaceChildren(...(n ? of('ask').map(row) : [el('li', {}, 'No requests right now.')]));
  $('yes').replaceChildren(...(of('yes').length ? of('yes').map(row) : [el('li', {}, 'Only your family so far.')]));
  $('no').replaceChildren(...of('no').map(row));
  $('fold').hidden = !of('no').length;
  $('main').hidden = false;
}
$('add').addEventListener('submit', async e => {
  e.preventDefault();
  const saved = await decide('yes', {email: $('email').value.trim(), name: $('name').value.trim()});
  if (!saved) return;
  $('add').reset();
  $('ready').textContent = `${saved.name || saved.email} is on the list. The site doesn’t email them, so send them the link: ${LINK}`;
  $('invite').hidden = false;
  $('share').focus();
});
if (phone) $('share').textContent = 'Send the link';
$('share').addEventListener('click', async () => {
  const label = phone ? 'Send the link' : 'Copy the link', text = 'You’re invited to our kids zone. Sign in with the Google account I added:';
  try {
    if (phone) await navigator.share({title: 'Kids zone', text, url: LINK});
    else { await navigator.clipboard.writeText(`${text} ${LINK}`); $('share').textContent = 'Copied'; setTimeout(() => { $('share').textContent = label; }, 1600); }
  } catch (e) { if (e.name !== 'AbortError') $('share').textContent = 'Copying was blocked'; }
});
try {
  const reply = await call();
  people = reply.people;
  $('family').replaceChildren(...reply.family.filter(f => f.emails.length).map(f => el('div', {}, el('dt', {}, f.name), f.emails.map(m => el('dd', {}, m)))));
  show();
} catch (e) {
  $('about').textContent = e.message === 'owner' ? 'Only Andy can change this list. If you’re playing as a child, go back to grown-up in the kids zone first.' : 'The list didn’t load. Check your internet and reload the page.';
}
