// The four ways to play Tumbleworks: one open sandbox and three challenges
// with goals, timers and win/fail states.
import { addAxle, addBox, addCircle, addRope, addStaticBox, createWorld, removeBody, spawnParticles, wake } from './engine.js';
import { mulberry32, range } from './rng.js';

export const PLAY = { left: 8, top: 56, right: 1272, bottom: 640 };

export const MODES = [
  { id: 'free', name: 'Free Play', blurb: 'Build anything. Knock it down.', detail: 'Spawn parts, tie ropes, light bombs.' },
  { id: 'tower', name: 'Tower Siege', blurb: 'Topple the tower with 5 balls.', detail: 'Fire 5 balls. Drop 10 of 12 blocks.' },
  { id: 'bridge', name: 'Bridge the Gap', blurb: 'Span the pit so the cart crosses.', detail: 'Build with planks, then roll the cart.' },
  { id: 'domino', name: 'Domino Run', blurb: 'Tip the first tile, drop them all.', detail: 'Tip the first tile. Drop 11 of 14.' },
];

export function modeById(id) {
  return MODES.find((m) => m.id === id) || MODES[0];
}

function setupWalls(world, gap) {
  // Left wall, right wall, ceiling — solid so flipped gravity has a roof.
  addStaticBox(world, 4, 348, 8, 592);
  addStaticBox(world, 1276, 348, 8, 592);
  addStaticBox(world, 640, 52, 1280, 8);
  if (gap) {
    addStaticBox(world, 260, 648, 520, 16);
    addStaticBox(world, 1020, 648, 520, 16);
  } else {
    addStaticBox(world, 640, 648, 1280, 16);
  }
}

function seedScene(world, rng) {
  // A little starter clutter so Free Play never opens on an empty yard.
  const mats = ['wood', 'rubber', 'metal'];
  for (let i = 0; i < 3; i++) {
    addBox(world, 300 + i * 60, 600 - i * 2, 46, 46, 0, mats[i % 3]);
  }
  addCircle(world, 480, 600, 20, 'rubber');
  addCircle(world, 540, 610, 16, 'metal');
  addBox(world, 330, 556, 46, 46, 0, 'wood');
  addBox(world, 376, 556, 46, 46, 0, 'wood');
  addBox(world, 353, 512, 46, 46, 0, 'rubber');
}

export function setupMode(world, modeId, seed = 1) {
  const rng = mulberry32(seed * 7919 + 13);
  world.bodies = [];
  world.constraints = [];
  world.particles = [];
  world.statics = [];
  world.gravity = 900;
  world.wind = 0;
  world.windTime = 0;
  world.shake = 0;
  world.drag = null;

  const state = {
    mode: modeId,
    score: 0,
    best: 0,
    status: 'playing',
    message: '',
    time: 0,
    timeLeft: 0,
    ballsLeft: 0,
    towerBlocks: [],
    dominoes: [],
    cart: null,
    cartRunning: false,
    cartTime: 0,
    planksUsed: 0,
    tipped: false,
    hint: '',
  };

  if (modeId === 'free') {
    setupWalls(world, false);
    seedScene(world, rng);
    state.hint = 'Pick a tool below, then click the yard to build.';
  } else if (modeId === 'tower') {
    setupWalls(world, false);
    state.ballsLeft = 5;
    state.timeLeft = 90;
    // A 3-wide, 4-tall wall of 12 blocks on the right side of the yard.
    // Columns are aligned straight up, so the wall stands on its own until
    // a ball hits it.
    const cols = [962, 1010, 1058];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        const x = cols[c];
        const y = 640 - 23 - r * 46;
        const mat = r === 3 ? 'rubber' : r % 2 ? 'stone' : 'wood';
        const b = addBox(world, x, y, 46, 46, 0, mat);
        b.homeX = x;
        b.homeY = y;
        state.towerBlocks.push(b);
      }
    }
    // Cannon on the left.
    addStaticBox(world, 90, 600, 60, 80);
    state.hint = 'Click the yard to fire a ball from the cannon. 5 balls, 90 seconds.';
  } else if (modeId === 'bridge') {
    setupWalls(world, true);
    state.timeLeft = 0;
    // Spare parts tucked behind the cart's start, out of its path.
    addBox(world, 70, 617, 46, 46, 0, 'wood');
    addCircle(world, 130, 620, 18, 'rubber');
    state.hint = 'Span the pit with planks, PIN them to the banks so the cart cannot kick them loose, then press ROLL CART.';
  } else if (modeId === 'domino') {
    setupWalls(world, false);
    state.timeLeft = 30;
    // A gently curving row of 14 tiles.
    for (let i = 0; i < 14; i++) {
      const x = 170 + i * 62;
      const y = 640 - 32 - Math.sin(i * 0.45) * 26;
      const angle = Math.sin(i * 0.45) * 0.12;
      const d = addBox(world, x, y, 15, 64, angle, i % 3 === 0 ? 'rubber' : 'wood');
      d.homeX = x;
      d.homeY = y;
      state.dominoes.push(d);
    }
    // A ball resting by the first tile, ready to be nudged.
    addCircle(world, 110, 618, 18, 'rubber');
    state.hint = 'Press TIP IT, or click the first tile, and watch the chain fall.';
  }
  return state;
}

export function fireBall(world, state, tx, ty) {
  if (state.ballsLeft <= 0 || state.status !== 'playing') return false;
  const ox = 120;
  const oy = 560;
  const dx = tx - ox;
  const dy = ty - oy;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 980;
  const ball = addCircle(world, ox, oy, 18, 'rubber', { vx: (dx / d) * speed, vy: (dy / d) * speed });
  ball.kind = 'shot';
  state.ballsLeft--;
  spawnParticles(world, ox, oy, 8, '#ffe08a', 180, 0.4);
  return true;
}

export function tipDominoes(world, state) {
  if (state.tipped || state.status !== 'playing') return;
  state.tipped = true;
  const first = state.dominoes[0];
  if (first) {
    wake(first);
    first.vx = 260;
    first.av = 3.2;
    spawnParticles(world, first.x, first.y - 30, 6, '#ffe08a', 120, 0.4);
  }
}

export function rollCart(world, state) {
  if (state.cartRunning || state.status !== 'playing') return false;
  const chassis = addBox(world, 200, 580, 88, 20, 0, 'metal');
  // Steel wheels: a grippy rubber wheel friction-locks against a plank's
  // edge and wedges; a slicker wheel rolls up and over the 10 px step.
  const w1 = addCircle(world, 168, 616, 24, 'metal');
  const w2 = addCircle(world, 232, 616, 24, 'metal');
  // Wheels grip, they do not bounce: a bouncy wheel hops off the bridge.
  w1.rest = 0.3;
  w2.rest = 0.3;
  // Axles, not ropes: a rope only limits distance, so it drags the wheels
  // together under the chassis and lets the cart pitch up. The wheels are
  // wide (r 24) so they roll over a plank's 10 px step instead of stalling
  // against it.
  addAxle(world, chassis, w1, -32, 36);
  addAxle(world, chassis, w2, 32, 36);
  state.cart = { chassis, w1, w2 };
  state.cartRunning = true;
  state.cartTime = 0;
  state.timeLeft = 40;
  return true;
}

export function updateMode(world, state, dt) {
  if (state.status !== 'playing') return;
  state.time += dt;

  if (state.mode === 'tower') {
    state.timeLeft -= dt;
    let toppled = 0;
    for (const b of state.towerBlocks) {
      if (b.dead) {
        toppled++;
        continue;
      }
      const moved = Math.hypot(b.x - b.homeX, b.y - b.homeY);
      if (moved > 70 || Math.abs(b.angle) > 0.8) toppled++;
    }
    state.toppled = toppled;
    state.score = toppled * 100;
    if (toppled >= 10) {
      state.status = 'won';
      state.score += state.ballsLeft * 150 + Math.max(0, Math.floor(state.timeLeft)) * 5;
      state.message = `Tower down! ${toppled} of 12 blocks toppled.`;
    } else if (state.timeLeft <= 0) {
      state.status = 'lost';
      state.message = `Time up — ${toppled} of 12 blocks toppled.`;
    } else if (state.ballsLeft === 0 && world.bodies.every((b) => b.kind !== 'shot' || b.sleeping || Math.hypot(b.vx, b.vy) < 12)) {
      const stillMoving = world.bodies.some((b) => b.kind === 'shot' && !b.sleeping && Math.hypot(b.vx, b.vy) > 30);
      if (!stillMoving && toppled < 10) {
        state.status = 'lost';
        state.message = `Out of balls — ${toppled} of 12 blocks toppled.`;
      }
    }
  } else if (state.mode === 'bridge') {
    if (state.cartRunning) {
      state.cartTime += dt;
      state.timeLeft -= dt;
      const c = state.cart;
      if (c && !c.chassis.dead) {
        // Only the wheels are driven: they tow the chassis along behind
        // them, so it can never outrun its wheels and pitch up.
        const target = 150;
        c.w1.vx += (target - c.w1.vx) * 2.5 * dt;
        c.w2.vx += (target - c.w2.vx) * 2.5 * dt;
        // A gyro keeps the chassis level so its corners cannot dig into
        // the planks when a wheel climbs a step.
        c.chassis.av += (-c.chassis.angle * 16 - c.chassis.av * 8) * dt;
        if (c.chassis.x > 820 && c.chassis.y < 645) {
          state.status = 'won';
          state.score = 1200 - state.planksUsed * 40 + Math.max(0, Math.floor(30 - state.cartTime)) * 20;
          state.message = `Cart crossed in ${state.cartTime.toFixed(1)}s with ${state.planksUsed} planks.`;
        } else if (c.chassis.y > 665 || c.chassis.dead) {
          state.status = 'lost';
          state.message = 'The cart fell into the pit.';
        } else if (state.timeLeft <= 0) {
          state.status = 'lost';
          state.message = 'The cart ran out of time mid-crossing.';
        }
      }
    }
    // Anything that falls into the pit is gone.
    for (const b of world.bodies) {
      if (!b.dead && b.y > 730) removeBody(world, b);
    }
    world.bodies = world.bodies.filter((b) => !b.dead);
  } else if (state.mode === 'domino') {
    state.timeLeft -= dt;
    let fallen = 0;
    for (const d of state.dominoes) {
      if (d.dead) {
        fallen++;
        continue;
      }
      if (Math.abs(d.angle) > 0.9 || Math.hypot(d.x - d.homeX, d.y - d.homeY) > 40) fallen++;
    }
    state.fallen = fallen;
    state.score = fallen * 50;
    if (fallen >= 11) {
      state.status = 'won';
      state.score += state.tipped ? 200 : 0;
      state.message = `Chain complete! ${fallen} of 14 tiles down.`;
    } else if (state.timeLeft <= 0) {
      state.status = 'lost';
      state.message = `Time up — ${fallen} of 14 tiles down.`;
    }
  }
}

export function bestKey(modeId) {
  return `tumbleworks-best-${modeId}`;
}

export function loadBest(modeId) {
  try {
    return Number(localStorage.getItem(bestKey(modeId)) || 0) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(modeId, score) {
  try {
    const prev = loadBest(modeId);
    if (score > prev) localStorage.setItem(bestKey(modeId), String(score));
    return Math.max(prev, score);
  } catch {
    return score;
  }
}
