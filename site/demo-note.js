// Одно сообщение «Недоступно в демо» для прототипов обоих кейсов
(() => {
  // пришли с английской версии сайта: шапка демо тоже на английском, и «назад» ведёт туда же
  const en = document.referrer.startsWith(location.origin + '/en/');
  if (en) {
    const EN = {
      '← К кейсу': '← Back to case', 'Сбросить': 'Reset', 'Демо · данные выдуманные': 'Demo · made-up data · in Russian',
      'Aegis AI · интерактивное демо · все данные вымышленные': 'Aegis AI · interactive demo · all data is made up',
      'Состояния…': 'States…', 'Длинный запрос (пример)': 'Long request (example)', 'Данные не получены': 'Data not received',
      'Отказ на запрос': 'Request declined', 'Ошибка авторизации LLM': 'LLM authorization error', 'Внутренняя ошибка': 'Internal error',
      'Нет данных от платформы': 'No data from the platform', 'Уведомление об ошибке': 'Error notification', 'Ассистент не настроен': 'Assistant not configured',
      'Прототип доступен на компьютере': 'The prototype is available on a computer',
    };
    for (const node of document.querySelectorAll('.top a, .top .mid, .top option, .top button, .stub')) node.textContent = EN[node.textContent.trim()] ?? node.textContent;
    document.getElementById('states')?.setAttribute('aria-label', 'States');
    document.title = document.title.replace('Агроплатформа', 'Agro Platform').replace('интерактивное демо', 'interactive demo');
    const back = document.querySelector('.top a');
    back.href = '/en/' + back.hash;
  }
  const el = document.createElement('div'); let timer;
  el.setAttribute('role', 'status');
  el.style.cssText = 'position:fixed;left:50%;top:68px;transform:translate(-50%,-8px);z-index:100;background:rgba(22,24,28,.94);color:#fff;border-radius:10px;padding:11px 18px;font:500 14px/20px system-ui,sans-serif;white-space:nowrap;box-shadow:0 8px 24px #0004;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s';
  document.body.append(el);
  window.demoNote = () => {
    el.textContent = en ? 'Not available in the demo' : 'Недоступно в демо'; el.style.opacity = 1; el.style.transform = 'translate(-50%,0)';
    clearTimeout(timer); timer = setTimeout(() => { el.style.opacity = 0; el.style.transform = 'translate(-50%,-8px)'; el.textContent = ''; }, 2200);
  };
})();
