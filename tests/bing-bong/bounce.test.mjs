import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../../src/games/bing-bong/engine.mjs';
const { DIFFICULTIES, SPEED_LIMITS, SPEED, TICK, BUMPER_LENGTH, BALL_RADIUS, BUMPER_RADIUS, createChallenge, createRound, normalizeSeed, normalizeDifficulty, rotateBumper, moveBumperVertical, poseFitsChallenge, setSpeed, launch, retry, tick, playToEnd, reflect } = engine;
const levels = Object.keys(DIFFICULTIES);
const speeds = [175, 350, 700];

function solve(seed, difficulty, speed) {
  const round = createRound(seed, difficulty);
  rotateBumper(round, round.challenge.solution.angle);
  setSpeed(round, speed);
  launch(round);
  return playToEnd(round);
}

test('each difficulty has a larger world with the same paddle and target size', () => {
  assert.deepEqual(levels.map(level => DIFFICULTIES[level].world), [
    { width: 800, height: 480 }, { width: 1000, height: 640 }, { width: 1200, height: 800 },
  ]);
  assert.equal(BUMPER_LENGTH, 126);
  for (const level of levels) assert.equal(createChallenge('same-size', level).target.radius, 26);
});

test('500 seeds per level solve by angle alone at slow, normal and fast speeds', () => {
  for (const level of levels) {
    const sides = new Set();
    const positions = new Set();
    for (let i = 0; i < 500; i++) {
      for (const speed of speeds) {
        const round = solve(`fair-${i}`, level, speed);
        const { challenge, bumper } = round;
        sides.add(JSON.stringify(challenge.direction));
        positions.add(`${bumper.x},${bumper.y}`);
        assert.equal(round.phase, 'won', `${level}, fair-${i}, speed ${speed}`);
        assert.equal(round.bounces, 1, `${level}, fair-${i}, speed ${speed}`);
        assert.equal(bumper.x, challenge.initial.x);
        assert.equal(bumper.y, challenge.initial.y);
        assert.equal(bumper.x, challenge.solution.x);
        assert.equal(bumper.y, challenge.solution.y);
        assert(round.ticks < round.maxTicks);
      }
    }
    assert.equal(sides.size, 4, level);
    assert(positions.size > 400, `${level} has varied fixed paddle positions`);
  }
});

test('fresh puzzles cannot win without rotating, at any level or speed', () => {
  for (const level of levels) for (let i = 0; i < 400; i++) for (const speed of speeds) {
    const round = createRound(`untouched-${i}`, level);
    setSpeed(round, speed); launch(round); playToEnd(round);
    assert.notEqual(round.phase, 'won', `${level}, untouched-${i}, speed ${speed}`);
    assert.notEqual(round.reason, 'time-limit', `${level}, untouched-${i}, speed ${speed}`);
    const { world, target, launcher, initial } = round.challenge;
    for (const [point, margin] of [[target, 64], [launcher, 44]]) {
      assert(point.x >= margin - 1e-8 && point.x <= world.width - margin + 1e-8);
      assert(point.y >= margin - 1e-8 && point.y <= world.height - margin + 1e-8);
    }
    assert(initial.x > BUMPER_LENGTH / 2 && initial.x < world.width - BUMPER_LENGTH / 2);
    assert(initial.y > BUMPER_LENGTH / 2 && initial.y < world.height - BUMPER_LENGTH / 2);
  }
});

test('the same seed, difficulty, angle and speed produce exactly the same replay', () => {
  for (const level of levels) for (const speed of speeds) {
    assert.deepEqual(solve('shared-puzzle', level, speed), solve('shared-puzzle', level, speed));
  }
  assert.notDeepEqual(createChallenge('shared-puzzle', 'easy'), createChallenge('shared-puzzle', 'hard'));
});

test('rotation wraps through a full half-turn without changing the paddle centre', () => {
  const round = createRound('fixed-paddle');
  const position = { x: round.bumper.x, y: round.bumper.y };
  for (const [angle, expected] of [[90, -90], [180, 0], [270, -90], [-91, 89], [359, -1], [-450, -90], [45.5, 45.5]]) {
    assert.equal(rotateBumper(round, angle), true);
    assert.equal(round.bumper.angle, expected);
    assert.equal(round.bumper.x, position.x);
    assert.equal(round.bumper.y, position.y);
  }
  for (const value of [NaN, Infinity, -Infinity, '45', null, undefined]) assert.equal(rotateBumper(round, value), false);
  assert.equal(engine.placeBumper, undefined);
  assert.throws(() => { round.bumper.x += 10; }, TypeError);
  assert.throws(() => { round.bumper.y += 10; }, TypeError);
});

test('speed is bounded, rejected if invalid, and locked throughout a shot', () => {
  const round = createRound('speed');
  assert.equal(round.speed, SPEED);
  assert.deepEqual(SPEED_LIMITS, { min: 175, max: 700, step: 25 });
  assert.equal(setSpeed(round, 1), true); assert.equal(round.speed, 175);
  assert.equal(setSpeed(round, 10000), true); assert.equal(round.speed, 700);
  for (const value of [NaN, Infinity, -Infinity, '350', null, undefined]) assert.equal(setSpeed(round, value), false);
  launch(round);
  assert.equal(setSpeed(round, 175), false);
  assert.equal(rotateBumper(round, 25), false);
  assert.equal(Math.hypot(round.ball.vx, round.ball.vy), 700);
});

test('three misses end a round; retry preserves moved setup, angle, speed and last trail', () => {
  for (const level of levels) {
    const round = createRound('try-again', level);
    assert.equal(retry(round), false);
    rotateBumper(round, round.bumper.angle + 180);
    assert.equal(moveBumperVertical(round, 8), true);
    setSpeed(round, 225);
    for (let attempt = 1; attempt <= 3; attempt++) {
      assert.equal(launch(round), true);
      assert.equal(launch(round), false);
      assert.equal(retry(round), false);
      playToEnd(round);
      assert.equal(round.attempts, attempt);
      assert.equal(round.phase, attempt === 3 ? 'lost' : 'ready');
    }
    assert.equal(launch(round), false);
    assert.equal(rotateBumper(round, 35), false);
    assert.equal(setSpeed(round, 350), false);
    const setup = { ...round.bumper };
    const trace = structuredClone(round.previousTrace);
    const challenge = structuredClone(round.challenge);
    assert.equal(retry(round), true);
    assert.deepEqual(round.bumper, setup);
    assert.deepEqual(round.previousTrace, trace);
    assert.deepEqual(round.challenge, challenge);
    assert.equal(round.speed, 225);
    assert.equal(round.attempts, 0);
    assert.equal(round.ball, null);
    assert.equal(round.maxTicks, 0);
    assert.equal(moveBumperVertical(round, round.challenge.initial.y - round.bumper.y), true);
    rotateBumper(round, round.challenge.solution.angle);
    launch(round); playToEnd(round);
    assert.equal(round.phase, 'won');
    assert.equal(round.attempts, 1);
  }
});

test('vertical movement changes only y and clamps the full finite paddle inside the board', () => {
  const round = createRound('move-0');
  const x = round.bumper.x;
  const initialY = round.bumper.y;
  assert.equal(rotateBumper(round, 0), true);
  assert.equal(moveBumperVertical(round, -12), true);
  assert.equal(round.bumper.y, initialY - 12);
  assert.equal(round.bumper.x, x);
  const margin = BALL_RADIUS + BUMPER_RADIUS;
  assert.equal(moveBumperVertical(round, -10000), true);
  assert.equal(round.bumper.y, margin);
  assert.equal(poseFitsChallenge(round.bumper, round.challenge), true);
  const atUpperEdge = structuredClone(round);
  assert.equal(moveBumperVertical(round, -8), false, 'holding up at the edge is not a move');
  assert.equal(moveBumperVertical(round, 0), false, 'zero delta is not a move');
  assert.deepEqual(round, atUpperEdge);
  const beforeRotation = structuredClone(round);
  assert.equal(rotateBumper(round, 90), false, 'rotation cannot extend the paddle outside the board');
  assert.deepEqual(round, beforeRotation);
  assert.equal(moveBumperVertical(round, 10000), true);
  assert.equal(round.bumper.y, round.challenge.world.height - margin);
  assert.equal(round.bumper.x, x);
  assert.equal(moveBumperVertical(round, -200), true);
  assert.equal(rotateBumper(round, 90), true);
  assert.equal(moveBumperVertical(round, -10000), true);
  assert.equal(round.bumper.y, margin + BUMPER_LENGTH / 2);
  const reset = createRound(round.challenge.seed, round.challenge.difficulty);
  assert.deepEqual(reset.bumper, round.challenge.initial);
});

test('movement and rotation reject launcher or target overlap atomically', () => {
  const launcherRound = createRound('move-0');
  const beforeLauncher = structuredClone(launcherRound);
  assert.equal(moveBumperVertical(launcherRound, launcherRound.challenge.launcher.y - launcherRound.bumper.y), false);
  assert.deepEqual(launcherRound, beforeLauncher);

  const targetRound = createRound('move-5');
  const beforeTarget = structuredClone(targetRound);
  assert.equal(moveBumperVertical(targetRound, targetRound.challenge.target.y - targetRound.bumper.y), false);
  assert.deepEqual(targetRound, beforeTarget);
  assert.equal(rotateBumper(targetRound, 0), true);
  assert.equal(moveBumperVertical(targetRound, targetRound.challenge.target.y + 50 - targetRound.bumper.y), true);
  const beforeTurn = structuredClone(targetRound);
  assert.equal(rotateBumper(targetRound, -90), false);
  assert.deepEqual(targetRound, beforeTurn);
});

test('vertical movement is finite, angle-mode only and locked during or after a shot', () => {
  const equation = createRound('mode', 'easy', 'equation');
  const equationSnapshot = structuredClone(equation);
  assert.equal(moveBumperVertical(equation, 10), false);
  assert.deepEqual(equation, equationSnapshot);
  const round = createRound('move-0');
  const readySnapshot = structuredClone(round);
  for (const delta of [NaN, Infinity, -Infinity, '10', null, undefined]) assert.equal(moveBumperVertical(round, delta), false);
  assert.deepEqual(round, readySnapshot);
  launch(round);
  const flyingSnapshot = structuredClone(round);
  assert.equal(moveBumperVertical(round, 8), false);
  assert.deepEqual(round, flyingSnapshot);
  playToEnd(round);
  for (let i = 0; i < 2; i++) { launch(round); playToEnd(round); }
  assert.equal(round.phase, 'lost');
  assert.equal(moveBumperVertical(round, 8), false);
});

test('winning freezes physics; resetting restores initial angle and speed', () => {
  const round = solve('reset-me', 'hard', 700);
  const snapshot = structuredClone(round);
  for (let i = 0; i < 10; i++) assert.equal(tick(round), false);
  assert.deepEqual(round, snapshot);
  assert.equal(retry(round), false);
  const reset = createRound(round.challenge.seed, round.challenge.difficulty);
  assert.deepEqual(reset.challenge, round.challenge);
  assert.deepEqual(reset.bumper, reset.challenge.initial);
  assert.equal(reset.speed, SPEED);
  assert.equal(reset.attempts, 0);
  assert.equal(reset.phase, 'ready');
  assert.deepEqual(reset.previousTrace, []);
});

test('reflection preserves the selected speed and reverses its normal component', () => {
  const normal = { x: .6, y: .8 };
  for (const speed of speeds) {
    const velocity = { x: speed, y: 0 };
    const bounced = reflect(velocity, normal);
    assert(Math.abs(Math.hypot(bounced.x, bounced.y) - speed) < 1e-9);
    assert(Math.abs((bounced.x * normal.x + bounced.y * normal.y) + speed * normal.x) < 1e-9);
  }
});

test('long slow shots get a world-scaled budget, and edge rotations terminate', () => {
  const slow = createRound('slow-153', 'hard');
  rotateBumper(slow, -75); setSpeed(slow, 175); launch(slow); playToEnd(slow);
  assert(slow.ticks * TICK > 8, 'this shot previously hit the fixed eight-second limit');
  assert.equal(slow.reason, 'missed-target', 'allow the ball to exit instead of stopping it mid-flight');
  for (const level of levels) for (const angle of [-90, -89, -45, 0, 45, 89]) for (const speed of speeds) {
    const round = createRound('edge', level);
    rotateBumper(round, angle); setSpeed(round, speed);
    launch(round); playToEnd(round);
    assert.notEqual(round.phase, 'flying');
    assert.notEqual(round.reason, 'time-limit');
    assert(Number.isFinite(round.ball.x) && Number.isFinite(round.ball.y));
    assert(round.ticks < round.maxTicks);
  }
});

test('invalid query input uses safe reproducible defaults', () => {
  assert.equal(normalizeSeed('<script>'), 'first-bounce');
  assert.equal(normalizeSeed('A'.repeat(100)), 'first-bounce');
  for (const value of ['impossible', '__proto__', null, undefined, '']) assert.equal(normalizeDifficulty(value), 'easy');
  assert.equal(normalizeDifficulty(' HARD '), 'hard');
  assert.deepEqual(createChallenge(' HELLO ', ' MEDIUM '), createChallenge('hello', 'medium'));
  assert.deepEqual(createChallenge('<script>', 'not-a-level'), createChallenge());
});
