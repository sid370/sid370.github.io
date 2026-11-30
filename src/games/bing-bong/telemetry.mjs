// Deliberately local: no storage, network transport, or persistent identity.
const LIMIT = 500;
const ACTIVE_WINDOW_MS = 30_000;
const browser = typeof document !== 'undefined' && typeof window !== 'undefined';
const startedAt = performance.now();
const sessionId = crypto.randomUUID();
const records = [];
let context = {};
let dropped = 0;
let visible = browser && !document.hidden;
let measuredAt = startedAt;
let lastInteraction = null;
let visibleMs = 0;
let activeMs = 0;
let panel = null;
let status = null;
let output = null;

const choice = (...values) => value => typeof value === 'string' && values.includes(value) ? value : undefined;
const number = (min, max, integer = false) => value => {
  if (typeof value !== 'number' || !Number.isFinite(value) || (integer && !Number.isInteger(value))) return undefined;
  return Math.round(Math.max(min, Math.min(max, value)) * 100) / 100;
};
const boolean = value => typeof value === 'boolean' ? value : undefined;
const campaign = value => typeof value === 'string' && /^[a-z0-9_-]{1,64}$/.test(value) ? value : undefined;
const seed = value => typeof value === 'string' && /^[a-z0-9-]{1,32}$/.test(value) ? value : undefined;
const hostname = value => {
  if (typeof value !== 'string' || value.length > 253 || !/^[a-z0-9.-]+$/.test(value)) return undefined;
  // Campaign attribution needs host names, not numeric IP addresses.
  if (/^[\d.]+$/.test(value) || value.split('.').some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) return undefined;
  return value;
};
const difficulty = choice('easy', 'medium', 'hard');
const mode = choice('angle', 'equation');
const input = choice('keyboard', 'mouse', 'touch', 'pen', 'button');
const angle = number(-90, 90);
const speed = number(175, 700);
const count = number(0, 10_000, true);
const shot = number(1, 3, true);
const schemas = {
  game_view: {
    source: campaign, medium: campaign, campaign,
    referrer: hostname,
    viewport: choice('small', 'medium', 'large'),
    native_share: boolean,
    challenge_link: boolean,
  },
  round_started: { reason: choice('first', 'retry', 'next', 'reset', 'difficulty', 'mode'), speed },
  mode_changed: { from: mode, to: mode },
  equation_applied: { kind: choice('slope', 'vertical'), m: number(-1_000_000, 1_000_000), c: number(-1_000_000, 1_000_000), x: number(-600, 600), y: number(-400, 400), angle },
  rotation_changed: { input, angle, changes: count },
  position_changed: { input, x: number(-600, 600), y: number(-400, 400), changes: count },
  speed_changed: { speed, input },
  shot_fired: { shot, angle, x: number(-600, 600), y: number(-400, 400), speed, input, adjustments: count },
  shot_finished: {
    shot, result: choice('won', 'miss'),
    reason: choice('target', 'missed-target', 'missed-bumper', 'time-limit', 'aim-timeout'),
    closest: number(0, 2_000), bounces: number(0, 16, true),
  },
  round_finished: { result: choice('won', 'exhausted'), shots: shot },
  continue_clicked: {
    action: choice('retry', 'next', 'reset'),
    preceding_outcome: choice('ready', 'flying', 'won', 'lost', 'exhausted', 'miss'),
  },
  difficulty_changed: { from: difficulty, to: difficulty },
  share_action: { result: choice('requested', 'copied', 'failed') },
  creator_link_clicked: { destination: choice('website', 'writing', 'projects') },
  page_hidden: {},
};

function clean(properties, schema) {
  const safe = {};
  if (!properties || typeof properties !== 'object' || Array.isArray(properties)) return safe;
  for (const [key, validate] of Object.entries(schema)) {
    if (!Object.hasOwn(properties, key)) continue;
    const value = validate(properties[key]);
    if (value !== undefined) safe[key] = value;
  }
  return safe;
}

function measure(now = performance.now()) {
  if (visible) {
    visibleMs += Math.max(0, now - measuredAt);
    if (lastInteraction !== null) {
      activeMs += Math.max(0, Math.min(now, lastInteraction + ACTIVE_WINDOW_MS) - measuredAt);
    }
  }
  measuredAt = now;
  return {
    elapsed_ms: Math.round(Math.max(0, now - startedAt)),
    visible_ms: Math.round(visibleMs),
    active_ms: Math.round(activeMs),
  };
}

export function setContext(properties = {}) {
  context = {
    ...context,
    ...clean(properties, { puzzle_id: seed, difficulty, mode, round_id: number(0, 1_000_000, true) }),
  };
}

export function track(event, properties = {}) {
  if (typeof event !== 'string' || !Object.hasOwn(schemas, event)) return;
  const record = {
    schema_version: 1,
    build_version: 'position-v4',
    session_id: sessionId,
    event,
    ...measure(),
    ...context,
    ...clean(properties, schemas[event]),
  };
  records.push(record);
  if (records.length > LIMIT) {
    records.shift();
    dropped += 1;
  }
  render();
}

function snapshot() {
  return {
    schema_version: 1,
    build_version: 'position-v4',
    session_id: sessionId,
    record_count: records.length,
    dropped_records: dropped,
    timing: measure(),
    timing_note: 'Cumulative session durations. Active time estimates visible time within 30 seconds of an interaction; it does not measure attention.',
    events: records,
  };
}

function render() {
  if (!output) return;
  status.textContent = `${records.length} of ${LIMIT} records${dropped ? ` · ${dropped} oldest discarded` : ''}`;
  output.textContent = JSON.stringify(snapshot(), null, 2);
}

function element(tag, text, style) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (style) Object.assign(node.style, style);
  return node;
}

function mountPanel() {
  const main = document.querySelector('main');
  if (!main || panel) return;
  panel = element('section', '', { margin: '2rem 0', padding: '1.25rem', border: '1px solid #b5c3db', borderRadius: '8px', background: '#fff', color: '#17283e' });
  panel.id = 'telemetry-debug';
  panel.setAttribute('aria-labelledby', 'telemetry-debug-title');
  const heading = element('h2', 'Game session data', { fontFamily: 'inherit', fontSize: '1.2rem', margin: '0 0 .75rem' });
  heading.id = 'telemetry-debug-title';
  const description = element('p', 'Game events stay in memory and clear on reload. These events are not sent anywhere; site traffic is measured separately.', { fontSize: '1rem', lineHeight: '1.5' });
  const timing = element('p', 'Visible time is time in a visible tab. Active time is an estimate of visible time within 30 seconds of an interaction, not a measure of attention. Timers update when an event is recorded.', { fontSize: '.9rem', lineHeight: '1.5' });
  const actions = element('div', '', { display: 'flex', flexWrap: 'wrap', gap: '.75rem', margin: '1rem 0' });
  const buttonStyle = { font: 'inherit', color: '#17283e', background: '#eef2ff', border: '1px solid #899bbd', borderRadius: '5px', padding: '.6rem .9rem', cursor: 'pointer' };
  const exportButton = element('button', 'Export JSON', buttonStyle);
  exportButton.type = 'button';
  exportButton.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const download = document.createElement('a');
    download.href = url;
    download.download = 'bing-bong-local-session.json';
    download.hidden = true;
    panel.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  });
  const clearButton = element('button', 'Clear records', buttonStyle);
  clearButton.type = 'button';
  clearButton.addEventListener('click', () => {
    records.length = 0;
    dropped = 0;
    render();
  });
  actions.append(exportButton, clearButton);
  status = element('p', '', { fontSize: '.9rem' });
  output = element('pre', '', { maxHeight: '24rem', overflow: 'auto', padding: '1rem', background: '#f3f5fa', borderRadius: '4px', fontSize: '.8rem', lineHeight: '1.5', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' });
  output.tabIndex = 0;
  output.setAttribute('aria-label', 'Recorded local session events as JSON');
  panel.append(heading, description, timing, actions, status, output);
  main.append(panel);
  render();
}

function bootstrap() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('debug') === '1') mountPanel();
  let referrer;
  try { referrer = document.referrer ? new URL(document.referrer).hostname : undefined; } catch { /* Omit malformed referrers. */ }
  const width = window.innerWidth;
  track('game_view', {
    source: params.get('utm_source'),
    medium: params.get('utm_medium'),
    campaign: params.get('utm_campaign'),
    referrer,
    viewport: width < 640 ? 'small' : width < 1024 ? 'medium' : 'large',
    native_share: typeof navigator.share === 'function',
    challenge_link: params.get('via') === 'share',
  });
}

if (browser) {
  const interact = event => {
    if (panel?.contains(event.target) || (event.type === 'pointermove' && !event.buttons)) return;
    const now = performance.now();
    measure(now);
    lastInteraction = now;
  };
  for (const name of ['pointerdown', 'pointermove', 'keydown']) {
    document.addEventListener(name, interact, { passive: true, capture: true });
  }
  document.addEventListener('visibilitychange', () => {
    measure();
    visible = !document.hidden;
    if (!visible) track('page_hidden');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
  else bootstrap();
}
