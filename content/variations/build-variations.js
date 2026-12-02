#!/usr/bin/env node
/**
 * Design variations — the same post (4-7-8 breathing, root fact unchanged)
 * rendered in four design languages pulled from bergside/awesome-design-skills
 * (tokens taken from each skill's SKILL.md). Explorations, not shipped posts:
 * they live outside content/posts so the rotation validator ignores them.
 *
 * Styles: cafe, brutalism, bento, cosmic.
 * Usage: node content/variations/build-variations.js   (studio on :3000)
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const STUDIO = process.env.CARRUSEL_URL || 'http://127.0.0.1:3000';
const OUT = __dirname;

// The five beats every variation must carry (one root, many branches):
// hook -> technique -> science -> when -> soft CTA. Voice rules apply in all.
const BEATS = {
  hook: { title: 'Mind racing at 11pm?', sub: 'Your breath is the off-switch. Two minutes. Free. Works tonight.' },
  steps: [['4', 'breathe in through your nose'], ['7', 'hold, shoulders soft'], ['8', 'out through your mouth']],
  science: { title: 'Long exhales tell your body: you are safe.', body: 'Slow breathing stimulates the vagus nerve and lowers cortisol — the stress hormone keeping you wired.', cite: 'Meta-analysis of 12 randomised trials — Scientific Reports (2023)' },
  when: ['Lights off, mind on — before sleep', 'Two minutes before the big demo', 'Stuck at the ORR signal (parked, obviously)'],
  cta: { title: 'Then make it a habit — with us.', body: 'Join the 21-Day New Year Challenge. Beginners welcome, all faiths welcome.', button: 'WhatsApp us · link in bio' },
  footer: 'Adinath Yoga & Meditation · Panathur Road, Bengaluru',
};

const THEMES = {
  // tokens: skills/cafe/SKILL.md — primary #5D4432, secondary #E9E3DD, surface #F9F7F5, text #3E2B1E, Poppins
  cafe: (B) => {
    const T = { p: '#5D4432', s: '#E9E3DD', bg: '#F9F7F5', t: '#3E2B1E', acc: '#D97706' };
    const F = `font-family:Poppins,sans-serif`;
    const w = (inner) => `<div style="width:100%;height:100%;background:${T.bg};${F};color:${T.t};display:flex;flex-direction:column;padding:72px;box-sizing:border-box;overflow:hidden">${inner}</div>`;
    const k = (t) => `<div style="font-size:24px;font-weight:600;letter-spacing:3px;color:${T.acc};text-transform:uppercase">${t}</div>`;
    const f = (t) => `<div style="margin-top:auto;font-size:22px;color:${T.p};opacity:.8">${t}</div>`;
    return [
      w(`${k('Adinath Yoga · Breathwork')}<div style="margin-top:170px"><div style="font-size:88px;font-weight:700;line-height:1.08;color:${T.p}">${B.hook.title}</div><p style="font-size:38px;line-height:1.55;margin-top:28px">${B.hook.sub}</p></div>${f(B.footer)}`),
      w(`${k('The 4-7-8 breath')}<div style="margin-top:80px;display:flex;flex-direction:column;gap:44px">${B.steps.map(([n, t]) => `<div style="display:flex;align-items:center;gap:36px;background:${T.s};border-radius:24px;padding:32px 40px"><div style="font-size:88px;font-weight:700;color:${T.p};min-width:110px">${n}</div><div style="font-size:34px">${t}</div></div>`).join('')}</div><p style="font-size:30px;margin-top:56px;color:${T.p};font-weight:500">Repeat 4 cycles. That's it.</p>${f(B.footer)}`),
      w(`${k('Why it works')}<div style="font-size:56px;font-weight:700;line-height:1.18;color:${T.p};margin:40px 0 28px">${B.science.title}</div><p style="font-size:34px;line-height:1.6">${B.science.body}</p><div style="margin-top:48px;background:#fff;border-radius:20px;padding:28px 32px;font-size:26px;border:1px solid ${T.s}">${B.science.cite}</div>${f(B.footer)}`),
      w(`${k('When to use it')}<div style="margin-top:100px;display:flex;flex-direction:column;gap:56px;font-size:38px;line-height:1.4">${B.when.map((x) => `<div><span style="color:${T.acc};font-weight:700">·</span>&nbsp; ${x}</div>`).join('')}</div>${f(B.footer)}`),
      w(`${k('Start tonight')}<div style="font-size:64px;font-weight:700;line-height:1.15;color:${T.p};margin:44px 0 28px">${B.cta.title}</div><p style="font-size:34px;line-height:1.55">${B.cta.body}</p><div style="margin-top:48px;display:inline-block;background:${T.p};color:${T.bg};font-size:32px;padding:24px 44px;border-radius:999px">${B.cta.button}</div>${f(B.footer)}`),
    ];
  },

  // tokens: skills/brutalism/SKILL.md — primary #DD614C, secondary #DAA144, surface #FFF, text #111827, Darker Grotesque
  brutalism: (B) => {
    const T = { p: '#DD614C', s: '#DAA144', bg: '#FFFFFF', t: '#111827' };
    const F = `font-family:'Darker Grotesque',sans-serif`;
    const bd = `border:5px solid ${T.t}`;
    const sh = `box-shadow:10px 10px 0 ${T.t}`;
    const w = (inner) => `<div style="width:100%;height:100%;background:${T.bg};${F};color:${T.t};display:flex;flex-direction:column;padding:64px;box-sizing:border-box;overflow:hidden">${inner}</div>`;
    const k = (t) => `<div style="display:inline-block;background:${T.t};color:${T.bg};font-size:26px;font-weight:700;letter-spacing:3px;text-transform:uppercase;padding:10px 20px;align-self:flex-start">${t}</div>`;
    const f = (t) => `<div style="margin-top:auto;font-size:24px;font-weight:700;text-transform:uppercase;letter-spacing:1px">${t}</div>`;
    return [
      w(`${k('Adinath Yoga')}<div style="margin-top:110px;${bd};${sh};background:${T.p};padding:48px"><div style="font-size:96px;font-weight:800;line-height:1.02;text-transform:uppercase;color:#fff">${B.hook.title}</div></div><p style="font-size:42px;font-weight:600;line-height:1.35;margin-top:48px">${B.hook.sub}</p>${f(B.footer)}`),
      w(`${k('The 4-7-8 breath')}<div style="margin-top:64px;display:flex;flex-direction:column;gap:36px">${B.steps.map(([n, t], i) => `<div style="display:flex;align-items:center;gap:32px;${bd};${sh};background:${i === 1 ? T.s : '#fff'};padding:24px 36px"><div style="font-size:100px;font-weight:800;min-width:120px">${n}</div><div style="font-size:38px;font-weight:600;text-transform:uppercase">${t}</div></div>`).join('')}</div><p style="font-size:34px;font-weight:700;margin-top:48px;text-transform:uppercase">Repeat 4 cycles. That's it.</p>${f(B.footer)}`),
      w(`${k('Why it works')}<div style="font-size:64px;font-weight:800;line-height:1.08;text-transform:uppercase;margin:48px 0 32px">${B.science.title}</div><p style="font-size:36px;font-weight:500;line-height:1.5">${B.science.body}</p><div style="margin-top:44px;${bd};background:${T.s};padding:24px 28px;font-size:28px;font-weight:700">${B.science.cite}</div>${f(B.footer)}`),
      w(`${k('When to use it')}<div style="margin-top:80px;display:flex;flex-direction:column;gap:44px;font-size:42px;font-weight:700;text-transform:uppercase;line-height:1.25">${B.when.map((x) => `<div style="border-bottom:5px solid ${T.t};padding-bottom:28px">${x}</div>`).join('')}</div>${f(B.footer)}`),
      w(`${k('Start tonight')}<div style="margin-top:80px;${bd};${sh};background:${T.p};padding:48px"><div style="font-size:64px;font-weight:800;line-height:1.1;text-transform:uppercase;color:#fff">${B.cta.title}</div></div><p style="font-size:36px;font-weight:600;line-height:1.4;margin-top:44px">${B.cta.body}</p><div style="margin-top:40px;display:inline-block;${bd};background:${T.s};font-size:34px;font-weight:800;text-transform:uppercase;padding:22px 40px">${B.cta.button}</div>${f(B.footer)}`),
    ];
  },

  // tokens: skills/bento/SKILL.md — primary #FAD4C0, secondary #80A1C1, surface #FFF5E6, text #111827, Inter
  bento: (B) => {
    const T = { p: '#FAD4C0', s: '#80A1C1', bg: '#FFF5E6', t: '#111827' };
    const F = `font-family:Inter,sans-serif`;
    const card = (bg, inner, extra = '') => `<div style="background:${bg};border-radius:28px;padding:36px 40px;${extra}">${inner}</div>`;
    const w = (inner) => `<div style="width:100%;height:100%;background:${T.bg};${F};color:${T.t};display:flex;flex-direction:column;padding:56px;box-sizing:border-box;overflow:hidden">${inner}</div>`;
    const k = (t) => `<div style="font-size:22px;font-weight:600;letter-spacing:2px;text-transform:uppercase;color:${T.s};margin-bottom:24px">${t}</div>`;
    const f = (t) => `<div style="margin-top:auto;font-size:21px;color:${T.t};opacity:.6;padding-top:20px">${t}</div>`;
    return [
      w(`${k('Adinath Yoga · Breathwork')}<div style="display:flex;flex-direction:column;gap:24px;margin-top:24px">${card(T.p, `<div style="font-size:80px;font-weight:800;line-height:1.05;letter-spacing:-2px">${B.hook.title}</div>`)}${card('#fff', `<p style="font-size:36px;line-height:1.5;margin:0">${B.hook.sub}</p>`)}</div>${f(B.footer)}`),
      w(`${k('The 4-7-8 breath')}<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px;margin-top:16px">${B.steps.map(([n, t], i) => card(i === 1 ? T.s : '#fff', `<div style="font-size:96px;font-weight:800;color:${i === 1 ? '#fff' : T.t}">${n}</div><div style="font-size:26px;line-height:1.35;margin-top:12px;color:${i === 1 ? '#fff' : T.t}">${t}</div>`)).join('')}</div>${card(T.p, `<p style="font-size:30px;font-weight:600;margin:0">Repeat 4 cycles. That's it.</p>`, 'margin-top:24px')}${f(B.footer)}`),
      w(`${k('Why it works')}<div style="display:flex;flex-direction:column;gap:24px;margin-top:16px">${card('#fff', `<div style="font-size:52px;font-weight:800;line-height:1.15;letter-spacing:-1px">${B.science.title}</div>`)}${card(T.p, `<p style="font-size:32px;line-height:1.55;margin:0">${B.science.body}</p>`)}${card(T.s, `<p style="font-size:24px;font-weight:600;margin:0;color:#fff">${B.science.cite}</p>`)}</div>${f(B.footer)}`),
      w(`${k('When to use it')}<div style="display:flex;flex-direction:column;gap:24px;margin-top:16px">${B.when.map((x, i) => card(i % 2 ? T.p : '#fff', `<p style="font-size:34px;line-height:1.35;margin:0;font-weight:600">${x}</p>`)).join('')}</div>${f(B.footer)}`),
      w(`${k('Start tonight')}<div style="display:flex;flex-direction:column;gap:24px;margin-top:16px">${card(T.p, `<div style="font-size:56px;font-weight:800;line-height:1.12;letter-spacing:-1px">${B.cta.title}</div>`)}${card('#fff', `<p style="font-size:32px;line-height:1.5;margin:0">${B.cta.body}</p>`)}${card(T.t, `<p style="font-size:30px;font-weight:700;margin:0;color:#fff">${B.cta.button}</p>`)}</div>${f(B.footer)}`),
    ];
  },

  // tokens: skills/cosmic/SKILL.md — primary #3B82F6, secondary #8B5CF6, surface #FFF, text #111827, Audiowide
  cosmic: (B) => {
    const T = { p: '#3B82F6', s: '#8B5CF6', bg: '#FFFFFF', t: '#111827' };
    const F = `font-family:Audiowide,sans-serif`;
    const grad = `background:linear-gradient(135deg,${T.p},${T.s});-webkit-background-clip:text;background-clip:text;color:transparent`;
    const w = (inner) => `<div style="width:100%;height:100%;background:${T.bg};${F};color:${T.t};display:flex;flex-direction:column;padding:72px;box-sizing:border-box;overflow:hidden;position:relative">${inner}</div>`;
    const orb = (top, right, size, color) => `<div style="position:absolute;top:${top};right:${right};width:${size}px;height:${size}px;border-radius:50%;background:radial-gradient(circle at 35% 35%, ${color}55, ${color}11);border:2px solid ${color}33"></div>`;
    const k = (t) => `<div style="font-size:22px;letter-spacing:5px;text-transform:uppercase;color:${T.p}">${t}</div>`;
    const f = (t) => `<div style="margin-top:auto;font-size:20px;color:${T.t};opacity:.55;letter-spacing:1px">${t}</div>`;
    return [
      w(`${orb('-80px', '-80px', 340, T.s)}${orb('60%', '-40px', 200, T.p)}${k('Adinath Yoga · Breathwork')}<div style="margin-top:150px"><div style="font-size:76px;line-height:1.15;${grad}">${B.hook.title}</div><p style="font-size:32px;line-height:1.6;margin-top:32px;font-family:Inter,sans-serif">${B.hook.sub}</p></div>${f(B.footer)}`),
      w(`${orb('-60px', '-100px', 300, T.p)}${k('The 4-7-8 breath')}<div style="margin-top:90px;display:flex;flex-direction:column;gap:60px">${B.steps.map(([n, t]) => `<div style="display:flex;align-items:center;gap:40px"><div style="font-size:110px;min-width:140px;${grad}">${n}</div><div style="font-size:32px;line-height:1.4;font-family:Inter,sans-serif">${t}</div></div>`).join('')}</div><p style="font-size:28px;margin-top:64px;color:${T.s}">Repeat 4 cycles. That's it.</p>${f(B.footer)}`),
      w(`${orb('50%', '-80px', 260, T.s)}${k('Why it works')}<div style="font-size:48px;line-height:1.25;margin:48px 0 32px;${grad}">${B.science.title}</div><p style="font-size:31px;line-height:1.65;font-family:Inter,sans-serif">${B.science.body}</p><div style="margin-top:48px;border:2px solid ${T.p}44;border-radius:20px;padding:26px 30px;font-size:24px;font-family:Inter,sans-serif;color:${T.p}">${B.science.cite}</div>${f(B.footer)}`),
      w(`${orb('-70px', '-70px', 280, T.p)}${k('When to use it')}<div style="margin-top:100px;display:flex;flex-direction:column;gap:60px;font-size:34px;line-height:1.45;font-family:Inter,sans-serif">${B.when.map((x) => `<div><span style="color:${T.s}">◦</span>&nbsp; ${x}</div>`).join('')}</div>${f(B.footer)}`),
      w(`${orb('-90px', '-90px', 360, T.s)}${k('Start tonight')}<div style="font-size:52px;line-height:1.2;margin:48px 0 32px;${grad}">${B.cta.title}</div><p style="font-size:31px;line-height:1.6;font-family:Inter,sans-serif">${B.cta.body}</p><div style="margin-top:48px;display:inline-block;background:linear-gradient(135deg,${T.p},${T.s});color:#fff;font-size:28px;padding:24px 44px;border-radius:999px">${B.cta.button}</div>${f(B.footer)}`),
    ];
  },
};

function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0; i--) { if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; } }
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    const cs = buf.readUInt32LE(off + 20), nl = buf.readUInt16LE(off + 28), el = buf.readUInt16LE(off + 30), cl = buf.readUInt16LE(off + 32), lo = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nl).toString();
    const lnl = buf.readUInt16LE(lo + 26), lel = buf.readUInt16LE(lo + 28);
    entries.push({ name, data: zlib.inflateRawSync(buf.slice(lo + 30 + lnl + lel, lo + 30 + lnl + lel + cs)) });
    off += 46 + nl + el + cl;
  }
  return entries;
}

async function post(url, body, method = 'POST') {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  if (!r.ok && r.status !== 201) throw new Error(`${method} ${url} -> ${r.status}`);
  return r.json().catch(() => ({}));
}

(async () => {
  for (const [style, render] of Object.entries(THEMES)) {
    const slides = render(BEATS);
    const created = await post(`${STUDIO}/api/carousels`, { name: `Variation — 4-7-8 in ${style} (design-skills)`, aspectRatio: '4:5' });
    for (const html of slides) await post(`${STUDIO}/api/carousels/${created.id}/slides`, { html });
    const exp = await fetch(`${STUDIO}/api/carousels/${created.id}/export`, { method: 'POST', signal: AbortSignal.timeout(120000) });
    if (exp.status !== 200) throw new Error(`${style} export -> ${exp.status}`);
    const dir = path.join(OUT, style);
    fs.mkdirSync(dir, { recursive: true });
    const entries = readZip(Buffer.from(await exp.arrayBuffer()));
    for (const e of entries) {
      if (e.data.readUInt32BE(16) !== 1080 || e.data.readUInt32BE(20) !== 1350) throw new Error(`${style}/${e.name} wrong size`);
      fs.writeFileSync(path.join(dir, e.name), e.data);
    }
    fs.writeFileSync(path.join(dir, 'theme.json'), JSON.stringify({ style, source: `bergside/awesome-design-skills skills/${style}/SKILL.md`, carouselId: created.id, slides: entries.length }, null, 2));
    console.log(style, '->', entries.length, 'PNGs');
  }
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
