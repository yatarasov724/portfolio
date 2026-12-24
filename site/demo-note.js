// Одно сообщение «Недоступно в демо» для прототипов обоих кейсов
(() => {
  const el = document.createElement('div'); let timer;
  el.setAttribute('role', 'status');
  el.style.cssText = 'position:fixed;left:50%;top:68px;transform:translate(-50%,-8px);z-index:100;background:rgba(22,24,28,.94);color:#fff;border-radius:10px;padding:11px 18px;font:500 14px/20px system-ui,sans-serif;white-space:nowrap;box-shadow:0 8px 24px #0004;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s';
  document.body.append(el);
  window.demoNote = () => {
    el.textContent = 'Недоступно в демо'; el.style.opacity = 1; el.style.transform = 'translate(-50%,0)';
    clearTimeout(timer); timer = setTimeout(() => { el.style.opacity = 0; el.style.transform = 'translate(-50%,-8px)'; el.textContent = ''; }, 2200);
  };
})();
