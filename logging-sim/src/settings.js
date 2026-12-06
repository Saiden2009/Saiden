// Настройки графики для ПК: разрешение рендера, тени, дальность, FOV, масштаб интерфейса.
const KEY = 'logging-sim-settings-v1';

export const RES_OPTIONS = [
  { id: 'native', name: 'Родное (как у монитора)' },
  { id: '2160', name: '3840×2160 (4K)', h: 2160 },
  { id: '1440', name: '2560×1440', h: 1440 },
  { id: '1080', name: '1920×1080 (Full HD)', h: 1080 },
  { id: '900', name: '1600×900', h: 900 },
  { id: '720', name: '1280×720', h: 720 },
];

export const SHADOW_OPTIONS = [
  { id: 'off', name: 'Выкл', size: 0 },
  { id: 'low', name: 'Низкие', size: 1024 },
  { id: 'high', name: 'Высокие', size: 2048 },
  { id: 'ultra', name: 'Ультра', size: 4096 },
];

export const DIST_OPTIONS = [
  { id: 'near', name: 'Близко', fog: 180 },
  { id: 'mid', name: 'Средне', fog: 280 },
  { id: 'far', name: 'Далеко', fog: 420 },
];

const DEFAULTS = { res: '1080', shadows: 'high', dist: 'mid', fov: 75, ui: 'auto', sens: 1 };

export const settings = (() => {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...DEFAULTS };
  }
})();

export function saveSettings() {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* нет хранилища — настройки на одну сессию */
  }
}

/** Множитель пикселей рендера: целевая высота кадра / высота окна в CSS-пикселях. */
export function pixelRatio() {
  const dpr = window.devicePixelRatio || 1;
  const opt = RES_OPTIONS.find((o) => o.id === settings.res);
  if (!opt || !opt.h) return Math.min(dpr, 2);
  const physicalH = window.innerHeight * dpr;
  const targetH = Math.min(opt.h, physicalH); // не рендерим больше, чем умеет экран
  return Math.max(0.5, targetH / window.innerHeight);
}

/** Масштаб интерфейса: эталон — 1080p. На 1440p/4K всё крупнее, на маленьких окнах — мельче. */
export function uiScale() {
  if (settings.ui !== 'auto') return +settings.ui;
  return Math.min(2, Math.max(0.75, window.innerHeight / 1000));
}
