(() => {
  const button = document.getElementById('sound');
  GS.syncSoundButton = () => {
    const muted = GS.Synth.muted;
    button.setAttribute('aria-pressed', String(!muted));
    button.title = muted ? 'Включить звук' : 'Выключить звук';
    const video = document.querySelector('video');
    if (video) video.muted = muted;
  };

  // У вступления свои обработчики на window. Не пропускаем ролик по нажатию на звук.
  button.addEventListener('pointerdown', event => event.stopPropagation());
  button.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  });
  button.addEventListener('click', event => {
    GS.Synth.setMuted(!GS.Synth.muted);
    if (!GS.Synth.muted) GS.Synth.unlock();
    if (event.detail) button.blur();
  });
  GS.syncSoundButton();
})();
