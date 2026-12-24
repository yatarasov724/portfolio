// Сравнение просмотренных участков. Данные берутся у бота на этом компьютере.
const say = (message) => { document.getElementById("message").textContent = message; };
const money = (rub) => rub ? `${(rub / 1e6).toLocaleString("ru", { maximumFractionDigits: 2 })} млн ₽` : "—";

// Доля набранного от доступного: у участков разное число пунктов с данными.
const share = (p) => p.max_total ? p.score / p.max_total : 0;

// ключ сортировки; без значения — всегда в конце
const COLUMNS = [
  { title: "Участок", key: null },
  { title: "Итог", key: (p) => p.order * 1000 + (p.low_data ? 500 : 0) - 100 * share(p) },
  { title: "Баллы", key: (p) => (p.low_data ? 500 : 0) - 100 * share(p) },     // мало данных — в конце
  { title: "Цена", key: (p) => p.price_rub },
  { title: "За сотку", key: (p) => p.per_sot },
  { title: "Площадь", key: (p) => p.area_sot },
  { title: "Дорога", key: (p) => p.commute_min },
  { title: "Смотрели", key: null },
  { title: "", key: null },
];

let plots = [];
let sortBy = 1;

function row(p) {
  const tr = node("tr");
  const name = node("td");
  name.append(/^https?:/.test(p.url) ? link(p.title, p.url) : p.title);
  name.append(node("small", `${p.source}${p.added ? " · в Telegram" : ""}`));

  const status = node("td");
  status.append(node("span", p.status, `badge ${p.tone}`));
  if (p.problems.length) status.append(node("small", p.problems.join("; "), "bad"));

  const score = node("td", `${p.score} из ${p.max_total}`, "num");
  const meter = node("div", undefined, `meter ${p.tone}`);
  const fill = node("i");
  fill.style.width = `${Math.round(100 * share(p))}%`;
  meter.append(fill);
  score.append(meter, node("small", `по данным ${p.known}`));

  const price = node("td", money(p.price_rub), "num");
  if (p.price_note) price.append(node("small", p.price_note));

  const drive = p.commute_min
    ? `${Math.round(p.commute_min)} мин${p.commute_km ? ` · ${Math.round(p.commute_km)} км` : ""}` : "—";

  const remove = node("button", "Убрать", "ghost");
  remove.type = "button";
  remove.addEventListener("click", async () => {
    if (!confirm(`Убрать «${p.title}» из списка?`)) return;
    const reply = await ask("/remove", { key: p.key }, say);
    if (reply) load();
  });
  const actions = node("td");
  actions.append(remove);

  tr.append(name, status, score, price,
    node("td", p.per_sot ? `${Math.round(p.per_sot / 1000)} тыс` : "—", "num"),
    node("td", p.area_sot ? `${p.area_sot} сот` : "—", "num"),
    node("td", drive, "num"), node("td", p.checked, "num"), actions);
  return tr;
}

function draw() {
  const key = COLUMNS[sortBy].key;
  const value = (p) => key(p) ?? Infinity;
  const sorted = [...plots].sort((a, b) => value(a) - value(b) || share(b) - share(a));
  document.getElementById("rows").replaceChildren(...sorted.map(row));
  document.getElementById("head").replaceChildren(...COLUMNS.map((column, index) => {
    const th = node("th");
    if (!column.key) {
      th.textContent = column.title;
      return th;
    }
    const button = node("button", column.title);
    button.type = "button";
    button.addEventListener("click", () => { sortBy = index; draw(); });
    if (index === sortBy) th.setAttribute("aria-sort", "ascending");
    th.append(button);
    return th;
  }));
}

async function load() {
  const reply = await ask("/plots", {}, say);
  if (!reply) return;
  plots = reply.plots;
  say(plots.length
    ? `Участков: ${plots.length}. Нажмите на название столбца, чтобы отсортировать.`
    : "Пока пусто: откройте объявление и нажмите значок расширения.");
  document.getElementById("table").hidden = !plots.length;
  draw();
}

load();
