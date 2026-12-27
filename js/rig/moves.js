// Варианты атак героев: какой выбран — хранится в сохранении (settings.moves), выбирается на стенде ригов.
// Клипы — в clips.js; здесь — чем варианты отличаются в игре: выпад, стоп-кадр на попадании, шлейф.
GS.MOVES = {
  katana: {
    hero: 'yurich', title: 'КАТАНА ЮРИЧА', def: 4,
    variants: [
      { clip: 'slash_a', name: 'БЫСТРЫЙ РЕЗ', lunge: 1, stop: 60, shake: 2 },
      { clip: 'slash_b', name: 'РАЗМАШИСТЫЙ', lunge: 0.6, stop: 100, shake: 4, range: 1.15 },
      { clip: 'slash_c', name: 'РЫВОК-РЕЗ', lunge: 2.2, lungeAt: 0.05, stop: 70, shake: 3, ghosts: 0xff7a5a },
      { clip: 'slash_d', name: 'РЫВОК-РУБКА', lunge: 2.2, lungeAt: 0.05, stop: 90, shake: 4, range: 1.1, ghosts: 0xff7a5a },
      // Из ножен: шлейф только на самом выхвате (ghostWin, секунды от начала), красный ореол и дуга реза (arc).
      { clip: 'slash_e', name: 'ИЗ НОЖЕН', lunge: 1.8, lungeAt: 0.06, stop: 110, shake: 4, range: 1.25,
        ghosts: 0xff3a3a, ghostWin: [0.06, 0.16], arc: 0xff5a4a },
    ],
  },
  dash: {
    hero: 'gennadich', title: 'ХОТФИКС-РЫВОК ГЕННАДИЧА', def: 1,
    variants: [
      { clip: 'dash_a', name: 'КЛАССИКА' },
      { clip: 'dash_b', name: 'ПЛЕЧОМ ВПЕРЁД', ghosts: 0x6aff5a },
      { clip: 'dash_c', name: 'СУПЕРМЕН', ghosts: 0x8cf2ff },
    ],
  },
  grid: {
    hero: 'sanyara', title: 'СЕТКА САНЯРЫ', def: 1,
    variants: [
      { clip: 'grid_a', name: 'КЛАССИКА', ghosts: 0xd070ff },
      { clip: 'grid_b', name: 'ТОПОТ', ghosts: 0xd070ff },
      { clip: 'grid_c', name: 'ВЗМАХ', ghosts: 0x8cf2ff },
    ],
  },
  // Выстрел из бластера — у всех героев: подброс ствола (kick, градусы), отдача руки (push, px), отдача корпуса (body, px).
  shot: {
    hero: 'all', title: 'ВЫСТРЕЛ ИЗ БЛАСТЕРА', def: 1,
    variants: [
      { name: 'РОВНО', kick: 0, push: 1.5, body: 0 },
      { name: 'ОТДАЧА', kick: 9, push: 2, body: 1 },
      { name: 'ТЯЖЁЛАЯ ОТДАЧА', kick: 18, push: 3, body: 2 },
    ],
  },
};

GS.moveIndex = (kind) => {
  const m = GS.MOVES[kind];
  const saved = ((GS.Save.data.settings.moves2) || {})[kind]; // moves2: прежний выбор сброшен на новые умолчания
  return typeof saved === 'number' && m.variants[saved] ? saved : m.def;
};
GS.move = (kind) => GS.MOVES[kind].variants[GS.moveIndex(kind)];
// Режим выбирается в шоуруме. «Палитра» легче, у Юрича сильнее подброс ствола.
GS.shotMotion = (hero) => {
  const m = GS.move('shot');
  if (!m.kick || hero === 'gennadich') return m;
  const k = hero === 'sanyara' ? .65 : 1.36;
  return { ...m, kick: m.kick * k, push: m.push * k, body: Math.round(m.body * k) };
};
GS.setMove = (kind, i) => {
  const s = GS.Save.data.settings;
  s.moves2 = { ...(s.moves2 || {}), [kind]: i };
  GS.Save.write();
};
