'use strict';
const $ = id => document.getElementById(id);
const field = $('key');
const encoder = new TextEncoder();
const CLOSES = Date.parse('2026-12-28T05:00:00Z');
const KEY = /^[A-Za-z0-9_-]{22}$/;

let reporting = false;
function activity(event) {
  if (!reporting) return;
  fetch('/album/_activity', {method:'POST', credentials:'same-origin', redirect:'error',
    referrerPolicy:'no-referrer', keepalive:true, headers:{'X-Guest-Event':event}}).catch(() => {});
}

// A fresh IV prefixes each ciphertext and its tag. Authenticate the filename too.
async function read(key, name) {
  if (!/^(album|p[0-9]{2}(-s|-m)?)\.bin$/.test(name)) throw Error('Invalid file');
  const response = await fetch('media/' + name, {credentials:'same-origin', redirect:'error'});
  if (!response.ok) throw Error('Unavailable');
  if (name === 'album.bin') reporting = response.headers.get('X-Guest-Activity') === 'v1';
  const bytes = new Uint8Array(await response.arrayBuffer());
  return crypto.subtle.decrypt({
    name:'AES-GCM', iv:bytes.subarray(0,12), additionalData:encoder.encode(name)
  }, key, bytes.subarray(12));
}

$('show').onclick = () => {
  const reveal = field.type === 'password';
  field.type = reveal ? 'text' : 'password';
  $('show').textContent = reveal ? 'Hide' : 'Show';
};
$('unlock').onsubmit = event => {
  event.preventDefault();
  unlock(field.value);
};
async function unlock(text) {
  if ($('open').disabled || !$('unlocked').hidden) return;
  if (Date.now() >= CLOSES) { showClosed(); return; }
  if (!window.crypto?.subtle) {
    $('message').textContent = 'Please open this page in an up-to-date browser over HTTPS.';
    return;
  }
  const token = text.replace(/\s/g,'').split('#').pop();
  if (!KEY.test(token)) {
    $('message').textContent = 'That link looks incomplete. Copy all of it and try again.';
    field.select();
    return;
  }
  $('open').disabled = true;
  $('message').textContent = 'Opening your album…';
  try {
    const binary = atob(token.replace(/-/g,'+').replace(/_/g,'/'));
    const key = await crypto.subtle.importKey('raw', Uint8Array.from(binary, c => c.charCodeAt(0)),
      'AES-GCM', false, ['decrypt']);
    const story = JSON.parse(new TextDecoder().decode(await read(key, 'album.bin')));
    if (Date.now() >= CLOSES) { showClosed(); return; }
    field.value = '';
    $('message').textContent = '';
    remember(token);
    start(story, key);
  } catch (error) {
    if (error.name === 'OperationError') remember('');
    $('message').textContent = error.name === 'OperationError'
      ? 'That link didn’t open the album. Try the one in Andy’s message again.'
      : 'Couldn’t open the album. Check your connection and try again.';
    field.select();
  } finally {
    $('open').disabled = false;
  }
}
// The key travels after the # in the link, which browsers never send to a server.
// This tab keeps it so a refresh works. Closing the tab or locking the album forgets it.
function remember(token) {
  try { token ? sessionStorage.setItem('album', token) : sessionStorage.removeItem('album'); } catch {}
}
function openFromLink() {
  let token = location.hash.slice(1);
  if (KEY.test(token)) {
    remember(token);
    history.replaceState(null, '', location.pathname);
  } else try { token = sessionStorage.getItem('album') || ''; } catch { token = ''; }
  if (Date.now() >= CLOSES) showClosed();
  else if (token) unlock(token);
}
function showClosed() {
  remember('');
  if (!$('unlocked').hidden) {
    location.reload();
    return;
  }
  field.value = '';
  $('message').textContent = '';
  $('invite').textContent = 'This album has closed';
  $('lede').textContent = 'Thanks for stopping by. Ask Andy if you’d still like a photo.';
  $('manual').hidden = document.querySelector('.until').hidden = true;
}
function checkClosingTime() {
  if (Date.now() >= CLOSES) showClosed();
}
window.addEventListener('focus', checkClosingTime);
setTimeout(checkClosingTime, Math.max(0, CLOSES - Date.now()));
window.addEventListener('hashchange', () => { if (KEY.test(location.hash.slice(1))) openFromLink(); });
$('lock').onclick = () => {
  remember('');
  $('unlocked').hidden = true;
  history.replaceState(null, '', location.pathname);
  location.reload();
};
// Avoid restoring an unlocked page on a shared device.
window.addEventListener('pagehide', () => {
  field.value = '';
  $('unlocked').hidden = true;
  $('viewer').close();
});
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    remember('');
    location.reload();
  }
});

function start(story, key) {
  const photos = story.photos;
  const sequence = ids => ids.map(id => photos.find(photo => photo.id === id));
  const highlights = sequence(story.highlights);
  const covers = sequence(story.covers);
  const couple = story.names.join(' & ');
  const mail = subject => 'mailto:andy@sabateman.com?subject=' + encodeURIComponent(couple + ' — ' + subject);
  $('first').textContent = story.names[0];
  $('second').textContent = story.names[1];
  $('intro').textContent = story.intro;
  $('allText').textContent = 'All ' + photos.length + ' photos';
  $('feedback').href = mail('a memory from dinner');
  $('gate').hidden = $('social').hidden = true;
  $('nav').hidden = $('skip').hidden = $('unlocked').hidden = false;
  if (reporting) {
    $('activity-notice').hidden = false;
    activity('open');
  }
  $('title').focus({preventScroll:true});
  window.scrollTo(0,0);

  // Only previews near the viewport are fetched. Full JPEGs load on demand.
  const images = new Map();
  function imageUrl(photo, size) {
    const name = photo.file + size + '.bin';
    if (!images.has(name)) {
      const promise = read(key, name).then(data =>
        URL.createObjectURL(new Blob([data], {type:size ? 'image/webp' : 'image/jpeg'}))
      ).catch(error => { images.delete(name); throw error; });
      images.set(name, promise);
    }
    return images.get(name);
  }

  let coverIndex = 0;
  async function changeCover(delta) {
    coverIndex = (coverIndex + delta + covers.length) % covers.length;
    const photo = covers[coverIndex];
    const img = $('cover');
    img.hidden = true;
    $('coverFail').hidden = true;
    $('legend').textContent = photo.title;
    $('feature').setAttribute('aria-label', 'Open photo. ' + photo.alt);
    try {
      const url = await imageUrl(photo, '-m');
      if (photo !== covers[coverIndex]) return;
      img.className = photo.crop;
      img.alt = photo.alt;
      img.src = url;
      img.hidden = false;
    } catch {
      if (photo === covers[coverIndex]) $('coverFail').hidden = false;
    }
  }
  changeCover(0);
  $('forward').onclick = () => changeCover(1);
  $('back').onclick = () => changeCover(-1);
  $('feature').onclick = () => openViewer(photos, photos.indexOf(covers[coverIndex]));
  $('highlights').onclick = () => openViewer(highlights, 0, true);

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const img = entry.target;
      observer.unobserve(img);
      const photo = photos[Number(img.dataset.position)];
      imageUrl(photo, '-s').then(url => { img.src = url; })
        .catch(() => { img.alt = 'Preview unavailable. Open the photo to try full size.'; });
    }
  }, {rootMargin:'350px'});
  const tiles = photos.map((photo, i) => {
    const btn = document.createElement('button');
    btn.className = 'tile';
    const frame = document.createElement('span');
    const img = document.createElement('img');
    img.dataset.position = i;
    img.decoding = 'async';
    img.alt = photo.alt;
    img.className = photo.crop;
    frame.append(img);
    btn.append(frame,photo.title);
    btn.onclick = () => openViewer(results, results.indexOf(photo));
    $('grid').append(btn);
    observer.observe(img);
    return btn;
  });
  let category = 'All', results = [];
  function select(name) {
    category = name;
    $('search').value = '';
    render();
  }
  for (const name of new Set(['All', ...photos.map(photo => photo.category)])) {
    const button = document.createElement('button');
    button.textContent = name;
    button.onclick = () => select(name);
    $('filters').append(button);
  }
  function render() {
    const terms = $('search').value.toLowerCase().split(/[^a-z0-9_]+/).filter(Boolean);
    for (const btn of $('filters').children) btn.setAttribute('aria-pressed',String(btn.textContent === category));
    results = photos.filter((photo,i) => {
      const match = (category === 'All' || category === photo.category) && terms.every(term => photo.terms.includes(term));
      tiles[i].hidden = !match;
      return match;
    });
    $('count').textContent = results.length + ' photo' + (results.length === 1 ? '' : 's');
    $('empty').hidden = results.length > 0;
    $('again').hidden = results.length < 5;
  }
  $('search').oninput = () => { category = 'All'; render(); };
  $('all').onclick = () => select('All');
  $('clear').onclick = () => { select('All'); $('search').focus(); };
  render();

  const viewer = $('viewer');
  const img = $('full');
  let reel = [], index = 0, timer, playing = false, revision = 0;
  function schedule() {
    clearTimeout(timer);
    if (playing && viewer.open && !img.hidden && img.complete && img.naturalWidth) {
      timer = setTimeout(() => {
        if (index === reel.length - 1) setPlaying(false);
        else show(index+1);
      }, 4500);
    }
  }
  function setPlaying(on) {
    playing = on;
    $('play').textContent = on ? 'Pause' : 'Play';
    schedule();
  }
  function failed() {
    setPlaying(false);
    img.hidden = $('loading').hidden = true;
    $('download').removeAttribute('href');
    $('failure').hidden = false;
  }
  async function show(next) {
    const request = ++revision;
    clearTimeout(timer);
    index = (next + reel.length) % reel.length;
    const photo = reel[index];
    $('progress').textContent = (reel === highlights ? 'Highlights · ' : '') + (index+1) + ' / ' + reel.length;
    $('caption').textContent = photo.title;
    $('failure').hidden = img.hidden = true;
    $('loading').hidden = false;
    $('download').removeAttribute('href');
    $('comment').href = mail(photo.title + ' (IMG_' + photo.id + ')');
    try {
      const url = await imageUrl(photo, '');
      if (request !== revision || !viewer.open) return;
      img.alt = photo.alt;
      img.className = photo.crop;
      img.src = url;
      await img.decode();
      if (request !== revision || !viewer.open) return;
      $('loading').hidden = true;
      img.hidden = false;
      $('download').href = url;
      $('download').download = story.names.join('-and-') + '-' + photo.id + '.jpg';
      schedule();
    } catch {
      if (request === revision && viewer.open) failed();
    }
  }
  function openViewer(list, at, auto = false) {
    reel = list;
    viewer.showModal();
    setPlaying(auto);
    show(at);
  }
  function move(delta) { setPlaying(false); show(index + delta); }
  $('retry').onclick = () => show(index);
  $('next').onclick = () => move(1);
  $('prev').onclick = () => move(-1);
  $('play').onclick = () => {
    if (!playing && index === reel.length-1) show(0);
    setPlaying(!playing);
  };
  $('comment').onclick = () => setPlaying(false);
  $('download').onclick = () => {
    setPlaying(false);
    if ($('download').hasAttribute('href')) activity('save:' + reel[index].file);
  };
  $('close').onclick = () => viewer.close();
  viewer.onclose = () => {
    ++revision;
    setPlaying(false);
    img.removeAttribute('src');
    $('download').removeAttribute('href');
  };
  viewer.onkeydown = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      move(event.key === 'ArrowLeft' ? -1 : 1);
    }
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPlaying(false); });
  onSwipe($('screen'), move);
  onSwipe($('feature'), changeCover);
}

function onSwipe(node, handler) {
  let first;
  node.addEventListener('touchstart', event => {
    first = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  node.addEventListener('touchend', event => {
    if (!first || event.touches.length || window.visualViewport?.scale > 1.05) return;
    const dx = event.changedTouches[0].clientX - first.clientX;
    const dy = event.changedTouches[0].clientY - first.clientY;
    first = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)*1.5) handler(dx < 0 ? 1 : -1);
  }, {passive:true});
}

openFromLink();
