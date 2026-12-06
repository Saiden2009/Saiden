import { UPGRADES, PRESTIGE, ITEMS, WOODS, AXE } from './config.js';

const KEY = 'logging-sim-save-v1';

function freshUpgrades() {
  const u = {};
  for (const d of UPGRADES) u[d.id] = 0;
  return u;
}

function newShift(prev) {
  const prestige = prev ? prev.prestige : { count: 0, bonuses: {} };
  return {
    version: 1,
    money: (prestige.bonuses.start || 0) * 1000,
    upgrades: freshUpgrades(),
    inventory: [],
    durability: AXE.durability[0],
    machines: {},
    truck: { u: 0, bed: [] },
    prestige,
    stats: prev ? prev.stats : { felled: 0, earned: 0, golden: 0, playTime: 0 },
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      const base = newShift();
      Object.assign(base, s);
      base.upgrades = Object.assign(freshUpgrades(), s.upgrades);
      base.prestige = Object.assign({ count: 0, bonuses: {} }, s.prestige);
      base.truck = Object.assign({ u: 0, bed: [] }, s.truck);
      return base;
    }
  } catch (e) {
    console.warn('Save load failed', e);
  }
  return newShift();
}

export const state = load();

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Save failed', e);
  }
}

export function resetAll() {
  localStorage.removeItem(KEY);
  location.reload();
}

/** «Новая смена»: сброс прогресса, перманентный бонус и +25% к ценам. */
export function startNewShift(bonusId) {
  state.prestige.count += 1;
  state.prestige.bonuses[bonusId] = (state.prestige.bonuses[bonusId] || 0) + 1;
  const s = newShift(state);
  localStorage.setItem(KEY, JSON.stringify(s));
  location.reload();
}

export const lvl = (id) => state.upgrades[id] || 0;
export const bonus = (id) => state.prestige.bonuses[id] || 0;
export const priceMult = () => Math.pow(PRESTIGE.priceStep, state.prestige.count);

export function itemValue(item) {
  return Math.round(ITEMS[item.kind].price * WOODS[item.wood].mult * priceMult());
}
