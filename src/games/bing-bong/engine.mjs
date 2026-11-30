// Browser-independent physics. One tick is always 1/240 second.
export const DIFFICULTIES = Object.freeze({
  easy: Object.freeze({ label: 'Easy', world: Object.freeze({ width: 800, height: 480 }) }),
  medium: Object.freeze({ label: 'Medium', world: Object.freeze({ width: 1000, height: 640 }) }),
  hard: Object.freeze({ label: 'Hard', world: Object.freeze({ width: 1200, height: 800 }) }),
});
export const WORLD = DIFFICULTIES.easy.world;
export const TICK = 1 / 240;
export const BALL_RADIUS = 9;
export const BUMPER_LENGTH = 126;
export const BUMPER_RADIUS = 7;
export const SPEED = 350;
export const SPEED_LIMITS = Object.freeze({ min: 175, max: 700, step: 25 });
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const radians = degrees => degrees * Math.PI / 180;
const poses = new WeakMap();

function deepFreeze(value) {
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object' && !Object.isFrozen(child)) deepFreeze(child);
  }
  return Object.freeze(value);
}

export function normalizeSeed(value) {
  const seed = String(value ?? '').trim().toLowerCase();
  return /^[a-z0-9-]{1,32}$/.test(seed) ? seed : 'first-bounce';
}

export function normalizeDifficulty(value) {
  const difficulty = String(value ?? '').trim().toLowerCase();
  return Object.hasOwn(DIFFICULTIES, difficulty) ? difficulty : 'easy';
}

export function normalizeMode(value) {
  return typeof value === 'string' && value.trim().toLowerCase() === 'equation' ? 'equation' : 'angle';
}

function normalizeAngle(angle) {
  const normalized = ((angle + 90) % 180 + 180) % 180 - 90;
  return normalized === 0 ? 0 : normalized;
}

function randomFor(seed) {
  let value = 2166136261;
  for (const character of seed) value = Math.imul(value ^ character.charCodeAt(0), 16777619);
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function distanceToEdge(point, direction, margin, world) {
  const distances = [];
  if (direction.x > 1e-8) distances.push((world.width - margin - point.x) / direction.x);
  if (direction.x < -1e-8) distances.push((margin - point.x) / direction.x);
  if (direction.y > 1e-8) distances.push((world.height - margin - point.y) / direction.y);
  if (direction.y < -1e-8) distances.push((margin - point.y) / direction.y);
  return Math.min(...distances);
}

// Construct a legal reflection first, then place its launcher and target.
// A bounded calculation (no search loop) gives every seed a one-bounce solution.
export function createChallenge(value = 'first-bounce', difficultyValue = 'easy') {
  const seed = normalizeSeed(value);
  const difficulty = normalizeDifficulty(difficultyValue);
  const world = DIFFICULTIES[difficulty].world;
  const random = randomFor(`${seed}:${difficulty}`);
  const directions = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  const direction = directions[Math.floor(random() * directions.length)];
  const angle = (random() < .5 ? -1 : 1) * (20 + Math.floor(random() * 45));
  const x = Math.round(world.width * (.38 + random() * .24));
  const y = Math.round(world.height * (.36 + random() * .28));
  const theta = radians(angle);
  let normal = { x: -Math.sin(theta), y: Math.cos(theta) };
  if (normal.x * direction.x + normal.y * direction.y > 0) normal = { x: -normal.x, y: -normal.y };
  const contact = { x: x + normal.x * (BALL_RADIUS + BUMPER_RADIUS), y: y + normal.y * (BALL_RADIUS + BUMPER_RADIUS) };
  const outgoing = reflect(direction, normal);
  const backwards = { x: -direction.x, y: -direction.y };
  const maxIncoming = distanceToEdge(contact, backwards, 44, world);
  const incomingDistance = Math.min(maxIncoming, Math.max(125, maxIncoming * (.78 + random() * .17)));
  const maxOutgoing = distanceToEdge(contact, outgoing, 64, world);
  const outgoingDistance = Math.min(maxOutgoing, Math.max(105, maxOutgoing * (.65 + random() * .25)));
  const launcher = { x: contact.x - direction.x * incomingDistance, y: contact.y - direction.y * incomingDistance };
  const target = {
    x: contact.x + outgoing.x * outgoingDistance,
    y: contact.y + outgoing.y * outgoingDistance,
    radius: 26,
  };
  const guideDistance = distanceToEdge(launcher, direction, 28, world);
  return deepFreeze({
    seed, difficulty, world, launcher, direction, target,
    guide: {
      start: { x: launcher.x + direction.x * 30, y: launcher.y + direction.y * 30 },
      end: { x: launcher.x + direction.x * guideDistance, y: launcher.y + direction.y * guideDistance },
    },
    // Perpendicular to the incoming ray, this sends an untouched shot back.
    // The target is constructed off that return path, so rotation is necessary.
    initial: { x, y, angle: direction.x ? -90 : 0 },
    // Used by regression tests; never drawn as an aim-assist or predictive path.
    solution: { x, y, angle },
  });
}

export function createRound(seed, difficulty = 'easy', mode = 'angle') {
  const challenge = createChallenge(seed, difficulty);
  const pose = { ...challenge.initial };
  const bumper = Object.freeze(Object.defineProperties({}, Object.fromEntries(
    ['x', 'y', 'angle'].map(key => [key, { enumerable: true, get: () => pose[key] }]),
  )));
  const round = {
    challenge, mode: normalizeMode(mode), speed: SPEED, phase: 'ready', attempts: 0,
    ball: null, trace: [], previousTrace: [], bounces: 0, ticks: 0,
    closest: Infinity, reason: null, maxTicks: 0,
  };
  Object.defineProperty(round, 'bumper', { value: bumper, enumerable: true });
  poses.set(round, pose);
  return round;
}

export function rotateBumper(round, angle) {
  if (round.phase !== 'ready' || round.mode !== 'angle' || !Number.isFinite(angle) || !poses.has(round)) return false;
  const candidate = { ...poses.get(round), angle: normalizeAngle(angle) };
  if (!poseFitsChallenge(candidate, round.challenge)) return false;
  poses.get(round).angle = candidate.angle;
  return true;
}

export function moveBumperVertical(round, deltaY) {
  if (round.phase !== 'ready' || round.mode !== 'angle' || !Number.isFinite(deltaY) || !poses.has(round)) return false;
  const pose = poses.get(round);
  const reach = Math.abs(Math.sin(radians(pose.angle))) * BUMPER_LENGTH / 2;
  const margin = BALL_RADIUS + BUMPER_RADIUS;
  const y = clamp(pose.y + deltaY, margin + reach, round.challenge.world.height - margin - reach);
  if (y === pose.y) return false;
  const candidate = { ...pose, y };
  if (!poseFitsChallenge(candidate, round.challenge)) return false;
  pose.y = y;
  return true;
}

export function poseFitsWorld(pose, world) {
  if (!pose || !world || !['x', 'y', 'angle'].every(key => Number.isFinite(pose[key])) ||
      !Number.isFinite(world.width) || !Number.isFinite(world.height) || world.width <= 0 || world.height <= 0) return false;
  const margin = BALL_RADIUS + BUMPER_RADIUS;
  const epsilon = 1e-7;
  const { a, b } = bumperEnds({ ...pose, angle: normalizeAngle(pose.angle) });
  return [a, b].every(point => point.x >= margin - epsilon && point.x <= world.width - margin + epsilon &&
    point.y >= margin - epsilon && point.y <= world.height - margin + epsilon);
}

export function poseFitsChallenge(pose, challenge) {
  if (!challenge || !poseFitsWorld(pose, challenge.world)) return false;
  const { a, b } = bumperEnds({ ...pose, angle: normalizeAngle(pose.angle) });
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const clearsDisc = (point, radius) => {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(radius) || radius < 0) return false;
    const projection = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
    const distance = Math.hypot(point.x - (a.x + dx * projection), point.y - (a.y + dy * projection));
    return distance > radius + BUMPER_RADIUS + 1e-7;
  };
  return clearsDisc(challenge.launcher, BALL_RADIUS) && clearsDisc(challenge.target, challenge.target?.radius);
}

export function setEquationPose(round, next) {
  if (round.phase !== 'ready' || round.mode !== 'equation' || !poses.has(round) || !next ||
      !['x', 'y', 'angle'].every(key => Number.isFinite(next[key]))) return false;
  const candidate = { x: next.x, y: next.y, angle: normalizeAngle(next.angle) };
  if (!poseFitsChallenge(candidate, round.challenge)) return false;
  Object.assign(poses.get(round), candidate);
  return true;
}

export function setSpeed(round, value) {
  if (round.phase !== 'ready' || !Number.isFinite(value)) return false;
  round.speed = clamp(value, SPEED_LIMITS.min, SPEED_LIMITS.max);
  return true;
}

export function launch(round) {
  if (round.phase !== 'ready' || round.attempts >= 3) return false;
  round.attempts += 1;
  round.phase = 'flying';
  round.ball = { ...round.challenge.launcher, vx: round.speed * round.challenge.direction.x, vy: round.speed * round.challenge.direction.y };
  round.trace = [{ ...round.challenge.launcher }];
  round.ticks = 0;
  round.bounces = 0;
  round.closest = Infinity;
  round.reason = null;
  // With no walls and one convex paddle, the ball travels at most two world
  // diagonals before exiting. The margin also covers its radius and rounding.
  round.maxTicks = Math.ceil((2 * Math.hypot(round.challenge.world.width, round.challenge.world.height) / round.speed + 2) / TICK);
  return true;
}

// Another set of attempts at the same setup. The last trail remains a clue.
export function retry(round) {
  if (round.phase !== 'lost') return false;
  round.phase = 'ready';
  round.attempts = 0;
  round.ball = null;
  round.trace = [];
  round.bounces = 0;
  round.ticks = 0;
  round.closest = Infinity;
  round.reason = null;
  round.maxTicks = 0;
  return true;
}

export function reflect(velocity, normal) {
  const dot = velocity.x * normal.x + velocity.y * normal.y;
  return { x: velocity.x - 2 * dot * normal.x, y: velocity.y - 2 * dot * normal.y };
}

export function bumperEnds(bumper) {
  const dx = Math.cos(radians(bumper.angle)) * BUMPER_LENGTH / 2;
  const dy = Math.sin(radians(bumper.angle)) * BUMPER_LENGTH / 2;
  return { a: { x: bumper.x - dx, y: bumper.y - dy }, b: { x: bumper.x + dx, y: bumper.y + dy } };
}

function finish(round, won, reason) {
  round.phase = won ? 'won' : round.attempts >= 3 ? 'lost' : 'ready';
  round.reason = reason;
  round.trace.push({ x: round.ball.x, y: round.ball.y });
  round.previousTrace = round.trace.map(point => ({ ...point }));
}

export function tick(round) {
  if (round.phase !== 'flying') return false;
  const ball = round.ball;
  ball.x += ball.vx * TICK;
  ball.y += ball.vy * TICK;
  round.ticks += 1;
  const { a, b } = bumperEnds(round.bumper);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const projection = clamp(((ball.x - a.x) * dx + (ball.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
  const nearest = { x: a.x + dx * projection, y: a.y + dy * projection };
  const distance = Math.hypot(ball.x - nearest.x, ball.y - nearest.y);
  const contactRadius = BALL_RADIUS + BUMPER_RADIUS;
  if (distance < contactRadius && distance > 1e-8) {
    const normal = { x: (ball.x - nearest.x) / distance, y: (ball.y - nearest.y) / distance };
    if (ball.vx * normal.x + ball.vy * normal.y < 0) {
      const next = reflect({ x: ball.vx, y: ball.vy }, normal);
      ball.vx = next.x;
      ball.vy = next.y;
      ball.x = nearest.x + normal.x * (contactRadius + 0.05);
      ball.y = nearest.y + normal.y * (contactRadius + 0.05);
      round.bounces += 1;
      round.trace.push({ x: ball.x, y: ball.y });
    }
  }
  const targetDistance = Math.hypot(ball.x - round.challenge.target.x, ball.y - round.challenge.target.y);
  round.closest = Math.min(round.closest, targetDistance);
  if (round.ticks % 4 === 0) round.trace.push({ x: ball.x, y: ball.y });
  if (targetDistance <= round.challenge.target.radius - BALL_RADIUS / 3) {
    finish(round, true, 'target');
  } else if (ball.x < -BALL_RADIUS || ball.x > round.challenge.world.width + BALL_RADIUS || ball.y < -BALL_RADIUS || ball.y > round.challenge.world.height + BALL_RADIUS) {
    finish(round, false, round.bounces ? 'missed-target' : 'missed-bumper');
  } else if (round.ticks >= round.maxTicks) {
    finish(round, false, 'time-limit');
  }
  return true;
}

export function playToEnd(round) {
  while (round.phase === 'flying') tick(round);
  return round;
}
