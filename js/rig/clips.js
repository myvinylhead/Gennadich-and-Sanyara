// Клипы героев. Углы в градусах (0 = конечность вниз, «минус» — вперёд/вверх для правостороннего героя).
// Стопы абсолютные (0 = ровно на земле). Руки с бластером в боевых клипах ведёт IK, поэтому их
// значения здесь важны для особых поз: урон, победа, «залипание», спецприёмы.
(() => {
  const LEGS_IDLE = { thighF: -8, shinF: 8, footF: 0, thighB: 8, shinB: 0, footB: 0 };
  // Гитар-дуэль: широкая стойка, задняя рука на грифе, передняя бьёт по струнам. Гитара — в слоте реквизита.
  const STRUM = (guitar) => ({
    loop: true,
    keys: [
      { t: 0, hipsY: 0, torsoX: 0, ...LEGS_IDLE, thighF: -16, thighB: 16, torso: 4, head: -4, armB: -78, foreB: -38, armF: 18, foreF: -100, laptop: guitar, eyes: 'happy', mouth: 'grin' },
      { t: 0.12, hipsY: 1, armF: 26, foreF: -72, mouth: 'yell' },
      { t: 0.24, hipsY: 0, armF: 18, foreF: -100, mouth: 'grin' },
    ],
  });

  const base = {
    idle: {
      loop: true,
      keys: [
        { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, torso: 3, head: 0, ...LEGS_IDLE, armB: 12, foreB: -15, armF: -30, foreF: -50, eyes: 'open', mouth: 'smile', sx: 1, sy: 1 },
        { t: 0.8, torsoY: 1, torso: 5, head: 3, thighF: -9, shinF: 10, armB: 16, foreB: -24 },
        { t: 1.6, torsoY: 0, torso: 3, head: 0, thighF: -8, shinF: 8, armB: 12, foreB: -15 },
      ],
    },

    // Бег — 8 кадров на 20 к/с: контакт (передняя нога вперёд, пятка), просадка, проход (колено задней вперёд-вверх),
    // толчок (тело на пиксель выше) и зеркально. Стопы почти горизонтально — повёрнутый ботинок читается как вывих.
    // Свободная (задняя) рука в противофазе ближней ноге. Передняя рука с бластером — через IK.
    run: {
      loop: true,
      keys: [
        { t: 0, hipsY: 0, torsoX: 1, torsoY: 0, torso: 8, head: -4, thighF: -40, shinF: 12, footF: -8, thighB: 30, shinB: 30, footB: 15, armB: -45, foreB: -50, mouth: 'grin', eyes: 'open', ease: 'linear', ev: 'step' },
        { t: 0.05, hipsY: 1, thighF: -24, shinF: 26, footF: 0, thighB: 22, shinB: 75, footB: 25, armB: -25, foreB: -55, ease: 'linear' },
        { t: 0.1, hipsY: 0, thighF: 0, shinF: 14, footF: 0, thighB: -30, shinB: 95, footB: 15, armB: 5, foreB: -60, ease: 'linear' },
        { t: 0.15, hipsY: -1, thighF: 26, shinF: 22, footF: 20, thighB: -50, shinB: 55, footB: 0, armB: 30, foreB: -55, ease: 'linear' },
        { t: 0.2, hipsY: 0, thighB: -40, shinB: 12, footB: -8, thighF: 30, shinF: 30, footF: 15, armB: 45, foreB: -50, ease: 'linear', ev: 'step' },
        { t: 0.25, hipsY: 1, thighB: -24, shinB: 26, footB: 0, thighF: 22, shinF: 75, footF: 25, armB: 25, foreB: -55, ease: 'linear' },
        { t: 0.3, hipsY: 0, thighB: 0, shinB: 14, footB: 0, thighF: -30, shinF: 95, footF: 15, armB: -5, foreB: -60, ease: 'linear' },
        { t: 0.35, hipsY: -1, thighB: 26, shinB: 22, footB: 20, thighF: -50, shinF: 55, footF: 0, armB: -30, foreB: -55, ease: 'linear' },
        { t: 0.4, hipsY: 0, thighF: -40, shinF: 12, footF: -8, thighB: 30, shinB: 30, footB: 15, armB: -45, foreB: -50 },
      ],
    },

    // Прыжок: кадр толчка «снапом» (тело вытянуто вверх, носки оттянуты) → группировка → расслабление к вершине.
    // Нарисованные торс и голова не наклоняются, поэтому характер — в ногах, свободной руке и смещениях корпуса.
    jump: {
      fade: 0.02,
      keys: [
        { t: 0, hipsY: -2, torsoX: 0, torsoY: -1, torso: 4, head: -4, thighF: 6, shinF: 4, footF: 40, thighB: 18, shinB: 8, footB: 45, armB: -165, foreB: -10, mouth: 'grin', eyes: 'open', ease: 'step' },
        { t: 0.07, hipsY: 0, torsoY: 0, thighF: -62, shinF: 88, footF: 20, thighB: -12, shinB: 82, footB: 30, armB: -150, foreB: -30, ease: 'out' },
        { t: 0.32, thighF: -48, shinF: 70, footF: 15, thighB: 2, shinB: 62, footB: 25, armB: -138, foreB: -36 },
      ],
    },

    fall: {
      loop: true,
      fade: 0.12,
      keys: [
        { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, torso: 2, head: 4, thighF: -24, shinF: 26, footF: 20, thighB: 16, shinB: 40, footB: 30, armB: -150, foreB: -25, mouth: 'o', eyes: 'wide' },
        { t: 0.15, thighF: -30, shinF: 36, thighB: 22, shinB: 50, armB: -166, foreB: -45 },
        { t: 0.3, thighF: -24, shinF: 26, thighB: 16, shinB: 40, armB: -150, foreB: -25 },
      ],
    },

    // Жёсткое приземление (падение с большой высоты): глубокий присед с коленом у земли, пауза, подъём.
    land_hard: {
      fade: 0.01,
      keys: [
        { t: 0, hipsY: 6, torsoX: 2, torsoY: 1, torso: 10, head: 4, thighF: -60, shinF: 120, footF: 0, thighB: 10, shinB: 80, footB: 10, armF: -30, foreF: -30, armB: 40, foreB: -30, mouth: 'o', eyes: 'wide', ease: 'step' },
        { t: 0.12, hipsY: 5, torsoY: 0, eyes: 'open', mouth: 'flat', ease: 'out' },
        { t: 0.22, hipsY: 2, torsoX: 1, thighF: -40, shinF: 70, thighB: -10, shinB: 40, footB: 0, armB: 20, foreB: -30, mouth: 'smile' },
        { t: 0.3, hipsY: 0, torsoX: 0, torso: 3, head: 0, ...LEGS_IDLE, armF: -30, foreF: -50, armB: 12, foreB: -15 },
      ],
    },

    // Приземление: присед на 3 пикселя, колени сгибаются так, чтобы стопы оставались на земле.
    land: {
      fade: 0.02,
      keys: [
        { t: 0, hipsY: 3, torsoX: 1, torsoY: 1, torso: 10, head: 4, thighF: -50, shinF: 90, footF: 0, thighB: -15, shinB: 55, footB: 0, armB: 30, foreB: -30, mouth: 'smile', eyes: 'open' },
        { t: 0.07, hipsY: 2, torsoY: 0, thighF: -40, shinF: 70, thighB: -10, shinB: 40 },
        { t: 0.18, hipsY: 0, torsoX: 0, torso: 3, head: 0, ...LEGS_IDLE, armB: 12, foreB: -15 },
      ],
    },

    // Урон: удар в грудь отбрасывает — корпус назад, руки отлетают назад-вниз (не к лицу), передняя нога вскинута.
    hurt: {
      fade: 0.01,
      keys: [
        { t: 0, hipsY: 1, torsoX: -3, torsoY: 0, torso: 0, head: 0, armF: 55, foreF: -25, armB: 75, foreB: -5, thighF: -50, shinF: 40, footF: 0, thighB: 25, shinB: 30, footB: 20, eyes: 'hurt', mouth: 'yell', sx: 1, sy: 1, ease: 'step' },
        { t: 0.1, torsoX: -2, armF: 35, foreF: -50, armB: 55, foreB: -30, ease: 'step' },
        { t: 0.18, armF: 55, foreF: -25, armB: 75, foreB: -5, ease: 'step' },
        { t: 0.26, armF: 35, foreF: -50, armB: 55, foreB: -30, ease: 'smooth' },
        { t: 0.4, hipsY: 0, torsoX: 0, torsoY: 0, torso: 3, armF: -60, foreF: -40, armB: 20, foreB: -30, ...LEGS_IDLE, mouth: 'flat' },
      ],
    },

    // Смерть — аркадный нокаут: удар «снапом» (сжался) → «звезда» с глазами-крестиками, конечности дёргаются на 12 к/с.
    // Подлёт и падение с переворотами по 90° делает Player (GS.spinRig), клип — только поза.
    die: {
      fade: 0.01,
      keys: [
        { t: 0, hipsY: 1, torsoX: -2, torsoY: 0, armF: -100, foreF: -80, armB: -110, foreB: -70, thighF: -50, shinF: 70, footF: 0, thighB: -20, shinB: 70, footB: 10, eyes: 'hurt', mouth: 'yell', noGun: 1, ease: 'step' },
        { t: 0.12, hipsY: 0, torsoX: 0, armF: -150, foreF: -20, armB: -140, foreB: -25, thighF: -35, shinF: 10, footF: -10, thighB: 35, shinB: 10, footB: 10, eyes: 'x', mouth: 'o', ease: 'step' },
        { t: 0.2, armF: -135, foreF: -35, armB: -155, foreB: -10, thighF: -25, thighB: 25, ease: 'step' },
        { t: 0.28, armF: -150, foreF: -20, armB: -140, foreB: -25, thighF: -35, thighB: 35, ease: 'step' },
        { t: 0.36, armF: -135, foreF: -35, armB: -155, foreB: -10, thighF: -25, thighB: 25, ease: 'step' },
        { t: 0.44, armF: -150, foreF: -20, armB: -140, foreB: -25, thighF: -35, thighB: 35 },
      ],
    },

    // Победа (общая; у героев свои ниже): руки вверх, подпрыгивает. Бластер спрятан (noGun), чтобы читался силуэт.
    win: {
      loop: true,
      keys: [
        { t: 0, hipsY: 1, torsoX: 0, torsoY: 0, torso: 2, head: -4, ...LEGS_IDLE, armF: -150, foreF: -15, armB: -150, foreB: -15, eyes: 'happy', mouth: 'grin', noGun: 1, sx: 1, sy: 1, ease: 'step' },
        { t: 0.2, hipsY: -2, armF: -170, foreF: -5, armB: -170, foreB: -5, mouth: 'yell', ease: 'step' },
        { t: 0.4, hipsY: 1, armF: -150, foreF: -15, armB: -150, foreB: -15, mouth: 'grin', ease: 'step' },
        { t: 0.6 },
      ],
    },

    // Возрождение: собирается из приседа → выпрямляется, руки вверх → стойка. Без сплющивания (нарисованные герои).
    respawn: {
      fade: 0.01,
      keys: [
        { t: 0, hipsY: 3, torsoX: 0, torsoY: 1, torso: 0, head: 0, thighF: -40, shinF: 80, footF: 0, thighB: -25, shinB: 70, footB: 0, armF: 10, foreF: -20, armB: 15, foreB: -20, eyes: 'blink', mouth: 'flat', sx: 1, sy: 1, ease: 'step' },
        { t: 0.1, hipsY: -2, torsoY: 0, thighF: 0, shinF: 5, footF: 20, thighB: 10, shinB: 5, footB: 25, armF: -160, foreF: -10, armB: -160, foreB: -10, eyes: 'wide', mouth: 'o', ease: 'step' },
        { t: 0.22, hipsY: 0, ...LEGS_IDLE, armF: -120, foreF: -30, armB: -120, foreB: -30, eyes: 'happy', mouth: 'grin', ease: 'out' },
        { t: 0.4, torso: 3, armF: -30, foreF: -50, armB: 12, foreB: -15, eyes: 'open', mouth: 'smile' },
      ],
    },

    strum: STRUM('/suno/guitar_g'),

    // Вокал: микрофон в передней руке у рта, свободная рука в сторону.
    sing: {
      loop: true,
      keys: [
        // Предплечье вертикально — микрофон (он поперёк предплечья) смотрит назад, решёткой ко рту.
        { t: 0, hipsY: 0, torsoX: 0, ...LEGS_IDLE, thighF: -14, thighB: 14, torso: -3, head: -6, armF: -100, foreF: -80, armB: 50, foreB: -30, eyes: 'happy', mouth: 'yell' },
        { t: 0.24, hipsY: 1, armB: 70, foreB: -50, mouth: 'o' },
        { t: 0.48, hipsY: 0, armB: 50, foreB: -30, mouth: 'yell' },
      ],
    },

    // Пауза-поза для комиксов/диалогов: руки в боки.
    proud: {
      loop: true,
      keys: [
        { t: 0, ...LEGS_IDLE, thighF: -14, thighB: 14, torso: -3, head: -4, armF: -40, foreF: 120, armB: 40, foreB: -120, eyes: 'open', mouth: 'grin' },
        { t: 1, torsoY: 1, head: -2 },
        { t: 2, torsoY: 0, head: -4 },
      ],
    },

    // Сидеть в кабине Клод-меха: видна только верхняя часть.
    pilot: {
      loop: true,
      keys: [
        { t: 0, torso: 6, head: -4, armF: -70, foreF: -30, armB: -60, foreB: -40, thighF: -80, shinF: 80, thighB: -70, shinB: 80, eyes: 'angry', mouth: 'grin' },
        { t: 0.3, armF: -78, armB: -52 },
        { t: 0.6, armF: -70, armB: -60 },
      ],
    },
  };

  // ——— Атаки: замах → удар «снапом» (ease 'step' держит позу и прыгает на ключ) → стоп-кадр → возврат ———
  // Нарисованные торс и голова поворачиваются только на 90°, поэтому тело «играет» смещениями (hipsY — присед,
  // torsoX — подача вперёд/назад) и конечностями. grip: 90 — клинок продолжает предплечье, «ломая» кисть.
  // ev 'hit' — кадр удара: в этот момент игра считает попадание.
  const GUARD = { hipsY: 0, torsoX: 0, torsoY: 0, ...LEGS_IDLE, armF: -60, foreF: -40, grip: 40, armB: 20, foreB: -30, eyes: 'angry', mouth: 'grit' };
  const SLASH = {
    // Быстрый рез: короткий замах за спину — мгновенный рез вперёд-вниз — проводка — стойка.
    slash_a: { fade: 0.01, keys: [
      { t: 0, ...GUARD, hipsY: 1, torsoX: -1, armF: -205, foreF: -15, grip: 90, armB: -120, foreB: -40, thighF: -30, shinF: 30, thighB: 25, shinB: 30, ease: 'step' },
      { t: 0.05, hipsY: 2, torsoX: 2, armF: -62, foreF: -8, grip: 92, armB: 35, foreB: -30, thighF: -52, shinF: 46, thighB: 42, shinB: 22, mouth: 'yell', ev: 'hit', ease: 'step' },
      { t: 0.12, armF: -22, foreF: 0, grip: 100, ease: 'out' },
      { t: 0.3, ...GUARD },
    ] },
    // Размашистый: подъём на носки с катаной над головой двумя руками — рубящий удар до земли в глубоком приседе.
    slash_b: { fade: 0.01, keys: [
      { t: 0, ...GUARD, hipsY: -1, torsoY: -1, armF: -185, foreF: -10, grip: 90, armB: -175, foreB: -10, thighF: -14, shinF: 6, thighB: 10, shinB: 4, ease: 'in' },
      { t: 0.1, armF: -215, foreF: -15, armB: -205, foreB: -15, ease: 'step' },
      { t: 0.13, hipsY: 4, torsoY: 0, torsoX: 3, armF: -38, foreF: 0, grip: 96, armB: -42, foreB: -8, thighF: -72, shinF: 82, thighB: 52, shinB: 40, mouth: 'yell', ev: 'hit', ease: 'step' },
      { t: 0.25, armF: -32, grip: 100, ease: 'smooth' },
      { t: 0.42, ...GUARD },
    ] },
    // Рывок-рез: присел-сжался — рывок с клинком за спиной — взмах снизу вверх — стойка.
    slash_c: { fade: 0.01, keys: [
      { t: 0, ...GUARD, hipsY: 3, torsoX: -2, armF: 40, foreF: -40, grip: 30, armB: 45, foreB: -30, thighF: -62, shinF: 84, thighB: 32, shinB: 70, ease: 'step' },
      { t: 0.05, hipsY: 1, torsoX: 3, armF: 60, foreF: -10, grip: 40, armB: -60, foreB: -40, thighF: -72, shinF: 28, thighB: 62, shinB: 48, ease: 'linear' },
      { t: 0.11, armF: -115, foreF: -20, grip: 90, armB: 45, foreB: -30, mouth: 'yell', ev: 'hit', ease: 'step' },
      { t: 0.18, armF: -155, foreF: -10, grip: 85, hipsY: 0, thighF: -40, shinF: 40, thighB: 30, shinB: 30, ease: 'out' },
      { t: 0.36, ...GUARD },
    ] },
  };
  // Рывок-рубка: присел с катаной над головой двумя руками — рывок, клинок заведён за спину — рубящий удар до земли.
  SLASH.slash_d = { fade: 0.01, keys: [
    { t: 0, ...GUARD, hipsY: 3, torsoX: -2, armF: -188, foreF: -15, grip: 90, armB: -172, foreB: -15, thighF: -62, shinF: 84, thighB: 32, shinB: 70, ease: 'step' },
    { t: 0.05, hipsY: 0, torsoX: 3, armF: -212, foreF: -15, armB: -202, foreB: -15, thighF: -72, shinF: 28, thighB: 62, shinB: 48, mouth: 'yell', ease: 'linear' },
    { t: 0.11, hipsY: 4, torsoX: 3, armF: -38, foreF: 0, grip: 96, armB: -42, foreB: -8, thighF: -72, shinF: 82, thighB: 52, shinB: 40, ev: 'hit', ease: 'step' },
    { t: 0.22, armF: -32, grip: 100, ease: 'smooth' },
    { t: 0.4, ...GUARD },
  ] };
  // Иай из ножен: присел, рука на рукояти — молниеносно выхватил горизонтальным резом (дуга) — застыл —
  // клинок обратно в ножны (щелчок). Ножны на поясе двигаются ключами saya / sayaX / sayaY.
  const IAI_SET = { ...GUARD, hipsY: 3, torsoX: -1, armF: 34, foreF: -107, grip: 90, armB: 5, foreB: -75,
    thighF: -62, shinF: 84, thighB: 32, shinB: 70, saya: 5, sayaX: 1, sayaY: 0, blade: '', sheath: '/hero/saya', mouth: 'smile' };
  const IAI_CUT = { ...IAI_SET, hipsY: 4, torsoX: 3, armF: -90, foreF: 0, grip: 90, armB: 46, foreB: -108,
    thighF: -72, shinF: 82, thighB: 52, shinB: 40, saya: 20, sayaX: -3, blade: '/hero/katana', sheath: '/hero/sayaE' };
  SLASH.slash_e = { fade: 0.01, keys: [
    { t: 0, ...IAI_SET, ease: 'step' },
    { t: 0.07, ...IAI_CUT, ev: 'hit', ease: 'out' },
    { t: 0.14, ...IAI_CUT, armF: -112, foreF: -6, grip: 92, ease: 'smooth' },
    { t: 0.26, ...IAI_CUT, armF: -106, foreF: -4, hipsY: 3, ease: 'step' },
    { t: 0.29, ...IAI_SET, hipsY: 2, torsoX: 1, ev: 'sheathe', ease: 'smooth' },
    { t: 0.46, ...GUARD, armF: 5, foreF: -30, armB: 10, foreB: -20, saya: 0, sayaX: 0, sayaY: 0, blade: '', sheath: '/hero/saya', mouth: 'smile' },
  ] };
  // Остальные варианты: катана в руке на всём клипе, ножны пустые.
  Object.values(SLASH).forEach((c) => c.keys.forEach((k) => {
    if (!('blade' in k)) k.blade = '/hero/katana';
    if (!('sheath' in k)) k.sheath = '/hero/sayaE';
  }));
  SLASH.slash = SLASH.slash_e;

  const DASH = {
    // Классика (как было): наклон и вытянутые ноги.
    dash_a: { fade: 0.02, keys: [
      { t: 0, hipsY: 1, torso: 35, head: 12, thighF: -60, shinF: 50, footF: -20, thighB: 50, shinB: 40, footB: 40, armB: 70, foreB: -10, eyes: 'angry', mouth: 'grit', sx: 1.18, sy: 0.88 },
      { t: 0.2, sx: 1.1, sy: 0.92 },
    ] },
    // Плечом вперёд: сжался — и таран плечом, локоть впереди, задняя рука тянется следом.
    dash_b: { fade: 0.01, keys: [
      { t: 0, hipsY: 3, torsoX: -1, torsoY: 0, thighF: -70, shinF: 92, footF: 0, thighB: 20, shinB: 70, footB: 20, armF: 30, foreF: -60, armB: 40, foreB: -40, eyes: 'angry', mouth: 'grit', ease: 'step' },
      { t: 0.03, hipsY: 1, torsoX: 3, armF: -82, foreF: -105, armB: 55, foreB: -35, thighF: -62, shinF: 22, footF: -10, thighB: 58, shinB: 58, footB: 40, mouth: 'yell', ease: 'step' },
      { t: 0.2 },
    ] },
    // Супермен: обе руки кулаками вперёд, ноги вытянуты назад — летит над полом.
    dash_c: { fade: 0.01, keys: [
      { t: 0, hipsY: 2, torsoX: -1, thighF: -60, shinF: 80, thighB: 25, shinB: 60, armF: -150, foreF: -20, armB: -140, foreB: -20, eyes: 'angry', mouth: 'grin', ease: 'step' },
      { t: 0.03, hipsY: -2, torsoX: 3, armF: -96, foreF: -4, armB: -88, foreB: -6, thighF: 52, shinF: 10, footF: 50, thighB: 64, shinB: 14, footB: 60, mouth: 'yell', ease: 'step' },
      { t: 0.2 },
    ] },
  };

  // Сетка Саняры: передняя рука держит бластер (в игре её ведёт прицел), жест — задней рукой, ногами и корпусом.
  const GRID = {
    // Классика: присела, задняя рука назад — толчок, рука вверх, ноги поджаты.
    grid_a: { fade: 0.01, keys: [
      { t: 0, hipsY: 2, torsoX: 0, torsoY: 0, thighF: -40, shinF: 60, footF: 0, thighB: 20, shinB: 50, footB: 0, armF: -60, foreF: -40, armB: 50, foreB: -20, eyes: 'happy', mouth: 'grin', ease: 'step' },
      { t: 0.05, hipsY: -1, thighF: -55, shinF: 80, footF: 10, thighB: -15, shinB: 75, footB: 20, armB: -165, foreB: -10, ease: 'out' },
      { t: 0.3 },
    ] },
    // Топот: колено вверх — топнула — взлёт с рукой вверх.
    grid_b: { fade: 0.01, keys: [
      { t: 0, hipsY: -1, torsoX: 0, torsoY: 0, thighF: -92, shinF: 92, footF: 0, thighB: 6, shinB: 4, footB: 0, armF: -60, foreF: -40, armB: -120, foreB: -20, eyes: 'happy', mouth: 'grin', ease: 'step' },
      { t: 0.05, hipsY: 3, thighF: -30, shinF: 46, thighB: 26, shinB: 40, armB: 40, foreB: -10, mouth: 'yell', ease: 'step' },
      { t: 0.12, hipsY: -1, thighF: -50, shinF: 72, thighB: -12, shinB: 74, armB: -175, foreB: -8, mouth: 'grin', ease: 'out' },
      { t: 0.3 },
    ] },
    // Взмах: задняя рука снизу-спереди уходит вверх-назад, ноги врозь, будто вытягивает сетку из пола.
    grid_c: { fade: 0.01, keys: [
      { t: 0, hipsY: 2, torsoX: 0, torsoY: 0, thighF: -40, shinF: 56, footF: 0, thighB: 22, shinB: 40, footB: 0, armF: -60, foreF: -40, armB: 20, foreB: -60, eyes: 'happy', mouth: 'grin', ease: 'step' },
      { t: 0.05, hipsY: 0, armB: -90, foreB: -40, ease: 'out' },
      { t: 0.12, hipsY: -1, armB: -200, foreB: -10, thighF: -60, shinF: 50, thighB: 30, shinB: 60, mouth: 'yell', ease: 'out' },
      { t: 0.3 },
    ] },
  };

  // ——— Характер героев: свои прыжок, падение, приземления и урон поверх общих ———
  const STRETCH = { hipsY: -2, torsoX: 0, torsoY: -1, torso: 4, head: -4, thighF: 6, shinF: 4, footF: 40, thighB: 18, shinB: 8, footB: 45 };
  const LAND_IDLE = { hipsY: 0, torsoX: 0, torsoY: 0, torso: 3, head: 0, ...LEGS_IDLE, armF: -30, foreF: -50, armB: 12, foreB: -15 };
  // Бег на основе общего, с правкой каждого ключа: mod(k) возвращает поля поверх.
  const runWith = (mod) => ({ loop: true, keys: base.run.keys.map((k) => ({ ...k, ...mod(k) })) });
  const CHARACTER = {
    // Геннадич — энергичный: кулак вверх на толчке, в падении паникует и машет рукой мельницей, жёстко — «супергеройски».
    gennadich: {
      // Бег: машет свободной рукой шире, корпус вперёд.
      run: runWith((k) => (k.armB === undefined ? {} : { armB: Math.round(k.armB * 1.5), torso: 11 })),
      // Победа: прыгает и вскидывает оба кулака, орёт.
      win: { loop: true, keys: [
        { t: 0, hipsY: 2, torsoX: 0, torsoY: 0, torso: 4, head: 0, thighF: -35, shinF: 55, footF: 0, thighB: -10, shinB: 50, footB: 0, armF: -20, foreF: -100, armB: 25, foreB: -110, eyes: 'happy', mouth: 'grin', noGun: 1, ease: 'step' },
        { t: 0.14, hipsY: -5, torso: 0, head: -6, thighF: -20, shinF: 35, footF: 20, thighB: 10, shinB: 35, footB: 25, armF: -140, foreF: -15, armB: 140, foreB: 15, mouth: 'yell', ease: 'step' },
        { t: 0.34, hipsY: -3, armF: -135, foreF: -25, armB: 135, foreB: 25, ease: 'step' },
        { t: 0.46, hipsY: 2, torso: 4, head: 0, thighF: -35, shinF: 55, footF: 0, thighB: -10, shinB: 50, footB: 0, armF: -20, foreF: -100, armB: 25, foreB: -110, mouth: 'grin', ease: 'step' },
        { t: 0.7 },
      ] },
      jump: { fade: 0.02, keys: [
        { t: 0, ...STRETCH, armB: -180, foreB: 0, mouth: 'yell', eyes: 'happy', ease: 'step' },
        { t: 0.07, hipsY: 0, torsoY: 0, thighF: -75, shinF: 100, footF: 20, thighB: -25, shinB: 95, footB: 30, armB: -175, foreB: -5, mouth: 'grin', eyes: 'open', ease: 'out' },
        { t: 0.32, thighF: -55, shinF: 75, thighB: -5, shinB: 65, armB: -160, foreB: -20 },
      ] },
      fall: { loop: true, fade: 0.1, keys: [
        { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, torso: 2, head: 4, thighF: -30, shinF: 40, footF: 20, thighB: 20, shinB: 50, footB: 30, armB: -170, foreB: -10, mouth: 'o', eyes: 'wide', ease: 'step' },
        { t: 0.06, thighF: -10, shinF: 60, thighB: 0, shinB: 30, armB: -100, foreB: -20, ease: 'step' },
        { t: 0.12, thighF: -30, shinF: 40, thighB: 20, shinB: 50, armB: -20, foreB: -10, ease: 'step' },
        { t: 0.18, thighF: -10, shinF: 60, thighB: 0, shinB: 30, armB: 60, foreB: -20, ease: 'step' },
        { t: 0.24 },
      ] },
      land_hard: { fade: 0.01, keys: [
        { t: 0, hipsY: 6, torsoX: 2, torsoY: 1, torso: 10, head: 4, thighF: -60, shinF: 120, footF: 0, thighB: 10, shinB: 80, footB: 10, armF: -15, foreF: -5, armB: 50, foreB: -40, mouth: 'grin', eyes: 'angry', ease: 'step' },
        { t: 0.16, hipsY: 5, ease: 'out' },
        { t: 0.26, hipsY: 1, thighF: -30, shinF: 50, thighB: -5, shinB: 25, footB: 0, armF: -60, foreF: -40, armB: -170, foreB: 0, mouth: 'yell', eyes: 'happy', ease: 'step' },
        { t: 0.34, ...LAND_IDLE, mouth: 'grin', eyes: 'open' },
      ] },
      // Урон: сбит с ног — ноги подлетают, глаза-крестики, руки болтаются позади.
      hurt: { fade: 0.01, keys: [
        { t: 0, hipsY: -1, torsoX: -3, torsoY: 0, armF: 60, foreF: -30, armB: 85, foreB: 0, thighF: -80, shinF: 20, footF: -20, thighB: -40, shinB: 30, footB: 0, eyes: 'x', mouth: 'yell', ease: 'step' },
        { t: 0.08, armF: 30, foreF: -60, armB: 55, foreB: -30, thighF: -55, shinF: 45, ease: 'step' },
        { t: 0.16, armF: 60, foreF: -30, armB: 85, foreB: 0, thighF: -75, shinF: 25, ease: 'step' },
        { t: 0.24, eyes: 'hurt', armF: 30, foreF: -60, armB: 55, foreB: -30, ease: 'smooth' },
        { t: 0.4, hipsY: 0, torsoX: 0, torsoY: 0, armF: -60, foreF: -40, armB: 20, foreB: -30, ...LEGS_IDLE, mouth: 'sad' },
      ] },
    },
    // Саняра — дизайнер, всё красиво: лёгкий прыжок с поджатым коленом, в падении спокоен и держит баланс, приземляется мягко на носки.
    sanyara: {
      // Победа: рука на поясе, другой машет над головой, покачивает головой.
      win: { loop: true, keys: [
        { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, torso: 0, head: -6, thighF: -18, shinF: 6, footF: 0, thighB: 16, shinB: 6, footB: 0, armB: 40, foreB: -115, armF: -100, foreF: -45, eyes: 'happy', mouth: 'grin', noGun: 1, ease: 'step' },
        { t: 0.25, head: 4, armF: -105, foreF: -10, ease: 'step' },
        { t: 0.5, head: -6, armF: -100, foreF: -45, ease: 'step' },
        { t: 0.75, head: 4, armF: -105, foreF: -10, ease: 'step' },
        { t: 1.0 },
      ] },
      jump: { fade: 0.02, keys: [
        { t: 0, ...STRETCH, armB: -150, foreB: -10, mouth: 'smile', eyes: 'open', ease: 'step' },
        { t: 0.07, hipsY: 0, torsoY: 0, thighF: -60, shinF: 62, footF: 10, thighB: 14, shinB: 36, footB: 35, armB: -115, foreB: -15, mouth: 'smile', eyes: 'happy', ease: 'out' },
        { t: 0.32, thighF: -44, shinF: 50, footF: 10, thighB: 8, shinB: 30, footB: 30, armB: -105, foreB: -25 },
      ] },
      fall: { loop: true, fade: 0.12, keys: [
        { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, torso: 2, head: 0, thighF: -12, shinF: 18, footF: 40, thighB: 4, shinB: 22, footB: 45, armB: -95, foreB: -20, mouth: 'smile', eyes: 'open' },
        { t: 0.4, thighF: -16, shinF: 24, thighB: 2, shinB: 26, armB: -105, foreB: -30 },
        { t: 0.8, thighF: -12, shinF: 18, thighB: 4, shinB: 22, armB: -95, foreB: -20 },
      ] },
      land: { fade: 0.02, keys: [
        { t: 0, hipsY: 2, torsoX: 0, torsoY: 0, torso: 3, head: 0, thighF: -45, shinF: 70, footF: 15, thighB: 0, shinB: 30, footB: 30, armB: -95, foreB: -10, mouth: 'smile', eyes: 'happy', ease: 'step' },
        { t: 0.08, hipsY: 1, thighF: -25, shinF: 40, footF: 0, footB: 0, ease: 'out' },
        { t: 0.18, ...LAND_IDLE, eyes: 'open' },
      ] },
      land_hard: { fade: 0.01, keys: [
        { t: 0, hipsY: 5, torsoX: 0, torsoY: 1, thighF: -55, shinF: 110, footF: 0, thighB: -35, shinB: 100, footB: 0, armF: -30, foreF: -10, armB: -120, foreB: -5, mouth: 'smile', eyes: 'happy', ease: 'step' },
        { t: 0.14, hipsY: 4, armF: -34, armB: -130, ease: 'out' },
        { t: 0.24, hipsY: 1, torsoY: 0, thighF: -25, shinF: 40, thighB: -10, shinB: 30, armB: -60, foreB: -20 },
        { t: 0.32, ...LAND_IDLE, eyes: 'open' },
      ] },
      // Урон: сжимается — руки прижаты к груди, колени внутрь, вздрагивает.
      hurt: { fade: 0.01, keys: [
        { t: 0, hipsY: 2, torsoX: -2, torsoY: 0, armF: -20, foreF: -85, armB: -10, foreB: -95, thighF: -30, shinF: 55, footF: 0, thighB: 10, shinB: 50, footB: 10, eyes: 'hurt', mouth: 'o', ease: 'step' },
        { t: 0.08, torsoX: -1, ease: 'step' },
        { t: 0.16, torsoX: -2, ease: 'step' },
        { t: 0.24, torsoX: -1, ease: 'smooth' },
        { t: 0.4, hipsY: 0, torsoX: 0, armF: -60, foreF: -40, armB: 20, foreB: -30, ...LEGS_IDLE, mouth: 'flat', eyes: 'open' },
      ] },
    },
    // Юрич — самурай: компактная ниндзя-группировка, на двойном прыжке — сальто вперёд, приземление на колено.
    yurich: {
      // Победа: выхватывает катану, крутит её в руке два оборота — щелчок, в ножны, довольная ухмылка.
      win: (() => {
        const HILT = { armF: 34, foreF: -107, grip: 90, armB: 5, foreB: -75, saya: 5, sayaX: 1, sayaY: 0, blade: '', sheath: '/hero/saya' };
        const spin = [];
        for (let i = 1; i <= 16; i++) spin.push({ t: 0.4 + i * 0.05, grip: 90 + i * 45, ease: 'step' });
        return { loop: true, keys: [
          { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, torso: 3, head: 0, thighF: -18, shinF: 6, footF: 0, thighB: 16, shinB: 6, footB: 0, ...HILT, eyes: 'open', mouth: 'smirk', noGun: 1, ease: 'step' },
          { t: 0.3, armF: -60, foreF: -30, grip: 90, armB: 12, foreB: -15, blade: '/hero/katana', sheath: '/hero/sayaE', saya: 15, sayaX: -2, eyes: 'wide', mouth: 'grin', ease: 'step' },
          { t: 0.4, ease: 'step' },
          ...spin,
          { t: 1.35, ...HILT, eyes: 'happy', mouth: 'grin', ev: 'sheathe', ease: 'step' },
          { t: 1.9, eyes: 'open', mouth: 'smirk', ease: 'step' },
          { t: 2.6 },
        ] };
      })(),
      jump: { fade: 0.02, keys: [
        { t: 0, ...STRETCH, armB: -60, foreB: -40, mouth: 'smirk', eyes: 'open', ease: 'step' },
        { t: 0.07, hipsY: 0, torsoY: 0, thighF: -100, shinF: 140, footF: 30, thighB: -70, shinB: 140, footB: 30, armB: -40, foreB: -90, eyes: 'angry', ease: 'out' },
        { t: 0.32, thighF: -75, shinF: 110, thighB: -40, shinB: 110, armB: -30, foreB: -70 },
      ] },
      fall: { loop: true, fade: 0.1, keys: [
        { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, torso: 2, head: 0, thighF: -70, shinF: 90, footF: 20, thighB: 10, shinB: 15, footB: 40, armB: 45, foreB: -20, mouth: 'smirk', eyes: 'open' },
        { t: 0.3, armB: 55, foreB: -30, thighF: -66, shinF: 86 },
        { t: 0.6, armB: 45, foreB: -20, thighF: -70, shinF: 90 },
      ] },
      land: { fade: 0.02, keys: [
        { t: 0, hipsY: 4, torsoX: 1, torsoY: 0, torso: 3, head: 0, thighF: -60, shinF: 105, footF: 0, thighB: 10, shinB: 70, footB: 10, armB: 30, foreB: -20, mouth: 'smirk', eyes: 'angry', ease: 'step' },
        { t: 0.1, hipsY: 3, ease: 'out' },
        { t: 0.2, ...LAND_IDLE, mouth: 'smirk', eyes: 'open' },
      ] },
      land_hard: { fade: 0.01, keys: [
        { t: 0, hipsY: 6, torsoX: 2, torsoY: 1, thighF: -60, shinF: 120, footF: 0, thighB: 10, shinB: 82, footB: 10, armF: -20, foreF: -10, armB: 60, foreB: -30, mouth: 'flat', eyes: 'angry', ease: 'step' },
        { t: 0.18, hipsY: 6, ease: 'step' },
        { t: 0.24, hipsY: 2, torsoX: 1, thighF: -40, shinF: 70, thighB: -10, shinB: 40, footB: 0, armB: 30, foreB: -20, mouth: 'smirk', eyes: 'open', ease: 'out' },
        { t: 0.32, ...LAND_IDLE, mouth: 'smirk' },
      ] },
      // Урон: отшатнулся на шаг назад — передняя рука прикрывает грудь, задняя отведена для равновесия, взгляд злой.
      hurt: { fade: 0.01, keys: [
        { t: 0, hipsY: 1, torsoX: -3, torsoY: 0, armF: -20, foreF: -80, armB: 50, foreB: -20, thighF: -30, shinF: 50, footF: 0, thighB: 35, shinB: 20, footB: 20, eyes: 'hurt', mouth: 'o', ease: 'step' },
        { t: 0.12, torsoX: -2, armB: 60, foreB: -10, thighB: 40, shinB: 25, ease: 'step' },
        { t: 0.24, torsoX: -1, armB: 45, foreB: -25, eyes: 'angry', ease: 'smooth' },
        { t: 0.4, hipsY: 0, torsoX: 0, armF: -60, foreF: -40, armB: 20, foreB: -30, ...LEGS_IDLE, mouth: 'flat', eyes: 'angry' },
      ] },
      jump2: null, // сальто — ниже
    },
  };
  // Сальто вперёд на двойном прыжке Юрича: всё тело поворачивается кадрами по 90° (нарисованный торс иначе не умеет)
  // вокруг центра тела; корень сдвигается так, чтобы центр оставался на месте. Стопы абсолютные — доворачиваем и их.
  // Двойной прыжок Юрича — «шаг по воздуху» без переворота: толчок ногой назад, затем ниндзя-группировка.
  CHARACTER.yurich.jump2 = { fade: 0.01, keys: [
    { t: 0, hipsY: -1, torsoX: 0, torsoY: 0, torso: 6, head: -4, thighF: -50, shinF: 20, footF: 0, thighB: 30, shinB: 40, footB: 30, armF: -20, foreF: -40, armB: 40, foreB: -30, eyes: 'open', mouth: 'smirk', ease: 'step' },
    { t: 0.08, hipsY: 0, thighF: -95, shinF: 130, footF: 10, thighB: -70, shinB: 120, footB: 20, armF: -50, foreF: -70, armB: -30, foreB: -80, ease: 'out' },
    { t: 0.3, torso: 4, thighF: -60, shinF: 80, footF: 20, thighB: -20, shinB: 60, footB: 30, armF: -30, foreF: -50, armB: 10, foreB: -30 },
  ] };

  const special = {
    gennadich: {
      ...DASH,
      dash: DASH.dash_a,
      // Залипание: отладка с резиновой уточкой — подбрасывает и ловит её, потом подносит к лицу и «объясняет код»,
      // догадался — подпрыгивает с кулаком. Уточка в руке — слот toyH, в полёте — toy на кости prop (propX / propY).
      fidget: {
        loop: true, rate: 1 / 60, fade: 0.25,
        keys: [
          { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, ...LEGS_IDLE, torso: 3, head: 0, armF: -20, foreF: -80, armB: 12, foreB: -15, toyH: '/hero/duck', toy: '', propX: 0, propY: 0, eyes: 'open', mouth: 'smile' },
          { t: 0.5, armF: -5, foreF: -60, ease: 'out' },
          { t: 0.62, armF: -70, foreF: -80, toyH: '', toy: '/hero/duck', propX: 8, propY: -13, eyes: 'wide', mouth: 'o', ease: 'out' },
          { t: 0.92, armF: -55, foreF: -80, propX: 9, propY: -36, ease: 'in' },
          { t: 1.22, armF: -40, foreF: -80, propX: 10, propY: -7, toyH: '/hero/duck', toy: '', eyes: 'happy', mouth: 'grin' },
          { t: 1.5, armF: -70, foreF: -70, eyes: 'open', mouth: 'talk', ease: 'step' },
          { t: 1.62, mouth: 'smile', ease: 'step' },
          { t: 1.74, mouth: 'talk', ease: 'step' },
          { t: 1.86, mouth: 'o', ease: 'step' },
          { t: 1.98, mouth: 'talk', ease: 'step' },
          { t: 2.1, mouth: 'smile', ease: 'step' },
          { t: 2.22, mouth: 'talk', ease: 'step' },
          { t: 2.34, mouth: 'flat', ease: 'step' },
          { t: 2.42, ease: 'smooth' },
          { t: 2.62, hipsY: -2, armB: 140, foreB: 20, eyes: 'happy', mouth: 'yell', ease: 'in' },
          { t: 2.74, hipsY: 0, ease: 'out' },
          { t: 2.86, hipsY: -2, ease: 'in' },
          { t: 2.98, hipsY: 0 },
          { t: 3.4, armB: 12, foreB: -15, armF: -20, foreF: -80, eyes: 'open', mouth: 'smile' },
          { t: 3.6 },
        ],
      },
    },
    sanyara: {
      ...GRID,
      grid: GRID.grid_a,
      // Залипание: кофе в передней руке у груди — неспешный глоток (глаза блаженно закрыты) — притоптывает ногой.
      fidget: {
        loop: true, rate: 1 / 30, fade: 0.25,
        keys: [
          { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, ...LEGS_IDLE, torso: 2, head: 0, armF: 10, foreF: -102, handF: 0, armB: 12, foreB: -15, noGun: 1, mugF: '/hero/mugH', eyes: 'open', mouth: 'smile' },
          { t: .45, ease: 'in' },
          { t: .78, armF: -12, foreF: -128, handF: 31, head: 5, mouth: 'flat', ease: 'out' },
          { t: 1.06, armF: -26, foreF: -146, handF: 39, head: 10, eyes: 'happy' },
          { t: 1.48, armF: -30, foreF: -146, handF: 36, head: 6 },
          { t: 1.66, ease: 'in' },
          { t: 1.9, armF: -12, foreF: -128, handF: 31, head: 5, ease: 'out' },
          { t: 2.22, armF: 10, foreF: -102, handF: 0, head: 0, mouth: 'smile' },
          { t: 2.3, eyes: 'open', ease: 'out' },
          { t: 2.42, thighF: -14, shinF: 4, footF: -15, ease: 'in' },
          { t: 2.54, ...LEGS_IDLE, ease: 'out' },
          { t: 2.66, thighF: -14, shinF: 4, footF: -15, ease: 'in' },
          { t: 2.78, ...LEGS_IDLE },
          { t: 3.6 },
        ],
      },
    },
    yurich: {
      strum: STRUM('/suno/guitar_r'),
      ...SLASH,
      // Залипание: рука на рукояти — достаёт катану и разглядывает клинок у лица, протирает его — щелчок, в ножны.
      fidget: {
        loop: true, rate: 1 / 30, fade: 0.25,
        keys: [
          { t: 0, hipsY: 0, torsoX: 0, torsoY: 0, ...LEGS_IDLE, torso: 3, head: 0, armF: 34, foreF: -107, grip: 90, armB: 5, foreB: -75, saya: 5, sayaX: 1, sayaY: 0, blade: '', sheath: '/hero/saya', eyes: 'open', mouth: 'smirk' },
          { t: 0.3, ease: 'step' },
          { t: 0.34, armF: -40, foreF: -80, grip: 100, armB: -10, foreB: -90, saya: 15, sayaX: -2, blade: '/hero/katana', sheath: '/hero/sayaE', ease: 'out' },
          { t: 0.65, armF: -60, foreF: -72, armB: -40, foreB: -85 },
          { t: 1.05, armB: -60, foreB: -55 },
          { t: 1.45, armB: -40, foreB: -85 },
          { t: 1.85, armB: -60, foreB: -55, mouth: 'smile' },
          { t: 2.3, armB: -40, foreB: -85 },
          { t: 2.5, ease: 'in' },
          { t: 2.62, armF: 34, foreF: -107, grip: 90, armB: 5, foreB: -75, saya: 5, sayaX: 1, blade: '', sheath: '/hero/saya', mouth: 'smirk', ev: 'sheathe' },
          { t: 3.6 },
        ],
      },
    },
  };

  GS.HERO_CLIPS = {};
  Object.keys(special).forEach((hero) => {
    GS.HERO_CLIPS[hero] = GS.buildClips({ ...base, ...CHARACTER[hero], ...special[hero] });
  });
})();
