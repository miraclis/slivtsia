// Збереження на пристрої (localStorage).
const Store = (() => {
  const KEY = 'slova.words', PREFS = 'slova.prefs';
  let list = [], prefs = {}, ok = true;
  const subs = [];

  const read = (k, d) => {
    let raw = null;
    try { raw = localStorage.getItem(k); } catch { ok = false; }
    if (raw === null) return d;
    try { return JSON.parse(raw); }
    catch { try { localStorage.setItem(k + '.broken', raw); } catch {} return d; }
  };
  const write = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); ok = true; } catch { ok = false; }
    return ok;
  };
  const emit = () => subs.forEach(f => f());
  const load = () => { const v = read(KEY, []); list = Array.isArray(v) ? v : []; };
  load();
  prefs = read(PREFS, {}) || {};

  // Якщо застосунок відкрито у двох вкладках, показуємо спільні дані.
  addEventListener('storage', e => { if (e.key === KEY || e.key === null) { load(); emit(); } });

  return {
    get words() { return list; },
    get ok() { return ok; },
    byId: id => list.find(w => w.id === id),
    replaceAll(next) { list = next; const r = write(KEY, list); emit(); return r; },
    add(...ws) { return this.replaceAll([...ws, ...list]); },
    put(w) { return this.replaceAll(list.map(x => x.id === w.id ? w : x)); },
    remove(id) { return this.replaceAll(list.filter(x => x.id !== id)); },
    findSame(en, exceptId) { const k = Core.fold(en); return k && list.find(w => w.id !== exceptId && Core.fold(w.en) === k); },
    pref: (k, d) => prefs[k] ?? d,
    setPref(k, v) { prefs = { ...prefs, [k]: v }; write(PREFS, prefs); },
    // Скільки відповідей дано кожного дня
    get log() { return prefs.log || {}; },
    logAnswer() { const k = Core.dayKey(Date.now()); this.setPref('log', { ...this.log, [k]: (this.log[k] || 0) + 1 }); },
    mergeLog(other) {
      const l = { ...this.log };
      for (const k in other) l[k] = Math.max(l[k] || 0, other[k]);
      this.setPref('log', l);
    },
    onChange: f => subs.push(f)
  };
})();
