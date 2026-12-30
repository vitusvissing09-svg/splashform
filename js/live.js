// The training screen: camera, video file or demo in, counts and feedback out.
import { ShotDetector, HoopJudge, DribbleDetector, JumpDetector, shotSummary, judgeForm, RULES, ROI, J } from './engine.js';
import { MODES, SPOTS } from './content.js';
import { poseAt, toFrame, drawPlayer, drawBall, MOVES } from './figure.js';
import * as beat from './beat.js';
import { Fx } from './fx.js';
import { grab, BONES } from './poster.js';
import { store } from './store.js';
import { $, esc } from './dom.js';
import { showSession, toast } from './app.js';

const el = $('#live'), I = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = { x: I('M5 5l14 14M19 5L5 19'), on: I('M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 010 6M19.5 6a8 8 0 010 12'), off: I('M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6'), beat: I('M9 18V5l11-2v12M9 18a3 3 0 11-6 0 3 3 0 016 0zM20 15a3 3 0 11-6 0 3 3 0 016 0z'), flip: I('M4 8h11l-3-3M20 16H9l3 3') };
let L = null, model = null, clock = 0;         // clock keeps the pose model's timestamps rising between sessions

// ---------- Pose model ----------
async function bytes(url, onPart) {
  const r = await fetch(url); if (!r.ok) throw new Error('load'); const parts = [], rd = r.body.getReader(); let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onPart(n); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
function loadModel(onProgress) {
  return model ||= (async () => {
    const seen = [0, 0], tell = i => n => { seen[i] = n; onProgress?.(Math.min(0.97, (seen[0] + seen[1]) / 22.5e6)); };
    const [lib, file] = await Promise.all([import('../vendor/vision_bundle.mjs'), bytes('vendor/pose_lite.json', tell(0)), bytes('vendor/vision_wasm_internal.wasm', tell(1))]);
    const raw = atob(JSON.parse(new TextDecoder().decode(file)).base64), net = Uint8Array.from(raw, c => c.charCodeAt(0));   // base64, so any host serves it as text
    const set = { wasmLoaderPath: new URL('vendor/vision_wasm_internal.js', document.baseURI).href, wasmBinaryPath: new URL('vendor/vision_wasm_internal.wasm', document.baseURI).href };
    const make = delegate => lib.PoseLandmarker.createFromOptions(set, { baseOptions: { modelAssetBuffer: net.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1 });
    return make('GPU').catch(() => make('CPU'));
  })().catch(e => { model = null; throw e; });
}

// ---------- Sound and impact ----------
const quiet = () => !L || L.src === 'file';
const hit = k => { if (!quiet()) beat.hit(k); };
const talk = (key, v = {}) => { if (!quiet()) beat.speak(beat.line(key, v), L.streak); };
export const NO = { knee: 'Bend your knees', elbow: 'Tuck your elbow', extend: 'Straighten your arm', height: 'Release higher', follow: 'Hold your finish', balance: 'Stay balanced', rhythm: 'One smooth motion', legs: 'Step back, legs not visible', lost: 'You left the picture' };
const JOINTS = { knee: [25, 26], elbow: [13, 14], extend: [13, 14, 15, 16], height: [15, 16], follow: [15, 16], balance: [27, 28], rhythm: [25, 26] };
function blast(power = 1, spot) {                 // spot: 'rim', 'hand' or nothing for the middle of the picture
  const o = $('#o')?.getBoundingClientRect(); if (!o || !L.fx) return; const f = L.last?.f; let x = 0.5, y = 0.5;
  if (spot === 'rim' && L.rim) ({ x, y } = L.rim); else if (spot === 'hand' && f) ({ x, y } = f.lm[store.profile.hand === 'left' ? 15 : 16]);
  if (L.mirror) x = 1 - x; L.fx.burst(o.left + x * o.width, o.top + y * o.height, power);
}
function setStreak(n) { L.streak = n; L.top = Math.max(L.top || 0, n); beat.setHeat(n); L.fx?.fire(n); }

// ---------- Screen ----------
export function openLive({ mode, drill = null, demo = false }) {
  close(); const m = MODES[mode];
  L = { mode, drill, phase: 'setup', src: null, shots: [], jumps: [], rim: null, spot: drill?.spot || '', facing: mode === 'hoop' || mode === 'form' ? 'environment' : 'user', streak: 0, id: Math.random() };
  el.hidden = false; el.className = 'setup'; document.body.style.overflow = 'hidden';
  el.innerHTML = `<div class="lt"><button class="ic" id="x" aria-label="Close">${ICON.x}</button><h2>${esc(drill?.name || m.short)}</h2><button class="ic" id="flip" aria-label="Switch camera" hidden>${ICON.flip}</button><button class="ic" id="bt"></button><button class="ic" id="snd"></button></div>
  <div class="stage"><div class="pic"><video id="v" playsinline muted hidden></video><canvas id="o"></canvas></div><div class="big num" id="cd"></div><div class="clock num" id="cl" hidden></div><p class="say" id="say" aria-live="polite" hidden></p></div><div class="lb" id="lb"></div><canvas id="fx" aria-hidden="true"></canvas><div id="pop" class="pop" aria-hidden="true"></div>`;
  L.fx = new Fx($('#fx'), $('#pop'), $('.stage', el));
  const s = () => { const p = store.profile; beat.cfg.voice = p.sound !== false; beat.cfg.beat = p.beat !== false; $('#snd').innerHTML = beat.cfg.voice ? ICON.on : ICON.off; $('#snd').setAttribute('aria-label', beat.cfg.voice ? 'Turn voice off' : 'Turn voice on'); $('#bt').innerHTML = ICON.beat; $('#bt').classList.toggle('dim', !beat.cfg.beat); $('#bt').setAttribute('aria-label', beat.cfg.beat ? 'Turn beat off' : 'Turn beat on'); }; s();
  $('#snd').onclick = () => { store.setProfile({ sound: store.profile.sound === false }); s(); }; $('#bt').onclick = () => { store.setProfile({ beat: store.profile.beat === false }); s(); beat.cfg.beat && (L.src === 'file' || !['live', 'count'].includes(L.phase)) || beat.setBeat(beat.cfg.beat); }; $('#x').onclick = leave; $('#flip').onclick = () => { L.facing = L.facing === 'user' ? 'environment' : 'user'; L.rim = L.rim && { x: 0.5, y: 0.3, w: L.rim.w }; camera(); };
  L.ro = new ResizeObserver(fit); L.ro.observe($('.stage', el)); L.aspect = 0.75; preview(); choose(); $('#x').focus();
  if (demo) startDemo();
}
const rule = () => RULES[store.profile.rule] ? store.profile.rule : 'good', shooting = () => L.mode === 'form' || L.mode === 'hoop';
function choose(problem) {
  L.phase = 'setup'; const m = MODES[L.mode];
  $('#lb').innerHTML = `${problem ? `<p role="alert"><strong>${problem}</strong></p>` : ''}<p>${m.place}</p>${shooting() ? `<div class="rule"><span>What counts</span><div class="chips" role="group" aria-label="What counts">${Object.entries(RULES).map(([k, r]) => `<button data-r="${k}" aria-pressed="${k === rule()}">${r.name}</button>`).join('')}</div></div>` : ''}<div class="row"><button class="btn" id="cam">Use camera</button><button class="btn alt" id="file">Pick a video</button>${L.mode === 'hoop' ? '' : '<button class="btn text" id="demo">Demo</button>'}</div><input type="file" id="f" accept="video/*" hidden>`;
  if ($('.rule', el)) $('.rule', el).onclick = e => { const b = e.target.closest('button'); if (!b) return; store.setProfile({ rule: b.dataset.r }); el.querySelectorAll('.rule button').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('#cam').onclick = camera; $('#file').onclick = () => $('#f').click(); $('#f').onchange = e => { const f = e.target.files[0]; if (f) openFile(f); }; if ($('#demo')) $('#demo').onclick = startDemo;
}
function preview() {                          // the animated player shows the movement until a picture arrives
  const me = L, f = t => { if (L !== me || me.src) return; const c = pen(), w = c.w, h = c.h; const p = poseAt(MODES[L.mode].move, matchMedia('(prefers-reduced-motion:reduce)').matches ? 1.3 : t / 1000);
    c.fillStyle = '#cf4a0f'; c.beginPath(); c.roundRect(0, 0, w, h, 14); c.fill(); drawPlayer(c, p, w * 0.42, h * 0.93, h * 0.68); requestAnimationFrame(f); }; requestAnimationFrame(f);
}
function pen() {
  const o = $('#o'), r = Math.min(2, devicePixelRatio || 1), w = o.clientWidth, h = o.clientHeight; if (o.width !== Math.round(w * r) || o.height !== Math.round(h * r)) { o.width = Math.round(w * r); o.height = Math.round(h * r); }
  const c = o.getContext('2d'); c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); c.w = w; c.h = h; return c;
}
function fit() { if (!L) return; const s = $('.stage', el), p = $('.pic', el), w = s.clientWidth - 16, h = s.clientHeight - 8, k = Math.min(w / L.aspect, h); p.style.width = k * L.aspect + 'px'; p.style.height = k + 'px'; if (L.last && L.phase !== 'live') paint(L.last); }
const say = (t, hold) => { const s = $('#say'); if (!s) return; s.hidden = !t; s.textContent = t; clearTimeout(L.sayT); if (t && !hold) L.sayT = setTimeout(() => { if ($('#say')) $('#say').hidden = true; }, 4500); };
function shape() { const v = $('#v'); L.aspect = v.videoWidth / v.videoHeight || 0.75; v.hidden = false; $('.pic', el).classList.toggle('mirror', L.src === 'camera' && L.mirror); fit(); }

async function getModel() {
  const me = L; $('#lb').innerHTML = '<p>Loading the motion tracker. The first time takes a moment.</p><div class="prog"><i></i></div>';
  const m = await loadModel(p => { const i = $('#lb .prog i'); if (i) i.style.width = p * 100 + '%'; }); if (L !== me) throw new Error('left'); me.pose = m; return m;
}
const stopCam = () => { L?.stream?.getTracks().forEach(t => t.stop()); if (L) L.stream = null; };

async function camera() {
  const me = L; stopCam(); L.run = 0;
  if (!navigator.mediaDevices?.getUserMedia) return choose('The camera is not available here. Open this page in Safari or Chrome, or pick a video you have filmed.');
  try { sessionStorage.setItem('rw:resume', JSON.stringify({ mode: L.mode, drill: L.drill?.id })); } catch {}
  let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: L.facing, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } }); }
  catch (e) { if (L !== me) return; const none = e.name === 'NotFoundError' || e.name === 'OverconstrainedError', busy = e.name === 'NotReadableError';
    setTimeout(() => { try { sessionStorage.removeItem('rw:resume'); } catch {} }, 1500);     // allowing the camera reloads the page, which reads this first
    me.src = null; $('#v').hidden = true; preview(); return choose(none ? 'No camera was found on this device. You can pick a video instead.' : busy ? 'Another app is using the camera. Close it and try again.' : window.Native ? 'The camera is not allowed. Open your phone settings, then Apps, Splashform, Permissions, and allow Camera. You can also pick a video.' : 'The camera is blocked. Allow it in your browser, or open this page in Safari or Chrome instead of inside an app. You can also pick a video.'); }
  try { sessionStorage.removeItem('rw:resume'); } catch {}
  if (L !== me) return st.getTracks().forEach(t => t.stop());
  L.stream = st; L.src = 'camera'; const set = st.getVideoTracks()[0].getSettings(); L.mirror = (set.facingMode || L.facing) !== 'environment' && L.mode !== 'hoop'; $('#flip').hidden = false;
  const v = $('#v'); v.srcObject = st; v.loop = false; await v.play().catch(() => {}); if (!v.videoWidth) await new Promise(r => { v.onloadedmetadata = r; }); if (L !== me) return; shape();
  st.getVideoTracks()[0].onended = () => { if (L === me && me.stream === st) { say('The camera stopped.', true); if (L.phase === 'live') finish(); } };
  try { await getModel(); } catch { return L === me && failed(); } ready(); loop();
}
const failed = () => { stopCam(); L.src = null; $('#v').hidden = true; preview(); choose('The motion tracker could not load. Check your connection and try again.'); };

async function openFile(file) {
  const me = L; stopCam(); L.src = 'file'; L.mirror = false; $('#flip').hidden = true; const v = $('#v'); if (L.url) URL.revokeObjectURL(L.url); v.srcObject = null; v.src = L.url = URL.createObjectURL(file);
  const ok = await new Promise(r => { v.onloadeddata = () => r(true); v.onerror = () => r(false); v.load(); setTimeout(() => r(v.readyState > 1), 15000); }); if (L !== me) return;
  if (!ok || !v.videoWidth) { L.src = null; v.hidden = true; preview(); return choose('This video format cannot be played here. Try an MP4 file.'); }
  shape(); try { await getModel(); } catch { return L === me && failed(); }
  L.last = { t: 0 }; ready(); paint(L.last);
}

// ---------- Ready: aim the rim marker, check the body is in view ----------
function ready() {
  L.phase = 'ready'; const hoop = L.mode === 'hoop', file = L.src === 'file'; if (hoop && !L.rim) L.rim = { x: 0.5, y: 0.3, w: 0.08 };
  $('#lb').innerHTML = `${hoop ? '<p><strong>Drag the ring onto the rim.</strong> Make it exactly as wide as the rim.</p><label>Ring size<input type="range" id="rs" min="0.015" max="0.35" step="0.0025"></label>' : `<p id="see">${file ? 'The video is ready.' : MODES[L.mode].place}</p>`}
  <div class="row"><button class="btn" id="go">${file ? 'Analyse video' : 'Start in 5 seconds'}</button></div>`;
  if (hoop) { const r = $('#rs'); r.value = L.rim.w; r.oninput = () => { L.rim.w = +r.value; paint(L.last || { t: 0 }); }; aim(); }
  $('#go').onclick = file ? begin : countdown;
}
function aim() {
  const o = $('#o'), at = e => { const b = o.getBoundingClientRect(), x = (e.clientX - b.left) / b.width; L.rim.x = Math.max(0.02, Math.min(0.98, L.mirror ? 1 - x : x)); L.rim.y = Math.max(0.02, Math.min(0.98, (e.clientY - b.top) / b.height)); paint(L.last || { t: 0 }); };
  o.tabIndex = 0; o.setAttribute('aria-label', 'Rim marker. Drag it, or use the arrow keys.');
  o.onpointerdown = e => { if (L.phase !== 'ready') return; o.setPointerCapture(e.pointerId); at(e); o.onpointermove = at; }; o.onpointerup = o.onpointercancel = () => { o.onpointermove = null; };
  o.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || L.phase !== 'ready') return; e.preventDefault(); L.rim.x += d[0] * 0.005; L.rim.y += d[1] * 0.005; paint(L.last || { t: 0 }); };
}
function countdown() {
  const me = L; beat.unlock(); L.phase = 'count'; let n = 5; $('#lb').innerHTML = '<p>Get into position.</p>'; beat.start();
  const f = () => { if (L !== me || L.phase !== 'count') return; if (!n) { $('#cd').textContent = ''; hit('go'); return begin(); } $('#cd').textContent = n; hit('tick'); if (!quiet()) beat.speak(n + '!'); n--; setTimeout(f, 1000); }; f();
}

// ---------- Training ----------
function begin() {
  L.phase = 'live'; el.className = ''; L.start = Date.now(); L.t0 = null; L.no = 0; say(''); if (L.src !== 'file') { beat.start(); talk('start'); L.fx.word('GO'); }
  const p = store.profile; L.det = L.mode === 'dribble' ? new DribbleDetector() : L.mode === 'jump' ? new JumpDetector({ heightCm: p.cm }) : new ShotDetector({ hand: p.hand }); if (L.mode === 'hoop') L.judge = new HoopJudge();
  const hoop = L.mode === 'hoop', shoot = hoop || L.mode === 'form';
  $('#lb').innerHTML = `<div class="score"><div><b class="num" id="n">0</b><span id="nl"></span></div><div><b class="num" id="m"></b><span id="ml"></span></div></div>${L.src === 'file' ? '<div class="prog"><i></i></div>' : ''}
  ${hoop ? `<div class="row"><button class="btn made" id="mk">Made</button><button class="btn alt" id="ms">Missed</button><select id="sp" aria-label="Shooting spot" style="flex:1 1 150px;width:auto"><option value="">No spot set</option>${Object.entries(SPOTS).map(([k, n]) => `<option value="${k}"${k === L.spot ? ' selected' : ''}>${n}</option>`).join('')}</select></div>` : ''}
  <div class="row">${shoot ? `<button class="btn alt" id="un">Remove last</button><button class="btn alt" id="ad">Add shot</button>` : ''}<button class="btn" id="end">${L.src === 'demo' ? 'Close demo' : 'Finish'}</button></div>`;
  if (hoop) { $('#mk').onclick = () => mark('made'); $('#ms').onclick = () => mark('missed'); $('#sp').onchange = e => { L.spot = e.target.value; }; }
  if (L.drill?.secs && L.src !== 'file') runClock();
  if (shoot) $('#un').onclick = () => { const s = L.shots.pop(); if (s && L.judge) L.judge.open = L.judge.open.filter(o => o.shot !== s); if (s?.ok === false) L.no--; say(s ? 'Last shot removed.' : 'No shot to remove.'); score(); }; if ($('#ad')) $('#ad').onclick = () => { const l = L.shots[L.shots.length - 1]; if (l?.ok === false) { l.ok = true; l.byHand2 = true; L.no--; say('Counted.'); verdict(l, true); } else { const x = { t: L.now || 0, manual: true, spot: L.spot, ok: true }; L.shots.push(x); verdict(x, true); } };
  $('#end').onclick = finish; score(); try { navigator.wakeLock?.request('screen').then(w => { if (L) L.wake = w; else w.release(); }).catch(() => {}); } catch {}
  if (L.src === 'file') runFile();
}
// Made and Missed settle the oldest open shot, or correct the last one. Add shot is for one the camera did not count.
function mark(result) {
  const C = counted(), s = C.find(x => !x.result || x.result === 'unsure') || C[C.length - 1];
  if (!s) return say('No counted shot yet. Use Add shot if I missed one.'); if (s.result === result) return say(`The last shot is already marked as ${result}.`);
  settle(s, result, true);
}
const counted = () => L.shots.filter(s => s.ok);
function settle(s, result, byHand) {
  const was = s.result; s.result = result; if (byHand) { s.byHand = true; if (L.judge) L.judge.open = L.judge.open.filter(o => o.shot !== s); }
  if (was === 'made' || was === 'missed') { let n = 0; for (const x of counted()) n = x.result === 'made' ? n + 1 : 0; setStreak(n); say(`Changed to ${result}.`); return score(); }
  verdict(s);
}
// Runs when the form is judged, and again when the ball's result is in.
function verdict(s, byHand) {
  if (s.ok === undefined) return; const hoop = L.mode === 'hoop', c = counted(), v = { n: c.length };
  if (!s.ok) {
    if (s.told) return; s.told = true; L.no++; setStreak(0); L.bad = { key: s.why, until: performance.now() + 1600 }; L.fx.word('NO COUNT', 'no'); hit('no'); talk(s.why === 'kneeLow' ? 'kneeLow' : s.why); say(`Not counted. ${NO[s.why === 'kneeLow' ? 'knee' : s.why] || 'Clean up your form'}${s.score != null ? ` (form ${s.score})` : ''}.`);
    score(); return L.drill?.sudden && over();
  }
  if (hoop && !s.result) { if (!s.told) { s.told = true; if (!byHand) L.fx.word('CLEAN', 'small'); say(byHand ? 'Shot added. Tap Made or Missed.' : `Good form${s.score != null ? `, ${s.score}` : ''}. Watching the ball.`); } return score(); }
  if (s.result === 'unsure') { say('I could not see that one. Tap Made or Missed.'); return score(); }
  if (s.result === 'missed') { setStreak(0); hit('miss'); talk('miss'); L.fx.word('MISS', 'no small'); say('Missed. ' + (s.cueKey ? s.cue : 'Good form, stay with it.')); score(); return L.drill?.sudden && over(); }
  setStreak(L.streak + 1); const pure = s.score >= 95, n = hoop ? c.filter(x => x.result === 'made').length : v.n, k = L.streak;
  const big = [3, 5].includes(k) || (k && k % 10 === 0); hit(hoop ? 'made' : pure ? 'perfect' : 'good'); if (k === 5 || (k && k % 10 === 0)) hit('horn');
  talk(big ? (k >= 10 ? 's10' : k === 5 ? 's5' : 's3') : hoop ? 'made' : pure ? 'perfect' : 'good', { n, s: k });
  L.fx.word(big ? `${k} IN A ROW` : hoop ? ['SPLASH', 'BANG', 'SWISH', 'CASH'][n % 4] : String(n), big ? 'small hot' : pure ? 'hot' : ''); blast(big ? 1.5 : hoop || pure ? 1.1 : 0.7, hoop ? 'rim' : 'hand');
  say(hoop ? `Made. ${s.cueKey ? s.cue : 'Clean form too.'}` : s.score != null ? `Form ${s.score}. ${s.cue}` : 'Counted.'); score();
}
function decide(s, e) {
  L.hold = 0;
  const j = e ? judgeForm(e.metrics, rule(), L.drill?.skip) : { ok: rule() === 'all', key: 'lost' }; s.ok = j.ok; s.why = j.key === 'knee' && !j.high ? 'kneeLow' : j.key;
  if (L.frame && e && (e.score || 0) > (L.best?.score || 0)) L.best = { ...L.frame, score: e.score }; L.frame = null; verdict(s);
}
function over() { const me = L; if (L.ending) return; L.ending = true; talk('over'); L.fx.word('RUN OVER', 'small'); setTimeout(() => { if (L === me) finish(); }, 2200); }
function runClock() {
  const me = L, end = performance.now() + L.drill.secs * 1000; let warned; const f = () => { if (L !== me || L.phase !== 'live' || L.ending) return; const r = Math.max(0, Math.ceil((end - performance.now()) / 1000)); $('#cl').textContent = r; if (r <= 10 && !warned) { warned = true; $('#cl').classList.add('hot'); talk('ten'); }
    if (!r) { L.ending = true; hit('horn'); talk('time'); L.fx.word('TIME', ''); return setTimeout(() => { if (L === me) finish(); }, 2200); } setTimeout(f, 200); }; $('#cl').hidden = false; f();
}

function events(f, t) {
  const o = L.openShot; if (L.ending) return;
  if (o && o.ok === undefined && t - o.t > 2) decide(o, null);
  if (f) for (const e of L.det.push(f)) {
    if (e.type === 'release') { L.openShot = { t: e.t, spot: L.spot }; L.shots.push(L.openShot); if (L.judge) L.judge.release(L.openShot); if (L.src !== 'demo') try { L.frame = grab($('#v'), f); } catch { L.frame = null; } hit('release'); L.hold = performance.now(); say('Hold it…', true); score(); }
    else if (e.type === 'shot') { L.hold = 0; const { type, t: _, ...r } = e, s = L.openShot; if (s && s.ok === undefined) { Object.assign(s, r); decide(s, e); if (!L) return; } }
    else if (e.type === 'jump') { const best = L.jumps.length && e.cm > Math.max(...L.jumps.map(j => j.cm)); L.jumps.push(e); hit(best ? 'perfect' : 'good'); talk(best ? 'best' : 'jump', { n: e.cm }); L.fx.word(e.cm + ' cm', best ? 'hot small' : 'small'); blast(best ? 1.3 : 0.7); score(); }
    else if (e.type === 'dribble') { const n = L.det.events.length; if (n % 10 === 0) { setStreak(n / 10); hit(n % 50 ? 'good' : 'perfect'); talk('dribble', { n }); L.fx.word(String(n), n % 50 ? '' : 'hot'); blast(n % 50 ? 0.6 : 1.3, 'hand'); } score(); }
  }
  if (L.judge && L.src !== 'demo') for (const r of L.judge.push(t, crop())) if (L.shots.includes(r.shot) && !r.shot.byHand) settle(r.shot, r.result);
}
function crop() {
  const v = $('#v'), n = ROI.n, W = v.videoWidth, H = v.videoHeight, s = L.rim.w * W * ROI.half * 2; L.cc ||= Object.assign(document.createElement('canvas'), { width: n, height: n }).getContext('2d', { willReadFrequently: true });
  L.cc.fillStyle = '#000'; L.cc.fillRect(0, 0, n, n); L.cc.drawImage(v, L.rim.x * W - s / 2, L.rim.y * H - s / 2, s, s, 0, 0, n, n); return L.cc.getImageData(0, 0, n, n).data;
}
function goalNow() { const [k, n] = L.drill?.goal || [], kn = counted().filter(s => s.result === 'made').length; return k && { k, n, v: k === 'shots' ? counted().length : k === 'makes' ? kn : k === 'jumps' ? L.jumps.length : L.det.events.length }; }
function score() {
  if (!$('#n')) return; const S = counted(), no = L.no ? `, ${L.no} no count` : '', set = (a, b, c, d) => { $('#n').textContent = a; $('#nl').textContent = b; $('#m').textContent = c; $('#ml').textContent = d; }, g = goalNow();
  if (L.mode === 'hoop') { const m = S.filter(s => s.result === 'made').length, k = m + S.filter(s => s.result === 'missed').length; set(`${m}/${k}`, (k < S.length ? `made, ${S.length - k} open` : 'made') + no, k ? Math.round(100 * m / k) + '%' : '–', 'shooting'); }
  else if (L.mode === 'form') { const l = [...L.shots].reverse().find(s => s.score != null); set(S.length, (rule() === 'all' ? 'shots' : 'good reps') + no, l ? l.score : '–', 'last form score'); }
  else if (L.mode === 'dribble') { const s = L.det.summary(); set(s.dribbles, 'dribbles', `${s.left} / ${s.right}`, 'left / right'); }
  else { const c = L.jumps.map(j => j.cm); set(c.length ? c[c.length - 1] + ' cm' : '–', 'last jump', c.length ? Math.max(...c) + ' cm' : '–', `best of ${c.length}`); }
  if ($('#ad')) $('#ad').textContent = L.shots[L.shots.length - 1]?.ok === false ? 'Count it' : 'Add shot';
  if (g && !L.drill.secs && !L.drill.sudden) { $('#nl').textContent += `, goal ${g.n}${L.mode === 'hoop' ? ' ' + g.k : ''}`; if (g.v >= g.n && !L.hit) { L.hit = true; setTimeout(() => { if (L && !L.ending) { talk('goal'); hit('horn'); L.fx.word('GOAL', 'hot'); blast(1.6); say('Goal reached. Keep going or finish.'); } }, 1500); } }
}

function detect(t) {
  const v = $('#v'), ms = Math.max(clock + 1, Math.round((L.base ??= clock + 1000) + t * 1000)); clock = ms; let r;
  try { r = L.pose.detectForVideo(v, ms); } catch { return null; }
  return r.landmarks[0] ? { t, lm: r.landmarks[0], world: r.worldLandmarks[0], aspect: v.videoWidth / v.videoHeight } : null;
}
function loop() {
  L.base = undefined; const me = L, run = L.run = Math.random(), v = $('#v'), t0 = performance.now(); let seen = -1;
  const step = () => {
    if (L !== me || L.run !== run || !L.stream) return;
    if (v.currentTime !== seen && v.readyState > 1) { seen = v.currentTime; const t = L.now = (performance.now() - t0) / 1000, f = detect(t); L.last = { f, t }; if (L.phase === 'live') { events(f, t); if (L !== me) return; } paint(L.last); inView(f); }
    v.requestVideoFrameCallback ? v.requestVideoFrameCallback(step) : requestAnimationFrame(step);
  }; step();
}
function inView(f) {
  const s = $('#see'); if (L.phase !== 'ready' || !s) return; const need = L.mode === 'dribble' ? [J.wrL, J.wrR, J.knL] : [J.nose, J.anL, J.anR], ok = f && need.every(i => f.lm[i].visibility > 0.5 && f.lm[i].y < 1 && f.lm[i].y > 0);
  s.textContent = !f ? 'I cannot see you yet. Step into the picture.' : ok ? 'You are in view. Start when you are ready.' : 'Move back until your whole body is in the picture.';
}
async function runFile() {
  const me = L, v = $('#v'), dur = v.duration, dt = 1 / 30; L.base = undefined; v.pause();
  for (let i = 0; i < 8; i++) detect(i / 30 - 0.3);          // let the tracker settle on the first frame
  for (let t = 0; t < dur; t += dt) {
    await new Promise(r => { const done = () => { clearTimeout(k); v.removeEventListener('seeked', done); r(); }, k = setTimeout(done, 1500); v.addEventListener('seeked', done); v.currentTime = Math.min(dur, t + dt / 2); });
    if (L !== me || L.phase !== 'live') return;
    const f = detect(t); L.now = t; L.last = { f, t }; events(f, t); paint(L.last); const i = $('#lb .prog i'); if (i) i.style.width = 100 * t / dur + '%'; if (!(Math.round(t / dt) % 4)) await new Promise(r => setTimeout(r));
  }
  if (L.openShot && L.openShot.ok === undefined) decide(L.openShot, null); if (L.judge) for (const o of [...L.judge.open]) settle(o.shot, 'unsure');
  L.phase = 'done'; const bar = $('#lb .prog i'); if (bar) bar.style.width = '100%'; say(counted().some(s => s.result === 'unsure') ? 'Done. Mark the open shots, then finish.' : 'Done. Correct the count if needed, then finish.', true);
}
function startDemo() {
  const me = L; stopCam(); L.src = 'demo'; L.aspect = 0.75; $('#v').hidden = true; $('#flip').hidden = true; fit(); beat.unlock(); begin(); say('Demo with an animated player. Nothing is saved.', false); const t0 = performance.now(), mv = MODES[L.mode].move;
  const f = () => { if (L !== me || L.phase !== 'live') return; const t = (performance.now() - t0) / 1000, p = poseAt(mv, t), fr = toFrame(p, t); L.now = t; events(fr, t); L.last = { f: fr, t, p }; paint(L.last); requestAnimationFrame(f); }; f();
}

// ---------- Overlay ----------
function paint({ f, p, t }) {
  const c = pen(), w = c.w, h = c.h, X = x => (L.mirror ? 1 - x : x) * w;
  if (p) { c.fillStyle = '#cf4a0f'; c.beginPath(); c.roundRect(0, 0, w, h, 14); c.fill(); const S = h * 0.72; drawPlayer(c, p, w * 0.42, h * 0.93, S); if (L.mode === 'form' && !p.ball) { const u = (p.t - MOVES.shoot.release) / 0.8; if (u < 1) drawBall(c, w * 0.42 + S * (0.24 + u * 0.8), h * 0.93 - S * (1.2 + u * 0.3), 0.066 * S, u * 6); } }
  if (f) {
    const now = performance.now(), wr = f.lm[store.profile.hand === 'left' ? 15 : 16], T = L.trail ||= []; if (L.phase === 'live' && shooting()) { T.push([wr.x, wr.y, t]); while (T.length && T[0][2] < t - 0.55) T.shift(); }
    for (let i = 1; i < T.length; i++) { const a = Math.max(0, 1 - (t - T[i][2]) / 0.55); c.globalAlpha = a * 0.85; c.lineCap = 'round'; c.lineWidth = h * 0.028 * a + 1; c.strokeStyle = L.streak > 2 ? '#ffd9a0' : '#ff8a47'; c.beginPath(); c.moveTo(X(T[i - 1][0]), T[i - 1][1] * h); c.lineTo(X(T[i][0]), T[i][1] * h); c.stroke(); } c.globalAlpha = 1;
    if (L.hold) { const u = Math.min(1, (now - L.hold) / 700); c.lineWidth = 5; c.strokeStyle = '#ffd9a0'; c.beginPath(); c.arc(X(wr.x), wr.y * h, h * 0.055, -1.57, -1.57 + 6.283 * u); c.stroke(); }
    c.lineCap = 'round'; c.lineWidth = Math.max(2.5, h * 0.006); c.strokeStyle = '#fff'; const ok = i => (f.lm[i].visibility ?? 1) > 0.35;
    for (const [a, b] of BONES) if (ok(a) && ok(b)) { c.beginPath(); c.moveTo(X(f.lm[a].x), f.lm[a].y * h); c.lineTo(X(f.lm[b].x), f.lm[b].y * h); c.stroke(); }
    const arm = store.profile.hand === 'left' ? [13, 15] : [14, 16]; for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) if (ok(i)) { c.fillStyle = arm.includes(i) ? '#ff8a47' : '#fff'; c.beginPath(); c.arc(X(f.lm[i].x), f.lm[i].y * h, Math.max(3.5, h * (arm.includes(i) ? 0.012 : 0.008)), 0, 7); c.fill(); }
  }
  if (f && L.bad && performance.now() < L.bad.until) for (const i of JOINTS[L.bad.key === 'kneeLow' ? 'knee' : L.bad.key] || []) if ((f.lm[i].visibility ?? 1) > 0.35) { c.lineWidth = 5; c.strokeStyle = '#ff5a4d'; c.beginPath(); c.arc(X(f.lm[i].x), f.lm[i].y * h, h * 0.035, 0, 7); c.stroke(); }
  if (L.rim && L.src !== 'demo') {
    const x = X(L.rim.x), y = L.rim.y * h, r = L.rim.w * w / 2; c.lineWidth = 7; c.strokeStyle = '#24140d'; const ring = () => { c.beginPath(); c.ellipse(x, y, r, r * 0.28, 0, 0, 7); c.stroke(); }; ring(); c.lineWidth = 3.5; c.strokeStyle = '#ff8a47'; ring();
    if (L.phase === 'ready') { c.beginPath(); c.moveTo(x, y - r * 0.28 - 8); c.lineTo(x, y - r * 0.28 - 34); c.stroke(); c.beginPath(); c.arc(x, y - r * 0.28 - 42, 9, 0, 7); c.stroke(); }
    const u = L.rim.w * w, tr = (L.judge?.ball.track || []).filter(q => q.t > t - 0.8); c.fillStyle = '#ff8a47'; for (const q of tr) { c.globalAlpha = Math.max(0.15, 1 - (t - q.t) / 0.8); c.beginPath(); c.arc(x + (L.mirror ? -1 : 1) * q.x * u, y + q.y * u, Math.max(3, u * 0.13), 0, 7); c.fill(); } c.globalAlpha = 1;
  }
}

// ---------- End ----------
function close() { if (!L) return; stopCam(); L.ro?.disconnect(); clearTimeout(L.sayT); L.wake?.release?.(); if (L.url) URL.revokeObjectURL(L.url); beat.stop(); L = null; el.hidden = true; el.innerHTML = ''; document.body.style.overflow = ''; }
function build() {
  const o = { id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: L.start, mode: L.mode, drill: L.drill?.id || null, dur: Math.max(1, Math.round(L.src === 'file' ? L.now : (Date.now() - L.start) / 1000)) };
  if (L.mode === 'dribble') return { ...o, ...L.det.summary() };
  if (L.mode === 'jump') { const c = L.jumps.map(j => j.cm); return { ...o, jumps: c.length, best: Math.max(0, ...c), avg: Math.round(c.reduce((a, b) => a + b, 0) / (c.length || 1)), list: L.jumps.map(j => ({ cm: j.cm })) }; }
  for (const s of L.shots) if (s.ok === undefined) { s.ok = rule() === 'all'; if (!s.ok) L.no++; }
  const S = counted(), spots = {}, all = shotSummary(L.shots), good = shotSummary(S); let run = 0, streak = 0;
  for (const s of L.shots) { run = s.ok && (L.mode === 'form' || s.result === 'made') ? run + 1 : 0; streak = Math.max(streak, run); if (s.ok && (s.result === 'made' || s.result === 'missed')) { const q = spots[s.spot || 'none'] ||= [0, 0]; q[1]++; if (s.result === 'made') q[0]++; } }
  return { ...o, ...good, form: all.form, metrics: all.metrics, repeat: all.repeat, rule: rule(), nocount: L.no, streak, ...(L.mode === 'hoop' ? { spots } : {}), list: L.shots.slice(-600).map(s => ({ t: Math.round((s.t || 0) * 10) / 10, s: s.score ?? null, r: s.ok ? s.result || null : 'no', ...(s.ok ? {} : { w: s.why || 'lost' }) })) };
}
function finish() {
  if (!L) return; const demo = L.src === 'demo', s = build(); L.phase = 'over'; const any = s.shots || s.nocount || s.dribbles || s.jumps, best = L.best; close();
  if (demo) return; if (!any) return toast('Nothing was counted, so nothing was saved'); store.save(s); showSession(s.id, true, best);
}
function leave() { const n = L.shots.length + L.jumps.length + (L.det?.events?.length || 0); if (n && L.src !== 'demo') { finish(); } else close(); }
addEventListener('keydown', e => { if (e.key === 'Escape' && L) leave(); });
