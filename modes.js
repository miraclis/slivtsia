// Ще два режими: вибір із 4 варіантів і написання слова.
const nextButton = go => h('button', { type: 'button', className: 'btn', onclick: go, onpointerdown: e => e.preventDefault() }, 'Далі');

MODES.quiz = {
  name: '4 варіанти', about: 'Виберіть правильний переклад',
  blocked: () => Math.min(Core.distinct(Store.words, 'en'), Core.distinct(Store.words, 'ua')) < 4 &&
    'Для цього режиму потрібно щонайменше 4 слова з різними перекладами.',
  show(w, dir) {
    const from = dir, to = dir === 'en' ? 'ua' : 'en';
    const ask = h('div', { className: 'ask' }, h('strong', { lang: from === 'en' ? 'en' : 'uk' }, w[from]));
    const buttons = Core.options(w, Store.words, from, to).map(o =>
      h('button', { type: 'button', className: 'btn quiet', lang: to === 'en' ? 'en' : 'uk', onclick: e => choose(e.currentTarget, o) }, o));
    let done = false;
    if (dir === 'en') { ask.append(speaker(w.en)); sayAuto(w); }
    const choose = (b, o) => {
      if (done) return;
      done = true;
      const ok = o === w[to], go = later();
      buttons.forEach(x => {
        x.setAttribute('aria-disabled', 'true');
        if (x.textContent === w[to]) x.className = 'btn ok'; else if (x === b) x.className = 'btn bad'; else x.classList.add('faded');
      });
      record(ok);
      if (dir === 'ua') sayAuto(w);
      if (ok) { ask.append(h('p', { className: 'verdict good', role: 'status' }, 'Правильно')); setTimeout(go, 750); }
      else {
        ask.append(h('p', { className: 'verdict', role: 'status' }, `Правильно: ${w[to]}`), w.ex && h('p', { className: 'note', lang: 'en' }, w.ex) || '', dir === 'ua' ? speaker(w.en) : '');
        $('s-actions').append(nextButton(go));
      }
    };
    $('s-body').replaceChildren(ask);
    actions(...buttons);
  }
};

MODES.type = {
  name: 'Написати', about: 'Напишіть слово англійською за перекладом', dir: 'ua',
  show(w) {
    // Поле те саме для всіх слів, щоб клавіатура не ховалася між завданнями.
    let form = $('t-form');
    if (!form) {
      form = h('form', { id: 't-form', autocomplete: 'off' },
        h('div', { className: 'ask' }, h('strong', { id: 't-q', lang: 'uk' }), h('div', { id: 't-res', role: 'status' })),
        h('input', { id: 't-in', lang: 'en', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, enterKeyHint: 'done', placeholder: 'Англійською', 'aria-label': 'Слово англійською' }));
      form.noValidate = true;
      $('s-body').replaceChildren(form);
    }
    const input = $('t-in'), res = $('t-res');
    $('t-q').textContent = w.ua;
    res.replaceChildren();
    input.value = '';
    input.className = '';
    input.readOnly = false;
    let done = false, go = null;
    const check = giveUp => {
      if (done) return go?.();
      if (!giveUp && !Core.clean(input.value)) return input.focus();
      done = true;
      const ok = !giveUp && Core.isTyped(input.value, w, Store.words), step = later();
      input.readOnly = true;
      input.className = ok ? 'good' : 'wrong';
      record(ok);
      res.replaceChildren(h('p', { className: ok ? 'verdict good' : 'verdict' }, ok ? 'Правильно' : 'Правильно: ', !ok && h('span', { lang: 'en' }, w.en)),
        w.ex && h('p', { className: 'note', lang: 'en' }, w.ex) || '');
      sayAuto(w);
      if (ok) { actions(); setTimeout(step, 900); }
      else { res.append(speaker(w.en)); go = step; actions(nextButton(step)); }
    };
    form.onsubmit = e => { e.preventDefault(); check(false); };
    const keep = e => e.preventDefault();
    actions(h('div', { className: 'two' },
      h('button', { type: 'button', className: 'btn quiet', onpointerdown: keep, onclick: () => check(true) }, 'Не знаю'),
      h('button', { type: 'button', className: 'btn', onpointerdown: keep, onclick: () => check(false) }, 'Перевірити')));
    input.focus();
  }
};
