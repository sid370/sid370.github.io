import { poseFitsWorld } from './engine.mjs';

const decimal = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
const scalarPattern = new RegExp(`^(${decimal})(?:\\s*\\/\\s*(${decimal}))?$`);

// Only numeric literals and one numeric fraction are accepted; never code.
export function parseScalar(text) {
  if (typeof text !== 'string' || text.length > 40) return null;
  const match = scalarPattern.exec(text.trim());
  if (!match) return null;
  const numerator = Number(match[1]);
  const denominator = match[2] === undefined ? 1 : Number(match[2]);
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) return null;
  const result = numerator / denominator;
  return Number.isFinite(result) ? (result === 0 ? 0 : result) : null;
}

const numeric = value => typeof value === 'number' ? (Number.isFinite(value) ? value : null) : parseScalar(value);
const cleanZero = value => value === 0 ? 0 : value;

export function worldToCartesian(point, world) {
  return { x: cleanZero(point.x - world.width / 2), y: cleanZero(world.height / 2 - point.y) };
}

export function cartesianToWorld(point, world) {
  return { x: cleanZero(world.width / 2 + point.x), y: cleanZero(world.height / 2 - point.y) };
}

function clipLine(point, direction, world) {
  let min = -Infinity;
  let max = Infinity;
  for (const [axis, size] of [['x', world.width], ['y', world.height]]) {
    if (direction[axis] === 0) {
      if (point[axis] < 0 || point[axis] > size) return null;
      continue;
    }
    const first = -point[axis] / direction[axis];
    const last = (size - point[axis]) / direction[axis];
    min = Math.max(min, Math.min(first, last));
    max = Math.min(max, Math.max(first, last));
  }
  if (min > max || !Number.isFinite(min) || !Number.isFinite(max)) return null;
  const endpoint = distance => ({
    x: cleanZero(Math.max(0, Math.min(world.width, point.x + direction.x * distance))),
    y: cleanZero(Math.max(0, Math.min(world.height, point.y + direction.y * distance))),
  });
  const line = { a: endpoint(min), b: endpoint(max) };
  return [line.a.x, line.a.y, line.b.x, line.b.y].every(Number.isFinite) ? line : null;
}

const fail = (code, message) => ({ ok: false, code, message });

export function evaluateEquation(model, world) {
  if (!world || !Number.isFinite(world.width) || !Number.isFinite(world.height) || world.width <= 0 || world.height <= 0) {
    return fail('invalid-world', 'The grid size is invalid. Reload this puzzle.');
  }
  if (!model || typeof model !== 'object' || Array.isArray(model) || !['slope', 'vertical'].includes(model.kind)) {
    return fail('invalid-kind', 'Choose y = mx + c or a vertical line.');
  }
  const x = numeric(model.x);
  let y;
  let angle;
  let direction;
  if (model.kind === 'slope') {
    const m = numeric(model.m);
    const c = numeric(model.c);
    if (m === null || c === null || x === null) return fail('invalid-value', 'Enter m, c and x as numbers or fractions, like -1/2.');
    y = m * x + c;
    angle = cleanZero(-Math.atan(m) * 180 / Math.PI);
    const length = Math.hypot(1, m);
    direction = { x: 1 / length, y: -m / length };
  } else {
    y = numeric(model.y);
    if (x === null || y === null) return fail('invalid-value', 'Enter x and y as numbers or fractions, like -1/2.');
    angle = -90;
    direction = { x: 0, y: -1 };
  }
  if (!Number.isFinite(y)) return fail('non-finite', 'Those values are too large. Try smaller numbers.');
  const centre = { x: cleanZero(x), y: cleanZero(y) };
  const pose = { ...cartesianToWorld(centre, world), angle };
  if (!['x', 'y', 'angle'].every(key => Number.isFinite(pose[key]))) return fail('non-finite', 'Those values are too large. Try smaller numbers.');
  if (!poseFitsWorld(pose, world)) {
    return fail('out-of-bounds', model.kind === 'slope'
      ? 'Part of the paddle is outside the grid. Adjust x, c or m so the whole paddle fits.'
      : 'Part of the paddle is outside the grid. Move x or y closer to 0.');
  }
  const line = clipLine(pose, direction, world);
  if (!line) return fail('invalid-line', 'This line cannot be drawn on the grid. Try smaller values.');
  return { ok: true, pose, centre, line };
}
