// Every model is a list of blocks: [x, y, z, colour, tumble]. Pure data, no three.js.
export const COLORS = {
  grape: '#5a2be0', tangerine: '#ff6424', mint: '#12c08f', pink: '#ff5fae', butter: '#ffe07a',
  white: '#fffaf5', ink: '#24104a', lime: '#a6d92b', sky: '#2f9df4', toast: '#b96a2c', gold: '#ffb400',
};

const build = (fn) => {
  const m = new Map();
  const put = (x, y, z, c) => m.set(`${x},${y},${z}`, [x, y, z, c]);
  // fill a box of cells; pick returns a colour name or a falsy value
  const fill = (x0, x1, y0, y1, z0, z1, pick) => {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const c = typeof pick === 'string' ? pick : pick(x, y, z);
      if (c) put(x, y, z, c);
    }
  };
  fn(fill, put);
  const has = (x, y, z) => m.has(`${x},${y},${z}`);
  // blocks nobody can see are dropped, so the piece count is the real one
  const cells = [...m.values()].filter(([x, y, z]) =>
    !(has(x + 1, y, z) && has(x - 1, y, z) && has(x, y + 1, z) && has(x, y - 1, z) && has(x, y, z + 1) && has(x, y, z - 1)));
  return shuffle(center(cells));
};

export const bounds = (cells) => [0, 1, 2].map((k) => {
  const v = cells.map((c) => c[k]);
  return [Math.min(...v) - 0.5, Math.max(...v) + 0.5];
});

function center(cells) {
  const mid = bounds(cells).map(([a, b]) => (a + b) / 2);
  return cells.map(([x, y, z, c]) => [x - mid[0], y - mid[1], z - mid[2], c, 0]);
}

export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(a) {
  const r = random(7);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const LETTERS = {
  P: ['11111.', '111111', '11..11', '11..11', '111111', '11111.', '11....', '11....'],
  L: ['11....', '11....', '11....', '11....', '11....', '11....', '111111', '111111'],
  O: ['.1111.', '111111', '11..11', '11..11', '11..11', '11..11', '111111', '.1111.'],
  N: ['11..11', '111.11', '111111', '111111', '11.111', '11..11', '11..11', '11..11'],
  K: ['11..11', '11.111', '11111.', '1111..', '1111..', '11111.', '11.111', '11..11'],
};
const INKS = { P: 'tangerine', L: 'white', O: 'grape', N: 'mint', K: 'pink' };

export const word = (rows) => build((_, put) => rows.forEach((row, r) => {
  const shift = r * 4; // second row sits indented under the first
  [...row].forEach((ch, i) => LETTERS[ch].forEach((line, y) => [...line].forEach((on, x) => {
    if (on === '1') for (let z = 0; z < 2; z++) put(x + i * 7 + shift, -y - r * 9, z, INKS[ch]);
  })));
}));

const ell = (x, y, z, a, b, c) => (x / a) ** 2 + (y / b) ** 2 + (z / c) ** 2 <= 1;

export const whale = build((fill, put) => {
  fill(-8, 8, -3, 4, -5, 5, (x, y, z) => ell(x, y, z, 8.2, 4.4, 4.7) && (y <= -2 ? 'white' : 'grape'));
  fill(6, 9, 1, 3, -1, 1, (x, y) => y - 1 <= x - 6 && 'grape');
  fill(9, 10, 4, 4, -4, 4, (x, y, z) => (x === 10 || Math.abs(z) < 4) && 'grape');
  fill(-1, 1, -2, -2, -7, 7, (x, y, z) => Math.abs(z) > 3 && 'pink');
  for (const z of [-4, 4]) { put(-4, 0, z, 'ink'); put(-4, 1, z, 'white'); }
  fill(-2, -2, 5, 7, 0, 0, 'white');
  for (const [x, z] of [[-3, 0], [-1, 0], [-2, 1], [-2, -1]]) put(x, 8, z, 'white');
  for (const x of [-4, 0]) put(x, 7, 0, 'white');
});

export const snail = build((fill, put) => {
  fill(-8, 7, 0, 1, -2, 2, (x, y, z) => (y === 0 || Math.abs(z) < 2) && (x < 7 || y === 0) && 'butter');
  fill(-8, -6, 2, 6, -1, 1, 'butter');
  for (const z of [-1, 1]) { put(-7, 7, z, 'butter'); put(-7, 8, z, 'butter'); put(-7, 9, z, 'ink'); }
  put(-9, 3, 0, 'pink');
  fill(-4, 6, 2, 12, -2, 2, (x, y, z) => {
    const dx = x - 1, dy = y - 6.5, r = Math.hypot(dx, dy);
    if (r > 5.2 || (Math.abs(z) === 2 && r > 4.3)) return null;
    return (r / 2.6 - Math.atan2(dy, dx) / (Math.PI * 2) + 4) % 1 < 0.5 ? 'pink' : 'grape';
  });
  fill(-1, 3, 12, 14, -1, 1, (x, y, z) => (x === 1 || z === 0 ? 'white' : 'toast'));
});

export const toadstool = build((fill) => {
  fill(-3, 3, 0, 6, -3, 3, (x, y, z) => {
    if (Math.hypot(x, z) > 3.4) return null;
    if (z === 3 && Math.abs(x) <= 1 && y <= 2) return 'tangerine';
    if (z === 3 && x === 0 && y === 4) return 'butter';
    if (Math.abs(x) === 3 && z === 0 && y >= 3 && y <= 4) return 'butter';
    return 'white';
  });
  fill(-7, 7, 6, 12, -7, 7, (x, y, z) => {
    if (!ell(x, y - 6, z, 7.4, 6, 7.4)) return null;
    if (y === 6) return Math.hypot(x, z) > 6.3 ? 'pink' : 'white';
    const spots = [[4, 8, 5], [-4, 9, 4], [0, 11, 2], [6, 9, -1], [-6, 8, -2], [2, 9, -5], [-3, 11, -2], [0, 8, 6]];
    return spots.some(([a, b, c]) => Math.hypot(x - a, y - b, z - c) < 1.5) ? 'white' : 'pink';
  });
  fill(3, 4, 10, 13, -3, -2, (x, y) => (y === 13 ? 'ink' : 'tangerine'));
});

export const toaster = build((fill, put) => {
  fill(-6, 6, 0, 7, -3, 3, (x, y, z) => {
    if (Math.abs(x) === 6 && Math.abs(z) === 3) return null;
    if (y === 7 && (Math.abs(x) === 6 || Math.abs(z) === 3)) return null;
    if (y === 7 && Math.abs(z) === 1 && Math.abs(x) <= 4) return 'ink';
    if (y === 0) return 'ink';
    if (z === 3 && y === 5 && Math.abs(x) === 2) return 'ink';
    if (z === 3 && ((y === 3 && Math.abs(x) === 2) || (y === 2 && Math.abs(x) <= 1))) return 'ink';
    return z === 3 && y === 3 && Math.abs(x) === 4 ? 'pink' : 'mint';
  });
  for (const [z, top] of [[-1, 13], [1, 11]]) fill(-4, 4, 8, top, z, z, (x, y) =>
    !(y === top && Math.abs(x) === 4) && (Math.abs(x) >= 3 || y === top ? 'toast' : 'butter'));
  put(7, 4, 0, 'grape'); put(8, 4, 0, 'grape');
});

export const cactus = build((fill, put) => {
  fill(-4, 4, 0, 4, -4, 4, (x, y, z) => Math.hypot(x, z) <= (y === 4 ? 4.2 : 2.6 + y * 0.3) && (y === 4 ? 'white' : 'tangerine'));
  fill(-2, 2, 5, 15, -2, 2, (x, y, z) => Math.hypot(x, z) <= (y === 15 ? 1.5 : 2.3) && ((x + z) % 2 === 0 && y % 3 === 0 ? 'white' : 'mint'));
  fill(-5, -3, 8, 9, 0, 1, 'mint'); fill(-6, -5, 8, 12, 0, 1, 'mint');
  fill(3, 5, 10, 11, 0, 1, 'mint'); fill(5, 6, 10, 14, 0, 1, 'mint');
  fill(-1, 1, 16, 16, -1, 1, 'pink'); put(0, 17, 0, 'butter');
});

export const moon = build((fill, put) => {
  fill(-7, 7, -7, 7, -1, 1, (x, y) => Math.hypot(x, y) <= 7.3 && Math.hypot(x - 3.6, y - 1.2) > 5.6 && 'butter');
  put(-5, 1, 2, 'ink'); put(-4, 1, 2, 'ink'); put(-5, -2, 2, 'pink');
  fill(-3, 3, 6, 8, -2, 2, (x, y) => x >= -3 + (y - 6) && x <= 3 && (y === 6 ? 'white' : 'grape'));
  fill(4, 6, 7, 8, -1, 1, 'grape'); fill(6, 7, 5, 6, -1, 0, 'white');
  fill(-3, 3, -8, -8, -3, 3, 'sky');
});

export const present = build((fill) => {
  const ribbon = (x, y, z) => (x === 0 || z === 0 ? 'butter' : 'grape');
  fill(-4, 4, 0, 6, -4, 4, ribbon);
  fill(-5, 5, 7, 8, -5, 5, ribbon);
  for (const s of [-1, 1]) fill(-5, 5, 9, 12, -1, 1, (x, y) => {
    const r = Math.hypot(x - s * 2.6, y - 10.4);
    return r <= 2.4 && r > 1 && 'butter';
  });
});

export const plate = shuffle(Array.from({ length: 100 }, (_, i) => {
  const x = i % 10, z = Math.floor(i / 10);
  return [x - 4.5, 0, z - 4.5, (x + z) % 2 ? 'white' : 'butter', 0];
}));

export const heap = (() => {
  const r = random(21), names = Object.keys(COLORS).filter((c) => !['ink', 'toast', 'gold'].includes(c));
  return Array.from({ length: 460 }, () => {
    const x = (r() + r() + r() - 1.5) * 17;
    return [x, r() * 6 * Math.max(0.08, 1 - (x / 20) ** 2) - 3, (r() - 0.5) * 9, names[Math.floor(r() * names.length)], 1];
  });
})();

const van = build((fill, put) => {
  fill(-7, 7, 2, 8, -3, 3, (x, y, z) => {
    if (x === -7 && y > 5) return null;
    if (x === -6 && y > 5 && y < 8 && Math.abs(z) < 3) return 'sky';
    if (z === 3 && x >= -1 && x <= 4 && y >= 5 && y <= 6) return 'ink';
    return y > 4 ? 'white' : 'pink';
  });
  fill(-2, 5, 7, 7, 4, 5, (x) => (x % 2 ? 'pink' : 'white'));
  for (const x of [-4, 4]) for (const z of [-4, 4]) fill(x - 1, x + 1, 0, 2, z, z, (a, y) => (a === x && y === 1 ? 'white' : 'ink'));
  for (const z of [-2, 2]) put(-8, 3, z, 'butter');
  fill(-1, 3, 9, 11, -2, 2, (x, y, z) => Math.hypot(x - 1, z) <= 1 + (y - 9) * 0.7 && (y === 11 && Math.hypot(x - 1, z) < 1.8 ? 'tangerine' : 'sky'));
  put(1, 13, 0, 'white'); put(1, 12, 0, 'white'); put(2, 14, 0, 'white');
});

const tug = build((fill) => {
  fill(-8, 7, 0, 3, -4, 4, (x, y, z) => {
    const w = x < -3 ? 4 - (-3 - x) * 0.75 : 4;
    return Math.abs(z) <= w - (y === 0 ? 1 : 0) && (y === 3 ? 'white' : y === 0 ? 'ink' : 'tangerine');
  });
  fill(-1, 5, 4, 7, -2, 2, (x, y, z) => (y === 6 && (Math.abs(z) === 2 ? x % 2 === 0 : x === -1) ? 'sky' : 'white'));
  fill(-2, 6, 8, 8, -3, 3, 'mint');
  fill(2, 4, 9, 13, -1, 1, (x, y, z) => (x === 3 || z === 0) && (y === 11 ? 'white' : y === 13 ? 'ink' : 'grape'));
  for (const z of [-5, 5]) for (const x of [0, 4]) fill(x, x + 1, 1, 2, z, z, 'ink');
});

const rocket = build((fill) => {
  fill(-5, 5, 0, 1, -5, 5, (x, y, z) => Math.hypot(x, z) <= 5 - y * 1.6 && 'white');
  fill(-1, 1, 2, 3, -1, 1, (x, y) => (y === 2 ? 'butter' : 'tangerine'));
  fill(-3, 3, 4, 19, -3, 3, (x, y, z) => {
    const r = y < 6 ? 2.6 : y < 14 ? 3.3 : 3.3 - (y - 13) * 0.55;
    if (Math.hypot(x, z) > r) return null;
    if (z >= 2 && Math.abs(x) <= 1 && Math.abs(y - 10) <= 1) return x === 0 || y === 10 ? 'sky' : 'white';
    return y >= 15 ? 'pink' : y === 7 ? 'white' : 'mint';
  });
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let k = 3; k <= 5; k++) fill(a * k, a * k, 9 - k - 3, 11 - k, b * k, b * k, 'pink');
});

const frog = build((fill, put) => {
  fill(-7, 7, 0, 0, -7, 7, (x, y, z) => Math.hypot(x, z) <= 7.3 && !(x > 2 && Math.abs(z) < x - 2) && 'mint');
  fill(-4, 4, 1, 6, -3, 4, (x, y, z) => ell(x, y - 2, z, 4.6, 4.6, 4.2) && (z >= 3 && y <= 3 && Math.abs(x) <= 2 ? 'white' : 'lime'));
  for (const s of [-1, 1]) {
    fill(s * 5, s * 5, 1, 3, -2, 1, 'lime'); fill(s * 4, s * 4, 1, 1, 3, 5, 'lime');
    fill(Math.min(s * 2, s * 3), Math.max(s * 2, s * 3), 6, 8, 1, 2, 'lime'); put(s * 2, 7, 3, 'white'); put(s * 3, 7, 3, 'ink');
  }
  put(-5, 1, -5, 'pink'); put(-6, 1, -4, 'pink'); put(-6, 1, -5, 'white'); put(-6, 2, -5, 'butter');
});

const sunflower = build((fill) => {
  fill(-3, 3, 0, 4, -3, 3, (x, y, z) => Math.hypot(x, z) <= (y === 4 ? 3.3 : 2.4 + y * 0.2) && (y === 4 ? 'sky' : 'white'));
  fill(0, 0, 5, 16, 0, 0, 'mint');
  fill(1, 4, 8, 9, 0, 1, (x, y) => (y === 9 || x < 3) && 'lime'); fill(-4, -1, 10, 11, 0, 1, (x, y) => (y === 11 || x > -3) && 'lime');
  fill(-6, 6, 11, 23, 1, 2, (x, y, z) => {
    const r = Math.hypot(x, y - 17), petal = Math.cos(Math.atan2(y - 17, x) * 8) > -0.35;
    if (r <= 3) return (x + y) % 2 ? 'toast' : 'ink';
    return z === 1 && r <= (petal ? 6.2 : 4.6) && (r > 5 ? 'tangerine' : 'butter');
  });
});

const lighthouse = build((fill) => {
  fill(-6, 6, 0, 1, -5, 5, (x, y, z) => ell(x, 0, z, 6.4 - y * 1.4, 1, 5.4 - y * 1.2) && (y ? 'lime' : 'sky'));
  fill(-4, 4, 2, 13, -4, 4, (x, y, z) => {
    if (Math.hypot(x, z) > 3.9 - (y - 2) * 0.12) return null;
    if (z >= 3 && x === 0 && y <= 4) return 'ink';
    return Math.floor((y - 2) / 3) % 2 ? 'grape' : 'white';
  });
  fill(-4, 4, 14, 14, -4, 4, (x, y, z) => Math.hypot(x, z) <= 4.2 && 'ink');
  fill(-2, 2, 15, 17, -2, 2, (x, y, z) => Math.hypot(x, z) <= 2.4 && (Math.abs(x) === 2 && Math.abs(z) === 1 ? 'white' : 'butter'));
  fill(-3, 3, 18, 20, -3, 3, (x, y, z) => Math.hypot(x, z) <= 3.3 - (y - 18) * 1.3 && 'tangerine');
});

const teapot = build((fill, put) => {
  fill(-5, 5, 0, 8, -5, 5, (x, y, z) => {
    if (!ell(x, y - 3.5, z, 5.4, 4.8, 5.4)) return null;
    if (y === 0) return 'ink';
    return (Math.abs(x) + y) % 4 === 0 && Math.abs(z) % 3 === 1 ? 'white' : 'sky';
  });
  fill(-2, 2, 8, 8, -2, 2, (x, y, z) => Math.hypot(x, z) <= 2.4 && 'white'); put(0, 9, 0, 'pink');
  for (const [x, y] of [[-6, 3], [-6, 4], [-7, 4], [-7, 5], [-8, 5], [-8, 6], [-9, 6], [-9, 7]]) fill(x, x, y, y, -1, 0, 'sky');
  for (const [x, y] of [[5, 6], [6, 6], [7, 6], [8, 5], [8, 4], [8, 3], [7, 2], [6, 2], [5, 2]]) fill(x, x, y, y, -1, 0, 'pink');
  put(-10, 9, 0, 'white'); put(-9, 8, 0, 'white'); put(-9, 10, 0, 'white');
});

const penguin = build((fill, put) => {
  fill(-4, 4, 1, 14, -4, 4, (x, y, z) => {
    const r = y < 9 ? 4.2 - Math.abs(y - 4) * 0.22 : 3.4 - Math.max(0, y - 11) * 0.7;
    if (Math.hypot(x, z * 1.1) > r) return null;
    if (y === 9) return 'tangerine';
    if (z > 0 && Math.abs(x) <= 2 && (y < 8 || (y >= 10 && y <= 12))) return y === 12 && Math.abs(x) === 1 && z > 1 ? 'ink' : 'white';
    return 'grape';
  });
  fill(0, 0, 10, 10, 3, 4, 'butter');
  fill(1, 2, 6, 8, 4, 4, 'tangerine');
  for (const s of [-1, 1]) { fill(Math.min(s, s * 2), Math.max(s, s * 2), 0, 0, 0, 4, 'butter'); fill(s * 5, s * 5, 3, 7, -1, 0, 'grape'); }
  fill(-1, 1, 14, 14, -1, 1, 'pink'); put(0, 15, 0, 'white');
});

const balloon = build((fill) => {
  fill(-2, 2, 0, 3, -2, 2, (x, y, z) => (y === 0 || Math.abs(x) === 2 || Math.abs(z) === 2) && (y === 3 ? 'white' : 'toast'));
  fill(0, 0, 1, 4, 0, 0, 'sky');
  for (const x of [-2, 2]) for (const z of [-2, 2]) fill(x, x, 4, 8, z, z, 'white');
  fill(-6, 6, 7, 20, -6, 6, (x, y, z) => {
    const r = y < 12 ? 2.4 + (y - 7) * 0.8 : Math.sqrt(Math.max(0, 1 - ((y - 12) / 8.4) ** 2)) * 6.4;
    if (Math.hypot(x, z) > r) return null;
    return ['tangerine', 'butter', 'pink'][Math.floor(((Math.atan2(z, x) / Math.PI + 1) * 4.5)) % 3];
  });
});

const bonsai = build((fill, put) => {
  fill(-6, 6, 0, 1, -3, 3, (x, y) => (y ? Math.abs(x) <= 6 : Math.abs(x) <= 5) && (y ? 'grape' : 'ink'));
  fill(-5, 5, 2, 2, -2, 2, 'lime');
  for (const [x, y] of [[-1, 3], [-1, 4], [0, 5], [1, 6], [1, 7], [0, 8], [-1, 9], [-1, 10]]) fill(x, x + 1, y, y, -1, 0, 'toast');
  fill(-5, -2, 7, 7, 0, 0, 'toast'); fill(3, 5, 6, 6, 0, 0, 'toast');
  const leaf = (cx, cy, a, b) => fill(cx - 6, cx + 6, cy, cy + 4, -4, 4, (x, y, z) => ell(x - cx, y - cy, z, a, b, a * 0.8) && ((x * 3 + y * 5 + z * 7) % 11 === 0 ? 'pink' : 'mint'));
  leaf(-6, 8, 3.3, 2.6); leaf(5, 7, 3.6, 2.6); leaf(0, 11, 4.6, 3.6);
  put(4, 3, 1, 'white'); put(-4, 3, -1, 'white');
});

export const plus = build((fill) => fill(-5, 5, -5, 5, -1, 1, (x, y, z) =>
  (Math.abs(x) <= 1 || Math.abs(y) <= 1) && (Math.abs(z) === 1 && x * y === 0 ? 'butter' : 'tangerine')));

// five plinths for the crew, and where their feet go
const PLINTHS = [[2, 'pink'], [4, 'mint'], [1, 'tangerine'], [3, 'white'], [2, 'grape']];
export const plinths = build((fill) => PLINTHS.forEach(([h, c], i) => fill(i * 5, i * 5 + 3, 0, h - 1, 0, 3, c)));
export const spots = PLINTHS.map(([h], i) => [i * 5 + 1.5 - 11.5, h - 2, 0]);

export const SETS = [
  { id: 'van', name: 'Soup Van', from: 7, price: 58, theme: 'vehicles', tag: 'New', cells: van, text: 'Parks outside at noon. Tomato on weekdays, mystery on Fridays. The hatch and awning both open.' },
  { id: 'whale', name: 'Sunday Whale', from: 6, price: 48, theme: 'animals', cells: whale, text: 'Spends six days a week at the bottom of the bath. Comes up on Sunday for air and biscuits.' },
  { id: 'rocket', name: 'Pink Nose One', from: 8, price: 62, theme: 'space', tag: 'New', cells: rocket, text: 'Leaves in ten seconds and has been about to leave for a week. Stands on its own cloud.' },
  { id: 'toadstool', name: 'Toadstool Flat', from: 8, price: 64, theme: 'places', cells: toadstool, text: 'One bedroom, round walls, lights on late. The neighbours are mostly moths.' },
  { id: 'frog', name: 'Frog, Waiting', from: 5, price: 34, theme: 'animals', tag: 'New', cells: frog, text: 'Waiting for what? It will not say. Comes with a lily pad and a very small flower.' },
  { id: 'toaster', name: 'Burnt Toast', from: 5, price: 36, was: 42, theme: 'kitchen', cells: toaster, text: 'Always a bit too pleased with itself. Pull the side lever and breakfast jumps.' },
  { id: 'lighthouse', name: 'Late Lighthouse', from: 9, price: 72, theme: 'places', cells: lighthouse, text: 'Never switched off, because nobody can find the switch. Two stripes, one door, all the stairs.' },
  { id: 'snail', name: 'Snail Express', from: 8, price: 56, theme: 'vehicles', cells: snail, text: 'Your parcel is on its way. It has been on its way since March. The shell lifts off for storage.' },
  { id: 'sunflower', name: 'Tall Order', from: 7, price: 39, theme: 'plants', cells: sunflower, text: 'A sunflower that faces wherever you put it. Needs no water, but will accept compliments.' },
  { id: 'penguin', name: 'Cold Feet', from: 5, price: 33, theme: 'animals', cells: penguin, text: 'Owns one scarf and one bobble hat. Still not sure about the jump.' },
  { id: 'balloon', name: 'Up a Bit', from: 8, price: 68, theme: 'vehicles', tag: 'New', cells: balloon, text: 'Goes up a bit, then left a bit. The basket holds two passengers or one sandwich.' },
  { id: 'cactus', name: 'Low Water', from: 5, price: 32, was: 38, theme: 'plants', cells: cactus, text: 'Flowers once a year, usually while you are out. No real spikes were used.' },
  { id: 'teapot', name: 'Elevenses', from: 6, price: 44, theme: 'kitchen', cells: teapot, text: 'Always just boiled. The lid lifts off, which is a good place to hide spare blocks.' },
  { id: 'moon', name: 'Night Shift', from: 4, price: 29, theme: 'space', cells: moon, text: 'Clocks on at dusk, wears a nightcap to work, has never once been late.' },
  { id: 'tug', name: 'Little Tug', from: 6, price: 46, theme: 'vehicles', cells: tug, text: 'Pulls ships fifty times its size and would like you to know that.' },
  { id: 'bonsai', name: 'Small Old Tree', from: 10, price: 54, theme: 'plants', cells: bonsai, text: 'Eighty years old and still short. Snap leaves on and off until it looks right to you.' },
];

export const CATEGORIES = [
  { id: 'all', name: 'Everything', face: 'whale', test: () => true },
  { id: 'new', name: 'New', face: 'balloon', test: (s) => s.tag === 'New' },
  { id: 'animals', name: 'Animals', face: 'frog', test: (s) => s.theme === 'animals' },
  { id: 'vehicles', name: 'Getting about', face: 'van', test: (s) => s.theme === 'vehicles' },
  { id: 'plants', name: 'Plants', face: 'sunflower', test: (s) => s.theme === 'plants' },
  { id: 'places', name: 'Places', face: 'lighthouse', test: (s) => s.theme === 'places' },
  { id: 'space', name: 'Space', face: 'rocket', test: (s) => s.theme === 'space' },
  { id: 'kitchen', name: 'Kitchen', face: 'teapot', test: (s) => s.theme === 'kitchen' },
  { id: 'offers', name: 'On offer', face: 'cactus', test: (s) => !!s.was },
  { id: 'gifts', name: 'Small gifts', face: 'penguin', test: (s) => s.price < 35 },
];

const SORTS = { price: (a, b) => a.price - b.price, blocks: (a, b) => b.cells.length - a.cells.length, name: (a, b) => a.name.localeCompare(b.name) };
export function findSets({ cat = 'all', age = 0, under = 0, sort, query = '' } = {}) {
  const { test } = CATEGORIES.find((c) => c.id === cat), words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const found = SETS.filter((s) => test(s) && (!age || s.from <= age) && (!under || s.price < under)
    && words.every((w) => `${s.name} ${s.theme} ${s.text}`.toLowerCase().includes(w)));
  return SORTS[sort] ? found.sort(SORTS[sort]) : found;
}

// Building steps are layers, bottom to top. Returns each block's step and a parts list per step.
export function stepsOf(cells) {
  const levels = [...new Set(cells.map((c) => c[1]))].sort((a, b) => a - b);
  const step = cells.map((c) => levels.indexOf(c[1]));
  const parts = levels.map(() => ({}));
  cells.forEach((c, i) => { parts[step[i]][c[3]] = (parts[step[i]][c[3]] ?? 0) + 1; });
  return { step, parts };
}

// Which scene are we in? Whole number = holding on scene i, fraction = rebuilding into i + 1.
export function stageAt(y, vh, sections) {
  for (let i = 0; i < sections.length; i++) {
    const holdEnd = Math.max(sections[i].top, sections[i].top + sections[i].height - vh);
    const next = sections[i + 1];
    if (!next || y <= holdEnd) return i;
    if (y < next.top) return i + (y - holdEnd) / (next.top - holdEnd);
  }
}
