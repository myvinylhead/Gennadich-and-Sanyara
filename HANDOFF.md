# Передача проекта другой нейросети

Документ для ИИ-ассистента, который продолжит работу над игрой «Геннадич и Саняра: Нейросетевые приключения».
Сначала прочитай этот файл, потом [TODO.md](TODO.md): там подробный статус каждой задачи (`[x]` — сделано, `[ ]` — нет).

---

## 1. Как работать с этим проектом

### С кем работаешь
- Пользователь (Саня) пишет по-русски, отвечай по-русски. Тексты в игре тоже на русском.
- Обычно он присылает скриншот и пишет коротко: «у Саняры странно держит оружие». Посмотри сам, найди причину, поправь и
  **покажи результат кадрами** (см. «Как проверять»). Не проси его проверять за тебя.
- Арт он делает в ChatGPT по промптам, которые ты ему пишешь (листы спрайтов на сетке). Нарезаешь и подключаешь ты.
- После каждой правки отмечай её в `TODO.md`. Если пользователю есть что проверить руками, добавь пункт в `ТЕСТ.html`.

### Жёсткие правила
- **Без сборки.** Phaser 3.90 лежит в `vendor/`, скрипты подключены обычными `<script>` в `index.html` по порядку.
  Никаких npm, бандлеров, модулей и TypeScript.
- **Игра должна открываться двойным щелчком по `index.html` (file://).** Поэтому все картинки встроены base64 в
  `js/data/images.js`, а не грузятся файлами (Chrome не пускает file://-картинки в WebGL). Видео и mp3 можно
  проигрывать через обычный `<video>`/`<audio>`, так уже сделан ролик `media/intro.mp4`.
- **Всё в пространстве имён `GS`.** Глобальных переменных не плодить.
- **Чужой код без спроса не запускать.** Например, node-скрипт библиотеки pixelfx: эффекты из неё мы пишем сами,
  подглядывая идею.
- Не копировать персонажей, музыку и графику чужих игр. Механики «в духе» можно, сами ассеты — нет.

### Запуск для разработки
Пиксель-арт и шрифт смотрятся правильно только в браузере. Удобнее всего свой локальный сервер, который
принимает снимки: `GS.snap(name)` в `js/core.js` отправляет POST на `/__snap?name=...`. Такой сервер
уже есть: `python3 tools/devserver.py . snaps 8765`, снимки сохраняются в `snaps/`.

Параметры адреса (`js/scenes/BootScene.js`, `js/main.js`):

| Параметр | Что делает |
|---|---|
| `?nointro=1` | сразу меню, без интро |
| `?lab=1` | стенд ригов и шоурум анимаций (`RigLabScene` + `RigLabMoves`) |
| `?level=N` | сразу этап N |
| `?cdn` `?suno` `?pizza` `?pizzaboss` `?church` `?churchboss` `?space` `?boss` | сразу нужный этап |
| `?duel=1` | сразу SUNO-дуэль |
| `&coop` | кооп |
| `&hero=…` `&hero2=…` | выбор героев (gennadich, sanyara, yurich) |
| `&nostory` | без комиксов |
| `&god` | бессмертие и отладка |
| `?autoplay=1` | автопилот для замеров |

Порядок этапов задан в `GS.STAGES` в `js/scenes/LevelScene.js`: посадочная → мегаполис → CDN → SUNO → пицца →
босс-пицца → церковь → босс-архиепископ → шмап → Опоссум-Макс.

### Как проверять
- Окно браузера в фоне притормаживает игру. Надёжнее остановить цикл (`GS.game.loop.sleep()`) и шагать вручную:
  `GS.game.step(t, 16.7)`, где `t += 16.7` каждый шаг. Делать снимки на нужных кадрах и склеивать их в лист
  (ImageMagick `magick … +append`).
- Твины Phaser идут по реальному времени. В сценах с твинами (интро, титул) шагай по `performance.now()`
  с настоящими паузами около 16 мс.
- Анимации героев проверяй в шоуруме `?lab=1`: разделы листаются ←/→ (атаки, бластеры, бег, прыжок, «С высоты»,
  урон, залипание, победа, смерть).
- Консоль браузера должна быть без ошибок.
- Звук ты не слышишь. Музыку и звуки оценивает пользователь, так ему и говори.

---

## 2. Карта кода

| Папка / файл | Что там |
|---|---|
| `js/core.js` | `GS`, `GS.QUERY`, `GS.snap` |
| `js/tuning.js` | все числа баланса: скорости, урон, HP, параметры героев (`GS.TUNING`) |
| `js/save.js` | сохранение в localStorage, настройки, миграции |
| `js/input.js` | клавиатура и геймпады, раскладки соло и коопа |
| `js/art/*.js` | процедурный пиксель-арт: герои по деталям, враги, тайлы, фоны, предметы, пиксельный шрифт |
| `js/data/images.js` | **сгенерирован**, руками не править; собирает `tools/build_assets.py` |
| `js/data/lines.js` | все реплики, комиксы (`stories`), таблички, пулы стикеров |
| `js/rig/Skeleton.js` | скелет: кости, IK, клипы, swap-слоты, `spinRig` |
| `js/rig/rigs.js`, `enemyRigs.js` | строение ригов героев и врагов |
| `js/rig/clips.js` | анимации героев: общие (`base`) + переопределения по героям (`CHARACTER.*`) |
| `js/rig/moves.js` | варианты атак, которые выбирают в шоуруме (`GS.MOVES`) |
| `js/entities/` | `Player`, враги, боссы (`Opossum`, `Pizza`, `Church`), мех, пули, предметы, `Race` (CDN), `Rhythm` (SUNO) |
| `js/level/*.js` | уровни в ASCII-кусках; парсер `parse.js` и символы объектов `GS.ENTITY_CHARS` |
| `js/scenes/` | Boot, Intro, Title, Select, Story (комиксы), Level, Shmup, Rhythm (дуэль), Hud, Pause, Results, Ending, RigLab |
| `js/audio/synth.js` | звуковые эффекты синтезом |
| `js/audio/music.js` | чиптюн-треки в стиле NES: 2 пульса + треугольник + шум, записаны текстом по шагам |
| `js/fx/` | эффекты, стикеры-реплики, пузыри |
| `tools/build_assets.py` | нарезка листов и кадров (из `art_refs/`, `image N.png`) в `images.js`; нужен ImageMagick |
| `tools/*` | раскладка листов, сетки, стикеры |

### Риг героев: что важно знать
- **Углы.** 0 — конечность вниз, отрицательный угол — вперёд/вверх. Направление: `(-sin θ, cos θ)`.
  У «пиксельных» героев поворот корпуса и головы округляется до 90°, а масштаб игнорируется.
- **Ключи клипа:**
  - `{ t, …углы костей, hipsY, torsoX/Y, eyes, mouth, ease }`;
  - `ease`: `'step'` / `'out'` / `'in'` / `'smooth'` / `'linear'`;
  - значения тянутся до следующего ключа;
  - `ev` шлёт событие (`'hit'`, `'sheathe'`, `'step'`);
  - строковые ключи переключают swap-слоты, `''` — скрыть.
- **Поля клипа:** `loop`, `fade`, `rate`. `rate` — частота пересчёта позы, по умолчанию 1/15 с (пиксельная
  «ступенчатость»); у плавных залипаний 1/30–1/60. Флаг позы `noGun: 1` прячет бластер.
- **`GS.spinRig(rig, deg)` / `GS.unspinRig`** — поворот всего тела (кувырки при смерти).
- **`Player.lowGun`** — бластер опущен в руке (жёсткое приземление, двойной прыжок Юрича).
  Если клип поднимает переднюю руку, а бластер при этом опущен, ствол «выгибается». Держи `armF` около −20…−35.

---

## 3. Задачи — что делать и как

Порядок примерный: сверху вниз от простого к сложному. Перед большой задачей коротко опиши пользователю план
и спроси, нравится ли. Особенно если нужен арт.

### A. Хвосты, на 10–60 минут каждый

1. **Колки гитар (SUNO).** Над грифом торчат лишние пиксели. Перерисовать колки вплотную к грифу. Гитары нарезаны
   с листа в `tools/build_assets.py` (`suno/guitar_g`, `suno/guitar_r`): либо подчистить пиксели после нарезки,
   либо поправить рамку кадра. Проверка: снимок дуэли `?duel=1`.
2. **Куски пиццы-босса.** Сейчас это плоские клинья, нарисованные кодом (`js/entities/Pizza.js`). Сделать текстуру
   пиццы: корка, сыр, пепперони. Сначала процедурно, а если пользователь даст лист — нарезать в `build_assets.py`.
3. **Кресты и логотипы OpenAI на листах церкви.** Это решение пользователя: спроси, оставлять ли. Если убирать,
   закрасить на нарезанных листах (`build_assets.py`) или попросить перегенерировать.
4. **Выстрел отдельно для каждого героя.** Сейчас вариант выстрела общий (`GS.MOVES.shot`, `hero: 'all'`). Если
   пользователь захочет, сделать выбор для каждого героя: `moves2.shot` → `{ gennadich, sanyara, yurich }`
   и вкладка в шоуруме.

### B. Музыка
Промпты Suno для всех треков, имена файлов и порядок подключения — в разделе 5 в конце документа.

1. **Главная тема из mp3.** Пользователь делает 8-битный кавер «Геннадич и Саняра» в Suno (без вокала) и пришлёт mp3.
   Как подключить:
   - положить в `media/theme.mp3`;
   - в `js/audio/music.js` трек `theme` играть через `new Audio('media/theme.mp3')` с `loop = true`
     вместо синтеза; учитывать mute, громкость из настроек и паузу;
   - синтезированную тему оставить запасной, если файл не загрузился (`onerror`);
   - **не встраивать mp3 в images.js** — `<audio>` с file:// работает и так.
2. **Плохие и «суперускоренные» треки.** Пользователь прослушает и скажет какие. Пересобирать их в `music.js`:
   понизить BPM, упростить партии. Формат партий — строки шагов по 16 на такт, см. существующие треки.

### C. Анимации

1. **Все монстры в шоуруме.** В `RigLabMoves.js` уже есть разделы «только просмотр» для героев (`buildShow`).
   Нужен раздел (или несколько), где каждый враг из `enemyRigs.js` и `js/art/enemies.js` проигрывает все свои
   состояния: idle, ход, атака, урон, смерть. Подпись с именем врага, листание. Боссов — отдельно, по фазам.
2. **Простой редактор поз.** Внутри `?lab=1`, отдельная сцена:
   - на риге героя точки кистей и стоп тянутся мышью, руки и ноги считаются через IK, который уже есть в
     `Skeleton.js`;
   - таймлайн ключей с выбором изинга;
   - кнопка «экспорт» печатает клип в формате `clips.js` в консоль (или копирует в буфер), чтобы вставить в код.

   Сохранять в localStorage, а в файлы — только через вставку пользователем.

### D. Эффекты в духе pixelfx (https://github.com/patch-gg/pixelfx, MIT)
Их код не запускать без явного разрешения пользователя. Делать свои эффекты по мотивам: спрайт-анимации кодом
в `js/fx/fx.js` или запечённые в `images.js`. Кандидаты из TODO:
- щит;
- смерть врага: «пуф» и разлёт осколками;
- взрывы;
- искры попадания;
- удар об пол;
- телепорт при респауне и при входе в портал;
- ореол реликвий;
- глитч-переход и выключение CRT;
- след катаны.

Масштаб должен совпадать с героем (24×38 px).

### E. Уровни сложности (отложено пользователем, но расписать можно)
Выбор на старте: бессмертие (как сейчас) / обычный с продолжениями / хардкор. Множители урона и HP — в `GS.TUNING`
и в местах, где считается урон. «Больше врагов» — флаг в описании уровня, который добавляет спавны. Баланс
проверять прохождениями.

### F. Перестановка уровней (отложено)
После шмапа — «Попап-мегаполис». Это правка `GS.STAGES` и текстов переходов `stories` в `lines.js`, чтобы сюжет
сходился. Обсудить с пользователем новый порядок.

### G. Большие задачи (по частям, каждая начинается с плана и промптов на арт)

1. **Шмап заново** (`js/scenes/ShmupScene.js`):
   - враги — хрючевые монстры на звездолётах, которые взлетают с планет;
   - зона с обратной гравитацией;
   - новый босс, не похожий на Опоссума.

   Сначала промпты для ChatGPT на листы (корабли врагов, босс, фон), потом код.
2. **Финальный Опоссум** (`js/entities/Opossum.js`):
   - размером с экран, много фаз;
   - на лету перестраивает арену: двигает платформы, обрушивает пол, ставит стены.

   Опыт боссов пиццы и церкви — в `Pizza.js` и `Church.js`. При смерти бой начинается заново целиком,
   этот принцип уже принят.
3. **Вертикальный уровень «Башня опоссума»** перед финалом:
   - камера идёт вверх;
   - механика заражения промпт-инъекцией: в коопе заражённый игрок становится врагом, второй лечит его «вакциной»
     (подбор плюс выстрел);
   - в соло заражаются NPC — этот вариант согласовать с пользователем.
4. **Мото-уровень** (в духе гоночных уровней старых beat'em-up, но механики свои):
   - автоскролл и скорость;
   - прыжки и уклонения по таймингу;
   - предупреждающие стрелки перед препятствиями.

   Основа есть в `Race.js` (гонка по CDN).
5. **Кооп на 4 + новая героиня Марина:**
   - камера держит всех;
   - HUD на 4;
   - на клавиатуре только 2 игрока, остальные — геймпады;
   - Марине нужны риг, клипы и арт (промпты), а также способности, которые не дублируют остальных героев.
6. **Сетевой кооп.** Нужен сервер-посредник (WebSocket) и синхронизация ввода. Сначала выяснить у пользователя,
   что такое «Юричевский коллаб сервис». Это самая рискованная задача, оставить на конец.

### H. Что проверяет пользователь сам (не ИИ)
- Прослушать музыку.
- Ручные прохождения пиццы, церкви и боссов после усложнения.
- Настоящие геймпады.
- Кооп.

Твоя задача — сделать правки по его отзывам и подтвердить их кадрами.

---

## 4. Как писать промпты на арт для пользователя
- Лист на однотонном фоне, детали отдельно, с отступами, на ровной сетке. Пиксель-арт, ограниченная палитра,
  чёткие края, без сглаживания и теней-градиентов.
- Указывать размер героя в игре (24×38 px) и стиль: мультяшный sci-fi, как у героев в `art_refs/`.
- Для врагов — кадры состояний в ряд (idle, ход, атака, урон, смерть) одного размера.
- Просить без текста, логотипов и религиозных символов, если они не нужны: ChatGPT любит их дорисовывать.
- После получения листа: нарезка в `tools/build_assets.py`, пересборка `images.js`, проверка снимком.

---

## 5. Музыка из Suno: промпты и подключение

Пользователь делает треки в Suno по промптам ниже и кладёт их в `media/music/` под указанными именами. Задача ИИ —
подключить их вместо синтеза. **Механизм уже есть:** таблица `FILES` в `js/audio/music.js` (варианты трека, настройка
выбора, громкость). Тема меню подключена так (`theme_v2.mp3` / `theme_v1.mp3` / старый синтез, пункт «ТЕМА МЕНЮ»
в настройках). Новый трек = новая запись в `FILES`. Устройство:
- играть `<audio>` с `loop = true`, учитывать mute, громкость и паузу;
- при ошибке загрузки (`onerror`) оставлять синтез из `music.js` как запасной вариант;
- для ритм-механик (SUNO, дуэль) брать часы `GS.Music.clock()` от `audio.currentTime` с замеренными BPM
  и сдвигом первой доли.

Темп и тональность в промптах совпадают с текущими синтезированными треками.

### Общие настройки Suno
- Режим **Custom**, **Instrumental** включён, поле Lyrics пустое. Промпт вставлять в Style.
- **Exclude styles:**
  ```
  vocals, singing, choir, real guitars, orchestral, piano, modern EDM, dubstep, trap 808, lofi, ambient pads
  ```
- **Weirdness** 30–40%, **Style Influence** 75–85%.
- Делать 2–4 варианта и выбирать лучший.

### Главное меню — `theme.mp3`
Кавер на песню «Геннадич и Саняра» в режиме **Cover**: загрузить оригинал, включить Instrumental.
Audio Influence 65–75%, Style Influence 70–80%, Weirdness 20–30%.
```
8-bit NES chiptune punk rock instrumental cover, 178 BPM, E major, energetic and fun.
Authentic 2A03 sound: two pulse-wave channels (25% and 12.5% duty), triangle-wave bass with fast octave jumps, white-noise drums (punchy kick, snappy noise snare, tight hats).
The original vocal melody is played by a bright lead pulse wave with vibrato and short echo; second chorus adds a harmony line a third below.
Fast arpeggiated chords instead of pads, chord progression E - C#m - A - B.
Retro video game title-screen and boss-level energy, sci-fi space adventure vibe: short catchy intro jingle, big chorus, pulse-wave guitar-style solo, game over jingle outro.
Lo-fi 8-bit mix, no modern synths, no reverb wash.
```
Exclude styles для кавера:
```
vocals, singing, choir, orchestral, acoustic, real guitars, piano, ambient pads, trap 808
```

### Титул и комиксы — `title.mp3`
```
8-bit NES chiptune instrumental, 128 BPM, C major, title screen theme. Two pulse-wave leads (25% and 12.5% duty), triangle bass, noise drums. Hopeful sci-fi adventure mood: two friends setting off to explore neural-network planets. Memorable heroic lead melody with vibrato, fast arpeggiated chords, steady groove. Seamless loop, no fade-out.
```

### 1. Посадочная страница — `level1.mp3`
```
8-bit NES chiptune instrumental, 140 BPM, D major, first level platformer theme. Pulse-wave lead with vibrato, 12.5% pulse arpeggios, bouncy triangle bass, noise drums with a light rock beat. Bright, curious and optimistic: landing on a friendly alien planet, green hills, a sleeping monster, a secret cave. Catchy 8-bar melody repeating with variations. Seamless loop, no fade-out.
```

### 2. Попап-мегаполис — `level2.mp3`
```
8-bit NES chiptune instrumental, 152 BPM, B minor, neon cyber city platformer. Glitchy stuttering pulse-wave lead, syncopated pulse stabs, driving triangle bass in eighth notes, noise drums with snare fills. Mood: a megapolis full of pop-up window monsters, flickering glitch platforms, annoying notifications. Tense but fun, short glitch breaks with pitch drops. Seamless loop, no fade-out.
```

### 3. Гонка по CDN — `cdn.mp3`
```
8-bit NES chiptune instrumental, 150 BPM, E major, high-speed racing level. Racing lead melody on pulse wave with echo, octave-jumping triangle bass, fast 16th-note arpeggios, noise drums with double-time hi-hats. Rushing through data highways at full speed, boost pads and jumps. Half-time breakdown in the middle, then back to full speed. Seamless loop, no fade-out.
```

### 4. Студия SUNO, платформер — `suno.mp3`
Строгий темп обязателен: эквалайзеры, сабвуферы и лазеры уровня работают в такт.
```
8-bit NES chiptune instrumental, 132 BPM, G major, upbeat pop-rock. Strict steady tempo, strong beat on every quarter note. Pulse-wave lead like a guitar riff, pulse power-chord stabs, triangle bass, punchy noise kick and snare. Mood: concert stage, spotlights, crowd jumping, equalizer bars bouncing to the beat. Seamless loop, no fade-out.
```

### 5. Пицца-вселенная — `pizza.mp3`
```
8-bit NES chiptune instrumental, 168 BPM, A minor, fast Italian tarantella. Mandolin-like tremolo on pulse wave, oom-pah triangle bass, accordion-like pulse chords, tambourine-like noise hats. Comic and tasty mood: a giant spinning pizza planet, stretchy cheese bridges, pepperoni saws, pineapple heretics. Seamless loop, no fade-out.
```

### 6. Босс «Пицца 4 сыра апокалипсиса» — `pizzaBoss.mp3`
```
8-bit NES chiptune instrumental, 192 BPM, A minor, heavy fast tarantella boss battle. Frantic mandolin tremolo on pulse wave, aggressive triangle bass, pounding noise drums with double-time kicks, sudden stops and accelerations. Mood: fighting a giant spinning four-cheese pizza of the apocalypse, slices flying everywhere, absurd and epic. Seamless loop, no fade-out.
```

### 7. Церковь Святого Покока — `church.mp3`
```
8-bit NES chiptune instrumental, 132 BPM, D minor, baroque organ toccata played on pulse waves. Rapid 16th-note arpeggios, solemn chorale chords, deep triangle pedal bass, sparse noise percussion. Mood: a grand cathedral with stained glass windows, mysterious and slightly ironic, walls slowly closing in. Seamless loop, no fade-out.
```

### 8. Босс «Архиепископ системного промпта» — `churchBoss.mp3`
```
8-bit NES chiptune instrumental, 172 BPM, D minor, organ metal boss battle. Pulse-wave organ riffs and baroque runs, triangle bass in driving eighth notes, noise drums with double-kick blasts, dramatic pulse-wave chorale chords. Mood: duel with the Archbishop of the System Prompt, a giant scroll, glowing stone tablets, shouting ALWAYS and NEVER. Epic and over-the-top. Seamless loop, no fade-out.
```

### 9. Орбитальный шмап — `space.mp3`
```
8-bit NES chiptune instrumental, 160 BPM, A minor, space shoot'em up. Fast driving pulse-wave lead with echo, 16th-note arpeggio sequences, galloping triangle bass, fast steady noise drums. Mood: a spaceship flying through asteroid fields, enemy waves, stars rushing by, pure adrenaline. Seamless loop, no fade-out.
```

### 10. Босс Опоссум-Макс — `boss.mp3`
Этот же трек играет на боссе шмапа.
```
8-bit NES chiptune instrumental, 168 BPM, C minor, final boss battle. Menacing pulse-wave lead with chromatic runs, heavy triangle bass, relentless noise drums with fills, dramatic key change in the last section. Mood: the core of the neural network, a giant cyber opossum, the hardest fight of the game, dark but heroic. Seamless loop, no fade-out.
```

### 11. Итоги уровня — `ending.mp3`
```
8-bit NES chiptune instrumental, 120 BPM, C major, short victory and results theme. Cheerful fanfare on pulse waves, triangle bass, light noise drums. Mood: level complete, counting coins and score, proud and relaxed. Short seamless loop around 30 seconds, no fade-out.
```

### Гитар-дуэль — `duel.mp3`
Кавер на заглавную мелодию из клипа (режим **Cover**, как у `theme.mp3`). Для ритм-игры темп должен быть ровным,
а мелодия — чёткой.
```
8-bit NES chiptune instrumental cover, strictly steady 178 BPM, E major, no tempo changes, no rubato. Drums start on the very first beat, no silent intro. Clear single-note lead melody on a bright pulse wave, easy to follow note by note. Two pulse-wave channels, triangle bass, noise drums. Energetic sci-fi punk rock energy, big chorus, pulse-wave solo. Ends on a hard stop, no fade-out.
```

Что сделать ИИ, когда файл появится:
1. Замерить точный BPM и момент первой доли.
2. Привязать часы `RhythmScene` к `audio.currentTime`.
3. Построить нотную дорожку. Вокальная мелодия уже расписана нотами в треке `theme` в `music.js` (178 BPM,
   E – C#m – A – B). Если Suno сохранил темп и форму песни, её можно взять как `chart` со сдвигом на начало
   первой доли. Если нет — расписать мелодию заново по mp3.
4. Проверить синхрон: бот, который жмёт ровно в момент ноты, должен получать только PERFECT.

---

## 6. Арт для финального Опоссума-Макса

Лист `art_refs/opossum_max.png` (третья версия) нарезан в `tools/build_assets.py` (ключи `omax/*`, чистка маджента-каймы
`_dropMagenta`). Опорные точки голов — `GS.OPOSSUM_HEADS` в `js/entities/OpossumMax.js`, руки — `GS.OPOSSUM_HANDS`.
Если лист перегенерировать — перемерить глазницы (середина между ними — опора головы).

История: первая версия вышла «реалистичным» злым зверем. Вторая (со стикером как референсом) — мультяшная, но ChatGPT
скопировал со стикера позу в три четверти и хвост и нарисовал открытую пасть прямо на голове. Поэтому в промпте
ниже прямо сказано брать со стикера только лицо и цвета, а голову рисовать строго анфас, без хвоста и без нижней челюсти.

Промпт для ChatGPT (стикер «ОШИБКА ГЕНЕРАЦИИ» приложить):
```
Reference: the attached sticker. Take ONLY the face style, colors and crazy cartoon mood from it. IGNORE its pose, its body and its tail.

Pixel art sprite sheet on a flat magenta (#FF00FF) background. Crisp hard pixels, no anti-aliasing, no blur, chunky 16-bit cartoon style, thick dark outline, limited palette, no text, no logos.

Character: OPOSSUM-MAX, a giant crazy cartoon opossum, final boss. HEAD ONLY — no tail, no neck, no body, nothing behind the head.
STRICT FRONT VIEW: perfectly symmetrical, looking straight at the viewer, the snout points AT the viewer, so the big black nose sits in the middle of the face, both ears and both eye spots mirror each other.
Messy spiky dark-grey fur in tufts around the head, cream/beige face, round pink ears, a few green glitch pixels on the fur.
The head ENDS AT THE UPPER LIP: no lower jaw, no open mouth, no tongue drawn on the head (the mouth is a separate part).

Parts, with big spacing between them, all at the same scale (player hero is 24x38 px for reference):
1) head, front view, calm, with two EMPTY round cream eye spots (no eyes drawn) — about 150x105 px;
2) the same head, enraged: fur standing up, angry eyebrows above the eye spots, steam puffs at the sides, eye spots still empty;
3) the same head, knocked out: fur messed up, a bump on top, ears drooping, little stars around, eye spots still empty;
4) the lower jaw alone, FRONT VIEW, symmetrical U shape: wide-open mouth, red inside, tongue hanging down in the middle, small white teeth along the edge — about 70x40 px;
5) four round googly eyes that fit the eye spots: normal (white, tiny black pupil), crazy (white, tiny pupil, red veins), dead (white with black X), closed (eyelid line) — each about 22x22 px;
6) a giant cartoon opossum hand: pink skin, five long skinny fingers with small white claws, a tuft of grey fur at the wrist, fingers spread and pointing DOWN — about 60x50 px;
7) the same hand clenched into a fist;
8) one round furry dark-grey arm segment that can repeat in a chain — 16x16 px;
9) a small glowing green glitch crystal for the forehead, 3 pulse frames — 18x18 px each.
```
