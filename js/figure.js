// The animated player: draws the illustrations and also produces pose frames for the demo.
// Units: 1 = body height, origin at the feet, y up is negative. Angles are degrees from straight up, forwards positive.
const L = { shin: 0.25, thigh: 0.25, torso: 0.3, neck: 0.115, ua: 0.165, fa: 0.15, hand: 0.055 };
const go = (p, len, a) => ({ x: p.x + len * Math.sin(a * Math.PI / 180), y: p.y - len * Math.cos(a * Math.PI / 180) });
const K = (t, shin, thigh, torso, ua, fa, hand, up = 0) => ({ t, shin, thigh, torso, ua, fa, hand, up });

export const MOVES = {
  shoot: { len: 3.6, release: 1.2, keys: [K(0, 10, -12, 5, 165, 78, 70), K(0.5, 28, -38, 18, 158, 58, 40), K(0.95, 14, -20, 4, 76, -14, -40),
    K(1.2, 0, 0, 2, 30, 22, 20, 0.09), K(1.38, 0, 0, 2, 27, 26, 100, 0.12), K(1.68, 16, -18, 4, 28, 28, 112), K(2.4, 6, -8, 3, 30, 30, 112), K(2.9, 6, -8, 4, 165, 80, 70), K(3.6, 10, -12, 5, 165, 78, 70)] },
  dribble: { len: 0.62, keys: [K(0, 30, -42, 24, 168, 88, 100), K(0.24, 32, -45, 26, 160, 128, 130), K(0.42, 32, -45, 26, 162, 122, 105), K(0.62, 30, -42, 24, 168, 88, 100)] },
  jump: { len: 2.4, keys: [K(0, 3, -4, 2, 176, 170, 170), K(0.6, 3, -4, 2, 176, 170, 170), K(1.0, 36, -52, 34, 235, 225, 225), K(1.24, 0, 0, 2, 40, 15, 12, 0.08), K(1.44, 0, 0, 1, 15, 8, 5, 0.26), K(1.66, 2, -4, 2, 50, 30, 20, 0.05), K(1.82, 26, -34, 16, 130, 100, 90), K(2.4, 3, -4, 2, 176, 170, 170)] }
};

export function poseAt(move, time) {
  const m = MOVES[move], t = ((time % m.len) + m.len) % m.len, k = m.keys;
  let i = 0; while (i < k.length - 2 && k[i + 1].t <= t) i++;
  const a = k[i], b = k[i + 1], u = (t - a.t) / (b.t - a.t), e = u * u * (3 - 2 * u), q = {};
  for (const n in a) q[n] = a[n] + (b[n] - a[n]) * e;
  const ankle = { x: 0, y: -0.045 - q.up }, knee = go(ankle, L.shin, q.shin), hip = go(knee, L.thigh, q.thigh), sh = go(hip, L.torso, q.torso);
  const head = go(sh, L.neck, q.torso * 0.4 + 5), elbow = go(sh, L.ua, q.ua), wrist = go(elbow, L.fa, q.fa), hand = go(wrist, L.hand, q.hand);
  const ankle2 = { x: -0.09, y: ankle.y }, knee2 = go(ankle2, L.shin, q.shin + 7);
  const still = move === 'dribble', el2 = go(sh, L.ua, still ? 140 : q.ua + 9), wr2 = go(el2, L.fa, still ? 62 : q.fa + 9);
  let ball = null; const inHand = { x: wrist.x + 0.062 * Math.sin((q.hand + 12) * Math.PI / 180) + 0.02, y: wrist.y - 0.075 };
  if (move === 'shoot') ball = t < m.release || t > 2.95 ? (t < 0.7 || t > 2.95 ? { x: wrist.x + 0.06, y: wrist.y - 0.03 } : inHand) : null;
  if (move === 'dribble') { const h = { x: hand.x + 0.03, y: hand.y + 0.06 }, f = -0.055, down = t < 0.14 ? 0 : t < 0.34 ? (t - 0.14) / 0.2 : t < 0.54 ? 1 - (t - 0.34) / 0.2 : 0;
    ball = { x: h.x + 0.03 * down, y: h.y + (f - h.y) * down }; }
  return { t, ankle, knee, hip, sh, head, elbow, wrist, hand, ankle2, knee2, el2, wr2, ball, up: q.up };
}

export function toFrame(p, t, aspect = 0.75) {
  const at = q => ({ x: 0.42 + q.x * 0.72 / aspect, y: 0.93 + q.y * 0.72, visibility: 0.99 });
  const w = (q, z) => ({ x: q.x * 1.8, y: q.y * 1.8, z }), lm = Array(33).fill(at(p.head)), world = Array(33).fill(w(p.head, 0));
  const nose = { x: p.head.x + 0.06, y: p.head.y + 0.01 };
  lm[0] = at(nose); world[0] = w(nose, 0);
  [[11, p.sh], [13, p.elbow], [15, p.wrist], [23, p.hip], [25, p.knee], [27, p.ankle]].forEach(([i, q]) => {
    const o = { 13: p.el2, 15: p.wr2 }[i] || q;
    lm[i + 1] = at(q); world[i + 1] = w(q, 0.12); lm[i] = at(o); world[i] = w(o, -0.12);
  });
  return { t, lm, world, aspect };
}

export function drawBall(c, x, y, r, spin = 0) {
  c.save(); c.translate(x, y); c.rotate(spin);
  const g = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, '#f8954a'); g.addColorStop(1, '#c8490f');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill();
  c.strokeStyle = '#2a1610'; c.lineWidth = Math.max(1, r * 0.09); c.stroke();
  c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.moveTo(0, -r); c.lineTo(0, r);
  c.moveTo(-r * 0.72, -r * 0.7); c.quadraticCurveTo(-r * 0.1, 0, -r * 0.72, r * 0.7); c.moveTo(r * 0.72, -r * 0.7); c.quadraticCurveTo(r * 0.1, 0, r * 0.72, r * 0.7); c.stroke();
  c.restore();
}

export function drawPlayer(c, p, X, Y, S, ball = true) {
  const P = q => [X + q.x * S, Y + q.y * S];
  const limb = (pts, w, col) => { c.strokeStyle = col; c.lineWidth = w * S; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...P(q))); c.stroke(); };
  const mix = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
  const shoe = (a, col) => { const [x, y] = P(a), s = S; c.fillStyle = col; c.beginPath(); c.moveTo(x - 0.035 * s, y - 0.015 * s); c.lineTo(x + 0.03 * s, y - 0.02 * s); c.quadraticCurveTo(x + 0.05 * s, y + 0.012 * s, x + 0.1 * s, y + 0.018 * s); c.quadraticCurveTo(x + 0.115 * s, y + 0.045 * s, x + 0.095 * s, y + 0.045 * s); c.lineTo(x - 0.04 * s, y + 0.045 * s); c.closePath(); c.fill(); };
  const skin = '#7d452c', shade = '#5f3220', kit = '#ffffff', kit2 = '#e8dccf', short = '#2a1610', short2 = '#1b0e0a';
  c.fillStyle = 'rgba(30,14,8,.25)'; c.beginPath(); c.ellipse(X + 0.02 * S, Y + 0.004 * S, 0.17 * S * (1 - p.up), 0.018 * S, 0, 0, 7); c.fill();
  limb([p.sh, p.el2, p.wr2], 0.042, shade);
  limb([p.hip, p.knee2, p.ankle2], 0.055, shade); limb([p.hip, mix(p.hip, p.knee2, 0.72)], 0.098, short2); shoe(p.ankle2, kit2);
  limb([p.hip, p.knee, p.ankle], 0.06, skin); limb([mix(p.knee, p.ankle, 0.72), p.ankle], 0.056, kit); shoe(p.ankle, kit);
  limb([p.sh, p.head], 0.055, skin);
  limb([mix(p.sh, p.hip, 0.1), p.hip], 0.125, kit); limb([mix(p.sh, p.hip, 0.93), p.hip, mix(p.hip, p.knee, 0.72)], 0.112, short);
  const [hx, hy] = P(p.head), r = 0.062 * S; c.fillStyle = skin; c.beginPath(); c.ellipse(hx, hy, r, r * 1.12, 0.1, 0, 7); c.fill();
  c.beginPath(); c.arc(hx + r * 0.98, hy + r * 0.15, r * 0.16, 0, 7); c.fill();
  c.fillStyle = '#1b0e0a'; c.beginPath(); c.arc(hx - r * 0.08, hy - r * 0.18, r * 1.06, Math.PI * 0.86, Math.PI * 1.82); c.closePath(); c.fill();
  c.fillStyle = kit; c.save(); c.translate(hx, hy); c.rotate(-0.12); c.fillRect(-r * 1.08, -r * 0.42, r * 2.1, r * 0.24); c.restore();
  if (ball && p.ball) drawBall(c, ...P(p.ball), 0.066 * S, p.t * 5);
  limb([p.sh, p.elbow, p.wrist, p.hand], 0.046, skin); limb([p.sh, mix(p.sh, p.elbow, 0.12)], 0.075, kit);
}

export function drawHoop(c, x, y, S, swish = 0) {       // x,y = rim centre, seen from the side
  c.lineCap = 'round'; const w = 0.24 * S;
  c.fillStyle = '#fff'; c.fillRect(x + w * 0.72, y - 0.52 * S, 0.028 * S, 0.6 * S);
  c.strokeStyle = '#2a1610'; c.lineWidth = 0.03 * S; c.beginPath(); c.moveTo(x + w * 0.86, y - 0.1 * S); c.lineTo(x + w * 2.4, y + 0.12 * S); c.lineTo(x + w * 2.4, y + 3 * S); c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = 0.007 * S; const h = 0.2 * S * (1 + swish * 0.25);
  for (let i = 0; i <= 5; i++) { const a = -0.5 + i / 5; c.beginPath(); c.moveTo(x + a * w, y); c.lineTo(x + a * w * 0.55 + w * 0.09, y + h); c.stroke(); c.beginPath(); c.moveTo(x + a * w, y); c.lineTo(x - a * w * 0.6, y + h * 0.8); c.stroke(); }
  c.strokeStyle = '#2a1610'; c.lineWidth = 0.022 * S; c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x + w * 0.75, y); c.stroke();
}
