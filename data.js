// Прогрес, імпорт списку, резервна копія, тема.

// ---- Прогрес ----
function renderStats() {
  const all = Store.words, n = s => all.filter(w => w.status === s).length;
  const known = n('known'), pct = all.length ? Math.floor(known / all.length * 100) : 0;
  $('stats').replaceChildren(
    h('p', { className: 'big' }, h('strong', {}, String(known)), ` з ${all.length} вивчено`),
    h('div', { className: 'stack', role: 'img', 'aria-label': `Вивчено ${pct}%` }, ...['known', 'learning', 'new'].map(s => {
      const i = h('i', { className: s }); i.style.flexGrow = n(s); return i;
    })),
    h('div', { className: 'legend' }, ...['known', 'learning', 'new'].map(s =>
      h('button', { type: 'button', onclick: () => { filter = s; $('search').value = ''; show('words'); } },
        h('i', { className: s }), h('span', {}, Core.STATUSES[s]), h('b', {}, String(n(s)))))),
    h('p', { className: 'note' }, `Слово стає вивченим після ${Core.KNOWN_AFTER} правильних відповідей поспіль, по одній за тренування. Помилка повертає його у «Вчу».`));
  const last = Store.pref('backup');
  $('last-backup').textContent = 'Слова зберігаються лише на цьому пристрої. ' +
    (last ? `Остання копія: ${new Date(last).toLocaleDateString('uk')}.` : 'Копії ще немає.');
  $('b-file').disabled = $('b-copy').disabled = !all.length;
}
onView.stats = renderStats;

// ---- Імпорт списку ----
let parsed = [];
function openImport() {
  if ($('sheet-word').open) $('sheet-word').close();
  hideToast();
  previewMode(false);
  $('imp-msg').textContent = '';
  $('sheet-import').showModal();
  $('imp-text').focus();
}
function previewMode(on) {
  $('imp-edit').hidden = on;
  $('imp-preview').hidden = !on;
  $('imp-title').textContent = on ? 'Перевірте список' : 'Список із нотаток';
  $('sheet-import').scrollTop = 0;
}
document.addEventListener('click', e => { if (e.target.closest('[data-import]')) openImport(); });
emptyActions.push(() => h('button', { type: 'button', className: 'btn quiet', 'data-import': '' }, 'Вставити список із нотаток'));

$('imp-check').addEventListener('click', () => {
  const { good, bad } = Core.parseList($('imp-text').value, Store.words);
  if (!good.length) {
    $('imp-msg').textContent = bad.length ? 'Не вдалося розпізнати жодного рядка. Потрібен формат: word - переклад' : 'Вставте список слів';
    return;
  }
  $('imp-msg').textContent = '';
  parsed = good.map(r => ({ ...r, on: !r.same }));
  const dup = good.filter(r => r.same).length;
  $('imp-sum').textContent = `Розпізнано: ${good.length}.` + (dup ? ` Повторюються: ${dup}, їх не позначено.` : '') + (bad.length ? ` Не розпізнано: ${bad.length}.` : '');
  $('imp-list').replaceChildren(
    bad.length ? h('div', { className: 'badlines' }, h('b', {}, 'Не розпізнано, ці рядки не додадуться:'), ...bad.map(b => h('p', {}, b))) : '',
    ...parsed.map((r, i) => h('label', { className: 'row' },
      h('input', { type: 'checkbox', id: 'imp-' + i, checked: r.on, onchange: e => { r.on = e.target.checked; count(); } }),
      h('span', {}, h('b', { lang: 'en' }, r.en), h('span', {}, r.ua), r.ex && h('small', { lang: 'en' }, r.ex), r.same && h('small', { className: 'warn' }, `Уже є: ${r.same}`)))));
  count();
  document.activeElement?.blur();
  previewMode(true);
});
function count() {
  const n = parsed.filter(r => r.on).length;
  $('imp-save').textContent = n ? `Додати ${Core.words(n)}` : 'Нічого не вибрано';
  $('imp-save').disabled = !n;
}
$('imp-back').addEventListener('click', () => previewMode(false));
$('imp-save').addEventListener('click', () => {
  const add = parsed.filter(r => r.on).map(r => Core.makeWord(r.en, r.ua, r.ex));
  if (!add.length) return;
  if (!saved(Store.add(...add))) return;
  parsed = [];
  $('imp-text').value = '';
  $('sheet-import').close();
  filter = 'all'; $('search').value = '';
  show('words');
  const ids = new Set(add.map(w => w.id));
  toast(`Додано ${Core.words(add.length)}`, () => Store.replaceAll(Store.words.filter(w => !ids.has(w.id))));
});

// ---- Резервна копія ----
function backupDone(text) { Store.setPref('backup', Date.now()); renderStats(); toast(text); }

$('b-file').addEventListener('click', async () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const name = `slivtsia-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
  const file = new File([Core.toBackup(Store.words)], name, { type: 'application/json' });
  // На телефоні відкриваємо меню «Поділитися»: звідти копію можна покласти у Файли, хмару чи надіслати собі.
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return backupDone('Копію збережено'); }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  backupDone('Файл копії завантажується');
});

$('b-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(Core.toBackup(Store.words)); }
  catch { return toast('Не вдалося скопіювати'); }
  backupDone('Скопійовано. Вставте текст у нотатки чи лист собі');
});

let restoring = null;
$('b-restore').addEventListener('click', () => {
  hideToast();
  restoring = null;
  $('res-file').value = $('res-text').value = $('res-msg').textContent = '';
  $('res-pick').hidden = false; $('res-choose').hidden = true;
  $('sheet-restore').showModal();
});
function offer(text) {
  const ws = Core.parseBackup(text);
  if (!ws?.length) { $('res-msg').textContent = ws ? 'У цій копії немає слів' : 'Це не схоже на копію зі «Слівець»'; return; }
  restoring = ws;
  const mine = Store.words.length, { added } = Core.merge(Store.words, ws);
  $('res-sum').textContent = `У копії ${Core.words(ws.length)}.` + (mine ? ` Нових для цього пристрою: ${added}. Зараз тут ${Core.words(mine)}.` : '');
  $('res-merge').textContent = mine ? 'Додати до моїх слів' : 'Відновити';
  $('res-replace').hidden = !mine;
  $('res-pick').hidden = true; $('res-choose').hidden = false;
}
$('res-file').addEventListener('change', async e => {
  const f = e.target.files[0];
  if (!f) return;
  try { offer(await f.text()); } catch { $('res-msg').textContent = 'Не вдалося прочитати файл'; }
  e.target.value = '';
});
$('res-read').addEventListener('click', () => offer($('res-text').value.trim()));
function restore(next, text) {
  const before = Store.words;
  if (!saved(Store.replaceAll(next))) return Store.replaceAll(before);
  $('sheet-restore').close();
  toast(text, () => Store.replaceAll(before));
}
$('res-merge').addEventListener('click', () => {
  const m = Core.merge(Store.words, restoring);
  restore(m.words, `Готово. Додано: ${m.added}`);
});
$('res-replace').addEventListener('click', () => restore(restoring, `Відновлено ${Core.words(restoring.length)}`));

// ---- Тема ----
function paintBar() { document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.body).backgroundColor; }
segment($('theme'), { auto: 'Як у системі', light: 'Світла', dark: 'Темна' }, Store.pref('theme', 'auto'), t => {
  Store.setPref('theme', t);
  if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  paintBar();
});
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', paintBar);
paintBar();
