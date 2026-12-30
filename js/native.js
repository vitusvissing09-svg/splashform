// What makes this an app on a phone: the install card, the offline copy, and the bridge to the Android app.
// In the Android app, `Native` is supplied by android/src/.../Main.java.
const N = window.Native, ua = navigator.userAgent;
export const ios = /iPhone|iPad|iPod/.test(ua) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
export const installed = !!N || matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

if (N) {
  // Android app windows have no speech or wake lock of their own.
  const live = new Map(); let n = 0;
  window.SpeechSynthesisUtterance = class { constructor(text = '') { Object.assign(this, { text, rate: 1, pitch: 1, volume: 1, lang: 'en-US', voice: null }); } };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
    getVoices: () => [], cancel() { live.clear(); N.hush(); },
    speak(u) { if (!u.text.trim() || !u.volume) return; const id = 'u' + ++n; live.set(id, u); if (!N.speak(id, u.text, u.rate, u.pitch)) { live.delete(id); u.onerror?.(); } }
  } });
  window.__tts = (id, what) => { const u = live.get(id); if (!u) return; if (what === 'start') u.onstart?.(); else { live.delete(id); u.onend?.(); } };
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { N.awake(true); return { release: async () => N.awake(false) }; } } });
  // Back button: leave the training screen first, then go through the pages.
  window.__back = () => { const x = document.querySelector('#live:not([hidden]) #x'); if (x) x.click(); return !!x; };
}

let ask = null;
if (!N && !window.claude) {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; const b = document.querySelector('#inst'); if (b) b.hidden = false; });
  addEventListener('load', () => { navigator.serviceWorker?.register('sw.js').catch(() => {}); navigator.storage?.persist?.().catch(() => {}); });
}
document.addEventListener('click', async e => { if (!e.target.closest('#inst') || !ask) return; const a = ask; ask = null; a.prompt(); await a.userChoice; const b = document.querySelector('#inst'); if (b) b.hidden = true; });
export function installCard() {
  if (installed || window.claude) return '';
  return `<div class="get"><h3>Put it on your phone</h3><p>Get the icon and full screen, and train without internet.</p>${ios
    ? '<ol><li>Tap Share in Safari.</li><li>Tap Add to Home Screen.</li><li>Keep Open as Web App on, then tap Add.</li></ol>'
    : `<button class="btn" id="inst"${ask ? '' : ' hidden'}>Install the app</button><p>If you see no install button, open the browser menu and pick Install or Add to Home screen.</p>`}<p>If you already trained in this browser, a new app may start with an empty history.</p></div>`;
}
