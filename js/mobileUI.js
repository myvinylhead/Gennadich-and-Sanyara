// Сенсорная панель использует те же пиксельные буквы, что и сцены Phaser.
if (GS.Touch) (() => {
  const full = document.getElementById('fullscreen');
  const hint = document.getElementById('screenHint');
  const root = document.documentElement;
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const icons = {
    shoot: 'M6 0h2v2h2v1h2v1h1v2h1v2h-1v2h-1v1h-2v1H8v2H6v-2H4v-1H2v-1H1V8H0V6h1V4h1V3h2V2h2z M4 4v2H3v2h1v2h2v1h2v-1h2V8h1V6h-1V4H8V3H6v1z M6 6h2v2H6z',
    jump: 'M6 0h2v2h2v2h2v2h2v2H9v4H5V8H0V6h2V4h2V2h2z M3 13h8v1H3z',
    special: 'M6 0h6v2h-2v2H8v1h5v2h-2v2H9v2H7v2H5v1H3v-2h1v-2h1V8H1V6h2V4h1V2h2z',
    super: 'M6 0h2v2h1v2h5v2h-1v1h-1v1h-2v2h1v3H9v-1H8v-1H6v1H5v1H3v-3h1V8H2V7H1V6H0V4h5V2h1z',
    pause: 'M2 1h4v12H2z M8 1h4v12H8z',
    ok: 'M0 6h2v2h2v2h1V8h2V6h2V4h2V2h3v3h-2v2h-2v2H8v2H6v2H4v-1H3v-1H2v-2H0z',
    up: 'M6 1h2v2h2v2h2v2h2v2H9v4H5V9H0V7h2V5h2V3h2z'
  };
  const rotations = { up:0, right:90, down:180, left:270 };
  function lettering(text) {
    const width = GS.Font.width(text);
    let path = '';
    GS.Font.draw({rect(x,y) { path += 'M'+x+' '+y+'h1v1h-1z'; }}, text, 0, 0, '#fff');
    return '<svg class="letters" aria-hidden="true" viewBox="0 0 '+width+' 7" width="'+width*2+'" height="14"><path fill="currentColor" d="'+path+'"/></svg>';
  }
  GS.styleControl = (el,id) => {
    if (['flight','stick'].includes(id)) return;
    if (id === 'next' && el.parentElement.classList.contains('Story')) return;
    const icon = id in rotations ? icons.up : icons[id];
    const label = el.textContent;
    el.innerHTML = icon ? '<svg aria-hidden="true" viewBox="0 0 14 14" class="symbol"><path fill="currentColor" fill-rule="evenodd" transform="rotate('+(rotations[id] || 0)+' 7 7)" d="'+icon+'"/></svg>' : '';
    if (!icon || ['shoot','jump','super','special','ok'].includes(id)) el.insertAdjacentHTML('beforeend', lettering(label));
  };
  document.getElementById('rotateHint').innerHTML = lettering('ПОВЕРНИ ТЕЛЕФОН ДЛЯ ИГРЫ');
  let timer;
  function help() {
    hint.textContent = /iPhone|iPad|iPod/.test(navigator.userAgent)
      ? 'В Safari нажми «Поделиться» → «На экран Домой». Включи «Открывать как веб-приложение» и запусти игру с иконки.'
      : 'Браузер не разрешил полный экран. Попробуй открыть игру в отдельной вкладке или с домашнего экрана.';
    hint.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { hint.hidden = true; }, 9000);
  }
  const active = () => document.fullscreenElement || document.webkitFullscreenElement;
  function sync() {
    full.hidden = !!standalone;
    full.setAttribute('aria-label',active() ? 'Выйти из полного экрана' : 'На весь экран');
    full.querySelector('path').setAttribute('d',active() ? 'M10 4v6H4m10-6v6h6M4 14h6v6m4 0v-6h6' : 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6');
  }
  for (const event of ['fullscreenchange','webkitfullscreenchange']) document.addEventListener(event,sync);
  for (const event of ['fullscreenerror','webkitfullscreenerror']) document.addEventListener(event,help);
  for (const event of ['pointerdown','keydown']) full.addEventListener(event,e=>e.stopPropagation());
  document.addEventListener('pointerdown', e => { if (!full.contains(e.target)) hint.hidden = true; },true);
  full.onclick = async () => {
    if (!hint.hidden) { hint.hidden = true; return; }
    try {
      if (active()) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else if (root.requestFullscreen || root.webkitRequestFullscreen)
        await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      else help();
    } catch { help(); }
  };
  sync();
})();
