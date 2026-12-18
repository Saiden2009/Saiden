/* Грибница — форматирование чисел и времени */
(function (root) {
  'use strict';
  const M = root.MYC = root.MYC || {};

  const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No',
    'Dc', 'UDc', 'DDc', 'TDc', 'QaDc', 'QiDc', 'SxDc', 'SpDc', 'OcDc', 'NoDc',
    'Vg', 'UVg', 'DVg', 'TVg', 'QaVg', 'QiVg', 'SxVg', 'SpVg', 'OcVg', 'NoVg',
    'Tg', 'UTg', 'DTg', 'TTg', 'QaTg', 'QiTg', 'SxTg', 'SpTg', 'OcTg', 'NoTg'];

  function trunc(x, digits) {
    const p = Math.pow(10, digits);
    return Math.floor(x * p + 1e-7) / p;
  }

  function strip(str) {
    if (str.indexOf('.') < 0) return str;
    return str.replace(/0+$/, '').replace(/\.$/, '');
  }

  const F = M.fmt = {
    notation: 'short',
    dec: ',',
    lang: 'ru',

    setLang(lang) {
      this.lang = lang;
      this.dec = lang === 'ru' ? ',' : '.';
    },

    num(n) {
      if (n !== n || n == null) return '0';
      if (!isFinite(n)) return '∞';
      if (n < 0) return '−' + F.num(-n);
      if (n < 1000) {
        if (n === 0) return '0';
        let s;
        if (n < 10) s = strip(trunc(n, 2).toFixed(2));
        else if (n < 100) s = strip(trunc(n, 1).toFixed(1));
        else s = String(Math.floor(n + 1e-9));
        return s.replace('.', F.dec);
      }
      let e3 = Math.floor(Math.log10(n) / 3);
      if (F.notation === 'sci' || e3 >= SUFFIXES.length) return F.sci(n);
      let m = n / Math.pow(10, e3 * 3);
      if (m >= 1000) { m /= 1000; e3++; }
      if (m < 1) { m *= 1000; e3--; }
      if (e3 >= SUFFIXES.length) return F.sci(n);
      const d = m < 10 ? 2 : m < 100 ? 1 : 0;
      return trunc(m, d).toFixed(d).replace('.', F.dec) + SUFFIXES[e3];
    },

    sci(n) {
      let e = Math.floor(Math.log10(n));
      let m = n / Math.pow(10, e);
      if (m >= 10) { m /= 10; e++; }
      if (m < 1) { m *= 10; e--; }
      return trunc(m, 2).toFixed(2).replace('.', F.dec) + 'e' + e;
    },

    // целые: 1 234 / 12,3K
    int(n) {
      if (!isFinite(n)) return '∞';
      if (n < 100000) return Math.floor(n).toLocaleString(F.lang === 'ru' ? 'ru-RU' : 'en-US');
      return F.num(n);
    },

    pct(x) {
      // x — доля (0.25 → +25%)
      const v = x * 100;
      if (v >= 1e6) return F.num(v) + '%';
      if (v >= 100) return Math.round(v).toLocaleString(F.lang === 'ru' ? 'ru-RU' : 'en-US') + '%';
      if (v >= 10) return strip(v.toFixed(1)).replace('.', F.dec) + '%';
      return strip(v.toFixed(2)).replace('.', F.dec) + '%';
    },

    mult(x) {
      return '×' + F.num(x);
    },

    time(sec) {
      sec = Math.max(0, Math.floor(sec));
      const d = Math.floor(sec / 86400);
      const h = Math.floor((sec % 86400) / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = sec % 60;
      const u = F.lang === 'ru' ? { d: 'д', h: 'ч', m: 'м', s: 'с' } : { d: 'd', h: 'h', m: 'm', s: 's' };
      if (d) return d + u.d + ' ' + h + u.h;
      if (h) return h + u.h + ' ' + m + u.m;
      if (m) return m + u.m + ' ' + (s < 10 ? '0' : '') + s + u.s;
      return s + u.s;
    },

    clock(sec) {
      sec = Math.max(0, Math.ceil(sec));
      const m = Math.floor(sec / 60), s = sec % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
