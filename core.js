// Логіка без інтерфейсу: добір слів, відповіді, порівняння тексту.
(function (root) {
  const STATUSES = { new: 'Нове', learning: 'Вчу', known: 'Вивчене' };
  const KNOWN_AFTER = 4; // стільки правильних відповідей поспіль, щоб слово стало «вивченим»

  const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  const fold = s => clean(s).toLowerCase().replace(/[’‘ʼ`´]/g, "'");

  let n = 0;
  const newId = () => Date.now().toString(36) + (n++).toString(36) + Math.random().toString(36).slice(2, 7);

  function makeWord(en, ua, ex = '') {
    const now = Date.now();
    return { id: newId(), en: clean(en), ua: clean(ua), ex: clean(ex), status: 'new',
      streak: 0, miss: 0, seen: 0, due: 0, created: now, updated: now };
  }

  // ---- Інтервальні повторення ----
  // Після кожної вчасної правильної відповіді слово повертається через довший проміжок (у днях).
  const STEPS = [1, 2, 4, 8, 16, 32, 64];
  const day = (now, plus = 0) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + plus).getTime(); };
  const isDue = (w, now = Date.now()) => !(w.due > now);
  const dueAfter = (streak, now) => day(now, STEPS[Math.min(streak, STEPS.length) - 1]);

  function setStatus(w, status, now = Date.now()) {
    if (w.status === status) return w;
    return status === 'known'
      ? { ...w, status, streak: KNOWN_AFTER, miss: 0, due: dueAfter(KNOWN_AFTER, now) }
      : { ...w, status, streak: 0, due: 0 };
  }

  // Правильна відповідь поволі зменшує «борг» помилок, помилка швидко збільшує.
  // Повторення раніше строку не наближає слово до «вивченого».
  function applyAnswer(w, ok, now = Date.now()) {
    const r = { ...w, seen: w.seen + 1, updated: now };
    if (!ok) return { ...r, streak: 0, miss: Math.min(6, w.miss + 2), status: 'learning', due: 0 };
    r.miss = Math.max(0, w.miss - 1);
    if (isDue(w, now)) {
      r.streak = (w.status === 'known' ? Math.max(w.streak, KNOWN_AFTER) : w.streak) + 1;
      r.due = dueAfter(r.streak, now);
    }
    if (w.status !== 'known') r.status = r.streak >= KNOWN_AFTER ? 'known' : 'learning';
    return r;
  }

  // ---- Дні занять: { '2026-12-28': кількість відповідей } ----
  const dayKey = t => { const d = new Date(t), p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  function dayStreak(log, now = Date.now()) {
    let i = log[dayKey(now)] ? 0 : 1, n = 0; // сьогодні ще можна встигнути
    while (log[dayKey(day(now, -i))]) { n++; i++; }
    return n;
  }

  // Розпочаті слова важливіші за нові, вивчені трапляються рідше.
  const weight = w => ({ new: 1, learning: 2, known: 0.6 }[w.status]) * (1 + w.miss);

  function shuffle(a, rnd = Math.random) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Випадкова вибірка без повторів: що більша вага, то ймовірніше слово потрапить у тренування.
  function pick(words, count, rnd = Math.random) {
    const top = words.map(w => [Math.pow(rnd(), 1 / weight(w)), w])
      .sort((a, b) => b[0] - a[0]).slice(0, count).map(x => x[1]);
    return shuffle(top, rnd);
  }

  function plural(n, one, few, many) {
    const a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return one;
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
    return many;
  }
  const words = n => n + ' ' + plural(n, 'слово', 'слова', 'слів');

  // ---- Перевірка написаного слова ----
  const bare = s => fold(s).replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/[.!?…"“”«»]+/g, ' ').replace(/\s+/g, ' ').trim();
  const noLead = s => s.replace(/^(to|a|an|the) (?=.)/, '');
  function variants(en) {
    const full = bare(en);
    return [full, ...full.split(/\s*[\/,;]\s*/)].filter(Boolean);
  }
  // Зараховуємо й синоніми: інші слова зі списку з тим самим перекладом.
  function isTyped(input, w, all) {
    const t = noLead(bare(input));
    if (!t) return false;
    return all.filter(x => x.id === w.id || fold(x.ua) === fold(w.ua))
      .some(x => variants(x.en).some(v => noLead(v) === t));
  }

  // ---- Варіанти відповіді ----
  function options(w, all, from, to, rnd = Math.random) {
    const used = new Set([fold(w[to])]), out = [w[to]];
    for (const x of shuffle(all, rnd)) {
      if (out.length === 4) break;
      if (fold(x[from]) === fold(w[from]) || used.has(fold(x[to]))) continue;
      used.add(fold(x[to]));
      out.push(x[to]);
    }
    return shuffle(out, rnd);
  }
  const distinct = (all, k) => new Set(all.map(w => fold(w[k]))).size;

  // ---- Імпорт списку з нотаток ----
  const CYR = '\\u0400-\\u04FF', LAT = 'A-Za-zÀ-ÿ';
  const BULLET = /^(?:\s*(?:[-–—•*·◦▪‣☐☑✓✔]\s+|[•·◦▪‣☐☑✓✔]|\[[ xXхХ]?\]\s*|\d+[.)]\s+))+/;
  const EDGE = /^[\s\-–—−=:|]+|[\s\-–—−=:|]+$/g;
  const has = (s, c) => new RegExp('[' + c + ']').test(s);
  // Ділимо там, де закінчується одна абетка й починається інша.
  function splitAt(line, a, b) {
    const m = line.match(new RegExp(`^([^${b}]*[${a}][^${b}]*?)([("«“]?[${b}].*)$`));
    return m && [m[1], m[2]];
  }
  function parseLine(raw) {
    const line = clean(raw.replace(/\t+/g, ' - ')).replace(BULLET, '');
    if (!line) return null;
    const parts = line.split(/\s+[-–—−=:|]+\s+/);
    const ok = p => p && ((has(p[0], LAT) && has(p[1], CYR)) || (has(p[0], CYR) && has(p[1], LAT)));
    let p = parts.length === 2 && ok(parts) ? parts : null;
    if (!p) {
      const c = line.search(new RegExp('[' + CYR + ']')), l = line.search(new RegExp('[' + LAT + ']'));
      p = c < 0 || l < 0 ? null : l < c ? splitAt(line, LAT, CYR) : splitAt(line, CYR, LAT);
    }
    if (!ok(p)) return { raw: line };
    p = p.map(s => s.replace(EDGE, ''));
    let [en, ua] = has(p[0], CYR) && !has(p[1], CYR) ? [p[1], p[0]] : p, ex = '';
    const tail = ua.match(new RegExp(`^(.*[${CYR}].*?)\\s+[-–—]\\s+([${LAT}][^${CYR}]*)$`));
    if (tail) [, ua, ex] = tail;
    return en && ua ? { en, ua, ex } : { raw: line };
  }
  function parseList(text, all) {
    const have = new Map(all.map(w => [fold(w.en), w.ua]));
    const good = [], bad = [];
    for (const raw of String(text).split(/\r\n|[\n\r\u2028]/)) {
      const r = parseLine(raw);
      if (!r) continue;
      if (r.raw) { bad.push(r.raw); continue; }
      const k = fold(r.en);
      if (have.has(k)) r.same = have.get(k); else have.set(k, r.ua);
      good.push(r);
    }
    return { good, bad };
  }

  // ---- Резервна копія ----
  const toBackup = (all, log = {}) => JSON.stringify({ app: 'slova', version: 1, saved: new Date().toISOString(), log, words: all }, null, 1);
  function backupLog(text) {
    let l; try { l = JSON.parse(text).log; } catch {}
    return Object.fromEntries(Object.entries(l || {}).filter(([k, v]) => /^\d{4}-\d\d-\d\d$/.test(k) && Number.isFinite(v) && v > 0));
  }
  function parseBackup(text) {
    let d;
    try { d = JSON.parse(text); } catch { return null; }
    if (!d || d.app !== 'slova' || !Array.isArray(d.words)) return null;
    const ids = new Set(), num = (v, max = 1e15) => Number.isFinite(v) ? Math.min(max, Math.max(0, v)) : 0;
    return d.words.filter(w => w && clean(w.en) && clean(w.ua)).map(w => {
      const r = makeWord(w.en, w.ua, w.ex);
      if (typeof w.id === 'string' && w.id && !ids.has(w.id)) r.id = w.id;
      ids.add(r.id);
      if (Object.hasOwn(STATUSES, w.status)) r.status = w.status;
      return Object.assign(r, { streak: num(w.streak), miss: num(w.miss, 6), seen: num(w.seen), due: num(w.due), created: num(w.created), updated: num(w.updated) });
    });
  }
  // Об'єднання: однакові слова не дублюються, лишається новіша версія.
  function merge(mine, theirs) {
    const out = mine.slice(), key = w => fold(w.en) + '\n' + fold(w.ua);
    const byId = new Map(out.map((w, i) => [w.id, i])), byKey = new Map(out.map((w, i) => [key(w), i]));
    let added = 0;
    for (const w of theirs) {
      const i = byId.get(w.id) ?? byKey.get(key(w));
      if (i === undefined) { byId.set(w.id, out.length); byKey.set(key(w), out.length); out.push(w); added++; }
      else if (w.updated > out[i].updated) out[i] = { ...w, id: out[i].id };
    }
    return { words: out, added };
  }

  root.Core = { STEPS, day, isDue, dayKey, dayStreak, backupLog, isTyped, options, distinct, parseLine, parseList, toBackup, parseBackup, merge, STATUSES, KNOWN_AFTER, clean, fold, newId, makeWord, setStatus, applyAnswer, weight, shuffle, pick, plural, words };
  if (typeof module !== 'undefined') module.exports = root.Core;
})(globalThis);
