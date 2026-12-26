// Арена босса — «Ядро нейросети». Один экран, камера неподвижна.
(() => {
  const c = new GS.Chunk(40, 23);
  c.fill(0, 21, 40, 2, '#')
    .fill(0, 0, 1, 21, '%').fill(39, 0, 1, 21, '%')
    // Перепады не больше 4 тайлов по высоте: прыжок без двойного (Геннадич) берёт ≈4,4.
    .put(4, 17, '======').put(30, 17, '======').put(14, 14, '============')
    .put(6, 20, '@').put(31, 20, 'O')
    .put(1, 8, '==').put(6, 11, '===').put(2, 7, '$');
  GS.LEVEL_BOSS = {
    id: 'boss',
    name: 'ЯДРО НЕЙРОСЕТИ',
    subtitle: 'БОСС: МЕГА-ОПОССУМ',
    theme: 'core',
    music: 'boss',
    // Финальный Мега-опоссум во весь экран (js/entities/OpossumMax.js): арена перестраивается — декор не ставим,
    // артефакт падает на пол по центру, ящик меха — над полом, который не тонет во 2-й фазе.
    boss: 'opossum',
    bossFloats: true,
    noDecor: true,
    bossMech: true,
    bossMechX: 168,
    bossPhases: { 2: 'ПЕРЕСБОРКА АРЕНЫ', 3: 'ПРИЛИВ ДАННЫХ', 4: 'МАКСИМУМ' },
    // Финальный босс выбирается в настройках (ФИНАЛЬНЫЙ БОСС) — для теста: эти поля ложатся поверх описания.
    variants: {
      max: {},
      max2: { boss: 'max2', bossFloats: false, bossMech: false, bossPhases: {}, bossSub: 'ГИГАНТ' },
      old: { boss: 'old', bossFloats: false, noDecor: false, bossMechX: null, bossPhases: null },
      mama: { boss: 'mama', bossFloats: false, noDecor: false, bossMechX: null, bossName: 'МАМА-ОПОССУМ', bossSub: 'ВЫВОДОК ПРОЦЕССОВ',
        bossPhases: { 2: 'ВИСИТ НА ХВОСТЕ', 3: 'ВЕСЬ ВЫВОДОК' } },
    },
    signs: [],
    map: c.rows,
    parTime: 180,
  };
})();
