// Точка входа. Внутреннее разрешение 640×360, целочисленное увеличение под окно — пиксели остаются квадратными.
(() => {
  const crispZoom = () => {
    const w = innerWidth, h = innerHeight;
    if (GS.Touch) {
      const host=document.getElementById('game');
      return Math.min((host.clientWidth || w)/GS.W,(host.clientHeight || h)/GS.H);
    }
    const fit = Math.min(w / GS.W, h / GS.H);
    if (!GS.Save.data.settings.crisp) return Math.max(0.5, fit);
    return fit >= 1 ? Math.floor(fit) : Math.max(0.5, fit);
  };
  // В прокручиваемом мире показываем больше карты вместо растяжения кадра.
  GS.applyZoom = () => {
    if (!GS.game) return;
    const scale = GS.game.scale, zoom = crispZoom();
    const level = GS.level;
    const wide = level instanceof GS.LevelScene && !level.isBoss;
    const arena = level instanceof GS.LevelScene && level.def.boss === 'max2';
    const available = GS.Touch ? document.getElementById('game').clientWidth : innerWidth;
    const fitWidth = Math.max(GS.W, 2 * Math.ceil(available / zoom / 2));
    const width = (arena || GS.creditsOpen) ? fitWidth : wide ? Math.min(level.worldW, fitWidth) : GS.W;
    if (scale.width !== width) scale.resize(width, GS.H);
    scale.setZoom(zoom);
    if (wide) level.bg.resize(width);
    if (arena) level.resizeArena(width);
  };

  GS.centerOverlay = scene => {
    const center = () => {
      const width = scene.scale.width;
      scene.cameras.main.setSize(width, GS.H).setScroll((GS.W - width) / 2, 0);
    };
    center();
    scene.scale.on('resize', center);
    scene.events.once('shutdown', () => scene.scale.off('resize', center));
  };

  const scenes = [
    GS.BootScene, GS.RigLabScene, GS.FxLabScene, GS.IntroScene, GS.TitleScene, GS.SelectScene, GS.StoryScene, GS.LevelScene,
    GS.ShmupScene, GS.RhythmScene, GS.HudScene, GS.PauseScene, GS.ResultsScene, GS.EndingScene,
  ].filter(Boolean);

  // Страховка: ошибка в одном кадре не должна останавливать игровой цикл.
  const origStep = Phaser.Game.prototype.step;
  let lastErr = 0;
  Phaser.Game.prototype.step = function step(time, delta) {
    try { origStep.call(this, time, delta); } catch (e) {
      if (time - lastErr > 2000) { lastErr = time; console.error(e); }
    }
  };

  GS.game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: GS.W,
    height: GS.H,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: GS.PAL.night0,
    scale: { mode: Phaser.Scale.NONE, zoom: crispZoom() },
    physics: { default: 'arcade', arcade: { gravity: { y: GS.TUNING.gravity }, debug: false, tileBias: 20, overlapBias: 8 } },
    input: { gamepad: true },
    audio: { noAudio: true },
    disableContextMenu: true,
    banner: false,
    scene: scenes,
  });

  // ?fps=1 — счётчик кадров в углу и сводка в консоль раз в 2 с (кадры, средний и худший интервал, рывки > 25 мс).
  if (GS.QUERY.fps) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;left:6px;bottom:6px;font:12px monospace;color:#b4ff5a;background:#0008;padding:2px 6px;z-index:9;pointer-events:none';
    document.body.appendChild(box);
    let last = performance.now(), acc = [], t0 = last;
    const tick = (now) => {
      acc.push(now - last); last = now;
      if (now - t0 >= 2000) {
        const n = acc.length, avg = acc.reduce((a, b) => a + b, 0) / n, worst = Math.max(...acc), jank = acc.filter((d) => d > 25).length;
        const scenes = GS.game ? GS.game.scene.getScenes(true).map((x) => x.scene.key).join(',') : '';
        box.textContent = `${Math.round(1000 / avg)} FPS  худший ${worst.toFixed(0)} мс  рывков ${jank}`;
        console.log(`[fps] ${scenes} fps=${(1000 / avg).toFixed(1)} avg=${avg.toFixed(1)} worst=${worst.toFixed(1)} jank=${jank} n=${n}`);
        acc = []; t0 = now;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ?autoplay=1 — отладочный автопилот для замеров производительности: бежит/летит и стреляет без остановки.
  if (GS.QUERY.autoplay) {
    setTimeout(() => GS.Synth && GS.Synth.unlock(), 300); // со звуком — замер честнее
    GS.bot = (i, inp, sc, p) => {
      const t = performance.now() / 1000 + i;
      if (sc.scene.key === 'Shmup') return { ...inp, shootHeld: true, left: Math.sin(t) > 0.4, right: Math.sin(t) < -0.4, special: Math.random() < 0.01 };
      return { ...inp, right: true, shootHeld: true, up: Math.sin(t * 0.7) > 0.6, jump: Math.random() < 0.04, jumpHeld: true, special: Math.random() < 0.01 };
    };
  }

  if (GS.Touch) {
    // Safari может восстановить приближённую вкладку. Вписываем весь интерфейс
    // в видимую часть страницы, сохраняя физический размер кнопок.
    const viewport = window.visualViewport;
    const host = document.getElementById('game');
    let frame;
    function fit() {
      if (viewport && viewport.width && viewport.height) {
        const { width, height, scale, offsetLeft, offsetTop } = viewport;
        Object.assign(document.body.style, {
          width: Math.round(width * scale) + 'px', height: Math.round(height * scale) + 'px',
          transform: 'translate(' + offsetLeft + 'px,' + offsetTop + 'px) scale(' + 1/scale + ')'
        });
      }
      GS.applyZoom();
      GS.game.scale.updateBounds();
    }
    function scheduleFit() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    }
    viewport?.addEventListener('resize', scheduleFit);
    viewport?.addEventListener('scroll', scheduleFit);
    for (const event of ['resize','pageshow','orientationchange','webkitfullscreenchange'])
      window.addEventListener(event, scheduleFit);
    document.addEventListener('visibilitychange', scheduleFit);
    new ResizeObserver(() => { GS.Touch.resize(); scheduleFit(); }).observe(host);
    scheduleFit();
    for (const event of ['gesturestart','gesturechange','dblclick'])
      document.addEventListener(event, e => e.preventDefault(), { passive:false });
    document.addEventListener('touchend', e => {
      if (e.target.closest('#pad') && e.cancelable) e.preventDefault();
      if (e.target.closest('#fullscreen,#sound')) return;
      GS.Synth.unlock();
      GS.Music.prepareMenu();
    }, { capture:true, passive:false });
    window.addEventListener('pointerup', e => { if (!e.target.closest('#fullscreen,#sound')) GS.Synth.unlock(); }, true);
  } else window.addEventListener('resize', GS.applyZoom);
  document.addEventListener('fullscreenchange', () => setTimeout(GS.applyZoom, 50));
  // Звук разрешён только после жеста пользователя.
  const unlock = () => GS.Synth && GS.Synth.unlock();
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
})();
