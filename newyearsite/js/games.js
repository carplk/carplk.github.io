(() => {
  const decks = window.winterDecks;
  const dialog = document.getElementById('games');
  const area = document.getElementById('game-content');
  const byId = (id) => document.getElementById(id);
  const icon = (id) => '<svg aria-hidden="true"><use href="#' + id + '"/></svg>';
  const escape = (value) =>
    String(value).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const games = {
    pairs: [
      'Найди пару',
      'Открывайте подарки и запоминайте, где спрятаны одинаковые игрушки.',
      'Откройте две карточки. Одинаковые игрушки останутся на поле, а разные снова спрячутся. Найдите все пары за минимум ходов. Если играете вместе, передавайте ход после промаха.',
    ],
    who: [
      'Кто скорее всего?',
      'Выберите, кому из вас подходит забавная ситуация.',
      'Прочитайте вопрос вслух. На счёт три все одновременно называют человека или голосуют поднятой рукой. Обсудите результат и переходите дальше.',
    ],
    five: [
      'Угадай за 5 секунд',
      'Успейте назвать три ответа за пять секунд.',
      'Назначьте отвечающего. Когда появится задание, ведущий запускает таймер. Участник называет вслух три подходящих ответа. Компания решает, удалось ли уложиться в пять секунд.',
    ],
    truth: [
      'Правда или выдумка?',
      'Отличите зимние факты от выдумок.',
      'Прочитайте утверждение. Кто считает его правдой, поднимает руку. Дождитесь голосования и откройте объяснение.',
    ],
    quiz: [
      'Новогодняя викторина',
      'Праздничные традиции, кино, музыка и зима.',
      'Ведущий читает вопрос и четыре варианта. Назовите букву ответа вслух. Когда все определятся, ведущий откроет решение и при желании добавит командам по очку.',
    ],
    explain: [
      'Объясни слово',
      'Объясняйте без однокоренных слов.',
      'Выберите объясняющего. Остальные отворачиваются от экрана. Ведущий открывает слово и запускает таймер. Объясняйте, не называя само слово и однокоренные слова. После каждого верного ответа откройте следующее слово.',
    ],
    earlier: [
      'Что было раньше?',
      'Сравните два события и восстановите хронологию.',
      'Прочитайте названия двух событий. Обсудите, какое было раньше, и проголосуйте за вариант А или Б. Ведущий покажет обе даты.',
    ],
    clues: [
      'Угадай фильм или персонажа',
      'Три подсказки для любителей кино и сказок.',
      'Угадайте название фильма, мультфильма или имя героя. Ведущий открывает подсказки по одной. Ответить можно после любой из них. После обсуждения откройте решение.',
    ],
    choice: [
      'Выбери одно',
      'Два варианта, один голос и повод поспорить.',
      'По очереди нажимайте на выбранный вариант. Каждый раз засчитывается один голос. Когда все проголосуют, откройте итоги и обсудите свой выбор.',
    ],
    quick: [
      'Быстрый раунд',
      'Пять заданий по десять секунд без перерыва.',
      'Называйте по три примера вслух. За десять секунд ведущий должен нажать «Успели!», чтобы засчитать ответ. Если время вышло, задание сменится автоматически без очка.',
    ],
    final: [
      'Финальный раунд',
      'Пять вопросов посложнее для знатоков.',
      'Договоритесь о едином ответе или голосуйте командами. Ведущий открывает правильный вариант и может добавить очки. После пятого вопроса подведите итог.',
    ],
  };
  const art = {
    pairs: 'M6 14h20v14H6zM3 9h26v6H3zM16 9v19m0-19C3 10 5-2 12 4l4 5c13 1 11-11 4-5Z',
    who: 'M10 19a5 5 0 1 1 0-10 5 5 0 0 1 0 10Zm12 0a5 5 0 1 0 0-10m-20 18a8 7 0 0 1 16 0m3-6q7 0 9 6M16 3l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z',
    five: 'M12 3h8m-4 0v4m9 2 2-2M16 7a11 11 0 1 0 .1 0ZM16 12v6l4 2',
    truth: 'M16 3a13 13 0 1 1-.01 0ZM9.5 16l4.5 4.5 8.5-9',
    quiz: 'M8 4h16v6q0 11-8 11T8 10ZM8 7H3q0 10 7 9M24 7h5q0 10-7 9m-6 5v6m-6 0h12',
    explain: 'M7 5h18q4 0 4 4v11q0 4-4 4H14l-7 5v-5q-4 0-4-4V9q0-4 4-4ZM9 12h14M9 17h8',
    earlier:
      'M7 6h18q3 0 3 3v16q0 3-3 3H7q-3 0-3-3V9q0-3 3-3ZM4 12h24M10 3v6m12-6v6M9 17h3m4 0h3m-10 5h3m4 0h3',
    clues: 'M4 13h24v14H4ZM4 13 3 7l23-4 1 6ZM9 6l4 5m4-6 4 5m-8 7v7l7-3.5Z',
    choice: 'M16 28v-6Q16 16 7 10L4 7m0 9V7h9m3 15q0-6 9-12l3-3m0 9V7h-9',
    quick: 'M18 3 5 18h10l-1 11 13-16H17Z',
    final: 'M16 3l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1Z',
  };
  const badge = (key) =>
    '<span class="badge"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="' +
    art[key] +
    '"/></svg></span>';
  const keys = Object.keys(games);
  const interactive = ['quiz', 'final', 'truth', 'earlier'];
  let length = 5,
    correct = -1,
    selected = -1,
    hits = 0,
    attempts = 0,
    streak = 0,
    bestStreak = 0,
    votes = [],
    passed = 0;
  const staged = () => interactive.includes(current) || ['quick', 'five', 'clues'].includes(current);
  let current = '',
    screen = 'catalog',
    round = 0,
    card,
    answer = '',
    details = '',
    revealed = false,
    clueCount = 1,
    wordVisible = false;
  let previousRandom,
    seconds = 60,
    timer,
    remaining = 0,
    until = 0,
    ticking = false,
    lastTick = -1;
  let names = '',
    host = '',
    teams = [],
    audioEnabled = false,
    context;
  const seen = new Set();
  const stacks = {},
    previous = {};
  function shuffled(items) {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  function draw(key) {
    if (!stacks[key]?.length) {
      const bag = shuffled(decks[key]);
      // После перетасовки сначала показываем новые для этого раунда карточки.
      if (staged()) bag.sort((a, b) => Number(seen.has(b)) - Number(seen.has(a)));
      if (bag.length > 1 && bag.at(-1) === previous[key]) bag.unshift(bag.pop());
      stacks[key] = bag;
    }
    const item = stacks[key].pop();
    seen.add(item);
    return (previous[key] = item);
  }
  function action(id, text, style = 'secondary') {
    return '<button class="' + style + '" data-action="' + id + '">' + text + '</button>';
  }
  // Негромкий звуковой сигнал интерфейса только по выбору ведущего.
  function pop(done = false) {
    if (!audioEnabled || !context) return;
    const osc = context.createOscillator(),
      gain = context.createGain(),
      t = context.currentTime;
    osc.frequency.value = done ? 560 : 760;
    osc.frequency.exponentialRampToValueAtTime(done ? 300 : 950, t + 0.12);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.06, t + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.21);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start();
    osc.stop(t + 0.22);
  }
  function show(markup, scroll = true) {
    const focus = area.contains(document.activeElement) ? document.activeElement.dataset.action : '';
    area.innerHTML = markup;
    if (scroll) dialog.scrollTop = 0;
    if (dialog.open) {
      const restore = !scroll && focus && area.querySelector('[data-action="' + focus + '"]:enabled');
      const target = restore || area.querySelector('h2, .question, .board');
      if (target) {
        target.tabIndex = target.tagName === 'BUTTON' ? 0 : -1;
        target.focus({ preventScroll: true });
      }
    }
  }
  function topbar() {
    return (
      '<div class="gamebar">' +
      action('catalog', '‹ К играм', 'plain') +
      (screen === 'playing' ? action('restart', 'Заново', 'plain') : '') +
      action('sound', audioEnabled ? 'Звук включён' : 'Без звука', 'plain') +
      '</div>'
    );
  }
  function scores() {
    if (!teams.length) return '';
    return (
      '<div class="scores">' +
      teams
        .map(
          (team, i) =>
            '<div><span title="' +
            escape(team.players.join(', ')) +
            '">Команда ' +
            (i + 1) +
            '</span>' +
            '<button data-action="minus-' +
            i +
            '" aria-label="Вычесть очко у команды ' +
            (i + 1) +
            '">−</button>' +
            '<strong>' +
            team.score +
            '</strong><button data-action="plus-' +
            i +
            '" aria-label="Добавить очко команде ' +
            (i + 1) +
            '">+</button></div>',
        )
        .join('') +
      action('zero', 'Сбросить счёт', 'plain') +
      '</div>'
    );
  }
  function catalog() {
    stop();
    clearTimeout(flipTimer);
    screen = 'catalog';
    dialog.className = 'catalog';
    show(
      '<h2>Игры для компании</h2><p class="intro">Играйте прямо на экране или отвечайте вслух вместе с друзьями.</p>' +
        '<div class="actions">' +
        action('random', icon('dice') + 'Случайная игра', 'primary') +
        action('people', 'Случайный ведущий') +
        action('teams', 'Команды') +
        '</div>' +
        (host ? '<p class="host">Ведущий — ' + escape(host) + '</p>' : '') +
        scores() +
        '<div class="catalog-grid">' +
        keys
          .map(
            (key) =>
              '<button class="game-tile ' +
              (key === 'pairs' ? 'featured' : '') +
              '" data-action="pick-' +
              key +
              '">' +
              (key === 'pairs' ? preview() : badge(key)) +
              '<strong>' +
              games[key][0] +
              '</strong><span>' +
              games[key][1] +
              '</span><b>Играть ' +
              icon('arrow') +
              '</b></button>',
          )
          .join('') +
        '</div>',
    );
  }
  const splitNames = () =>
    names
      .split(/[,;\n]+/)
      .map((x) => x.trim())
      .filter(Boolean);
  function setup(kind) {
    screen = kind;
    dialog.className = 'narrow';
    const choose = kind === 'people';
    show(
      topbar() +
        '<h2>' +
        (choose ? 'Случайный ведущий' : 'Команды') +
        '</h2>' +
        '<p class="intro">' +
        (choose
          ? 'Впишите имена через запятую или с новой строки.'
          : 'Можно просто вести счёт. Чтобы распределить игроков случайно, впишите имена через запятую.') +
        ' Имена и очки останутся только до перезагрузки страницы.</p>' +
        '<textarea id="names" rows="3" maxlength="1600" placeholder="Например, Ира, Женя, Саша" aria-label="Имена участников">' +
        escape(names) +
        '</textarea>' +
        (choose
          ? ''
          : '<label>Сколько команд <select id="team-number">' +
            [2, 3, 4, 5, 6]
              .map((n) => '<option ' + (teams.length === n ? 'selected' : '') + '>' + n + '</option>')
              .join('') +
            '</select></label>') +
        '<div class="actions">' +
        action(
          choose ? 'host' : 'divide',
          choose ? 'Выбрать ведущего' : teams.length ? 'Распределить заново' : 'Создать команды',
          'primary',
        ) +
        (!choose && teams.length ? action('remove', 'Играть без команд') : '') +
        '</div>' +
        '<output id="people-result"></output><div class="actions">' +
        action('catalog', 'Вернуться к играм') +
        '</div>',
    );
    if (!choose && teams.length) roster();
  }
  function roster() {
    byId('people-result').innerHTML =
      teams
        .map((item, i) => '<p><b>Команда ' + (i + 1) + '</b> ' + escape(item.players.join(', ')) + '</p>')
        .join('') + scores();
  }
  function rules(key) {
    current = key;
    screen = 'rules';
    stop();
    clearTimeout(flipTimer);
    dialog.className = 'narrow';
    const durations = [15, 30, 45, 60, 90, 120];
    show(
      topbar() +
        badge(key) +
        '<h2>' +
        games[key][0] +
        '</h2><p class="eyebrow">Правила игры</p><p class="rules">' +
        games[key][2] +
        (interactive.includes(key)
          ? ' Можно нажать на вариант и проверить себя. Командные очки ведущий ведёт отдельно.'
          : '') +
        (key === 'clues'
          ? ' За правильный ответ с первой подсказки даётся 3 очка, со второй — 2, с третьей — 1.'
          : '') +
        '</p>' +
        (key === 'pairs'
          ? selectCount('pairs', 'Пар на поле', [4, 6, 8], pairCount)
          : staged() && !['quick', 'final'].includes(key)
            ? selectCount('count', 'Заданий в раунде', [5, 10, 15], length)
            : '') +
        (key === 'explain'
          ? '<label>Длительность раунда <select id="duration">' +
            durations
              .map(
                (n) =>
                  '<option value="' + n + '" ' + (n === seconds ? 'selected' : '') + '>' + n + ' с</option>',
              )
              .join('') +
            '</select></label>'
          : '') +
        '<div class="actions">' +
        action('start', 'Начать игру ' + icon('arrow'), 'primary') +
        '</div>' +
        scores(),
    );
  }
  function selectCount(id, title, values, active) {
    return (
      '<label>' +
      title +
      ' <select id="' +
      id +
      '">' +
      values.map((n) => '<option ' + (n === active ? 'selected' : '') + '>' + n + '</option>').join('') +
      '</select></label>'
    );
  }
  // Игрушки рисуем прямо на карточках, без загрузки картинок.
  const toys = [
    [
      'Ёлка',
      '<path fill="#d69a49" d="M28 46h8v11h-8z"/><path fill="#228065" d="M32 6 16 28h7L10 47h44L41 28h7Z"/><path stroke="#fff4cc" stroke-width="3" d="M23 27q10 6 18 2M18 40q14-5 24-15" fill="none"/><circle cx="32" cy="9" r="5" fill="#ffc352"/>',
    ],
    [
      'Шар',
      '<path stroke="#bd8134" stroke-width="4" fill="none" d="M32 11V3M24 13H40"/><circle cx="32" cy="35" r="21" fill="#c43348"/><path fill="#ffda8f" d="M11 32l10 5 11-7 11 7 10-5-1 7-9 5-11-7-11 7-9-5z"/><circle cx="24" cy="24" r="4" fill="#ffe5d9"/>',
    ],
    [
      'Звезда',
      '<path fill="#ffbf3d" stroke="#d7771d" stroke-width="2" d="M32 5l8 17 19 3-14 13 3 19-16-9-16 9 3-19L5 25l19-3Z"/><path fill="#fff1aa" d="M32 6v27L6 25l18-3zm0 27L16 56l3-18z"/>',
    ],
    [
      'Снеговик',
      '<g fill="#e1f4ff" stroke="#5993ab" stroke-width="2"><circle cx="32" cy="42" r="16"/><circle cx="32" cy="19" r="12"/></g><path fill="#234260" d="M23 3h18v9h5v4H18v-4h5Z"/><path stroke="#d83f2b" stroke-width="6" d="M20 30h24m-5 0 4 14"/><circle cx="28" cy="20" r="2"/><circle cx="36" cy="20" r="2"/><path fill="#e97516" d="M32 22v5l12-2Z"/>',
    ],
    [
      'Подарок',
      '<rect x="11" y="22" width="42" height="33" rx="4" fill="#795699"/><rect x="7" y="17" width="50" height="12" rx="3" fill="#ab80c3"/><path stroke="#ffbb40" stroke-width="6" fill="none" d="M32 55V18C8 20 17-6 32 18 47-6 56 20 32 18Z"/>',
    ],
    [
      'Варежка',
      '<path fill="#e04b39" d="M19 48 9 31q-2-11 10-5v-8a17 15 0 0 1 34 0L45 48Z"/><path fill="#166653" d="M16 45h32v11H16z"/><path stroke="#ffefd7" stroke-width="3" d="M34 14v21m-9-16 18 11m0-11L25 30"/>',
    ],
    [
      'Колокольчик',
      '<circle cx="32" cy="49" r="8" fill="#c45823"/><path fill="#efaa29" d="M27 13V6h10v7Q49 15 49 32l7 16H8l7-16q0-17 12-19"/><path stroke="#fff0a4" stroke-width="4" fill="none" d="M23 33q0-12 8-12"/><path stroke="#973a1b" stroke-width="5" d="M10 44h44"/>',
    ],
    [
      'Леденец',
      '<g fill="none" stroke-width="12" transform="rotate(22 32 32)"><path d="M20 22a12 12 0 0 1 24 0v34" stroke="#c3283a" stroke-linecap="round"/><path d="M20 22a12 12 0 0 1 24 0v34" stroke="#ffd8bd" stroke-dasharray="7 8"/></g>',
    ],
  ];
  const toyIcon = (id) =>
    '<svg aria-hidden="true" viewBox="0 0 64 64" style="stroke:none;fill:#162841">' + toys[id][1] + '</svg>';
  const preview = () =>
    '<span aria-hidden="true" class="preview"><i>' +
    toyIcon(0) +
    '</i><i>' +
    toyIcon(1) +
    '</i><i>' +
    toyIcon(0) +
    '</i></span>';
  let pairCount = 6,
    board = [],
    matched,
    first,
    moves,
    flipTimer,
    locked;
  function startPairs() {
    screen = 'playing';
    dialog.className = 'playing memory';
    const ids = shuffled(toys.map((_, i) => i)).slice(0, pairCount);
    board = shuffled([...ids, ...ids]);
    matched = new Set();
    first = null;
    moves = 0;
    locked = false;
    show(
      topbar() +
        '<div class="board"><h2>Найди пару</h2><p id="pair-status" role="status"></p>' +
        '<div class="tiles" style="--rows:' +
        Math.ceil(pairCount / 2) +
        '">' +
        board.map((_, i) => action('flip-' + i, '', 'tile')).join('') +
        '</div></div>' +
        scores(),
    );
    board.forEach((_, i) => face(i, false));
    pairStatus();
  }
  function pairStatus() {
    byId('pair-status').textContent =
      'Найдено пар ' + matched.size + ' из ' + pairCount + ' · Ходов ' + moves;
  }
  function face(i, open) {
    const el = area.querySelector('[data-action="flip-' + i + '"]');
    const id = board[i],
      done = matched.has(id);
    el.innerHTML = open ? toyIcon(id) : '<span aria-hidden="true">❄</span>';
    el.className = 'tile' + (done ? ' matched' : open ? ' turned' : '');
    el.setAttribute(
      'aria-label',
      'Карточка ' + (i + 1) + (open ? ', ' + toys[id][0] : '') + (done ? ', пара найдена' : ''),
    );
    el.setAttribute('aria-disabled', String(open));
  }
  function flip(i) {
    if (locked || i === first || matched.has(board[i])) return;
    face(i, true);
    if (first === null) {
      first = i;
      return;
    }
    const j = first;
    first = null;
    moves++;
    const same = board[i] === board[j];
    if (same) {
      matched.add(board[i]);
      face(i, true);
      face(j, true);
    }
    pairStatus();
    if (same && matched.size < pairCount) return;
    locked = true;
    flipTimer = setTimeout(() => {
      if (same) {
        pop(true);
        finish(
          'Все пары найдены!',
          'Пар на поле — ' + pairCount + ' · Ходов — ' + moves + ' · Промахов — ' + (moves - pairCount),
        );
      } else {
        face(i, false);
        face(j, false);
        locked = false;
      }
    }, 850);
  }
  const timed = () => ['explain', 'five', 'quick'].includes(current);
  const timeLimit = () => (current === 'five' ? 5 : current === 'quick' ? 10 : seconds);
  // Игровые часы не зависят ни от даты, ни от имитации московского времени.
  function stop() {
    if (ticking) remaining = Math.max(0, until - performance.now());
    clearInterval(timer);
    ticking = false;
  }
  function tick() {
    if (!ticking) return;
    remaining = Math.max(0, until - performance.now());
    const meter = byId('time-fill');
    if (meter) {
      meter.style.transform = 'scaleX(' + remaining / (timeLimit() * 1000) + ')';
      meter.classList.toggle('urgent', remaining <= 3000);
    }
    const sec = Math.ceil(remaining / 1000);
    if (sec !== lastTick) {
      lastTick = sec;
      if (sec === 0) {
        stop();
        remaining = 0;
        pop(true);
        if (current === 'quick') return grade(false);
        renderCard(false);
      } else if (byId('remaining')) byId('remaining').textContent = sec;
    }
  }
  function run(fromStart = false) {
    stop();
    if (fromStart || !remaining) remaining = timeLimit() * 1000;
    until = performance.now() + remaining;
    lastTick = -1;
    ticking = true;
    timer = setInterval(tick, 40);
    renderCard(fromStart);
    tick();
  }
  function timerUI() {
    if (!timed() || (current === 'explain' && !wordVisible)) return '';
    const fresh = remaining === timeLimit() * 1000;
    return (
      '<div class="clock"><div class="time-track"><div id="time-fill" style="transform:scaleX(' +
      remaining / (timeLimit() * 1000) +
      ')"></div></div><strong id="remaining" aria-live="off">' +
      (remaining > 0 ? Math.ceil(remaining / 1000) : 'Время вышло!') +
      '</strong>' +
      (ticking
        ? action('pause', 'Пауза')
        : remaining
          ? action('play', fresh ? 'Запустить таймер' : 'Продолжить', 'primary')
          : '') +
      ((fresh && !ticking) || current === 'explain' ? '' : action('repeat', 'Таймер заново')) +
      '</div>'
    );
  }
  function finish(title, summary) {
    stop();
    screen = 'end';
    dialog.className = 'narrow';
    show(
      topbar() +
        badge('quiz') +
        '<h2>' +
        title +
        '</h2><p class="intro">' +
        summary +
        '</p>' +
        scores() +
        '<div class="actions">' +
        action('start', 'Сыграть ещё', 'primary') +
        action('restart', 'К правилам') +
        '</div>',
    );
  }
  function result() {
    const clues = current === 'clues';
    const total = clues ? length * 3 : length;
    const text = attempts
      ? (clues ? 'Очки' : interactive.includes(current) ? 'Верных ответов' : 'Выполнено') +
        ' — ' +
        hits +
        ' из ' +
        total +
        (bestStreak > 1 ? '<br>Лучшая серия — ' + bestStreak : '') +
        (attempts < length ? '<br>Без оценки — ' + (length - attempts) : '')
      : 'Все задания пройдены!';
    finish(hits === total ? 'Идеальный раунд!' : 'Раунд завершён!', text);
  }
  function grade(success) {
    attempts++;
    if (success) {
      hits += current === 'clues' ? 4 - clueCount : 1;
      streak++;
      bestStreak = Math.max(bestStreak, streak);
    } else streak = 0;
    if (!interactive.includes(current)) next();
  }
  // При замене слова внутри раунда текущее время сохраняется.
  function next(reset = false, anotherWord = false, skip = false) {
    if (!anotherWord) stop();
    if (reset) {
      seen.clear();
      round = hits = attempts = bestStreak = streak = passed = 0;
      if (current === 'pairs') return startPairs();
    }
    screen = 'playing';
    dialog.className = 'playing';
    if (!anotherWord && !skip) round++;
    if (staged() && round > length) return result();
    if (current === 'explain' && !anotherWord) hits = passed = 0;
    card = draw(current === 'quick' ? 'five' : current);
    answer = details = '';
    revealed = false;
    selected = correct = -1;
    votes = [];
    clueCount = 1;
    if (!anotherWord) {
      wordVisible = false;
      remaining = timeLimit() * 1000;
    }
    if (['quiz', 'final'].includes(current)) {
      const [question, right, ...other] = card;
      card = [question, ...shuffled([right, ...other])];
      correct = card.slice(1).indexOf(right);
      answer = 'АБВГ'[correct] + '. ' + right;
    }
    if (current === 'truth') {
      correct = card[1] ? 0 : 1;
      answer = card[1] ? 'Правда' : 'Выдумка';
      details = card[2];
    }
    if (current === 'clues') answer = card[0];
    if (current === 'earlier') {
      const [one, a, two, b] = card;
      card = shuffled([
        [one, a],
        [two, b],
      ]);
      const sorted = card.slice().sort((x, y) => x[1] - y[1]);
      correct = card.indexOf(sorted[0]);
      answer = 'АБ'[correct] + ' · ' + sorted[0][1] + ' → ' + sorted[1][1];
    }
    if (current === 'quick') return run(true);
    renderCard();
  }
  function options(values) {
    const poll = current === 'choice';
    return (
      '<div class="options">' +
      values
        .map((text, i) => {
          let state = '',
            mark = 'АБВГ'[i],
            count = '';
          if (revealed) {
            if (poll) {
              const n = votes.filter((x) => x === i).length;
              const pct = Math.round((100 * n) / votes.length);
              count = '<span class="tally">' + n + ' · ' + pct + '%</span>';
              if (n > votes.length / 2) state = ' right';
            } else if (i === correct) {
              state = ' right';
              mark = '✓';
            } else if (i === selected) {
              state = ' wrong';
              mark = '×';
            }
          }
          if (revealed && current === 'earlier') text += ' (' + card[i][1] + ')';
          return (
            '<button class="option' +
            state +
            '" data-action="' +
            (poll ? 'vote' : 'answer') +
            '-' +
            i +
            '"' +
            (revealed ? ' disabled' : '') +
            '><b>' +
            mark +
            '</b><span>' +
            text +
            '</span>' +
            count +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function content() {
    switch (current) {
      case 'who':
        return '<h3>Кто, скорее всего, ' + card + '?</h3>';
      case 'quick':
      case 'five':
        return '<h3>' + card + '</h3>';
      case 'quiz':
      case 'final':
        return '<h3>' + card[0] + '</h3>' + options(card.slice(1));
      case 'truth':
        return '<h3>' + card[0] + '</h3>' + options(['Правда', 'Выдумка']);
      case 'explain':
        return wordVisible
          ? '<h3 class="word">' +
              (remaining ? (ticking ? card : 'Пауза') : 'Раунд завершён') +
              '</h3><p class="counter">Угадано — ' +
              hits +
              ' · Пропущено — ' +
              passed +
              '</p>'
          : '<h3>Угадывающие, отвернитесь от экрана!</h3><div class="actions">' +
              action('open', 'Показать слово и начать', 'primary') +
              '</div>';
      case 'choice':
        return (
          '<h3>Что выберете?</h3>' +
          options(card) +
          '<p class="counter" role="status">' +
          (votes.length
            ? 'Всего голосов — ' + votes.length
            : 'Нажимайте по очереди · одно нажатие — один голос') +
          '</p>'
        );
      case 'earlier':
        return '<h3>Что произошло раньше?</h3>' + options(card.map((x) => x[0]));
      case 'clues':
        return (
          '<div class="clues">' +
          card
            .slice(1, clueCount + 1)
            .map((text, i) => '<p><b>' + (i + 1) + '</b>' + text + '</p>')
            .join('') +
          '</div>'
        );
    }
  }
  function controls() {
    const nextTitle =
      staged() && round === length
        ? 'Итоги раунда'
        : ['who', 'choice'].includes(current)
          ? 'Следующая карточка'
          : 'Дальше';
    const advance = action('next', nextTitle + icon('arrow'), 'primary');
    const skip = action('skip', 'Заменить карточку', 'plain');
    const verdict = (yes, no) => action('yes', yes, 'primary') + action('no', no);
    if (current === 'explain') {
      if (!wordVisible) return '';
      return remaining
        ? ticking
          ? verdict('Угадали!', 'Пропустить')
          : ''
        : action('next', 'Новый раунд', 'primary');
    }
    if (current === 'choice') {
      if (!votes.length || revealed) return advance;
      return action('reveal', 'Итоги голосования', 'primary') + action('undo', 'Отменить голос');
    }
    if (current === 'who') return action('countdown', 'На счёт три') + advance;
    if (current === 'quick' || current === 'five') {
      if (remaining && !ticking) return skip;
      return verdict('Успели!', 'Не успели') + skip;
    }
    if (revealed) return current === 'clues' ? verdict('Угадали!', 'Не угадали') : advance;
    return (
      (current === 'clues' && clueCount < 3 ? action('hint', 'Ещё подсказка') : '') +
      action('reveal', 'Показать ответ', current === 'clues' ? 'primary' : 'secondary') +
      skip
    );
  }
  function feedback() {
    if (!revealed || !answer) return '';
    const miss = selected !== -1 && selected !== correct;
    const label = selected < 0 ? '' : miss ? 'Верный ответ — ' : 'Верно! ';
    return (
      '<div class="answer' +
      (miss ? ' missed' : '') +
      '" role="status"><strong>' +
      label +
      answer +
      '</strong>' +
      (details ? '<p>' + details + '</p>' : '') +
      '</div>'
    );
  }
  function renderCard(scroll = true) {
    const points = attempts ? ' · ' + (current === 'clues' ? 'Очки' : 'Верно') + '&nbsp;' + hits : '';
    const progress = staged()
      ? '<div class="steps" aria-hidden="true">' +
        Array.from(
          { length },
          (_, i) => '<i class="' + (i < round - 1 ? 'past' : i === round - 1 ? 'active' : '') + '"></i>',
        ).join('') +
        '</div>'
      : '';
    const buttons = controls();
    const cardHTML =
      '<div class="question">' +
      progress +
      '<p class="eyebrow">' +
      games[current][0] +
      ' · ' +
      round +
      (staged() ? ' из ' + length + points : '') +
      '</p>' +
      content() +
      feedback() +
      timerUI() +
      (buttons ? '<div class="actions">' + buttons + '</div>' : '') +
      '</div>';
    show(topbar() + cardHTML + scores(), scroll);
    if (revealed && !scroll) {
      area.querySelector('.question .actions')?.scrollIntoView({ block: 'nearest' });
    }
  }
  function countdown(button) {
    button.disabled = true;
    button.setAttribute('aria-live', 'polite');
    let n = 3;
    button.textContent = n;
    const id = setInterval(() => {
      if (!button.isConnected || !dialog.open || n === 0) {
        clearInterval(id);
        button.textContent = 'На счёт три';
        button.disabled = false;
        return;
      }
      button.textContent = --n || 'Голосуем!';
      pop(!n);
    }, 1000);
  }
  function adjustScore(cmd, idx, button) {
    if (cmd === 'zero') teams.forEach((team) => (team.score = 0));
    else teams[idx].score = Math.max(0, teams[idx].score + (cmd === 'plus' ? 1 : -1));
    button
      .closest('.scores')
      .querySelectorAll('strong')
      .forEach((el, i) => (el.textContent = teams[i].score));
  }
  area.addEventListener('input', (e) => {
    if (e.target.id === 'names') names = e.target.value;
  });
  area.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    const [cmd, arg] = button.dataset.action.split('-');
    if (ticking && performance.now() >= until && ['yes', 'no', 'pause', 'skip'].includes(cmd)) {
      tick();
      return;
    }
    const people = splitNames();
    if (cmd !== 'sound') pop();
    switch (cmd) {
      case 'catalog':
        catalog();
        break;
      case 'random':
        previousRandom = shuffled(keys.filter((k) => k !== previousRandom))[0];
        rules(previousRandom);
        break;
      case 'pick':
        rules(arg);
        break;
      case 'start':
        if (byId('duration')) seconds = Number(byId('duration').value);
        if (byId('pairs')) pairCount = Number(byId('pairs').value);
        if (byId('count')) length = Number(byId('count').value);
        if (['final', 'quick'].includes(current)) length = 5;
        next(true);
        break;
      case 'flip':
        flip(Number(arg));
        break;
      case 'countdown':
        countdown(button);
        break;
      case 'answer':
        if (revealed) return;
        selected = Number(arg);
        revealed = true;
        grade(selected === correct);
        renderCard(false);
        break;
      case 'vote':
        votes.push(Number(arg));
        renderCard(false);
        break;
      case 'undo':
        votes.pop();
        renderCard(false);
        break;
      case 'yes':
      case 'no':
        if (current === 'explain') {
          if (cmd === 'yes') hits++;
          else passed++;
          next(false, true);
        } else grade(cmd === 'yes');
        break;
      case 'next':
        if (interactive.includes(current) && selected < 0) streak = 0;
        next();
        break;
      case 'skip':
        next(false, false, true);
        break;
      case 'restart':
        rules(current);
        break;
      case 'open':
        wordVisible = true;
        run(true);
        break;
      case 'reveal':
        revealed = true;
        renderCard(false);
        break;
      case 'hint':
        clueCount++;
        renderCard(false);
        break;
      case 'pause':
        stop();
        renderCard(false);
        break;
      case 'play':
        run();
        break;
      case 'repeat':
        run(true);
        break;
      case 'plus':
      case 'minus':
      case 'zero':
        adjustScore(cmd, arg, button);
        break;
      case 'people':
      case 'teams':
        setup(cmd);
        break;
      case 'host':
        if (!people.length) {
          byId('people-result').textContent = 'Введите хотя бы одно имя.';
          break;
        }
        host = shuffled(people.filter((name) => name !== host))[0] || people[0];
        byId('people-result').textContent = 'Ведущий — ' + host + '!';
        break;
      case 'divide': {
        const n = Number(byId('team-number').value);
        if (people.length && people.length < n) {
          byId('people-result').textContent =
            'Нужно не меньше имён, чем команд. Можно оставить список пустым.';
          break;
        }
        teams = Array.from({ length: n }, (_, i) => ({ players: [], score: teams[i]?.score || 0 }));
        shuffled(people).forEach((name, i) => teams[i % n].players.push(name));
        roster();
        break;
      }
      case 'remove':
        teams = [];
        catalog();
        break;
      case 'sound':
        if (!context && window.AudioContext) context = new AudioContext();
        if (!context) {
          button.textContent = 'Звук недоступен';
          break;
        }
        audioEnabled = !audioEnabled;
        if (audioEnabled) {
          context.resume();
          pop();
        }
        button.textContent = audioEnabled ? 'Звук включён' : 'Без звука';
        break;
    }
  });
  document.getElementById('open-games').onclick = () => {
    if (!decks) show('<p>Карточки игр не загрузились. Обновите страницу.</p>');
    else if (screen === 'catalog') catalog();
    dialog.showModal();
  };
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  function autoPause() {
    if (ticking) {
      stop();
      renderCard(false);
    }
  }
  dialog.addEventListener('close', autoPause);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) autoPause();
  });
})();
