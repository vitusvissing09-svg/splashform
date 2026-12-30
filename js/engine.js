// Splashform tracking engine. Pure functions and classes, no DOM, so it can be tested in Node.
// Pose frames: { t: seconds, lm: 33 image landmarks (0..1), world: 33 landmarks in metres, aspect: width/height }

export const J = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16,
  hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28 };

const deg = 180 / Math.PI;
export function angle(a, b, c) {
  const u = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)], v = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const d = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], m = Math.hypot(...u) * Math.hypot(...v);
  return m ? Math.acos(Math.max(-1, Math.min(1, d / m))) * deg : 180;
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const mean = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0;
const sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(v => (v - m) ** 2))); };
const median = a => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };

// Everything the detectors need from one frame, in units of torso length.
export function measure(f) {
  const { lm, world, aspect } = f, p = i => ({ x: lm[i].x * aspect, y: lm[i].y });
  const sh = mid(p(J.shL), p(J.shR)), hip = mid(p(J.hipL), p(J.hipR));
  const torso = Math.max(0.02, Math.hypot(sh.x - hip.x, sh.y - hip.y));
  const arm = s => {
    const S = s === 'left' ? [J.shL, J.elL, J.wrL] : [J.shR, J.elR, J.wrR];
    const w = p(S[2]), s0 = p(S[0]);
    return { elbow: angle(world[S[0]], world[S[1]], world[S[2]]), up: (s0.y - w.y) / torso,
      overHead: (p(J.nose).y - w.y) / torso, wristY: w.y, vis: Math.min(...S.map(i => lm[i].visibility ?? 1)) };
  };
  const knee = (a, b, c) => angle(world[a], world[b], world[c]);
  const vL = lm[J.knL].visibility ?? 1, vR = lm[J.knR].visibility ?? 1;
  const kL = knee(J.hipL, J.knL, J.anL), kR = knee(J.hipR, J.knR, J.anR);
  return { t: f.t, torso, hip, sh, left: arm('left'), right: arm('right'),
    knee: (kL * vL + kR * vR) / (vL + vR || 1), legVis: Math.max(vL, vR),
    ankleY: (p(J.anL).y + p(J.anR).y) / 2, noseY: p(J.nose).y,
    headDrop: (p(J.nose).y - mid(p(J.earL), p(J.earR)).y) / torso };
}

// Middle value of each frame and its neighbours, so one bad frame cannot decide anything.
const steady = a => a.map((v, i) => median(a.slice(Math.max(0, i - 2), i + 3)));

// ---------- Form ----------
// lo..hi is full marks; the score falls to 0 over `fall` outside it.
export const FORM = {
  knee: { name: 'Knee bend', unit: '°', lo: 100, hi: 145, fall: 45, min: 60, max: 180, w: 1,
    low: 'You sink very deep. Bend a little less and go up sooner.', high: 'Bend your knees more. The power comes from your legs.', drill: 'chair' },
  elbow: { name: 'Elbow at set point', unit: '°', lo: 55, hi: 105, fall: 45, min: 20, max: 180, w: 1,
    low: 'The ball is too close to your face. Give your arm some space.', high: 'Tuck your elbow in to about 90° under the ball before you shoot.', drill: 'onehand' },
  extend: { name: 'Arm extension', unit: '°', lo: 155, hi: 180, fall: 50, min: 90, max: 180, w: 1.2,
    low: 'Finish with a straight arm. Reach up and through the ball.', high: '', drill: 'wall' },
  height: { name: 'Release height', unit: '%', lo: 45, hi: 200, fall: 55, min: 0, max: 130, w: 1,
    low: 'Let the ball go higher, well above your forehead.', high: '', drill: 'wall' },
  follow: { name: 'Follow-through hold', unit: 's', lo: 0.5, hi: 9, fall: 0.5, min: 0, max: 1, w: 1.2, dp: 1,
    low: 'Hold your follow-through until the ball lands.', high: '', drill: 'freeze' },
  balance: { name: 'Body drift', unit: '%', lo: 0, hi: 45, fall: 90, min: 0, max: 150, w: 0.8,
    low: '', high: 'Land close to where you took off. You are drifting.', drill: 'chair' },
  rhythm: { name: 'Dip to release', unit: 's', lo: 0.12, hi: 0.75, fall: 0.6, min: 0, max: 1.4, w: 0.8, dp: 1,
    low: 'Slow down slightly and let your legs load first.', high: 'Make it one smooth motion. There is a pause on the way up.', drill: 'freeze' }
};
export const partScore = (k, v) => {
  const m = FORM[k]; if (v == null) return null;
  const off = v < m.lo ? m.lo - v : v > m.hi ? v - m.hi : 0;
  return Math.round(100 * Math.max(0, 1 - off / m.fall));
};
export function formScore(metrics) {
  let s = 0, w = 0;
  for (const k in FORM) { const p = partScore(k, metrics[k]); if (p != null) { s += p * FORM[k].w; w += FORM[k].w; } }
  return w ? Math.round(s / w) : null;
}
export function cueFor(metrics) {
  let worst = null;
  for (const k in FORM) { const p = partScore(k, metrics[k]); if (p != null && p < 85 && (!worst || p < worst.p)) worst = { p, k }; }
  if (!worst) return { key: null, text: 'Clean shot. Repeat that one.' };
  const m = FORM[worst.k];
  return { key: worst.k, text: metrics[worst.k] < m.lo ? m.low : m.high };
}

// Decides whether a rep counts. Every part has to be acceptable, not just the average.
export const RULES = { all: { name: 'Every shot', part: 0, total: 0 }, good: { name: 'Good form', part: 55, total: 75 }, perfect: { name: 'Perfect form', part: 75, total: 90 } };
export function judgeForm(metrics, rule = 'good', skip = []) {
  const R = RULES[rule], use = Object.keys(FORM).filter(k => !skip.includes(k)), M = {}; let worst = null;
  if (rule === 'all') return { ok: true, key: null };
  if (metrics.knee == null && use.includes('knee')) return { ok: false, key: 'legs' };
  for (const k of use) { if (metrics[k] == null) continue; M[k] = metrics[k]; const p = partScore(k, metrics[k]); if (!worst || p < worst.p) worst = { k, p }; }
  const ok = !!worst && worst.p >= R.part && formScore(M) >= R.total;
  return { ok, key: ok || !worst ? null : worst.k, high: !ok && worst ? metrics[worst.k] > FORM[worst.k].hi : false };
}

// Counts shooting motions: the elbow is bent, the hand rises, and the arm opens above the head.
export class ShotDetector {
  constructor({ hand = 'right' } = {}) {
    this.hand = hand; this.other = hand === 'left' ? 'right' : 'left';
    this.buf = []; this.state = 'ready'; this.lastRelease = -9;
  }
  // The shooting arm may be hidden behind the body, so either arm can show that a shot happened.
  opened(m, past, side) {
    const a = m[side], arms = past.map(b => b[side]);
    return a.elbow > (side === this.hand ? 128 : 124) && a.overHead > 0.12 && a.overHead < 0.9 &&
      Math.min(...arms.map(b => b.elbow)) < 118 && a.up - Math.min(...arms.map(b => b.up)) > 0.45;
  }
  push(f) {
    const m = measure(f), out = [], prev = this.buf[this.buf.length - 1];
    if (!prev || m.t - prev.t > 0.4) { this.buf = []; this.since = m.t; if (this.state === 'check') this.state = 'ready'; }   // the first moments of tracking are jumpy
    this.buf.push(m); while (this.buf[0].t < m.t - 3) this.buf.shift();
    if (this.state === 'ready') {
      const past = this.buf.filter(b => b.t > m.t - 0.9 && b.t < m.t);
      if (past.length >= 4 && m.t - this.since >= 0.6 && m.t - this.lastRelease > 1.1 && Math.max(m.left.vis, m.right.vis) > 0.3) {
        const side = [this.hand, this.other].find(s => this.opened(m, past, s));
        if (side) { this.state = 'check'; this.rel = m; this.side = side; }
      }
    } else if (this.state === 'check') {                       // a one-frame glitch is not a shot
      if (m[this.side].overHead < 0.05 || m[this.side].overHead > 0.9) this.state = 'ready';
      else if (m.t - this.rel.t >= 0.09) {
        const r = this.rel; this.state = 'follow'; this.lastRelease = r.t;
        this.arm = r[this.hand].vis > 0.4 || r[this.hand].vis >= r[this.other].vis ? this.hand : this.other;
        this.best = r[this.arm].elbow; this.high = r[this.arm].overHead; this.held = r.t;
        out.push({ type: 'release', t: r.t });
      }
    }
    const a = m[this.arm || this.hand];
    if (this.state === 'follow') {
      const dt = m.t - this.rel.t;
      if (dt < 0.4) { this.best = Math.max(this.best, a.elbow); this.high = Math.max(this.high, a.overHead); }
      if (a.up > 0.15 && a.elbow > 105) this.held = m.t;
      if (dt > 0.8 || m.t - this.held > 0.2) { this.state = 'lower'; out.push(this.finish(m)); }
    }
    if (this.state === 'lower' && (a.up < 0.35 || m.t - this.lastRelease > 3)) this.state = 'ready';
    return out;
  }
  finish(end) {
    const r = this.rel, pre = this.buf.filter(b => b.t >= Math.max(r.t - 1.1, this.since + 0.3) && b.t <= r.t), M = {};
    const legs = pre.filter(b => b.legVis > 0.4);
    const bends = steady(legs.map(b => b.knee)), deep = Math.min(...bends), at = bends.reduce((l, v, i) => v <= deep + 10 ? i : l, -1), dip = legs[at];
    if (dip) { M.knee = deep; M.rhythm = r.t - dip.t; }
    const set = pre.filter(b => b[this.arm].up > -0.15); if (set.length) M.elbow = Math.min(...steady(set.map(b => b[this.arm].elbow)));
    M.extend = this.best; M.height = this.high * 100; M.follow = Math.max(0, this.held - r.t);
    const land = this.buf.filter(b => b.t > r.t + 0.15 && b.t < r.t + 0.4).pop() || end;
    const off = pre.find(b => b.t >= r.t - 0.3);              // take-off to landing, not the steps into the shot
    if (off) M.balance = Math.abs(land.hip.x - off.hip.x) / r.torso * 100;
    for (const k in M) M[k] = Math.round(M[k] * 100) / 100;
    const cue = cueFor(M);
    return { type: 'shot', t: r.t, metrics: M, arm: this.arm, score: formScore(M), cue: cue.text, cueKey: cue.key };
  }
}

// ---------- Ball at the rim ----------
// Works on a small square crop around the rim. Coordinates are in rim widths from the rim centre, y down.
export const ROI = { n: 128, half: 2.6 };
export class BallTracker {
  constructor() { this.bg = null; this.track = []; }
  reset() { this.bg = null; this.track = []; }
  push(t, px) {
    const n = ROI.n, N = n * n, first = !this.bg;
    if (first) { this.bg = new Float32Array(N * 3); this.mask = new Uint8Array(N); this.stack = new Int32Array(N); }
    const { bg, mask, stack } = this; let moving = 0;
    for (let i = 0; i < N; i++) {
      const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2], o = i * 3;
      if (first) { bg[o] = r; bg[o + 1] = g; bg[o + 2] = b; mask[i] = 0; continue; }
      const d = Math.abs(r - bg[o]) + Math.abs(g - bg[o + 1]) + Math.abs(b - bg[o + 2]), k = d > 60 ? 0.02 : 0.08;
      // ball coloured, or clearly redder than what is normally there (a dark ball against blue sky)
      const warm = (r > g * 1.08 && r > b * 1.11) || (r > g * 1.02 && (r - b) - (bg[o] - bg[o + 2]) > 15);
      mask[i] = d > 60 ? (warm ? 2 : 1) : 0; if (mask[i]) moving++;
      bg[o] += (r - bg[o]) * k; bg[o + 1] += (g - bg[o + 1]) * k; bg[o + 2] += (b - bg[o + 2]) * k;
    }
    if (first) return null;
    if (moving > N * 0.35) { this.bg = null; return null; }   // the camera moved: learn the background again
    const unit = n / (2 * ROI.half), ballArea = Math.PI * (0.27 * unit) ** 2;
    const prev = this.track[this.track.length - 1]; let best = null;
    for (let s = 0; s < N; s++) {
      if (mask[s] !== 2) continue;
      let top = 0, area = 0, sx = 0, sy = 0, x0 = n, x1 = 0, y0 = n, y1 = 0; stack[top++] = s; mask[s] = 0;
      while (top) {
        const i = stack[--top], x = i % n, y = (i / n) | 0; area++; sx += x; sy += y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x && mask[i - 1] === 2) { mask[i - 1] = 0; stack[top++] = i - 1; }
        if (x < n - 1 && mask[i + 1] === 2) { mask[i + 1] = 0; stack[top++] = i + 1; }
        if (y && mask[i - n] === 2) { mask[i - n] = 0; stack[top++] = i - n; }
        if (y < n - 1 && mask[i + n] === 2) { mask[i + n] = 0; stack[top++] = i + n; }
      }
      const rel = area / ballArea; if (rel < 0.12 || rel > 3.5) continue;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, fill = area / (w * h), long = Math.max(w, h) / Math.min(w, h);
      if (fill < 0.4 || long > 3) continue;
      const p = { t, x: (sx / area + 0.5) / unit - ROI.half, y: (sy / area + 0.5) / unit - ROI.half };
      let q = fill - Math.abs(Math.log(rel)) * 0.35 - (long - 1) * 0.15;
      if (prev && t - prev.t < 0.35) q -= Math.hypot(p.x - prev.x, p.y - prev.y) * 0.35;
      if (!best || q > best.q) best = { ...p, q };
    }
    if (best) { this.track.push(best); while (this.track[0].t < t - 4) this.track.shift(); }
    return best;
  }
}

// Reads the ball's path. 'made', 'missed', or null while it is still undecided.
export function readPath(track, from) {
  const p = track.filter(q => q.t >= from);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i]; if (!(a.y < 0 && b.y >= 0) || b.t - a.t > 0.4) continue;
    const x = a.x + (b.x - a.x) * (-a.y / (b.y - a.y)); if (Math.abs(x) > 0.55) continue;
    const under = p.slice(i).find(q => q.t - b.t < 0.7 && q.y > 0.35 && q.y < 2 && Math.abs(q.x) < 0.7);
    if (under) return { result: 'made', t: under.t };
  }
  return null;
}

// Joins shooting motions to what happens at the rim.
export class HoopJudge {
  constructor() { this.ball = new BallTracker(); this.open = []; this.lastClose = -9; }
  release(shot) { this.open.push({ shot, from: shot.t + 0.25 }); }
  push(t, px) {
    const out = [], hit = this.ball.push(t, px), tr = this.ball.track;
    for (const o of [...this.open]) {
      const next = this.open[this.open.indexOf(o) + 1];
      const made = readPath(tr, o.from), near = tr.filter(q => q.t >= o.from && Math.hypot(q.x, q.y) < 2.4);
      if (near.length && !o.seen) o.seen = near[0].t;
      let result = made && made.result;
      if (!result && (t - o.from > 3.4 || (o.seen && t - o.seen > 2) || (next && t - next.from > 0.6))) result = near.length > 1 ? 'missed' : 'unsure';
      if (result) { this.open.splice(this.open.indexOf(o), 1); this.lastClose = t; out.push({ type: 'result', shot: o.shot, result, t }); }
    }
    this.hit = hit; return out;
  }
}

// ---------- Dribbling ----------
export class DribbleDetector {
  constructor() { this.h = { left: this.fresh(), right: this.fresh() }; this.events = []; this.look = []; }
  fresh() { return { dir: 0, top: null, low: null }; }
  push(f) {
    const m = measure(f), out = []; this.look.push(m.headDrop);
    for (const side of ['left', 'right']) {
      const a = m[side], s = this.h[side], y = -a.up;            // y grows downwards, 0 is the shoulder
      if (a.vis < 0.3 || y < 0.25) { this.h[side] = this.fresh(); continue; }
      if (!s.top) { s.top = s.low = { y, t: m.t }; continue; }
      if (s.dir <= 0) {
        if (y < s.top.y) s.top = { y, t: m.t };
        if (y - s.top.y > 0.1) { s.dir = 1; s.low = { y, t: m.t }; }
      } else {
        if (y > s.low.y) s.low = { y, t: m.t, knee: m.knee };
        if (s.low.y - y > 0.08) {
          const amp = s.low.y - s.top.y, dur = s.low.t - s.top.t;
          if (amp > 0.16 && dur > 0.05 && dur < 0.9) this.add({ type: 'dribble', hand: side, t: s.low.t, amp, low: s.low.y, knee: m.knee }, out);
          s.dir = -1; s.top = { y, t: m.t };
        }
      }
    }
    return out;
  }
  add(e, out) {
    const last = this.events[this.events.length - 1];
    if (last && e.t - last.t < 0.17) { if (last.hand !== e.hand && e.amp > last.amp) Object.assign(last, e); return; }
    this.events.push(e); out.push(e);
  }
  summary() {
    const e = this.events, gaps = e.slice(1).map((v, i) => v.t - e[i].t).filter(g => g < 1.5);
    const left = e.filter(v => v.hand === 'left').length;
    return { dribbles: e.length, left, right: e.length - left, crosses: e.filter((v, i) => i && v.hand !== e[i - 1].hand && v.t - e[i - 1].t < 1).length,
      pace: gaps.length ? Math.round(60 / mean(gaps)) : 0,
      steady: gaps.length > 3 ? Math.max(0, Math.round(100 * (1 - sd(gaps) / mean(gaps)))) : null,
      stance: e.length ? Math.round(mean(e.map(v => v.knee))) : null,
      eyes: this.look.length ? Math.round(100 * this.look.filter(v => v < 0.16).length / this.look.length) : null };
  }
}

// ---------- Jumps ----------
export class JumpDetector {
  constructor({ heightCm = 175 } = {}) { this.cm = heightCm; this.still = []; this.air = null; }
  push(f) {
    const m = measure(f), out = []; if (m.legVis < 0.4) return out;
    if (!this.air) {
      const s = this.still;
      if (s.length > 10) {
        const base = { hip: median(s.map(v => v.hip)), ank: median(s.map(v => v.ank)), body: median(s.map(v => v.body)) };
        if (base.hip - m.hip.y > 0.14 * m.torso && base.ank - m.ankleY > 0.1 * m.torso) { this.air = { t: m.t, peak: base.hip - m.hip.y, base }; return out; }
      }
      if (m.knee > 155) { s.push({ hip: m.hip.y, ank: m.ankleY, body: m.ankleY - m.noseY }); if (s.length > 75) s.shift(); }
    } else {
      const a = this.air, rise = a.base.hip - m.hip.y; a.peak = Math.max(a.peak, rise);
      if (a.base.ank - m.ankleY < 0.06 * m.torso) {
        if (m.t - a.t > 0.12) out.push({ type: 'jump', t: a.t, cm: Math.round(a.peak / (a.base.body / 0.89) * this.cm), hang: Math.round((m.t - a.t) * 100) / 100 });
        this.air = null;
      } else if (m.t - a.t > 1.3) { this.air = null; this.still = []; }
    }
    return out;
  }
}

// ---------- Session totals ----------
export function shotSummary(shots) {
  const scored = shots.filter(s => s.score != null), metrics = {}, spread = [];
  for (const k in FORM) {
    const v = scored.map(s => s.metrics[k]).filter(x => x != null); if (!v.length) continue;
    metrics[k] = Math.round(mean(v) * 100) / 100;
    if (v.length > 2 && k !== 'balance') spread.push(Math.min(1, sd(v) / FORM[k].fall));
  }
  return { shots: shots.length, makes: shots.filter(s => s.result === 'made').length, misses: shots.filter(s => s.result === 'missed').length,
    form: scored.length ? Math.round(mean(scored.map(s => s.score))) : null, metrics,
    repeat: spread.length ? Math.round(100 * (1 - mean(spread))) : null };
}
