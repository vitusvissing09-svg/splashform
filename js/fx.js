// Impact on screen: shockwaves, sparks, falling embers and a word that punches in.
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, BITS = ['#ff8a47', '#ffd9a0', '#ffffff', '#e8641f'];
export class Fx {
  constructor(canvas, pop, shake) { this.cv = canvas; this.c = canvas.getContext('2d'); this.pop = pop; this.shake = shake; this.p = []; this.rings = []; this.heat = 0; this.on = false; }
  wake() { if (!this.on && !calm) { this.on = true; this.last = performance.now(); requestAnimationFrame(t => this.frame(t)); } }
  fire(streak) { this.heat = streak >= 10 ? 1 : streak >= 5 ? 0.7 : streak >= 3 ? 0.4 : 0; if (this.heat) this.wake(); }
  word(text, kind = '') { const e = this.pop; e.className = 'pop'; e.textContent = text; void e.offsetWidth; e.className = `pop on ${kind}`; }
  burst(x, y, power = 1) {
    if (calm) return; const n = Math.round(46 * power); this.rings.push({ x, y, t: 0, r: 260 * power }, { x, y, t: -0.09, r: 170 * power });
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (160 + Math.random() * 520) * power; this.p.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, g: 900, life: 0.6 + Math.random() * 0.6, t: 0, s: 3 + Math.random() * 6, col: BITS[i % 4], spin: Math.random() * 6 }); }
    if (this.shake && power >= 1) { this.shake.classList.remove('shake'); void this.shake.offsetWidth; this.shake.classList.add('shake'); } this.wake();
  }
  frame(now) {
    const cv = this.cv, w = cv.clientWidth, h = cv.clientHeight, dt = Math.min(0.05, (now - this.last) / 1000), c = this.c; this.last = now; if (!cv.isConnected) { this.on = false; return; }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } c.clearRect(0, 0, w, h);
    if (this.heat) {
      const g = c.createLinearGradient(0, h, 0, h * (1 - 0.35 * this.heat)); g.addColorStop(0, `rgba(232,100,31,${0.5 * this.heat})`); g.addColorStop(1, 'rgba(232,100,31,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      if (this.p.length < 260 && Math.random() < this.heat) this.p.push({ x: Math.random() * w, y: h + 8, vx: (Math.random() - 0.5) * 50, vy: -120 - Math.random() * 240 * this.heat, g: -40, life: 1 + Math.random() * 1.4, t: 0, s: 2 + Math.random() * 4, col: BITS[Math.random() * 2 | 0], spin: 0 });
    }
    for (const r of this.rings) { r.t += dt; if (r.t < 0) continue; const u = r.t / 0.5; c.globalAlpha = Math.max(0, 1 - u); c.lineWidth = 14 * (1 - u) + 1; c.strokeStyle = '#ffd9a0'; c.beginPath(); c.arc(r.x, r.y, r.r * (1 - (1 - Math.min(1, u)) ** 3) + 1, 0, 7); c.stroke(); }
    this.rings = this.rings.filter(r => r.t < 0.5);
    for (const q of this.p) { q.t += dt; q.vy += q.g * dt; q.x += q.vx * dt; q.y += q.vy * dt; c.globalAlpha = Math.max(0, 1 - q.t / q.life); c.fillStyle = q.col; c.save(); c.translate(q.x, q.y); c.rotate(q.spin + q.t * 7); c.fillRect(-q.s / 2, -q.s / 2, q.s, q.s); c.restore(); }
    this.p = this.p.filter(q => q.t < q.life); c.globalAlpha = 1;
    if (this.p.length || this.rings.length || this.heat) requestAnimationFrame(t => this.frame(t)); else this.on = false;
  }
}
