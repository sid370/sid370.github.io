import test from 'node:test';
import assert from 'node:assert/strict';
import * as engine from '../../src/games/bing-bong/engine.mjs';
const { DIFFICULTIES, AIM_TIME, advanceReady, SPEED_LIMITS, SPEED, TICK, BUMPER_LENGTH, BALL_RADIUS, BUMPER_RADIUS, createChallenge, createRound, normalizeSeed, normalizeDifficulty, rotateBumper, moveBumperVertical, poseFitsChallenge, setSpeed, launch, retry, tick, playToEnd, reflect } = engine;
const levels = Object.keys(DIFFICULTIES);
const speeds = [175, 350, 700];

// Bounded test-only search: the production engine provides no aim assist.
function solve(seed, difficulty, speed, readyTime = 0) {
  const offsets = difficulty === 'easy' ? [0] : Array.from({ length: 121 }, (_, i) => (i - 60) / 2);
  for (const offset of offsets) {
    const round = createRound(seed, difficulty);
    advanceReady(round, readyTime);
    if (!rotateBumper(round, round.challenge.solution.angle + offset)) continue;
    setSpeed(round, speed);
    launch(round);
    playToEnd(round);
    if (round.phase === 'won') return round;
  }
  assert.fail(`No timed interception for ${seed}, ${difficulty}, ${speed}, start ${readyTime}`);
}

test('every difficulty uses the same board, paddle and target size', () => {
  assert.deepEqual(levels.map(level => DIFFICULTIES[level].world), [
    { width: 800, height: 480 }, { width: 800, height: 480 }, { width: 800, height: 480 },
  ]);
  assert.equal(BUMPER_LENGTH, 126);
  for (const level of levels) assert.equal(createChallenge('same-size', level).target.radius, 26);
});

test('500 Easy seeds solve by angle alone at slow, normal and fast speeds', () => {
  for (const level of ['easy']) {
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
    rotateBumper(round, solve(round.challenge.seed, level, round.speed).bumper.angle);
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

test('slow shots get sufficient flight time and edge rotations terminate', () => {
  const slow = createRound('slow-153', 'hard');
  rotateBumper(slow, -75); setSpeed(slow, 175); launch(slow); playToEnd(slow);
  assert(slow.ticks > 0 && slow.ticks < slow.maxTicks);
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

test('Easy remains stationary; moving target paths stay within the board and clear of the launcher', () => {
  const easy = createRound('still', 'easy');
  advanceReady(easy, 100);
  assert.deepEqual(easy.target, easy.challenge.target);
  assert.equal(easy.aimTimeLeft, null);
  for (const level of ['medium', 'hard']) for (let i = 0; i < 500; i++) {
    const round = createRound(`bounds-${i}`, level);
    const { target, targetMotion: motion, launcher, world } = round.challenge;
    assert.equal(motion.amplitude, 55);
    assert(poseFitsChallenge(round.challenge.solution, round.challenge));
    assert(poseFitsChallenge(round.bumper, round.challenge));
    const positions = [];
    for (let step = 0; step < 32; step++) {
      advanceReady(round, motion.period / 32);
      const current = round.target;
      positions.push({ ...current });
      assert(current.x >= 64 && current.x <= world.width - 64);
      assert(current.y >= 64 && current.y <= world.height - 64);
      assert(Math.hypot(current.x - launcher.x, current.y - launcher.y) > target.radius + 23);
      assert(Math.hypot(current.x - target.x, current.y - target.y) <= 55 + 1e-8);
    }
    assert(Math.hypot(positions[7].x - positions[23].x, positions[7].y - positions[23].y) > 109.9);
    assert.equal(round.attempts, 0);
  }
});

test('moving targets are interceptable at multiple phases and speeds, and require a changed aim', () => {
  let changedAim = 0;
  let baselineMisses = 0;
  for (const level of ['medium', 'hard']) for (let i = 0; i < 12; i++) {
    const seed = `intercept-${i}`;
    const early = solve(seed, level, 350, 0);
    const later = solve(seed, level, 350, 2.5);
    if (Math.abs(early.bumper.angle - later.bumper.angle) >= 2) changedAim++;
    const baseline = createRound(seed, level);
    rotateBumper(baseline, baseline.challenge.solution.angle);
    launch(baseline); playToEnd(baseline);
    if (baseline.phase !== 'won') baselineMisses++;
    for (const start of [0, 1.5, 3.25]) for (const speed of speeds) {
      const round = solve(seed, level, speed, start);
      assert.equal(round.bounces, 1);
      assert(round.ticks < round.maxTicks);
      assert.deepEqual(round.bumper.x, round.challenge.initial.x);
      assert.deepEqual(round.bumper.y, round.challenge.initial.y);
    }
  }
  assert(changedAim >= 12, 'changing launch time should require visibly different aim');
  assert(baselineMisses >= 12, 'the moving challenge cannot be cosmetic');
});

test('identical ready time and inputs replay moving targets and ball paths deterministically', () => {
  for (const level of ['medium', 'hard']) {
    assert.deepEqual(solve('timed-share', level, 350, 3.25), solve('timed-share', level, 350, 3.25));
    const initial = createRound('timed-share', level);
    const reset = createRound('timed-share', level);
    advanceReady(initial, 2.25);
    for (let i = 0; i < 540; i++) advanceReady(reset, TICK);
    assert(Math.hypot(initial.target.x - reset.target.x, initial.target.y - reset.target.y) < 1e-8);
    assert.deepEqual(createRound('timed-share', level).target, initial.challenge.target);
  }
});

test('relative swept collision catches a moving target crossing between two outside endpoints', () => {
  const round = createRound('swept', 'medium');
  advanceReady(round, 1.25);
  launch(round);
  const before = { ...round.target };
  const motion = round.challenge.targetMotion;
  const offset = Math.sin((round.targetTime + TICK) * Math.PI * 2 / motion.period) * motion.amplitude;
  const after = {
    x: round.challenge.target.x + motion.axis.x * offset,
    y: round.challenge.target.y + motion.axis.y * offset,
  };
  const hitRadius = round.target.radius - BALL_RADIUS / 3;
  const tangentY = hitRadius - .01;
  round.ball.x = before.x - 1;
  round.ball.y = before.y + tangentY;
  round.ball.vx = (after.x - before.x + 2) / TICK;
  round.ball.vy = (after.y - before.y) / TICK;
  assert(Math.hypot(1, tangentY) > hitRadius, 'both tick endpoints are outside');
  assert(Math.hypot(round.ball.vx, round.ball.vy) <= SPEED_LIMITS.max);
  tick(round);
  assert.equal(round.phase, 'won');
  assert.equal(round.reason, 'target');
  assert(round.closest < hitRadius);
});

test('Hard gives 20 aiming seconds per shot, freezes them in flight and refreshes after misses', () => {
  for (const mode of ['angle', 'equation']) {
    const round = createRound('clock', 'hard', mode);
    assert.equal(round.aimTimeLeft, AIM_TIME);
    assert.equal(advanceReady(round, 7.5), false);
    assert.equal(round.aimTimeLeft, 12.5);
    const targetBefore = { ...round.target };
    launch(round);
    const flying = structuredClone(round);
    assert.equal(advanceReady(round, 100), false);
    assert.deepEqual(round, flying);
    tick(round);
    assert.equal(round.aimTimeLeft, 12.5);
    assert.notDeepEqual(round.target, targetBefore);
    playToEnd(round);
    assert.equal(round.phase, 'ready');
    assert.equal(round.aimTimeLeft, 20);
    assert.equal(round.attempts, 1);
  }
});

test('aiming expiry spends one attempt at a time and retry resets target and timer while keeping the paddle', () => {
  for (const mode of ['angle', 'equation']) {
    const round = createRound('deadline', 'hard', mode);
    const pose = { ...round.bumper };
    for (let attempt = 1; attempt <= 3; attempt++) {
      assert.equal(advanceReady(round, 19.5), false);
      assert.equal(round.aimTimeLeft, .5);
      assert.equal(round.attempts, attempt - 1);
      assert.equal(advanceReady(round, 100), true, 'a late frame spends only the current attempt');
      assert.equal(round.attempts, attempt);
      assert.equal(round.reason, 'aim-timeout');
      assert.equal(round.phase, attempt < 3 ? 'ready' : 'lost');
      assert.equal(round.aimTimeLeft, attempt < 3 ? 20 : 0);
      assert.equal(round.ball, null);
    }
    assert.equal(launch(round), false);
    const lost = structuredClone(round);
    assert.equal(advanceReady(round, 100), false);
    assert.deepEqual(round, lost);
    assert.equal(retry(round), true);
    assert.equal(round.aimTimeLeft, 20);
    assert.equal(round.attempts, 0);
    assert.equal(round.targetTime, 0);
    assert.deepEqual(round.target, round.challenge.target);
    assert.deepEqual(round.bumper, pose);
  }
});

test('ready updates reject invalid time and do not resume completed games', () => {
  const round = createRound('invalid-clock', 'hard');
  const snapshot = structuredClone(round);
  for (const dt of [0, -1, NaN, Infinity, '1', null, undefined]) {
    if (dt === undefined) continue; // Omission deliberately means one fixed tick.
    assert.equal(advanceReady(round, dt), false);
    assert.deepEqual(round, snapshot);
  }
  advanceReady(round);
  assert(Math.abs(round.aimTimeLeft - (AIM_TIME - TICK)) < 1e-9);
  for (const level of levels) {
    const won = solve('finished-clock', level, 350);
    const finished = structuredClone(won);
    assert.equal(advanceReady(won, 1), false);
    assert.deepEqual(won, finished);
  }
});
