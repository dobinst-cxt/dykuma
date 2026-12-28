// Endless terrain: a list of ground points, plus chasms, rocks, beams and ruined walls.
const STEP = 12;

function makeWorld(random = Math.random) {
  const w = {
    pts: [], first: 0, gaps: [], rocks: [], beams: [], walls: [], camps: [],
    nextFeature: 1700, phase: random() * 100, ramp: null, gap: null,
  };
  const rand = (a, b) => a + random() * (b - a);

  // 0 at the start, 1 once the run has built up fully (about 3 km).
  w.difficulty = x => Math.min(1, Math.max(0, (x - 2000) / 30000));

  const dunes = x => {
    const p = x + w.phase * 100;
    return x * 0.2 + Math.sin(p / 620) * 85 + Math.sin(p / 271 + 1.3) * 30 + Math.sin(p / 1900) * 120;
  };
  let offset = 0; // extra drop added after each chasm

  function placeFeature(x) {
    const d = w.difficulty(x), roll = random();
    let length = 200;
    if (roll < 0.14 + 0.2 * d && x > 3500) {
      const width = rand(150, 190 + 110 * d);
      w.ramp = { from: x, to: x + 190 };
      w.gap = { from: x + 190, to: x + 190 + width, passed: false };
      w.gaps.push(w.gap);
      length = 190 + width + 900;
    } else if (roll < 0.55) {
      const count = d > 0.6 && random() < 0.3 ? 2 : 1;
      for (let i = 0; i < count; i++) w.rocks.push({ x: x + i * 34, r: rand(14, 20) });
      length = 250;
    } else if (roll < 0.72) {
      const len = rand(280, 560);
      w.beams.push({ x1: x, x2: x + len });
      length = len + 250;
    } else if (roll < 0.84 && x > 2500) {
      const len = rand(420, 700);
      w.walls.push({ x1: x, x2: x + len });
      length = len + 300;
    } else if (roll < 0.9) {
      w.camps.push({ x, seed: random() });
    }
    w.nextFeature = x + length + rand(850 - 250 * d, 1400 - 500 * d);
  }

  w.extend = toX => {
    let x = (w.first + w.pts.length) * STEP;
    while (x < toX) {
      if (x >= w.nextFeature) placeFeature(x);
      let y = dunes(x) + offset;
      if (w.ramp && x >= w.ramp.from) {
        if (x < w.ramp.to) {
          const t = (x - w.ramp.from) / (w.ramp.to - w.ramp.from);
          y -= 46 * t * t;
        } else {
          offset += 70; y += 70; w.ramp = null;
        }
      }
      w.pts.push(y);
      x += STEP;
    }
  };

  w.inGap = x => w.gaps.find(g => x > g.from && x < g.to);

  w.height = x => {
    w.extend(x + STEP * 2);
    const i = Math.max(0, Math.floor(x / STEP) - w.first);
    const t = x / STEP - Math.floor(x / STEP);
    return w.pts[i] + (w.pts[i + 1] - w.pts[i]) * t;
  };
  w.angle = x => Math.atan2(w.height(x + 8) - w.height(x - 8), 16);

  // Beams sit a little above the sand; walls arch high over it.
  w.beamY = (b, x) => {
    const a = w.height(b.x1) - 62, z = w.height(b.x2) - 62;
    return a + (z - a) * (x - b.x1) / (b.x2 - b.x1);
  };
  w.wallY = (l, x) => {
    const t = (x - l.x1) / (l.x2 - l.x1);
    const a = w.height(l.x1) - 80, z = w.height(l.x2) - 80;
    return a + (z - a) * t - Math.sin(Math.PI * t) * 75;
  };

  w.trim = beforeX => {
    const drop = Math.floor(beforeX / STEP) - w.first;
    if (drop > 200) { w.pts.splice(0, drop); w.first += drop; }
    w.gaps = w.gaps.filter(g => g.to > beforeX);
    w.rocks = w.rocks.filter(r => r.x > beforeX);
    w.beams = w.beams.filter(b => b.x2 > beforeX);
    w.walls = w.walls.filter(l => l.x2 > beforeX);
    w.camps = w.camps.filter(c => c.x > beforeX);
  };

  w.extend(3000);
  return w;
}
