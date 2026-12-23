'use strict';
// Capture the invitation before Access redirects to another origin. A redirect
// can otherwise carry the original fragment forward or lose it along the way.
(() => {
  const match = /^#(album|lfa|ai-helper)\/([A-Za-z0-9_-]{22})$/.exec(location.hash);
  history.replaceState(null, '', location.pathname);
  if (!match) return;
  const [, page, key] = match;
  const name = page === 'album' ? page : 'open-' + page;
  if (Date.now() >= Date.parse('2026-12-28T05:00:00Z')) {
    try { sessionStorage.removeItem(name); } catch {}
    document.getElementById('title').textContent = 'This invitation has closed';
    document.getElementById('text').textContent = 'Ask Andy if you’d like another look.';
    return;
  }
  try {
    sessionStorage.setItem(name, key);
  } catch {
    document.getElementById('text').textContent =
      'Please allow site data for sabateman.com, then open the link in Andy’s message again.';
    return;
  }
  location.replace('/' + page + '/');
})();
