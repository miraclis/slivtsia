// Тренування. Кожен режим малює одне завдання й викликає answer(true | false).
const MODES = {
  cards: {
    name: 'Картки', about: 'Згадайте переклад, переверніть, оцініть себе',
    show(w, dir) {
      const [q, a] = sides(w, dir);
      const flip = () => {
        if (card.classList.contains('on')) return;
        card.classList.add('on');
        card.setAttribute('aria-label', `${q}. Переклад: ${a}`);
        actions(h('div', { className: 'two' },
          h('button', { type: 'button', className: 'btn bad', onclick: () => answer(false) }, 'Не знаю'),
          h('button', { type: 'button', className: 'btn ok', onclick: () => answer(true) }, 'Знаю')));
      };
      const card = h('button', { type: 'button', className: 'flip', onclick: flip, 'aria-label': q },
        h('span', {},
          h('span', { className: 'face' }, h('strong', { lang: dir === 'en' ? 'en' : 'uk' }, q)),
          h('span', { className: 'face back' }, h('small', {}, q), h('strong', { lang: dir === 'en' ? 'uk' : 'en' }, a), w.ex && h('q', { lang: 'en' }, w.ex))));
      $('s-body').replaceChildren(card);
      actions(h('button', { type: 'button', className: 'btn big', onclick: flip }, 'Перевернути'));
    }
  }
};
const DIRS = { en: 'EN → UA', ua: 'UA → EN' };
const sides = (w, dir) => dir === 'en' ? [w.en, w.ua] : [w.ua, w.en];
const actions = (...els) => $('s-actions').replaceChildren(...els);

let S = null; // поточне тренування

function renderSetup() {
  const box = $('setup'), total = Store.words.length;
  if (!total) {
    return box.replaceChildren(h('div', { className: 'empty' }, h('h2', {}, 'Ще немає що тренувати'),
      h('p', {}, 'Додайте кілька слів і повертайтеся.'),
      h('button', { type: 'button', className: 'btn', onclick: () => openWord() }, 'Додати слово')));
  }
  let mode = Store.pref('mode', 'cards');
  if (!MODES[mode]) mode = 'cards';
  const M = MODES[mode], why = M.blocked?.();
  const modes = h('div', { className: 'modes', role: 'group', 'aria-label': 'Режим' }, ...Object.entries(MODES).map(([k, m]) =>
    h('button', { type: 'button', 'aria-pressed': String(k === mode), onclick: () => { Store.setPref('mode', k); renderSetup(); } },
      h('b', {}, m.name), h('span', {}, m.about))));
  const dir = h('div', { className: 'seg' }), size = h('div', { className: 'seg' });
  segment(dir, DIRS, Store.pref('dir', 'en'), v => Store.setPref('dir', v));
  segment(size, { 10: '10', 20: '20', 50: '50' }, Store.pref('size', 10), v => Store.setPref('size', +v));
  box.replaceChildren(
    Object.keys(MODES).length > 1 ? modes : h('p', { className: 'note' }, M.about),
    h('h2', {}, 'Напрямок'), M.dir ? h('p', { className: 'note' }, `${DIRS[M.dir]}: у цьому режимі завжди пишемо англійською`) : dir,
    h('h2', {}, 'Скільки слів'), size,
    h('button', { type: 'button', className: 'btn', disabled: !!why, onclick: start }, 'Почати'),
    why && h('p', { className: 'note' }, why) || '');
}
onView.train = renderSetup;

function start() {
  hideToast();
  const mode = Store.pref('mode', 'cards'), M = MODES[mode] || MODES.cards;
  const queue = Core.pick(Store.words, Store.pref('size', 10)).map(w => ({ id: w.id, first: true }));
  S = { M, dir: M.dir || Store.pref('dir', 'en'), queue, total: queue.length, done: 0, right: 0, missed: [], learned: [] };
  if (!$('session').open) $('session').showModal();
  next();
}

function next() {
  while (S.queue.length && !Store.byId(S.queue[0].id)) { S.queue.shift(); S.total--; }
  $('s-bar').style.width = (S.total ? S.done / S.total * 100 : 0) + '%';
  $('s-count').textContent = `${S.done} з ${S.total}`;
  if (!S.queue.length) return finish();
  $('s-body').scrollTop = 0;
  S.M.show(Store.byId(S.queue[0].id), S.dir);
}

// У статистику йде лише перша спроба. Слово з помилкою повертається через кілька карток, поки не вийде.
function record(ok) {
  const item = S.queue.shift(), w = Store.byId(item.id);
  if (w && item.first) {
    const r = Core.applyAnswer(w, ok);
    saved(Store.put(r));
    if (ok) S.right++; else S.missed.push(w);
    if (r.status === 'known' && w.status !== 'known') S.learned.push(w);
  }
  if (ok) S.done++;
  else S.queue.splice(Math.min(3, S.queue.length), 0, { id: item.id, first: false });
}
// Записуємо відповідь одразу, а до наступного слова йдемо за кнопкою або паузою.
function later() { const cur = S; return () => { if (S === cur && S) next(); }; }
function answer(ok) { record(ok); next(); }

function finish() {
  const list = ws => ws.map(w => w.en).join(', ');
  $('s-body').replaceChildren(h('div', { className: 'result' },
    h('strong', {}, `${S.right}/${S.total}`),
    h('h2', {}, S.missed.length ? 'Правильно з першого разу' : 'Усе правильно!'),
    S.missed.length > 0 && h('p', {}, `Ці слова з'являтимуться частіше: ${list(S.missed)}`),
    S.learned.length > 0 && h('p', {}, `Тепер вивчені: ${list(S.learned)}`)));
  actions(h('button', { type: 'button', className: 'btn', onclick: start }, 'Ще раз'),
    h('button', { type: 'button', className: 'btn quiet', onclick: () => $('session').close() }, 'Готово'));
}
$('session').addEventListener('close', () => { S = null; $('s-body').replaceChildren(); actions(); onView[view]?.(); });
