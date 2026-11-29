// Tumbleworks entry point: the loop, the input, the screens, and the
// deterministic ?shot= renders used for the entry's screenshots.
import { createAudio } from './audio.js';
import { bodyAt, createWorld, spawnParticles, stepWorld, wake } from './engine.js';
import { fireBall, loadBest, modeById, rollCart, saveBest, setupMode, tipDominoes, updateMode } from './modes.js';
import { H, W, layoutUI, render } from './render.js';
import { buildShot } from './shots.js';
import { MATERIAL_ORDER, TOOLS, deleteAt, linkStep, pinAt, spawnForTool } from './tools.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotSeed = Number(params.get('seed') || 1) || 1;

const audio = createAudio();
const world = createWorld();

const state = {
  screen: 'title',
  tool: 'grab',
  material: 'wood',
  audioMuted: false,
  gravityFlipped: false,
  frozen: false,
  slowmo: false,
  mouse: { x: 0, y: 0 },
  linkStart: null,
  hintMessage: '',
  hintUntil: 0,
  modeState: null,
  bestByMode: {},
  windDir: 1,
};

for (const m of ['free', 'tower', 'bridge', 'domino']) {
  state.bestByMode[m] = loadBest(m);
}

let layout = layoutUI(state);

function setHint(msg) {
  state.hintMessage = msg;
  state.hintUntil = performance.now() + 2600;
}

function refreshBest() {
  if (!state.modeState) return;
  state.modeState.best = Math.max(state.modeState.best || 0, state.bestByMode[state.modeState.mode] || 0);
}

function startMode(modeId, seed) {
  state.modeState = setupMode(world, modeId, seed ?? Math.floor(Math.random() * 100000) + 1);
  state.modeState.best = state.bestByMode[modeId] || 0;
  state.screen = 'playing';
  state.linkStart = null;
  state.hintMessage = '';
  state.frozen = false;
  state.slowmo = false;
  audio.unlock();
}

function backToTitle() {
  state.modeState = setupMode(world, 'free', 7);
  state.modeState.best = state.bestByMode.free || 0;
  state.screen = 'title';
  state.linkStart = null;
  state.hintMessage = '';
}

function finishMode() {
  const ms = state.modeState;
  if (!ms) return;
  state.bestByMode[ms.mode] = saveBest(ms.mode, ms.score);
  ms.best = state.bestByMode[ms.mode];
  state.screen = ms.status === 'won' ? 'won' : 'lost';
  if (ms.status === 'won') audio.win();
  else audio.lose();
}

function doWind() {
  state.windDir *= -1;
  world.wind = 320 * state.windDir;
  world.windTime = 1.4;
  setHint(state.windDir > 0 ? 'Wind gust → blowing right.' : 'Wind gust → blowing left.');
  audio.pop();
}

function doGravityFlip() {
  state.gravityFlipped = !state.gravityFlipped;
  world.gravity = state.gravityFlipped ? -900 : 900;
  for (const b of world.bodies) wake(b);
  setHint(state.gravityFlipped ? 'Gravity flipped — everything falls up!' : 'Gravity back to normal.');
  audio.pop();
}

function togglePause() {
  if (state.screen === 'playing') state.screen = 'paused';
  else if (state.screen === 'paused') state.screen = 'playing';
  audio.click();
}

function hudAction(key) {
  if (key === 'pause') togglePause();
  else if (key === 'sound') {
    state.audioMuted = audio.toggleMute();
  } else if (key === 'gravity') doGravityFlip();
  else if (key === 'wind') doWind();
  else if (key === 'freeze') {
    state.frozen = !state.frozen;
    setHint(state.frozen ? 'Frozen — the yard holds still.' : 'Unfrozen — physics resumes.');
  } else if (key === 'slow') {
    state.slowmo = !state.slowmo;
    setHint(state.slowmo ? 'Slow motion on.' : 'Slow motion off.');
  } else if (key === 'menu') backToTitle();
  audio.click();
}

function inRect(x, y, r) {
  return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * W,
    y: ((e.clientY - r.top) / r.height) * H,
  };
}

function onPointerDown(e) {
  audio.unlock();
  const p = canvasPos(e);
  state.mouse = p;
  layout = layoutUI(state);

  if (state.screen === 'title') {
    for (const card of layout.cards) {
      if (inRect(p.x, p.y, card.rect)) {
        audio.pop();
        startMode(card.mode);
        return;
      }
    }
    return;
  }
  if (state.screen === 'won' || state.screen === 'lost') {
    if (layout.overlay) {
      if (inRect(p.x, p.y, layout.overlay.again)) {
        audio.pop();
        startMode(state.modeState.mode);
      } else if (inRect(p.x, p.y, layout.overlay.menuBtn)) {
        audio.click();
        backToTitle();
      }
    }
    return;
  }
  if (state.screen === 'paused') {
    togglePause();
    return;
  }

  // HUD buttons.
  for (const key of Object.keys(layout.hud)) {
    if (inRect(p.x, p.y, layout.hud[key])) {
      hudAction(key);
      return;
    }
  }
  // Mode action button (roll the cart / tip the dominoes).
  if (layout.action && inRect(p.x, p.y, layout.action)) {
    const ms = state.modeState;
    if (ms.mode === 'bridge') {
      if (rollCart(world, ms)) {
        audio.pop();
        setHint('Cart rolling! Hold your breath.');
      }
    } else if (ms.mode === 'domino') {
      tipDominoes(world, ms);
      audio.pop();
      setHint('Tipped! Watch the chain.');
    }
    return;
  }
  // Toolbar.
  for (const item of layout.toolbar) {
    if (inRect(p.x, p.y, item.rect)) {
      state.tool = item.id;
      state.linkStart = null;
      audio.click();
      const tool = TOOLS.find((t) => t.id === item.id);
      setHint(tool.hint);
      return;
    }
  }
  if (inRect(p.x, p.y, layout.material)) {
    const i = MATERIAL_ORDER.indexOf(state.material);
    state.material = MATERIAL_ORDER[(i + 1) % MATERIAL_ORDER.length];
    audio.click();
    setHint(`Next parts will be ${state.material}.`);
    return;
  }

  // The yard itself.
  if (p.y < 56 || p.y > 648) return;
  const ms = state.modeState;
  const tool = state.tool;

  if (tool === 'grab') {
    const body = bodyAt(world, p.x, p.y);
    if (body) {
      if (ms && ms.mode === 'domino' && ms.dominoes[0] === body && !ms.tipped) {
        tipDominoes(world, ms);
        setHint('Tipped! Watch the chain.');
        return;
      }
      wake(body);
      world.drag = { body, x: p.x, y: p.y };
    } else if (ms && ms.mode === 'tower') {
      if (fireBall(world, ms, p.x, p.y)) {
        audio.pop();
        setHint(ms.ballsLeft > 0 ? `${ms.ballsLeft} balls left.` : 'Last ball away!');
      } else {
        setHint('Out of balls!');
      }
    }
    return;
  }
  if (tool === 'rope' || tool === 'spring') {
    setHint(linkStep(world, state, tool, p.x, p.y));
    audio.pop();
    return;
  }
  if (tool === 'delete') {
    const msg = deleteAt(world, p.x, p.y);
    if (msg) {
      setHint(msg);
      audio.click();
    }
    return;
  }
  if (tool === 'pin') {
    const msg = pinAt(world, p.x, p.y);
    if (msg) {
      setHint(msg);
      audio.click();
    }
    return;
  }
  // Spawn tools.
  const body = spawnForTool(world, tool, p.x, p.y, state.material);
  if (body) {
    if (ms && ms.mode === 'bridge' && tool === 'plank' && !ms.cartRunning) ms.planksUsed++;
    if (tool === 'bomb') setHint('Bomb lit — stand back!');
    audio.pop();
  }
}

function onPointerMove(e) {
  const p = canvasPos(e);
  state.mouse = p;
  if (world.drag) {
    world.drag.x = p.x;
    world.drag.y = p.y;
  }
}

function onPointerUp() {
  if (world.drag) {
    const b = world.drag.body;
    // A fast flick throws the part: cap the release speed so it stays fair.
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > 1100) {
      b.vx *= 1100 / sp;
      b.vy *= 1100 / sp;
    }
    world.drag = null;
  }
}

canvas.addEventListener('pointerdown', onPointerDown);
canvas.addEventListener('pointermove', onPointerMove);
window.addEventListener('pointerup', onPointerUp);

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ') {
    e.preventDefault();
    if (state.screen === 'playing' || state.screen === 'paused') togglePause();
    return;
  }
  const tool = TOOLS.find((t) => t.key === k);
  if (tool && state.screen === 'playing') {
    state.tool = tool.id;
    state.linkStart = null;
    setHint(tool.hint);
    return;
  }
  if (state.screen !== 'playing') return;
  if (k === 'c') {
    const i = MATERIAL_ORDER.indexOf(state.material);
    state.material = MATERIAL_ORDER[(i + 1) % MATERIAL_ORDER.length];
    setHint(`Next parts will be ${state.material}.`);
  } else if (k === 'g') doGravityFlip();
  else if (k === 'w') doWind();
  else if (k === 'f') {
    state.frozen = !state.frozen;
    setHint(state.frozen ? 'Frozen.' : 'Unfrozen.');
  } else if (k === 'l') {
    state.slowmo = !state.slowmo;
    setHint(state.slowmo ? 'Slow motion on.' : 'Slow motion off.');
  } else if (k === 'm') state.audioMuted = audio.toggleMute();
  else if (k === 'p') togglePause();
  else if (k === 'r') startMode(state.modeState.mode);
  else if (k === 'escape') backToTitle();
});

// Scoring: hard impacts in Free Play pay points; challenges score by goal.
world.onImpact = (speed, x, y) => {
  const ms = state.modeState;
  if (ms && ms.mode === 'free' && state.screen === 'playing') {
    ms.score += Math.min(40, Math.floor(speed / 60));
    refreshBest();
  }
  audio.thud(speed / 900);
  if (speed > 500) spawnParticles(world, x, y, 5, '#d8cfc0', 120, 0.4);
};
world.onExplode = () => {
  audio.boom();
  const ms = state.modeState;
  if (ms && ms.mode === 'free' && state.screen === 'playing') {
    ms.score += 25;
    refreshBest();
  }
};

// Test hooks: the play-test driver reads these, never the player.
window.__tumble = {
  world,
  state,
  startMode,
  backToTitle,
  fireBall: (x, y) => fireBall(world, state.modeState, x, y),
  rollCart: () => rollCart(world, state.modeState),
  tipDominoes: () => tipDominoes(world, state.modeState),
};

let last = performance.now();
let acc = 0;
const STEP = 1 / 60;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (state.hintMessage && now > state.hintUntil) state.hintMessage = '';
  const running = state.screen === 'playing' || state.screen === 'title';
  if (running && !state.frozen) {
    acc += dt * (state.slowmo ? 0.35 : 1);
    let n = 0;
    while (acc >= STEP && n < 4) {
      stepWorld(world, STEP);
      if (state.screen === 'playing' && state.modeState) {
        updateMode(world, state.modeState, STEP);
        if (state.modeState.status === 'won' || state.modeState.status === 'lost') finishMode();
      }
      acc -= STEP;
      n++;
    }
    if (n === 4) acc = 0;
  }
  layout = render(ctx, world, state, now / 1000);
  requestAnimationFrame(frame);
}

if (shotName) {
  // Deterministic render: build the staged scene, run fixed steps, draw once.
  const { state: shotState, def } = buildShot(world, shotName, shotSeed);
  state.modeState = shotState;
  state.modeState.best = state.bestByMode[shotState.mode] || 0;
  state.screen = def.title ? 'title' : 'playing';
  state.tool = shotName === 'tower' ? 'grab' : shotName === 'bridge' ? 'plank' : 'ball';
  for (let i = 0; i < def.steps; i++) {
    stepWorld(world, STEP);
    updateMode(world, state.modeState, STEP);
  }
  // A win overlay would hide the scene; staged shots stay in play.
  if (state.modeState.status !== 'playing') state.modeState.status = 'playing';
  layout = render(ctx, world, state, 3.2);
  document.title = `Tumbleworks — ${def.label}`;
  window.__shotReady = true;
} else {
  state.modeState = setupMode(world, 'free', 7);
  state.modeState.best = state.bestByMode.free || 0;
  state.screen = 'title';
  layout = render(ctx, world, state, 0);
  window.__tumbleReady = true;
  requestAnimationFrame(frame);
}
