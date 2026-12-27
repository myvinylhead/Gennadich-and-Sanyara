// Прогресс и настройки в localStorage. Хранилище может быть недоступно (приватное окно, file://
// с запретом) — тогда игра просто живёт без сохранений.
GS.Save = (() => {
  const KEY = 'gennadich-sanyara-save-v1';
  const catStages = ['level1','level2','cdn','suno','pizza','church','space','boss'];
  const defaults = () => ({
    unlocked: 1,              // сколько этапов открыто (1 — только первый уровень)
    best: {},                 // лучшие времена по id уровня
    ranks: {},                // лучшие ранги
    cats: {},                 // найденные золотые кошки: { level1: true }
    deaths: 0,
    finished: false,
    // crisp: false — «пиксели во весь экран» (по умолчанию), true — чёткие, только целое увеличение.
    // menuTheme — музыка меню: 'v2' / 'v1' — каверы из Suno (media/music), 'old' — старый синтез.
    // finalBoss — кто ждёт в «Ядре нейросети» (для теста): 'old' / 'max' / 'mama' / 'max2'.
    settings: { music: 0.55, sfx: 0.8, shake: 1, flashes: 1, crisp: false, view2: true, menuTheme: 'v2', finalBoss: 'max2', bossDefaultV2: true },
  });

  let data = defaults();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      data = { ...defaults(), ...parsed, settings: { ...defaults().settings, ...(parsed.settings || {}) } };
      // Переносим прежнее значение по умолчанию один раз. После этого оставляем выбор игрока.
      if (!parsed.settings?.bossDefaultV2 && data.settings.finalBoss === 'max') data.settings.finalBoss = 'max2';
      // Новое умолчание экрана: старые сохранения переводим на «во весь экран» один раз (дальше — как выберет игрок).
      if (!(parsed.settings || {}).view2) { data.settings.crisp = false; data.settings.view2 = true; }
    }
  } catch (e) { /* без сохранений */ }

  function write() {
    if (GS.QUERY.move==='victory' || GS.QUERY.checkpoint==='1') return; // Тестовые сцены не меняют сохранение.
    try { window.localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* без сохранений */ }
  }

  return {
    get data() { return data; },
    write,
    catGoal: 3,
    catCount() { return catStages.filter(id => data.cats[id]).length; },
    catProgress() { return this.catCount() + '/' + catStages.length; },
    collectCat(id) {
      if (!catStages.includes(id) || data.cats[id]) return 'repeat';
      data.cats[id] = true;
      write();
      return !data.finished && this.catCount() === this.catGoal ? 'unlock' : 'new';
    },
    yurichUnlocked() { return GS.DEBUG || data.finished || this.catCount() >= this.catGoal; },
    recordLevel(id, time, rank, stageIndex) {
      if (!data.best[id] || time < data.best[id]) data.best[id] = time;
      const order = ['C', 'B', 'A', 'S'];
      if (!data.ranks[id] || order.indexOf(rank) > order.indexOf(data.ranks[id])) data.ranks[id] = rank;
      data.unlocked = Math.max(data.unlocked, stageIndex + 2);
      write();
    },
    reset() { data = defaults(); write(); },
  };
})();
