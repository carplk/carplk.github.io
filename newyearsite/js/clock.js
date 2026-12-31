(() => {
  const find = (id) => document.getElementById(id);
  const hero = document.querySelector('.hero');
  const units = [...document.querySelectorAll('.countdown div')];
  const forms = [
    ['день', 'дня', 'дней'],
    ['час', 'часа', 'часов'],
    ['минута', 'минуты', 'минут'],
    ['секунда', 'секунды', 'секунд'],
  ];
  const two = (n) => String(n).padStart(2, '0');
  // Московское время (Europe/Moscow) сейчас круглый год опережает UTC на три часа.
  const offset = 3 * 3600000;
  const midnight = (year) => Date.UTC(year, 0, 1) - offset;
  // Праздничное оформление сохраняется до конца 1 января по Москве.
  const holidayLength = 24 * 3600000;
  function targetFor(now) {
    const year = new Date(now + offset).getUTCFullYear();
    return midnight(year + (now - midnight(year) >= holidayLength ? 1 : 0));
  }
  function word(value, options) {
    const digit = value % 10;
    return options[
      value % 100 >= 11 && value % 100 <= 14 ? 2 : digit === 1 ? 0 : digit >= 2 && digit <= 4 ? 1 : 2
    ];
  }
  const test = find('simulation');
  let fake = null,
    timer,
    lastStage,
    lastSecond,
    lastDark;
  // И салют, и часы используют один момент полуночи, включая тестовый режим.
  const readTime = () => (fake ? fake.time + (performance.now() - fake.start) * fake.rate : Date.now());
  window.showElapsed = () => {
    const now = readTime();
    return now - (fake ? fake.target : targetFor(now));
  };
  function tick() {
    clearTimeout(timer);
    let now = readTime();
    // После ускоренного затемнения последняя минута идёт в обычном темпе.
    if (fake && fake.rate > 1 && fake.target - now <= 60000) {
      now = fake.time = fake.target - 60000;
      fake.start = performance.now();
      fake.rate = 1;
    }
    const target = fake ? fake.target : targetFor(now);
    const left = target - now;
    const count = Math.max(0, Math.ceil(left / 1000));
    const stage = left <= 0 ? 'celebrate' : left <= 10000 ? 'last' : 'regular';
    const dark = Math.max(0, Math.min(1, (600000 - left) / 540000));
    if (dark !== lastDark) {
      document.documentElement.style.setProperty('--dark', dark * 100 + '%');
      hero.closest('.world').classList.toggle('twilight', dark >= 0.427);
      lastDark = dark;
    }
    if (stage !== lastStage) {
      const holiday = stage === 'celebrate';
      hero.className = 'hero ' + stage;
      find('heading').textContent = holiday ? 'С Новым годом!' : 'До Нового года';
      hero.querySelector('.countdown').hidden = stage !== 'regular';
      hero.querySelector('.greeting').hidden = !holiday;
      find('final').hidden = stage !== 'last';
      window.dispatchEvent(new CustomEvent('holiday', { detail: holiday }));
      lastStage = stage;
    }
    const second = Math.floor(now / 1000);
    if (second !== lastSecond) {
      const date = new Date(now + offset);
      find('year').textContent = new Date(target + offset).getUTCFullYear();
      find('msk').textContent = [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()]
        .map(two)
        .join(':');
      if (stage === 'regular') {
        [
          Math.floor(count / 86400),
          Math.floor(count / 3600) % 24,
          Math.floor(count / 60) % 60,
          count % 60,
        ].forEach((value, i) => {
          const num = units[i].firstElementChild;
          if (num.textContent !== two(value) || lastSecond == null) {
            num.textContent = two(value);
            num.classList.toggle('long', value > 99);
            units[i].lastElementChild.textContent = word(value, forms[i]);
          }
        });
      }
      if (stage === 'last') {
        const digit = find('final');
        digit.textContent = count;
        digit.classList.remove('pulse');
        void digit.offsetWidth;
        digit.classList.add('pulse');
      }
      if (test)
        find('time-status').textContent =
          (fake ? 'Имитация · ' : 'Реальное время · ') +
          date.toLocaleDateString('ru-RU', { timeZone: 'UTC', day: 'numeric', month: 'long' }) +
          ' · ' +
          find('msk').textContent +
          ' МСК';
      lastSecond = second;
    }
    const rate = fake?.rate || 1;
    const wait = Math.min(dark > 0 && dark < 1 ? 125 : 1000, Math.ceil((1000 - (now % 1000)) / rate));
    timer = setTimeout(tick, Math.max(4, wait));
  }
  if (test) {
    function simulate(seconds, rate = 1) {
      const target = targetFor(Date.now());
      fake =
        seconds === null ? null : { time: target - seconds * 1000, target, start: performance.now(), rate };
      lastSecond = lastStage = null;
      test.open = false;
      tick();
    }
    test
      .querySelectorAll('[data-left]')
      .forEach(
        (btn) => (btn.onclick = () => simulate(Number(btn.dataset.left), Number(btn.dataset.rate || 1))),
      );
    find('reset-time').onclick = () => simulate(null);
    test.querySelector('form').noValidate = true;
    test.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const input = find('time-left');
      if (!input.validity.valid) {
        find('time-status').textContent = 'Укажите целое число от 0 до 31 536 000.';
        input.focus();
        return;
      }
      simulate(Number(input.value));
    };
  }
  document.addEventListener('visibilitychange', tick);
  tick();
})();
