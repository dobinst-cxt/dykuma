const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const GRAVITY = 1350, JUMP = 540, SPIN = 6.6, TAU = Math.PI * 2;

let W = 0, H = 0, scale = 1;
let state = 'title', world, rider, stats, score, time = 0, trail, puffs, toasts, camY, unlocked = null, overAt = 0;
const input = { held: false, grab: false };

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = w * ratio;
  canvas.height = h * ratio;
  W = w; H = h;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  scale = Math.min(H / 640, W / 820); // portrait phones still see far enough ahead
}

function reset() {
  world = makeWorld();
  rider = { x: 200, y: world.height(200), vx: 420, vy: 0, angle: world.angle(200), mode: 'ground',
            rail: null, spun: 0, grabTime: 0, grabbing: false, crouch: 0, coyote: 0, boost: 0 };
  stats = { distance: 0, flips: 0, double: 0, grabs: 0, grind: 0, chasms: 0, walls: 0, score: 0 };
  score = 0; trail = []; puffs = []; toasts = []; camY = rider.y; unlocked = null;
}

const toast = text => toasts.push({ text, age: 0 });
const speedCap = () => 560 + 260 * world.difficulty(rider.x) + rider.boost;

function takeOff(vy) {
  rider.mode = 'air';
  rider.rail = null;
  rider.vy = vy;
  rider.spun = 0;
  rider.grabTime = 0;
  rider.coyote = 0;
}

function jump() {
  if (rider.mode === 'air' && rider.coyote <= 0) return;
  takeOff(Math.min(rider.vy, 0) * 0.5 - JUMP);
  Sound.jump();
}

function crash(reason) {
  if (state !== 'play') return;
  state = 'over';
  overAt = time;
  rider.reason = reason;
  Sound.crash();
  unlocked = Progress.endRun(score);
}

// Scores the air time and returns false if the board came down badly.
function land(slope) {
  const off = Math.abs(Math.atan2(Math.sin(rider.angle - slope), Math.cos(rider.angle - slope)));
  if (off > 1.05) { crash('Rough landing'); return false; }
  const flips = Math.floor((Math.abs(rider.spun) + 1.1) / TAU);
  const grabbed = rider.grabTime > 0.25;
  const tricks = flips + (grabbed ? 1 : 0);
  if (tricks) {
    const points = (flips * 250 + (grabbed ? 100 : 0)) * tricks;
    score += points;
    stats.flips += flips;
    if (flips >= 2) stats.double++;
    if (grabbed) stats.grabs++;
    rider.boost = Math.min(260, rider.boost + 90 * tricks);
    toast([flips > 1 ? flips + '× backflip' : flips ? 'Backflip' : '', grabbed ? 'Grab' : ''].filter(Boolean).join(' + ') + '  +' + points);
    Sound.land(tricks);
  }
  rider.angle = slope;
  rider.spun = 0;
  rider.grabTime = 0;
  rider.grabbing = false;
  return true;
}

// Crests don't launch the rider into something they'd have no chance to dodge.
const hazardAhead = (x, range) => world.rocks.some(k => k.x > x && k.x < x + range) ||
  world.gaps.some(n => n.from > x && n.from < x + range);

function ride(dt) {
  const r = rider, oldX = r.x, oldY = r.y;
  world.extend(r.x + 2500); // hazards must exist well before they come into view
  r.boost = Math.max(0, r.boost - 40 * dt);
  r.coyote -= dt;
  r.grabbing = r.mode === 'air' && input.grab;

  if (r.mode === 'ground') {
    const slope = world.angle(r.x);
    const dig = input.grab ? 180 : 0; // crouch low to build speed
    r.vx += (Math.sin(slope) * 700 + 60 + dig - r.vx * 0.12) * dt;
    r.vx = Math.max(360 + 120 * world.difficulty(r.x), Math.min(speedCap(), r.vx));
    r.x += r.vx * Math.cos(slope) * dt;
    const y = world.height(r.x);
    const vy = (y - oldY) / dt;
    if (world.inGap(r.x)) {
      takeOff(r.vy);
      r.coyote = 0.1;
    } else if (vy - r.vy > GRAVITY * dt + 90 && r.vx > 480 && !hazardAhead(r.x, 1600)) {
      takeOff(r.vy); // fly off a crest
      r.coyote = 0.12;
    } else {
      r.y = y;
      r.vy = vy;
      r.angle += (world.angle(r.x) - r.angle) * Math.min(1, dt * 18);
    }
  } else if (r.mode === 'air') {
    r.vy += GRAVITY * dt;
    r.x += r.vx * dt;
    r.y += r.vy * dt;
    if (input.held && r.coyote <= -0.08) {
      r.angle -= SPIN * dt;
      r.spun -= SPIN * dt;
    } else {
      // Ease the nose gently toward the ground, enough to forgive a near miss.
      const d = Math.atan2(Math.sin(world.angle(r.x) - r.angle), Math.cos(world.angle(r.x) - r.angle));
      if (Math.abs(d) < 1.3) r.angle += d * Math.min(1, dt * 2.2);
    }
    if (r.grabbing) r.grabTime += dt;

    const beam = world.beams.find(b => r.x > b.x1 && r.x < b.x2 &&
      oldY <= world.beamY(b, oldX) + 4 && r.y >= world.beamY(b, r.x) && r.vy > 0);
    const wall = input.held && world.walls.find(l => r.x > l.x1 && r.x < l.x2 - 60 &&
      r.y > world.wallY(l, r.x) - 30 && r.y < world.wallY(l, r.x) + 60);
    if (beam) {
      if (land(Math.atan2(world.beamY(beam, beam.x2) - world.beamY(beam, beam.x1), beam.x2 - beam.x1))) {
        r.mode = 'grind'; r.rail = beam; r.y = world.beamY(beam, r.x);
      }
    } else if (wall && Math.abs(Math.atan2(Math.sin(r.angle), Math.cos(r.angle))) < 1.05) {
      land(world.angle(r.x));
      r.mode = 'wall'; r.rail = wall;
      stats.walls++; score += 300; toast('Wall ride  +300');
    } else if (!world.inGap(r.x)) {
      const ground = world.height(r.x);
      if (r.y >= ground) {
        if (oldY > world.height(oldX) + 30 || r.y - ground > 45) crash('Fell into the chasm');
        else if (land(world.angle(r.x))) {
          r.mode = 'ground'; r.y = ground; r.vy = (ground - world.height(r.x - r.vx * dt)) / dt;
          puff(6);
        }
      }
    } else if (r.y > Math.max(world.height(world.inGap(r.x).from), world.height(world.inGap(r.x).to)) + 260) {
      crash('Fell into the chasm');
    }
  } else { // grinding a beam or riding a wall
    const onWall = r.mode === 'wall', line = onWall ? world.wallY : world.beamY;
    r.x += r.vx * dt;
    r.y = line(r.rail, r.x);
    r.angle = Math.atan2(line(r.rail, r.x + 6) - line(r.rail, r.x - 6), 12);
    r.vy = Math.tan(r.angle) * r.vx;
    if (!onWall) { stats.grind += r.vx * dt / 10; score += r.vx * dt / 5; puff(1); }
    if (r.x >= r.rail.x2 || (onWall && !input.held)) {
      takeOff(Math.min(r.vy, 0) - (onWall ? 330 : 200));
    }
  }

  for (const gap of world.gaps) {
    if (!gap.passed && r.x > gap.to && state === 'play') {
      gap.passed = true; stats.chasms++; score += 200; toast('Chasm cleared  +200');
    }
  }
  if (r.mode === 'ground' && world.rocks.some(k => Math.abs(k.x - r.x) < k.r * 0.9)) crash('Hit a rock');
  if (r.mode === 'air' && world.rocks.some(k => Math.abs(k.x - r.x) < k.r && r.y > world.height(k.x) - k.r)) crash('Hit a rock');

  const metres = (r.x - oldX) / 10;
  stats.distance += metres;
  score += metres;
  stats.score = score;
  Progress.check(stats).forEach(t => { toast(t); Sound.goal(); });
}

function puff(n) {
  for (let i = 0; i < n; i++) {
    puffs.push({ x: rider.x - 24, y: rider.y - 3, vx: rider.vx * 0.55 + Math.random() * 120 - 60, vy: -Math.random() * 110, life: 0.5 });
  }
}

// A sandstorm rolls through for about 14 seconds every 70.
function stormStrength() {
  const t = time % 70 - 52;
  return t < 0 ? 0 : Math.max(0, Math.min(1, t / 4, (16 - t) / 4));
}

function update(dt) {
  time += dt;
  if (state === 'play') {
    ride(dt);
    rider.crouch += ((rider.mode === 'air' ? (rider.grabbing ? 1 : 0.55) : input.grab ? 1 : 0.2) - rider.crouch) * Math.min(1, dt * 12);
    if (rider.mode === 'ground' && Math.random() < dt * 40) puff(1);
    // The scarf: newest point at the neck, older points drift back.
    const neck = { x: rider.x + Math.sin(rider.angle) * 50, y: rider.y - Math.cos(rider.angle) * 50 };
    trail.forEach((p, i) => { p.x += rider.vx * dt * 0.5; p.y += Math.sin(time * 14 - i) * 40 * dt + 12 * dt; });
    trail.unshift(neck);
    trail.length = Math.min(trail.length, 20);
    world.trim(rider.x - 2000);
  }
  puffs.forEach(p => { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; });
  puffs = puffs.filter(p => p.life > 0);
  toasts.forEach(t => t.age += dt);
  toasts = toasts.filter(t => t.age < 2.2);
  Sound.ambience(state === 'play' ? rider.vx : 0, state === 'play' && rider.mode !== 'air', stormStrength());
}

function text(str, x, y, size, align = 'center', alpha = 1) {
  g.font = `${size}px "Avenir Next", "Segoe UI", system-ui, sans-serif`;
  g.textAlign = align;
  g.fillStyle = `rgba(255,236,218,${alpha})`;
  g.fillText(str, x, y);
}

function goalList(x, y, align) {
  Progress.current().forEach(([, , label], i) => {
    const done = Progress.isDone(i);
    text((done ? '✓ ' : '○ ') + label, x, y + i * 21, 14, align, done ? 1 : 0.7);
  });
}

function render() {
  const ground = world.height(rider.x);
  const target = state === 'over' ? camY : Math.min(rider.y, ground) * 0.75 + ground * 0.25;
  camY += (target - camY) * 0.08;
  drawSky(g, W, H, rider.x, skyColors(time));

  const left = rider.x - (W * 0.28) / scale, top = camY - (H * 0.6) / scale;
  g.save();
  g.scale(scale, scale);
  g.translate(-left, -top);
  drawWorld(g, world, left - 40, left + W / scale + 40, top + H / scale + 40);
  g.fillStyle = '#ffc99a';
  puffs.forEach(p => {
    g.globalAlpha = p.life;
    g.beginPath(); g.arc(p.x, p.y, 3 + (0.5 - p.life) * 8, 0, TAU); g.fill();
  });
  g.globalAlpha = 1;
  drawRider(g, rider, Progress.board(), trail);
  g.restore();
  drawStorm(g, W, H, time, stormStrength());

  const small = Math.min(W, H) < 500;
  if (state !== 'title') {
    text(Math.floor(stats.distance) + ' m', 18, 36, 26, 'left');
    text(Math.floor(score) + ' pts', 18, 60, 15, 'left', 0.8);
  }
  toasts.forEach((t, i) => text(t.text, W / 2, H * 0.2 + i * 26, 18, 'center', Math.min(1, 2.2 - t.age)));

  if (state === 'title') {
    text('DYKUMA', W / 2, H * 0.24, Math.min(72, W / 7));
    text('Tap or press space to ride', W / 2, H * 0.24 + 38, 17);
    text('Tap: jump   ·   Hold in the air: backflip', W / 2, H * 0.24 + 66, 13, 'center', 0.8);
    text('Second finger or ↓: grab, or dig in for speed', W / 2, H * 0.24 + 86, 13, 'center', 0.8);
    goalList(W / 2 - 80, H * 0.24 + 124, 'left');
    text(`Board: ${Progress.board().name} (tap here to change)`, W / 2, H - 62, 14, 'center', 0.85);
  } else if (state === 'over') {
    g.fillStyle = 'rgba(35,10,48,.55)';
    g.fillRect(0, 0, W, H);
    text(rider.reason, W / 2, H * 0.28, small ? 28 : 38);
    text(`${Math.floor(stats.distance)} m  ·  ${Math.floor(score)} pts  ·  best ${Progress.data.best}`, W / 2, H * 0.28 + 36, 16);
    if (unlocked) text(`New board unlocked: ${unlocked}`, W / 2, H * 0.28 + 66, 17);
    goalList(W / 2 - 80, H * 0.28 + 108, 'left');
    text('Tap or press space to ride again', W / 2, H * 0.28 + 196, 15, 'center', 0.85);
  }
}

function press(y) {
  Sound.start();
  if (state === 'title') {
    if (y !== undefined && y > H - 90) { Progress.cycleBoard(); return; }
    state = 'play';
  } else if (state === 'over') {
    if (time - overAt > 0.7) { reset(); state = 'play'; }
    return;
  } else {
    jump();
  }
  input.held = true;
}

const pointers = [];
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  pointers.push(e.pointerId);
  if (pointers.length === 1) press(e.clientY);
  else input.grab = true;
});
const release = e => {
  const i = pointers.indexOf(e.pointerId);
  if (i < 0) return;
  pointers.splice(i, 1);
  if (i === 0) input.held = false;
  if (pointers.length < 2) input.grab = false;
};
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ArrowUp') press();
  if (e.code === 'ArrowDown' || e.code === 'KeyS') input.grab = true;
});
window.addEventListener('keyup', e => {
  if (e.code === 'Space' || e.code === 'ArrowUp') input.held = false;
  if (e.code === 'ArrowDown' || e.code === 'KeyS') input.grab = false;
});
window.addEventListener('blur', () => { input.held = input.grab = false; pointers.length = 0; });
document.getElementById('mute').addEventListener('click', e => {
  Sound.start();
  e.target.textContent = Sound.toggle() ? 'Sound off' : 'Sound on';
  e.target.blur();
});
window.addEventListener('resize', resize);

let last = 0;
function frame(now) {
  let dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  while (dt > 0) { const step = Math.min(dt, 1 / 120); update(step); dt -= step; }
  render();
  requestAnimationFrame(frame);
}

resize();
reset();
requestAnimationFrame(frame);
