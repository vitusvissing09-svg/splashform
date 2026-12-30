// Saves each player's own profile and sessions: in the hosted page's private storage when there is one, and in this browser.
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const DEF = { name: '', hand: 'right', cm: 175, goal: 3, sound: true, beat: true, rule: 'good' };
let key = 'rimwork:guest', col = null; const subs = [];
export const store = {
  profile: { ...DEF }, sessions: [], synced: false,
  onChange(f) { subs.push(f); },
  save(session) { this.sessions.push({ ...session, sync: 0 }); this.sort(); this.keep(); this.push(session.id); },
  remove(id) { const s = this.sessions.find(x => x.id === id); this.sessions = this.sessions.filter(x => x.id !== id); this.keep(); if (col) col.doc(id).delete().catch(() => {}); return s; },
  setProfile(p) { Object.assign(this.profile, p, { at: Date.now() }); this.keep(); if (col) col.doc('profile').set({ ...this.profile }).catch(() => {}); },
  sort() { this.sessions.sort((a, b) => a.at - b.at); },
  keep() { return write(key, { profile: this.profile, sessions: this.sessions }); },
  load() { const d = read(key, {}); Object.assign(this.profile, d.profile); this.sessions = d.sessions || []; this.sort(); },
  async push(id) {
    const s = this.sessions.find(x => x.id === id); if (!col || !s) return;
    try { const { sync, ...doc } = s; await col.doc(id).set(doc); s.sync = 1; this.keep(); } catch { /* stays marked, and is sent again next time */ }
  },
  async connect() {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = user && await user.id(); if (!db || !id) return;
      const guest = read(key, null); key = 'rimwork:' + id; const mine = read(key, { profile: {}, sessions: [] });
      col = db.collection('data/users/' + id);
      const snap = await col.get().catch(() => ({ docs: [], metadata: { fromCache: true } })), docs = snap.docs.map(d => ({ id: d.id, ...d.data() })), cloud = docs.find(d => d.id === 'profile');
      const all = new Map(); for (const s of [...(guest?.sessions || []), ...mine.sessions]) if (!s.sync || snap.metadata?.fromCache) all.set(s.id, s);
      for (const s of docs) if (s.id !== 'profile') all.set(s.id, { ...s, sync: 1 });
      for (const s of this.sessions) if (!s.sync) all.set(s.id, s);
      this.sessions = [...all.values()]; this.sort();
      const best = [guest?.profile, mine.profile, cloud, this.profile].filter(p => p?.at).sort((a, b) => b.at - a.at)[0];
      if (best) { const { id: _, ...p } = best; Object.assign(this.profile, p); }
      this.synced = true; if (this.keep()) try { localStorage.removeItem('rimwork:guest'); } catch {}
      for (const s of this.sessions) if (!s.sync) await this.push(s.id);
      subs.forEach(f => f());
    } catch { /* the copy in this browser still works */ }
  }
};
store.load();
