// Everything Tumbleworks draws: the yard, the parts, the HUD, the toolbar,
// the title screen and the win/fail overlays. All flat colours, no images.
import { MATERIALS } from './engine.js';
import { MODES, PLAY } from './modes.js';
import { MATERIAL_ORDER, TOOLS } from './tools.js';

export const W = 1280;
export const H = 720;
const HUD_H = 56;
const TOOL_Y = 656;
const TOOL_H = 56;

function rect(ctx, x, y, w, h) {
  ctx.fillRect(x, y, w, h);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

// The clickable layout, shared by the renderer and the input handler.
export function layoutUI(state) {
  const hud = {};
  const labels = [
    ['pause', 'Pause'],
    ['sound', state.audioMuted ? 'Muted' : 'Sound'],
    ['gravity', state.gravityFlipped ? 'Grav ▲' : 'Grav ▼'],
    ['wind', 'Wind'],
    ['freeze', state.frozen ? 'Unfreeze' : 'Freeze'],
    ['slow', state.slowmo ? 'Slow ●' : 'Slow ○'],
    ['menu', 'Menu'],
  ];
  let x = W - 16;
  for (let i = labels.length - 1; i >= 0; i--) {
    const w = 68;
    x -= w;
    hud[labels[i][0]] = { x, y: 10, w, h: 36, label: labels[i][1] };
    x -= 6;
  }
  const toolbar = TOOLS.map((t, i) => ({
    id: t.id,
    rect: { x: 16 + i * 116, y: TOOL_Y, w: 108, h: TOOL_H },
  }));
  const material = { x: 1184, y: TOOL_Y, w: 80, h: TOOL_H };
  let action = null;
  if (state.screen === 'playing' && state.modeState) {
    if (state.modeState.mode === 'bridge' && !state.modeState.cartRunning) {
      action = { x: 1056, y: 66, w: 208, h: 44, label: 'ROLL CART  ▶' };
    } else if (state.modeState.mode === 'domino' && !state.modeState.tipped) {
      action = { x: 1056, y: 66, w: 208, h: 44, label: 'TIP IT  ▶' };
    }
  }
  const cards = [];
  if (state.screen === 'title') {
    for (let i = 0; i < MODES.length; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      cards.push({
        mode: MODES[i].id,
        rect: { x: 210 + col * 440, y: 236 + row * 150, w: 420, h: 134 },
      });
    }
  }
  const overlay = state.screen === 'won' || state.screen === 'lost'
    ? {
      again: { x: 470, y: 452, w: 160, h: 48 },
      menuBtn: { x: 650, y: 452, w: 160, h: 48 },
    }
    : null;
  return { hud, toolbar, material, action, cards, overlay };
}

function drawToolIcon(ctx, id, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#f4efe6';
  ctx.fillStyle = '#f4efe6';
  if (id === 'grab') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.5);
    ctx.lineTo(s * 0.5, s * 0.4);
    ctx.lineTo(s * 0.1, s * 0.4);
    ctx.lineTo(s * 0.1, s * 0.7);
    ctx.lineTo(-s * 0.2, s * 0.7);
    ctx.lineTo(-s * 0.2, s * 0.1);
    ctx.lineTo(-s * 0.5, -s * 0.2);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'ball') {
    circle(ctx, 0, 0, s * 0.42);
    ctx.fill();
  } else if (id === 'box') {
    ctx.beginPath();
    ctx.rect(-s * 0.4, -s * 0.4, s * 0.8, s * 0.8);
    ctx.fill();
  } else if (id === 'plank') {
    ctx.save();
    ctx.rotate(-0.5);
    ctx.beginPath();
    ctx.rect(-s * 0.55, -s * 0.12, s * 1.1, s * 0.24);
    ctx.fill();
    ctx.restore();
  } else if (id === 'wheel') {
    circle(ctx, 0, 0, s * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.42, 0);
    ctx.lineTo(s * 0.42, 0);
    ctx.moveTo(0, -s * 0.42);
    ctx.lineTo(0, s * 0.42);
    ctx.stroke();
  } else if (id === 'rope') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.3);
    ctx.quadraticCurveTo(0, s * 0.5, s * 0.5, -s * 0.3);
    ctx.stroke();
  } else if (id === 'spring') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, 0);
    for (let i = 0; i < 5; i++) {
      ctx.lineTo(-s * 0.5 + ((i + 1) * s) / 5, i % 2 ? -s * 0.3 : s * 0.3);
    }
    ctx.stroke();
  } else if (id === 'bomb') {
    circle(ctx, -s * 0.05, s * 0.1, s * 0.34);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(s * 0.2, -s * 0.15);
    ctx.quadraticCurveTo(s * 0.45, -s * 0.5, s * 0.3, -s * 0.55);
    ctx.stroke();
    circle(ctx, s * 0.3, -s * 0.55, 3);
    ctx.fillStyle = '#ffe08a';
    ctx.fill();
  } else if (id === 'pin') {
    ctx.beginPath();
    ctx.moveTo(0, s * 0.5);
    ctx.lineTo(-s * 0.35, -s * 0.2);
    ctx.lineTo(s * 0.35, -s * 0.2);
    ctx.closePath();
    ctx.fill();
    circle(ctx, 0, -s * 0.38, s * 0.16);
    ctx.fill();
  } else if (id === 'delete') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.35);
    ctx.lineTo(s * 0.35, s * 0.35);
    ctx.moveTo(s * 0.35, -s * 0.35);
    ctx.lineTo(-s * 0.35, s * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBody(ctx, b, t) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.shape === 'circle') {
    const mat = MATERIALS[b.mat] || MATERIALS.wood;
    if (b.kind === 'bomb') {
      circle(ctx, 0, 0, b.r);
      ctx.fillStyle = '#3a3630';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#191713';
      ctx.stroke();
      ctx.strokeStyle = '#8a8072';
      ctx.beginPath();
      ctx.moveTo(6, -12);
      ctx.quadraticCurveTo(14, -24, 10, -28);
      ctx.stroke();
      const flick = 3 + Math.sin(t * 30) * 1.5;
      circle(ctx, 10, -29, flick);
      ctx.fillStyle = '#ffb02e';
      ctx.fill();
      // Fuse ring: how long until it blows.
      if (b.fuse !== null) {
        ctx.beginPath();
        ctx.arc(0, 0, b.r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - b.fuse / 0.85));
        ctx.strokeStyle = '#e2574c';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    } else {
      circle(ctx, 0, 0, b.r);
      ctx.fillStyle = b.color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = b.dark;
      ctx.stroke();
      // Highlight and, for wheels, spokes.
      circle(ctx, -b.r * 0.35, -b.r * 0.35, b.r * 0.28);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
      if (b.mat === 'metal') {
        ctx.strokeStyle = b.dark;
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = b.angle + (i * Math.PI * 2) / 3;
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * b.r * 0.8, Math.sin(a) * b.r * 0.8);
        }
        ctx.stroke();
        circle(ctx, 0, 0, b.r * 0.22);
        ctx.fillStyle = b.dark;
        ctx.fill();
      }
      if (b.kind === 'shot') {
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('●', 0, 1);
      }
    }
  } else {
    ctx.rotate(b.angle);
    const hw = b.w / 2;
    const hh = b.h / 2;
    roundRect(ctx, -hw, -hh, b.w, b.h, 4);
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = b.dark;
    ctx.stroke();
    if (b.mat === 'wood') {
      ctx.strokeStyle = 'rgba(120,80,30,0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-hw + 6, 0);
      ctx.lineTo(hw - 6, 0);
      ctx.moveTo(-hw + 6, -hh + 7);
      ctx.lineTo(hw - 6, -hh + 7);
      ctx.moveTo(-hw + 6, hh - 7);
      ctx.lineTo(hw - 6, hh - 7);
      ctx.stroke();
    } else if (b.mat === 'metal') {
      ctx.fillStyle = b.dark;
      for (const [rx, ry] of [[-hw + 8, -hh + 8], [hw - 8, -hh + 8], [-hw + 8, hh - 8], [hw - 8, hh - 8]]) {
        circle(ctx, rx, ry, 2.5);
        ctx.fill();
      }
    } else if (b.mat === 'rubber') {
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      rect(ctx, -hw + 5, -hh + 5, b.w - 10, 6);
      ctx.fill();
    }
  }
  if (b.pinned) {
    ctx.rotate(-b.angle);
    circle(ctx, 0, 0, 7);
    ctx.fillStyle = '#2b2f36';
    ctx.fill();
    ctx.strokeStyle = '#f4efe6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(3, 0);
    ctx.moveTo(0, -3);
    ctx.lineTo(0, 3);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSky(ctx, t) {
  const grad = ctx.createLinearGradient(0, HUD_H, 0, PLAY.bottom);
  grad.addColorStop(0, '#8fd0e8');
  grad.addColorStop(0.6, '#c4e9f2');
  grad.addColorStop(1, '#eef7ee');
  ctx.fillStyle = grad;
  rect(ctx, 0, HUD_H, W, PLAY.bottom - HUD_H);
  // Sun.
  circle(ctx, 1120, 130, 34);
  ctx.fillStyle = '#ffd76a';
  ctx.fill();
  circle(ctx, 1120, 130, 44);
  ctx.fillStyle = 'rgba(255,215,106,0.3)';
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i++) {
    const cx = ((180 + i * 420 + t * (6 + i * 3)) % 1400) - 80;
    const cy = 96 + i * 34;
    circle(ctx, cx, cy, 22);
    ctx.fill();
    circle(ctx, cx + 24, cy + 4, 17);
    ctx.fill();
    circle(ctx, cx - 26, cy + 5, 15);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#a8d3a0';
  ctx.beginPath();
  ctx.moveTo(0, PLAY.bottom);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, PLAY.bottom - 46 - Math.sin(x * 0.006 + 1.2) * 26);
  }
  ctx.lineTo(W, PLAY.bottom);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8cc184';
  ctx.beginPath();
  ctx.moveTo(0, PLAY.bottom);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, PLAY.bottom - 18 - Math.sin(x * 0.009 + 4) * 12);
  }
  ctx.lineTo(W, PLAY.bottom);
  ctx.closePath();
  ctx.fill();
}

function drawStatics(ctx, world, modeId) {
  for (const s of world.statics) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    if (s.y > 630) {
      // Ground slab: dirt with a grassy top.
      rect(ctx, -s.w / 2, -s.h / 2, s.w, s.h);
      ctx.fillStyle = '#8a6b45';
      ctx.fill();
      rect(ctx, -s.w / 2, -s.h / 2, s.w, 7);
      ctx.fillStyle = '#6faf5e';
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.15)';
      for (let x = -s.w / 2 + 18; x < s.w / 2 - 10; x += 46) {
        circle(ctx, x, 4, 2.5);
        ctx.fill();
      }
    } else if (Math.abs(s.x - 4) < 1 || Math.abs(s.x - 1276) < 1) {
      rect(ctx, -s.w / 2, -s.h / 2, s.w, s.h);
      ctx.fillStyle = '#7a6a53';
      ctx.fill();
    } else {
      // Ceiling beam and the tower cannon base.
      roundRect(ctx, -s.w / 2, -s.h / 2, s.w, s.h, 4);
      ctx.fillStyle = s.y < 100 ? '#5d5040' : '#6b5a41';
      ctx.fill();
      if (s.y > 500) {
        ctx.fillStyle = '#3a3630';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CANNON', 0, 2);
      }
    }
    ctx.restore();
  }
  if (modeId === 'bridge') {
    // The pit between the banks.
    ctx.fillStyle = '#241f1a';
    rect(ctx, 520, PLAY.bottom, 240, 8);
    ctx.fill();
    ctx.fillStyle = '#3a2f24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('THE PIT', 640, PLAY.bottom + 10);
  }
}

function drawConstraints(ctx, world) {
  for (const c of world.constraints) {
    const ax = c.a ? c.a.x : c.anchor.x;
    const ay = c.a ? c.a.y : c.anchor.y;
    const bx = c.b ? c.b.x : c.anchor.x;
    const by = c.b ? c.b.y : c.anchor.y;
    if (c.type === 'rope') {
      ctx.strokeStyle = '#5d4a2f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      const mx = (ax + bx) / 2;
      const my = (ay + by) / 2 + Math.max(0, Math.hypot(bx - ax, by - ay) * 0.04);
      ctx.quadraticCurveTo(mx, my, bx, by);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#2fa98f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      const n = 7;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const px = ax + (bx - ax) * t;
        const py = ay + (by - ay) * t;
        const off = i === 0 || i === n ? 0 : (i % 2 ? -8 : 8);
        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const x = px + nx * off;
        const y = py + ny * off;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    for (const [px, py] of [[ax, ay], [bx, by]]) {
      circle(ctx, px, py, 4);
      ctx.fillStyle = '#2b2f36';
      ctx.fill();
    }
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    rect(ctx, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, state, layout) {
  ctx.fillStyle = '#2b2f36';
  rect(ctx, 0, 0, W, HUD_H);
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TUMBLEWORKS', 16, 29);
  const ms = state.modeState;
  if (ms) {
    const mode = MODES.find((m) => m.id === ms.mode);
    ctx.fillStyle = '#9fb2c1';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(mode ? mode.name.toUpperCase() : '', 218, 29);
    if (ms.timeLeft > 0 && ms.status === 'playing') {
      ctx.fillStyle = ms.timeLeft < 10 ? '#ff6b5e' : '#f4efe6';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`⏱ ${Math.ceil(ms.timeLeft)}s`, 392, 29);
    }
    if (ms.mode === 'tower') {
      ctx.fillStyle = '#ffb02e';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`● ${ms.ballsLeft} balls`, 470, 29);
    }
    ctx.fillStyle = '#f4efe6';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${ms.score}  ·  BEST ${ms.best}`, 736, 29);
  }
  for (const key of Object.keys(layout.hud)) {
    const b = layout.hud[key];
    const active = (key === 'sound' && state.audioMuted) || (key === 'freeze' && state.frozen) || (key === 'slow' && state.slowmo) || (key === 'gravity' && state.gravityFlipped);
    roundRect(ctx, b.x, b.y, b.w, b.h, 7);
    ctx.fillStyle = active ? '#ffb02e' : '#3d434d';
    ctx.fill();
    ctx.fillStyle = active ? '#2b2f36' : '#f4efe6';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawToolbar(ctx, state, layout) {
  ctx.fillStyle = '#2b2f36';
  rect(ctx, 0, 648, W, 72);
  for (const item of layout.toolbar) {
    const tool = TOOLS.find((t) => t.id === item.id);
    const r = item.rect;
    const selected = state.tool === item.id;
    roundRect(ctx, r.x, r.y, r.w, r.h, 9);
    ctx.fillStyle = selected ? '#ffb02e' : '#3d434d';
    ctx.fill();
    drawToolIcon(ctx, item.id, r.x + 22, r.y + r.h / 2, 30);
    ctx.fillStyle = selected ? '#2b2f36' : '#f4efe6';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(tool.name, r.x + 42, r.y + 20);
    ctx.fillStyle = selected ? '#5d4a2f' : '#9fb2c1';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`[${tool.key}]`, r.x + 42, r.y + 40);
  }
  const mat = MATERIALS[state.material];
  const m = layout.material;
  roundRect(ctx, m.x, m.y, m.w, m.h, 9);
  ctx.fillStyle = '#3d434d';
  ctx.fill();
  circle(ctx, m.x + 18, m.y + 20, 10);
  ctx.fillStyle = mat.color;
  ctx.fill();
  ctx.fillStyle = '#f4efe6';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(mat.name, m.x + 34, m.y + 20);
  ctx.fillStyle = '#9fb2c1';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('[C] change', m.x + 10, m.y + 42);
}

function drawHint(ctx, state) {
  const ms = state.modeState;
  if (!ms || state.screen !== 'playing') return;
  const hint = state.hintMessage || ms.hint;
  ctx.font = '14px system-ui, sans-serif';
  const w = ctx.measureText(hint).width + 24;
  ctx.fillStyle = 'rgba(43,47,54,0.72)';
  roundRect(ctx, 14, 64, w, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#f4efe6';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(hint, 24, 78);
}

function drawActionButton(ctx, layout) {
  const a = layout.action;
  if (!a) return;
  roundRect(ctx, a.x, a.y, a.w, a.h, 10);
  ctx.fillStyle = '#2fa98f';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(a.label, a.x + a.w / 2, a.y + a.h / 2 + 1);
}

function drawTitle(ctx, state, layout) {
  ctx.fillStyle = 'rgba(20,28,34,0.55)';
  rect(ctx, 0, HUD_H, W, PLAY.bottom - HUD_H);
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TUMBLEWORKS', W / 2, 138);
  ctx.fillStyle = '#f4efe6';
  ctx.font = '21px system-ui, sans-serif';
  ctx.fillText('A 2D physics sandbox — build it, break it, topple it, bridge it.', W / 2, 182);
  for (const card of layout.cards) {
    const mode = MODES.find((m) => m.id === card.mode);
    const r = card.rect;
    roundRect(ctx, r.x, r.y, r.w, r.h, 12);
    ctx.fillStyle = '#fdfbf6';
    ctx.fill();
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#2b2f36';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(mode.name, r.x + 20, r.y + 30);
    ctx.fillStyle = '#e2574c';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(mode.blurb, r.x + 20, r.y + 56);
    ctx.fillStyle = '#5d6b7a';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(mode.detail, r.x + 20, r.y + 80);
    const best = state.bestByMode ? state.bestByMode[mode.id] || 0 : 0;
    ctx.fillStyle = '#2fa98f';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(best > 0 ? `Best score: ${best}` : 'Not played yet — click to play', r.x + 20, r.y + 108);
  }
  ctx.fillStyle = '#f4efe6';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Mouse: build, drag & throw  ·  Keys 1–0: tools  ·  C: material  ·  G: flip gravity  ·  W: wind  ·  F: freeze  ·  L: slow motion  ·  P: pause', W / 2, 596);
  ctx.fillText('Click a mode card to play. Every part you place is simulated live.', W / 2, 620);
}

function drawOverlay(ctx, state, layout) {
  const won = state.screen === 'won';
  ctx.fillStyle = 'rgba(20,28,34,0.6)';
  rect(ctx, 0, HUD_H, W, PLAY.bottom - HUD_H);
  const ms = state.modeState;
  roundRect(ctx, 360, 210, 560, 290, 16);
  ctx.fillStyle = '#fdfbf6';
  ctx.fill();
  ctx.fillStyle = won ? '#2fa98f' : '#e2574c';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(won ? '★ YOU DID IT ★' : 'SO CLOSE', 640, 268);
  ctx.fillStyle = '#2b2f36';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(ms ? ms.message : '', 640, 314);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`Score: ${ms ? ms.score : 0}    Best: ${ms ? ms.best : 0}`, 640, 356);
  ctx.fillStyle = '#5d6b7a';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText(won ? 'A fine piece of engineering. Build it again, or try another mode.' : 'Rebuild, rethink, retry — the yard is still yours.', 640, 392);
  const ov = layout.overlay;
  for (const [key, label] of [['again', '↻ PLAY AGAIN'], ['menuBtn', 'MENU']]) {
    const b = ov[key];
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fillStyle = key === 'again' ? '#ffb02e' : '#3d434d';
    ctx.fill();
    ctx.fillStyle = key === 'again' ? '#2b2f36' : '#f4efe6';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(20,28,34,0.55)';
  rect(ctx, 0, HUD_H, W, PLAY.bottom - HUD_H);
  ctx.fillStyle = '#f4efe6';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('❚❚ PAUSED', W / 2, 320);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P or Space to keep playing.', W / 2, 366);
}

export function render(ctx, world, state, t) {
  const layout = layoutUI(state);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (world.shake > 0) {
    // A deterministic wobble from the render clock, not Math.random: the
    // staged ?shot= renders must come out pixel-identical every run.
    const jx = Math.sin(t * 127.1 + 11.3) * 0.5;
    const jy = Math.sin(t * 311.7 + 41.7) * 0.5;
    ctx.translate(jx * world.shake, jy * world.shake);
  }
  drawSky(ctx, t);
  drawStatics(ctx, world, state.modeState ? state.modeState.mode : 'free');
  drawConstraints(ctx, world);
  for (const b of world.bodies) {
    if (!b.dead) drawBody(ctx, b, t);
  }
  drawParticles(ctx, world);
  // Drag line and link preview.
  if (world.drag) {
    ctx.strokeStyle = 'rgba(43,47,54,0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(world.drag.body.x, world.drag.body.y);
    ctx.lineTo(world.drag.x, world.drag.y);
    ctx.stroke();
    ctx.setLineDash([]);
    circle(ctx, world.drag.body.x, world.drag.body.y, (world.drag.body.r || 30) + 6);
    ctx.strokeStyle = '#ffb02e';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  if (state.linkStart) {
    const sx = state.linkStart.body ? state.linkStart.body.x : state.linkStart.x;
    const sy = state.linkStart.body ? state.linkStart.body.y : state.linkStart.y;
    ctx.strokeStyle = '#2fa98f';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(state.mouse.x, state.mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  drawHud(ctx, state, layout);
  drawHint(ctx, state);
  drawActionButton(ctx, layout);
  drawToolbar(ctx, state, layout);

  if (state.screen === 'title') drawTitle(ctx, state, layout);
  else if (state.screen === 'won' || state.screen === 'lost') drawOverlay(ctx, state, layout);
  else if (state.screen === 'paused') drawPaused(ctx);

  return layout;
}

export { MATERIAL_ORDER };
