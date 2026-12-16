// Общие данные проекта: из них строятся и 3D-сцена, и чертежи (размеры в метрах).
export const H = 2.96;          // высота помещений по обмеру
export const T = 0.12;          // толщина перегородок и облицовки стен

// Чистые размеры помещений (внутри стен)
export const HALL = { x0: -5.6, x1: 0, z0: -2.5, z1: 2.5, name: 'Зал ожидания' };
export const ENT = { x0: 0.12, x1: 4.52, z0: -1.5, z1: 2.5, name: 'Входная группа' };
export const areaOf = r => +((r.x1 - r.x0) * (r.z1 - r.z0)).toFixed(2);

// Стены: axis — вдоль какой оси идёт стена; a..b — толщина; u0..u1 — длина; ops — проёмы
export const WALLS = [
  { id: 'hallLeft', side: 'left', axis: 'z', a: -5.72, b: -5.6, u0: -2.62, u1: 2.62, ops: [
    { u0: -1.5, u1: -0.05, y0: 0.75, y1: 2.45, kind: 'win', n: 0 },
    { u0: 0.05, u1: 1.5, y0: 0.75, y1: 2.45, kind: 'win', n: 1 } ] },
  { id: 'hallBack', side: 'back', axis: 'x', a: -2.62, b: -2.5, u0: -5.6, u1: 0, ops: [] },
  { id: 'hallFront', side: 'front', axis: 'x', a: 2.5, b: 2.62, u0: -5.6, u1: 0, ops: [] },
  { id: 'entBack', side: 'back', axis: 'x', a: -1.62, b: -1.5, u0: 0.12, u1: 4.52, ops: [] },
  { id: 'entFront', side: 'front', axis: 'x', a: 2.5, b: 2.62, u0: 0.12, u1: 4.52, ops: [
    { u0: 2.7, u1: 3.9, y0: 0, y1: 2.2, kind: 'door' } ] },
  { id: 'entRight', side: 'right', axis: 'z', a: 4.52, b: 4.64, u0: -1.62, u1: 2.62, ops: [] },
  { id: 'partition', side: 'mid', axis: 'z', a: 0, b: 0.12, u0: -2.62, u1: 2.62, ops: [
    { u0: 0.3, u1: 1.7, y0: 0, y1: 2.3, kind: 'pass' } ] },
];

// Габарит всего плана с учётом стен
export const BOUNDS = { x0: -5.72, x1: 4.64, z0: -2.62, z1: 2.62 };

export const deskX = v => (v === 'A' ? 2.32 : 1.6);

// Расстановка (зависит от варианта А — по центру, Б — слева)
export function layout(v) {
  const cx = deskX(v);
  return {
    cx,
    desk: { x0: cx - 1.2, x1: cx + 1.2, z0: -1.45, z1: -0.7 },
    arch: { x0: cx - 1.4, x1: cx + 1.4, z0: -1.5, z1: -1.36 },
    sofa: { x0: 0.45, x1: 1.95, z0: 1.9, z1: 2.45 },
    chairs: [-1.4, -0.5, 0.5, 1.4].map(z => ({ x: -5.0, z })),
    tables: [-0.95, 0.95].map(z => ({ x: -5.0, z })),
    bench: { x0: -2.7, x1: -0.7, z0: -2.45, z1: -1.95 },
    bar: { x0: -5.4, x1: -3.3, z0: -2.45, z1: -1.9 },
    ward: { x0: -0.55, x1: 0, z0: -2.4, z1: -0.6 },
    rug: { x: -2.9, z: 0.35, r: 1.35 },
  };
}

// Позиции для экспликации (номера на плане)
export function positions(v) {
  const L = layout(v);
  return [
    { n: 1, name: 'Стойка регистрации', note: 'Кварцевая столешница, фасад в коже или замше', r: L.desk },
    { n: 2, name: 'Световая арка', note: 'Профиль со скрытой подсветкой', r: L.arch },
    { n: 3, name: 'Диван у зеркала', note: 'Повторяет ритм спинки большого дивана', r: L.sofa },
    { n: 4, name: 'Кресла у окна (4 шт.)', note: 'Голубое, солнечное, коралловое, фиолетовое', r: { x0: -5.35, x1: -4.65, z0: -1.75, z1: 1.75 } },
    { n: 5, name: 'Банкетка у экрана', note: 'Над ней панель 55″', r: L.bench },
    { n: 6, name: 'Кофейная стойка', note: 'Шпон, кофемашина и витрина', r: L.bar },
    { n: 7, name: 'Гардероб', note: 'Открытая штанга и полка', r: L.ward },
    { n: 8, name: 'Роспись «волны» (4 стены)', note: 'Голубой, фиолетовый, коралловый, солнечный', r: { x0: -3.0, x1: -0.6, z0: -2.5, z1: -2.47 } },
  ];
}

// Потолок Армстронг: сетка 600×600 от угла каждого помещения (x0, z0).
// Светильники — LED-панели 600×600 в центрах плит (x, z).
export const TILE = 0.6;
export const CEIL_LIGHTS = [
  [1.62, -0.6], [3.42, -0.6], [1.62, 1.2], [3.42, 1.2],
  [-4.1, -1.0], [-2.3, -1.0], [-0.5, -1.0], [-4.1, 1.4], [-2.3, 1.4], [-0.5, 1.4],
];

// Роспись «волны» на стенах (зависит от положения стойки)
export function waves(v) {
  const cx = deskX(v);
  return [
    { id: 'arch', name: 'В арке ресепшена', x0: cx - 1.3, x1: cx + 1.3, z0: -1.5, z1: -1.47 },
    { id: 'hall', name: 'За банкеткой', x0: -3.0, x1: -0.6, z0: -2.5, z1: -2.47 },
    { id: 'right', name: 'Правая стена входа', x0: 4.49, x1: 4.52, z0: -1.3, z1: 1.5 },
    { id: 'front', name: 'Стена зала у входа', x0: -4.4, x1: -1.6, z0: 2.47, z1: 2.5 },
  ];
}

// Электрика (x, z, тип)
export function electrics(v) {
  const cx = deskX(v);
  return [
    { x: cx - 0.7, z: -1.47, t: 'socket' }, { x: cx + 0.7, z: -1.47, t: 'socket' },
    { x: cx, z: -1.47, t: 'data' },
    { x: -5.58, z: -1.0, t: 'socket' }, { x: -5.58, z: 1.0, t: 'socket' },
    { x: -4.6, z: -2.48, t: 'socket' }, { x: -3.9, z: -2.48, t: 'socket' },
    { x: -1.7, z: -2.48, t: 'socket' }, { x: -1.4, z: -2.48, t: 'data' },
    { x: 2.5, z: 2.48, t: 'switch' }, { x: 0.15, z: 0.12, t: 'switch' },
    { x: -0.02, z: 0.12, t: 'switch' },
  ];
}

// Ведомость отделки (площади считаются из размеров)
export function finish() {
  const per = r => 2 * ((r.x1 - r.x0) + (r.z1 - r.z0));
  const win = 2 * 1.45 * 1.7, door = 1.2 * 2.2, pass = 1.4 * 2.3;
  const hallWalls = per(HALL) * H - win - pass;
  const entWalls = per(ENT) * H - door - pass;
  const plHall = per(HALL) - 2 * 1.45 - 1.4, plEnt = per(ENT) - 1.2 - 1.4;
  return {
    hall: { area: areaOf(HALL), walls: hallWalls, plinth: plHall },
    ent: { area: areaOf(ENT), walls: entWalls, plinth: plEnt },
  };
}

export const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
