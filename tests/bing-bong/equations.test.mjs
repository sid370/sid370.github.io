import test from 'node:test';
import assert from 'node:assert/strict';
import { DIFFICULTIES, advanceReady, BUMPER_LENGTH, BALL_RADIUS, BUMPER_RADIUS, createRound, normalizeMode, rotateBumper, setEquationPose, poseFitsWorld, poseFitsChallenge, setSpeed, launch, retry, playToEnd } from '../../src/games/bing-bong/engine.mjs';
import { parseScalar, evaluateEquation, worldToCartesian, cartesianToWorld } from '../../src/games/bing-bong/equations.mjs';

const world = DIFFICULTIES.easy.world;
const close = (actual, expected, epsilon = 1e-8) => assert(Math.abs(actual - expected) <= epsilon, `${actual} != ${expected}`);
const solutionModel = (challenge, offsetX = 0, angle = challenge.solution.angle) => {
  const centre = worldToCartesian(challenge.solution, challenge.world);
  const m = -Math.tan(angle * Math.PI / 180);
  return { kind: 'slope', m, c: centre.y - m * centre.x, x: centre.x + offsetX };
};

test('scalar input accepts signed decimals and simple numeric fractions only', () => {
  for (const [text, expected] of [['1', 1], ['-1/2', -.5], [' +.5 ', .5], ['1.', 1], [' 3 / -4 ', -.75], ['-1/-2', .5], ['1.5/.5', 3], ['-0', 0]]) {
    assert.equal(parseScalar(text), expected);
  }
  for (const text of ['', ' ', '.', '+', '1/0', '1/-0', '0/0', '1/2/3', '1e3', 'Infinity', 'NaN', '0x10', '1_000', '1+2', 'Math.sin(1)', '(1/2)', 'alert(1)', 'globalThis.polluted=1', '<script>', '9'.repeat(41), null, undefined, 42, {}, []]) {
    assert.equal(parseScalar(text), null, String(text));
  }
  assert(Number.isFinite(parseScalar('9'.repeat(40))));
  assert.equal(Object.hasOwn(globalThis, 'polluted'), false);
});

test('Cartesian origin is the board centre and positive y points upwards', () => {
  for (const { world: size } of Object.values(DIFFICULTIES)) {
    assert.deepEqual(worldToCartesian({ x: size.width / 2, y: size.height / 2 }, size), { x: 0, y: 0 });
    assert.deepEqual(cartesianToWorld({ x: 20, y: 30 }, size), { x: size.width / 2 + 20, y: size.height / 2 - 30 });
    for (const point of [{ x: 0, y: 0 }, { x: 123.25, y: 72.5 }, { x: size.width, y: size.height }]) {
      const actual = cartesianToWorld(worldToCartesian(point, size), size);
      close(actual.x, point.x); close(actual.y, point.y);
    }
  }
});

test('horizontal, positive-slope and fractional negative-slope equations map correctly', () => {
  const horizontal = evaluateEquation({ kind: 'slope', m: 0, c: 20, x: 10 }, world);
  assert.equal(horizontal.ok, true);
  assert.deepEqual(horizontal.centre, { x: 10, y: 20 });
  assert.deepEqual(horizontal.pose, { x: 410, y: 220, angle: 0 });
  assert.deepEqual(horizontal.line, { a: { x: 0, y: 220 }, b: { x: 800, y: 220 } });
  const positive = evaluateEquation({ kind: 'slope', m: '1', c: '0', x: '20' }, world);
  assert.equal(positive.ok, true);
  assert.deepEqual(positive.pose, { x: 420, y: 220, angle: -45 });
  close(positive.line.a.x, 160); close(positive.line.a.y, 480);
  close(positive.line.b.x, 640); close(positive.line.b.y, 0);
  const negative = evaluateEquation({ kind: 'slope', m: '-1/2', c: '10', x: '4' }, world);
  assert.equal(negative.ok, true);
  assert.deepEqual(negative.centre, { x: 4, y: 8 });
  close(negative.pose.angle, 26.56505117707799);
  for (const endpoint of Object.values(negative.line)) {
    const point = worldToCartesian(endpoint, world);
    close(point.y, -.5 * point.x + 10);
  }
});

test('vertical form uses x and y for its finite centre and clips top to bottom', () => {
  const vertical = evaluateEquation({ kind: 'vertical', x: 20, y: -10 }, world);
  assert.equal(vertical.ok, true);
  assert.deepEqual(vertical.pose, { x: 420, y: 250, angle: -90 });
  assert.deepEqual(vertical.centre, { x: 20, y: -10 });
  assert.deepEqual(vertical.line, { a: { x: 420, y: 480 }, b: { x: 420, y: 0 } });
});

test('finite paddle ends including clearance must fit, not just its centre', () => {
  const margin = BALL_RADIUS + BUMPER_RADIUS;
  const minCentreX = margin + BUMPER_LENGTH / 2;
  const exact = evaluateEquation({ kind: 'slope', m: 0, c: 0, x: minCentreX - world.width / 2 }, world);
  assert.equal(exact.ok, true);
  const outside = evaluateEquation({ kind: 'slope', m: 0, c: 0, x: minCentreX - world.width / 2 - .001 }, world);
  assert.equal(outside.ok, false);
  assert.equal(outside.code, 'out-of-bounds');
  assert(outside.message.includes('paddle'));
  assert.equal(evaluateEquation({ kind: 'vertical', x: 0, y: 161 }, world).ok, true);
  assert.equal(evaluateEquation({ kind: 'vertical', x: 0, y: 161.001 }, world).code, 'out-of-bounds');
  assert.equal(evaluateEquation({ kind: 'slope', m: 0, c: 0, x: -350 }, world).code, 'out-of-bounds');
});

test('extreme finite slopes clip safely, while overflow and malformed input fail clearly', () => {
  for (const m of [Number.MIN_VALUE, -Number.MIN_VALUE, 1e300, -1e300, Number.MAX_VALUE]) {
    const result = evaluateEquation({ kind: 'slope', m, c: 0, x: 0 }, world);
    assert.equal(result.ok, true, String(m));
    for (const point of Object.values(result.line)) {
      assert(Number.isFinite(point.x) && Number.isFinite(point.y));
      assert(point.x >= 0 && point.x <= world.width && point.y >= 0 && point.y <= world.height);
    }
  }
  assert.equal(evaluateEquation({ kind: 'slope', m: Number.MAX_VALUE, c: 0, x: 2 }, world).code, 'non-finite');
  for (const model of [null, [], {}, { kind: 'curve' }]) assert.equal(evaluateEquation(model, world).code, 'invalid-kind');
  for (const model of [{ kind: 'slope', m: 1, x: 0 }, { kind: 'slope', m: Infinity, c: 0, x: 0 }, { kind: 'vertical', x: 0 }, { kind: 'slope', m: false, c: 0, x: 0 }]) assert.equal(evaluateEquation(model, world).code, 'invalid-value');
  for (const size of [null, {}, { width: 0, height: 480 }, { width: Infinity, height: 480 }, { width: 800, height: -1 }]) assert.equal(evaluateEquation({ kind: 'slope', m: 0, c: 0, x: 0 }, size).code, 'invalid-world');
});

test('angle mode keeps x fixed; equation mode accepts only atomic validated pose updates', () => {
  assert.equal(normalizeMode(' EQUATION '), 'equation');
  for (const value of [undefined, null, '', 'unknown', '__proto__']) assert.equal(normalizeMode(value), 'angle');
  const fixed = createRound('mode');
  assert.equal(fixed.mode, 'angle');
  assert.equal(setEquationPose(fixed, fixed.challenge.solution), false);
  assert.equal(rotateBumper(fixed, 30), true);
  assert.equal(fixed.bumper.x, fixed.challenge.initial.x);
  const equation = createRound('mode', 'easy', 'equation');
  assert.equal(rotateBumper(equation, 30), false);
  const evaluated = evaluateEquation(solutionModel(equation.challenge, 8), equation.challenge.world);
  assert.equal(evaluated.ok, true);
  assert.equal(setEquationPose(equation, evaluated.pose), true);
  close(equation.bumper.x, equation.challenge.solution.x + 8);
  const snapshot = structuredClone(equation);
  for (const candidate of [null, {}, { ...evaluated.pose, y: undefined }, { ...evaluated.pose, angle: NaN }, { ...evaluated.pose, x: -1000 }]) {
    assert.equal(setEquationPose(equation, candidate), false);
    assert.deepEqual(equation, snapshot);
  }
  assert.throws(() => { equation.bumper.x += 1; }, TypeError);
  assert.throws(() => { equation.bumper.angle += 1; }, TypeError);
  assert.throws(() => { equation.challenge.initial.x += 1; }, TypeError);
  assert.throws(() => { equation.challenge.target.x += 1; }, TypeError);
  launch(equation);
  assert.equal(setEquationPose(equation, equation.challenge.solution), false);
});

test('a paddle overlapping the launcher or target is rejected without changing state', () => {
  const round = createRound('overlap', 'hard', 'equation');
  const snapshot = structuredClone(round);
  for (const disc of [round.challenge.launcher, round.challenge.target]) {
    const dx = round.challenge.world.width / 2 - disc.x;
    const dy = round.challenge.world.height / 2 - disc.y;
    const length = Math.hypot(dx, dy);
    const pose = { x: disc.x + dx / length * BUMPER_LENGTH / 2, y: disc.y + dy / length * BUMPER_LENGTH / 2, angle: Math.atan2(dy, dx) * 180 / Math.PI };
    assert.equal(poseFitsWorld(pose, round.challenge.world), true, 'this rejection is overlap, not a bounds failure');
    assert.equal(poseFitsChallenge(pose, round.challenge), false);
    assert.equal(setEquationPose(round, pose), false);
    assert.deepEqual(round, snapshot);
  }
});

test('Easy equation solutions work with moved paddle centres at every speed', () => {
  for (const level of ['easy']) for (let i = 0; i < 120; i++) for (const speed of [175, 350, 700]) {
    const round = createRound(`equation-${i}`, level, 'equation');
    const originalChallenge = structuredClone(round.challenge);
    const result = evaluateEquation(solutionModel(round.challenge, 8), round.challenge.world);
    assert.equal(result.ok, true, `${level}, seed ${i}`);
    assert.equal(setEquationPose(round, result.pose), true, `${level}, seed ${i}`);
    close(round.bumper.x, round.challenge.initial.x + 8);
    setSpeed(round, speed); launch(round); playToEnd(round);
    assert.equal(round.phase, 'won', `${level}, seed ${i}, speed ${speed}`);
    assert.equal(round.bounces, 1);
    assert.deepEqual(round.challenge, originalChallenge);
  }
});

test('equation retry preserves moved pose, speed and trace; reset restores defaults', () => {
  for (const level of Object.keys(DIFFICULTIES)) {
    const round = createRound('eq-retry', level, 'equation');
    const initial = round.challenge.initial;
    const pose = { ...initial, x: initial.x + (initial.angle === 0 ? 8 : 0), y: initial.y + (initial.angle === -90 ? 8 : 0) };
    assert.equal(setEquationPose(round, pose), true);
    setSpeed(round, 225);
    for (let i = 0; i < 3; i++) { launch(round); playToEnd(round); }
    assert.equal(round.phase, 'lost');
    const trail = structuredClone(round.previousTrace);
    assert.equal(setEquationPose(round, initial), false);
    assert.equal(retry(round), true);
    assert.deepEqual(round.bumper, pose);
    assert.equal(round.speed, 225);
    assert.deepEqual(round.previousTrace, trail);
    const solved = solveEquation(round.challenge.seed, level, round.speed);
    setEquationPose(round, solved.pose); launch(round); playToEnd(round);
    assert.equal(round.phase, 'won');
    const reset = createRound(round.challenge.seed, level, 'equation');
    assert.deepEqual(reset.bumper, initial);
    assert.equal(reset.speed, 350);
    assert.equal(reset.mode, 'equation');
    assert.equal(reset.attempts, 0);
  }
});

// Search is confined to tests; it establishes reachability at multiple phases.
function solveEquation(seed, level, speed, readyTime = 0) {
  const offsets = level === 'easy' ? [0] : Array.from({ length: 121 }, (_, i) => (i - 60) / 2);
  for (const offset of offsets) {
    const round = createRound(seed, level, 'equation');
    const result = evaluateEquation(solutionModel(round.challenge, 8, round.challenge.solution.angle + offset), round.challenge.world);
    if (!result.ok || !setEquationPose(round, result.pose)) continue;
    advanceReady(round, readyTime);
    setSpeed(round, speed); launch(round); playToEnd(round);
    if (round.phase === 'won') return { round, pose: result.pose };
  }
  assert.fail(`No equation interception: ${seed}, ${level}, ${speed}, time ${readyTime}`);
}

test('moving targets remain reachable with a moved equation paddle at multiple times and speeds', () => {
  for (const level of ['medium', 'hard']) for (let i = 0; i < 12; i++) {
    for (const start of [0, 1.5, 3.25]) for (const speed of [175, 350, 700]) {
      const { round } = solveEquation(`equation-moving-${i}`, level, speed, start);
      assert.equal(round.phase, 'won');
      assert.equal(round.bounces, 1);
      assert.equal(round.bumper.x, round.challenge.initial.x + 8);
    }
  }
});

test('equation placement reserves the whole moving target path, not only its current position', () => {
  const round = createRound('envelope', 'medium', 'equation');
  const { target, targetMotion: motion } = round.challenge;
  const endpoint = { x: target.x + motion.axis.x * motion.amplitude, y: target.y + motion.axis.y * motion.amplitude };
  const pose = { ...endpoint, angle: Math.atan2(motion.axis.y, motion.axis.x) * 180 / Math.PI + 90 };
  assert.equal(poseFitsWorld(pose, round.challenge.world), true);
  assert.equal(poseFitsChallenge(pose, { ...round.challenge, targetMotion: undefined }), true, 'base target alone is clear');
  assert.equal(poseFitsChallenge(pose, round.challenge), false);
  const snapshot = structuredClone(round);
  assert.equal(setEquationPose(round, pose), false);
  assert.deepEqual(round, snapshot);
});
