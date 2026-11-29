// Tumbleworks physics: a small hand-built 2D rigid-body engine. Circles and
// rotated boxes, gravity, restitution, friction, rope and spring constraints,
// bombs, particles, and a simple sleep system that keeps stacks standing.
import { mulberry32 } from './rng.js';

export const MATERIALS = {
  wood: { density: 0.0016, rest: 0.22, fric: 0.6, color: '#c98f4e', dark: '#9c6a30', light: '#e8b877', name: 'Wood' },
  metal: { density: 0.0042, rest: 0.12, fric: 0.32, color: '#9fb2c1', dark: '#6e8394', light: '#cfdde8', name: 'Metal' },
  rubber: { density: 0.0012, rest: 0.82, fric: 0.9, color: '#e2574c', dark: '#b23a31', light: '#f28a80', name: 'Rubber' },
  stone: { density: 0.0032, rest: 0.05, fric: 0.7, color: '#8d8578', dark: '#655e52', light: '#b3aa99', name: 'Stone' },
};

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

let nextId = 1;

export function createWorld() {
  return {
    bodies: [],
    constraints: [],
    particles: [],
    statics: [],
    gravity: 900,
    wind: 0,
    windTime: 0,
    time: 0,
    shake: 0,
    rng: mulberry32(20261129),
    drag: null,
    onImpact: null,
    onExplode: null,
  };
}

function finishBody(world, body) {
  body.id = nextId++;
  body.sleepTime = 0;
  body.sleeping = false;
  body.dead = false;
  world.bodies.push(body);
  return body;
}

export function addCircle(world, x, y, r, matName, opts = {}) {
  const mat = MATERIALS[matName] || MATERIALS.wood;
  const area = Math.PI * r * r;
  const mass = area * mat.density;
  return finishBody(world, {
    shape: 'circle',
    kind: opts.kind || 'part',
    x, y, vx: opts.vx || 0, vy: opts.vy || 0,
    angle: opts.angle || 0, av: opts.av || 0,
    r, mass, invMass: 1 / mass,
    inertia: 0.5 * mass * r * r, invInertia: 1 / (0.5 * mass * r * r),
    rest: mat.rest, fric: mat.fric, mat: matName,
    color: opts.color || mat.color, dark: mat.dark, light: mat.light,
    fuse: opts.fuse ?? null,
    label: opts.label || '',
  });
}

export function addBox(world, x, y, w, h, angle, matName, opts = {}) {
  const mat = MATERIALS[matName] || MATERIALS.wood;
  const mass = w * h * mat.density;
  const inertia = (mass * (w * w + h * h)) / 12;
  return finishBody(world, {
    shape: 'box',
    kind: opts.kind || 'part',
    x, y, vx: opts.vx || 0, vy: opts.vy || 0,
    angle: angle || 0, av: opts.av || 0,
    w, h, mass, invMass: 1 / mass,
    inertia, invInertia: 1 / inertia,
    rest: mat.rest, fric: mat.fric, mat: matName,
    color: opts.color || mat.color, dark: mat.dark, light: mat.light,
    fuse: opts.fuse ?? null,
    label: opts.label || '',
  });
}

export function addStaticBox(world, x, y, w, h, angle = 0) {
  const b = {
    shape: 'box', kind: 'static', x, y, vx: 0, vy: 0, angle, av: 0,
    w, h, mass: Infinity, invMass: 0, inertia: Infinity, invInertia: 0,
    rest: 0.2, fric: 0.6, mat: 'stone',
    color: '#7a6a53', dark: '#5d5040', light: '#9a8a72',
    id: nextId++, sleepTime: 0, sleeping: false, dead: false, fuse: null, label: '',
  };
  world.statics.push(b);
  return b;
}

export function addRope(world, a, b, restLength) {
  const con = { type: 'rope', a, b, rest: restLength ?? distance(a, b), anchor: null };
  world.constraints.push(con);
  return con;
}

export function addSpring(world, a, b, restLength) {
  const con = { type: 'spring', a, b, rest: restLength ?? distance(a, b), anchor: null };
  world.constraints.push(con);
  return con;
}

export function addAnchorRope(world, body, ax, ay) {
  const con = { type: 'rope', a: body, b: null, rest: Math.hypot(body.x - ax, body.y - ay), anchor: { x: ax, y: ay } };
  world.constraints.push(con);
  return con;
}

export function addAnchorSpring(world, body, ax, ay) {
  const con = { type: 'spring', a: body, b: null, rest: Math.hypot(body.x - ax, body.y - ay), anchor: { x: ax, y: ay } };
  world.constraints.push(con);
  return con;
}

/**
 * A revolute axle: the wheel's centre stays at a fixed offset (ox, oy) from
 * the chassis centre, in the chassis's own frame, while the wheel spins
 * freely. A rope cannot do this: it only limits distance, so it drags the
 * wheels together under the chassis and lets the cart pitch up.
 */
export function addAxle(world, chassis, wheel, ox, oy) {
  const con = { type: 'axle', a: chassis, b: wheel, ox, oy };
  world.constraints.push(con);
  return con;
}

function distance(a, b) {
  const ax = a ? a.x : 0;
  const ay = a ? a.y : 0;
  const bx = b ? b.x : 0;
  const by = b ? b.y : 0;
  return Math.hypot(bx - ax, by - ay);
}

export function wake(body) {
  body.sleeping = false;
  body.sleepTime = 0;
}

export function removeBody(world, body) {
  body.dead = true;
  world.constraints = world.constraints.filter((c) => c.a !== body && c.b !== body);
  if (world.drag && world.drag.body === body) world.drag = null;
}

export function spawnParticles(world, x, y, n, color, speed, life = 0.7) {
  for (let i = 0; i < n; i++) {
    const a = world.rng() * Math.PI * 2;
    const s = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.25,
      life: life * (0.5 + world.rng() * 0.5), maxLife: life,
      color, size: 2 + world.rng() * 4,
    });
  }
}

export function explode(world, bomb) {
  const R = 280;
  const power = 1050;
  for (const b of world.bodies) {
    if (b === bomb || b.dead) continue;
    const dx = b.x - bomb.x;
    const dy = b.y - bomb.y;
    const d = Math.hypot(dx, dy);
    if (d > R + (b.shape === 'circle' ? b.r : Math.max(b.w, b.h) / 2)) continue;
    const fall = Math.max(0.15, 1 - d / R);
    const nx = d > 0.01 ? dx / d : 0;
    const ny = d > 0.01 ? dy / d : -1;
    wake(b);
    b.vx += nx * power * fall * b.invMass * 0.55;
    b.vy += ny * power * fall * b.invMass * 0.55 - 160 * fall;
    b.av += (world.rng() - 0.5) * 6 * fall;
  }
  spawnParticles(world, bomb.x, bomb.y, 42, '#ff9a3d', 420, 0.9);
  spawnParticles(world, bomb.x, bomb.y, 26, '#5b5348', 260, 1.2);
  spawnParticles(world, bomb.x, bomb.y, 18, '#ffe08a', 520, 0.5);
  world.shake = 14;
  removeBody(world, bomb);
  if (world.onExplode) world.onExplode(bomb.x, bomb.y);
}

// ---------------------------------------------------------------- collisions

function boxCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.w / 2;
  const hh = b.h / 2;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function projectOnto(points, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    const d = p.x * ax + p.y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rs = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rs * rs || d2 < 1e-9) return null;
  const d = Math.sqrt(d2);
  return { a, b, nx: dx / d, ny: dy / d, pen: rs - d, px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const dx = circle.x - box.x;
  const dy = circle.y - box.y;
  const lx = dx * c - dy * s;
  const ly = dx * s + dy * c;
  const qx = clamp(lx, -box.w / 2, box.w / 2);
  const qy = clamp(ly, -box.h / 2, box.h / 2);
  const ddx = lx - qx;
  const ddy = ly - qy;
  const d2 = ddx * ddx + ddy * ddy;
  const cw = Math.cos(box.angle);
  const sw = Math.sin(box.angle);
  if (d2 >= circle.r * circle.r) return null;
  if (d2 > 1e-9) {
    const d = Math.sqrt(d2);
    // Closest point on the box, in world space.
    const px = box.x + qx * cw - qy * sw;
    const py = box.y + qx * sw + qy * cw;
    // Normal points from the circle toward the box.
    return { a: circle, b: box, nx: (px - circle.x) / d, ny: (py - circle.y) / d, pen: circle.r - d, px, py };
  }
  // Circle centre is inside the box: push it out along the shallowest axis.
  const ox = box.w / 2 - Math.abs(lx);
  const oy = box.h / 2 - Math.abs(ly);
  let lnx;
  let lny;
  let pen;
  if (ox < oy) {
    lnx = lx >= 0 ? -1 : 1;
    lny = 0;
    pen = ox + circle.r;
  } else {
    lnx = 0;
    lny = ly >= 0 ? -1 : 1;
    pen = oy + circle.r;
  }
  return {
    a: circle, b: box,
    nx: lnx * cw - lny * sw, ny: lnx * sw + lny * cw,
    pen, px: circle.x, py: circle.y,
  };
}

function collideBoxBox(a, b) {
  const ca = boxCorners(a);
  const cb = boxCorners(b);
  const axes = [];
  for (const ang of [a.angle, a.angle + Math.PI / 2, b.angle, b.angle + Math.PI / 2]) {
    axes.push({ x: Math.cos(ang), y: Math.sin(ang) });
  }
  let minPen = Infinity;
  let minAxis = null;
  for (const ax of axes) {
    const pa = projectOnto(ca, ax.x, ax.y);
    const pb = projectOnto(cb, ax.x, ax.y);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return [];
    if (overlap < minPen) {
      minPen = overlap;
      minAxis = ax;
    }
  }
  let nx = minAxis.x;
  let ny = minAxis.y;
  if ((b.x - a.x) * nx + (b.y - a.y) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  // The contact manifold: every corner of either box that sits at the
  // deepest penetration along the axis (within half a pixel), then the two
  // of them furthest apart along the face. A flat stack then gets a contact
  // at both of its bottom corners — symmetric, so no phantom torque — where
  // picking one corner per box would pair diagonally opposite corners and
  // spin every stack apart.
  const deepest = (corners, sign) => {
    let best = -Infinity;
    for (const p of corners) {
      const d = (p.x * nx + p.y * ny) * sign;
      if (d > best) best = d;
    }
    return corners.filter((p) => (p.x * nx + p.y * ny) * sign >= best - 0.5);
  };
  const candidates = [...deepest(ca, 1), ...deepest(cb, -1)];
  const tx = -ny;
  const ty = nx;
  // Clamp every candidate into the overlap of the two boxes along the face:
  // a wide static body (the ground spans the whole yard) has corners far
  // from the contact, and an impulse applied there would spin the other
  // body around a 600 px lever arm.
  const interval = (corners) => {
    let mn = Infinity;
    let mx = -Infinity;
    for (const p of corners) {
      const d = p.x * tx + p.y * ty;
      if (d < mn) mn = d;
      if (d > mx) mx = d;
    }
    return [mn, mx];
  };
  const [a0, a1] = interval(ca);
  const [b0, b1] = interval(cb);
  const lo = Math.max(a0, b0);
  const hi = Math.min(a1, b1);
  const clamped = candidates.map((p) => {
    const d = p.x * tx + p.y * ty;
    const c = d < lo ? lo : d > hi ? hi : d;
    const shift = c - d;
    return { x: p.x + tx * shift, y: p.y + ty * shift };
  });
  const along = (p) => p.x * tx + p.y * ty;
  let p1 = clamped[0];
  let p2 = clamped[0];
  for (const p of clamped) {
    if (along(p) < along(p1)) p1 = p;
    if (along(p) > along(p2)) p2 = p;
  }
  const contacts = [{ a, b, nx, ny, pen: minPen, px: p1.x, py: p1.y }];
  if (Math.hypot(p2.x - p1.x, p2.y - p1.y) > 2) {
    contacts.push({ a, b, nx, ny, pen: minPen, px: p2.x, py: p2.y });
  }
  return contacts;
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const c = collideCircleCircle(a, b);
    return c ? [c] : [];
  }
  if (a.shape === 'circle' && b.shape === 'box') {
    const c = collideCircleBox(a, b);
    return c ? [c] : [];
  }
  if (a.shape === 'box' && b.shape === 'circle') {
    const c = collideCircleBox(b, a);
    if (!c) return [];
    // Swap so a stays the box and the normal still points from a to b.
    return [{ a, b, nx: -c.nx, ny: -c.ny, pen: c.pen, px: c.px, py: c.py }];
  }
  return collideBoxBox(a, b);
}

function applyImpulse(body, ix, iy, rx, ry) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  body.av += body.invInertia * (rx * iy - ry * ix);
}

function resolvePair(pair, h) {
  const { a, b, contacts } = pair;
  const n = contacts.length;
  // Current normal velocities and the separation speed each contact wants.
  const vn = [];
  const sep = [];
  for (const c of contacts) {
    const rax = c.px - a.x;
    const ray = c.py - a.y;
    const rbx = c.px - b.x;
    const rby = c.py - b.y;
    const vax = a.vx - a.av * ray;
    const vay = a.vy + a.av * rax;
    const vbx = b.vx - b.av * rby;
    const vby = b.vy + b.av * rbx;
    const v = (vbx - vax) * c.nx + (vby - vay) * c.ny;
    vn.push(v);
    // Separate a penetrating pair at a gentle speed (Baumgarte bias), and
    // bounce a hard hit (restitution only above a real impact speed).
    let s = 0;
    if (c.pen > 0.5) s = Math.max(s, (0.2 * (c.pen - 0.5)) / h);
    if (v < -60) s = Math.max(s, -Math.min(a.rest, b.rest) * v);
    sep.push(s);
    c._rax = rax;
    c._ray = ray;
    c._rbx = rbx;
    c._rby = rby;
  }
  // The effective-mass matrix K (n x n): how an impulse at contact j moves
  // contact i. A face pair is solved as one coupled system, so its two
  // corner impulses share the load instead of fighting through rotation.
  const K = [];
  for (let i = 0; i < n; i++) {
    K.push([]);
    for (let j = 0; j < n; j++) {
      const ci = contacts[i];
      const cj = contacts[j];
      const rnAi = ci._rax * ci.ny - ci._ray * ci.nx;
      const rnAj = cj._rax * cj.ny - cj._ray * cj.nx;
      const rnBi = ci._rbx * ci.ny - ci._rby * ci.nx;
      const rnBj = cj._rbx * cj.ny - cj._rby * cj.nx;
      K[i][j] = a.invMass + b.invMass + rnAi * rnAj * a.invInertia + rnBi * rnBj * b.invInertia;
    }
  }
  // Solve K lambda = sep - vn, lambda >= 0 (impulses only push).
  let lambda = [0, 0];
  if (n === 1) {
    lambda[0] = Math.max(0, (sep[0] - vn[0]) / K[0][0]);
  } else {
    const det = K[0][0] * K[1][1] - K[0][1] * K[1][0];
    const rhs0 = sep[0] - vn[0];
    const rhs1 = sep[1] - vn[1];
    let l0 = 0;
    let l1 = 0;
    if (Math.abs(det) > 1e-9) {
      l0 = (rhs0 * K[1][1] - rhs1 * K[0][1]) / det;
      l1 = (K[0][0] * rhs1 - K[1][0] * rhs0) / det;
    }
    if (l0 < 0) {
      l0 = 0;
      l1 = Math.max(0, rhs1 / K[1][1]);
    }
    if (l1 < 0) {
      l1 = 0;
      l0 = Math.max(0, rhs0 / K[0][0]);
    }
    lambda = [l0, l1];
  }
  let impact = 0;
  for (let i = 0; i < n; i++) {
    const c = contacts[i];
    const lam = lambda[i];
    c._jn = lam;
    if (lam === 0) continue;
    applyImpulse(a, -lam * c.nx, -lam * c.ny, c._rax, c._ray);
    applyImpulse(b, lam * c.nx, lam * c.ny, c._rbx, c._rby);
    if (vn[i] < -140) {
      impact = Math.max(impact, -vn[i]);
      if (a.sleeping) wake(a);
      if (b.sleeping) wake(b);
    }
  }
  // Friction per contact, clamped by that contact's own normal impulse.
  for (let i = 0; i < n; i++) {
    const c = contacts[i];
    const tx = -c.ny;
    const ty = c.nx;
    const vax = a.vx - a.av * c._ray;
    const vay = a.vy + a.av * c._rax;
    const vbx = b.vx - b.av * c._rby;
    const vby = b.vy + b.av * c._rbx;
    const vt = (vbx - vax) * tx + (vby - vay) * ty;
    const mu = Math.sqrt(a.fric * b.fric);
    const rtA = c._rax * ty - c._ray * tx;
    const rtB = c._rbx * ty - c._rby * tx;
    const kt = a.invMass + b.invMass + rtA * rtA * a.invInertia + rtB * rtB * b.invInertia;
    if (kt <= 0) continue;
    let jt = -vt / kt;
    jt = clamp(jt, -mu * Math.abs(c._jn), mu * Math.abs(c._jn));
    applyImpulse(a, -jt * tx, -jt * ty, c._rax, c._ray);
    applyImpulse(b, jt * tx, jt * ty, c._rbx, c._rby);
  }
  return impact;
}

function solveConstraint(world, con, h) {
  if (con.type === 'axle') {
    // Velocity-level revolute joint: the wheel's centre must track its
    // offset from the chassis centre. A positional correction cannot do
    // this — it drags the wheel through the floor, because the ground
    // contact can only push back with a velocity impulse. So solve the
    // 2x2 effective-mass system for the joint impulse, with a Baumgarte
    // bias that pulls the positional error closed over time.
    const a = con.a;
    const b = con.b;
    const c = Math.cos(a.angle);
    const s = Math.sin(a.angle);
    const rx = con.ox * c - con.oy * s;
    const ry = con.ox * s + con.oy * c;
    const ex = b.x - (a.x + rx);
    const ey = b.y - (a.y + ry);
    // Velocity of the anchor point on the chassis: v + ω × r.
    const vax = a.vx - a.av * ry;
    const vay = a.vy + a.av * rx;
    const rvx = b.vx - vax;
    const rvy = b.vy - vay;
    const tvx = -0.2 * ex / h;
    const tvy = -0.2 * ey / h;
    const im = a.invMass + b.invMass;
    const kxx = im + a.invInertia * ry * ry;
    const kyy = im + a.invInertia * rx * rx;
    const kxy = -a.invInertia * rx * ry;
    const rhsx = tvx - rvx;
    const rhsy = tvy - rvy;
    const det = kxx * kyy - kxy * kxy;
    if (Math.abs(det) < 1e-12) return;
    const lx = (kyy * rhsx - kxy * rhsy) / det;
    const ly = (-kxy * rhsx + kxx * rhsy) / det;
    b.vx += lx * b.invMass;
    b.vy += ly * b.invMass;
    a.vx -= lx * a.invMass;
    a.vy -= ly * a.invMass;
    a.av -= a.invInertia * (rx * ly - ry * lx);
    return;
  }
  const ax = con.a ? con.a.x : con.anchor.x;
  const ay = con.a ? con.a.y : con.anchor.y;
  const bx = con.b ? con.b.x : con.anchor.x;
  const by = con.b ? con.b.y : con.anchor.y;
  let dx = bx - ax;
  let dy = by - ay;
  const d = Math.hypot(dx, dy);
  if (d < 0.0001) return;
  dx /= d;
  dy /= d;
  const diff = d - con.rest;
  if (con.type === 'rope' && diff <= 0) return;
  const k = con.type === 'rope' ? 0.85 : 0.3;
  const wa = con.a ? con.a.invMass : 0;
  const wb = con.b ? con.b.invMass : 0;
  const wsum = wa + wb;
  if (wsum === 0) return;
  const corr = diff * k;
  if (con.a) {
    con.a.x += dx * corr * (wa / wsum);
    con.a.y += dy * corr * (wa / wsum);
    if (con.a.sleeping && Math.abs(diff) > 2) wake(con.a);
  }
  if (con.b) {
    con.b.x -= dx * corr * (wb / wsum);
    con.b.y -= dy * corr * (wb / wsum);
    if (con.b.sleeping && Math.abs(diff) > 2) wake(con.b);
  }
}

// ---------------------------------------------------------------- stepping

export function stepWorld(world, dt) {
  const sub = 2;
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    world.time += h;
    const g = world.gravity;
    const wind = world.windTime > 0 ? world.wind : 0;
    if (world.windTime > 0) world.windTime -= h;

    for (const b of world.bodies) {
      if (b.dead || b.sleeping || b.pinned) continue;
      b.vy += g * h;
      b.vx += wind * h;
      b.vx *= 0.999;
      b.vy *= 0.9995;
      b.av *= 0.995;
    }

    // Mouse drag: a soft spring pulling the grabbed body toward the cursor.
    if (world.drag) {
      const d = world.drag;
      const b = d.body;
      if (!b.dead && !b.pinned) {
        wake(b);
        const dx = d.x - b.x;
        const dy = d.y - b.y;
        b.vx += (dx * 26 - b.vx * 6) * h;
        b.vy += (dy * 26 - b.vy * 6) * h;
      }
    }

    for (const b of world.bodies) {
      if (b.dead || b.sleeping || b.pinned) continue;
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.angle += b.av * h;
    }

    for (let i = 0; i < 2; i++) {
      for (const con of world.constraints) solveConstraint(world, con, h);
    }

    // Collisions, grouped per pair: dynamic vs dynamic, and dynamic vs
    // static. Static pairs go first so the ground supports the stack before
    // the pairs above it lean on it.
    const bodyPairs = [];
    const staticPairs = [];
    const dyn = world.bodies.filter((b) => !b.dead);
    for (let i = 0; i < dyn.length; i++) {
      for (let j = i + 1; j < dyn.length; j++) {
        const cs = collide(dyn[i], dyn[j]);
        if (cs.length > 0) bodyPairs.push({ a: dyn[i], b: dyn[j], contacts: cs });
      }
      for (const st of world.statics) {
        const cs = collide(dyn[i], st);
        if (cs.length > 0) staticPairs.push({ a: dyn[i], b: st, contacts: cs });
      }
    }
    const pairs = [...staticPairs, ...bodyPairs];
    let hardest = 0;
    let hardestAt = null;
    for (let iter = 0; iter < 8; iter++) {
      const list = iter % 2 === 0 ? pairs : [...pairs].reverse();
      for (const pair of list) {
        const impact = resolvePair(pair, h);
        if (iter === 0 && impact > hardest) {
          hardest = impact;
          hardestAt = pair.contacts[0];
        }
      }
    }
    if (hardest > 160 && world.onImpact && hardestAt) {
      world.onImpact(hardest, hardestAt.px, hardestAt.py);
    }

    // Sleep: bodies that barely move for a while go to sleep.
    for (const b of dyn) {
      if (b.sleeping) continue;
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 9 && Math.abs(b.av) < 0.12) {
        b.sleepTime += h;
        if (b.sleepTime > 0.6) {
          b.sleeping = true;
          b.vx = 0;
          b.vy = 0;
          b.av = 0;
        }
      } else {
        b.sleepTime = 0;
      }
    }

    // Bomb fuses.
    const booms = [];
    for (const b of dyn) {
      if (b.kind === 'bomb' && b.fuse !== null) {
        b.fuse -= h;
        if (b.fuse <= 0) booms.push(b);
      }
    }
    for (const b of booms) explode(world, b);
    world.bodies = world.bodies.filter((b) => !b.dead);
  }

  // Particles.
  for (const p of world.particles) {
    p.life -= dt;
    p.vy += 500 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  if (world.shake > 0) world.shake = Math.max(0, world.shake - dt * 30);
}

export function bodyAt(world, x, y) {
  for (let i = world.bodies.length - 1; i >= 0; i--) {
    const b = world.bodies[i];
    if (b.dead) continue;
    if (b.shape === 'circle') {
      if (Math.hypot(x - b.x, y - b.y) <= b.r + 4) return b;
    } else {
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const dx = x - b.x;
      const dy = y - b.y;
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (Math.abs(lx) <= b.w / 2 + 4 && Math.abs(ly) <= b.h / 2 + 4) return b;
    }
  }
  return null;
}
