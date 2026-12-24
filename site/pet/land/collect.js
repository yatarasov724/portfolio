// Выполняется на открытой странице объявления. Только читает то, что на ней есть;
// никуда не переходит и ничего не нажимает. Разбор — в боте (landbot/pages.py).
function collectPage() {
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const text = (node) => (node.getAttribute("content") || node.innerText || node.textContent || "").trim();
  const meta = {};
  for (const name of ["description", "og:title", "og:description"]) {
    const node = document.querySelector(`meta[name="${name}"], meta[property="${name}"]`);
    if (node) meta[name] = node.getAttribute("content") || "";
  }
  const map = document.querySelector("[data-map-lat][data-map-lon]");
  // Кусочки кода страницы рядом с координатами и кадастровым номером: в видимом тексте их
  // часто нет. Из них берётся метка объекта на карте.
  const source = document.documentElement.innerHTML;
  const hints = [];
  let next = 0;
  for (const m of source.matchAll(/\b5[4-8]\.\d{4,}|cadastral|кадастр/gi)) {
    if (m.index < next) continue;
    hints.push(source.slice(Math.max(0, m.index - 200), m.index + 200));
    next = m.index + 200;
    if (hints.length >= 40) break;
  }
  return {
    hints,
    url: location.href,
    title: document.title,
    headings: all("h1").map(text).slice(0, 3),
    meta,
    price: all('[itemprop="price"], [data-marker="item-view/item-price"], [data-testid="price-amount"]')
      .map(text).slice(0, 5),
    description: all('[itemprop="description"], [data-marker="item-view/item-description"], ' +
      '[data-name="Description"], [data-testid="object-description"]').map(text).slice(0, 5),
    jsonld: all('script[type="application/ld+json"]').map((n) => n.textContent.slice(0, 50000)).slice(0, 10),
    selection: String(window.getSelection()),
    coords: map ? [map.getAttribute("data-map-lat"), map.getAttribute("data-map-lon")] : [],
    text: (document.body ? document.body.innerText : "").slice(0, 200000),
  };
}
