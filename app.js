// Спільні помічники, список слів, додавання й редагування.
const $ = id => document.getElementById(id);

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k in e && k !== 'list') e[k] = v; else if (v !== undefined) e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k !== null && k !== undefined && k !== false));
  return e;
}

// Ряд кнопок, з яких вибрано одну.
function segment(box, options, value, onPick) {
  box.replaceChildren(...Object.entries(options).map(([k, label]) =>
    h('button', { type: 'button', onclick: () => { segment(box, options, k, onPick); onPick(k); }, 'aria-pressed': String(k === String(value)) }, label)));
}

let toastTimer;
function toast(text, undo) {
  const t = $('toast');
  t.replaceChildren(h('span', {}, text));
  if (undo) t.append(h('button', { type: 'button', onclick: () => { hideToast(); undo(); } }, 'Скасувати'));
  try { t.hidePopover(); } catch {}
  try { t.showPopover(); } catch {}
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, undo ? 6000 : 3000);
}
function hideToast() { try { $('toast').hidePopover(); } catch {} }

function saved(ok) {
  if (!ok) toast('Не вдалося зберегти: у браузері немає місця або збереження вимкнено');
  return ok;
}

// Вимова: голос самого телефона, інтернет не потрібен, якщо англійський голос установлено
const CAN_SPEAK = 'speechSynthesis' in window;
function speak(text) {
  if (!CAN_SPEAK) return;
  const u = new SpeechSynthesisUtterance(text.replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(/\s*[\/;]\s*/g, ', '));
  const voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  u.lang = 'en-US';
  const v = voices.find(v => /^en[-_]US/i.test(v.lang) && v.localService) || voices.find(v => v.localService) || voices[0];
  if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = .95;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
if (CAN_SPEAK) speechSynthesis.getVoices(); // браузер завантажує голоси заздалегідь
function speaker(en) {
  if (!CAN_SPEAK) return '';
  const b = h('button', { type: 'button', className: 'say', 'aria-label': `Вимовити ${en}`, onpointerdown: e => e.preventDefault(), onclick: () => speak(en) });
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 10v4h3l5 4V6L7 10zM16 9.500a4 4 0 0 1 0 5M18.500 7a8 8 0 0 1 0 10"/></svg>';
  return b;
}

// Малюнок крейдою для порожніх місць
function doodle() {
  const d = h('div', { 'aria-hidden': 'true' });
  d.innerHTML = `<svg class="doodle" viewBox="0 0 300 130">
    <g transform="rotate(-6 70 65)"><path d="M32 22C54 19 88 21 108 20c2 28 1 60 2 88-26 2-52 0-78 2-1-30 1-58 0-88z"/><text x="71" y="82" text-anchor="middle">Aa</text></g>
    <g class="y"><path d="M128 58c14-12 30-12 43-1M172 44c1 5 0 9 0 14-5 0-9 1-14 0"/><path d="M172 78c-14 12-30 12-43 1M128 92c-1-5 0-9 0-14 5 0 9-1 14 0"/></g>
    <g transform="rotate(5 230 65)"><path d="M191 21c26 1 52-2 78 0 1 30-1 59 1 88-27 1-52 2-79 0 1-29-1-59 0-88z"/><text x="230" y="82" text-anchor="middle">Яя</text></g>
    <path class="y" d="M18 12l3 8M8 22l8 3M284 118l-3-8M294 107l-8-3"/></svg>`;
  return d;
}

// Вкладки
let view = 'words';
const onView = {};
function show(name) {
  view = name;
  document.querySelectorAll('.view').forEach(v => { v.hidden = v.id !== 'view-' + name; });
  document.querySelectorAll('#nav [data-view]').forEach(b => {
    if (b.dataset.view === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  scrollTo(0, 0);
  onView[name]?.();
}
$('nav').addEventListener('click', e => {
  const b = e.target.closest('[data-view]');
  if (b) show(b.dataset.view);
});

// Закриття діалогів: хрестик, торкання поза вікном, системна кнопка «Назад»
document.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) e.target.closest('dialog').close();
});
document.querySelectorAll('dialog.sheet').forEach(d => {
  let onBackdrop = false;
  d.addEventListener('pointerdown', e => {
    onBackdrop = e.target === d && e.clientY < d.getBoundingClientRect().top;
  });
  d.addEventListener('click', e => { if (onBackdrop && e.target === d) d.close(); onBackdrop = false; });
});

// Щоб екранна клавіатура не закривала вікно
if (window.visualViewport) {
  const fit = () => {
    const v = visualViewport, r = document.documentElement.style;
    if (v.scale > 1.01) return;
    r.setProperty('--vvh', v.height + 'px');
    r.setProperty('--kb', Math.max(0, innerHeight - v.height - v.offsetTop) + 'px');
  };
  visualViewport.addEventListener('resize', fit);
  visualViewport.addEventListener('scroll', fit);
  fit();
}

// Список
const PAGE = 150;
let limit = PAGE, filter = 'all';
const emptyActions = [];

function renderList() {
  const all = Store.words, q = Core.fold($('search').value);
  $('count').textContent = all.length || '';
  $('tools').hidden = !all.length;
  renderFilters();

  const found = all.filter(w => (filter === 'all' || w.status === filter) &&
    (!q || Core.fold(w.en + '\n' + w.ua + '\n' + w.ex).includes(q)));
  $('list').replaceChildren(...found.slice(0, limit).map(w =>
    h('li', {}, h('button', { type: 'button', onclick: () => openWord(w.id) },
      h('i', { className: w.status, title: Core.STATUSES[w.status], role: 'img', 'aria-label': Core.STATUSES[w.status] }),
      h('div', {}, h('b', { lang: 'en' }, w.en), h('span', {}, w.ua))), speaker(w.en))));
  $('more').hidden = found.length <= limit;

  const e = $('empty');
  e.hidden = found.length > 0;
  if (!all.length) {
    e.replaceChildren(h('h2', {}, 'Тут будуть ваші слова'),
      h('p', {}, 'Додайте перше: англійське слово й переклад.'),
      h('button', { type: 'button', className: 'btn', onclick: () => openWord() }, 'Додати слово'),
      ...emptyActions.map(f => f()), doodle());
  } else if (!found.length) {
    e.replaceChildren(h('h2', {}, 'Нічого не знайдено'), h('p', {}, q ? 'Спробуйте інший запит або фільтр.' : 'Слів із цим статусом поки немає.'));
  }
}
function renderFilters() {
  const box = $('filters'), n = s => Store.words.filter(w => w.status === s).length;
  const at = box.scrollLeft;
  box.hidden = false;
  segment(box, { all: 'Усі', ...Object.fromEntries(Object.entries(Core.STATUSES).map(([k, v]) => [k, `${v} ${n(k)}`])) }, filter,
    k => { filter = k; limit = PAGE; renderList(); });
  box.scrollLeft = at;
}
$('search').addEventListener('input', () => { limit = PAGE; renderList(); });
$('more').addEventListener('click', () => { limit += PAGE; renderList(); });
onView.words = renderList;

// Додавання й редагування
let editing = null, editStatus = 'new', draft = null;
const fields = ['f-en', 'f-ua', 'f-ex'];

function openWord(id) {
  hideToast();
  const w = id && Store.byId(id);
  // Недописане нове слово не губиться, якщо закрити вікно або відкрити інше слово.
  if (!editing && w) draft = fields.map(f => $(f).value);
  if (w) fields.forEach((f, i) => { $(f).value = [w.en, w.ua, w.ex][i]; });
  else if (editing) fields.forEach((f, i) => { $(f).value = draft?.[i] ?? ''; });
  editing = w ? w.id : null;
  $('word-title').textContent = w ? 'Редагувати слово' : 'Нове слово';
  $('word-delete').hidden = $('f-status').hidden = !w;
  $('word-list').hidden = !!w;
  if (w) { editStatus = w.status; segment($('status-seg'), Core.STATUSES, w.status, s => { editStatus = s; }); }
  message('');
  checkDup();
  $('sheet-word').showModal();
  if (w) $('word-title').parentElement.querySelector('.x').focus(); else $('f-en').focus();
}

function message(text, err) { $('word-msg').textContent = text; $('word-msg').className = 'msg' + (err ? ' err' : ''); }
function checkDup() {
  const same = Store.findSame($('f-en').value, editing);
  $('dup').hidden = !same;
  if (same) $('dup').textContent = `Вже є у списку: ${same.en} – ${same.ua}`;
}
$('f-en').addEventListener('input', () => { message(''); checkDup(); });

$('word-form').addEventListener('submit', e => {
  e.preventDefault();
  const [en, ua, ex] = fields.map(f => Core.clean($(f).value));
  if (!en) { $('f-en').focus(); return message('Впишіть англійське слово', true); }
  if (!ua) { $('f-ua').focus(); return message('Впишіть переклад', true); }
  if (editing) {
    const w = Store.byId(editing);
    if (w) saved(Store.put({ ...Core.setStatus(w, editStatus), en, ua, ex, updated: Date.now() }));
    $('sheet-word').close();
    return;
  }
  // Вікно лишається відкритим, щоб одразу вписати наступне слово.
  const ok = saved(Store.add(Core.makeWord(en, ua, ex)));
  fields.forEach(f => { $(f).value = ''; });
  checkDup();
  message(ok ? `Збережено: ${en}` : 'Не вдалося зберегти на пристрої', !ok);
  $('f-en').focus();
});
// Enter у першому полі веде до перекладу, без повідомлення про помилку
$('f-en').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing && Core.clean($('f-en').value) && !Core.clean($('f-ua').value)) { e.preventDefault(); $('f-ua').focus(); }
});
// Торкання кнопки не ховає клавіатуру
$('word-save').addEventListener('pointerdown', e => e.preventDefault());

$('word-delete').addEventListener('click', () => {
  const before = Store.words, w = Store.byId(editing);
  $('sheet-word').close();
  if (!w) return;
  const at = before.indexOf(w);
  saved(Store.remove(w.id));
  toast(`Видалено: ${w.en}`, () => { const l = Store.words.slice(); l.splice(at, 0, w); Store.replaceAll(l); });
});
$('add').addEventListener('click', () => openWord());

Store.onChange(() => onView[view]?.());
