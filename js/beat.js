// The sound of a session: a drum loop that builds with your streak, hits for each rep, and a voice that lands on the beat.
let ac, out, loopOut, noise, timer, next = 0, step = 0, heat = 0, bpm = 94, lastLine = {}, voice, talkT;
export const cfg = { voice: true, beat: true };

const ready = () => {
  if (ac) return ac;
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}     // iPhone: play even when the ring switch is on silent
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const press = ac.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 14; press.attack.value = 0.002; const master = ac.createGain(); master.gain.value = 0.6; press.connect(master).connect(ac.destination);
  out = ac.createGain(); out.gain.value = 0.9; out.connect(press); loopOut = ac.createGain(); loopOut.gain.value = 0.4; loopOut.connect(press);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
};
// Must run inside a tap, or phones stay silent.
export function unlock() { try { ready().resume(); if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch {} }

const env = (t, v, len, to) => { const g = ac.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0008, t + len); g.connect(to); return g; };
const tone = (t, f, f2, len, v, to, type = 'sine') => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + len); o.connect(env(t, v, len, to)); o.start(t); o.stop(t + len + 0.02); };
const hiss = (t, len, v, type, f, to, f2) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(); s.buffer = noise; q.type = type; q.frequency.setValueAtTime(f, t); if (f2) q.frequency.exponentialRampToValueAtTime(f2, t + len); s.connect(q).connect(env(t, v, len, to)); s.start(t, Math.random() * 0.3); s.stop(t + len + 0.02); };
const kick = (t, to, v = 1) => tone(t, 150, 42, 0.24, v, to), hat = (t, to, v = 0.25) => hiss(t, 0.05, v, 'highpass', 7500, to), clap = (t, to, v = 0.6) => { for (const d of [0, 0.012, 0.026]) hiss(t + d, 0.13, v, 'bandpass', 1500, to); };
const boom = (t, v = 1) => { tone(t, 95, 28, 0.9, v, out); kick(t, out, 0.8); hiss(t, 0.4, 0.25, 'lowpass', 900, out, 120); };
const horn = t => [[0, 0.12], [0.16, 0.12], [0.32, 0.5]].forEach(([d, l]) => [311, 370, 466].forEach(f => tone(t + d, f, f * 0.985, l, 0.11, out, 'sawtooth')));

// Kick, clap, hat and bass, 16 steps to the bar. Each heat level opens up more of the kit.
const K = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0], C = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], B = [55, 0, 0, 55, 0, 0, 65, 0, 0, 0, 49, 0, 0, 49, 0, 0];
const six = () => 60 / bpm / 4;
function pump() {
  while (next < ac.currentTime + 0.15) {
    const t = next, i = step % 16; if (K[i]) kick(t, loopOut, 0.8); if (heat > 0 && C[i] && (i !== 15 || heat > 2)) clap(t, loopOut, 0.45);
    if (heat > 1 ? i % 2 === 0 : i % 4 === 2) hat(t, loopOut, i % 4 === 2 ? 0.3 : 0.16); if (heat > 2 && i % 2) hat(t, loopOut, 0.08);
    if (heat > 1 && B[i]) tone(t, B[i], B[i] * 0.98, 0.26, 0.55, loopOut, 'triangle'); step++; next += six();
  }
}
export function start() { if (!cfg.beat || timer) return; try { ready().resume(); next = ac.currentTime + 0.05; step = 0; pump(); timer = setInterval(pump, 40); } catch {} }
export function stop() { clearInterval(timer); timer = null; clearTimeout(talkT); try { window.speechSynthesis?.cancel(); } catch {} }
export const setHeat = streak => { heat = streak >= 7 ? 3 : streak >= 4 ? 2 : streak >= 2 ? 1 : 0; };
export const setBeat = on => { cfg.beat = on; if (on) start(); else { clearInterval(timer); timer = null; } };

// Seconds until the next half beat, so words and hits sit in the groove.
const wait = () => { if (!timer) return 0; const half = six() * 2, left = (next + (step % 2) * six() - ac.currentTime) % half; return left < 0.03 ? left + half : left; };
export function hit(kind) {
  if (!cfg.voice && !cfg.beat) return;
  try {
    ready(); const t = ac.currentTime + 0.01;
    ({ tick: () => { kick(t, out, 0.7); hat(t, out, 0.3); }, go: () => { boom(t); clap(t, out); }, release: () => hiss(t, 0.45, 0.7, 'bandpass', 500, out, 3800),
      good: () => { kick(t, out); clap(t, out); tone(t, 523, 523, 0.16, 0.22, out, 'triangle'); tone(t + 0.09, 784, 784, 0.25, 0.22, out, 'triangle'); },
      perfect: () => { boom(t); clap(t, out); [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.07, f, f, 0.3, 0.2, out, 'triangle')); },
      made: () => { hiss(t, 0.32, 0.5, 'bandpass', 2600, out, 900); boom(t + 0.08); clap(t + 0.08, out); }, miss: () => tone(t, 180, 95, 0.3, 0.35, out, 'triangle'),
      no: () => { tone(t, 196, 185, 0.16, 0.2, out, 'square'); tone(t + 0.19, 147, 110, 0.32, 0.2, out, 'square'); }, horn: () => { horn(t); boom(t); } })[kind]?.();
  } catch {}
}

// ---------- What the voice says ----------
const LINES = {
  start: ['Dip. Set. Snap. Let\'s go!', 'Feet set. Eyes up. Let\'s work!', 'Your court. Your rhythm. Go!'],
  good: ['{n}!', '{n}! Smooth.', '{n}! Same again.', '{n}! Keep it rolling.', 'That\'s {n}!', '{n}! Nice and easy.'],
  perfect: ['{n}! Perfect form!', '{n}! Oh, that\'s pure!', '{n}! Textbook!', '{n}! Frame that one!'],
  made: ['Splash! {n}!', 'Bang! {n}!', '{n}! Nothing but net!', 'Cash! {n}!', 'Yes sir! {n}!', '{n}! Too easy!'],
  miss: ['Next one. Same form.', 'Shake it off. Shoot again.', 'Good look. Stay with it.', 'Short memory. Let\'s go.'],
  s3: ['{s} in a row! Heating up!', '{s} straight! Don\'t stop now!'], s5: ['{s} in a row! You\'re on fire!', '{s} straight! Somebody call the fire department!'], s10: ['{s} in a row! Unreal!', '{s} straight! Can\'t miss!'],
  knee: ['No count! Bend. Those. Knees.', 'No count! Use your legs!'], kneeLow: ['No count! Too deep. Quick dip.'], elbow: ['No count! Tuck that elbow!', 'No count! Elbow under the ball!'], extend: ['No count! Reach. All the way up!', 'No count! Straight arm!'],
  height: ['No count! Higher! Shoot over the top!'], follow: ['No count! Hold. That. Finish.', 'No count! Freeze the follow-through!'], balance: ['No count! Land where you jumped!', 'No count! Stay balanced!'], rhythm: ['No count! One smooth motion!', 'No count! Dip and go!'], legs: ['No count! Step back. I can\'t see your legs.'], lost: ['I lost you. Step back into the picture.'],
  goal: ['That\'s the goal! Want more?', 'Goal! You did that!'], ten: ['Ten seconds! Push it!'], time: ['Time! What a run!'], over: ['And that\'s the run! Great fight!'], half: ['Halfway! Stay sharp!'], dribble: ['{n}! Pound it!', '{n}! Eyes up!', '{n}! Stay low!', '{n}! Keep that rhythm!'], jump: ['{n} centimetres! Up!', '{n}! Get up there!'], best: ['New best! {n} centimetres!']
};
export function line(key, v = {}) {
  const L = LINES[key] || LINES.good; let i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === lastLine[key]) i = (i + 1) % L.length; lastLine[key] = i;
  return L[i].replace('{n}', v.n ?? '').replace('{s}', v.s ?? '');
}
const pick = () => { const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)), rank = v => (/natural|premium|enhanced|neural/i.test(v.name) ? 6 : 0) + (/samantha|ava|evan|aaron|google us|google uk english male|guy|jenny/i.test(v.name) ? 3 : 0) + (/en.US/i.test(v.lang) ? 1 : 0); return vs.sort((a, b) => rank(b) - rank(a))[0]; };
// Punchy phrases, on the beat. The voice rises and speeds up with the streak, and the drums duck under it.
export function speak(text, streak = 0) {
  if (!cfg.voice || !window.speechSynthesis || !text) return;
  try {
    const delay = ac ? wait() * 1000 : 0, hot = Math.min(streak, 8); clearTimeout(talkT); speechSynthesis.cancel();
    talkT = setTimeout(() => {
      voice ||= pick(); const parts = text.match(/[^.!?]+[.!?]*/g) || [text];
      parts.forEach((p, i) => {
        const u = new SpeechSynthesisUtterance(p.trim()); if (voice) u.voice = voice; u.lang = voice?.lang || 'en-US'; const loud = /!/.test(p);
        u.rate = 1.08 + hot * 0.025 + (i ? 0.05 : 0); u.pitch = Math.min(1.6, (loud ? 1.12 : 0.95) + hot * 0.04 + (i % 2 ? 0.08 : 0));
        if (!i) u.onstart = () => loopOut?.gain.setTargetAtTime(0.16, ac.currentTime, 0.03);
        if (i === parts.length - 1) u.onend = u.onerror = () => loopOut?.gain.setTargetAtTime(0.4, ac.currentTime, 0.12);
        speechSynthesis.speak(u);
      });
    }, Math.max(40, delay));
  } catch {}
}
