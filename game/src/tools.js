// The build toolbar: what each tool spawns and how the player places it.
import { addBox, addCircle, addAnchorRope, addAnchorSpring, addRope, addSpring, bodyAt, removeBody, wake } from './engine.js';

export const TOOLS = [
  { id: 'grab', name: 'Grab', key: '1', hint: 'Drag & throw parts' },
  { id: 'ball', name: 'Ball', key: '2', hint: 'Bouncy rubber ball' },
  { id: 'box', name: 'Box', key: '3', hint: 'Wooden crate' },
  { id: 'plank', name: 'Plank', key: '4', hint: 'Long wood beam' },
  { id: 'wheel', name: 'Wheel', key: '5', hint: 'Metal wheel, rolls far' },
  { id: 'rope', name: 'Rope', key: '6', hint: 'Click two parts, or sky' },
  { id: 'spring', name: 'Spring', key: '7', hint: 'Click two parts, or sky' },
  { id: 'bomb', name: 'Bomb', key: '8', hint: 'Boom after a short fuse' },
  { id: 'pin', name: 'Pin', key: '9', hint: 'Nail a part in place' },
  { id: 'delete', name: 'Delete', key: '0', hint: 'Remove a part' },
];

export const MATERIAL_ORDER = ['wood', 'metal', 'rubber'];

export function spawnForTool(world, toolId, x, y, material) {
  switch (toolId) {
    case 'ball':
      return addCircle(world, x, y, 20, 'rubber');
    case 'box':
      return addBox(world, x, y, 46, 46, 0, material);
    case 'plank':
      return addBox(world, x, y, 200, 10, 0, 'wood');
    case 'wheel':
      return addCircle(world, x, y, 22, 'metal');
    case 'bomb': {
      const bomb = addCircle(world, x, y, 17, 'stone', { kind: 'bomb', fuse: 0.85, color: '#3a3630', label: 'bomb' });
      bomb.fuse = 0.85;
      return bomb;
    }
    default:
      return null;
  }
}

export function pickBody(world, x, y) {
  return bodyAt(world, x, y);
}

// A rope/spring link starts at one end and finishes at the second click.
// Returns a small status string for the HUD hint line.
export function linkStep(world, state, toolId, x, y) {
  const first = state.linkStart;
  if (!first) {
    const body = bodyAt(world, x, y);
    state.linkStart = { body, x, y };
    return body ? 'Link from this part — click a second part or the sky.' : 'Anchor set in the sky — click a part to link it.';
  }
  const secondBody = bodyAt(world, x, y);
  const a = first.body;
  const b = secondBody;
  if (a && b && a === b) {
    state.linkStart = null;
    return 'A part cannot link to itself.';
  }
  if (a && b) {
    if (toolId === 'rope') addRope(world, a, b);
    else addSpring(world, a, b);
  } else if (a && !b) {
    if (toolId === 'rope') addAnchorRope(world, a, x, y);
    else addAnchorSpring(world, a, x, y);
  } else if (!a && b) {
    if (toolId === 'rope') addAnchorRope(world, b, first.x, first.y);
    else addAnchorSpring(world, b, first.x, first.y);
  } else {
    state.linkStart = null;
    return 'Two sky points cannot link. Click a part first.';
  }
  state.linkStart = null;
  return toolId === 'rope' ? 'Rope tied.' : 'Spring attached.';
}

export function deleteAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (body) {
    removeBody(world, body);
    return 'Part removed.';
  }
  // No body under the cursor: cut the nearest rope or spring instead.
  let best = null;
  let bestD = 26;
  for (const c of world.constraints) {
    const ax = c.a ? c.a.x : c.anchor.x;
    const ay = c.a ? c.a.y : c.anchor.y;
    const bx = c.b ? c.b.x : c.anchor.x;
    const by = c.b ? c.b.y : c.anchor.y;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const d = Math.hypot(x - mx, y - my);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  if (best) {
    world.constraints = world.constraints.filter((c) => c !== best);
    return 'Link cut.';
  }
  return '';
}

export function pinAt(world, x, y) {
  const body = bodyAt(world, x, y);
  if (!body) return '';
  if (body.pinned) {
    body.pinned = false;
    body.invMass = 1 / body.mass;
    body.invInertia = 1 / body.inertia;
    wake(body);
    return 'Pin pulled — part is free.';
  }
  body.pinned = true;
  body.invMass = 0;
  body.invInertia = 0;
  body.vx = 0;
  body.vy = 0;
  body.av = 0;
  return 'Pinned in place.';
}
