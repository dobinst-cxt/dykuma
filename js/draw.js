// Smooth flat shapes, soft gradients and silhouettes.
const SKIES = [
  ['#3b1c63', '#c2508f', '#ffb27a'],
  ['#2c1a5e', '#8b4aa8', '#f59ac0'],
  ['#4a1650', '#c93c56', '#ff9a4d'],
  ['#57235f', '#e0668a', '#ffc37d'],
];

const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => {
  const p = hex(a), q = hex(b);
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const wrap = (v, size) => ((v % size) + size) % size;

function skyColors(time) {
  const t = time / 40, i = Math.floor(t) % SKIES.length, j = (i + 1) % SKIES.length;
  return SKIES[i].map((c, k) => mix(c, SKIES[j][k], t % 1));
}

function drawSky(g, W, H, camX, sky) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, sky[0]);
  grad.addColorStop(0.5, sky[1]);
  grad.addColorStop(0.82, sky[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);

  const glow = g.createRadialGradient(W * 0.68, H * 0.62, 10, W * 0.68, H * 0.62, H * 0.45);
  glow.addColorStop(0, 'rgba(255,224,150,.9)');
  glow.addColorStop(0.14, 'rgba(255,200,120,.55)');
  glow.addColorStop(1, 'rgba(255,180,110,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  g.fillStyle = 'rgba(255,235,240,.22)';
  g.beginPath();
  g.arc(W * 0.22, H * 0.2, H * 0.07, 0, 7);
  g.fill();

  // Far dunes, three layers of parallax.
  [[0.05, 0.62, 0.28], [0.12, 0.7, 0.45], [0.25, 0.8, 0.66]].forEach(([speed, level, dark]) => {
    g.fillStyle = mix(sky[2], '#3a1646', dark);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) {
      const p = x + camX * speed + level * 3000;
      g.lineTo(x, H * level + Math.sin(p / 230) * H * 0.05 + Math.sin(p / 97) * H * 0.014);
    }
    g.lineTo(W, H);
    g.fill();
    if (speed === 0.12) drawStoneFace(g, W, H, camX * speed, mix(sky[2], '#3a1646', 0.45));
  });
}

// An ancient giant head, half buried, in human proportions.
function drawStoneFace(g, W, H, scroll, color) {
  const x = wrap(1500 - scroll, 2600) - 200, s = H * 0.0011;
  g.save();
  g.translate(x, H * 0.72);
  g.scale(s, s);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-55, 80);
  g.bezierCurveTo(-78, -20, -72, -125, 0, -130);
  g.bezierCurveTo(48, -132, 66, -100, 62, -62); // brow
  g.lineTo(60, -48);
  g.lineTo(82, -12);                             // nose
  g.lineTo(63, -6);
  g.lineTo(68, 8);                               // lips
  g.lineTo(60, 14);
  g.lineTo(66, 24);
  g.bezierCurveTo(66, 48, 48, 55, 28, 52);       // chin
  g.lineTo(34, 80);
  g.fill();
  g.strokeStyle = 'rgba(255,210,160,.25)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(32, -54);
  g.quadraticCurveTo(46, -62, 60, -52);
  g.stroke();
  g.restore();
}

function limb(g, points, width) {
  g.lineWidth = width;
  g.beginPath();
  points.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
  g.stroke();
}

// A silhouette about 7.5 heads tall. The origin is the middle of the board.
function drawRider(g, rider, board, trail) {
  // The scarf streams back along the path just travelled.
  g.strokeStyle = board.scarf;
  g.lineCap = g.lineJoin = 'round';
  for (let i = 1; i < trail.length; i++) {
    g.lineWidth = 7 * (1 - i / trail.length) + 1;
    g.beginPath();
    g.moveTo(trail[i - 1].x, trail[i - 1].y);
    g.lineTo(trail[i].x, trail[i].y);
    g.stroke();
  }

  g.save();
  g.translate(rider.x, rider.y);
  g.rotate(rider.angle);
  g.strokeStyle = board.deck;
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(-31, -6);
  g.quadraticCurveTo(-24, -1, -12, -2);
  g.lineTo(16, -2);
  g.quadraticCurveTo(28, -1, 34, -8);
  g.stroke();

  g.strokeStyle = g.fillStyle = '#24102f';
  const c = rider.crouch * 9, hip = [-2, -31 + c];
  limb(g, [[-15, -5], [-13, -18 + c * 0.5], hip], 7);
  limb(g, [[15, -5], [12 + c * 0.6, -19 + c * 0.6], hip], 7);
  const chest = [4 + c * 0.5, -51 + c * 1.5];
  limb(g, [hip, chest], 11);
  const hand = rider.grabbing ? [10, -7] : [23, -44 + c];
  limb(g, [chest, [15, -40 + c * 1.3], hand], 4.5);
  limb(g, [chest, [-12, -42 + c], [-22, -48 + c]], 4.5);
  g.beginPath();
  g.arc(chest[0] + 3, chest[1] - 12, 6.5, 0, 7);
  g.fill();
  g.fillStyle = board.scarf;
  g.beginPath();
  g.ellipse(chest[0] + 1, chest[1] - 5, 8, 4, -0.2, 0, 7);
  g.fill();
  g.restore();
}

// Travellers resting by a lantern, far enough off the path to ride past.
function drawCamp(g, x, y, seed) {
  g.strokeStyle = g.fillStyle = 'rgba(52,20,62,.85)';
  g.beginPath();
  g.moveTo(x - 90, y + 4);
  g.lineTo(x - 55, y - 62);
  g.lineTo(x - 18, y + 4);
  g.fill();
  const px = x + 14 + seed * 10;
  limb(g, [[px - 5, y], [px - 2, y - 30], [px + 5, y]], 6);
  limb(g, [[px - 2, y - 30], [px - 1, y - 55]], 10);
  limb(g, [[px - 1, y - 52], [px + 12, y - 38], [px + 19, y - 41]], 4);
  g.beginPath();
  g.arc(px, y - 66, 6, 0, 7);
  g.fill();
  g.fillStyle = 'rgba(255,200,100,.25)';
  g.beginPath();
  g.arc(px + 21, y - 36, 17, 0, 7);
  g.fill();
  g.fillStyle = '#ffd88a';
  g.beginPath();
  g.arc(px + 21, y - 36, 4, 0, 7);
  g.fill();
}

function drawWorld(g, world, left, right, bottom) {
  world.walls.forEach(l => {
    if (l.x2 < left || l.x1 > right) return;
    g.fillStyle = 'rgba(92,40,82,.92)';
    g.beginPath();
    g.moveTo(l.x1, world.height(l.x1) + 10);
    for (let x = l.x1; x <= l.x2; x += 20) g.lineTo(x, world.wallY(l, x));
    g.lineTo(l.x2, world.wallY(l, l.x2));
    for (let x = l.x2; x >= l.x1; x -= 20) g.lineTo(x, world.wallY(l, x) + 42);
    g.lineTo(l.x1, world.height(l.x1) + 10);
    g.fill();
    g.strokeStyle = '#ffc99a';
    g.lineWidth = 3;
    g.beginPath();
    for (let x = l.x1; x <= l.x2; x += 20) g.lineTo(x, world.wallY(l, x));
    g.stroke();
  });

  world.camps.forEach(c => {
    if (c.x > left - 150 && c.x < right + 150) drawCamp(g, c.x, world.height(c.x), c.seed);
  });

  // Sand, drawn in pieces so chasms stay open.
  const gaps = world.gaps.filter(n => n.to > left && n.from < right);
  let start = left;
  [...gaps, { from: right, to: right }].forEach(gap => {
    if (gap.from > start) {
      const grad = g.createLinearGradient(0, world.height(start) - 100, 0, world.height(start) + 500);
      grad.addColorStop(0, '#e0705f');
      grad.addColorStop(0.3, '#8c3563');
      grad.addColorStop(1, '#35123f');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(start, bottom);
      for (let x = start; x < gap.from; x += STEP) g.lineTo(x, world.height(x));
      g.lineTo(gap.from, world.height(gap.from));
      g.lineTo(gap.from, bottom);
      g.fill();
      g.strokeStyle = '#ffd0a0';
      g.lineWidth = 3;
      g.beginPath();
      for (let x = start; x < gap.from; x += STEP) g.lineTo(x, world.height(x));
      g.lineTo(gap.from, world.height(gap.from));
      g.stroke();
    }
    start = gap.to;
  });

  g.fillStyle = '#3d1747';
  world.rocks.forEach(r => {
    const y = world.height(r.x);
    g.beginPath();
    g.moveTo(r.x - r.r, y + 5);
    g.lineTo(r.x - r.r * 0.5, y - r.r);
    g.lineTo(r.x + r.r * 0.2, y - r.r * 1.35);
    g.lineTo(r.x + r.r, y + 5);
    g.fill();
  });

  world.beams.forEach(b => {
    g.strokeStyle = '#4a2132';
    g.lineCap = 'round';
    for (let x = b.x1 + 20; x < b.x2; x += 130) limb(g, [[x, world.beamY(b, x)], [x, world.height(x) + 6]], 7);
    limb(g, [[b.x1, world.beamY(b, b.x1)], [b.x2, world.beamY(b, b.x2)]], 9);
    g.strokeStyle = '#ffb27a';
    limb(g, [[b.x1, world.beamY(b, b.x1) - 4], [b.x2, world.beamY(b, b.x2) - 4]], 2);
  });
}

// Wind streaks and haze. strength runs from 0 (clear) to 1 (full sandstorm).
function drawStorm(g, W, H, time, strength) {
  if (strength <= 0) return;
  g.fillStyle = `rgba(214,120,96,${0.38 * strength})`;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = `rgba(255,215,170,${0.5 * strength})`;
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = wrap(i * 197.3 - time * (700 + (i % 7) * 90), W + 120) - 60;
    const y = wrap(i * 113.7 + Math.sin(time + i) * 20, H);
    g.moveTo(x, y);
    g.lineTo(x + 24 + (i % 5) * 9, y - 2);
  }
  g.stroke();
}
