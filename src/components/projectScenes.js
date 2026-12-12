// Pixel-art covers for the Projects cards, in the style of the Bosphorus skyline.
// Each scene is painted into a COLS × ROWS grid of art pixels and returned as SVG path layers:
// sky, back and land (mirrored into the water), water, glints, then front for the foreground.
import {
  PALETTES, cypress, ferry, galataTower, gull, maidensTower, mosque, ortakoyMosque,
} from './bosphorusArt';

export const COLS = 64;
export const ROWS = 36;

const EXTRA = {
  light: {
    skyTop: '#c4dcec', skyMid: '#d8e9f4', skyLow: '#eaf3f9',
    rim: '#34425c', board: '#26314a', node: '#26314a', hit: '#e8a92c', lens: '#ffffff', ringHi: '#ffffff',
    table: '#e3f2f5', tableDot: '#b8d9e1', led: '#ff5a4e', ledOff: '#36425a',
    up: '#2f9e7a', down: '#d65a4f', grid: '#b1bfcf',
    bubble: '#ffffff', bubbleRim: '#34425c', text: '#26314a', note: '#1d8797',
    diskTop: '#bfe6ec', disk: '#1d8797', diskShade: '#156e7a',
    screen: '#1b2538', screenLit: '#e6edf3', screenDim: '#4b5a74', artSky: '#f3a45c', artSun: '#ffe08a',
  },
  dark: {
    skyTop: '#0a111e', skyMid: '#0e1828', skyLow: '#142136',
    rim: '#7d8daa', board: '#0b111c', node: '#dfe6f5', hit: '#f2c96b', lens: '#9fd8e6', ringHi: '#dfe6f5',
    table: '#173a4c', tableDot: '#225369', led: '#ff5a4e', ledOff: '#1c2433',
    up: '#4fd1a5', down: '#ff6b6b', grid: '#2d3a51',
    bubble: '#1c2840', bubbleRim: '#62d2dc', text: '#dfe6f5', note: '#62d2dc',
    diskTop: '#8fe3ea', disk: '#2a8f9b', diskShade: '#1d6873',
    screen: '#0b1220', screenLit: '#b9c5d6', screenDim: '#2f3b52', artSky: '#c8624f', artSun: '#f2c96b',
  },
};

const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Same drawing API as the skyline painter, but it records SVG paths, one layer at a time. */
function painter(palette) {
  const layers = {};
  let current = [];
  let alpha = 1;
  const stack = [];
  const ctx = {
    save: () => stack.push(alpha),
    restore: () => { alpha = stack.pop() ?? 1; },
    get globalAlpha() { return alpha; },
    set globalAlpha(value) { alpha = value; },
  };
  const layer = (name) => {
    layers[name] ??= [];
    current = layers[name];
  };
  const rect = (x, y, w, h, key) => {
    const fill = key in palette ? palette[key] : key;
    if (!fill || w <= 0 || h <= 0) return;
    const d = `M${x} ${y}h${w}v${h}h${-w}z`;
    const last = current[current.length - 1];
    if (last && last.fill === fill && last.alpha === alpha) last.d += d;
    else current.push({ fill, alpha, d });
  };
  const px = (x, y, key) => rect(x, y, 1, 1, key);
  const line = (x0, y0, x1, y1, key) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= steps; i++) {
      px(Math.round(x0 + ((x1 - x0) * i) / steps), Math.round(y0 + ((y1 - y0) * i) / steps), key);
    }
  };
  const faint = (value, draw) => {
    ctx.save();
    ctx.globalAlpha = value;
    draw();
    ctx.restore();
  };
  return { rect, px, line, faint, layer, layers, ctx };
}

/* ---------------------------------------------------------------- shared scenery */

function sky(p, bottom) {
  p.layer('sky');
  const a = Math.round(bottom * 0.34);
  const b = Math.round(bottom * 0.68);
  p.rect(0, 0, COLS, bottom, 'skyLow');
  p.rect(0, 0, COLS, b, 'skyMid');
  p.rect(0, 0, COLS, a, 'skyTop');
  for (let x = 0; x < COLS; x += 2) {
    p.px(x, a, 'skyTop');
    p.px(x + 1, b, 'skyMid');
  }
}

function stars(p, count, maxY, seed) {
  p.layer('sky');
  for (let i = 0; i < count; i++) {
    p.px(Math.floor(hash(seed + i) * COLS), Math.floor(hash(seed + i + 50) * maxY), 'star');
  }
}

/** Sun by day, crescent moon by night, lit from the left like the skyline. */
function orb(p, isDark, ox, oy) {
  p.layer('sky');
  for (let y = oy - 4; y <= oy + 4; y++) {
    for (let x = ox - 4; x <= ox + 4; x++) {
      if (Math.hypot(x + 0.5 - ox, y + 0.5 - oy) > 3.3) continue;
      if (isDark && Math.hypot(x + 0.5 - ox - 1.5, y + 0.5 - oy + 1) < 2.9) continue;
      p.px(x, y, 'orb');
    }
  }
}

/** Two bands of distant hills with scattered lights. */
function hills(p, water, seed, isDark) {
  p.layer('back');
  for (let x = 0; x < COLS; x++) {
    const u = x / COLS;
    const far = Math.round(5 + 2 * Math.sin(u * 7.3 + seed) + 1.2 * Math.sin(u * 19 + seed * 2));
    p.rect(x, water - far, 1, far, 'far');
    const near = Math.round(2.5 + Math.sin(u * 11 + seed * 3) + 0.8 * Math.sin(u * 31 + seed));
    p.rect(x, water - near, 1, near, 'haze');
    if (hash(x * 5.3 + seed) < 0.16) p.px(x, water - far + 1, isDark ? 'glow' : 'haze');
  }
}

const hill = (water, bumps = []) => (x) => water - 1 - Math.round(
  Math.max(0, ...bumps.map(([c, w, a]) => a * Math.exp(-(((x - c) / w) ** 2)))),
);

function shore(p, x0, x1, ground, water) {
  p.layer('land');
  for (let x = x0; x < x1; x++) p.rect(x, ground(x), 1, water - ground(x), 'ink');
}

/** Rows of houses with lit windows at night, leaving gaps where landmarks stand. */
function houses(p, x0, x1, ground, seed, isDark, skip = []) {
  p.layer('land');
  let x = x0;
  let s = seed;
  while (x < x1) {
    const w = 3 + Math.floor(hash(s) * 3);
    const h = 2 + Math.floor(hash(s + 0.5) ** 1.6 * 5);
    if (x + w <= x1 && !skip.some(([a, b]) => x + w > a && x < b)) {
      const g = ground(x + Math.floor(w / 2));
      const top = g - h;
      p.rect(x, top, w, h, hash(s + 0.9) > 0.5 ? 'lit' : 'ink');
      p.px(x, top, 'ink');
      if (hash(s + 0.3) < 0.35 && w >= 4) p.rect(x + 1, top - 1, w - 2, 1, 'ink');
      for (let wy = top + 1; wy < g - 1; wy += 2) {
        for (let wx = x + 1; wx < x + w - 1; wx += 2) {
          const r = hash(wx * 7.7 + wy * 3.3 + seed);
          if (r < 0.55) p.px(wx, wy, isDark && r < 0.3 ? 'glow' : 'window');
        }
      }
    }
    x += w + (hash(s + 0.2) < 0.25 ? 1 : 0);
    s += 1;
  }
}

/** Sea with glints, the sun or moon's glitter path, and warm streaks under floodlit monuments. */
function sea(p, water, isDark, seed, { glitter = null, lit = [] } = {}) {
  p.layer('water');
  p.rect(0, water, COLS, ROWS - water, 'sea');
  p.rect(0, water + 4, COLS, ROWS - water - 4, 'seaDeep');
  for (let x = 0; x < COLS; x += 2) p.px(x, water + 3, 'seaDeep');

  p.layer('glints');
  for (let r = 1; r < ROWS - water; r++) {
    const density = 0.06 - r * 0.003;
    for (let x = 0; x < COLS; x++) {
      if (hash(x * 1.31 + r * 97.7 + seed) < density) {
        p.rect(x, water + r, 1 + Math.floor(hash(x + r + seed) * (1 + r / 4)), 1, 'foam');
      }
    }
  }
  if (glitter !== null) {
    for (let r = 1; r < ROWS - water; r++) {
      const half = 2 + Math.floor(r / 3);
      for (let x = glitter - half; x <= glitter + half; x++) {
        if (hash(x * 3.7 + r * 11 + seed) < 0.28) {
          p.faint((isDark ? 0.45 : 0.7) - r * 0.03, () => p.px(x, water + r, isDark ? 'orb' : 'foam'));
        }
      }
    }
  }
  if (isDark) {
    lit.forEach(([from, to]) => {
      for (let r = 1; r < ROWS - water; r++) {
        for (let x = from; x <= to; x++) {
          if (hash(x * 2.3 + r * 5.9 + seed) < 0.22) {
            p.faint(0.55 - r * 0.04, () => p.rect(x, water + r, 1 + (r > 4 ? 1 : 0), 1, 'stoneLit'));
          }
        }
      }
    });
  }
}

/* ---------------------------------------------------------------- small glyphs */

const FONT = {
  E: ['111', '100', '110', '100', '111'],
  N: ['1001', '1101', '1011', '1001', '1001'],
  T: ['111', '010', '010', '010', '010'],
  R: ['110', '101', '110', '101', '101'],
};

function text(p, x, y, str, key) {
  let cx = x;
  [...str].forEach((ch) => {
    const glyph = FONT[ch];
    glyph.forEach((row, dy) => [...row].forEach((bit, dx) => bit === '1' && p.px(cx + dx, y + dy, key)));
    cx += glyph[0].length + 1;
  });
}

const SEGMENTS = {
  a: [1, 0, 3, 1], b: [4, 1, 1, 3], c: [4, 5, 1, 3], d: [1, 8, 3, 1],
  e: [0, 5, 1, 3], f: [0, 1, 1, 3], g: [1, 4, 3, 1],
};
const DIGITS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];

/** A 5×9 seven-segment digit, with unlit segments faintly visible like on the FPGA board. */
function sevenSegment(p, x, y, digit) {
  Object.entries(SEGMENTS).forEach(([name, [dx, dy, w, h]]) => {
    p.rect(x + dx, y + dy, w, h, DIGITS[digit].includes(name) ? 'led' : 'ledOff');
  });
}

function note(p, x, y) {
  p.rect(x + 2, y, 1, 5, 'note');
  p.px(x + 3, y + 1, 'note');
  p.px(x + 4, y + 2, 'note');
  p.rect(x, y + 4, 3, 2, 'note');
}

function beamedNotes(p, x, y) {
  p.rect(x + 2, y, 6, 2, 'note');
  p.rect(x + 2, y, 1, 6, 'note');
  p.rect(x + 7, y, 1, 6, 'note');
  p.rect(x, y + 5, 3, 2, 'note');
  p.rect(x + 5, y + 5, 3, 2, 'note');
}

function bubble(p, x, y, w, h, tailRight) {
  p.rect(x + 1, y, w - 2, h, 'bubbleRim');
  p.rect(x, y + 1, w, h - 2, 'bubbleRim');
  p.rect(x + 1, y + 1, w - 2, h - 2, 'bubble');
  const t = tailRight ? x + w - 5 : x + 3;
  const s = tailRight ? 1 : -1;
  p.rect(t, y + h - 1, 2, 1, 'bubble');
  p.px(t + (tailRight ? 1 : 0), y + h, 'bubble');
  p.px(t + (tailRight ? 0 : 1), y + h, 'bubbleRim');
  p.px(t + (tailRight ? 2 : -1), y + h, 'bubbleRim');
  p.px(t + (tailRight ? 2 : -1), y + h + 1, 'bubbleRim');
  p.px(t + (tailRight ? 2 : -1) + s, y + h + 2, 'bubbleRim');
}

/* ---------------------------------------------------------------- scenes */

/** C++ search engine: a magnifying glass finds one node of a tree above Galata. */
function searchScene(p, isDark) {
  const W = 29;
  sky(p, W);
  stars(p, 12, 16, 3);
  orb(p, isDark, 6, 6);
  hills(p, W, 1.3, isDark);
  const g = hill(W, [[15, 8, 1]]);
  shore(p, 0, 34, g, W);
  houses(p, 0, 34, g, 11, isDark, [[10, 21]]);
  cypress(p, 9, g(9));
  cypress(p, 22, g(22));
  galataTower(p, 12, g(15));
  const asia = hill(W, [[62, 6, 1]]);
  shore(p, 57, COLS, asia, W);
  houses(p, 57, COLS, asia, 31, isDark);
  sea(p, W, isDark, 4, { glitter: 6, lit: [[11, 19]] });

  p.layer('front');
  const cx = 45;
  const cy = 13;
  for (let y = cy - 9; y <= cy + 9; y++) {
    for (let x = cx - 9; x <= cx + 9; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < 7.2) p.faint(isDark ? 0.18 : 0.45, () => p.px(x, y, 'lens'));
      else if (d < 8.6) p.px(x, y, x < cx - 2 && y < cy - 2 && d < 8.2 ? 'ringHi' : 'rim');
    }
  }
  for (let t = 0; t < 7; t++) p.rect(50 + t, 19 + t, 3, 2, t < 2 ? 'rim' : 'board');
  for (let t = 2; t < 7; t++) p.px(51 + t, 19 + t, 'accent');

  const nodes = [[45, 8], [41, 12], [49, 12], [39, 16], [43, 16], [47, 16], [51, 16]];
  [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]].forEach(([a, b]) => {
    const [x0, y0] = nodes[a];
    const [x1, y1] = nodes[b];
    p.faint(0.75, () => p.line(x0, y0 + 1, x1 + (x1 < x0 ? 1 : 0), y1, 'note'));
  });
  nodes.forEach(([x, y], i) => p.rect(x - 1 + (i === 0 ? 1 : 0), y, 2, 2, i === 5 ? 'hit' : 'node'));
  [[46, 14], [50, 15], [48, 19]].forEach(([x, y]) => p.px(x, y, 'hit'));
}

/** Verilog air hockey: the table under the Bosphorus Bridge, with a seven-segment scoreboard. */
function hockeyScene(p, isDark) {
  const W = 16;
  sky(p, W);
  stars(p, 9, 8, 7);
  hills(p, W, 2.1, isDark);
  const flat = () => W - 1;
  shore(p, 0, 23, flat, W);
  houses(p, 0, 22, flat, 5, isDark);

  // bridge: anchorage, deck, two towers and the main cable with inclined hangers
  p.layer('land');
  const deck = 10;
  p.rect(21, deck - 1, 3, W - deck + 1, 'ink');
  p.rect(21, deck, COLS - 21, 1, 'ink');
  p.rect(21, deck + 1, COLS - 21, 1, 'lit');
  const towers = [33, 56];
  towers.forEach((t) => {
    p.rect(t, 1, 1, W - 1, 'lit');
    p.rect(t + 1, 1, 1, W - 1, 'ink');
    p.px(t - 1, 1, 'ink');
    p.px(t + 2, 1, 'ink');
  });
  const mid = (towers[0] + towers[1] + 1) / 2;
  const half = (towers[1] - towers[0] - 1) / 2;
  const cable = (x) => Math.round(1 + (deck - 2) * (1 - ((x - mid) / half) ** 2));
  for (let x = towers[0] + 2; x < towers[1]; x++) p.px(x, cable(x), 'ink');
  let dir = 1;
  for (let x = towers[0] + 4; x < towers[1] - 2; x += 3) {
    p.faint(0.55, () => p.line(x, cable(x) + 1, x + dir, deck - 1, 'haze'));
    dir = -dir;
  }
  for (let x = 22; x < towers[0]; x++) p.px(x, Math.round(1 + (deck - 2) * ((towers[0] - x) / (towers[0] - 22)) ** 0.75), 'ink');
  for (let x = towers[1] + 2; x < COLS; x++) p.px(x, Math.round(1 + (deck - 2) * ((x - towers[1]) / 10) ** 0.75), 'ink');
  if (isDark) {
    for (let x = towers[0] + 3; x < towers[1] - 1; x += 3) p.px(x, cable(x), x % 2 ? 'accent' : 'glow');
  }
  towers.forEach((t) => p.px(t, 0, 'red'));
  sea(p, W, isDark, 9, { lit: [[30, 36], [53, 59]] });

  p.layer('front');
  // scoreboard on a pole: 3 : 2
  p.rect(10, 12, 2, 5, 'ink');
  p.rect(3, 1, 17, 11, 'rim');
  p.rect(4, 2, 15, 9, 'board');
  sevenSegment(p, 5, 2, 3);
  sevenSegment(p, 13, 2, 2);
  p.px(11, 4, 'led');
  p.px(11, 8, 'led');

  // the table in perspective, with air holes, centre line and circle
  p.rect(12, 18, 40, 2, 'rim');
  p.rect(27, 18, 10, 1, 'board');
  for (let y = 20; y < ROWS; y++) {
    const k = y - 20;
    const xl = Math.round(12 - k * 0.8);
    const xr = Math.round(52 + k * 0.8);
    p.rect(xl, y, xr - xl, 1, 'table');
    p.rect(xl, y, 1, 1, 'rim');
    p.rect(xr - 1, y, 1, 1, 'rim');
    if (y % 3 === 0) {
      for (let x = xl + 3 + (y % 2) * 2; x < xr - 2; x += 4) p.px(x, y, 'tableDot');
    }
  }
  p.faint(0.75, () => {
    p.rect(6, 28, 52, 1, 'red');
    for (let a = 0; a < 360; a += 8) {
      const r = (a * Math.PI) / 180;
      p.px(Math.round(32 + Math.cos(r) * 7), Math.round(28 + Math.sin(r) * 3), 'red');
    }
  });
  // far mallet, puck with a trail, near mallet
  p.rect(35, 21, 5, 2, 'accent');
  p.rect(36, 20, 3, 1, 'accent');
  p.px(37, 20, 'cabin');
  [[47, 23], [45, 24], [43, 25]].forEach(([x, y], i) => p.faint(0.35 + i * 0.2, () => p.px(x, y, 'foam')));
  p.rect(38, 25, 4, 2, 'board');
  p.rect(39, 25, 2, 1, 'rim');
  p.rect(19, 31, 9, 3, 'down');
  p.rect(21, 29, 5, 2, 'down');
  p.rect(22, 29, 2, 1, 'cabin');
  p.rect(19, 33, 9, 1, 'hull');
}

/** Open-source translation: English to Turkish speech bubbles over Maiden's Tower. */
function translateScene(p, isDark) {
  const W = 27;
  sky(p, W);
  stars(p, 12, 14, 21);
  orb(p, isDark, 6, 6);
  hills(p, W, 3.4, isDark);
  p.layer('land');
  maidensTower(p, 16, W - 1);
  const g = hill(W, [[55, 10, 2]]);
  shore(p, 38, COLS, g, W);
  houses(p, 40, COLS, g, 41, isDark);
  cypress(p, 39, g(39));
  sea(p, W, isDark, 2, { glitter: 6, lit: [[11, 21]] });

  p.layer('front');
  bubble(p, 21, 3, 15, 9, false);
  text(p, 25, 5, 'EN', 'text');
  bubble(p, 44, 10, 15, 9, true);
  text(p, 48, 12, 'TR', 'text');
  p.rect(38, 11, 4, 1, 'note');
  p.px(40, 10, 'note');
  p.px(40, 12, 'note');
  p.px(41, 11, 'note');
  gull(p, 28, 18, 1);
  gull(p, 34, 21, 0);
}

/** Commodity market analysis: a rising candlestick chart over a mosque on the Golden Horn. */
function marketScene(p, isDark) {
  const W = 29;
  sky(p, W);
  stars(p, 10, 12, 31);
  hills(p, W, 4.2, isDark);
  const g = hill(W, [[47, 10, 1]]);
  shore(p, 0, COLS, g, W);
  houses(p, 0, COLS, g, 51, isDark, [[32, 62]]);
  cypress(p, 33, g(33));
  cypress(p, 61, g(61));
  mosque(p, 47, g(47), false);
  sea(p, W, isDark, 6, { lit: [[37, 57]] });

  p.layer('front');
  p.faint(0.6, () => {
    [5, 11, 17].forEach((y) => {
      for (let x = 1; x < COLS; x += 2) p.px(x, y, 'grid');
    });
    p.rect(1, 1, 1, 20, 'grid');
  });
  const opens = [17, 15, 13, 14, 11, 12, 9, 10, 7, 8, 5];
  const closes = [15, 13, 14, 11, 12, 9, 10, 7, 8, 5, 3];
  const xs = opens.map((_, i) => 3 + i * 5);
  opens.forEach((o, i) => {
    const c = closes[i];
    const up = c < o;
    const top = Math.min(o, c);
    const bottom = Math.max(o, c);
    const wick = 1 + Math.floor(hash(i + 70) * 2);
    p.rect(xs[i] + 1, top - wick, 1, bottom - top + 1 + wick * 2, up ? 'up' : 'down');
    p.rect(xs[i], top, 3, bottom - top + 1, up ? 'up' : 'down');
  });
}

/** SongSpot backend: a database stack sending music notes across to Ortaköy and the bridge. */
function backendScene(p, isDark) {
  const W = 29;
  sky(p, W);
  stars(p, 12, 14, 41);
  orb(p, isDark, 40, 6);
  hills(p, W, 5.6, isDark);
  const g = hill(W, [[10, 10, 1]]);
  shore(p, 0, 31, g, W);
  houses(p, 0, 31, g, 61, isDark);
  p.layer('land');
  p.rect(28, W - 1, 16, 1, 'ink');
  ortakoyMosque(p, 36, W - 1);

  const deck = 19;
  p.rect(45, deck - 1, 3, W - deck + 1, 'ink');
  p.rect(45, deck, COLS - 45, 1, 'ink');
  p.rect(45, deck + 1, COLS - 45, 1, 'lit');
  p.rect(56, 3, 1, W - 3, 'lit');
  p.rect(57, 3, 1, W - 3, 'ink');
  p.px(55, 3, 'ink');
  p.px(58, 3, 'ink');
  for (let x = 47; x < 56; x++) p.px(x, Math.round(3 + (deck - 4) * ((56 - x) / 9) ** 0.75), 'ink');
  const cable = (x) => Math.round(3 + (deck - 5) * (1 - ((x - 70) / 13) ** 2));
  for (let x = 58; x < COLS; x++) p.px(x, cable(x), 'ink');
  for (let x = 60; x < COLS; x += 3) p.faint(0.55, () => p.line(x, cable(x) + 1, x, deck - 1, 'haze'));
  p.px(56, 2, 'red');
  sea(p, W, isDark, 8, { glitter: 40, lit: [[30, 42]] });

  p.layer('front');
  [20, 14, 8].forEach((y) => {
    const x = 4;
    p.rect(x + 3, y, 8, 1, 'diskTop');
    p.rect(x + 1, y + 1, 12, 1, 'diskTop');
    p.rect(x, y + 2, 14, 4, 'disk');
    p.rect(x + 9, y + 2, 5, 4, 'diskShade');
    p.rect(x + 1, y + 6, 12, 1, 'diskShade');
    p.rect(x + 3, y + 7, 8, 1, 'diskShade');
    p.px(x + 2, y + 4, 'hit');
    p.px(x + 4, y + 4, 'up');
  });
  note(p, 20, 3);
  beamedNotes(p, 25, 9);
  note(p, 31, 2);
  p.faint(0.6, () => [[19, 9], [21, 11], [23, 12]].forEach(([x, y]) => p.px(x, y, 'note')));
}

/** SongSpot Android: a music player phone in front of the Bosphorus, a vapur passing Galata. */
function androidScene(p, isDark) {
  const W = 29;
  sky(p, W);
  stars(p, 12, 14, 51);
  orb(p, isDark, 60, 9);
  hills(p, W, 6.9, isDark);
  const left = hill(W, [[8, 8, 1]]);
  shore(p, 0, 22, left, W);
  houses(p, 0, 22, left, 71, isDark);
  const g = hill(W, [[52, 8, 1]]);
  shore(p, 40, COLS, g, W);
  houses(p, 40, COLS, g, 81, isDark, [[47, 58]]);
  cypress(p, 46, g(46));
  galataTower(p, 49, g(52));
  sea(p, W, isDark, 10, { glitter: 60, lit: [[48, 56]] });

  p.layer('front');
  ferry(p, 24, W);
  // phone: rim, body, screen with album art, track title, progress and controls
  p.rect(7, 2, 16, 34, 'rim');
  p.rect(6, 3, 18, 33, 'rim');
  p.rect(7, 3, 16, 33, 'hull');
  p.rect(13, 4, 4, 1, 'rim');
  p.rect(8, 6, 14, 26, 'screen');
  p.rect(9, 7, 12, 10, 'artSky');
  p.rect(16, 9, 3, 3, 'artSun');
  p.rect(9, 15, 12, 2, 'hull');
  for (let dx = -3; dx <= 3; dx++) p.rect(14 + dx, 15 - Math.round(Math.sqrt(10 - dx * dx) * 0.8), 1, 3, 'hull');
  p.rect(10, 10, 1, 5, 'hull');
  p.rect(19, 10, 1, 5, 'hull');
  p.rect(9, 19, 9, 1, 'screenLit');
  p.rect(9, 21, 6, 1, 'screenDim');
  p.rect(9, 24, 12, 1, 'screenDim');
  p.rect(9, 24, 7, 1, 'accent');
  p.rect(16, 23, 1, 3, 'screenLit');
  p.rect(10, 27, 1, 3, 'screenLit');
  p.px(11, 28, 'screenLit');
  p.rect(14, 26, 1, 5, 'screenLit');
  p.rect(15, 27, 1, 3, 'screenLit');
  p.px(16, 28, 'screenLit');
  p.px(18, 28, 'screenLit');
  p.rect(19, 27, 1, 3, 'screenLit');
  p.rect(12, 33, 6, 1, 'rim');

  note(p, 26, 6);
  beamedNotes(p, 32, 10);
  note(p, 41, 4);
  gull(p, 50, 14, 0);
}

const SCENES = {
  search: searchScene,
  hockey: hockeyScene,
  translate: translateScene,
  market: marketScene,
  backend: backendScene,
  android: androidScene,
};

const WATER_LINE = { search: 29, hockey: 16, translate: 27, market: 29, backend: 29, android: 29 };

/** Paints a scene and returns its layers as `{ fill, alpha, d }` path lists, plus the water line. */
export function renderProjectArt(scene, isDark) {
  const paint = SCENES[scene];
  if (!paint) return null;
  const mode = isDark ? 'dark' : 'light';
  const p = painter({ ...PALETTES[mode], ...EXTRA[mode] });
  paint(p, isDark);
  const empty = [];
  const { sky: s = empty, back = empty, land = empty, water = empty, glints = empty, front = empty } = p.layers;
  return { sky: s, back, land, water, glints, front, waterLine: WATER_LINE[scene] };
}

export const REFLECTION_OPACITY = { light: 0.26, dark: 0.32 };
