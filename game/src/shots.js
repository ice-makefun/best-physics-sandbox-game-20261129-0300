// Deterministic staged scenes for screenshots: each ?shot= builds one fixed
// scene from a seed, runs the physics a fixed number of steps, and freezes.
import { addBox, addCircle, addSpring, spawnParticles } from './engine.js';
import { fireBall, rollCart, setupMode } from './modes.js';

export const SHOTS = {
  start: { mode: 'free', title: true, steps: 45, label: 'Title screen and toolbar' },
  tower: { mode: 'tower', title: false, steps: 70, label: 'Tower mid-collapse' },
  bridge: { mode: 'bridge', title: false, steps: 45, label: 'Cart crossing the bridge' },
  play: { mode: 'free', title: false, steps: 45, label: 'Free play in motion' },
};

export function buildShot(world, shotName, seed = 1) {
  const def = SHOTS[shotName] || SHOTS.start;
  const state = setupMode(world, def.mode, seed);
  const rng = world.rng;

  if (shotName === 'start') {
    // A lively yard behind the title card: a tumbling pyramid and loose balls.
    addCircle(world, 900, 300, 22, 'rubber', { vx: -60, vy: 40 });
    addCircle(world, 980, 240, 18, 'metal', { vx: -40, vy: 90 });
    addBox(world, 880, 420, 46, 46, 0.4, 'wood', { vx: 30, vy: -40, av: 0.8 });
    addBox(world, 700, 200, 120, 15, 0.5, 'wood', { vx: -50, vy: 60, av: 1.2 });
  } else if (shotName === 'tower') {
    // One ball in flight and two top blocks knocked loose: the wall is
    // falling, but still standing enough to read as a wall.
    fireBall(world, state, 1010, 560);
    const loose = [state.towerBlocks[10], state.towerBlocks[11]];
    loose[0].x += 80;
    loose[0].angle = 0.6;
    loose[0].vx = 150;
    loose[0].vy = -110;
    loose[1].y -= 50;
    loose[1].av = 2.2;
    spawnParticles(world, 1010, 540, 12, '#c98f4e', 200, 0.8);
  } else if (shotName === 'bridge') {
    // A bridge that can stand: both bank planks bolted down, a middle plank
    // resting across them, and the cart rolling over the middle of the span.
    const bankL = addBox(world, 480, 635, 200, 10, 0, 'wood');
    const bankR = addBox(world, 800, 635, 200, 10, 0, 'wood');
    for (const p of [bankL, bankR]) {
      p.pinned = true;
      p.invMass = 0;
      p.invInertia = 0;
    }
    addBox(world, 640, 625, 200, 10, 0, 'wood');
    state.planksUsed += 3;
    addCircle(world, 480, 600, 20, 'rubber');
    addBox(world, 820, 617, 46, 46, 0, 'stone');
    rollCart(world, state);
    const c = state.cart;
    if (c) {
      c.chassis.x = 640;
      c.chassis.y = 562;
      c.chassis.vx = 120;
      c.w1.x = 608;
      c.w1.y = 596;
      c.w1.vx = 120;
      c.w2.x = 672;
      c.w2.y = 596;
      c.w2.vx = 120;
    }
  } else if (shotName === 'play') {
    // The yard mid-action: balls still falling, a stack mid-topple, a live
    // bomb with its fuse burning, and two balls swinging on a spring.
    for (let i = 0; i < 4; i++) {
      addCircle(world, 500 + i * 90, 120 + i * 26, 18 + (i % 2) * 5, i % 2 ? 'rubber' : 'metal', {
        vx: -40 + rng() * 80,
        vy: 40 + rng() * 50,
      });
    }
    const s1 = addCircle(world, 950, 240, 19, 'rubber', { vx: 40 });
    const s2 = addCircle(world, 1060, 260, 19, 'metal', { vx: -30 });
    addSpring(world, s1, s2);
    addBox(world, 820, 300, 120, 15, 0.6, 'wood', { vx: 60, vy: 30, av: 1.5 });
    addBox(world, 850, 380, 46, 46, 0.9, 'wood', { vx: 90, vy: -20, av: 2 });
    addCircle(world, 1080, 420, 17, 'stone', { kind: 'bomb', fuse: 0.95, color: '#3a3630' });
    addBox(world, 1050, 560, 46, 46, 0.3, 'rubber', { vx: -50, vy: -80 });
    spawnParticles(world, 640, 300, 12, '#ffe08a', 160, 0.7);
  }

  return { state, def };
}
