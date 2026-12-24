'use strict';
// Экраны и сценарии повторяют макеты продукта. Чего в макетах нет, помечено «недоступно в демо».
const $ = (s, r = document) => r.querySelector(s);
const screen = $('#screen');

/* ---------- карта: спутниковые снимки, единица карты = пиксель тайла 14-го уровня ---------- */
const TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile';
const OX = 9992 * 256, OY = 5349 * 256;
const HOME = { x: 0, y: 420, w: 1100, h: 1100 };
let vb = { ...HOME };
function tiles(x, y, w, h, z) {
  const t = 256 * 2 ** (14 - z); let out = '';
  for (let i = Math.floor((OX + x) / t); i * t < OX + x + w; i++) for (let j = Math.floor((OY + y) / t); j * t < OY + y + h; j++)
    out += `<image href="${TILES}/${z}/${j}/${i}" x="${i * t - OX}" y="${j * t - OY}" width="${t * 1.002}" height="${t * 1.002}"/>`;
  return out;
}
function paintTiles() {
  const svg = $('.map > svg', screen); if (!svg) return;
  const g = svg.querySelector('.tiles'), { width, height } = svg.getBoundingClientRect(); if (!width) return;
  const k = Math.max(width / vb.w, height / vb.h), w = width / k, h = height / k;
  svg.style.setProperty('--px', 1 / k); // подписи на карте не растут вместе с приближением
  const z = Math.min(17, Math.max(11, Math.round(14 + Math.log2(k * Math.min(devicePixelRatio, 2)) - .2)));
  const html = tiles(vb.x + (vb.w - w) / 2, vb.y + (vb.h - h) / 2, w, h, z);
  if (g.dataset.html !== html) { g.innerHTML = html; g.dataset.html = html; }
}

/* ---------- данные ---------- */
const CROPS = { 'Пшеница': '#e0655f', 'Кукуруза': '#f0b429', 'Чистый пар': '#9aa3b2', 'Рожь': '#c6e053', 'Ячмень': '#57b847', 'Подсолнечник': '#f58a1f', 'Соя': '#8a63d2', 'Горох': '#3bbfa0', 'Люцерна': '#6aa9d8', 'Без культуры': '#c5cbd5' };
const FIELDS = [ // контуры размечены по снимку
  ['Северное поле', 'Пшеница', 101, '452,713 635,722 625,750 575,778 650,742 678,745 668,880 600,970 295,900 335,860 390,745', '18 апр', '12 авг', 48],
  ['Заречное', 'Кукуруза', 86, '232,634 348,582 465,602 385,745 340,785 275,770 272,787 340,790 300,855 262,822 125,810', '02 мая', '28 сен', 68],
  ['Дальнее', 'Чистый пар', 63, '770,862 1012,912 993,1015 960,1105 895,1055 742,1003', '—', '—', 0],
  ['Ольховое', 'Рожь', 78, '690,1003 893,1058 1048,1185 1008,1222 890,1195 840,1170 660,1112', '01 апр', '25 июл', 38],
  ['Луговое', 'Ячмень', 42, '425,1060 675,1130 668,1163 412,1122', '14 апр', '29 июл', 41],
  ['Красногвардейское', 'Подсолнечник', 55, '412,1127 670,1167 655,1287 535,1282 400,1188', '06 мая', '22 сен', 29],
  ['Южное', 'Соя', 64, '18,1032 110,1003 288,1145 132,1250', '10 мая', '20 сен', 24],
  ['Клин у балки', 'Горох', 38, '132,1255 295,1150 445,1228 355,1325 210,1375', '18 апр', '27 июл', 27],
  ['Прудовое', 'Кукуруза', 52, '678,1170 915,1210 913,1235 1030,1330 950,1440 768,1298 662,1287', '05 мая', '30 сен', 72],
  ['Берёзовое', 'Ячмень', 47, '515,527 808,560 765,640 718,652 680,672 470,600', '15 апр', '30 июл', 44],
  ['Старый сад', 'Люцерна', 29, '388,497 428,476 515,490 470,598 383,578', '22 апр', '15 сен', 56],
];
const DATES = [['янв', 0], ['2 фев', 0], ['18 фев', .6], ['6 мар', .55], ['3 апр', 0], ['21 апр', .45], ['8 мая', .62], ['3 июн', 0], ['27 июн', .42], ['19 июл', 0], ['21 сен', .5]];
const INDEXES = ['NDVI', 'GNDVI', 'CNDVI', 'EVI', 'NDMI'];
const LAYERS = ['Без слоя', 'Культура', 'Спутник', 'Пожары', 'Кадастр'];
const LABELS = ['Название поля', 'Название культуры', 'Дата сева', 'Дата уборки', 'Урожайность'];
const FERT = ['Аммиачная селитра', 'Карбамид', 'Кальциевая селитра', 'Аммиачная вода'];
const RX_COLORS = { 3: ['#3a84bd', '#00aae6', '#96e7fb'], 5: ['#2a6496', '#3a84bd', '#00aae6', '#4cc8f0', '#96e7fb'], 7: ['#2a6496', '#3a84bd', '#00aae6', '#4cc8f0', '#6fd5f8', '#96e7fb', '#c6f2fd'] };

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => Math.round(n).toLocaleString('ru-RU');
const poly = p => p.trim().split(' ').map(x => x.split(',').map(Number));
const box = p => { const a = poly(p), xs = a.map(v => v[0]), ys = a.map(v => v[1]); return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };
const area = a => Math.abs(a.reduce((s, [x, y], i) => { const [x2, y2] = a[(i + 1) % a.length]; return s + x * y2 - x2 * y; }, 0)) / 2;
// масштаб подобран так, чтобы площади совпадали с экранами кейса
const HA_PER_PX = FIELDS[0][2] / area(poly(FIELDS[0][3]));
const M_PER_PX = Math.sqrt(HA_PER_PX * 1e4);
const hectares = p => Math.max(1, Math.round(area(poly(p)) * HA_PER_PX));

let S, toastTimer;
const fresh = () => ({
  view: 'fields', sel: 0, season: 2023, seasons: [2023, 2024, 2025, 2026], widget: true, q: null, mini: false, miniTech: true, full: false,
  layer: 'NDVI', index: 'NDVI', date: 4, labels: true, label: 'Название культуры', layerOpen: false, legend: true, seasonOpen: false, kebab: null,
  fields: FIELDS.map(([name, crop, ha, pts, sow, harvest, y], id) => ({ id, name, crop, ha, pts, sow, harvest, y, out: id < 2, rx: null })),
  tool: null, measure: [], draft: [], drawn: [], method: null, panel: null, weather: false, windows: 'Сегодня', charts: false,
  rx: null, card: 0, machine: 2, hidden: {}, sinceSow: false,
  rot: freshRot(), rseasons: ROT_SEASONS.map(([t, y, used]) => ({ t, y, used })), rf: null, rfields: [], ryears: [], cell: null, shead: null, info: null, ask: null,
});
const offseason = f => S.season === 2024 && f.out;
const current = () => S.fields.find(f => f.id === S.sel) || S.fields[0];
const vege = f => ((f.id === 0 ? 44 : 38 + (f.id * 13) % 46) / 100).toFixed(2);
function toast(t, ok) { const el = $('#toast'); el.innerHTML = (ok ? icon('ok', 16) : '') + `<span>${esc(t)}</span>`; el.classList.toggle('good', !!ok); el.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2400); }
const soon = () => demoNote();

/* ---------- значки ---------- */
const icon = (n, size = ICONS[n][2]) => `<svg class="i f" viewBox="0 0 ${ICONS[n][0]} ${ICONS[n][0]}" fill="none" aria-hidden="true" ${size ? `style="width:${size}px;height:${size}px"` : ''}>${ICONS[n][1]}</svg>`;
const mapIcon = (n, x, y, size) => `<svg x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}" viewBox="0 0 ${ICONS[n][0]} ${ICONS[n][0]}" fill="none">${ICONS[n][1]}</svg>`;

/* ---------- меню ---------- */
const ROOT = { panel: 'fields', add: 'fields', rx: 'fields' };
const collapsed = () => S.full || (S.view === 'tech' ? S.miniTech : S.mini); // в техкартах меню по умолчанию свёрнуто, как в макете
function menu() {
  const root = ROOT[S.view] || S.view;
  const item = (v, label) => `<button data-go="${v}" class="${root === v ? 'on' : ''}" title="${label}">${icon(v)}<span>${label}</span></button>`;
  $('#menu').innerHTML = `<div class="brand"><button data-mini aria-label="${collapsed() ? 'Развернуть' : 'Свернуть'} меню" aria-expanded="${!collapsed()}">${icon('burger', 16)}</button><span>Агроплатформа</span></div>
    <button data-season-open class="season" aria-expanded="${S.seasonOpen}">${icon('season')}<span>Сезон ${S.season}</span><span class="chev">${icon('right', 12)}</span></button><hr>
    ${item('fields', 'Мои поля')}${item('rotation', 'Севооборот')}${item('tech', 'Техкарта')}${item('monitor', 'Мониторинг техники')}
    ${item('journal', 'Полевой журнал')}${item('org', 'Организация')}
    <button class="ai" data-go="ai"><img class="ava" src="img/ai.png" alt=""><span>Мичурин ИИ<small>Твой личный помощник</small></span></button>
    <button class="user" data-soon><img class="ava" src="img/user.png" alt=""><span>Ярослав<small>ОАО «Ромашка»</small></span></button>`;
  $('#pop').innerHTML = S.seasonOpen ? `<div class="dd"><div class="list">${S.seasons.map(y => `<button data-season="${y}" class="${y === S.season ? 'on' : ''}">Сезон ${y}<small>1 янв – 31 дек ${y}</small></button>`).join('')}</div><button class="add" data-modal="season">Добавить новый сезон</button></div>` : '';
}

/* ---------- список полей ---------- */
const thumb = f => { const b = box(f.pts), s = Math.max(b.w, b.h) * 1.3, x = b.x + b.w / 2 - s / 2, y = b.y + b.h / 2 - s / 2;
  return `<svg class="thumb" viewBox="${x} ${y} ${s} ${s}">${tiles(x, y, s, s, 14)}<polygon points="${f.pts}" fill="rgba(255,255,255,.3)" stroke="#fff" stroke-width="${s / 30}"/></svg>`; };
const sub = f => `${offseason(f) ? 'Вне сезона' : f.crop}<em></em>${f.ha} га`;
const row = f => `<div class="row ${f.id === S.sel ? 'on' : ''}"><button class="pick" data-field="${f.id}">${thumb(f)}<span><b>${esc(f.name)}</b><small>${sub(f)}</small></span></button>
  <button class="dots" data-kebab="${f.id}" aria-label="Действия с полем">${icon('kebab')}</button>${S.kebab === f.id ? `<div class="menu-pop"><button data-modal="rename">Редактировать</button><button data-modal="delete">Удалить</button></div>` : ''}</div>`;
function sown() {
  const total = S.fields.reduce((s, f) => s + f.ha, 0), used = S.fields.filter(f => !offseason(f) && f.crop !== 'Без культуры').reduce((s, f) => s + f.ha, 0);
  const by = {}; S.fields.forEach(f => { if (!offseason(f)) by[f.crop] = (by[f.crop] || 0) + f.ha; });
  return `<small>Засеяно: ${used} га из ${total} га</small><div class="bar">${Object.entries(by).map(([c, h]) => `<i style="flex:${h};background:${CROPS[c]}" title="${c}: ${h} га"></i>`).join('')}</div>`;
}
const sidebar = () => `<section class="panel side"><div class="ph"><h1>Мои поля</h1>${sown()}</div><div class="scroll list">${S.fields.map(row).join('')}</div>
  <div class="foot"><button class="btn" data-go="add">Добавить поле</button></div></section>`;

/* ---------- растр индекса ---------- */
const cache = new Map();
function noise(seed) {
  const r = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return n - Math.floor(n); };
  const t = v => v * v * (3 - 2 * v);
  return (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = t(x - i), v = t(y - j);
    return (r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v; };
}
function raster(f, index, date) {
  const key = [f.pts, index, date].join('|'); if (cache.has(key)) return cache.get(key);
  const b = box(f.pts), c = document.createElement('canvas'), px = 3; c.width = Math.ceil(b.w / px); c.height = Math.ceil(b.h / px);
  const g = c.getContext('2d'), m = INDEXES.indexOf(index) + 1;
  const base = noise(f.id * 9 + m + date), fine = noise(f.id * 5 + m * 3), cloud = noise(date * 31 + 7), clouds = DATES[date][1];
  const stops = [[194, 34, 34], [255, 102, 34], [255, 221, 51], [136, 204, 51], [23, 119, 23]];
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const wx = b.x + x * px, wy = b.y + y * px;
    if (clouds && cloud(wx / 60, wy / 50) * .8 + cloud(wx / 20, wy / 20) * .2 < clouds) { g.fillStyle = '#c2c4c6'; g.fillRect(x, y, 1, 1); continue; }
    let v = base(wx / 70, wy / 70) * .75 + fine(wx / 16, wy / 16) * .25 + (date - 4) * .015;
    v = Math.min(.999, Math.max(0, (v - .2) * 1.6)) * 4;
    const i = Math.floor(v), t = v - i;
    g.fillStyle = `rgb(${stops[i].map((s, k) => Math.round(s + (stops[i + 1][k] - s) * t))})`; g.fillRect(x, y, 1, 1);
  }
  const url = c.toDataURL(); cache.set(key, url); return url;
}
const image = (f, index, date) => { const b = box(f.pts); return `<clipPath id="cp"><polygon points="${f.pts}"/></clipPath><image href="${raster(f, index, date)}" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" preserveAspectRatio="none" clip-path="url(#cp)" style="image-rendering:pixelated"/>`; };
const big = (x, y, t) => `<text class="val" x="${x}" y="${y}">${t}</text>`;

/* ---------- карта ---------- */
function focusField(f) { const b = box(f.pts), s = Math.max(b.w, b.h, 180) * 2.2; vb = { x: b.x + b.w / 2 - s / 2, y: b.y + b.h / 2 - s / 2, w: s, h: s }; }
const isIndex = () => INDEXES.includes(S.layer);
const labelText = f => ({ 'Название поля': f.name, 'Название культуры': f.crop, 'Дата сева': f.sow, 'Дата уборки': f.harvest, 'Урожайность': f.y ? f.y + ' ц/га' : '—' }[S.label]);
function zones(f, n) {
  const b = box(f.pts), col = RX_COLORS[n];
  const wave = a => `M${b.x} ${b.y + b.h * a} C ${b.x + b.w * .3} ${b.y + b.h * (a - .12)}, ${b.x + b.w * .65} ${b.y + b.h * (a + .14)}, ${b.x + b.w} ${b.y + b.h * (a - .03)} V ${b.y + b.h + 9} H ${b.x}Z`;
  return `<clipPath id="cp"><polygon points="${f.pts}"/></clipPath><g clip-path="url(#cp)"><polygon points="${f.pts}" style="fill:${col[n - 1]};stroke:none"/>${col.slice(0, -1).reverse().map((c, i) => `<path d="${wave((i + 1) / n)}" fill="${c}"/>`).join('')}</g>`;
}
function fieldShapes() {
  const culture = S.layer === 'Культура';
  return S.fields.map(f => {
    const on = f.id === S.sel, c = CROPS[offseason(f) ? 'Без культуры' : f.crop];
    const style = culture ? `style="fill:${c}88;stroke:${c}"` : isIndex() && on && !offseason(f) ? 'style="fill:transparent"' : '';
    let out = `<polygon points="${f.pts}" data-field="${f.id}" class="${on ? 'on' : ''}" ${style}><title>${esc(f.name)}</title></polygon>`;
    if (culture && S.labels) { const b = box(f.pts); out += `<text class="lbl" style="font-size:${vb.w / 58}px" x="${b.x + b.w / 2}" y="${b.y + b.h / 2}">${esc(labelText(f))}</text>`; }
    return out;
  }).join('');
}
function mapSvg(mode) {
  let inner = '<g class="tiles"></g>';
  if (mode === 'rx') {
    const f = current(), r = S.rx;
    if (r && r.done) inner += zones(f, r.zones);
    else if (r && r.date !== '') inner += image(f, 'NDVI', +r.date);
    inner += `<polygon points="${f.pts}" class="on" style="fill:${r && (r.done || r.date !== '') ? 'none' : ''}"/>`;
    if (r && !r.done && r.date !== '') { const b = box(f.pts); inner += big(b.x + b.w / 2, b.y + b.h / 2, vege(f)); }
  } else if (mode === 'add') {
    const shape = (pts, fill) => `<polygon points="${pts.join(' ')}" style="stroke-dasharray:6 5;pointer-events:none;${fill ? 'fill:rgba(255,255,255,.2)' : ''}"/>`;
    inner += S.fields.map(f => `<polygon points="${f.pts}" style="fill:none;opacity:.45"/>`).join('') + S.drawn.map(d => shape(d.pts.split(' '), true)).join('');
    if (S.draft.length > 1) inner += shape(S.draft, true);
    inner += S.drawn.flatMap(d => d.pts.split(' ')).map(p => { const [x, y] = p.split(','); return `<circle cx="${x}" cy="${y}" r="${vb.w / 110}" fill="#fff" style="pointer-events:none"/>`; }).join('');
    inner += S.draft.map((p, i) => { const [x, y] = p.split(','); return `<circle cx="${x}" cy="${y}" r="${vb.w / (i ? 110 : 75)}" fill="#fff" ${i ? '' : `data-close stroke="#00aae6" stroke-width="${vb.w / 260}"`}/>`; }).join('');
  } else {
    const f = current(), show = isIndex() && !offseason(f);
    if (show) inner += image(f, S.layer, S.date);
    if (S.layer !== 'Без слоя') inner += fieldShapes();
    if (show) { const b = box(f.pts); inner += big(b.x + b.w / 2, b.y + b.h / 2, vege(f)); }
  }
  if (S.tool && S.measure.length) {
    const pts = S.measure.map(p => p.join(',')).join(' ');
    inner += `<${S.tool === 'plan' ? 'polygon' : 'polyline'} points="${pts}" style="fill:${S.tool === 'plan' ? 'rgba(255,255,255,.18)' : 'none'};stroke:#fff;stroke-width:2;stroke-dasharray:4 4;vector-effect:non-scaling-stroke;pointer-events:none"/>`
      + S.measure.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${vb.w / 140}" fill="#fff" style="pointer-events:none"/>`).join('');
  }
  return inner;
}
function measureText() {
  if (S.measure.length < 2) return 'Кликните, чтобы начать измерение';
  if (S.tool === 'plan') return S.measure.length < 3 ? 'Отметьте ещё точку' : `Площадь: ${fmt(area(S.measure) * HA_PER_PX)} га`;
  const m = S.measure.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - S.measure[i][0], p[1] - S.measure[i][1]), 0) * M_PER_PX;
  return `Расстояние: ${(m / 1000).toFixed(2).replace('.', ',')} км`;
}
const layerPanel = () => `<div class="ov layers"><div><h4>Индексы</h4>${INDEXES.map(i => `<button data-layer="${i}" class="${S.layer === i ? 'on' : ''}">${i}</button>`).join('')}</div>
  <div><h4>Слой данных</h4>${LAYERS.map(l => `<button data-layer="${l}" class="${S.layer === l ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div><h4>Подпись <button class="switch ${S.labels ? 'on' : ''}" data-labels aria-label="Показывать подписи"></button></h4>${LABELS.map(l => `<button data-label="${l}" class="${S.label === l ? 'on' : ''}">${l}${S.label === l ? icon('check', 14) : ''}</button>`).join('')}</div></div>`;
function topbar() {
  const timeline = isIndex() ? `<div class="ov timeline"><button class="year" data-season-open>${icon('season')} ${S.season}</button><div class="days">${DATES.map(([d, c], i) =>
    `<button data-date="${i}" class="${i === S.date ? 'on' : ''}" title="${d}${c ? ': облачно' : ''}">${c ? icon('cloud', 20) : d}</button>`).join('')}</div>
    <button class="arrow" data-step="-1" aria-label="Предыдущий снимок">${icon('arrowL')}</button><button class="arrow" data-step="1" aria-label="Следующий снимок">${icon('arrowR')}</button></div>` : '';
  return `<div class="topbar"><button class="ov drop" data-layers aria-expanded="${S.layerOpen}">${S.layer} <b>${icon('down', 20)}</b></button>${timeline}</div>${S.layerOpen ? layerPanel() : ''}`;
}
function controls(mode) {
  let right = `<div class="ov pill"><button data-tool="ruler" class="${S.tool === 'ruler' ? 'on' : ''}" title="Линейка">${icon('ruler')}</button>
    <button data-layers title="Слои">${icon('layers')}</button>${S.tool ? `<button class="plan ${S.tool === 'plan' ? 'on' : ''}" data-tool="plan" title="Планиметр">${icon('plan')}</button>` : ''}</div>
    <div class="ov pill"><button data-zoom="0.75" aria-label="Приблизить">${icon('plus')}</button><button data-zoom="1.33" aria-label="Отдалить">${icon('minus')}</button></div>
    <div class="ov pill"><button data-locate title="Моё местоположение">${icon('locate')}</button></div>`;
  if (mode === 'add') right = `<div class="ov pill"><button data-undo title="Отменить">${icon('undo')}</button>${S.drawn.length ? `<button data-clear title="Удалить">${icon('trash')}</button>` : ''}</div><div class="ov pill"><button data-zoom="0.75" aria-label="Приблизить">${icon('plus')}</button><button data-zoom="1.33" aria-label="Отдалить">${icon('minus')}</button></div><div class="ov pill"><button data-locate title="Моё местоположение">${icon('locate')}</button></div>`;
  return `<div class="right">${right}</div><button class="ov fs" data-full title="${S.full ? 'Свернуть карту' : 'Карта на весь экран'}">${icon(S.full ? 'unfull' : 'full')}</button>`;
}
function legend() {
  if (!S.legend) return `<button class="ov info" data-legend aria-label="Показать легенду">${icon('info', 20)}</button>`;
  if (S.layer === 'Культура') return `<div class="ov legend"><b>Культура</b><button class="x" data-legend aria-label="Закрыть">${icon('closeS')}</button>${[...new Set(S.fields.map(f => offseason(f) ? 'Без культуры' : f.crop))].map(c => `<div>${c}<i style="background:${CROPS[c]}"></i></div>`).join('')}</div>`;
  if (!isIndex()) return '';
  return `<div class="ov legend idx"><b>${S.layer} <span tabindex="0" class="tip">${icon('info')}<span>${S.layer === 'NDVI' ? 'Нормализованный разностный вегетационный индекс. Определяет наличие и состояние растительности, измеряя разницу между ближней инфракрасной и красной зонами спектра. Высокие значения NDVI указывают на густую и здоровую растительность.' : 'Вегетационный индекс по спутниковому снимку.'}</span></span></b><div class="sc"></div><p><span>Низкая</span><span>Высокая</span><span>Облака</span></p></div>`;
}
function map(mode = 'fields') {
  const f = current();
  let ui = controls(mode);
  if (mode === 'fields') {
    ui += topbar() + legend();
    if (offseason(f)) ui += `<div class="ov banner"><button data-join>Добавьте поле в сезон,</button> чтобы получить мультиспектральные индексы</div>`;
    if (S.widget && !S.tool) ui += `<div class="ov widget"><button class="x" data-widget aria-label="Закрыть">${icon('closeS')}</button>${esc(f.name)}<br><button class="more" data-panel="${f.id}">Подробнее ${icon('link')}</button>
      <div><span>${icon('wPartly', 20)} 12°</span><span>${icon('wWind', 20)} 4 м/с</span><span>NDVI ${offseason(f) ? '—' : vege(f)}</span></div></div>`;
  }
  if (S.tool) ui += `<div class="ov hint">${measureText()}</div>`;
  return `<div class="map grow ${mode} ${mode === 'fields' && offseason(f) ? 'off' : ''}"><svg viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" preserveAspectRatio="xMidYMid slice">${mapSvg(mode)}</svg>${ui}<div class="attr">Снимки: Esri, Maxar, Earthstar Geographics</div></div>`;
}

/* ---------- карточка поля ---------- */
const kv = list => `<dl>${list.map(([k, v, c]) => `<div><dt>${k}</dt><dd ${c ? `style="color:${c}"` : ''}>${v}</dd></div>`).join('')}</dl>`;
function weather() {
  const days = [['Понедельник', 'wSun', '12,3°', 'Облачно', 'Без осадков'], ['Вторник', 'wPartly', '12,3°', 'Облачно', 'Без осадков'], ['Среда', 'wRain', '3,3°', 'Дождь', '7 мм'], ['Четверг', 'wRain', '5,1°', 'Дождь', '4 мм'], ['Пятница', 'wPartly', '9,4°', 'Облачно', 'Без осадков']];
  return `<div class="box"><h3>Погода<button data-weather>${S.weather ? 'Свернуть' : 'Развернуть'}</button></h3><p class="geo">${icon('pin', 18)} с. Успенское</p>
    <div class="now"><b>${icon('wPartly', 32)} 12,3°</b>${[['Ветер', '4 м/с'], ['Влажность', '78%'], ['Точка росы', '+14°'], ['Давление', '756 мм'], ['Облачность', '100 %']].map(([k, v]) => `<span><small>${k}</small>${v}</span>`).join('')}</div>
    ${S.weather ? `<div class="daysw"><button data-days="-1" aria-label="Раньше">${icon('left')}</button><div class="days3">${days.map(([d, i, t, s, r]) => `<div><small>${d}</small><p><b>${icon(i, 24)} ${t}</b>${s}</p>${kv([['Ветер', '4 м/с'], ['Порывы ветра', '13,1 м/с'], ['Осадки', r], ['Влажность', '78%'], ['Точка росы', '+14°'], ['Давление', '756 мм'], ['Облачность', '100 %']])}</div>`).join('')}</div><button data-days="1" aria-label="Дальше">${icon('right')}</button></div>` : ''}</div>`;
}
function fieldPanel() {
  const f = current(), slots = ['00:00 - 04:00', '04:00 - 08:00', '08:00 - 12:00', '12:00 - 16:00', '16:00 - 20:00', '20:00 - 00:00'];
  const mark = S.windows === 'Сегодня' ? { 1: '#4cc21a', 4: '#f5222d' } : { 1: '#4cc21a', 2: '#4cc21a', 4: '#f5222d' };
  return `<section class="panel grow field"><div class="ph center"><h1>${esc(f.name)}</h1><button class="x" data-go="fields" aria-label="Закрыть">${icon('close')}</button></div><div class="scroll">
    <div class="two"><div class="box"><h3>Общее состояние поля<button data-charts>Подробнее</button></h3>${kv([['Вегетация', offseason(f) ? '—' : vege(f), '#4cc21a'], ['Влажность почвы', 48 + f.id % 9 + '%', '#f08a3c'], ['Накопленные осадки', 300 - f.id * 6 + ' мм'], ['Суммы эффективных температур', '1521°'], ['Прогноз урожайности', f.y ? f.y - 6 + ' ц/га' : '—', '#f5222d']])}</div>
    <div class="box"><h3>Информация о поле</h3>${kv([['Культура', f.crop], ['Сорт', f.crop === 'Без культуры' ? '—' : 'Обыкновенная'], ['Дата сева', f.sow], ['Дата урожая', f.harvest], ['Плановая урожайность', f.y ? `${fmt(f.y * f.ha)} ц (${f.y} ц/га)` : '—']])}</div></div>
    ${weather()}
    <div class="box"><h3>Окна внесения СЗР<select data-windows aria-label="Период"><option ${S.windows === 'Сегодня' ? 'selected' : ''}>Сегодня</option><option ${S.windows === 'Неделя' ? 'selected' : ''}>Неделя</option></select></h3><p class="muted">Сведения носят рекомендательный характер</p>
      <div class="slots">${slots.map((s, i) => `<span>${s}<i style="--c:${mark[i] || '#dcdfe6'}"></i></span>`).join('')}</div><p class="keyline"><i style="background:#4cc21a"></i>Благоприятные условия <i style="background:#f5222d"></i>Неблагоприятные условия</p></div>
    <div class="box"><h3>Карта предписаний ${info}</h3><div class="rxcards"><button class="plus" data-rx-new="${f.id}" aria-label="Добавить карту предписаний">${icon('plus')}</button>${f.rx ? `<div class="rxcard"><button class="open" data-rx="${f.id}"><b>NDVI</b><span>${dm(f.rx.date)}</span><span>Зон: ${f.rx.zones}</span><small>Создана: ${f.rx.made}</small></button><button class="dots" data-soon aria-label="Действия">${icon('kebab')}</button></div>` : ''}</div></div>
  </div></section>`;
}
const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const NDVI_YEAR = [.12, .14, .22, .44, .68, .82, .74, .41, .24, .21, .17, .13]; // январь…декабрь
const SERIES = { NDVI: ['#a0d911', v => v], GNDVI: ['#237804', v => v * .84 + .02], EVI: ['#fa8c16', v => v * .72], CVI: ['#722ed1', v => v * .91 - .01], NDMI: ['#1890ff', v => v * .66 - .16] };
const SOIL = { '0–70 мм': '#fa8c16', '70–280 мм': '#a0d911', '280–1000 мм': '#1890ff' };
const RAIN = [0, 0, 2, 4, 1, 6, 3, 9, 2, 14, 4, 0, 18, 6, 1, 12, 3, 0, 9, 2, 0, 3, 15, 5, 1, 8, 2, 11, 3, 1, 4, 0, 2, 1, 0, 0];
function soil() { // влажность по слоям, три замера в месяц: дожди сильнее всего меняют верхний слой
  const season = [62, 66, 70, 64, 52, 40, 32, 28, 34, 46, 56, 61];
  const rain = RAIN;
  let top = 60, mid = 58, low = 56;
  return rain.map((r, i) => { const base = season[i / 3 | 0]; top = top * .45 + base * .55 + r - 3; mid = mid * .75 + top * .25; low = low * .9 + mid * .1; return [top, mid, low]; });
}
const SOIL_DATA = soil();
const curve = (f, k) => NDVI_YEAR.map((v, i) => SERIES[k][1](v * (f.id === 0 ? 1 : .9 + (f.id * 7 % 5) * .04)) + (f.id && i > 3 && i < 9 ? (f.id % 3 - 1) * .02 : 0));
const path = (values, x, y) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
const keys = set => `<div class="keys">${Object.entries(set).map(([k, c]) => `<button data-serie="${k}" class="${S.hidden[k] ? 'off' : ''}" style="--c:${c}">${k}</button>`).join('')}</div>`;
function chartBox(title, set, lines, ylabels, xlabels, hover = '') {
  return `<div class="box chartbox"><div class="chead"><h3>${title}</h3>${keys(set)}</div>${chartBody(lines, ylabels, xlabels, hover)}</div>`;
}
function chartBody(lines, ylabels, xlabels, hover = '') {
  return `<div class="plot"><div class="ys">${ylabels.map(t => `<span>${t}</span>`).join('')}</div>
    <div class="area"><svg viewBox="0 0 600 160" preserveAspectRatio="none">${[0, 80, 160].map(y => `<path class="grid" d="M0 ${y}H600"/>`).join('')}${xlabels.map((_, i) => `<path class="grid" d="M${i * 600 / xlabels.length} 0V160"/>`).join('')}${lines}</svg>${hover}</div></div>
    <div class="xs">${xlabels.map(t => `<span>${t}</span>`).join('')}</div>`;
}
const stroke = (d, c) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
function indexChart(f) {
  const set = Object.fromEntries(Object.entries(SERIES).map(([k, [c]]) => [k, c]));
  const x = i => i * 600 / 11, y = v => 80 - v * 80;
  const lines = Object.entries(SERIES).map(([k, [c]]) => S.hidden[k] ? '' : stroke(path(curve(f, k), x, y), c)).join('');
  const hover = `<div class="cols12">${MONTHS.map((m, i) => `<button class="${i > 6 ? 'left' : ''}" aria-label="15 ${m} ${S.season}"><span>15 ${m} ${S.season}${Object.keys(SERIES).map(k => `<i><em>${k}</em>${curve(f, k)[i].toFixed(2)}</i>`).join('')}</span></button>`).join('')}</div>`;
  return chartBox('Индексы', set, lines, ['1', '0.0', '-1'], ['Янв', 'Мар', 'Май', 'Июл', 'Сен', 'Ноя'], hover);
}
function soilChart(f) {
  const x = i => i * 600 / (SOIL_DATA.length - 1), y = v => 160 - v * 1.6;
  const lines = Object.entries(SOIL).map(([k, c], j) => S.hidden[k] ? '' : stroke(path(SOIL_DATA.map(d => d[j] + f.id % 4), x, y), c)).join('');
  return chartBox('Влажность почвы', SOIL, lines, ['100%', '50%', '0'], ['Янв', 'Мар', 'Май', 'Июл', 'Сен', 'Ноя']);
}
const XL = ['Янв', 'Мар', 'Май', 'Июл', 'Сен', 'Ноя'];
const x36 = i => i * 600 / 35;
function rainChart(f) {
  const total = 300 - f.id * 6, daily = SOIL_DATA.length && RAIN, sum = daily.reduce((a, b) => a + b), acc = [];
  daily.reduce((a, r, i) => (acc[i] = a + r * total / sum), 0);
  const set = { 'Накопленные': '#9aa3b2', 'Дневные': '#1890ff' };
  const bars = S.hidden['Дневные'] ? '' : daily.map((r, i) => r ? `<rect x="${x36(i) - 3}" y="${160 - r * 6}" width="6" height="${r * 6}" fill="#1890ff"/>` : '').join('');
  const line = S.hidden['Накопленные'] ? '' : stroke(path(acc, x36, v => 160 - v * .5), '#9aa3b2');
  return chartBox('Накопленные осадки', set, bars + line, ['320 мм', '160 мм', '0'], XL);
}
function tempChart(f) {
  const month = [0, 0, 0, 62, 205, 318, 402, 352, 165, 17, 0, 0], acc = [];
  month.reduce((a, v, i) => (acc[i] = a + v), 0);
  const from = S.sinceSow ? Math.max(0, acc[2]) : 0, values = acc.map(v => Math.max(0, v - from));
  return `<div class="box chartbox"><div class="chead"><h3>Сумма эффективных температур</h3><div class="seg small"><button data-since="0" class="${S.sinceSow ? '' : 'on'}">За весь сезон</button><button data-since="1" class="${S.sinceSow ? 'on' : ''}">С даты сева</button></div></div>
    ${chartBody(stroke(path(values, i => i * 600 / 11, v => 160 - v / 10), '#36cfc9'), ['1600°', '800°', '0'], XL)}</div>`;
}
function yieldChart(f) {
  if (!f.y) return `<div class="box"><h3>Прогноз урожайности</h3><p class="na">Недоступно для текущей культуры</p></div>`;
  const end = f.y - 6, part = [.34, .52, .71, .86, .93, .98, 1, 1, 1];
  const d = part.map((p, i) => `${i ? 'L' : 'M'}${((i + 3) * 600 / 11).toFixed(1)} ${(160 - end * p * 1.6).toFixed(1)}`).join('');
  return `<div class="box chartbox"><div class="chead"><h3>Прогноз урожайности</h3></div>${chartBody(stroke(d, '#ff7a45'), ['100 ц/га', '50 ц/га', '0'], XL)}</div>`;
}
function charts() {
  const f = current(), card = (k, v, c) => `<div class="card"><small>${k}</small><b ${c ? `style="color:${c}"` : ''}>${v}</b></div>`;
  return `<section class="panel grow field"><div class="ph center"><button class="back" data-charts>${icon('left')}Назад</button><h1>Общее состояние поля</h1></div><div class="scroll">
    <div class="cards">${card('Вегетация', offseason(f) ? '—' : vege(f), '#52c41a')}${card('Влажность почвы', 48 + f.id % 9 + '%')}${card('Накопл. осадки', 300 - f.id * 6 + 'мм')}${card('Сумма эффективных температур', '1521°')}${card('Прогноз урожайности', f.y ? f.y - 6 + ' ц/га' : '—')}</div>
    ${indexChart(f)}${soilChart(f)}${tempChart(f)}${rainChart(f)}${yieldChart(f)}</div></section>`;
}

/* ---------- новое поле ---------- */
function addSide() {
  if (S.method !== 'draw') return `<section class="panel side"><div class="ph row2"><button class="btn ghost small" data-go="fields">Отмена</button><h1>Новое поле</h1></div><div class="methods">
    ${[['map', 'Выбрать на карте', 'data-soon'], ['draw', 'Нарисовать поля', 'data-method="draw"'], ['file', 'Загрузить из файла', 'data-soon']].map(([k, t, a]) => `<button ${a}><span class="tile"><img src="img/method-${k}.svg" alt=""><img src="img/method-${k}-on.svg" alt=""></span>${t}</button>`).join('')}</div></section>`;
  return `<section class="panel side"><div class="ph"><h1>Новые поля</h1></div><div class="scroll">
    ${S.drawn.length ? '' : '<p class="empty">Выберите ваше поле на карте</p>'}
    ${S.drawn.map((d, i) => `<div class="new">${thumb(d)}<label>Название поля ~ ${d.ha} га<input data-name="${i}" value="${esc(d.name)}" maxlength="32"></label><button data-del="${i}" aria-label="Удалить">${icon('trash', 18)}</button></div>`).join('')}
    </div><div class="foot"><button class="btn ghost" data-go="fields">Отмена</button><button class="btn" data-save ${S.drawn.length ? '' : 'disabled'}>Сохранить</button></div></section>`;
}
function closeDraft() {
  if (S.draft.length < 3) return;
  const pts = S.draft.join(' ');
  S.drawn.push({ id: S.fields.length + S.drawn.length, pts, ha: hectares(pts), name: `Поле ${S.fields.length + S.drawn.length + 1}` }); S.draft = [];
}

/* ---------- карта предписаний ---------- */
const MN = { 'янв': 1, 'фев': 2, 'мар': 3, 'апр': 4, 'мая': 5, 'июн': 6, 'июл': 7, 'авг': 8, 'сен': 9, 'окт': 10, 'ноя': 11, 'дек': 12 };
const pad = n => String(n).padStart(2, '0');
const dm = i => { const [d, m] = DATES[i][0].split(' '); return `${pad(+d)}.${pad(MN[m])}.${S.season}`; };
const newRx = () => ({ date: '', fert: '', avg: 150, zones: 3, done: false, norms: [] });
const norms = r => Array.from({ length: r.zones }, (_, i) => Math.round(r.avg * (.82 + .3 * i / (r.zones - 1))));
function shares(n) { const w = Array.from({ length: n }, (_, i) => n - i * .5), t = w.reduce((a, b) => a + b); return w.map(x => x / t); }
function rxTotals() {
  const f = current(), r = S.rx, total = shares(r.zones).reduce((s, p, i) => s + p * f.ha * r.norms[i], 0), saved = f.ha * r.avg - total;
  return `<div><span>Всего внесено</span><b>${fmt(total)} кг</b></div><div><span>${saved >= 0 ? 'Сэкономлено удобрений' : 'Перерасход удобрений'}</span><b style="color:${saved >= 0 ? '#4cc21a' : '#f5222d'}">${fmt(Math.abs(saved))} кг</b></div>`;
}
const sel = (name, value, options, hint) => `<select data-rxf="${name}"><option value="" ${value === '' ? 'selected' : ''} disabled>${hint}</option>${options.map(([v, t]) => `<option value="${v}" ${String(v) === String(value) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
const info = `<button class="infob" data-modal="rxinfo" aria-label="Что это">${icon('info', 16)}</button>`;
const hintMark = t => `<span class="${t ? 'tip light' : 'mark'}" ${t ? 'tabindex="0"' : ''}>${icon('info', 14)}${t ? `<span>${t}</span>` : ''}</span>`;
const ZONES_TIP = 'Количество зон для карты дифференцированного внесения удобрений, чтобы задать индивидуальные нормы удобрений или средств защиты растений для каждой зоны';
const zoneRows = (f, r, cell) => `<div class="zhead"><span>Зоны продуктивности</span><span>Норма, кг/га</span></div>${shares(r.zones).map((p, i) => `<label class="zone"><span><i style="background:${RX_COLORS[r.zones][i]}"></i>Зона ${i + 1}<small>${Math.round(f.ha * p)} га/${(p * 100).toFixed(2)}%<br>Средний NDVI: ${(.62 - i * .05).toFixed(2)}</small></span>${cell(i)}</label>`).join('')}<div class="totals" id="totals">${rxTotals()}</div>`;
function rxSide() {
  const f = current(), r = S.rx, ready = r.date !== '' && r.fert;
  const head = `<div class="ph"><button class="back" data-rx-back>${icon('left')}Назад</button><h1>Карта предписаний ${info}</h1></div>`;
  const field = `<div class="rxfield">${thumb(f)}<span><b>${esc(f.name)}</b><small>${sub(f)}</small></span></div>`;
  if (r.view) {
    const ro = (k, v) => `<div class="ro"><small>${k}</small>${v}</div>`;
    return `<section class="panel side rxform">${head}<div class="scroll">${field}
      ${ro('NDVI', `${DATES[r.date][0]} ${S.season} <em class="good">● ${vege(f)}</em>`)}${ro('Операция', 'Азотная подкормка')}${ro('Тип удобрения', r.fert)}${ro('Средняя норма', r.avg + ' кг/га')}${ro('Кол-во зон продуктивности', r.zones)}
      ${zoneRows(f, r, i => `<span>${r.norms[i]}</span>`)}<button class="rxdel" data-modal="rxdelete">${icon('trash')}Удалить</button></div>
      <div class="foot"><button class="btn ghost" data-rx-edit>Редактировать</button><button class="btn" data-soon>Экспорт</button></div></section>`;
  }
  return `<section class="panel side rxform">${head}<div class="scroll">${field}
    <label>NDVI<i>*</i>${hintMark()}${sel('date', r.date, DATES.map((d, i) => [i, d]).filter(([, d]) => !d[1] && d[0] !== 'янв').map(([i, d]) => [i, `${d[0]} ${S.season}`]), 'Дата снимка')}</label>
    <label>Операция<i>*</i><select disabled><option>Азотная подкормка</option></select></label>
    <label>Тип удобрения<i>*</i>${sel('fert', r.fert, FERT.map(x => [x, x]), 'Введите Тип удобрения')}</label>
    <label>Средняя норма${hintMark()}<span class="unit"><input type="number" inputmode="numeric" data-rxf="avg" value="${r.avg}" min="0" max="1000"><button type="button" data-soon>кг/га ${icon('down', 14)}</button></span></label>
    <div class="zlabel">${r.done ? 'Зоны продуктивности' : 'Кол-во зон продуктивности'}${hintMark(ZONES_TIP)}</div><div class="seg">${[3, 5, 7].map(n => `<button data-zones="${n}" class="${r.zones === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    ${r.done ? zoneRows(f, r, i => `<input type="number" inputmode="numeric" data-norm="${i}" value="${r.norms[i]}" min="0" max="1000">`) : ''}
    </div><div class="foot">${r.done ? '<button class="btn ghost" data-rx-save>Сохранить</button><button class="btn" data-soon>Экспорт</button>' : `<button class="btn" data-calc ${ready ? '' : 'disabled'}>Рассчитать</button>`}</div></section>`;
}

/* ---------- севооборот ---------- */
const ROT = [
  ['Дальнее', [['Чистый пар', 'Без посева'], ['Сидеральный пар', 'Горчица на удобрение'], ['Озимая пшеница', 'Урожай в 2026']]],
  ['Заречное', [['Кукуруза', '02 мая — 28 сен', 68], ['Соя', '10 мая — 20 сен', 24], ['Кукуруза', '05 мая — 30 сен', 72]]],
  ['Северное поле', [['Пшеница яровая', '12 апр — 02 авг', 48], ['Горох', '18 апр — 27 июл', 27], ['Пшеница яровая', '10 апр — 05 авг', 52]]],
  ['Ольховое', [['Рожь озимая', '01 апр — 25 июл', 38], ['Рапс', '20 апр — 10 авг', 22], ['Ячмень', '15 апр — 30 июл', 44]]],
  ['Луговое', [['Ячмень', '14 апр — 29 июл', 41], ['Люцерна', '22 апр — 15 сен', 56], ['Пшеница яровая', '11 апр — 03 авг', 47]]],
  ['Красногвардейское', [['Подсолнечник', '06 мая — 22 сен', 29], ['Пшеница яровая', '09 апр — 31 июл', 46], ['Кукуруза', '03 мая — 26 сен', 70]]],
];
const ROT_STRIPE = ['#dedfe6', '#ff7875', '#d3f261', '#dedfe6', '#ff7a45', '#f5222d']; // цвет полосы строки, как в макете
const ROT_SEASONS = [['2023-2024', 2023, 592], ['2024-2025', 2024, 613], ['2025-2026', 2025, 655]];
const ROT_BAR = ['#91d5ff', '#ff7875', '#d3f261', '#91d5ff', '#dedfe6'];
const ROT_HA = ([name]) => S.fields.find(f => f.name === name)?.ha || 0;
function freshRot() {
  return ROT.map(([name, cells], row) => ({ name, color: ROT_STRIPE[row], cells: cells.map(([c, d, y]) => y ? { c, sort: 'Обыкновенная', sow: d.split(' — ')[0], harv: d.split(' — ')[1], y } : { c, note: d }) }));
}
const used = i => { const s = S.rseasons[i]; return s.used + S.rot.reduce((sum, r) => { const cell = r.cells[i], was = !s.added && ROT.some(x => x[0] === r.name); const is = !!cell && cell !== 'out'; return sum + (is === was ? 0 : (is ? 1 : -1) * ROT_HA([r.name])); }, 0); };
const pop = items => `<div class="menu-pop">${items.map(([t, a, red]) => `<button ${a} class="${red ? 'red' : ''}">${t}</button>`).join('')}</div>`;
function filterPop(kind) {
  if (S.rf !== kind) return '';
  const items = kind === 'fields' ? S.rot.map(r => [r.name, S.rfields.includes(r.name)]) : S.rseasons.map(s => [`Сезон ${s.t}`, S.ryears.includes(s.t)]);
  const values = kind === 'fields' ? S.rot.map(r => r.name) : S.rseasons.map(s => s.t);
  return `<div class="fpop ${kind}">${items.map(([t, on], i) => `<label><input type="checkbox" value="${values[i]}" ${on ? 'checked' : ''}>${t}</label>`).join('')}<div><button data-freset>Сбросить</button><button class="ok" data-fok>OK</button></div></div>`;
}
function rotCell(r, row, i) {
  const cell = r.cells[i], key = `${row}:${i}`;
  if (cell === 'out') return `<div class="rc empty">Нет в сезоне</div>`;
  const menu = S.cell === key ? pop(cell ? [['Редактировать культуру', `data-info="${key}" data-mode="edit"`], ['Удалить из сезона', `data-ask="outDelete" data-key="${key}"`, 1]] : [['Добавить культуру', `data-info="${key}" data-mode="edit"`], ['Удалить из сезона', `data-ask="outDelete" data-key="${key}"`, 1]]) : '';
  const dots = `<button class="dots" data-cell="${key}" aria-label="Действия">${icon('cellDots')}</button>${menu}`;
  if (!cell) return `<div class="rc add">${dots}<button class="addc" data-info="${key}" data-mode="edit">${icon('plus', 20)}Добавить культуру</button></div>`;
  return `<div class="rc" style="--c:${r.color}">${dots}<button class="body" data-info="${key}"><span>${cell.c}</span>${cell.y ? `<small>${icon('cellDate')}${cell.sow} — ${cell.harv} ${S.rseasons[i].y}</small><small>${icon('yield')}${cell.y} ц/га</small>` : `<small>${cell.note || 'Нет данных'}</small>`}</button></div>`;
}
function infoPanel() {
  if (!S.info) return '';
  const [row, i] = S.info.key.split(':').map(Number), cell = S.rot[row].cells[i] || {}, year = S.rseasons[i].y;
  const head = `<div class="split"><b>Информация о поле</b><button data-info-close aria-label="Закрыть">${icon('close')}</button></div>`;
  if (!S.info.edit) {
    const ro = (k, v) => `<div class="ro"><small>${k}</small>${v}</div>`;
    return `<aside class="drawer">${head}<div class="scroll">${ro('Культура', cell.c)}${ro('Сорт', cell.sort || '-')}${ro('Дата сева', cell.sow ? `${cell.sow} ${year}` : '-')}${ro('Дата уборки', cell.harv ? `${cell.harv} ${year}` : '-')}${ro('Плановая урожайность', cell.y ? cell.y + ' ц/га' : '-')}
      <button class="rxdel" data-crop-remove>${icon('trash')}Удалить культуру</button></div><div class="foot"><button class="btn" data-info="${S.info.key}" data-mode="edit">Редактировать</button></div></aside>`;
  }
  const iso = v => { if (!v) return ''; const [d, m] = v.split(' '); return `${year}-${pad(MN[m])}-${pad(+d)}`; };
  return `<aside class="drawer">${head}<div class="scroll">
    <label>Культура<i>*</i><select id="c-crop">${Object.keys(CROPS).filter(c => c !== 'Без культуры').concat(cell.c && !CROPS[cell.c] ? cell.c : []).map(c => `<option ${c === (cell.c || 'Кукуруза') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label>Сорт<input id="c-sort" value="${esc(cell.sort || '')}" placeholder="Сорт" maxlength="32"></label>
    <label>Дата сева<input id="c-sow" type="date" value="${iso(cell.sow)}"></label>
    <label>Дата урожая<input id="c-harv" type="date" value="${iso(cell.harv)}"></label>
    <label>Плановая урожайность<span class="unit"><input id="c-y" type="number" inputmode="numeric" min="0" max="200" value="${cell.y || 0}"><button type="button" data-soon>ц/га ${icon('down', 14)}</button></span></label>
    </div><div class="foot"><button class="btn" data-crop-save>Сохранить</button></div></aside>`;
}
function rotation() {
  const cols = S.rseasons.map((s, i) => [s, i]).filter(([s]) => !S.ryears.length || S.ryears.includes(s.t));
  const head = (t, label, kind) => `<span>${t}</span><button data-filter="${kind}" aria-label="Фильтр: ${label}" aria-expanded="${S.rf === kind}">${icon('filter')}</button>${filterPop(kind)}`;
  return `<section class="panel grow rot"><div class="ph split"><h1>Севооборот</h1><button class="btn" data-modal="season">Новый сезон</button></div><div class="scroll"><div class="rt" style="--cols:${cols.length}">
    <div class="rr rhead"><div>${head('Название поля', 'название поля', 'fields')}</div><div class="all">${head('Сезоны', 'сезоны', 'seasons')}</div></div>
    <div class="rr rsum"><div><button class="radd" data-go="add"><i>${icon('plus', 24)}</i>Добавить поле</button></div>${cols.map(([s, i]) => `<div><button class="dots" data-shead="${i}" aria-label="Действия с сезоном">${icon('cellDots')}</button>${S.shead === i ? pop([['Удалить сезон', `data-ask="seasonDelete" data-key="${i}"`, 1]]) : ''}<b>Сезон ${s.t}</b><small>01 янв ${s.y} - 01 янв ${s.y + 1}</small><small>Засеяно: ${used(i)} га из 655 га</small><p>${used(i) ? ROT_BAR.map(c => `<i style="background:${c}"></i>`).join('') : '<i style="background:#dedfe6"></i>'}</p></div>`).join('')}</div>
    ${S.rot.map((r, row) => { const f = S.fields.find(x => x.name === r.name); if (!f || (S.rfields.length && !S.rfields.includes(r.name))) return '';
      return `<div class="rr"><div><button class="rname" data-open="${f.id}">${thumb(f)}<span><b>${r.name}</b><small>${f.ha} га</small></span></button></div>${cols.map(([, i]) => rotCell(r, row, i)).join('')}</div>`; }).join('')}
  </div></div>${infoPanel()}</section>`;
}

/* ---------- техкарты ---------- */
const CARDS = [['Кукуруза 2025', '01.01.2025 - 31.12.2025', 'Кукуруза на зерно', '#fadb14'], ['Горох 2025', '15.03.2025 - 15.09.2025', 'Горох зеленый', '#52c41a'], ['Подсолнечник 2025', '01.05.2025 - 20.09.2025', 'Подсолнечник', '#fa541c'], ['Пшеница яровая 2025', '05.05.2025 - 05.11.2025', 'Пшеница яровая', '#1677ff'], ['Пшеница озимая 2026', '01.09.2025 - 31.07.2026', 'Пшеница озимая', '#faad14']];
const TECH_TIP = 'Технологическая карта — это инструмент, который помогает спланировать и организовать все этапы работы на поле. Она включает в себя детальные инструкции по обработке, посеву, внесению удобрений, СЗР и уборке урожая';
function tech() {
  const list = `<section class="panel side"><div class="ph split"><h1>Техкарты <span class="tip light below" tabindex="0">${icon('info24', 20)}<span>${TECH_TIP}</span></span></h1><span class="tools"><button data-soon aria-label="Поиск">${icon('search', 16)}</button><button data-soon aria-label="Фильтр">${icon('sliders', 16)}</button></span></div><div class="scroll">${CARDS.map(([n, d, c, col], i) => `<div class="tcw"><button class="tc ${i === S.card ? 'on' : ''}" data-card="${i}"><b>${n}</b><small>${d}</small><small><i style="background:${col}"></i>${c}</small></button><button class="dots" data-soon aria-label="Действия">${icon('options', 16)}</button></div>`).join('')}</div>
    <div class="foot"><button class="btn" data-soon>Добавить техкарту</button></div></section>`;
  if (S.card !== 0) return list + stub('Недоступно в демо', '');
  const rows = [['Внесение СЗР', 2, 13, 'all'], ['Северное поле', 2, 4], ['Заречное', 4, 6], ['Ольховое', 7, 8], ['Луговое', 9, 10], ['Красногвардейское', 11, 13], ['Южное'], ['Прудовое']];
  return list + `<section class="panel grow"><div class="ph center"><button class="back" data-go="fields">${icon('left')}Назад</button><h1>Внесение СЗР</h1><small>5 полей • 02.04.2025 - 13.04.2025</small><button class="btn ghost small summary" data-soon>Сводка</button></div><div class="scroll"><div class="gantt"><p class="month">Апрель, 2025</p>
    <div class="gr head"><span>Название полей</span><div class="lane">${Array.from({ length: 16 }, (_, i) => `<span class="${i === 10 ? 'today' : ''}">${i + 1}</span>`).join('')}</div></div>
    ${rows.map(([n, a, b, cls]) => `<div class="gr"><span>${n}</span><div class="lane">${a ? `<button class="${cls || ''}" data-bar="${n}: ${a}–${b} апреля" aria-label="${n}: ${a}–${b} апреля" style="left:${(a - 1) / .16}%;width:${(b - a + 1) / .16}%"></button>` : ''}<u></u></div></div>`).join('')}</div></div></section>`;
}

/* ---------- мониторинг техники ---------- */
const MACHINES = [['John Deere 8345R', 1, 3, 'P'], ['John Deere 6155M', 1, 1, 'W'], ['John Deere 7830', 1, 0, 'W'], ['John Deere 8430', 0, 0, 'P'], ['John Deere 6920', 1, 3, 'W'], ['John Deere 7215R', 1, 3, 'P'], ['Агродрон T40', 1, 3, 'W']];
const ROUTE = [[380, 398], [345, 425], [325, 460], [328, 510], [338, 560], [350, 580], [385, 581], [430, 590], [468, 600], [490, 562], [505, 535], [520, 505], [532, 482]];
function monitor() {
  const open = S.machine !== null, ok = '#4cc21a', bad = '#f5222d';
  const list = `<section class="panel side"><div class="ph"><h1>Мониторинг техники</h1><small class="cols"><span>Названия <button data-soon aria-label="Сортировать">${icon('sorter', 14)}</button><button data-soon aria-label="Поиск">${icon('search', 14)}</button></span><span>${icon('plug', 14)}</span><span>${icon('plugH')}</span><span>${icon('parkH')}</span></small></div><div class="scroll">${MACHINES.map(([n, power, sig, st], i) =>
    `<button class="machine ${i === S.machine ? 'on' : ''}" data-machine="${i}"><img src="img/machine-${i}.png" alt=""><b>${n}</b><span>${icon(power ? 'plug' : 'plugOff', 18)}</span><span>${icon(sig === 3 ? 'conGood' : sig ? 'conBad' : 'conNone', 18)}</span><span>${icon(st === 'P' ? 'stop' : 'move', 18)}</span></button>`).join('')}</div></section>`;
  const block = (h, rows) => `<h4>${h}</h4>${rows.map(([k, v, c]) => `<div class="kvr"><small>${k}</small><span ${c ? `style="color:${c}"` : ''}>${v}</span></div>`).join('')}`;
  const card = open ? `<aside class="mcard"><div class="split"><b>John Deere 7830</b><button data-machine="" aria-label="Закрыть">${icon('close')}</button></div><div class="scroll">
    ${block('Общие показатели', [['UID', '86420517'], ['Регистрационный номер', '3741 МХ 50'], ['Актуальность данных', '24 сек', bad], ['Актуальность координат', '24 сек', bad]])}
    ${block('Данные', [['Дата и время', '16.07.2024 17:54'], ['Питание', `${icon('plugOff', 16)} Выключено`, bad], ['Флаги', 'B - - T'], ['Входы', '1 2 3 4 5 6 - -']])}
    ${block('Координаты', [['Сигнал', `${icon('plugH')} Высокий уровень`, ok], ['Местоположение', 'Полевая дорога, с. Успенское'], ['Передвижение', `${icon('parkH')} Остановка`]])}</div></aside>` : '';
  const end = ROUTE.at(-1), r = vb.w * .011;
  return list + `<div class="map grow monitor"><svg viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" preserveAspectRatio="xMidYMid slice"><g class="tiles"></g>
    <polyline points="${ROUTE.join(' ')}" fill="none" stroke="#00aae6" stroke-width="5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    ${mapIcon('start', ...ROUTE[0], r * 2.6)}${mapIcon('finish', ...ROUTE[6], r * 2.6)}
    <circle cx="${end[0]}" cy="${end[1]}" r="${r * 1.7}" fill="#f5222d"/>${mapIcon('locFill', ...end, r * 2.6)}
    <g style="font-size:${vb.w * .022}px"><rect x="${end[0] - vb.w * .2}" y="${end[1] - vb.w * .1}" width="${vb.w * .19}" height="${vb.w * .07}" rx="${vb.w * .012}" fill="#16181c"/><image href="img/machine-2.png" x="${end[0] - vb.w * .192}" y="${end[1] - vb.w * .092}" width="${vb.w * .054}" height="${vb.w * .054}"/><text x="${end[0] - vb.w * .128}" y="${end[1] - vb.w * .07}" fill="#fff">JD 7830</text><text x="${end[0] - vb.w * .128}" y="${end[1] - vb.w * .042}" fill="#aab">24 сек</text></g></svg>
    <div class="rangebar"><button class="ov range" data-soon>16.07.2024 00:00 ${icon('swap')} 16.07.2024 18:00 ${icon('calS')}</button><button class="ov range" data-soon>${icon('live', 16)}Прямая трансляция</button></div>
    ${card}<div class="right ${open ? 'shift' : ''}"><div class="ov pill"><button data-soon title="Линейка">${icon('ruler')}</button><button data-soon title="Слои">${icon('layers')}</button></div><div class="ov pill"><button data-zoom="0.75" aria-label="Приблизить">${icon('plus')}</button><button data-zoom="1.33" aria-label="Отдалить">${icon('minus')}</button></div></div><div class="attr">Снимки: Esri, Maxar, Earthstar Geographics</div></div>`;
}

/* ---------- заглушки и окна ---------- */
const stub = (title, text) => `<section class="panel grow stub"><div><h2>${title}</h2><p>${text}</p></div></section>`;
const STUBS = { journal: ['Полевой журнал', ''], org: ['Организация', ''], ai: ['Мичурин ИИ', ''] };
const stubView = v => stub('Недоступно в демо', [`Раздел «${STUBS[v][0]}».`, STUBS[v][1]].join(' '));
function modal(kind) {
  const f = current();
  const wrap = (title, body, foot = '') => `<div class="veil" data-close-modal><div class="modal ${kind}" role="dialog" aria-label="${title}"><div class="split"><h2>${title}</h2><button class="x" data-close-modal aria-label="Закрыть">${icon('close')}</button></div>${body}${foot ? `<div class="foot">${foot}</div>` : ''}</div></div>`;
  const next = Math.max(...S.seasons) + 1;
  const html = {
    season: () => wrap('Новый сезон', `<label>Название сезона<i>*</i><input id="m-name" value="Сезон ${next}"></label><label>Период<i>*</i><span class="period"><input type="date" id="m-from" value="${next}-01-01" aria-label="С">${icon('swap')}<input type="date" value="${next}-12-31" aria-label="По"></span></label><label class="check"><input type="checkbox" checked>Перенести поля из предыдущего сезона</label>`, '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn" data-add-season>Добавить сезон</button>'),
    rename: () => wrap('Редактировать поле', `<label>Название поля<i>*</i><input id="m-name" value="${esc(f.name)}" maxlength="32"></label>`, '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn" data-rename>Сохранить</button>'),
    delete: () => wrap('Удалить поле', '<p>Вы действительно хотите удалить поле</p>', '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn danger" data-remove>Удалить</button>'),
    leave: () => wrap('Подтвердите выход', '<p>Вы действительно хотите покинуть эту страницу? Все несохранённые изменения будут потеряны</p>', '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn" data-leave>Выйти</button>'),
    edit: () => wrap('Подтвердите изменения', '<p>Вы действительно хотите отредактировать данные? Все несохранённые изменения будут потеряны</p>', '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn" data-edit-yes>Подтвердить</button>'),
    seasonDelete: () => wrap('Удалить сезон', '<p>Вы действительно хотите удалить сезон?</p>', '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn danger" data-season-remove>Удалить</button>'),
    outDelete: () => wrap('Удалить поле', '<p>Вы действительно хотите удалить поле из сезона?</p>', '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn danger" data-out-remove>Удалить</button>'),
    rxdelete: () => wrap('Удалить карту предписаний', '<p>Вы действительно хотите удалить карту предписаний?</p>', '<button class="btn ghost" data-close-modal>Отмена</button><button class="btn danger" data-rx-remove>Удалить</button>'),
    rxinfo: () => wrap('Карта предписаний', `<div class="two"><div class="box"><h3>Описание</h3><p>Карта предписаний — схема поля, где указаны нормы внесения удобрений, СЗР или полива для разных участков. Она помогает оптимизировать использование ресурсов и повысить эффективность обработки.</p></div>
      <div class="box"><h3>Преимущества</h3><p><b>Экономия ресурсов</b><br>Снижает расходы на удобрения и СЗР</p><p><b>Увеличение урожайности</b><br>Растения получают нужное количество питательных веществ</p><p><b>Снижение влияния человеческого фактора</b><br>Минимизация ошибок за счет автоматизированного расчёта зон дифференцированного внесения ресурсов</p></div></div>
      <div class="box"><h3>Пример</h3><p>Культура: <b>Пшеница яровая</b><br>Площадь поля: <b>35 га</b><br>По данным NDVI на поле можно условно выделить три зоны:</p><p><b>Зона 1 (высокая плотность растений)</b><br>Норма внесения: 60 кг/га азота</p><p><b>Зона 2 (средняя плотность)</b><br>Норма внесения: 90 кг/га азота</p><p><b>Зона 3 (низкая плотность)</b><br>Норма внесения: 120 кг/га азота</p></div>`),
  }[kind]();
  $('#modal').innerHTML = html;
}
const closeModal = () => { $('#modal').innerHTML = ''; };

/* ---------- отрисовка ---------- */
const VIEWS = {
  fields: () => S.full ? map() : sidebar() + map(),
  panel: () => sidebar() + (S.charts ? charts() : fieldPanel()),
  add: () => S.full ? map('add') : addSide() + map(S.method === 'draw' ? 'add' : 'fields'),
  rx: () => rxSide() + map('rx'),
  rotation, tech, monitor, journal: () => stubView('journal'), org: () => stubView('org'), ai: () => stubView('ai'),
};
function render() {
  const top = $('.scroll', screen)?.scrollTop || 0, view = screen.dataset.view;
  menu();
  $('#app').className = `${collapsed() ? 'mini' : ''} ${S.full ? 'full' : ''}`;
  screen.dataset.view = S.view; screen.className = `v-${S.view}`;
  screen.innerHTML = VIEWS[S.view]();
  if (matchMedia('(max-width:860px)').matches && S.view === 'panel') $('.side', screen)?.remove();
  if (view === S.view && $('.scroll', screen)) $('.scroll', screen).scrollTop = top;
  $('.days .on', screen)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  requestAnimationFrame(paintTiles);
  if (S.tool) placeHint();
}
function go(view) {
  const from = S.view;
  Object.assign(S, { kebab: null, layerOpen: false, seasonOpen: false, tool: null, measure: [], full: false, cell: null, shead: null, rf: null, info: null });
  if (view === 'add') { S.draft = []; S.drawn = []; S.method = null; }
  if (view === 'monitor') { S.machine = 2; vb = { x: 260, y: 300, w: 480, h: 420 }; }
  if (view === 'fields' && ['monitor', 'add'].includes(from)) vb = { ...HOME };
  S.view = view; render();
}
function openRx(id, saved) {
  S.sel = id; const f = current();
  S.view = 'rx'; S.rx = saved && f.rx ? { ...f.rx, norms: [...f.rx.norms], view: true } : newRx(); focusField(f); render();
}

/* ---------- события ---------- */
let drag = null, dragged = false;
document.addEventListener('click', e => {
  if (e.target.matches('.veil')) return closeModal();
  const el = e.target.closest('button,polygon,circle'); 
  if (dragged && e.detail) return; // e.detail = 0 у клика с клавиатуры
  // клик мимо выпадающих меню закрывает их
  if (!e.target.closest('.dd,.layers,.menu-pop,.fpop,[data-season-open],[data-layers],[data-kebab],[data-cell],[data-shead],[data-filter]') && (S.seasonOpen || S.layerOpen || S.kebab !== null || S.cell || S.shead !== null || S.rf)) { S.seasonOpen = S.layerOpen = false; S.kebab = S.cell = S.shead = S.rf = null; if (!el) return render(); }
  if (!el) return;
  const d = el.dataset, has = k => d[k] !== undefined;
  if (el.id === 'reset') { S = fresh(); vb = { ...HOME }; closeModal(); return render(); }
  if (has('closeModal')) return closeModal();
  if (has('close')) { closeDraft(); return render(); }
  if (has('soon')) return soon();
  if (has('go')) return go(d.go);
  if (has('mini')) { S[S.view === 'tech' ? 'miniTech' : 'mini'] = !collapsed(); }
  else if (has('seasonOpen')) { S.seasonOpen = !S.seasonOpen; S.layerOpen = false; }
  else if (has('season')) { S.season = +d.season; S.seasonOpen = false; }
  else if (has('modal')) { if (d.modal === 'season') S.seasonOpen = false; S.kebab = null; render(); return modal(d.modal); }
  else if (has('addSeason')) {
    const y = +$('#m-from').value.slice(0, 4) || Math.max(...S.seasons) + 1, keep = $('.modal .check input').checked;
    if (!S.seasons.includes(y)) S.seasons.push(y); S.season = y;
    if (S.view === 'rotation' && !S.rseasons.some(s => s.y === y)) { S.rseasons.push({ t: `${y}-${y + 1}`, y, used: 0, added: true }); S.rot.forEach(r => r.cells.push(keep ? null : 'out')); }
    closeModal();
  }
  else if (has('days')) { const el2 = $('.days3', screen); return el2.scrollBy({ left: +d.days * 200, behavior: 'smooth' }); }
  else if (has('since')) S.sinceSow = d.since === '1';
  else if (has('clear')) { S.drawn = []; S.draft = []; }
  else if (has('filter')) { S.rf = S.rf === d.filter ? null : d.filter; S.cell = S.shead = null; }
  else if (has('fok')) { const v = [...document.querySelectorAll('.fpop input:checked')].map(i => i.value); if (S.rf === 'fields') S.rfields = v; else S.ryears = v; S.rf = null; }
  else if (has('freset')) { if (S.rf === 'fields') S.rfields = []; else S.ryears = []; S.rf = null; }
  else if (has('cell')) { S.cell = S.cell === d.cell ? null : d.cell; S.shead = S.rf = null; }
  else if (has('shead')) { const i = +d.shead; S.shead = S.shead === i ? null : i; S.cell = S.rf = null; }
  else if (has('info')) { S.info = { key: d.info, edit: d.mode === 'edit' }; S.cell = null; }
  else if (has('infoClose')) S.info = null;
  else if (has('cropRemove')) { const [row, i] = S.info.key.split(':'); S.rot[row].cells[i] = null; S.info = null; }
  else if (has('cropSave')) {
    const [row, i] = S.info.key.split(':'), date = id => { const v = $(id).value; return v ? `${pad(+v.slice(8))} ${MONTHS[+v.slice(5, 7) - 1]}` : ''; };
    const sow = date('#c-sow'), harv = date('#c-harv'), y = +$('#c-y').value || 0;
    S.rot[row].cells[i] = { c: $('#c-crop').value, sort: $('#c-sort').value.trim(), sow, harv, y: sow && harv && y ? y : 0, note: 'Нет данных' };
    S.info = null;
  }
  else if (has('ask')) { S.ask = d.key; S.cell = S.shead = null; render(); return modal(d.ask); }
  else if (has('outRemove')) { const [row, i] = S.ask.split(':'); S.rot[row].cells[i] = 'out'; closeModal(); }
  else if (has('seasonRemove')) { const i = +S.ask; S.rseasons.splice(i, 1); S.rot.forEach(r => r.cells.splice(i, 1)); S.ryears = []; closeModal(); }
  else if (has('leave')) { closeModal(); S.view = 'panel'; S.rx = null; S.charts = false; }
  else if (has('editYes')) { closeModal(); S.rx.view = false; }
  else if (has('rename')) { const v = $('#m-name').value.trim(); if (v) current().name = v; closeModal(); }
  else if (has('remove')) { if (S.fields.length > 1) { S.fields = S.fields.filter(f => f.id !== S.sel); S.sel = S.fields[0].id; } closeModal(); }
  else if (has('kebab')) { const id = +d.kebab; S.kebab = S.kebab === id ? null : id; S.sel = id; }
  else if (has('field')) {
    if (S.view === 'add' || (S.view === 'rx' && S.rx) || S.tool) return;
    S.sel = +d.field; S.widget = true; S.charts = false; if (S.view !== 'panel') focusField(current());
  }
  else if (has('open')) { S.sel = +d.open; S.widget = true; S.view = 'fields'; focusField(current()); }
  else if (has('panel')) { S.sel = +d.panel; S.view = 'panel'; S.charts = false; S.weather = false; }
  else if (has('charts')) S.charts = !S.charts;
  else if (has('weather')) S.weather = !S.weather;
  else if (has('layers')) { S.layerOpen = !S.layerOpen; S.seasonOpen = false; if (S.view !== 'fields') return soon(); }
  else if (has('layer')) {
    if (d.layer === 'Пожары' || d.layer === 'Кадастр') return soon();
    S.layer = d.layer; S.legend = true; S.layerOpen = false; if (isIndex()) focusField(current());
  }
  else if (has('labels')) S.labels = !S.labels;
  else if (has('label')) { S.label = d.label; S.labels = true; S.layer = 'Культура'; }
  else if (has('legend')) S.legend = !S.legend;
  else if (has('date')) S.date = +d.date;
  else if (has('step')) S.date = (S.date + +d.step + DATES.length) % DATES.length;
  else if (has('tool')) { S.tool = S.tool === d.tool ? null : d.tool; S.measure = []; }
  else if (has('zoom')) { const w = Math.min(2400, Math.max(160, vb.w * +d.zoom)), h = vb.h * w / vb.w; vb = { x: vb.x + (vb.w - w) / 2, y: vb.y + (vb.h - h) / 2, w, h }; }
  else if (has('locate')) { vb = S.view === 'monitor' ? { x: 260, y: 300, w: 480, h: 420 } : { ...HOME }; }
  else if (has('full')) S.full = !S.full;
  else if (has('widget')) S.widget = false;
  else if (has('join')) { current().out = false; }
  else if (has('serie')) S.hidden[d.serie] = !S.hidden[d.serie];
  else if (has('method')) { S.method = d.method; S.full = false; }
  else if (has('undo')) { if (S.draft.length) S.draft.pop(); else S.drawn.pop(); }
  else if (has('del')) S.drawn.splice(+d.del, 1);
  else if (has('save')) {
    S.drawn.forEach(n => S.fields.push({ id: Math.max(...S.fields.map(f => f.id)) + 1, name: n.name.trim() || 'Новое поле', crop: 'Без культуры', ha: n.ha, pts: n.pts, sow: '—', harvest: '—', y: 0, out: false, rx: null }));
    S.sel = S.fields.at(-1).id; S.view = 'fields'; S.full = false; focusField(current());
  }
  else if (has('rxNew')) return openRx(+d.rxNew, false);
  else if (has('rx')) return openRx(+d.rx, true);
  else if (has('rxBack')) { const r = S.rx; if (!r.view && (r.date !== '' || r.fert)) return modal('leave'); S.view = 'panel'; S.rx = null; S.charts = false; }
  else if (has('rxEdit')) return modal('edit');
  else if (has('rxRemove')) { current().rx = null; S.view = 'panel'; S.rx = null; closeModal(); }
  else if (has('zones')) { S.rx.zones = +d.zones; if (S.rx.done) S.rx.norms = norms(S.rx); }
  else if (has('calc')) { S.rx.done = true; S.rx.norms = norms(S.rx); }
  else if (has('rxSave')) { const n = new Date(); S.rx.made = `${pad(n.getDate())}.${pad(n.getMonth() + 1)}.${n.getFullYear()}`; current().rx = { ...S.rx, norms: [...S.rx.norms] }; S.rx.view = true; toast('Карта предписаний сохранена', true); }
  else if (has('card')) S.card = +d.card;
  else if (has('bar')) return toast(d.bar);
  else if (has('machine')) { if (d.machine !== '' && +d.machine !== 2) return soon(); S.machine = d.machine === '' ? null : 2; }
  else return;
  render();
});
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.name !== undefined) S.drawn[+d.name].name = t.value;
  else if (d.norm !== undefined) { S.rx.norms[+d.norm] = Math.min(1000, Math.max(0, +t.value || 0)); $('#totals').innerHTML = rxTotals(); }
  else if (d.rxf === 'avg') S.rx.avg = Math.min(1000, Math.max(0, +t.value || 0));
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.windows !== undefined) { S.windows = t.value; render(); }
  else if (d.rxf === 'date' || d.rxf === 'fert') { S.rx[d.rxf] = d.rxf === 'date' ? +t.value : t.value; render(); }
  else if (d.rxf === 'avg' && S.rx.done) { S.rx.norms = norms(S.rx); render(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); if (S.seasonOpen || S.layerOpen || S.kebab !== null || S.tool) { S.seasonOpen = S.layerOpen = false; S.kebab = S.tool = null; S.measure = []; render(); } } });

// перетаскивание карты, точки контура и измерения
const toMap = (svg, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
document.addEventListener('pointerdown', e => {
  dragged = false;
  const svg = e.target.closest('.map > svg'); if (!svg) return;
  drag = { svg, x: e.clientX, y: e.clientY, vb: { ...vb }, k: 1 / svg.getScreenCTM().a };
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!dragged && Math.hypot(dx, dy) < 6) return;
  dragged = true;
  vb.x = Math.min(2200, Math.max(-1400, drag.vb.x - dx * drag.k));
  vb.y = Math.min(2400, Math.max(-1200, drag.vb.y - dy * drag.k));
  drag.svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  paintTiles();
});
let mouse = null;
function placeHint() {
  const hint = $('.hint', screen), box = hint?.parentElement.getBoundingClientRect(); if (!hint || !mouse) return;
  const x = mouse[0] - box.left, y = mouse[1] - box.top;
  hint.classList.add('at'); hint.style.left = Math.min(x + 16, box.width - hint.offsetWidth - 8) + 'px'; hint.style.top = Math.min(y + 14, box.height - hint.offsetHeight - 8) + 'px';
}
document.addEventListener('pointermove', e => { if (S.tool && e.pointerType === 'mouse' && e.target.closest('.map > svg')) { mouse = [e.clientX, e.clientY]; placeHint(); } });
document.addEventListener('pointerup', e => {
  const drawing = S.view === 'add' && S.method === 'draw';
  if (drag && !dragged && (S.tool || drawing) && e.target.closest('.map > svg')) {
    const p = toMap(drag.svg, e);
    if (S.tool) S.measure.push([p.x | 0, p.y | 0]);
    else if (e.target.dataset.close !== undefined) closeDraft();
    else S.draft.push(`${p.x | 0},${p.y | 0}`);
    mouse = [e.clientX, e.clientY]; render(); dragged = true; // чтобы следом не сработал click по перерисованной карте
  }
  drag = null;
});
document.addEventListener('pointercancel', () => { drag = null; });
// на телефоне вместо прототипа заглушка (условие то же, что в app.css)
const phone = matchMedia('(max-width:860px), (pointer:coarse) and (max-height:500px)');
addEventListener('resize', () => { if (!phone.matches) paintTiles(); });
phone.addEventListener('change', () => { if (!phone.matches) render(); });

S = fresh(); if (!phone.matches) render();
