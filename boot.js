// Запуск. EMBED: сторінку відкрито всередині іншої (пробний перегляд), офлайн і файли там недоступні.
const EMBED = window.top !== window;
if (EMBED || !Store.ok) {
  $('notice').hidden = false;
  $('notice').textContent = Store.ok
    ? 'Пробний перегляд. Слова, додані тут, можуть зникнути.'
    : 'Браузер не дозволяє зберігати дані. Слова зникнуть після закриття.';
}
show('words');
if (new URLSearchParams(location.search).has('add')) openWord();

if (EMBED) $('b-file').hidden = true;
if (!EMBED) {
  // Нова версія вмикається одразу, якщо людина нічого не вписує й не тренується
  if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!document.querySelector('dialog[open]')) location.reload();
  }, { once: true });
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {}); // просимо браузер не очищати дані
}
