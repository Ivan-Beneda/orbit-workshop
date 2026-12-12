import { $, t, download, clamp, read, store, toast, ready, capture } from './ui.js';
import {
  energy,
  momentum,
  system,
  advance,
  forecast,
  validate,
  csv,
  limit,
  center,
  dt,
} from './physics.ts';
import { display, colour } from './space.js';
import './style.css';

const titles = [
  t('Slnečná sústava', 'Solar system'),
  t('Dvojhviezda', 'Binary stars'),
  t('Trojuholník', 'Three-body triangle'),
  t('Prelet kométy', 'Comet flyby'),
];
$('#app').innerHTML = `
<header class="row"><svg viewBox="0 0 46 42" fill="none" stroke="#90dfdf" stroke-width="1.7" width="38" aria-hidden="true"><circle cx="23" cy="21" r="13"/><ellipse cx="23" cy="21" rx="23" ry="6" transform="rotate(-32 23 21)"/><circle cx="8" cy="33" r="3" fill="#90dfdf"/></svg>
<h1>Orbit Workshop</h1>
<select id="preset" class="push" aria-label="${t('Sústava', 'System')}">${titles.map((v, i) => '<option value="' + i + '">' + v + '</option>').join('')}<option value="4" disabled>${t('Vlastná', 'Custom')}</option></select>
<button id="reset">↺ ${t('Obnoviť', 'Reset')}</button></header>
<div class="inside">
<div class="view">
<canvas id="space" aria-label="${t('Gravitačná simulácia. Ťahom vypustíš teleso.', 'Gravity simulation. Drag to launch a body.')}"></canvas>
<div class="stageInfo"><span id="state"></span><span id="time"></span></div>
<div class="zoom"><button id="plus" aria-label="${t('Priblížiť', 'Zoom in')}">+</button><button id="minus" aria-label="${t('Vzdialiť', 'Zoom out')}">−</button></div>
<button id="home">${t('Celok', 'Fit')}</button>
</div>
<aside>
<div class="row"><h2>${t('Teleso', 'Body')}</h2><select id="object" class="push" aria-label="${t('Vybrať teleso', 'Select body')}"></select></div>
<div class="form"><label>${t('Hmotnosť', 'Mass')}<input id="mass" type="number" step=".01" min=".01" max="500"></label><label>${t('Rýchlosť', 'Speed')}<output id="speed"></output></label>
<label>Vx<input type="number" id="vx" step=".01" min="-1000" max="1000"></label>
<label>Vy<input type="number" id="vy" step=".01" min="-1000" max="1000"></label></div>
<div class="row"><button id="apply">${t('Nastaviť', 'Apply')}</button><button id="drop" class="push">${t('Odobrať', 'Remove')}</button></div>
<div class="check"><label><input id="track" type="checkbox"> ${t('Sledovať', 'Track body')}</label><label><input type="checkbox" checked id="predict"> ${t('Predpoveď', 'Predict')}</label>
<label><input id="grid" type="checkbox" checked> ${t('Mriežka', 'Grid')}</label><label><input id="trail" type="checkbox" checked> ${t('Stopa', 'History')}</label></div>
<div class="diagnose"><h2>${t('Energia', 'Energy')}</h2><strong id="energy"></strong>
<canvas id="chart" width="450" height="90" aria-label="${t('Relatívna zmena energie', 'Relative energy change')}"></canvas>
<span class="mono" id="drift"></span></div>
</aside>
</div>
<div class="bar row"><button id="run" class="primary"></button>
<button id="step">${t('Krok', 'Step')}</button><button id="reverse" aria-pressed="false">⇄ ${t('Obrátiť čas', 'Reverse')}</button>
<select id="rate" aria-label="${t('Tempo', 'Playback rate')}"><option value=".25">¼×</option><option value="1" selected>1×</option><option value="4">4×</option><option value="12">12×</option></select>
<button id="add" class="push">+ ${t('Teleso', 'Body')}</button>
<button id="frame">${t('Ťažisko', 'Barycentre')}</button>
</div>
<p class="instructions">${t('Ťahom do voľného priestoru vypustíš nové teleso. Dlhšia šípka znamená vyššiu rýchlosť. Prerušovaná čiara je predpoveď.', 'Drag in empty space to launch a new body. A longer arrow gives it more speed. Dashed lines predict future motion.')}</p>
<footer class="row"><span id="conserved" class="mono"></span>
<button id="open">${t('Otvoriť', 'Load')}</button><button id="save">JSON ↓</button><button id="csv">${t('Dráhy', 'Paths')} CSV ↓</button><button id="png">PNG ↓</button><input id="file" type="file" accept=".json,application/json" hidden></footer>`;
const space = $('#space'),
  view = display(space),
  curve = $('#chart').getContext('2d');
let world,
  selected = 1,
  playing = false,
  sign = 1,
  acc = 0,
  last = 0,
  original,
  baseline = 0,
  projection = [],
  trails = new Map(),
  history = [],
  aim = null,
  refresh = 0;
const body = () => world.bodies[selected];
const digits = (n) => Number(n.toFixed(5));
function form() {
  const o = body();
  $('#object').innerHTML = world.bodies
    .map((b, i) => '<option value="' + i + '">B' + String(b.id).padStart(2, '0') + '</option>')
    .join('');
  $('#object').value = selected;
  $('#object').style.color = colour(o.id);
  $('#mass').value = o.mass;
  $('#vx').value = digits(o.vx);
  $('#vy').value = digits(o.vy);
  $('#drop').disabled = world.bodies.length === 1;
  $('#add').disabled = world.bodies.length >= limit;
}
function showState() {
  $('#run').textContent = playing ? t('Ⅱ Pauza', 'Ⅱ Pause') : t('▶ Spustiť', '▶ Run');
  $('#reverse').setAttribute('aria-pressed', String(sign < 0));
  $('#state').textContent =
    (playing ? t('POHYB', 'RUNNING') : t('PAUZA', 'PAUSED')) +
    ' / ' +
    String(world.bodies.length).padStart(2, '0');
  $('#app').dataset.state = playing ? 'running' : 'paused';
  for (const id of ['#mass', '#vx', '#vy', '#apply']) $(id).disabled = playing;
}
function render() {
  if ($('#track').checked) view.center(body().x, body().y);
  view.render(
    world,
    selected,
    projection,
    $('#trail').checked ? trails : new Map(),
    aim,
    $('#grid').checked
  );
  $('#time').textContent = 't  ' + world.time.toFixed(3);
  $('#speed').textContent = Math.hypot(body().vx, body().vy).toFixed(3);
  if (playing) {
    $('#vx').value = digits(body().vx);
    $('#vy').value = digits(body().vy);
  }
}
function monitor(append = true) {
  const m = momentum(world),
    e = energy(world),
    delta = ((e - baseline) / Math.max(Math.abs(baseline), 0.00000001)) * 100;
  $('#energy').textContent = 'E  ' + e.toFixed(5);
  $('#drift').textContent = 'ΔE  ' + (delta > 0 ? '+' : '') + delta.toExponential(2) + ' %';
  $('#conserved').textContent = 'L  ' + m.L.toFixed(3) + '    |    Σm  ' + digits(m.total);
  if (append) {
    history.push(delta);
    if (history.length > 190) history.shift();
  }
  const max = Math.max(0.0000001, ...history.map(Math.abs));
  curve.clearRect(0, 0, 450, 90);
  curve.strokeStyle = '#445069';
  curve.lineWidth = 1;
  curve.beginPath();
  curve.moveTo(0, 45);
  curve.lineTo(450, 45);
  curve.stroke();
  curve.strokeStyle = '#82d5d9';
  curve.lineWidth = 3;
  curve.beginPath();
  history.forEach((v, i) =>
    curve.lineTo((i * 448) / Math.max(1, history.length - 1), 45 - (40 * v) / max)
  );
  curve.stroke();
}
function project() {
  projection = $('#predict').checked
    ? forecast(world, world.bodies.length > 9 ? 160 : 300, 7, sign)
    : [];
  refresh = performance.now();
}
function pause() {
  playing = false;
  acc = 0;
  showState();
  form();
  store('orbits.1', world);
  project();
  render();
}
function baselineHere() {
  history = [];
  trails = new Map();
  baseline = energy(world);
  monitor();
  pause();
}
function start(data, preset) {
  world = validate(data);
  original = validate(world);
  selected = Math.min(1, world.bodies.length - 1);
  sign = 1;
  aim = null;
  view.reset();
  $('#track').checked = false;
  $('#preset').value = preset;
  if (+preset === 4 && world.bodies.some((b) => Math.abs(b.x) > 4 || Math.abs(b.y) > 3.5))
    view.fit(world.bodies);
  baselineHere();
}
function step(n) {
  while (n > 0) {
    const k = Math.min(n, 6);
    advance(world, k, sign);
    n -= k;
    for (const b of world.bodies) {
      if (!trails.has(b.id)) trails.set(b.id, []);
      const a = trails.get(b.id);
      a.push([b.x, b.y]);
      if (a.length > 490) a.shift();
    }
  }
  try {
    validate(world);
  } catch {
    start(original, 4);
    toast(t('Sústava prekročila rozsah.', 'Simulation reached its limits.'));
    return;
  }
  if (!playing || performance.now() - refresh > 150) project();
  monitor();
  render();
}
function loop(now) {
  const elapsed = Math.min(100, now - last);
  last = now;
  if (playing) {
    acc += ((elapsed / 1000) * 0.21 * Number($('#rate').value)) / dt;
    const n = Math.floor(acc);
    acc -= n;
    if (n > 0) step(n);
  }
  requestAnimationFrame(loop);
}
function change(next) {
  try {
    world = validate(next);
    selected = Math.min(selected, world.bodies.length - 1);
    $('#preset').value = '4';
    baselineHere();
  } catch {
    toast(t('Skontroluj hmotnosť a rýchlosť.', 'Check mass and velocity.'));
    form();
  }
}
$('#object').onchange = (e) => {
  selected = +e.target.value;
  form();
  render();
};
$('#apply').onclick = () => {
  const next = validate(world),
    o = next.bodies[selected];
  for (const key of ['mass', 'vx', 'vy']) {
    const val = $('#' + key).value;
    if (val === '') {
      form();
      return;
    }
    o[key] = Number(val);
  }
  change(next);
};
$('#drop').onclick = () => {
  if (world.bodies.length === 1) return;
  const next = validate(world);
  next.bodies.splice(selected, 1);
  change(next);
};
$('#frame').onclick = () => {
  view.reset();
  change(center(validate(world)));
};
$('#home').onclick = () => {
  $('#track').checked = false;
  view.fit(world.bodies);
  render();
};
$('#plus').onclick = () => {
  view.zoom(1.25);
  render();
};
$('#minus').onclick = () => {
  view.zoom(0.8);
  render();
};
$('#preset').onchange = (e) => start(system(+e.target.value), +e.target.value);
$('#reset').onclick = () => {
  const v = +$('#preset').value;
  if (v === 4) start(original, 4);
  else start(system(v), v);
};
$('#reverse').onclick = () => {
  sign = -sign;
  showState();
  trails.clear();
  project();
  render();
};
$('#run').onclick = () => {
  if (playing) pause();
  else {
    playing = true;
    last = performance.now();
    showState();
  }
};
$('#step').onclick = () => {
  pause();
  step(6);
  form();
  store('orbits.1', world);
};
for (const id of ['#grid', '#predict', '#track', '#trail'])
  $(id).onchange = () => {
    project();
    render();
  };
$('#png').onclick = () => capture(space, 'orbits.png');
$('#save').onclick = () =>
  download('orbits.json', JSON.stringify(world, null, 2), 'application/json');
$('#csv').onclick = () => download('positions.csv', csv(world, sign), 'text/csv');
$('#open').onclick = () => $('#file').click();
$('#file').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.size > 32768) throw Error();
    start(validate(JSON.parse(await file.text())), 4);
  } catch {
    toast(t('Neplatný súbor sústavy', 'Invalid system file'));
  }
};
function id() {
  let n = 1;
  while (world.bodies.some((b) => b.id === n)) n++;
  return n;
}
function extra(p) {
  const next = validate(world);
  next.bodies.push(p);
  if (next.bodies.length > limit) return;
  selected = next.bodies.length - 1;
  change(next);
}
$('#add').onclick = () =>
  extra({ id: id(), mass: 0.2, x: 2.8, y: 0.17 * world.bodies.length, vx: -1.6, vy: 4.7 });
function launch() {
  const [x, y] = aim.a,
    [u, v] = aim.b;
  return {
    id: id(),
    mass: 0.12,
    x: clamp(view.unproject(x, y).x, -1e6, 1e6),
    y: clamp(view.unproject(x, y).y, -1e6, 1e6),
    vx: clamp((u - x) / 19, -30, 30),
    vy: clamp((y - v) / 19, -30, 30),
  };
}
space.onpointerdown = (e) => {
  if (aim || e.button !== 0) return;
  const p = view.local(e),
    hit = world.bodies.findIndex((b) => view.hit(p, b));
  if (hit !== -1) {
    selected = hit;
    form();
    render();
    return;
  }
  if (world.bodies.length >= limit) {
    toast(t('Najviac 14 telies', 'Maximum 14 bodies'));
    return;
  }
  pause();
  space.setPointerCapture(e.pointerId);
  aim = { a: p, b: p, id: e.pointerId };
  render();
};
space.onpointermove = (e) => {
  if (!aim || aim.id !== e.pointerId) return;
  aim.b = view.local(e);
  const candidate = validate(world);
  candidate.bodies.push(launch());
  aim.predict = forecast(candidate, 106, 5, sign).at(-1);
  render();
};
space.onpointerup = (e) => {
  if (!aim || aim.id !== e.pointerId) return;
  aim.b = view.local(e);
  const next = launch(),
    moved = Math.hypot(aim.a[0] - aim.b[0], aim.a[1] - aim.b[1]);
  aim = null;
  if (moved > 4) extra(next);
  else render();
};
space.onlostpointercapture = () => {
  if (aim) {
    aim = null;
    render();
  }
};
new ResizeObserver(() => {
  view.resize();
  if (world) render();
}).observe(space);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) pause();
});
addEventListener('pagehide', () => store('orbits.1', world));
try {
  const prior = read('orbits.1', null);
  start(prior || system(0), prior ? 4 : 0);
} catch {
  start(system(0), 0);
}
ready();
requestAnimationFrame(loop);
