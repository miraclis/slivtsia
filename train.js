// Тренування. Кожен режим малює одне завдання й викликає answer(true | false).
const MODES = {
  cards: {
    name: 'Картки', about: 'Згадайте переклад і переверніть. Далі свайп: праворуч «знаю», ліворуч «не знаю».',
    show(w, dir) {
      const [q, a] = sides(w, dir);
      const flip = () => {
        if (card.classList.contains('on')) return;
        card.classList.add('on');
        card.setAttribute('aria-label', `${q}. Переклад: ${a}`);
        if (dir === 'ua') stage.append(speaker(w.en));
        if (dir === 'ua') sayAuto(w);
        actions(h('div', { className: 'two' },
          h('button', { type: 'button', className: 'btn bad', onclick: () => answer(false) }, 'Не знаю'),
          h('button', { type: 'button', className: 'btn ok', onclick: () => answer(true) }, 'Знаю')));
      };
      const card = h('button', { type: 'button', className: 'flip', onclick: flip, 'aria-label': q },
        h('span', {},
          h('span', { className: 'face' }, h('strong', { lang: dir === 'en' ? 'en' : 'uk' }, q)),
          h('span', { className: 'face back' }, h('small', {}, q), h('strong', { lang: dir === 'en' ? 'uk' : 'en' }, a), w.ex && h('q', { lang: 'en' }, w.ex))));
      const stage = h('div', { className: 'deck' }, card, dir === 'en' && speaker(w.en));
      swipe(card, ok => answer(ok));
      $('s-body').replaceChildren(stage);
      if (dir === 'en') sayAuto(w);
      actions(h('button', { type: 'button', className: 'btn big', onclick: flip }, 'Перевернути'));
    }
  }
};
// Перевернуту картку можна змахнути вбік замість натискання кнопок
function swipe(card, done) {
  let x0 = null, dx = 0;
  const end = e => {
    if (x0 === null) return;
    x0 = null;
    card.style.transition = card.style.transform = '';
    delete card.dataset.to;
    if (e.type === 'pointerup' && Math.abs(dx) > 80) done(dx > 0);
  };
  card.addEventListener('pointerdown', e => {
    if (!card.classList.contains('on') || !e.isPrimary) return;
    x0 = e.clientX; dx = 0;
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener('pointermove', e => {
    if (x0 === null) return;
    dx = e.clientX - x0;
    card.style.transition = 'none';
    card.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`;
    if (Math.abs(dx) > 80) card.dataset.to = dx > 0 ? 'ok' : 'bad'; else delete card.dataset.to;
  });
  card.addEventListener('pointerup', end);
  card.addEventListener('pointercancel', end);
}
const DIRS = { en: 'EN → UA', ua: 'UA → EN' };
const sides = (w, dir) => dir === 'en' ? [w.en, w.ua] : [w.ua, w.en];
const actions = (...els) => $('s-actions').replaceChildren(...els);

let S = null; // поточне тренування

const dueWords = () => Store.words.filter(w => Core.isDue(w));

function renderSetup() {
  const box = $('setup'), total = Store.words.length;
  if (!total) {
    return box.replaceChildren(h('div', { className: 'empty' }, h('h2', {}, 'Ще немає що тренувати'),
      h('p', {}, 'Додайте кілька слів і повертайтеся.'),
      h('button', { type: 'button', className: 'btn', onclick: () => openWord() }, 'Додати слово')));
  }
  let mode = Store.pref('mode', 'cards');
  if (!MODES[mode]) mode = 'cards';
  const M = MODES[mode], why = M.blocked?.(), due = dueWords();
  const fresh = due.filter(w => w.status === 'new').length, again = due.length - fresh, size = Store.pref('size', 10);
  const seg = (options, value, pick, label) => { const b = h('div', { className: 'seg', role: 'group', 'aria-label': label }); segment(b, options, value, pick); return b; };
  const row = (name, control) => h('div', { className: 'opt-row' }, h('span', {}, name), control);

  const nextDue = Math.min(...Store.words.map(w => w.due || 0));
  const days = Math.round((Core.day(nextDue) - Core.day(Date.now())) / 864e5);
  box.replaceChildren(
    h('div', { className: 'today' }, ...(due.length
      ? [h('div', {}, h('strong', {}, String(again)), 'повторити'), h('div', {}, h('strong', {}, String(fresh)), Core.plural(fresh, 'нове', 'нові', 'нових'))]
      : [h('p', {}, h('b', {}, 'На сьогодні все. '), days <= 1 ? 'Наступні слова завтра.' : `Наступні слова через ${days} ${Core.plural(days, 'день', 'дні', 'днів')}.`)])),
    seg(Object.fromEntries(Object.entries(MODES).map(([k, m]) => [k, m.name])), mode, k => { Store.setPref('mode', k); renderSetup(); }, 'Режим'),
    h('p', { className: 'note' }, why || M.about),
    M.dir ? '' : row('Напрямок', seg(DIRS, Store.pref('dir', 'en'), v => Store.setPref('dir', v), 'Напрямок')),
    row('Слів за раз', seg({ 10: '10', 20: '20', 50: '50' }, size, v => { Store.setPref('size', +v); renderSetup(); }, 'Слів за раз')),
    CAN_SPEAK ? row('Вимовляти слова', seg({ 0: 'Ні', 1: 'Так' }, Store.pref('voice', 0), v => Store.setPref('voice', +v), 'Вимовляти слова')) : '',
    h('button', { type: 'button', className: due.length ? 'btn' : 'btn quiet', disabled: !!why, onclick: start },
      due.length ? `Почати: ${Core.words(Math.min(size, due.length))}` : 'Повторити додатково'));
}
onView.train = renderSetup;

// Англійське слово вже видно, тож його можна озвучити
function sayAuto(w) { if (Store.pref('voice', 0)) speak(w.en); }

function start() {
  hideToast();
  const mode = Store.pref('mode', 'cards'), M = MODES[mode] || MODES.cards, due = dueWords();
  const queue = Core.pick(due.length ? due : Store.words, Store.pref('size', 10)).map(w => ({ id: w.id, first: true }));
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
    Store.logAnswer();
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
  const left = dueWords().length;
  const list = ws => ws.map(w => w.en).join(', ');
  $('s-body').replaceChildren(h('div', { className: 'result' },
    h('strong', {}, `${S.right}/${S.total}`),
    h('h2', {}, S.missed.length ? 'Правильно з першого разу' : 'Усе правильно!'),
    S.missed.length > 0 && h('p', {}, `Ці слова з'являтимуться частіше: ${list(S.missed)}`),
    S.learned.length > 0 && h('p', {}, `Тепер вивчені: ${list(S.learned)}`)));
  actions(h('button', { type: 'button', className: 'btn', onclick: start }, left ? `Ще ${Core.words(Math.min(left, Store.pref('size', 10)))}` : 'Повторити додатково'),
    h('button', { type: 'button', className: 'btn quiet', onclick: () => $('session').close() }, 'Готово'));
}
$('session').addEventListener('close', () => { S = null; if (CAN_SPEAK) speechSynthesis.cancel(); $('s-body').replaceChildren(); actions(); onView[view]?.(); });
