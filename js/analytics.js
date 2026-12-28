// Яндекс Метрика: номер счётчика задаётся после его создания.
// В отчёте «Содержание → Популярное» #progress/... показывает уникальных
// посетителей, дошедших до каждого этапа и прошедших игру.
GS.Analytics = (() => {
  const COUNTER_ID = 116083383;
  const stages = [
    'level1', 'level2', 'cdn', 'suno', 'pizza', 'pizzaBoss',
    'church', 'churchBoss', 'space', 'boss',
  ];
  const testParams = [
    'level', 'boss', 'space', 'cdn', 'suno', 'duel', 'pizza',
    'pizzaboss', 'church', 'churchboss', 'credits', 'comic',
    'lab', 'fx', 'move', 'checkpoint', 'god', 'debug',
    'check', 'touch', 'nointro', 'nostory',
  ];
  const enabled = COUNTER_ID > 0
    && window.location.hostname === 'myvinylhead.github.io'
    && window.location.pathname.startsWith('/Gennadich-and-Sanyara/')
    && !testParams.some(key => Object.prototype.hasOwnProperty.call(GS.QUERY, key));
  const seen = new Set();

  if (enabled) {
    // Очередь ym принимает вызовы ещё до загрузки внешнего скрипта.
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = Date.now();
      k = e.createElement(t); a = e.getElementsByTagName(t)[0];
      k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
    window.ym(COUNTER_ID, 'init', { accurateTrackBounce: true, trackLinks: true });
  }

  function hit(key, title) {
    if (!enabled || seen.has(key)) return;
    seen.add(key); // Не считать повторную попытку после смерти новым достижением.
    window.ym(COUNTER_ID, 'hit', '#progress/' + key, { title });
  }

  function stage(index) {
    if (!Number.isInteger(index) || index < 1 || index > stages.length) return;
    hit(`start-${String(index).padStart(2, '0')}-${stages[index - 1]}`, `Начал этап ${index}: ${stages[index - 1]}`);
  }

  function completed(index) {
    if (!Number.isInteger(index) || index < 1 || index > stages.length) return;
    hit(`clear-${String(index).padStart(2, '0')}-${stages[index - 1]}`, `Прошёл этап ${index}: ${stages[index - 1]}`);
  }

  function finished() { hit('game-finished', 'Прошёл всю игру'); }

  return { stage, completed, finished, get enabled() { return enabled; } };
})();
