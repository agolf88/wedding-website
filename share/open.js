'use strict';
// Opens a page shared by private link. The key follows the # in the link, which browsers never send to a server.
const CLOSES = Date.parse('2026-12-28T05:00:00Z');
const KEY = /^[A-Za-z0-9_-]{22}$/;
const page = location.pathname.split('/')[1];
const say = (title, text) => {
  document.getElementById('title').textContent = title;
  document.getElementById('text').textContent = text;
};
const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));

async function open() {
  let token = location.hash.slice(1);
  try {
    if (KEY.test(token)) {
      sessionStorage.setItem('open-' + page, token); // Lets a refresh work in this tab.
      history.replaceState(null, '', location.pathname);
    } else token = sessionStorage.getItem('open-' + page) || '';
  } catch {}
  if (Date.now() >= CLOSES) {
    try { sessionStorage.removeItem('open-' + page); } catch {}
    return say('This link has closed', 'It was open for a week. Ask Andy if you’d like another look.');
  }
  if (!KEY.test(token)) return;
  say('One moment…', 'Opening the page Andy shared.');
  let story, reporting = false;
  try {
    const response = await fetch('page.bin', {credentials:'same-origin', redirect:'error'});
    if (!response.ok) throw Error('Unavailable');
    reporting = response.headers.get('X-Guest-Activity') === 'v1';
    const data = new Uint8Array(await response.arrayBuffer());
    const key = await crypto.subtle.importKey('raw', bytes(token.replace(/-/g,'+').replace(/_/g,'/')), 'AES-GCM', false, ['decrypt']);
    story = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt(
      {name:'AES-GCM', iv:data.subarray(0,12), additionalData:new TextEncoder().encode(page)}, key, data.subarray(12))));
  } catch (error) {
    if (error.name === 'OperationError') {
      try { sessionStorage.removeItem('open-' + page); } catch {}
      return say('That link didn’t work', 'Part of it may be missing. Tap the link in Andy’s message again.');
    }
    return say('Couldn’t open the page', 'Check your connection, then refresh.');
  }
  if (Date.now() >= CLOSES) {
    location.reload();
    return;
  }
  let html = story.html;
  for (const [name, [type, data]] of Object.entries(story.files))
    html = html.replaceAll(name, URL.createObjectURL(new Blob([bytes(data)], {type})));
  // AES-GCM has verified that this is Andy's own page, unmodified.
  document.open();
  document.write(html);
  document.close();
  if (reporting && ['lfa','ai-helper'].includes(page)) {
    const notice = document.createElement('aside');
    notice.textContent = 'Andy can see your Google email and when you open this page. These records expire after 30 days.';
    notice.style.cssText = 'padding:10px 18px;background:#f6f4ec;color:#233e36;text-align:center;font:14px/1.45 system-ui';
    document.body.prepend(notice);
    fetch('/' + page + '/_activity', {method:'POST', credentials:'same-origin', redirect:'error',
      referrerPolicy:'no-referrer', keepalive:true, headers:{'X-Guest-Event':'open'}}).catch(() => {});
  }
  const reloadWhenClosed = () => {
    if (Date.now() >= CLOSES) location.reload();
  };
  window.addEventListener('focus', reloadWhenClosed);
  setTimeout(reloadWhenClosed, Math.max(0, CLOSES - Date.now()));
}
window.addEventListener('hashchange', () => { if (KEY.test(location.hash.slice(1))) location.reload(); });
open();
