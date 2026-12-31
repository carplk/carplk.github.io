(() => {
  const get = (id) => document.getElementById(id);
  const dialog = get('wishes'),
    form = get('wish-form'),
    field = form.querySelector('textarea');
  const list = get('list'),
    view = get('wish-view'),
    saved = get('saved');
  const key = 'winter-wishes';
  function load() {
    const items = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(items)) throw Error();
    return items;
  }
  function page(showList) {
    saved.hidden = true;
    view.textContent = showList ? 'Загадать желание' : 'Мои желания';
    get('wish-title').textContent = showList ? 'Мои желания' : 'Загадать желание';
    list.hidden = !showList;
    form.hidden = showList;
    if (showList) {
      list.replaceChildren();
      try {
        const items = load();
        if (!items.length) list.textContent = 'Вы пока не загадали ни одного желания.';
        items
          .slice()
          .reverse()
          .forEach((text) => {
            const p = document.createElement('p');
            p.textContent = text;
            list.append(p);
          });
      } catch {
        list.textContent = 'Не удалось прочитать желания. Проверьте настройки браузера.';
      }
    }
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    if (!showList) field.focus();
  }
  get('wish').onclick = () => page(false);
  get('open-wishes').onclick = () => page(true);
  dialog.querySelector('[data-close]').onclick = () => dialog.close();
  view.onclick = () => page(list.hidden);
  form.noValidate = true;
  field.oninput = () => field.setCustomValidity('');
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!field.value.trim()) {
      field.setCustomValidity('Напишите своё желание.');
      return field.reportValidity();
    }
    try {
      localStorage.setItem(key, JSON.stringify([...load(), field.value.trim()]));
      field.value = '';
      form.hidden = true;
      get('wish-title').textContent = 'Желание сохранено!';
      saved.textContent = 'Пусть оно сбудется в новом году!';
      view.focus();
    } catch {
      saved.textContent = 'Не удалось сохранить желание. Проверьте, разрешено ли хранение данных в браузере.';
    }
    saved.hidden = false;
    saved.classList.add('pulse');
  };
})();
