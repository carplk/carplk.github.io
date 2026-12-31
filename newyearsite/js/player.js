(() => {
  // Положите свои MP3 в папку music/ и укажите здесь пути и названия.
  // Уберите // перед каждой готовой записью. Примеры можно копировать.
  const tracks = [
    // { file: 'music/track-1.mp3', title: 'Зимний вечер' },
    // { file: 'music/track-2.mp3', title: 'Первый снег' },
  ];
  const byId = (id) => document.getElementById(id);
  const audio = document.querySelector('audio'),
    play = byId('listen'),
    state = byId('player-state');
  const sound = byId('sound'),
    menu = byId('volume-menu');
  let current = 0,
    hideTimer;
  function title() {
    byId('track').title = byId('track').textContent = tracks[current]?.title || 'Музыка';
    play.title = play.ariaLabel = (audio.paused ? 'Воспроизвести' : 'Пауза') + ' · ' + byId('track').title;
    play.querySelector('use').setAttribute('href', audio.paused ? '#play' : '#pause');
  }
  function tell(message) {
    clearTimeout(hideTimer);
    state.hidden = false;
    state.textContent = message;
    hideTimer = setTimeout(() => (state.hidden = true), 4800);
  }
  function volume() {
    audio.volume = Number(byId('volume-range').value) / 100;
  }
  byId('volume-range').oninput = volume;
  volume();
  title();
  function menuOpen(show) {
    sound.hidden = !show;
    menu.setAttribute('aria-expanded', show);
    if (show) state.hidden = true;
  }
  menu.onclick = () => menuOpen(sound.hidden);
  document.addEventListener('click', (e) => {
    if (!sound.contains(e.target) && !menu.contains(e.target)) menuOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') menuOpen(false);
  });
  async function start() {
    if (!tracks.length) return tell('В плеере пока нет композиций.');
    const track = tracks[current];
    state.hidden = true;
    if (!audio.hasAttribute('src') || audio.error) audio.src = track.file;
    try {
      await audio.play();
      if (!byId('track').offsetWidth) tell(track.title);
    } catch (e) {
      if (e.name !== 'AbortError' && track === tracks[current])
        tell('Не удалось воспроизвести «' + track.title + '». Аудиофайл отсутствует или недоступен.');
      title();
    }
  }
  function move(step, playing = !audio.paused) {
    if (!tracks.length) return tell('В плеере пока нет композиций.');
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    current = (current + tracks.length + step) % tracks.length;
    state.hidden = true;
    title();
    if (playing) start();
    else if (!byId('track').offsetWidth) tell(tracks[current].title);
  }
  play.onclick = () => (audio.paused ? start() : audio.pause());
  audio.onplay = audio.onpause = title;
  audio.onerror = () => {
    if (audio.hasAttribute('src'))
      tell('Не удалось открыть «' + tracks[current].title + '». Аудиофайл отсутствует или повреждён.');
    title();
  };
  byId('next').onclick = () => move(1);
  byId('prev').onclick = () => move(-1);
  audio.onended = () => move(1, true);
})();
