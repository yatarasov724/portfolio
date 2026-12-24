// Настройки поиска. Значения проверяет и хранит бот на этом компьютере — те же, что в Telegram.
const el = (id) => document.getElementById(id);
const SAVED = "Подействует при следующей проверке участка.";
const TOAST_MS = 5000;
let current;                                     // последний ответ бота
let tab = location.hash.slice(1) || "plot";
let hiding;

function say(message, passing) {
  clearTimeout(hiding);
  el("message").textContent = message;
  if (passing) hiding = setTimeout(() => { el("message").textContent = ""; }, TOAST_MS);
}

function button(text, onClick, className) {
  const element = node("button", text, className);
  element.type = "button";
  element.addEventListener("click", onClick);
  return element;
}

async function send(path, body, error) {
  error.textContent = "";
  const reply = await ask(path, body, say);
  if (!reply) return;
  if (reply.screen) render(reply.screen);
  if (reply.ok) return say(`${reply.message}. ${SAVED}`, true);
  // после перерисовки строка новая — ошибку показываем у неё
  const target = body.key ? document.querySelector(`[data-error="${CSS.escape(body.key)}"]`) : null;
  (target || error).textContent = reply.message;
  say("Не сохранено.", true);
}

const save = (item, change, error) => send("/settings/change", { key: item.key, ...change }, error);

function toggle(item, error) {
  const box = node("input", undefined, "switch");
  box.type = "checkbox";
  box.setAttribute("role", "switch");
  box.title = item.title;
  box.checked = item.value;
  box.addEventListener("change", () => save(item, { value: box.checked }, error));
  const label = node("label", undefined, "check");
  if (item.kind === "member") label.append(node("span", item.value ? "отсеивать" : "только показать"));
  label.append(box);
  return label;
}

function choice(item, error) {
  const group = node("div", undefined, "segmented");
  group.setAttribute("role", "radiogroup");
  group.setAttribute("aria-label", item.title);
  for (const option of item.choices) {
    const choose = button(option.title, () => {
      if (option.value !== item.value) save(item, { value: option.value }, error);
    });
    choose.setAttribute("role", "radio");
    choose.setAttribute("aria-checked", String(option.value === item.value));
    group.append(choose);
  }
  return group;
}

function field(item, error) {
  const input = node("input");
  input.type = "text";
  input.value = item.input;
  input.title = item.title;
  input.addEventListener("change", () => save(item, { text: input.value }, error));
  input.addEventListener("keydown", (event) => { if (event.key === "Enter") input.blur(); });
  const box = node("label", undefined, "field");
  box.append(input, node("span", item.unit, "unit"));
  return box;
}

function place(item, error) {
  const chosen = link(item.shown, item.map, "place");
  const form = node("form", undefined, "controls");
  const input = node("input");
  input.type = "text";
  input.placeholder = "Посёлок, улица или станция";
  const submit = node("button", "Найти", "ghost");
  const found = node("div", undefined, "places");
  form.append(input, submit);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.textContent = "";
    const reply = await ask("/places", { query: input.value }, say);
    if (!reply) return;
    if (!reply.ok) error.textContent = reply.message;
    found.replaceChildren(...(reply.places || []).map((p) => {
      const line = node("div");
      line.append(link("на карте", p.map), button(p.name,
        () => save(item, { value: { lat: p.lat, lon: p.lon, name: p.name } }, error), "ghost"));
      return line;
    }));
  });
  return [chosen, form, found];
}

function control(item, error) {
  if (item.kind === "bool" || item.kind === "member") return [toggle(item, error)];
  if (item.kind === "choice") return [choice(item, error)];
  if (item.kind === "location") return place(item, error);
  return [field(item, error)];
}

// Настройки с общим row (режим и расстояние) стоят в одной строке.
function rows(items) {
  const found = new Map();
  for (const item of items) {
    const id = item.row || item.key;
    if (!found.has(id)) found.set(id, []);
    found.get(id).push(item);
  }
  return [...found.values()].map((parts) => {
    const line = node("div", undefined, `row${parts.some((p) => p.changed) ? " changed" : ""}`);
    const controls = node("div", undefined, "controls");
    const extra = [];
    line.append(node("span", parts[0].title, "name"), controls);
    for (const item of parts) {
      const error = node("p", "", "error");
      error.dataset.error = item.key;
      if (item.changed) {
        const reset = button("вернуть", () => send("/settings/reset", { key: item.key }, error), "link reset");
        reset.title = "Вернуть значение из профиля";
        controls.append(reset);
      }
      const [first, ...rest] = control(item, error);
      controls.append(first);
      // у места — поиск и найденные варианты; поиск встаёт в ту же строку, варианты ниже
      for (const part of rest) (part.tagName === "FORM" ? controls : { append: (x) => extra.push(x) }).append(part);
      if (item.note) extra.push(node("p", item.note, "note"));
      extra.push(error);
    }
    line.append(...extra);
    return line;
  });
}

function show(id) {
  tab = id;
  history.replaceState(null, "", `#${id}`);
  for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== id;
}

function render(screen) {
  current = screen;
  const groups = new Map(screen.groups.map((g) => [g.id, g]));
  if (!screen.tabs.some((t) => t.id === tab)) tab = screen.tabs[0].id;
  el("summary").textContent = screen.summary;
  el("groups").replaceChildren(...screen.tabs.map((t) => {
    const panel = node("div");
    panel.dataset.panel = t.id;
    panel.append(...t.groups.map((id) => {
      const group = groups.get(id);
      const card = node("section", undefined, "card");
      card.append(node("h2", group.title));
      if (group.hint) card.append(node("p", group.hint));
      card.append(...rows(group.items));
      return card;
    }));
    return panel;
  }));
  // на вкладке — сколько в ней изменённых настроек
  const changed = (t) => t.groups.reduce((n, id) => n + groups.get(id).items.filter((i) => i.changed).length, 0);
  tabs(el("tabs"), screen.tabs.map((t) => ({ id: t.id, title: t.title, count: changed(t) })), tab, show);
  show(tab);
  el("all").hidden = false;
}

el("all").addEventListener("click", () => {
  if (confirm("Вернуть все настройки к значениям из профиля?")) send("/settings/reset", {}, el("message"));
});

window.addEventListener("hashchange", () => {
  tab = location.hash.slice(1);
  if (current) render(current);
});

async function load() {
  const screen = await ask("/settings", {}, say);
  if (!screen) return;
  render(screen);
  say("");
}

load();
