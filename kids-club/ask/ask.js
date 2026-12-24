// Someone signed in with Google who isn't on the list yet. They leave a name, and wait here for a yes.
const $ = id => document.getElementById(id);
const API = '/kids-club/api/join';
let shown, timer;

async function call(body) {
  const response = await fetch(API, body ? {method: 'POST', redirect: 'manual', headers: {'Content-Type': 'application/json', 'X-Kids': '1'}, body: JSON.stringify(body)} : {redirect: 'manual', cache: 'no-store'});
  if (response.type === 'opaqueredirect') { location.reload(); throw new Error('signed-out'); }
  if (!response.ok) throw new Error('busy');
  return response.json();
}
const WORDS = {
  '': ['Who’s there?', 'The kids zone is private. Tell Andy who you are and he can let you in.'],
  ask: ['Andy has your request', 'Once he says yes, this page opens the games by itself. You can also close it and come back later.'],
  no: ['This one’s private', 'This account wasn’t let in. If that’s a mistake, ask Andy directly.']
};
function show({state, email}) {
  if (state === 'yes') { location.replace('/kids/'); return; }
  $('email').textContent = email;
  $('who').hidden = false;
  $('ask').hidden = state !== '';
  if (state !== shown) {
    [$('title').textContent, $('line').textContent] = WORDS[state];
    if (shown === '') $('title').focus();                 // the form they were in has just gone
  }
  shown = state;
  clearTimeout(timer);
  if (state === 'ask') timer = setTimeout(check, 30000);
}
async function check() {
  if (document.hidden) return;                            // looked up again when they come back to the page
  try { show(await call()); } catch {
    if (shown === undefined) [$('title').textContent, $('line').textContent] = ['That didn’t load', 'Check your internet and reload the page.'];
    else timer = setTimeout(check, 30000);
  }
}
$('ask').addEventListener('submit', async e => {
  e.preventDefault();
  const button = $('ask').querySelector('button'), name = $('name').value.trim();
  $('trouble').textContent = name ? '' : 'Type your name first.';
  if (!name) return;
  button.disabled = true;
  try { show(await call({name})); } catch { $('trouble').textContent = 'That didn’t send. Wait a moment and try again.'; }
  button.disabled = false;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && shown !== '' && shown !== 'no') { clearTimeout(timer); check(); } });
check();
