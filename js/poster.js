// Turns the best shot of a session into a poster. The picture stays on the device.
export const BONES = [[11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [11, 13], [13, 15], [12, 14], [14, 16]];
export function grab(video, f) {
  const W = video.videoWidth, H = video.videoHeight, k = Math.min(1, 1280 / Math.max(W, H)), c = document.createElement('canvas'); c.width = W * k; c.height = H * k; c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  return { pic: c, lm: f.lm.map(p => ({ x: p.x, y: p.y, v: p.visibility ?? 1 })) };
}
export function makePoster({ pic, lm }, { score, big, label, name, hand }) {
  const W = 1080, H = 1350, o = document.createElement('canvas'); o.width = W; o.height = H; const c = o.getContext('2d'), F = 'Archivo,system-ui,sans-serif';
  c.fillStyle = '#cf4a0f'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(36,20,13,.3)'; c.lineWidth = 16; c.beginPath(); c.arc(1180, 160, 760, 0, 7); c.moveTo(-40, 1080); c.quadraticCurveTo(520, 700, 1140, 1010); c.stroke();
  const xs = lm.map(p => p.x * pic.width), ys = lm.map(p => p.y * pic.height), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), box = { x: 60, y: 60, w: 960, h: 900 };
  let ch = Math.min(pic.height, (y1 - y0) * 1.55), cw = ch * box.w / box.h; if (cw > pic.width) { cw = pic.width; ch = cw * box.h / box.w; }
  const cx = Math.max(0, Math.min(pic.width - cw, (x0 + x1) / 2 - cw / 2)), cy = Math.max(0, Math.min(pic.height - ch, y1 + (y1 - y0) * 0.1 - ch));
  c.save(); c.beginPath(); c.roundRect(box.x, box.y, box.w, box.h, 48); c.clip(); c.drawImage(pic, cx, cy, cw, ch, box.x, box.y, box.w, box.h);
  const g = c.createLinearGradient(0, 560, 0, 960); g.addColorStop(0, 'rgba(36,20,13,0)'); g.addColorStop(1, 'rgba(36,20,13,.75)'); c.fillStyle = g; c.fillRect(box.x, box.y, box.w, box.h);
  const P = i => [box.x + (lm[i].x * pic.width - cx) / cw * box.w, box.y + (lm[i].y * pic.height - cy) / ch * box.h], arm = hand === 'left' ? [11, 13, 15] : [12, 14, 16];
  c.lineCap = c.lineJoin = 'round'; c.lineWidth = 9; for (const [a, b] of BONES) { if (lm[a].v < 0.35 || lm[b].v < 0.35) continue; c.strokeStyle = arm.includes(a) && arm.includes(b) ? '#ff8a47' : '#fff'; c.beginPath(); c.moveTo(...P(a)); c.lineTo(...P(b)); c.stroke(); }
  c.restore(); c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.font = `800 250px ${F}`; c.fillText(score, 56, 1190); const w = c.measureText(String(score)).width;
  c.font = `700 40px ${F}`; c.fillText('form score', 62, 1250); c.textAlign = 'right'; c.font = `800 110px ${F}`; c.fillText(big, 1020, 1110, Math.max(200, 900 - w)); c.font = `700 40px ${F}`; c.fillText(label, 1020, 1165); c.fillText([name, 'Splashform'].filter(Boolean).join(' · '), 1020, 1250); return o;
}
