// Мелкие общие кусочки интерфейса. Тексты со страниц вставляются только как текст.
function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function link(text, href, className) {
  const element = node("a", text, className);
  if (/^https?:|^[a-z]+\.html$/.test(href)) element.href = href;
  element.target = "_blank";
  element.rel = "noreferrer";
  return element;
}

// Полоска из пяти делений для оценки 1–5; 0 — оценить нечем, все деления пустые.
function bar5(score) {
  const bar = node("span", undefined, `bar5${score <= 2 ? " low" : score === 3 ? " mid" : ""}`);
  bar.setAttribute("aria-label", score ? `${score} из 5` : "нет оценки");
  for (let i = 1; i <= 5; i++) bar.append(node("i", undefined, i <= score ? "on" : ""));
  return bar;
}

// Вкладки: items = [{id, title, count}]; onSelect(id) показывает нужную часть.
function tabs(container, items, active, onSelect) {
  const select = (id, focus) => {
    tabs(container, items, id, onSelect);
    onSelect(id);
    if (focus) container.querySelector('[aria-selected="true"]').focus();
  };
  container.replaceChildren(...items.map((item, index) => {
    const button = node("button", item.title);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(item.id === active));
    button.tabIndex = item.id === active ? 0 : -1;
    button.dataset.tab = item.id;
    if (item.count) button.append(node("span", String(item.count), "count"));
    button.addEventListener("click", () => select(item.id));
    button.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (step) select(items[(index + step + items.length) % items.length].id, true);
    });
    return button;
  }));
}
