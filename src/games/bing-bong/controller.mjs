import { createRound, rotateBumper, moveBumperVertical, setEquationPose, poseFitsChallenge, setSpeed, launch, retry, tick, advanceReady, AIM_TIME, TICK, SPEED, SPEED_LIMITS } from './engine.mjs';
import { parseScalar, evaluateEquation, worldToCartesian } from './equations.mjs';
import { track, setContext } from './telemetry.mjs';

const $ = selector => document.querySelector(selector);
const board = $('#board');
const rotor = $('#rotor');
const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';
let round = createRound(params.get('c') || 'first-bounce', params.get('d'), params.get('mode'));
let roundId = 0;
let paused = false;
let accumulator = 0;
let lastTime = 0;
let pointer = null;
let adjustments = 0;
let keyboardChanges = 0;
let keyboardMoves = 0;
let equationDirty = false;
let equationDraft = null;
let gridKey = '';
let warnedAttempt = -1;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pathFor = points => points.length ? points.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ') : '';
const angleText = angle => `${Math.round(angle * 10) / 10}°`;
const scalarText = value => String(Number(value.toPrecision(6)));
const roundedForDisplay = value => Number(scalarText(value)) !== value;

function readEquation() {
  const kind = $('#equation-kind').value;
  const fields = kind === 'vertical' ? ['x', 'y'] : ['m', 'c', 'x'];
  const model = { kind };
  let valid = true;
  for (const field of ['m', 'c', 'x', 'y']) {
    const input = $(`#equation-${field}`);
    const value = fields.includes(field) ? parseScalar(input.value) : 0;
    input.setAttribute('aria-invalid', String(value === null));
    if (value === null) valid = false;
    if (fields.includes(field)) model[field] = value;
  }
  if (!valid) return { ok: false, message: 'Use a number or a fraction, such as -0.5 or -1/2.' };
  const result = evaluateEquation(model, round.challenge.world);
  if (result.ok && !poseFitsChallenge(result.pose, round.challenge)) {
    return { ok: false, message: 'Keep the paddle clear of the launcher and target.' };
  }
  return { model, ...result };
}

function previewEquation() {
  equationDraft = readEquation();
  const vertical = $('#equation-kind').value === 'vertical';
  $('.slope-fields').hidden = vertical;
  $('.vertical-fields').hidden = !vertical;
  $('#equation-help').textContent = vertical
    ? 'For a vertical paddle, choose x for the line and y for the paddle’s centre.'
    : 'm sets the slope; c shifts the line up or down. Choose x to place the paddle’s centre on that line.';
  $('#equation-error').textContent = equationDraft.ok ? '' : equationDraft.message;
  if (equationDraft.ok) {
    const { model, centre, line } = equationDraft;
    const approximate = vertical ? roundedForDisplay(model.x) : roundedForDisplay(model.m) || roundedForDisplay(model.c);
    const relation = approximate ? '≈' : '=';
    $('#equation-formula').value = vertical ? `x ${relation} ${scalarText(model.x)}`
      : `y ${relation} ${scalarText(model.m)}x ${model.c < 0 ? '−' : '+'} ${scalarText(Math.abs(model.c))}`;
    const centreLabel = roundedForDisplay(centre.x) || roundedForDisplay(centre.y) ? 'Centre ≈' : 'Centre:';
    $('#equation-coordinates').textContent = `${centreLabel} (${scalarText(centre.x)}, ${scalarText(centre.y)})${equationDirty ? ' · not applied yet' : ''}`;
    $('#equation-line').setAttribute('d', pathFor([line.a, line.b]));
  } else {
    $('#equation-formula').value = vertical ? 'x = k' : 'y = mx + c';
    $('#equation-coordinates').textContent = 'The paddle stays at its last applied position.';
    $('#equation-line').setAttribute('d', '');
  }
  $('#equation-line').style.opacity = equationDirty ? '.45' : '1';
}

function seedEquation() {
  const centre = worldToCartesian(round.bumper, round.challenge.world);
  const vertical = Math.abs(round.bumper.angle) === 90;
  const m = vertical ? 0 : -Math.tan(round.bumper.angle * Math.PI / 180);
  $('#equation-kind').value = vertical ? 'vertical' : 'slope';
  $('#equation-m').value = String(m);
  $('#equation-c').value = String(centre.y - m * centre.x);
  $('#equation-x').value = String(centre.x);
  $('#equation-y').value = String(centre.y);
  equationDirty = false;
  previewEquation();
}

function renderGrid() {
  if (round.mode !== 'equation') return;
  const { width, height } = round.challenge.world;
  const pixels = board.getBoundingClientRect().width;
  const key = `${width}:${height}:${pixels}`;
  if (key === gridKey || !pixels) return;
  gridKey = key;
  const scale = width / pixels;
  const step = 100 / scale < 45 ? 200 : 100;
  const nodes = [];
  function add(tag, attrs, content) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (content !== undefined) node.textContent = content;
    if (tag === 'text') {
      node.style.fontSize = `${12 * scale}px`;
      node.style.strokeWidth = `${3 * scale}px`;
    } else node.setAttribute('vector-effect', 'non-scaling-stroke');
    nodes.push(node);
  }
  for (let x = 50; x < width; x += 50) {
    add('path', { d: `M${x} 0V${height}`, class: 'coordinate-grid-line' });
  }
  for (let worldY = (height / 2) % 50; worldY < height; worldY += 50) {
    // Anchor grid lines to the Cartesian origin, including worlds whose height is not a multiple of 100.
    if (worldY > 0) add('path', { d: `M0 ${worldY}H${width}`, class: 'coordinate-grid-line' });
  }
  add('path', { d: `M0 ${height / 2}H${width}M${width / 2} 0V${height}`, class: 'coordinate-axis' });
  for (let x = Math.ceil(-width / 2 / step) * step; x < width / 2; x += step) {
    if (!x || x <= -width / 2 + 25 * scale || x >= width / 2 - 25 * scale) continue;
    const worldX = width / 2 + x;
    add('path', { d: `M${worldX} ${height / 2 - 3 * scale}v${6 * scale}`, class: 'coordinate-tick' });
    add('text', { x: worldX, y: height / 2 + 17 * scale, class: 'coordinate-label', 'text-anchor': 'middle' }, x);
  }
  for (let y = Math.ceil(-height / 2 / step) * step; y < height / 2; y += step) {
    if (!y || Math.abs(y) > height / 2 - 20 * scale) continue;
    const worldY = height / 2 - y;
    add('path', { d: `M${width / 2 - 3 * scale} ${worldY}h${6 * scale}`, class: 'coordinate-tick' });
    add('text', { x: width / 2 - 7 * scale, y: worldY + 4 * scale, class: 'coordinate-label', 'text-anchor': 'end' }, y);
  }
  add('text', { x: width / 2 - 7 * scale, y: height / 2 + 17 * scale, class: 'coordinate-label', 'text-anchor': 'end' }, '0');
  add('text', { x: width - 9 * scale, y: height / 2 - 9 * scale, class: 'coordinate-axis-label', 'text-anchor': 'end' }, 'x');
  add('text', { x: width / 2 + 9 * scale, y: 15 * scale, class: 'coordinate-axis-label' }, 'y');
  $('#coordinate-grid').replaceChildren(...nodes);
}

function setMessage(message, className = '') {
  $('#status').textContent = message;
  $('#status').className = className;
}

function sync() {
  const { bumper, challenge, phase, attempts } = round;
  const { world } = challenge;
  const equation = round.mode === 'equation';
  const ready = phase === 'ready' && !paused;
  document.body.dataset.mode = round.mode;
  document.body.dataset.difficulty = challenge.difficulty;
  document.body.style.setProperty('--world-ratio', `${world.width} / ${world.height}`);
  board.setAttribute('viewBox', `0 0 ${world.width} ${world.height}`);
  $('#grid-background').setAttribute('width', world.width);
  $('#grid-background').setAttribute('height', world.height);
  $('#grid-background').setAttribute('fill', equation ? '#fafcff' : 'url(#grid)');
  $('#equation-form').hidden = !equation;
  for (const field of document.querySelectorAll('#equation-form input, #equation-form select')) field.disabled = !ready;
  $('#equation-apply').disabled = !ready || !equationDirty || !equationDraft?.ok;
  for (const button of document.querySelectorAll('button[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === round.mode));
  $('#instructions').textContent = equation ? 'Write a line equation to place the paddle, then bounce the ball into the target.' : 'Bounce the ball into the target.';
  $('#keyboard-help').textContent = equation
    ? 'Set the equation and centre, then select Apply equation. Enter in a number field applies it. Focus the board and press Space or Enter to shoot.'
    : 'A/D or Left/Right rotates by 5°. W/S or Up/Down moves the paddle by 8 grid units. Hold Shift for 1° or 1-unit adjustments. You can also drag the rotation ring or use the buttons. Space or Enter shoots.';
  board.setAttribute('aria-label', equation ? 'Game board with Cartesian coordinates. Apply the equation, then use Space or Enter to shoot.' : 'Game board. Use A/D or Left/Right to turn, W/S or Up/Down to move, and Space or Enter to shoot.');
  if ($('.board-tip')) $('.board-tip').textContent = 'A/D or ←/→ turn · W/S or ↑/↓ move';
  $('#difficulty-help').textContent = challenge.difficulty === 'hard'
    ? `Hard: moving target. ${AIM_TIME} seconds to aim each shot; the clock stops during flight.`
    : challenge.difficulty === 'medium' ? 'Medium: moving target. Take your time to aim.'
      : 'Easy: stationary target. Take your time to aim.';
  $('#speed-help').textContent = challenge.difficulty === 'easy'
    ? 'Speed changes how quickly the ball travels, without changing the bounce path.'
    : 'Speed changes how quickly the ball travels. With a moving target, arrival time matters.';
  const heading = Math.atan2(challenge.direction.y, challenge.direction.x) * 180 / Math.PI;
  $('#launcher').setAttribute('transform', `translate(${challenge.launcher.x} ${challenge.launcher.y}) rotate(${heading})`);
  $('#launch-line').setAttribute('d', `M${challenge.guide.start.x} ${challenge.guide.start.y}L${challenge.guide.end.x} ${challenge.guide.end.y}`);
  rotor.setAttribute('transform', `translate(${bumper.x} ${bumper.y})`);
  rotor.setAttribute('aria-label', `Paddle: angle ${Math.round(bumper.angle * 10) / 10} degrees, height ${scalarText(worldToCartesian(bumper, world).y)}. Left and Right turn; Up and Down move.`);
  rotor.setAttribute('aria-disabled', String(equation || !ready));
  rotor.setAttribute('tabindex', equation || paused ? '-1' : '0');
  $('#bumper').setAttribute('transform', `rotate(${bumper.angle})`);
  $('#rotation-indicator').setAttribute('transform', `rotate(${bumper.angle})`);
  $('#angle-value').value = angleText(bumper.angle);
  if ($('#height-value')) $('#height-value').value = scalarText(worldToCartesian(bumper, world).y);
  $('#speed').value = round.speed;
  $('#speed-value').value = `${Number((round.speed / SPEED).toFixed(2))}×`;
  for (const selector of ['#speed', '#rotate-left', '#rotate-right']) $(selector).disabled = !ready;
  for (const selector of ['#move-up', '#move-down']) if ($(selector)) $(selector).disabled = equation || !ready;
  for (const button of document.querySelectorAll('[data-difficulty]')) {
    if (button.tagName === 'BUTTON') button.setAttribute('aria-pressed', String(button.dataset.difficulty === challenge.difficulty));
  }
  $('#shoot').disabled = paused || phase === 'flying' || (equation && phase === 'ready' && equationDirty);
  $('#shoot').innerHTML = phase === 'flying' ? 'In the air…' : phase === 'won' ? 'Next puzzle' : phase === 'lost' ? 'Try again' : 'Take a shot <span aria-hidden="true">●</span>';
  $('#shots-label').textContent = phase === 'won' ? `Solved in ${attempts}` : `${3 - attempts} ${3 - attempts === 1 ? 'shot' : 'shots'} left`;
  [...document.querySelectorAll('.shots li')].forEach((item, index) => {
    item.classList.toggle('used', index < attempts);
    item.classList.toggle('winning', phase === 'won' && index === attempts - 1);
  });
  $('#pause').hidden = phase !== 'ready' && phase !== 'flying';
  $('#pause').textContent = paused ? 'Resume' : 'Pause';
  $('#paused-overlay').hidden = !paused;
  $('#resume').textContent = phase === 'flying' ? 'Resume shot' : 'Resume game';
  $('#pause-detail').textContent = challenge.difficulty === 'hard'
    ? 'Target movement and aiming time are paused.' : challenge.difficulty === 'medium'
      ? 'Target movement is paused.' : 'Resume when you’re ready.';
  board.classList.toggle('flying', !ready);
  $('.board-wrap').classList.toggle('won', phase === 'won');
  $('#trace-label').hidden = round.previousTrace.length === 0;
  renderGrid();
  renderBall();
  renderTarget();
  renderTimer();
}

function renderTarget() {
  $('#target').setAttribute('transform', `translate(${round.target.x} ${round.target.y})`);
}

function renderTimer() {
  const timer = $('#aim-timer');
  const timed = round.aimTimeLeft !== null;
  timer.hidden = !timed;
  if (!timed) return;
  const active = round.phase === 'ready' || round.phase === 'flying';
  const seconds = Math.ceil(Math.max(0, round.aimTimeLeft));
  const value = active ? `${seconds}s` : '—';
  const state = paused ? ' · paused' : round.phase === 'flying' ? ' · in flight' : '';
  // The timer is deliberately not live. Only its whole seconds change in the DOM.
  if ($('#aim-time').textContent !== value) $('#aim-time').textContent = value;
  if ($('#aim-clock-state').textContent !== state) $('#aim-clock-state').textContent = state;
  timer.classList.toggle('urgent', round.phase === 'ready' && !paused && seconds <= 5);
  if (round.phase === 'ready' && !paused && seconds <= 5 && warnedAttempt !== round.attempts) {
    warnedAttempt = round.attempts;
    setMessage('5 seconds left to take this shot.');
  }
}

function renderBall() {
  const ball = round.ball || round.challenge.launcher;
  $('#ball').setAttribute('cx', ball.x);
  $('#ball').setAttribute('cy', ball.y);
  $('#ball').style.opacity = round.phase === 'ready' && round.attempts > 0 ? '0' : '1';
  $('#current-trail').setAttribute('d', round.phase === 'flying' && !reducedMotion ? pathFor(round.trace) : '');
  $('#previous-trail').setAttribute('d', pathFor(round.previousTrace));
}

function turnTo(angle) {
  if (paused) return false;
  if (!rotateBumper(round, angle)) return false;
  adjustments += 1;
  sync();
  return true;
}

function moveBy(delta) {
  if (paused || round.mode !== 'angle' || round.phase !== 'ready') return false;
  endPointer();
  if (!moveBumperVertical(round, delta)) {
    setMessage('Can’t move further here.');
    return false;
  }
  adjustments += 1;
  setMessage('Paddle moved. Take a shot.');
  sync();
  return true;
}

function measureMovement(input, changes) {
  const centre = worldToCartesian(round.bumper, round.challenge.world);
  track('position_changed', { input, x: centre.x, y: centre.y, changes });
}

function endPointer() {
  if (!pointer) return;
  const previous = pointer;
  pointer = null;
  if (rotor.hasPointerCapture(previous.id)) rotor.releasePointerCapture(previous.id);
  rotor.classList.remove('dragging');
  if (previous.changes) track('rotation_changed', { input: previous.type, angle: round.bumper.angle, changes: previous.changes });
}

function startMeasurement(reason) {
  roundId += 1;
  adjustments = 0;
  keyboardChanges = 0;
  keyboardMoves = 0;
  setContext({ puzzle_id: round.challenge.seed, difficulty: round.challenge.difficulty, mode: round.mode, round_id: roundId });
  track('round_started', { reason, speed: round.speed });
}

function shoot(input = 'button') {
  if (paused) return;
  if (round.phase === 'lost') {
    track('continue_clicked', { action: 'retry', preceding_outcome: 'lost' });
    retry(round);
    paused = false;
    accumulator = 0;
    lastTime = 0;
    warnedAttempt = -1;
    startMeasurement('retry');
    setMessage(round.mode === 'equation' ? 'Tweak the equation and try again.' : 'Try another angle or position.');
    sync();
    return;
  }
  if (round.phase === 'won') { nextPuzzle(); return; }
  if (round.mode === 'equation' && equationDirty) return;
  if (!launch(round)) return;
  endPointer();
  const centre = worldToCartesian(round.bumper, round.challenge.world);
  track('shot_fired', { shot: round.attempts, angle: round.bumper.angle, x: centre.x, y: centre.y, speed: round.speed, input, adjustments });
  adjustments = 0;
  paused = false;
  accumulator = 0;
  lastTime = 0;
  setMessage(`Shot ${round.attempts} of 3.`);
  sync();
}

function finished() {
  track('shot_finished', { shot: round.attempts, result: round.phase === 'won' ? 'won' : 'miss', reason: round.reason, closest: round.closest, bounces: round.bounces });
  if (round.phase === 'won') {
    track('round_finished', { result: 'won', shots: round.attempts });
    setMessage(round.attempts === 1 ? 'You got it on your first try!' : 'Got it!', 'success');
  } else if (round.phase === 'lost') {
    track('round_finished', { result: 'exhausted', shots: round.attempts });
    setMessage(round.reason === 'aim-timeout' ? 'Time’s up. All three shots are used. Try again.' : 'Not quite. Want another go?', 'exhausted');
  } else if (round.reason === 'aim-timeout') {
    setMessage(`Time’s up — that shot is used. You have ${AIM_TIME} seconds for the next one.`);
  } else if (round.reason === 'missed-bumper') {
    setMessage('The ball missed the paddle. Try a different angle or position.');
  } else if (round.closest < 65) {
    setMessage(round.mode === 'equation' ? 'Almost! Try a small change to the slope.' : 'Almost! Try a small turn.');
  } else {
    setMessage(round.mode === 'equation' ? 'Missed. Try changing the slope or position.' : 'Missed. Try a different angle.');
  }
  sync();
}

function frame(time) {
  if ((round.phase === 'ready' || round.phase === 'flying') && !paused && !document.hidden) {
    if (!lastTime) lastTime = time;
    const elapsed = Math.max(0, (time - lastTime) / 1000);
    lastTime = time;
    if (round.phase === 'ready') {
      // Aim time follows active elapsed time; it must not slow down with frame rate.
      if (advanceReady(round, elapsed)) {
        endPointer();
        finished();
      }
    } else {
      accumulator += Math.min(elapsed, 0.08);
      while (accumulator >= TICK && round.phase === 'flying') {
        tick(round);
        accumulator -= TICK;
      }
      renderBall();
      if (round.phase !== 'flying') {
        accumulator = 0;
        finished();
      }
    }
    renderTarget();
    renderTimer();
  } else {
    lastTime = 0;
  }
  requestAnimationFrame(frame);
}

function setPaused(value) {
  if ((round.phase !== 'ready' && round.phase !== 'flying') || paused === value) return;
  endPointer();
  paused = value;
  lastTime = 0;
  accumulator = 0;
  setMessage(paused ? 'Game paused. Select Resume when you’re ready.' : round.phase === 'flying'
    ? 'Shot resumed.' : round.aimTimeLeft !== null ? `Resumed. ${Math.ceil(round.aimTimeLeft)} seconds to aim.` : 'Resumed. Take a shot when you’re ready.');
  sync();
}

function newRound(seed, difficulty = round.challenge.difficulty, reason = 'reset', mode = round.mode) {
  endPointer();
  const speed = round.speed;
  round = createRound(seed, difficulty, mode);
  setSpeed(round, speed);
  seedEquation();
  gridKey = '';
  paused = document.hidden || !document.hasFocus();
  accumulator = 0;
  lastTime = 0;
  warnedAttempt = -1;
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('c', round.challenge.seed);
  url.searchParams.set('d', round.challenge.difficulty);
  if (round.mode === 'equation') url.searchParams.set('mode', 'equation');
  if (debug) url.searchParams.set('debug', '1');
  history.replaceState({}, '', url);
  $('#share-status').textContent = '';
  startMeasurement(reason);
  setMessage(paused ? 'Game paused. Select Resume when you’re ready.' : round.mode === 'equation'
    ? 'Change the equation, apply it, then take a shot.' : 'Turn or move the paddle, then take a shot.');
  sync();
}

function pointFor(event) {
  const matrix = board.getScreenCTM();
  if (!matrix) return null;
  return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

// Chrome can still start page panning on an SVG group despite its touch-action.
// Reserve gestures that begin on the rotor; the rest of the board can scroll.
rotor.addEventListener('touchstart', event => {
  if (!paused && round.mode === 'angle' && round.phase === 'ready') event.preventDefault();
}, { passive: false });

rotor.addEventListener('pointerdown', event => {
  if (paused || round.mode !== 'angle' || round.phase !== 'ready' || pointer || (event.pointerType === 'mouse' && event.button !== 0)) return;
  const point = pointFor(event);
  if (!point) return;
  event.preventDefault();
  rotor.focus({ preventScroll: true });
  const dx = point.x - round.bumper.x;
  const dy = point.y - round.bumper.y;
  pointer = {
    id: event.pointerId,
    type: event.pointerType || 'mouse',
    bearing: Math.hypot(dx, dy) < 12 ? round.bumper.angle : Math.atan2(dy, dx) * 180 / Math.PI,
    angle: round.bumper.angle,
    changes: 0,
  };
  rotor.setPointerCapture(event.pointerId);
  rotor.classList.add('dragging');
});
rotor.addEventListener('pointermove', event => {
  if (!pointer || event.pointerId !== pointer.id) return;
  const point = pointFor(event);
  if (!point || Math.hypot(point.x - round.bumper.x, point.y - round.bumper.y) < 8) return;
  const bearing = Math.atan2(point.y - round.bumper.y, point.x - round.bumper.x) * 180 / Math.PI;
  if (turnTo(pointer.angle + bearing - pointer.bearing)) pointer.changes += 1;
});
for (const eventName of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  rotor.addEventListener(eventName, event => {
    if (pointer?.id === event.pointerId) endPointer();
  });
}

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.isContentEditable) return;
  const key = event.key.toLowerCase();
  const editable = event.target.closest('input, select, textarea');
  if (!paused && round.phase === 'ready' && round.mode === 'angle' && ['a', 'd', 'arrowleft', 'arrowright'].includes(key) && !editable) {
    event.preventDefault();
    const amount = event.shiftKey ? 1 : 5;
    if (turnTo(round.bumper.angle + (key === 'a' || key === 'arrowleft' ? -amount : amount))) keyboardChanges += 1;
    return;
  }
  if (!paused && round.phase === 'ready' && round.mode === 'angle' && ['w', 's', 'arrowup', 'arrowdown'].includes(key) && !editable) {
    event.preventDefault();
    const amount = event.shiftKey ? 1 : 8;
    if (moveBy(key === 'w' || key === 'arrowup' ? -amount : amount)) keyboardMoves += 1;
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    // Keep native link/button/summary activation; a focused speed range can still fire.
    if (event.target.closest('button, a, select, textarea, summary') || (editable && event.target.id !== 'speed')) return;
    event.preventDefault();
    if (!event.repeat) shoot('keyboard');
  }
});
document.addEventListener('keyup', event => {
  if (['a', 'd', 'arrowleft', 'arrowright'].includes(event.key.toLowerCase()) && keyboardChanges) {
    track('rotation_changed', { input: 'keyboard', angle: round.bumper.angle, changes: keyboardChanges });
    keyboardChanges = 0;
  }
  if (['w', 's', 'arrowup', 'arrowdown'].includes(event.key.toLowerCase()) && keyboardMoves) {
    measureMovement('keyboard', keyboardMoves);
    keyboardMoves = 0;
  }
});
for (const [selector, direction] of [['#move-up', -1], ['#move-down', 1]]) {
  $(selector)?.addEventListener('click', event => {
    if (moveBy(direction * (event.shiftKey ? 1 : 8))) measureMovement(event.detail === 0 ? 'keyboard' : event.pointerType || 'button', 1);
  });
}
for (const [selector, direction] of [['#rotate-left', -1], ['#rotate-right', 1]]) {
  $(selector).addEventListener('click', () => {
    if (turnTo(round.bumper.angle + direction * 5)) track('rotation_changed', { input: 'button', angle: round.bumper.angle, changes: 1 });
    rotor.focus({ preventScroll: true });
  });
}
$('#speed').min = SPEED_LIMITS.min;
$('#speed').max = SPEED_LIMITS.max;
$('#speed').step = SPEED_LIMITS.step;
$('#speed').addEventListener('input', event => {
  if (!paused && setSpeed(round, Number(event.target.value))) { adjustments += 1; sync(); }
});
$('#speed').addEventListener('change', () => track('speed_changed', { speed: round.speed }));
$('#equation-form').addEventListener('input', () => {
  if (paused || round.mode !== 'equation' || round.phase !== 'ready') return;
  equationDirty = true;
  previewEquation();
  setMessage('Apply the equation before taking a shot.');
  sync();
});
$('#equation-form').addEventListener('submit', event => {
  event.preventDefault();
  if (paused || round.mode !== 'equation' || round.phase !== 'ready') return;
  previewEquation();
  if (!equationDraft.ok || !setEquationPose(round, equationDraft.pose)) return;
  equationDirty = false;
  adjustments += 1;
  $('#equation-y').value = String(equationDraft.centre.y);
  const { model, centre } = equationDraft;
  track('equation_applied', { kind: model.kind, m: model.m, c: model.c, x: centre.x, y: centre.y, angle: round.bumper.angle });
  previewEquation();
  setMessage('Paddle placed. Take a shot.');
  sync();
});
for (const button of document.querySelectorAll('button[data-mode]')) {
  button.addEventListener('click', () => {
    if (button.dataset.mode === round.mode) return;
    track('mode_changed', { from: round.mode, to: button.dataset.mode });
    newRound(round.challenge.seed, round.challenge.difficulty, 'mode', button.dataset.mode);
  });
}
$('#shoot').addEventListener('click', event => shoot(event.detail === 0 ? 'keyboard' : event.pointerType || 'button'));
$('#pause').addEventListener('click', () => setPaused(!paused));
$('#resume').addEventListener('click', () => { setPaused(false); $('#pause').focus(); });
$('#reset').addEventListener('click', () => {
  track('continue_clicked', { action: 'reset', preceding_outcome: round.phase });
  newRound(round.challenge.seed);
  board.focus({ preventScroll: true });
});
function nextPuzzle() {
  track('continue_clicked', { action: 'next', preceding_outcome: round.phase });
  const values = new Uint32Array(1);
  crypto.getRandomValues(values);
  newRound(values[0].toString(36), round.challenge.difficulty, 'next');
  board.focus({ preventScroll: true });
}
$('#new-puzzle').addEventListener('click', nextPuzzle);
for (const button of document.querySelectorAll('button[data-difficulty]')) {
  button.addEventListener('click', () => {
    if (button.dataset.difficulty === round.challenge.difficulty) { board.focus({ preventScroll: true }); return; }
    track('difficulty_changed', { from: round.challenge.difficulty, to: button.dataset.difficulty });
    newRound(round.challenge.seed, button.dataset.difficulty, 'difficulty');
    board.focus({ preventScroll: true });
  });
}
$('#share').addEventListener('click', async () => {
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('c', round.challenge.seed);
  url.searchParams.set('d', round.challenge.difficulty);
  if (round.mode === 'equation') url.searchParams.set('mode', 'equation');
  url.searchParams.set('via', 'share');
  track('share_action', { result: 'requested' });
  try {
    await navigator.clipboard.writeText(url.href);
    track('share_action', { result: 'copied' });
    $('#share-status').textContent = 'Challenge link copied.';
  } catch {
    track('share_action', { result: 'failed' });
    $('#share-status').textContent = `Copy this challenge: ${url.href}`;
  }
});
$('.home-link').addEventListener('click', () => track('creator_link_clicked', { destination: 'website' }));
$('.experiments-link')?.addEventListener('click', () => track('creator_link_clicked', { destination: 'projects' }));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    endPointer();
    setPaused(true);
  }
});
window.addEventListener('blur', () => {
  endPointer();
  setPaused(true);
});
newRound(round.challenge.seed, round.challenge.difficulty, 'first');
new ResizeObserver(renderGrid).observe(board);
requestAnimationFrame(frame);
