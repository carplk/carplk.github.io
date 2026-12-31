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
      'Ведущий читает два варианта. По очереди назовите свой выбор или проголосуйте поднятой рукой. Объясните, почему выбрали именно его.',
    ],
    quick: [
      'Быстрый раунд',
      'Пять заданий по десять секунд без перерыва.',
      'Отвечайте по очереди. Называйте три примера вслух. Каждые десять секунд появляется следующая карточка. Ведущий может поставить игру на паузу или сменить задание раньше.',
    ],
    final: [
      'Финальный раунд',
      'Пять вопросов посложнее для знатоков.',
      'Договоритесь о едином ответе или голосуйте командами. Ведущий открывает правильный вариант и может добавить очки. После пятого вопроса подведите итог.',
    ],
  };
  const art = {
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
      if (bag.length > 1 && bag.at(-1) === previous[key]) bag.unshift(bag.pop());
      stacks[key] = bag;
    }
    return (previous[key] = stacks[key].pop());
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
    area.innerHTML = markup;
    if (scroll) dialog.scrollTop = 0;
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
    screen = 'catalog';
    dialog.className = 'catalog';
    show(
      '<h2>Игры для компании</h2><p class="intro">Ведущий управляет игрой на экране, остальные отвечают вслух.</p>' +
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
              '<button class="game-tile" data-action="pick-' +
              key +
              '">' +
              badge(key) +
              '<strong>' +
              games[key][0] +
              '</strong><span>' +
              games[key][1] +
              '</span><b>К правилам ' +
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
    dialog.className = 'narrow';
    const durations = [15, 30, 45, 60, 90, 120];
    show(
      topbar() +
        badge(key) +
        '<h2>' +
        games[key][0] +
        '</h2><p class="eyebrow">Правила игры</p><p class="rules">' +
        games[key][2] +
        '</p>' +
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
  const timed = () => ['explain', 'five', 'quick'].includes(current);
  const timeLimit = () => (current === 'five' ? 5 : current === 'quick' ? 10 : seconds);
  // Игровые часы не зависят ни от даты, ни от имитации московского времени.
  function stop() {
    if (ticking) remaining = Math.max(0, until - performance.now());
    clearInterval(timer);
    ticking = false;
  }
  function tick() {
    remaining = Math.max(0, until - performance.now());
    const sec = Math.ceil(remaining / 1000);
    if (sec !== lastTick) {
      lastTick = sec;
      if (sec === 0) {
        stop();
        remaining = 0;
        pop(true);
        if (current === 'quick') return next();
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
    renderCard(false);
    tick();
  }
  function timerUI() {
    if (!timed() || (current === 'explain' && !wordVisible)) return '';
    const fresh = remaining === timeLimit() * 1000;
    return (
      '<div class="clock"><strong id="remaining" aria-live="off">' +
      (remaining > 0 ? Math.ceil(remaining / 1000) : 'Время вышло!') +
      '</strong>' +
      (ticking
        ? action('pause', 'Пауза')
        : remaining
          ? action('play', fresh ? 'Запустить таймер' : 'Продолжить', 'primary')
          : '') +
      (fresh && !ticking ? '' : action('repeat', 'Таймер заново')) +
      '</div>'
    );
  }
  // При замене слова внутри раунда текущее время сохраняется.
  function next(reset = false, anotherWord = false, skip = false) {
    if (!anotherWord) stop();
    if (reset) round = 0;
    screen = 'playing';
    dialog.className = 'playing';
    if (!anotherWord && !skip) round++;
    if (round > 5 && ['quick', 'final'].includes(current)) {
      screen = 'end';
      return show(
        topbar() +
          badge('final') +
          '<h2>Раунд завершён!</h2><p class="intro">Все пять заданий позади. Спасибо за игру!</p>' +
          scores() +
          '<div class="actions">' +
          action('start', 'Сыграть ещё', 'primary') +
          action('catalog', 'В каталог игр') +
          '</div>',
      );
    }
    card = draw(current === 'quick' ? 'five' : current);
    answer = details = '';
    revealed = false;
    clueCount = 1;
    if (!anotherWord) {
      wordVisible = false;
      remaining = timeLimit() * 1000;
    }
    if (['quiz', 'final'].includes(current)) {
      const [question, right, ...other] = card;
      card = [question, ...shuffled([right, ...other])];
      answer = 'АБВГ'[card.indexOf(right) - 1] + '. ' + right;
    }
    if (current === 'truth') {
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
      answer = sorted[0][0];
      details = sorted.map(([event, year]) => event + ' — ' + year + ' год').join('. ') + '.';
    }
    if (current === 'quick') return run(true);
    renderCard();
  }
  function options(values) {
    return (
      '<div class="options">' +
      values.map((text, i) => '<div><b>' + 'АБВГ'[i] + '</b>' + text + '</div>').join('') +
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
        return '<h3>' + card[0] + '</h3>';
      case 'explain':
        return wordVisible
          ? '<h3 class="word">' + (remaining ? card : 'Раунд завершён') + '</h3>'
          : '<h3>Угадывающие, отвернитесь от экрана!</h3><div class="actions">' +
              action('open', 'Показать слово и начать', 'primary') +
              '</div>';
      case 'choice':
        return '<h3>Что выберете?</h3>' + options(card);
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
  function renderCard(scroll = true) {
    const short = current === 'quick' || current === 'final',
      explaining = current === 'explain';
    let controls = '';
    if (current === 'clues' && !revealed && clueCount < 3) controls += action('hint', 'Ещё подсказка');
    if (answer && !revealed) controls += action('reveal', 'Показать ответ', 'primary');
    if (explaining && wordVisible && remaining) controls += action('word', 'Следующее слово', 'primary');
    if (!explaining || wordVisible) {
      const title = explaining
        ? 'Новый раунд'
        : short && round === 5
          ? 'Завершить раунд'
          : current === 'who' || current === 'choice'
            ? 'Следующая карточка'
            : timed()
              ? 'Следующее задание'
              : 'Следующий вопрос';
      controls += action(
        'next',
        title + icon('arrow'),
        (answer && !revealed) || (explaining && remaining) ? 'secondary' : 'primary',
      );
    }
    controls += action('skip', 'Пропустить', 'plain');
    const cardHTML =
      '<div class="question"><p class="eyebrow">' +
      games[current][0] +
      ' · ' +
      round +
      (short ? ' из 5' : '') +
      '</p>' +
      content() +
      (revealed
        ? '<div class="answer" role="status"><strong>' + answer + '</strong><p>' + details + '</p></div>'
        : '') +
      timerUI() +
      '<div class="actions">' +
      controls +
      '</div></div>';
    show(topbar() + cardHTML + scores(), scroll);
    if (revealed && !scroll) {
      area.querySelector('.answer').scrollIntoView({ block: 'nearest' });
    }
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
    if (!button) return;
    const [cmd, arg] = button.dataset.action.split('-');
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
        next(true);
        break;
      case 'next':
        next();
        break;
      case 'skip':
        next(false, current === 'explain' && wordVisible && remaining > 0, true);
        break;
      case 'restart':
        rules(current);
        break;
      case 'word':
        next(false, true);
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
    else if (screen === 'playing') renderCard();
    else catalog();
    dialog.showModal();
  };
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  dialog.addEventListener('close', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ticking) {
      stop();
      renderCard(false);
    }
  });
})();
