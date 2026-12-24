// Открытие окна расширения = «проверить эту страницу». В Telegram — только по кнопке.
const POLL_MS = 1500;
const el = (id) => document.getElementById(id);
const say = (message, tone = "") => {
  el("message").textContent = message;
  el("message").className = `badge ${tone}`;
};

function list(id, lines) {
  el(id).replaceChildren(...lines.map((line) => node("li", line)));
  const head = el(`${id}Head`);
  if (head && id !== "nearby") head.hidden = !lines.length;
}

let page;                 // данные открытой страницы
let run = 0;              // номер проверки: ответы старой не должны перетирать новую
let tab = "summary";      // открытая вкладка разбора

function show(id) {
  tab = id;
  for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== id;
}

function criterion(c) {
  const item = node("li");
  const guessed = c.available !== false && !c.known;        // у пустого пункта пометки «(?)» нет
  item.append(bar5(c.score), node("b", `${c.title}${guessed ? " (?)" : ""}`), node("small", c.reason));
  return item;
}

// «Аптека — 650 м пешком» → две колонки; последняя строка — пояснение о способе измерения.
function surrounding(line) {
  const [title, ...rest] = line.split(" — ");
  if (!rest.length || title === "Пешком") return node("li", line, "note");
  const item = node("li");
  item.append(node("span", title), node("span", rest.join(" — ")));
  return item;
}

// Блок о настоящих продажах: цифры, что из них следует и откуда они.
function sales(market) {
  el("market").hidden = !market;
  if (!market) return;
  el("marketTitle").textContent = market.title;
  el("marketRows").replaceChildren(...market.rows.map(([label, value]) => {
    const item = node("li");
    item.append(node("span", label), node("span", value));
    return item;
  }));
  el("marketPoints").replaceChildren(...market.points.map((point) => node("li", point)));
  el("marketNote").textContent = market.note;
}

function render(job, view, checkedAt) {
  say(view.head, view.tone);
  list("lines", []);
  el("verdict").className = `card ${view.tone}`;
  el("total").textContent = view.total;
  el("score").textContent = `из ${view.max_total}${view.preliminary ? " · оценка предварительная" : ""}`;
  el("meter").style.width = `${view.max_total ? Math.round((100 * view.total) / view.max_total) : 0}%`;
  el("known").textContent = view.known;
  el("title").textContent = view.title;
  el("facts").replaceChildren(...view.facts.map((fact) => node("span", fact)));
  el("history").textContent = view.history;
  el("history").hidden = !view.history;
  list("reasons", view.reasons);
  sales(view.market);
  list("pros", view.pros);
  list("cons", view.cons);
  list("missing", view.missing);
  if (view.cadastral) el("number").value = view.cadastral;
  el("criteria").replaceChildren(...view.criteria.map(criterion));
  el("nearbyHead").hidden = view.nearby.length > 0;
  el("nearby").replaceChildren(...view.nearby.map(surrounding));
  list("flags", view.flags);
  list("checks", view.checks);

  el("checkedAt").textContent = checkedAt ? `Проверено в ${checkedAt}` : "";

  const button = el("add");
  button.disabled = Boolean(view.added);
  el("note").textContent = view.added;
  button.onclick = async () => {
    button.disabled = true;
    el("note").textContent = "Добавляю…";
    const reply = await ask("/add", { job }, say);
    el("note").textContent = reply ? reply.message : "Не добавлено.";
    button.disabled = Boolean(reply && reply.ok);
  };
  tabs(el("tabs"), [
    { id: "summary", title: "Итог" },
    { id: "criteria", title: "Оценка" },
    { id: "around", title: "Что рядом" },
    { id: "checks", title: "Проверить", count: view.flags.length },
  ], tab, show);
  show(tab);
  el("slot").append(el("numberForm"));    // на вкладке «Итог», рядом с тем, чего не хватает
  el("report").hidden = false;
}

async function check(body) {
  const current = ++run;
  el("lines").after(el("numberForm"));    // пока разбора нет, поле видно вверху
  el("report").hidden = true;
  say("Отправляю боту…");
  const started = await ask("/check", body, say);
  if (!started || current !== run) return;
  el("numberForm").hidden = false;
  list("lines", started.lines || []);
  if (!started.ok) return say(started.message, "warn");
  say("Проверяю… По новому месту это может занять пару минут.");
  for (;;) {
    const reply = await ask("/result", { job: started.job }, say);
    if (!reply || current !== run) return;
    if (reply.state === "done") return render(started.job, reply.view, reply.checked_at);
    if (reply.state !== "running") return say(reply.message, "bad");
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

el("numberForm").addEventListener("submit", (event) => {
  event.preventDefault();
  check({ ...page, cadastral: el("number").value.trim() });
});

// Готовый разбор бот помнит; эта кнопка заставляет проверить участок ещё раз.
el("again").addEventListener("click", () => check({ ...page, fresh: true }));

async function main() {
  try {
    const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
    [{ result: page }] = await chrome.scripting.executeScript({ target: { tabId: active.id }, func: collectPage });
  } catch {
    return say("Эту страницу прочитать нельзя. Откройте объявление и нажмите значок ещё раз.", "warn");
  }
  check(page);
}

main();
