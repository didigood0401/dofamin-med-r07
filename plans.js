import { H, HALL, ENT, WALLS, BOUNDS, layout, positions, CEIL_LIGHTS, electrics, finish, areaOf, fmt, deskX, waves, TILE } from './data.js';
const PAL = { sky: '#5db8e8', violet: '#8b7bd8', coral: '#e8695f', sun: '#f2b632' };
function wavesPlan(v) {
  let g = '';
  waves(v).forEach(w => {
    const horiz = (w.x1 - w.x0) > (w.z1 - w.z0), cols = [PAL.sky, PAL.violet, PAL.coral, PAL.sun];
    cols.forEach((c, i) => {
      if (horiz) { const a = w.x0 + (w.x1 - w.x0) * i / 4, b = w.x0 + (w.x1 - w.x0) * (i + 1) / 4, z = w.z0 < 0 ? w.z1 : w.z0 - .05; g += rect(sx(a), sy(z), (b - a) * S, 6, { fill: c, stroke: 'none' }); }
      else { const a = w.z0 + (w.z1 - w.z0) * i / 4, b = w.z0 + (w.z1 - w.z0) * (i + 1) / 4; g += rect(sx(w.x0) - 4, sy(a), 6, (b - a) * S, { fill: c, stroke: 'none' }); }
    });
  });
  return g;
}
function armGrid() {
  let g = '';
  [HALL, ENT].forEach(r => {
    for (let x = r.x0 + TILE; x < r.x1 - .01; x += TILE) g += line(sx(x), sy(r.z0), sx(x), sy(r.z1), { stroke: '#d5d9de', 'stroke-width': 1 });
    for (let z = r.z0 + TILE; z < r.z1 - .01; z += TILE) g += line(sx(r.x0), sy(z), sx(r.x1), sy(z), { stroke: '#d5d9de', 'stroke-width': 1 });
  });
  return g;
}

const W = 1400, HH = 990, S = 100;          // 1 единица = 1 см, масштаб листа 1:50 на A3
const PX0 = 190, PY0 = 132;
const sx = x => +(PX0 + (x - BOUNDS.x0) * S).toFixed(1);
const sy = z => +(PY0 + (z - BOUNDS.z0) * S).toFixed(1);
const INK = '#1b2430', GREY = '#8a93a0', ACC = '#0b6b55';

const el = (t, a = {}, inner = '') =>
  `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}${inner === null ? '/>' : `>${inner}</${t}>`}`;
const line = (x1, y1, x2, y2, a = {}) => el('line', { x1, y1, x2, y2, stroke: INK, 'stroke-width': 1, ...a }, null);
const rect = (x, y, w, h, a = {}) => el('rect', { x, y, width: w, height: h, fill: 'none', stroke: INK, 'stroke-width': 1.2, ...a }, null);
const text = (x, y, s, a = {}) => el('text', { x, y, 'font-size': 13, fill: INK, 'text-anchor': 'middle', ...a }, s);

function frame(n, title, extra = '') {
  const tb = { x: 820, y: 830, w: 560, h: 150 };
  const cells = [
    ['Объект', 'Медицинский центр «ДофаминМед»'],
    ['Раздел', 'Дизайн-проект. Входная группа и зал ожидания'],
  ];
  let g = rect(10, 10, W - 20, HH - 20, { 'stroke-width': 2 });
  g += rect(tb.x, tb.y, tb.w, tb.h, { 'stroke-width': 1.8, fill: '#fff' });
  g += line(tb.x, tb.y + 36, tb.x + tb.w, tb.y + 36) + line(tb.x, tb.y + 72, tb.x + tb.w, tb.y + 72);
  g += line(tb.x, tb.y + 108, tb.x + tb.w, tb.y + 108);
  g += line(tb.x + 330, tb.y + 72, tb.x + 330, tb.y + tb.h) + line(tb.x + 430, tb.y + 72, tb.x + 430, tb.y + tb.h);
  g += text(tb.x + 10, tb.y + 24, cells[0][1], { 'text-anchor': 'start', 'font-size': 15, 'font-weight': 700 });
  g += text(tb.x + 10, tb.y + 60, cells[1][1], { 'text-anchor': 'start', 'font-size': 13 });
  g += text(tb.x + 10, tb.y + 96, title, { 'text-anchor': 'start', 'font-size': 14, 'font-weight': 700, fill: ACC });
  g += text(tb.x + 10, tb.y + 128, 'Эскизная стадия · обмеры уточняются', { 'text-anchor': 'start', 'font-size': 12, fill: GREY });
  g += text(tb.x + 380, tb.y + 90, 'Стадия', { 'font-size': 11, fill: GREY }) + text(tb.x + 380, tb.y + 106, 'Э', { 'font-size': 16, 'font-weight': 700 });
  g += text(tb.x + 380 + 0, tb.y + 128, 'М 1:50', { 'font-size': 13 });
  g += text(tb.x + 480, tb.y + 90, 'Лист', { 'font-size': 11, fill: GREY }) + text(tb.x + 480, tb.y + 106, `${n} / 4`, { 'font-size': 16, 'font-weight': 700 });
  g += text(tb.x + 480, tb.y + 128, '16.12.2026', { 'font-size': 12 });
  g += text(60, 40, title, { 'text-anchor': 'start', 'font-size': 24, 'font-weight': 700 });
  g += extra;
  return g;
}

// ---------- примитивы чертежа ----------
function wallSegments(w) {
  const segs = []; let cur = w.u0;
  [...w.ops].sort((p, q) => p.u0 - q.u0).forEach(o => { if (o.u0 > cur) segs.push([cur, o.u0]); cur = o.u1; });
  if (w.u1 > cur) segs.push([cur, w.u1]);
  return segs;
}
function wallsPlan() {
  let g = '';
  WALLS.forEach(w => {
    wallSegments(w).forEach(([a, b]) => {
      const r = w.axis === 'x'
        ? [sx(a), sy(w.a), (b - a) * S, (w.b - w.a) * S]
        : [sx(w.a), sy(a), (w.b - w.a) * S, (b - a) * S];
      g += rect(...r, { fill: '#2b323b', stroke: INK, 'stroke-width': 1 });
    });
    w.ops.forEach(o => {
      const r = w.axis === 'x'
        ? [sx(o.u0), sy(w.a), (o.u1 - o.u0) * S, (w.b - w.a) * S]
        : [sx(w.a), sy(o.u0), (w.b - w.a) * S, (o.u1 - o.u0) * S];
      if (o.kind === 'win') {
        g += rect(...r, { fill: '#fff' });
        g += w.axis === 'z'
          ? line(r[0] + r[2] / 2, r[1], r[0] + r[2] / 2, r[1] + r[3], { 'stroke-width': 1.6, stroke: '#4aa3d8' })
          : line(r[0], r[1] + r[3] / 2, r[0] + r[2], r[1] + r[3] / 2, { 'stroke-width': 1.6, stroke: '#4aa3d8' });
      } else if (o.kind === 'pass') {
        g += line(r[0], r[1], r[0] + r[2], r[1], { 'stroke-dasharray': '4 3', stroke: GREY });
        g += line(r[0], r[1] + r[3], r[0] + r[2], r[1] + r[3], { 'stroke-dasharray': '4 3', stroke: GREY });
      }
    });
  });
  // дверь с двумя створками
  const z = 2.5, r = 0.6;
  g += line(sx(2.7), sy(z), sx(2.7), sy(z - r), { 'stroke-width': 2 }) + line(sx(3.9), sy(z), sx(3.9), sy(z - r), { 'stroke-width': 2 });
  g += el('path', { d: `M${sx(3.3)} ${sy(z)} A${r * S} ${r * S} 0 0 0 ${sx(2.7)} ${sy(z - r)}`, fill: 'none', stroke: GREY, 'stroke-dasharray': '3 3' }, null);
  g += el('path', { d: `M${sx(3.3)} ${sy(z)} A${r * S} ${r * S} 0 0 1 ${sx(3.9)} ${sy(z - r)}`, fill: 'none', stroke: GREY, 'stroke-dasharray': '3 3' }, null);
  return g;
}

function axes() {
  let g = '';
  const ax = [[-5.66, '1'], [0.06, '2'], [4.58, '3']], az = [[-2.56, 'А'], [-1.56, 'Б'], [2.56, 'В']];
  ax.forEach(([x, n]) => {
    g += line(sx(x), sy(BOUNDS.z0) - 52, sx(x), sy(BOUNDS.z1) + 18, { stroke: '#c0392b', 'stroke-dasharray': '14 4 2 4', 'stroke-width': 0.8 });
    g += el('circle', { cx: sx(x), cy: sy(BOUNDS.z0) - 66, r: 14, fill: '#fff', stroke: INK }, null) + text(sx(x), sy(BOUNDS.z0) - 61, n, { 'font-size': 14 });
  });
  az.forEach(([z, n]) => {
    g += line(sx(BOUNDS.x0) - 90, sy(z), sx(BOUNDS.x1) + 18, sy(z), { stroke: '#c0392b', 'stroke-dasharray': '14 4 2 4', 'stroke-width': 0.8 });
    g += el('circle', { cx: sx(BOUNDS.x0) - 104, cy: sy(z), r: 14, fill: '#fff', stroke: INK }, null) + text(sx(BOUNDS.x0) - 104, sy(z) + 5, n, { 'font-size': 14 });
  });
  return g;
}

const mm = m => String(Math.round(m * 1000));
function dimH(x0, x1, y, label, off = 0) {
  const a = sx(x0), b = sx(x1);
  return line(a, y - 6, a, y + 6) + line(b, y - 6, b, y + 6) + line(a - 4, y + 4, a + 4, y - 4, { 'stroke-width': 1.6 }) + line(b - 4, y + 4, b + 4, y - 4, { 'stroke-width': 1.6 })
    + line(a, y, b, y) + text((a + b) / 2 + off, y - 5, label || mm(x1 - x0), { 'font-size': 12 });
}
function dimV(z0, z1, x, label) {
  const a = sy(z0), b = sy(z1);
  return line(x - 6, a, x + 6, a) + line(x - 6, b, x + 6, b) + line(x - 4, a + 4, x + 4, a - 4, { 'stroke-width': 1.6 }) + line(x - 4, b + 4, x + 4, b - 4, { 'stroke-width': 1.6 })
    + line(x, a, x, b) + el('text', { x: x - 6, y: (a + b) / 2, 'font-size': 12, fill: INK, 'text-anchor': 'middle', transform: `rotate(-90 ${x - 6} ${(a + b) / 2})` }, label || mm(z1 - z0));
}
function roomLabels() {
  const cx1 = sx((HALL.x0 + HALL.x1) / 2), cx2 = sx((ENT.x0 + ENT.x1) / 2);
  return text(cx1 + 10, sy(-0.2) - 12, 'Зал ожидания', { 'font-size': 17, 'font-weight': 700 }) + text(cx1 + 10, sy(-0.2) + 6, `${fmt(areaOf(HALL))} м²`, { 'font-size': 14, fill: GREY })
    + text(cx2, sy(0.2) - 12, 'Входная группа', { 'font-size': 17, 'font-weight': 700 }) + text(cx2, sy(0.2) + 6, `${fmt(areaOf(ENT))} м²`, { 'font-size': 14, fill: GREY });
}
function dimsPlan() {
  const yb = sy(BOUNDS.z1) + 34;
  let g = dimH(ENT.x0, 2.7, yb, mm(2.7 - ENT.x0)) + dimH(2.7, 3.9, yb, '1200') + dimH(3.9, ENT.x1, yb, mm(ENT.x1 - 3.9));
  g += dimH(HALL.x0, HALL.x1, yb + 30) + dimH(ENT.x0, ENT.x1, yb + 30) + dimH(BOUNDS.x0, BOUNDS.x1, yb + 60);
  g += dimV(HALL.z0, HALL.z1, sx(BOUNDS.x0) - 40) + dimV(ENT.z0, ENT.z1, sx(BOUNDS.x1) + 42);
  g += dimV(-1.5, -0.05, sx(BOUNDS.x0) - 70, '1450') + dimV(0.05, 1.5, sx(BOUNDS.x0) - 70, '1450');
  return g;
}
function cutMark() {
  const z = -0.3, y = sy(z);
  const arrow = x => el('path', { d: `M${x} ${y - 16} L${x} ${y + 16}`, stroke: INK, 'stroke-width': 3 }, null);
  return line(sx(BOUNDS.x0) - 28, y, sx(BOUNDS.x1) + 28, y, { 'stroke-dasharray': '18 5 3 5', 'stroke-width': 1.6, stroke: ACC })
    + arrow(sx(BOUNDS.x0) - 28) + arrow(sx(BOUNDS.x1) + 28)
    + text(sx(BOUNDS.x0) - 40, y - 20, '1', { 'font-size': 16, 'font-weight': 700, fill: ACC }) + text(sx(BOUNDS.x1) + 40, y - 20, '1', { 'font-size': 16, 'font-weight': 700, fill: ACC });
}

// ---------- лист 1: планировка ----------
function sheetPlan(v) {
  const L = layout(v), P = positions(v);
  let g = '';
  // пол
  g += rect(sx(HALL.x0), sy(HALL.z0), (HALL.x1 - HALL.x0) * S, (HALL.z1 - HALL.z0) * S, { fill: '#f6f1e8', stroke: 'none' });
  g += rect(sx(ENT.x0), sy(ENT.z0), (ENT.x1 - ENT.x0) * S, (ENT.z1 - ENT.z0) * S, { fill: '#f6f1e8', stroke: 'none' });
  // ковёр
  g += el('circle', { cx: sx(L.rug.x), cy: sy(L.rug.z), r: L.rug.r * S, fill: '#e7e1f3', stroke: '#b8aee0', 'stroke-dasharray': '5 4' }, null);
  g += wallsPlan() + axes();
  const fur = (r, fill, rx = 3) => rect(sx(r.x0), sy(r.z0), (r.x1 - r.x0) * S, (r.z1 - r.z0) * S, { fill, rx, stroke: INK, 'stroke-width': 1.3 });
  g += fur(L.desk, '#dff0ea') + fur(L.arch, '#ffe7a8', 1);
  g += rect(sx(L.cx - 0.55), sy(-1.35), 40, 22, { fill: '#2b323b', rx: 2 }) + rect(sx(L.cx + 0.55) - 40, sy(-1.35), 40, 22, { fill: '#2b323b', rx: 2 });
  g += fur(L.sofa, '#e5dcf6', 10) + fur(L.bench, '#e5dcf6', 8) + fur(L.bar, '#f1dcc0') + fur(L.ward, '#f1dcc0', 2);
  L.chairs.forEach(c => { g += rect(sx(c.x - 0.31), sy(c.z - 0.3), 62, 60, { fill: '#e5dcf6', rx: 14, stroke: INK, 'stroke-width': 1.3 }); });
  L.tables.forEach(c => { g += el('circle', { cx: sx(c.x), cy: sy(c.z), r: 12, fill: '#fff', stroke: INK }, null); });
  // номера позиций
  g += wavesPlan(v);
  const anchors = { 1: [L.cx, -0.98], 2: [L.cx - 1.55, -1.45], 3: [1.2, 2.17], 4: [-5.0, 0.0], 5: [-1.7, -2.2], 6: [-4.35, -2.17], 7: [-0.27, -1.5], 8: [-2.75, -2.3] };
  P.forEach(p => { const [x, z] = anchors[p.n]; g += el('circle', { cx: sx(x), cy: sy(z), r: 11, fill: ACC }, null) + text(sx(x), sy(z) + 4.5, p.n, { fill: '#fff', 'font-size': 13, 'font-weight': 700 }); });
  g += roomLabels() + dimsPlan() + cutMark();
  // экспликация
  const ty = 792;
  g += text(60, ty - 12, 'Экспликация позиций', { 'text-anchor': 'start', 'font-size': 15, 'font-weight': 700 });
  P.forEach((p, i) => {
    const y = ty + i * 22;
    g += rect(60, y, 700, 22, { stroke: '#cdd3da' }) + line(100, y, 100, y + 22, { stroke: '#cdd3da' }) + line(400, y, 400, y + 22, { stroke: '#cdd3da' });
    g += text(80, y + 16, p.n, { 'font-weight': 700 }) + text(110, y + 16, p.name, { 'text-anchor': 'start' }) + text(410, y + 16, p.note, { 'text-anchor': 'start', fill: GREY, 'font-size': 12 });
  });
  g += el('g', { transform: `translate(${W - 90} 90)` }, el('circle', { r: 30, fill: 'none', stroke: INK }, null) + el('path', { d: 'M0 -26 L9 14 L0 7 L-9 14 Z', fill: INK }, null) + text(0, -36, 'С', { 'font-size': 14 }));
  return frame(1, 'Планировка. Вариант ' + (v === 'A' ? 'А · стойка по центру' : 'Б · стойка слева'), g);
}

// ---------- лист 2: электрика ----------
function sheetElec(v) {
  let g = rect(sx(HALL.x0), sy(HALL.z0), (HALL.x1 - HALL.x0) * S, (HALL.z1 - HALL.z0) * S, { fill: '#fafafa', stroke: 'none' })
    + rect(sx(ENT.x0), sy(ENT.z0), (ENT.x1 - ENT.x0) * S, (ENT.z1 - ENT.z0) * S, { fill: '#fafafa', stroke: 'none' });
  g += armGrid() + wallsPlan() + axes() + roomLabels();
  const lamp = (x, z) => rect(sx(x - .3) + 1, sy(z - .3) + 1, 58, 58, { fill: '#fff6d6', stroke: '#b8860b', 'stroke-width': 1.4 }) + line(sx(x - .3) + 1, sy(z - .3) + 1, sx(x + .3) - 1, sy(z + .3) - 1, { stroke: '#b8860b' }) + line(sx(x + .3) - 1, sy(z - .3) + 1, sx(x - .3) + 1, sy(z + .3) - 1, { stroke: '#b8860b' });
  CEIL_LIGHTS.forEach(([x, z]) => { g += lamp(x, z); });
  const sym = {
    socket: (x, y) => el('circle', { cx: x, cy: y, r: 7, fill: '#fff', stroke: '#1d4ed8', 'stroke-width': 1.8 }, null) + line(x - 7, y + 3, x + 7, y + 3, { stroke: '#1d4ed8', 'stroke-width': 1.4 }),
    data: (x, y) => el('path', { d: `M${x} ${y - 8} L${x + 8} ${y + 7} L${x - 8} ${y + 7} Z`, fill: '#fff', stroke: '#7c3aed', 'stroke-width': 1.8 }, null),
    switch: (x, y) => rect(x - 6, y - 6, 12, 12, { fill: '#fff', stroke: '#c0392b', 'stroke-width': 1.8 }),
  };
  electrics(v).forEach(e => { g += sym[e.t](sx(e.x), sy(e.z)); });
  // линия арки
  const L = layout(v);
  g += line(sx(L.cx - 1.3), sy(-1.46), sx(L.cx + 1.3), sy(-1.46), { stroke: '#e0a100', 'stroke-width': 3 }) + text(sx(L.cx), sy(-1.62) - 8, 'LED-линия арки и вывески', { 'font-size': 11, fill: '#8a6500' });
  // легенда
  const lx = 60, ly = 800;
  g += text(lx, ly - 12, 'Условные обозначения', { 'text-anchor': 'start', 'font-size': 15, 'font-weight': 700 });
  const items = [
    [sym.socket(lx + 12, ly + 14), 'Розетка 220 В, 0,3 м от пола (у стойки — над столешницей)'],
    [sym.data(lx + 12, ly + 46), 'Слаботочная розетка (сеть, ТВ)'],
    [sym.switch(lx + 12, ly + 78), 'Выключатель, 0,9 м от пола'],
    [rect(lx + 2, ly + 100, 20, 20, { fill: '#fff6d6', stroke: '#b8860b', 'stroke-width': 1.4 }), 'LED-панель Армстронг 600×600, 36 Вт, встроена в сетку'],
    [rect(lx + 2, ly + 132, 20, 20, { fill: '#fff', stroke: '#d5d9de', 'stroke-width': 1.4 }), 'Плита потолка Армстронг 600×600, белый Т-профиль'],
  ];
  items.forEach(([s, t], i) => { g += s + text(lx + 36, ly + 18 + i * 32, t, { 'text-anchor': 'start', 'font-size': 13 }); });
  g += dimsPlan();
  return frame(2, 'Потолок Армстронг, свет и розетки', g);
}

// ---------- лист 3: разрез 1–1 ----------
function sheetSection(v) {
  const L = layout(v);
  const x0 = 150, yF = 690, k = 100;           // пол на y=690, масштаб 1:50 по высоте
  const X = x => +(x0 + (x - BOUNDS.x0) * k).toFixed(1), Y = y => +(yF - y * k).toFixed(1);
  const R = (xa, xb, ya, yb, a = {}) => rect(X(xa), Y(yb), (xb - xa) * k, (yb - ya) * k, a);
  let g = '';
  // дальние стены (фасады) — светлым
  g += R(ENT.x0, ENT.x1, 0, H, { fill: '#fbf8f3', stroke: 'none' }) + R(HALL.x0, HALL.x1, 0, H, { fill: '#f7f2ea', stroke: 'none' });
  // арка и роспись
  const ax0 = L.cx - 1.3, ax1 = L.cx + 1.3;
  g += el('path', { d: `M${X(ax0)} ${Y(0)} V${Y(1.9)} A${1.3 * k} ${1.3 * k} 0 0 1 ${X(ax1)} ${Y(1.9)} V${Y(0)}`, fill: '#efe9fb', stroke: '#e0a100', 'stroke-width': 5 }, null);
  g += '<defs><linearGradient id="logoG" x1="0" x2="1"><stop offset="0" stop-color="#5db8e8"/><stop offset=".34" stop-color="#8b7bd8"/><stop offset=".67" stop-color="#e8695f"/><stop offset="1" stop-color="#f2b632"/></linearGradient></defs>';
  g += R(L.cx - 1.0, L.cx + 1.0, 1.55, 1.95, { fill: 'url(#logoG)', stroke: INK, 'stroke-width': 1 }) + text(X(L.cx), Y(1.72) + 5, 'ДофаминМед', { fill: '#fff', 'font-size': 15, 'font-weight': 700 });
  g += R(L.desk.x0, L.desk.x1, 0, 0.78, { fill: '#dff0ea' }) + R(L.desk.x0 - 0.05, L.desk.x1 + 0.05, 0.78, 0.82, { fill: '#fff' }) + R(L.desk.x0, L.desk.x1, 0.82, 1.1, { fill: '#f1dcc0' });
  g += R(L.cx - 0.8, L.cx - 0.4, 0.82, 1.3, { fill: '#2b323b' }) + R(L.cx + 0.4, L.cx + 0.8, 0.82, 1.3, { fill: '#2b323b' });
  // зал: экран и банкетка, стойка, гардероб
  const b = L.bench, bar = L.bar, wd = L.ward;
  g += R(b.x0, b.x1, 0, 0.45, { fill: '#e5dcf6' }) + R(b.x0, b.x1, 0.45, 0.85, { fill: '#e5dcf6' }) + R(-2.3, -1.1, 1.2, 1.85, { fill: '#2b323b' }) + text(X(-1.7), Y(1.52) + 4, '55″', { fill: '#fff', 'font-size': 12 });
  g += R(bar.x0, bar.x1, 0, 0.9, { fill: '#f1dcc0' }) + R(bar.x0 - 0.05, bar.x1 + 0.05, 0.9, 0.94, { fill: '#fff' });
  g += R(-5.0, -4.6, 0.94, 1.35, { fill: '#8a93a0' }) + R(-4.3, -3.5, 0.94, 1.4, { fill: '#cfe7f5', 'stroke-width': 1.2 });
  [-4.9, -4.3, -3.7].forEach(x => { g += line(X(x), Y(H), X(x), Y(1.9), { stroke: GREY }) + el('circle', { cx: X(x), cy: Y(1.8), r: 11, fill: '#fff', stroke: INK }, null); });
  g += R(wd.x0, wd.x1, 0, 1.9, { fill: '#f1dcc0', 'stroke-width': 1.5 });
  // перегородка и стены в разрезе
  const hatch = (xa, xb, ya, yb) => R(xa, xb, ya, yb, { fill: 'url(#hat)', 'stroke-width': 1.6 });
  g += el('defs', {}, el('pattern', { id: 'hat', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, line(0, 0, 0, 8, { stroke: INK, 'stroke-width': 1 })));
  g += hatch(-5.72, -5.6, 0, 0.75) + hatch(-5.72, -5.6, 2.45, H) + hatch(0, 0.12, 0, H) + hatch(4.52, 4.64, 0, H);
  // окно (остекление)
  g += R(-5.72, -5.6, 0.75, 2.45, { fill: '#dff0fb', 'stroke-width': 1.2 }) + line(X(-5.66), Y(0.75), X(-5.66), Y(2.45), { stroke: '#4aa3d8', 'stroke-width': 2 });
  // перекрытия
  g += R(BOUNDS.x0, BOUNDS.x1, -0.3, 0, { fill: 'url(#hat)', 'stroke-width': 2 }) + R(BOUNDS.x0, BOUNDS.x1, H, H + 0.25, { fill: 'url(#hat)', 'stroke-width': 2 });
  g += text(X(-2.8), Y(H) - 36, 'Подвесной потолок Армстронг 600×600, LED-панели в сетке', { 'font-size': 12, fill: GREY });
  // размеры по высоте
  const dv = (xx, ya, yb, label) => line(xx - 6, Y(ya), xx + 6, Y(ya)) + line(xx - 6, Y(yb), xx + 6, Y(yb)) + line(xx, Y(ya), xx, Y(yb)) + el('text', { x: xx - 6, y: (Y(ya) + Y(yb)) / 2, 'font-size': 12, 'text-anchor': 'middle', fill: INK, transform: `rotate(-90 ${xx - 6} ${(Y(ya) + Y(yb)) / 2})` }, label);
  g += dv(X(BOUNDS.x1) + 40, 0, H, '2960') + dv(X(BOUNDS.x1) + 80, 0, 0.78, '780') + dv(X(BOUNDS.x1) + 80, 1.55, 1.95, '400');
  g += dv(X(BOUNDS.x0) - 30, 0.75, 2.45, '1700');
  const yb = Y(-0.3) + 40;
  g += dimH2(X(HALL.x0), X(HALL.x1), yb, mm(HALL.x1 - HALL.x0)) + dimH2(X(ENT.x0), X(ENT.x1), yb, mm(ENT.x1 - ENT.x0)) + dimH2(X(BOUNDS.x0), X(BOUNDS.x1), yb + 28, mm(BOUNDS.x1 - BOUNDS.x0));
  // отметки уровня
  [[0, '±0,000'], [H, '+2,960']].forEach(([y, t]) => { g += line(X(BOUNDS.x1) + 110, Y(y), X(BOUNDS.x1) + 150, Y(y)) + text(X(BOUNDS.x1) + 156, Y(y) + 4, t, { 'text-anchor': 'start', 'font-size': 12 }); });
  g += text(60, 100, 'Разрез 1–1 · вид на торцевые стены', { 'text-anchor': 'start', 'font-size': 15, fill: ACC, 'font-weight': 700 });
  return frame(3, 'Разрез 1–1', g);
}
function dimH2(a, b, y, label) {
  return line(a, y - 6, a, y + 6) + line(b, y - 6, b, y + 6) + line(a - 4, y + 4, a + 4, y - 4, { 'stroke-width': 1.6 }) + line(b - 4, y + 4, b + 4, y - 4, { 'stroke-width': 1.6 }) + line(a, y, b, y) + text((a + b) / 2, y - 5, label, { 'font-size': 12 });
}

// ---------- лист 4: ведомость отделки ----------
function sheetFinish() {
  const f = finish();
  const cols = [60, 330, 600, 880, 1090, 1250, 1340];
  const head = ['Помещение', 'Пол', 'Стены', 'Потолок', 'Площадь пола, м²', 'Стены, м²'];
  let g = ''; let y = 130;
  const row = (cells, bold, h = 54, fill) => {
    let r = rect(cols[0], y, cols[6] - cols[0], h, { fill: fill || 'none', stroke: '#cdd3da' });
    cells.forEach((c, i) => {
      if (i > 0) r += line(cols[i], y, cols[i], y + h, { stroke: '#cdd3da' });
      const words = String(c).split('\n');
      words.forEach((wd, j) => { r += text(cols[i] + 10, y + 22 + j * 17, wd, { 'text-anchor': 'start', 'font-weight': bold ? 700 : 400, 'font-size': 13 }); });
    });
    y += h; return r;
  };
  g += row(head, true, 40, '#eef3f1');
  g += row(['Входная группа', 'Кварцвинил «дуб светлый»,\nплинтус в цвет стены', 'Штукатурка кремовая;\nволны в арке и справа', 'Армстронг 600×600,\nLED-панели 600×600', fmt(f.ent.area), fmt(f.ent.walls)], false, 60);
  g += row(['Зал ожидания', 'Кварцвинил «дуб светлый»,\nковёр в центре', 'Штукатурка кремовая;\nволны на 2 стенах', 'Армстронг 600×600,\nLED-панели 600×600', fmt(f.hall.area), fmt(f.hall.walls)], false, 60);
  g += row(['Итого', '', '', '', fmt(f.ent.area + f.hall.area), fmt(f.ent.walls + f.hall.walls)], true, 40, '#f6f1e8');
  y += 40;
  g += text(60, y, 'Мебель и материалы', { 'text-anchor': 'start', 'font-size': 15, 'font-weight': 700 }); y += 14;
  const mats = [
    ['Обивка', 'Кожа или замша, 4 цвета', 'Голубой, фиолетовый, коралловый, солнечный'],
    ['Роспись', 'Волны, 4 стены', 'Интерьерная моющаяся краска, те же 4 цвета'],
    ['Потолок', 'Армстронг 600×600', 'Плиты на белом Т-профиле, LED-панели в сетке'],
    ['Шпон', 'Тёплый карамельный дуб', 'Кофейная стойка, гардероб, фасад стойки'],
    ['Столешницы', 'Кварцевый камень, белый', 'Регистрация и кофейная стойка'],
  ];
  mats.forEach(m => { g += row([m[0], m[1], m[2], '', '', ''], false, 36); });
  g += text(60, y + 30, 'Расчёт площадей выполнен по чистым размерам помещений; вычтены проёмы окна, двери и прохода. Перед закупкой нужны обмеры.', { 'text-anchor': 'start', 'font-size': 12, fill: GREY });
  return frame(4, 'Ведомость отделки и материалов', g);
}

export const SHEETS = [
  { id: 'plan', label: 'Планировка', draw: sheetPlan },
  { id: 'elec', label: 'Электрика', draw: sheetElec },
  { id: 'sect', label: 'Разрез 1–1', draw: sheetSection },
  { id: 'fin', label: 'Отделка', draw: sheetFinish },
];

export function renderSheet(id, variant) {
  const s = SHEETS.find(x => x.id === id) || SHEETS[0];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${HH}" font-family="Segoe UI, Arial, sans-serif" role="img" aria-label="${s.label}"><rect width="${W}" height="${HH}" fill="#fff"/>${s.draw(variant)}</svg>`;
}
