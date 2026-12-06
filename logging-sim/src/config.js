// Все балансовые числа игры — в одном месте. Подбираются плейтестом.

export const WOODS = {
  birch: {
    id: 'birch', name: 'Берёза', height: 6, hits: 6, logs: 2, boards: 2, mult: 1,
    radius: 0.2, trunk: 0xe6e1d3, crown: 0x8bc34a, plank: 0xead9b0,
  },
  pine: {
    id: 'pine', name: 'Сосна', height: 9, hits: 10, logs: 3, boards: 3, mult: 1.6,
    radius: 0.28, trunk: 0x8a5a3c, crown: 0x2f6e3b, plank: 0xdcae72,
  },
  oak: {
    id: 'oak', name: 'Дуб', height: 13, hits: 20, logs: 4, boards: 4, mult: 4,
    radius: 0.42, trunk: 0x5b4330, crown: 0x5a8a2c, plank: 0xa97b4f,
  },
};

// slots — сколько места занимает предмет при переноске (доска = ¼ места)
export const ITEMS = {
  log: { name: 'Бревно', plural: 'Брёвна', price: 10, slots: 1, icon: '🪵' },
  board: { name: 'Доска', plural: 'Доски', price: 25, slots: 0.25, icon: '🟫' },
  round: { name: 'Оцилиндр. бревно', plural: 'Оцилиндровка', price: 70, slots: 1, icon: '🛢️' },
  furniture: { name: 'Мебель', plural: 'Мебель', price: 260, slots: 1, icon: '🪑' },
};

// Топор: уровень 0 — ржавый, 1–5 покупаются. Удары = ceil(стойкость / сила)
export const AXE = {
  power: [1, 1.2, 1.45, 1.8, 2.3, 3],
  durability: [60, 80, 100, 130, 170, 220],
  names: ['Ржавый топор', 'Топор', 'Хороший топор', 'Стальной топор', 'Колун мастера', 'Легендарный топор'],
  head: [0x7a5f4c, 0x8a8f94, 0xa9b0b6, 0xd0d7dd, 0x6fb7d9, 0xffc93c],
  swingTime: 0.5,
  dullFactor: 0.4,
};

export const CARRY = {
  slots: [1, 2, 3, 6, 10],
  names: ['Руки', 'Рюкзак', 'Тачка', 'Большая тачка', 'Тачка-телега'],
};

export const RUN = [1, 1.2, 1.4, 1.65];

export const TRUCK = { slots: [12, 24], sellMult: 1.5, maxSpeed: 17, reverse: 5, accel: 7, nearDist: 22 };

export const TREE = {
  regrowMin: 45, regrowMax: 90, growTime: 14,
  goldenChance: 0.03, goldenBonus: 250,
  leanMinDeg: 3, leanMaxDeg: 5, maxLeanDeg: 18,
  fallTime: 2,
  delimbFactor: 0.5, // прочность веток = hits * factor
  cutFactor: 0.3,    // прочность одного реза = hits * factor
};

export const COMBO = { window: 20, step: 0.25, max: 3, bonus: 6 };

export const SHARPEN_COST = 10;
export const REACH = 3.6;

export const HIRE = { chopInterval: 1.1, power: 1.2, speed: 3.2, processTime: 5 };

export const UPGRADES = [
  { id: 'axe', name: 'Топор', icon: '🪓', max: 5, costs: [100, 300, 900, 2500, 6000] },
  { id: 'carry', name: 'Переноска', icon: '🛒', max: 4, costs: [150, 500, 1500, 4000] },
  { id: 'run', name: 'Ботинки', icon: '👢', max: 3, costs: [200, 800, 2500] },
  { id: 'zonePine', name: 'Участок: Сосновый бор', icon: '🌲', max: 1, costs: [1200] },
  { id: 'truck', name: 'Ремонт пикапа', icon: '🛻', max: 1, costs: [1500] },
  { id: 'sawmill2', name: 'Пилорама №2', icon: '⚙️', max: 1, costs: [2000] },
  { id: 'lathe', name: 'Оцилиндровочный станок', icon: '🛢️', max: 1, costs: [3000] },
  { id: 'truckBed', name: 'Наращённый кузов', icon: '📦', max: 1, costs: [3000], requires: 'truck' },
  { id: 'zoneOak', name: 'Участок: Дубрава', icon: '🌳', max: 1, costs: [6000] },
  { id: 'workshop', name: 'Столярный цех', icon: '🪑', max: 1, costs: [8000] },
  { id: 'hire', name: 'Наёмный дровосек', icon: '👷', max: 3, costs: [2500, 6000, 12000], noPrestige: true },
];

export const PRESTIGE = {
  priceStep: 1.25,
  bonuses: [
    { id: 'power', name: 'Сильный замах', desc: '+25% к силе удара' },
    { id: 'carry', name: 'Крепкая спина', desc: '+2 места переноски' },
    { id: 'speed', name: 'Лёгкие ноги', desc: '+15% к скорости ходьбы' },
    { id: 'saw', name: 'Смазанные станки', desc: '+50% к скорости станков' },
    { id: 'start', name: 'Стартовый капитал', desc: '+1000 ₽ в начале смены' },
  ],
};
