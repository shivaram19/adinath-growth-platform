/* Adinath Growth Hub — shared client helpers. */
async function api(path, opts = {}) {
  const r = await fetch(path, { headers: { 'content-type': 'application/json' }, ...opts });
  if (r.status === 401 && !path.startsWith('/api/me')) {
    window.location.href = '/login.html';
    throw new Error('unauthenticated');
  }
  if (!r.ok) throw new Error(`${path} -> ${r.status}`);
  return r.json();
}

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

function timeAgo(iso) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  return Math.floor(s / 86400) + 'd ago';
}

const NAV = [
  { href: '/', label: 'Today', key: 'today', ico: '☀' },
  { href: '/leads.html', label: 'Leads', key: 'leads', ico: '◎' },
  { href: '/inbox.html', label: 'Inbox', key: 'inbox', ico: '✉' },
  { href: '/campaigns.html', label: 'Campaigns', key: 'campaigns', ico: '⚑' },
  { href: '/scoreboard.html', label: 'Scoreboard', key: 'scoreboard', ico: '₹' },
  { href: '/value.html', label: 'Value map', key: 'value', ico: '⚖' },
  { section: 'Workspace' },
  { href: '/calendar.html', label: 'Content calendar', key: 'calendar' },
  { href: '/reports.html', label: 'Reports', key: 'reports' },
  { href: '/bookings.html', label: 'Bookings', key: 'bookings' },
  { href: '/settings.html', label: 'Settings', key: 'settings', ownerOnly: true },
];

async function renderShell(active) {
  let me = null;
  try { me = await api('/api/me'); } catch { window.location.href = '/login.html'; return null; }
  const links = NAV.filter((n) => n.label && (!n.ownerOnly || me.role === 'owner'));
  document.body.insertAdjacentHTML('afterbegin', `
    <div class="layout">
      <nav class="sidebar">
        <div class="brand">Adinath<span>Growth Hub</span></div>
        ${links.map((n) => `<a class="navlink ${n.key === active ? 'active' : ''}" href="${n.href}">${n.label}</a>`).join('')}
      </nav>
      <main class="main">
        <div class="topbar">
          <h1 id="page-title"></h1>
          <div class="who">${esc(me.user)} · ${esc(me.role)}
            <button onclick="logout()">Sign out</button></div>
        </div>
        <div id="page-body"></div>
      </main>
    </div>
    <nav class="bottomnav">
      ${links.slice(0, 4).map((n) => `<a href="${n.href}" class="${n.key === active ? 'active' : ''}"><span class="ico">${n.ico || '•'}</span>${n.label}</a>`).join('')}
      <a href="/campaigns.html"><span class="ico">⋯</span>More</a>
    </nav>`);
  return me;
}

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/login.html';
}
