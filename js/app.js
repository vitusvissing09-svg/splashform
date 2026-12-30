import { FORM, partScore, cueFor } from './engine.js';
import { MOVES, poseAt, drawPlayer, drawBall, drawHoop } from './figure.js';
import { Fx } from './fx.js';
import { hit } from './beat.js';
import { makePoster } from './poster.js';
import { MODES, DRILLS, CHALLENGES, plan, SPOTS, LEVELS } from './content.js';
import { store } from './store.js';
import { $, esc } from './dom.js';
import { installed, ios, installCard } from './native.js';
import { openLive, NO } from './live.js';

const view = $('#view'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const day = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const weekStart = (t = Date.now()) => { const d = day(t); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const sum = (a, f) => a.reduce((s, x) => s + (f(x) || 0), 0), pct = (a, b) => b ? Math.round(100 * a / b) : null;
const when = t => new Date(t).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const known = s => (s.makes || 0) + (s.misses || 0);
const show = (k, v) => v == null ? '–' : `${v.toFixed(FORM[k].dp || 0)}${FORM[k].unit === 's' ? ' s' : FORM[k].unit}`;

// ---------- Pieces ----------
let anims = [];
function animate(canvas, draw) {
  const c = canvas.getContext('2d');
  const paint = t => {
    const r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
    if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); draw(c, w, h, t);
  };
  anims.push(paint);
}
function tick(t) { if (!document.hidden && $('#live').hidden) anims.forEach(f => f(still ? 1.3 : t / 1000)); if (still) setTimeout(() => tick(0), 700); else requestAnimationFrame(tick); }
requestAnimationFrame(tick);
const small = (move, hoop) => (c, w, h, t) => {
  const S = h * (move === 'jump' ? 0.68 : 0.75), at = hoop ? 0.24 : 0.45, T = still ? { shoot: 1.3, dribble: 0.3, jump: 1.44 }[move] : t, p = poseAt(move, T);
  c.strokeStyle = 'rgba(42,22,16,.22)'; c.lineWidth = 2; c.beginPath(); c.arc(w * 0.5, h * 1.35, h * 0.62, 0, 7); c.moveTo(0, h * 0.93); c.lineTo(w, h * 0.93); c.stroke();
  if (hoop) drawHoop(c, w * 0.8, h * 0.3, S * 0.9);
  drawPlayer(c, p, w * at, h * 0.93, S);
  if (move === 'shoot' && !p.ball) { const u = (p.t - MOVES.shoot.release) / 0.9; const x0 = w * at + S * 0.24, y0 = h * 0.93 - S * 1.15; if (u < 1) hoop ? drawBall(c, x0 + (w * 0.8 - x0) * u, y0 + (h * 0.3 - y0) * u - 4 * u * (1 - u) * h * 0.1, 0.066 * S, u * 6) : drawBall(c, x0 + S * u * 1.1, y0 - S * u * 0.55, 0.066 * S, u * 6); }
};
function hero(c, w, h, t) {
  const narrow = w < 760, S = narrow ? Math.min(h * 0.42, 250) : h * 0.64, X = narrow ? w * 0.2 : Math.max(w * 0.54, w / 2 + 30), Y = h - (narrow ? 26 : 40);
  c.strokeStyle = 'rgba(42,22,16,.55)'; c.lineWidth = narrow ? 5 : 8; const R = Math.max(w, h) * 0.9;      // the seams of one huge ball
  c.beginPath(); c.arc(w * 1.28, h * 0.1, R * 0.8, 0, 7); c.moveTo(w * 1.1, -h * 0.4); c.quadraticCurveTo(w * 0.62, h * 0.45, w * 0.8, h * 1.3); c.moveTo(-w * 0.1, h * 1.12); c.quadraticCurveTo(w * 0.5, h * 0.52, w * 1.1, h * 0.72); c.globalAlpha = 0.28; c.stroke(); c.globalAlpha = 1;
  c.fillStyle = '#f3d3a4'; c.fillRect(0, Y - 0.012 * S, w, h); c.fillStyle = '#dfb57d'; for (let x = 0; x < w; x += 90) c.fillRect(x + 14, Y - 0.012 * S, 2, h);
  const p = poseAt('shoot', t), hx = narrow ? w - S * 0.44 : Math.min(X + S * 1.42, w - S * 0.42), hy = Y - S * 1.12, rel = MOVES.shoot.release, u = (p.t - rel) / 0.95;
  const at = q => [X + q.x * S, Y + q.y * S], pr = poseAt('shoot', rel), from = [X + (pr.wrist.x + 0.05) * S, Y + (pr.wrist.y - 0.075) * S];
  const path = v => [from[0] + (hx - from[0]) * v, from[1] + (hy - from[1]) * v - 4 * v * (1 - v) * S * (narrow ? 0.08 : 0.3)];
  drawHoop(c, hx, hy, S, u > 1 && u < 1.3 ? Math.sin((u - 1) / 0.3 * Math.PI) : 0);
  if (u > 0) { c.setLineDash([2, 10]); c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = '#fff'; c.beginPath(); for (let v = 0; v <= Math.min(1, u); v += 0.02) c.lineTo(...path(v)); c.stroke(); c.setLineDash([]); }
  drawPlayer(c, p, X, Y, S);
  if (u > 0 && u < 1.62) { const q = u < 1 ? path(u) : [hx + S * 0.02, hy + (u - 1) ** 2 * S * 2.6 + (u - 1) * S * 0.25]; if (q[1] < Y - 0.06 * S) drawBall(c, ...q, 0.066 * S, u * 7); }
  if (u > 1 && u < 1.6) { const q = (u - 1) / 0.6; c.globalAlpha = 1 - q; c.strokeStyle = '#ffd9a0'; c.lineWidth = 10 * (1 - q) + 1; c.beginPath(); c.arc(hx, hy + S * 0.08, S * (0.1 + q * 0.42), 0, 7); c.stroke(); c.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = i * 0.5236, r = S * (0.16 + q * 0.4); c.beginPath(); c.moveTo(hx + Math.cos(a) * r, hy + S * 0.08 + Math.sin(a) * r); c.lineTo(hx + Math.cos(a) * (r + S * 0.07), hy + S * 0.08 + Math.sin(a) * (r + S * 0.07)); c.stroke(); } c.globalAlpha = 1; }
  const mark = (a, b, d, name, dx, dy) => {
    const A = at(a), B = at(b), D = at(d), ang = Math.round(Math.abs(((Math.atan2(A[1] - B[1], A[0] - B[0]) - Math.atan2(D[1] - B[1], D[0] - B[0])) * 180 / Math.PI + 540) % 360 - 180));
    c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(...B, 0.05 * S, 0, 7); c.stroke();
    const x = B[0] + dx * S, y = B[1] + dy * S; c.beginPath(); c.moveTo(B[0] + Math.sign(dx) * 0.05 * S, B[1]); c.lineTo(x, y); c.stroke();
    c.font = `700 ${narrow ? 14 : 16}px Archivo,sans-serif`; const txt = `${name} ${ang}°`, tw = c.measureText(txt).width + 20, x0 = dx > 0 ? x : x - tw; c.fillStyle = '#24140d'; c.beginPath(); c.roundRect(x0, y - 15, tw, 30, 15); c.fill(); c.fillStyle = '#fff'; c.textBaseline = 'middle'; c.fillText(txt, x0 + 10, y + 1);
  };
  mark(p.hip, p.knee, p.ankle, 'Knee', narrow ? 0.18 : 0.2, 0.03); mark(p.sh, p.elbow, p.wrist, 'Elbow', narrow ? 0.18 : 0.24, 0.1);
}

// One series per chart, values on hover or tap; the session list below is the table view.
function chart(host, pts, { kind = 'line', unit = '', max } = {}) {
  host.className = 'chart'; host.innerHTML = '<svg role="img"></svg><div class="tip" hidden></div>';
  const svg = $('svg', host), tip = $('.tip', host); svg.setAttribute('aria-label', pts.map(p => `${p.name}: ${p.v}${unit}`).join(', '));
  const draw = () => {
    const w = svg.clientWidth, h = 210, l = 34, b = 28, t = 22; if (!w) return;
    let top = max; if (!top) { const raw = Math.max(1, ...pts.map(p => p.v)) / 2, m = 10 ** Math.floor(Math.log10(raw)); top = 2 * Math.max(1, m * [1, 2, 5, 10].find(k => k * m >= raw)); }
    const y = v => t + (h - b - t) * (1 - v / top), slot = (w - l) / pts.length, x = i => kind === 'bar' ? l + slot * (i + 0.5) : pts.length < 2 ? (w + l) / 2 : l + 8 + (w - l - 22) * i / (pts.length - 1);
    let s = [0, top / 2, top].map(v => `<line x1="${l}" x2="${w}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    if (kind === 'bar') s += pts.map((p, i) => { const bw = Math.min(40, slot * 0.6), H = y(0) - y(p.v); return p.v ? `<path fill="var(--lit)" d="M${x(i) - bw / 2} ${y(0)}v${-Math.max(0, H - 4)}q0-4 4-4h${bw - 8}q4 0 4 4v${Math.max(0, H - 4)}z"/>` : ''; }).join('');
    else s += `<polyline fill="none" stroke="var(--lit)" stroke-width="2.5" stroke-linejoin="round" points="${pts.map((p, i) => x(i) + ',' + y(p.v)).join(' ')}"/>` + pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="5" fill="var(--lit)" stroke="var(--bg)" stroke-width="2"/>`).join('');
    const n = pts.length - 1, step = Math.max(1, Math.ceil(pts.length / Math.max(2, Math.floor(w / 76))));
    s += pts.map((p, i) => (n - i) % step ? '' : `<text x="${x(i)}" y="${h - 6}" text-anchor="${kind === 'line' && pts.length > 1 ? (i === n ? 'end' : i === 0 ? 'start' : 'middle') : 'middle'}">${esc(p.name)}</text>`).join('');
    s += `<text class="v" x="${x(n)}" y="${y(pts[n].v) - 11}" text-anchor="${kind === 'line' && n ? 'end' : 'middle'}">${pts[n].v}${unit}</text>`; svg.innerHTML = s;
    svg.onpointermove = svg.onpointerdown = e => { const px = e.clientX - svg.getBoundingClientRect().left; let k = 0; pts.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(k) - px)) k = i; }); tip.hidden = false; tip.textContent = `${pts[k].name}: ${pts[k].v}${unit}`; tip.style.left = Math.max(60, Math.min(w - 60, x(k))) + 'px'; tip.style.top = Math.max(-14, y(pts[k].v) - 44) + 'px'; };
    svg.onpointerleave = () => { tip.hidden = true; };
  };
  new ResizeObserver(draw).observe(svg);
}

let toastT;
export function toast(text, label, fn) {
  const t = $('#toast'); t.textContent = text; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.classList.remove('on'); fn(); }; t.append(b); }
  t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 6000);
}

// ---------- Numbers ----------
const xp = s => (s.shots || 0) + (s.makes || 0) + (s.form >= 85 ? 20 : 0) + Math.round((s.dribbles || 0) / 10) + 2 * (s.jumps || 0);
function level() {
  const pts = sum(store.sessions, xp); let i = 0; while (LEVELS[i + 1] && pts >= LEVELS[i + 1][0]) i++;
  return { pts, name: LEVELS[i][1], next: LEVELS[i + 1], done: LEVELS[i + 1] ? (pts - LEVELS[i][0]) / (LEVELS[i + 1][0] - LEVELS[i][0]) : 1 };
}
const bestOf = (id, not) => { const c = CHALLENGES.find(x => x.id === id); return Math.max(0, ...store.sessions.filter(s => s.drill === id && s.id !== not).map(s => c.score(s) || 0)); };
function weekStreak() {
  const has = new Set(store.sessions.map(s => +weekStart(s.at))); let n = 0, w = weekStart(); if (!has.has(+w)) w.setDate(w.getDate() - 7);
  while (has.has(+w)) { n++; w.setDate(w.getDate() - 7); } return n;
}
function nextDrill() {
  const S = store.sessions, f = S.filter(s => s.form != null).slice(-3);
  if (!S.length) return { d: DRILLS[0], why: 'A good first session. You need no ball and no hoop.' };
  if (!f.length) return { d: DRILLS[0], why: 'You have no form score yet. This gives you one.' };
  const avg = {}; for (const k in FORM) { const v = f.map(s => s.metrics?.[k]).filter(x => x != null); if (v.length) avg[k] = sum(v, x => x) / v.length; }
  const c = cueFor(avg); if (c.key) return { d: DRILLS.find(d => d.id === FORM[c.key].drill), why: `Your weakest part lately is ${FORM[c.key].name.toLowerCase()}. ${c.text}` };
  const last = m => Math.max(0, ...S.filter(s => s.mode === m).map(s => s.at)); return last('dribble') < last('form') ? { d: DRILLS.find(d => d.id === 'cross'), why: 'Your form looks solid, so work on your handle.' } : { d: DRILLS.find(d => d.id === 'ten'), why: 'Your form looks solid. Put it to work at the hoop.' };
}
const head = s => s.mode === 'hoop' ? (known(s) ? `${s.makes}/${known(s)}` : `${s.shots} shots`) : s.mode === 'form' ? `${s.shots} ${s.rule && s.rule !== 'all' ? 'good' : 'shots'}` : s.mode === 'dribble' ? `${s.dribbles}` : `${s.best} cm`;
const sub = s => s.mode === 'hoop' ? (known(s) ? pct(s.makes, known(s)) + '% made' : 'no results marked') : s.mode === 'form' ? (s.form != null ? `form ${s.form}` : 'no form score') : s.mode === 'dribble' ? 'dribbles' : `best of ${s.jumps}`;
const item = s => `<li><button class="item" data-s="${esc(s.id)}"><span>${esc(plan(s.drill)?.name || MODES[s.mode].short)}<small>${when(s.at)}, ${s.dur < 90 ? s.dur + ' s' : Math.round(s.dur / 60) + ' min'}${s.form != null && s.mode === 'hoop' ? `, form ${s.form}` : ''}</small></span><b class="num">${head(s)}<small>${sub(s)}</small></b></button></li>`;
const drillRow = d => `<li><details><summary class="item"><span>${d.name}<small>${d.kit}, ${d.goal[1]} ${d.goal[0]}</small></span><b aria-hidden="true">+</b></summary><ol class="steps">${d.steps.map(x => `<li>${x}</li>`).join('')}</ol><div><button class="btn" data-drill="${d.id}">Start drill</button></div></details></li>`;

// ---------- Screens ----------
const screens = {
  home() {
    const S = store.sessions, W = weekStart(), wk = S.filter(s => s.at >= +W), days = new Set(wk.map(s => +day(s.at))), n = nextDrill(), l = level(), left = Math.max(0, store.profile.goal - days.size);
    view.innerHTML = `<section class="hero"><canvas aria-hidden="true"></canvas><div><h1>${store.profile.name ? `Ready to shoot, ${esc(store.profile.name)}?` : 'Only good form counts'}</h1><p class="row"><button class="btn dark" data-mode="hoop">Shoot at a hoop</button><button class="btn alt" data-mode="form">No hoop? Train form</button></p></div></section>
    <section class="band maple"><div class="two"><div><div class="head"><h2>This week</h2><p>${left ? `${left} more training ${left > 1 ? 'days' : 'day'} to reach your goal` : 'Weekly goal reached'}</p></div><div class="week">${'MTWTFSS'.split('').map((c, i) => { const d = new Date(W); d.setDate(d.getDate() + i); return `<i class="${days.has(+d) ? 'on' : ''} ${+d === +day(Date.now()) ? 'today' : ''}" aria-label="${d.toLocaleDateString(undefined, { weekday: 'long' })}${days.has(+d) ? ', trained' : ''}">${c}</i>`; }).join('')}</div></div>
    <div class="stats"><div><b class="num">${sum(wk, s => s.shots)}</b><span>shots</span></div><div><b class="num">${pct(sum(wk, s => s.makes), sum(wk, known)) ?? '–'}${sum(wk, known) ? '%' : ''}</b><span>made at the hoop</span></div><div><b class="num">${sum(wk, s => s.dribbles)}</b><span>dribbles</span></div></div></div></section>
    <section class="band"><div class="two"><div><div class="head"><h2>Next up</h2></div><div class="cue"><h3>${n.d.name}</h3><p>${n.why}</p><button class="btn" data-drill="${n.d.id}">Start ${n.d.goal[1]} ${n.d.goal[0]}</button></div></div>
    <div><div class="head"><h2>Latest sessions</h2>${S.length ? '<a href="#progress">See all</a>' : ''}</div>${S.length ? `<ul class="list">${S.slice(-3).reverse().map(item).join('')}</ul>` : '<div class="empty"><p>Your sessions will show up here. Want to see how it works first?</p><button class="btn alt" data-demo="form">Watch the demo</button></div>'}</div></div>
    ${S.length ? `<div class="bar"><b>${l.name}</b><span>${l.next ? `${l.next[0] - l.pts} points to ${l.next[1]}` : 'Top level'}</span><div class="track"><i class="fill" style="width:${l.done * 100}%"></i></div></div>` : ''}</section>`;
    animate($('.hero canvas'), hero);
  },
  train() {
    view.innerHTML = `<section class="band"><div class="head"><h1>Pick your training</h1></div><div class="modes">${Object.entries(MODES).map(([k, m]) => `<button class="mode" data-mode="${k}"><canvas aria-hidden="true"></canvas><div><span class="tag">${m.need}</span><h3>${m.name}</h3><p>${m.about}</p></div></button>`).join('')}</div></section>
    <section class="band dark"><div class="head"><h2>Challenges</h2></div><div class="chal">${CHALLENGES.map(c => { const b = bestOf(c.id); return `<button data-drill="${c.id}"><span><h3>${c.name}</h3><p>${c.about}</p></span><b class="num">${b || '–'}<small>${b ? 'best, ' + c.unit : 'no score yet'}</small></b></button>`; }).join('')}</div></section>
    <section class="band maple"><div class="head"><h2>Drills</h2><div class="chips" role="group" aria-label="Filter drills">${[['all', 'All'], ['nohoop', 'No hoop'], ['noball', 'No ball'], ['hoop', 'Hoop']].map(([k, n]) => `<button data-f="${k}" aria-pressed="${k === 'all'}">${n}</button>`).join('')}</div></div><ul class="list" id="drills"></ul></section>`;
    view.querySelectorAll('.mode canvas').forEach((c, i) => animate(c, small(Object.values(MODES)[i].move, !i)));
    const fill = f => { $('#drills').innerHTML = DRILLS.filter(d => f === 'all' || (f === 'hoop' ? d.mode === 'hoop' : f === 'nohoop' ? d.mode !== 'hoop' : /^No/.test(d.kit))).map(drillRow).join(''); };
    fill('all'); $('.chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; view.querySelectorAll('.chips button').forEach(x => x.setAttribute('aria-pressed', x === b)); fill(b.dataset.f); };
  },
  progress() {
    const S = store.sessions, l = level();
    if (!S.length) { view.innerHTML = `<section class="band"><div class="head"><h1>Your progress</h1></div><div class="empty"><h3>Nothing to show yet</h3><p>Finish one session and you will see your shooting, form and records here.</p><button class="btn" data-mode="form">Train form now</button></div></section>`; return; }
    const hoop = S.filter(s => s.mode === 'hoop' && known(s)), form = S.filter(s => s.form != null), short = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    const spots = {}; S.forEach(s => Object.entries(s.spots || {}).forEach(([k, [m, a]]) => { const o = spots[k] ||= [0, 0]; o[0] += m; o[1] += a; }));
    const best = [[Math.max(0, ...hoop.map(s => s.streak || 0)), 'makes in a row'], [Math.max(0, ...form.map(s => s.form)), 'best form score'], [Math.max(0, ...S.map(s => s.dribbles || 0)), 'dribbles in a session'], [Math.max(0, ...S.map(s => s.best || 0)), 'cm highest jump']].filter(b => b[0]);
    view.innerHTML = `<section class="band"><div class="head"><h1>Your progress</h1><p>${l.name}, ${l.pts} points</p></div><div class="stats"><div><b class="num">${sum(S, s => s.shots)}</b><span>shots counted</span></div><div><b class="num">${hoop.length ? pct(sum(hoop, s => s.makes), sum(hoop, known)) + '%' : '–'}</b><span>made at the hoop</span></div><div><b class="num">${S.length}</b><span>sessions</span></div><div><b class="num">${weekStreak()}</b><span>weeks in a row</span></div></div></section>
    <section class="band" style="padding-top:0"><div class="two"><div><h3>Shots per week</h3><div id="c1"></div></div>${form.length ? '<div><h3>Form score by session</h3><div id="c2"></div></div>' : ''}${hoop.length ? '<div><h3>Shots made by session, %</h3><div id="c3"></div></div>' : ''}${Object.keys(spots).length ? `<div><h3>Shooting by spot</h3>${Object.entries(spots).map(([k, [m, a]]) => `<div class="bar"><b>${SPOTS[k] || 'No spot set'}</b><span class="num">${pct(m, a)}% (${m}/${a})</span><div class="track"><i class="fill" style="width:${pct(m, a)}%"></i></div></div>`).join('')}</div>` : ''}</div></section>
    ${best.length ? `<section class="band maple"><div class="head"><h2>Personal bests</h2></div><div class="stats">${best.map(b => `<div><b class="num">${b[0]}</b><span>${b[1]}</span></div>`).join('')}</div></section>` : ''}
    <section class="band"><div class="head"><h2>All sessions</h2></div><ul class="list">${[...S].reverse().map(item).join('')}</ul></section>`;
    const weeks = []; for (let i = 7; i >= 0; i--) { const a = weekStart(); a.setDate(a.getDate() - 7 * i); const b = new Date(a); b.setDate(b.getDate() + 7); weeks.push({ name: short(a), v: sum(S.filter(s => s.at >= +a && s.at < +b), s => s.shots) }); }
    chart($('#c1'), weeks, { kind: 'bar' }); if (form.length) chart($('#c2'), form.slice(-20).map(s => ({ name: short(s.at), v: s.form })), { max: 100 }); if (hoop.length) chart($('#c3'), hoop.slice(-20).map(s => ({ name: short(s.at), v: pct(s.makes, known(s)) })), { max: 100, unit: '%' });
  },
  me() {
    const p = store.profile;
    view.innerHTML = `<section class="band"><div class="two"><div><div class="head"><h1>Player</h1></div><form id="me"><label>Name<input id="p-name" name="name" maxlength="30" autocomplete="given-name" value="${esc(p.name)}"></label><label>Shooting hand<select id="p-hand" name="hand"><option value="right">Right</option><option value="left"${p.hand === 'left' ? ' selected' : ''}>Left</option></select></label><label>Height in cm<input id="p-cm" name="cm" type="number" min="90" max="240" value="${p.cm}"></label><label>Training days per week<select id="p-goal" name="goal">${[1, 2, 3, 4, 5, 6, 7].map(n => `<option${n === p.goal ? ' selected' : ''}>${n}</option>`).join('')}</select></label></form></div>
    <div><div class="head"><h2>Good to know</h2></div><ul class="list"><li><p class="item">Your camera picture never leaves your device. Only your numbers are saved, ${store.synced ? 'in your own private space on this page and in this browser' : installed ? 'in this app on this phone' : 'in this browser'}.</p></li><li><p class="item">The form ranges are general coaching guides. Many good shooters break some of them. Repeating the same motion matters most.</p></li><li><p class="item">Jump height is an estimate based on the height you enter here. Use it to compare your own jumps.</p></li><li><p class="item">A rep only counts when every part of your form is acceptable. You choose how strict that is before you start, and you can count a rep by hand if the camera got it wrong.</p></li></ul>${installCard()}</div></div></section>`;
    $('#me').onsubmit = e => e.preventDefault();
    $('#me').onchange = e => { const { name, value } = e.target, v = name === 'cm' ? Math.max(90, Math.min(240, +value || 175)) : name === 'goal' ? +value : value.trim(); if (name === 'cm') e.target.value = v; store.setProfile({ [name]: v }); toast('Saved'); };
  }
};

export function showSession(id, fresh, shot) {
  const s = store.sessions.find(x => x.id === id); if (!s) return go('progress'); anims = []; view.dataset.s = id;
  const cue = s.metrics && Object.keys(s.metrics).length ? cueFor(s.metrics) : null, drill = cue?.key && DRILLS.find(d => d.id === FORM[cue.key].drill), kn = known(s);
  const stats = s.mode === 'dribble' ? [[s.dribbles, 'dribbles'], [`${s.left} / ${s.right}`, 'left / right hand'], [s.pace || '–', 'per minute'], [s.crosses, 'hand changes'], [s.steady != null ? s.steady + '%' : '–', 'even rhythm']]
    : s.mode === 'jump' ? [[s.jumps, 'jumps'], [s.best + ' cm', 'best'], [s.avg + ' cm', 'average']]
    : [...(s.mode === 'hoop' ? [[`${s.makes}/${kn}`, 'made'], [kn ? pct(s.makes, kn) + '%' : '–', 'shooting'], [s.streak || 0, 'best streak']] : [[s.shots, s.rule && s.rule !== 'all' ? 'good reps' : 'shots'], [s.streak || 0, 'best streak']]), ...(s.nocount ? [[s.nocount, 'did not count']] : []), [s.form ?? '–', 'form score'], [s.repeat != null ? s.repeat + '%' : '–', 'same motion each time']];
  view.innerHTML = `<section class="band maple"><div class="head"><h1>${esc(plan(s.drill)?.name || MODES[s.mode].short)}</h1><p>${when(s.at)}</p></div><div class="stats">${stats.map(([a, b]) => `<div><b class="num">${esc(a)}</b><span>${b}</span></div>`).join('')}</div></section>
  <section class="band" id="po" hidden></section><section class="band"><div class="two">${s.form != null ? `<div><div class="head"><h2>Your form</h2><span class="key">target range</span></div>${Object.keys(FORM).filter(k => s.metrics[k] != null).map(k => { const m = FORM[k], x = v => Math.max(0, Math.min(100, (v - m.min) / (m.max - m.min) * 100)), v = s.metrics[k], ok = partScore(k, v) >= 85; return `<div class="bar"><b>${m.name}</b><span class="num">${show(k, v)}</span><div class="track"><i style="left:${x(m.lo)}%;width:${x(m.hi) - x(m.lo)}%"></i><u style="left:${x(v)}%"></u></div>${ok ? '' : `<p>${v < m.lo ? m.low : m.high}</p>`}</div>`; }).join('')}</div>` : ''}
  <div style="display:grid;gap:28px;align-content:start">${cue ? `<div class="cue"><h3>${cue.key ? 'Work on this next' : 'Looking good'}</h3><p>${cue.text}</p>${drill ? `<button class="btn" data-drill="${drill.id}">Try ${drill.name}</button>` : ''}</div>` : ''}
  ${s.mode === 'dribble' ? `<div class="cue"><h3>${s.stance > 155 ? 'Get lower' : 'Good stance'}</h3><p>${s.stance > 155 ? 'Your legs were almost straight. Bend your knees so the ball has less distance to travel.' : 'You stayed low.'} ${Math.min(s.left, s.right) < 0.3 * s.dribbles ? `Give your ${s.left < s.right ? 'left' : 'right'} hand more work next time.` : 'Both hands got work.'}</p></div>` : ''}
  ${s.list?.length ? `<div><h3 style="margin-bottom:12px">${s.mode === 'jump' ? 'Every jump, cm' : 'Every shot, with form score'}</h3><div class="seq">${s.list.map(q => s.mode === 'jump' ? `<span>${q.cm}</span>` : `<span class="${['made', 'missed', 'no'].includes(q.r) ? q.r : s.mode === 'form' ? 'made' : ''}" title="${q.r === 'no' ? 'not counted: ' + (NO[q.w === 'kneeLow' ? 'knee' : q.w] || '') : q.r || 'shot'}">${q.s ?? '·'}</span>`).join('')}</div>${s.mode === 'jump' ? '' : `<p class="tag" style="margin-top:10px">${s.mode === 'hoop' ? 'Orange is made, outline is missed' : 'Orange counted'}${s.nocount ? ', crossed out did not count' : ''}.</p>`}</div>` : ''}
  ${s.nocount ? `<div><h3>Why reps did not count</h3>${Object.entries((s.list || []).filter(q => q.r === 'no').reduce((o, q) => { const k = q.w === 'kneeLow' ? 'knee' : q.w; o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<div class="bar"><b>${NO[k] || 'Form not clean'}</b><span class="num">${n}</span><div class="track"><i class="fill" style="width:${100 * n / s.nocount}%"></i></div></div>`).join('')}</div>` : ''}
  <div class="row"><button class="btn" data-again="${s.mode}">Go again</button><a class="btn alt" href="#home" data-home>Done</a><button class="btn text" id="del">Delete session</button></div></div></div></section>`;
  $('#del').onclick = () => { const old = store.remove(id); go('progress'); toast('Session deleted', 'Undo', () => { const { sync, ...o } = old; store.save(o); render(); }); };
  $('[data-again]').onclick = () => openLive({ mode: s.mode, drill: plan(s.drill) });
  scrollTo(0, 0); view.focus({ preventScroll: true }); if (shot) poster(s, shot); if (fresh) party(s);
}

// The best shot as a picture. It is only offered straight after the session, because no picture is stored.
async function poster(s, shot) {
  const host = $('#po'), kn = known(s); try { await document.fonts?.load('800 100px Archivo'); } catch {}
  const [big, label] = s.mode === 'hoop' && kn ? [`${s.makes}/${kn}`, 'made'] : [`${s.shots}`, 'good reps'], cv = makePoster(shot, { score: shot.score, big, label, name: store.profile.name, hand: store.profile.hand });
  if (view.dataset.s !== s.id) return; const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92)); if (view.dataset.s !== s.id || !blob) return; const name = `splashform-${shot.score}.jpg`;
  host.innerHTML = '<div class="poster"><img alt="Your best shot of the session, with its form score"><div><h2>Shot of the session</h2><p>Your best form today. The picture is only on this device, so save it before you leave this page.</p><button class="btn" id="sv">Save picture</button></div></div>';
  $('img', host).src = URL.createObjectURL(blob); host.hidden = false; const dl = window.claude?.use ? await claude.use('downloads').catch(() => null) : null, b = $('#sv', host); if (!b) return;
  if (window.claude?.use && !dl) { b.remove(); $('p', host).textContent = 'Your best form today. Take a screenshot to keep it, because the picture is not stored.'; return; }
  b.onclick = async () => { if (!dl) { const a = document.createElement('a'); a.href = $('img', host).src; a.download = name; if (window.Native) { const fr = new FileReader(); fr.onload = () => toast(Native.save(name, fr.result.split(',')[1]) ? 'Saved to your gallery' : 'Could not save here. Take a screenshot instead.'); fr.readAsDataURL(blob); return; } const f = new File([blob], name, { type: 'image/jpeg' }); if (ios && navigator.canShare?.({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; } a.click(); return; } try { await dl.save({ filename: name, data: blob }); toast('Picture saved'); } catch (e) { if (e?.code !== 'declined') toast('Could not save here. Take a screenshot instead.'); } };
}
function party(s) {
  const c = CHALLENGES.find(x => x.id === s.drill), old = c ? bestOf(c.id, s.id) : 0, now = c ? c.score(s) || 0 : 0, pts = sum(store.sessions, xp), rank = v => LEVELS.filter(l => v >= l[0]).pop()[1], up = rank(pts) !== rank(pts - xp(s));
  const text = up ? `Level up: ${rank(pts)}` : c && now > old ? `New best: ${now} ${c.unit}` : ''; if (!text) return toast('Session saved');
  const o = document.createElement('div'); o.className = 'party'; o.innerHTML = '<canvas></canvas><div class="pop"></div>'; document.body.append(o); const fx = new Fx($('canvas', o), $('.pop', o)); fx.word(text, 'small hot stay'); if (store.profile.sound !== false) hit('horn');
  for (let i = 0; i < 4; i++) setTimeout(() => fx.burst(innerWidth * (0.2 + Math.random() * 0.6), innerHeight * (0.25 + Math.random() * 0.4), 1.2), i * 260); o.onclick = () => o.remove(); setTimeout(() => o.remove(), 3200);
}

// ---------- Navigation ----------
const NAV = [['home', 'Home', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'], ['train', 'Train', 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3v18'], ['progress', 'Progress', 'M4 20V10M10 20V4M16 20v-7M22 20H2'], ['me', 'Player', 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-5 4-7 8-7s8 2 8 7']];
$('#nav').innerHTML = NAV.map(([k, n, d]) => `<a href="#${k}" data-k="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>${n}</a>`).join('');
const go = k => { if (location.hash === '#' + k) render(); else location.hash = k; };
export function render() {
  const k = screens[location.hash.slice(1)] ? location.hash.slice(1) : 'home'; anims = []; delete view.dataset.s; screens[k]();
  document.querySelectorAll('#nav a').forEach(a => a.dataset.k === k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); scrollTo(0, 0);
}
addEventListener('hashchange', render);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mode],[data-drill],[data-demo],[data-s],[data-home],#nav a'); if (!b || b === view) return; const d = b.dataset;
  if (d.mode) openLive({ mode: d.mode }); else if (d.demo) openLive({ mode: d.demo, demo: true });
  else if (d.drill) { const x = plan(d.drill); openLive({ mode: x.mode, drill: x }); } else if (d.s) showSession(d.s);
  else if (b.getAttribute('href') === location.hash || ('home' in d)) { e.preventDefault(); go(d.k || 'home'); }
});
store.onChange(() => { if (!view.dataset.s && !view.contains(document.activeElement)) render(); });
render(); store.connect();
try { const r = sessionStorage.getItem('rw:resume'); if (r) { sessionStorage.removeItem('rw:resume'); const q = JSON.parse(r); openLive({ mode: q.mode, drill: plan(q.drill) }); } } catch {}
