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
import { display, colour, arrowScale } from './space.js';
import { impulse, interval, intervals, plan, comparisonCSV } from './planner.ts';
import './style.css';

const titles = [
  t('Slnečná sústava', 'Solar system'),
  t('Dvojhviezda', 'Binary stars'),
  t('Trojuholník', 'Three-body triangle'),
  t('Prelet kométy', 'Comet flyby'),
];
const tag = (id) => 'B' + String(id).padStart(2, '0');
$('#app').innerHTML = `
<header class="row">
<svg width="48" height="42" viewBox="0 0 52 46" fill="none" stroke="#ffbf6a" stroke-width="2.4" aria-hidden="true"><circle cx="25" cy="24" r="13"/><ellipse cx="25" cy="24" rx="26" ry="7" transform="rotate(-34 25 24)"/><circle cx="7" cy="37" r="3" fill="#ffbf6a"/><path d="M37 9l8-5-3 9Z" fill="#fff4cd" stroke="#fff4cd"/></svg>
<h1>Orbit <span>Workshop</span></h1>
<select id="preset" class="push" aria-label="${t('Sústava', 'System')}">${titles.map((v, i) => '<option value="' + i + '">' + v + '</option>').join('')}<option value="4" disabled>${t('Vlastná', 'Custom')}</option></select>

<button id="reset" aria-label="${t('Obnoviť', 'Reset')}">↺ <span>${t('Obnoviť', 'Reset')}</span></button></header>
<div class="inside">
<div class="desk">
<div class="view">
<canvas id="space" tabindex="0" aria-label="${t('Gravitačná simulácia. Ťahom vypustíš teleso.', 'Gravity simulation. Drag to launch a body.')}"></canvas>
<div class="stageInfo"><span id="state"></span><span id="time"></span></div>
<div class="zoom"><button id="plus" aria-label="${t('Priblížiť', 'Zoom in')}">+</button><button id="minus" aria-label="${t('Vzdialiť', 'Zoom out')}">−</button></div>
<button id="home">${t('Celok', 'Fit')}</button>
</div>

<div class="bar row"><button id="run" class="primary"></button>
<button id="step">${t('Krok', 'Step')}</button><button id="reverse" aria-pressed="false" aria-label="${t('Obrátiť čas', 'Reverse time')}">⇄ <span>${t('Obrátiť čas', 'Reverse')}</span></button>
<select id="rate" aria-label="${t('Tempo', 'Playback rate')}"><option value=".25">¼×</option><option value="1" selected>1×</option><option value="4">4×</option><option value="12">12×</option></select>
<button id="rollback" class="push" hidden>↶ ${t('Pred manéver', 'Undo burn')}</button>
<button id="frame" class="push">${t('Ťažisko', 'Barycentre')}</button>
</div>
</div>
<aside>
 <div class="row objectRow">
   <h2>${t('Teleso', 'Body')}</h2>
   <select id="object" aria-label="${t('Vybrať teleso', 'Select body')}"></select>
   <button id="add" class="push">+ ${t('Teleso', 'Body')}</button>
 </div>
 <div class="switcher">
  <button id="properties" aria-pressed="true" aria-controls="editor">${t('Vlastnosti', 'Properties')}</button>
  <button id="navigator" aria-pressed="false" aria-controls="planner">Δv · ${t('Manéver', 'Manoeuvre')}</button>
 </div>
 <div id="editor">
  <div class="form"><label>${t('Hmotnosť', 'Mass')}<input id="mass" type="number" step=".01" min=".01" max="500"></label><label>${t('Rýchlosť', 'Speed')}<output id="speed"></output></label>
<label>X<input type="number" id="x" step="any" min="-1000000" max="1000000"></label>
  <label>Y<input type="number" id="y" step="any" min="-1000000" max="1000000"></label>
  <label>Vx<input type="number" id="vx" step=".01" min="-1000" max="1000"></label>
<label>Vy<input type="number" id="vy" step=".01" min="-1000" max="1000"></label></div>
<div class="row"><button id="apply">${t('Nastaviť', 'Apply')}</button><button id="drop" class="push">${t('Odobrať', 'Remove')}</button></div>

  <div class="diagnose"><h2>${t('Energia', 'Energy')}</h2><strong id="energy"></strong>
<canvas id="chart" width="450" height="90" aria-label="${t('Relatívna zmena energie', 'Relative energy change')}"></canvas>
<span class="mono" id="drift"></span></div>

 </div>
 <div id="planner" hidden>
  <div class="row targetRow"><label for="target">${t('Porovnať s telesom', 'Compare with')}</label><select class="push" id="target"></select></div>
  <div class="slider"><label for="burn">${t('Čas do impulzu', 'Delay to impulse')}</label><output id="delay"></output>
  <input id="burn" type="range" min="0" max="144" step="1" value="36"></div>
  <div class="slider"><label for="along">Δv · ${t('V smere pohybu', 'Along velocity')}</label><output id="forward"></output>
   <input id="along" type="range" min="-3" max="3" step=".05" value="1.25"></div>
  <div class="slider"><label for="left">Δv · ${t('Kolmo doľava', 'Left of velocity')}</label><output id="side"></output>
   <input id="left" type="range" min="-3" max="3" step=".05" value="0"></div>
  <div id="failed" role="status" hidden></div>
  <div id="solution">
   <div class="row"><strong>${t('Vzdialenosť', 'Separation')}</strong><span id="cost" class="push"></span></div>
   <div id="plot"><svg aria-hidden="true" viewBox="0 0 336 87" preserveAspectRatio="none"></svg>
    <input id="seek" type="range" min="0" max="${intervals}" step="1" aria-label="${t('Čas merania od teraz', 'Measurement time from now')}"></div>
   <div class="labels"><b id="when"></b><span id="old"></span><span id="proposed"></span></div>
   <div class="row samples">
    <span>${t('Min. po Δv', 'Min. after Δv')}</span>
   <button id="baselineMin" aria-label="${t('Najbližšia vzorka pôvodnej dráhy', 'Original closest sample')}"></button>
   <button id="closest" aria-label="${t('Najbližšia vzorka návrhu', 'Proposed closest sample')}"></button>
   </div>
  </div>
  <div class="row actions"><button id="commit" class="primary">${t('Vykonať manéver', 'Apply manoeuvre')}</button><button id="report">CSV ↓</button><button id="neutral" aria-label="${t('Vynulovať zmenu rýchlosti', 'Zero velocity change')}">Δv 0</button></div>
  <p id="legend">${t('Potiahni šípku pri oranžovej značke. Plná čiara je návrh, prerušovaná pôvodná dráha. Potvrdením preskočíš do času impulzu.', 'Drag the arrow by the orange diamond. Solid shows the proposal, dashed the original. Apply jumps to the impulse.')}</p>
 </div>
 <div class="check"><label><input id="track" type="checkbox"> ${t('Sledovať', 'Track body')}</label><label><input type="checkbox" checked id="predict"> ${t('Predpoveď', 'Predict')}</label>
<label><input id="grid" type="checkbox" checked> ${t('Mriežka', 'Grid')}</label><label><input id="trail" type="checkbox" checked> ${t('Stopa', 'History')}</label></div>

</aside>
</div>
<p class="instructions">${t('Ťahom do voľného priestoru vypustíš teleso. Pridať ho môžeš aj cez + Teleso a zadať súradnice. Cez Δv si vyskúšaš manéver.', 'Drag in empty space to launch a body, or add one and edit X and Y. Choose Δv to preview a manoeuvre.')}</p>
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
let planning = false,
  proposal = null,
  recovery = null,
  handle = null;
function refreshObjects() {
  const chosen = $('#target').value === '' ? -1 : +$('#target').value;
  const choices = world.bodies.map((b, i) => ({ i, b })).filter(({ i }) => i !== selected);
  $('#navigator').disabled = !choices.length;
  $('#target').innerHTML = choices
    .map(({ i, b }) => `<option value="${i}">${tag(b.id)}</option>`)
    .join('');
  if (!choices.length) {
    closePlan();
    return;
  }
  $('#target').value = choices.some((p) => p.i === chosen)
    ? chosen
    : (choices.find((p) => p.i > selected) ?? choices[0]).i;
}
function closePlan() {
  planning = false;
  proposal = null;
  handle = null;
  $('#properties').setAttribute('aria-pressed', 'true');
  $('#navigator').setAttribute('aria-pressed', 'false');
  $('#editor').hidden = false;
  $('#planner').hidden = true;
  $('#predict').disabled = false;
}
function closeAndDraw() {
  closePlan();
  project();
  render();
}
function openPlan() {
  if (world.bodies.length < 2) return;
  aim = null;
  pause();
  planning = true;
  sign = 1;
  showState();
  $('#properties').setAttribute('aria-pressed', 'false');
  $('#navigator').setAttribute('aria-pressed', 'true');
  $('#editor').hidden = true;
  $('#planner').hidden = false;
  $('#predict').disabled = true;
  project();
  compute();
}
function signed(v) {
  return (v > 0 ? '+' : '') + v.toFixed(2);
}
function compute() {
  if (!planning) return;
  const along = Number($('#along').value),
    left = Number($('#left').value),
    burn = Number($('#burn').value);
  $('#delay').textContent = '+' + (burn * interval).toFixed(3) + ' t';
  $('#forward').textContent = signed(along);
  $('#side').textContent = signed(left);
  $('#cost').textContent = '|Δv| ' + Math.hypot(along, left).toFixed(2);
  try {
    proposal = plan(world, { subject: selected, target: +$('#target').value, burn, along, left });
    $('#seek').value = proposal.proposedMin;
    $('#closest').textContent =
      proposal.paths.proposed[proposal.proposedMin].distance.toFixed(3) + ' u';
    $('#baselineMin').textContent =
      proposal.paths.reference[proposal.referenceMin].distance.toFixed(3) + ' u';
    $('#baselineMin').title = t(
      'Pôvodná dráha, najmenšia vzdialenosť po čase impulzu',
      'Original route, smallest sampled separation from impulse onward'
    );
    $('#closest').title = t(
      'Najmenšia vzdialenosť po impulze vo vzorkách',
      'Smallest sampled separation from impulse onward'
    );
    scrub();
  } catch {
    proposal = null;
    $('#failed').textContent = t(
      'Mimo rozsahu simulácie. Zníž čas alebo rýchlosť.',
      'Outside simulation limits. Reduce delay or speed.'
    );
  }
  $('#solution').hidden = !proposal;
  $('#failed').hidden = !!proposal;
  $('#commit').disabled = !proposal || (along === 0 && left === 0);
  $('#report').disabled = !proposal;
  render();
}
function scrub() {
  if (!proposal) return;
  const { paths, burn } = proposal;
  const index = Number($('#seek').value);
  proposal.index = index;
  $('#closest').setAttribute('aria-pressed', String(index === proposal.proposedMin));
  $('#baselineMin').setAttribute('aria-pressed', String(index === proposal.referenceMin));
  const original = paths.reference[index].distance,
    changed = paths.proposed[index].distance;
  $('#when').textContent = '+' + (index * interval).toFixed(3) + ' t';
  $('#old').textContent = original.toFixed(3) + ' u';
  $('#proposed').textContent = changed.toFixed(3) + ' u';
  $('#seek').setAttribute(
    'aria-valuetext',
    $('#when').textContent +
      ' · ' +
      t('Pôvodne ', 'Before ') +
      $('#old').textContent +
      ' · ' +
      t('Návrh ', 'Proposed ') +
      $('#proposed').textContent
  );
  const height = Math.max(
    0.001,
    ...paths.reference.map((s) => s.distance),
    ...paths.proposed.map((s) => s.distance)
  );
  const x = (i) => 8 + (320 * i) / intervals,
    y = (d) => 79 - (72 * d) / height;
  const line = (arr) =>
    arr.map((s, i) => x(i).toFixed(2) + ',' + y(s.distance).toFixed(2)).join(' ');
  $('#plot svg').innerHTML = `<path d="M8 7H328M8 43H328M8 79H328" stroke="#30455b"/>
 <path d="M${x(burn)} 4V83" stroke="#ffbf6a" stroke-dasharray="2 3"/>
 <polyline fill="none" stroke="#7be0ee" stroke-width="2" stroke-dasharray="4 4" points="${line(paths.reference)}"/>
 <polyline fill="none" stroke="#ffbf6a" stroke-width="2.4" points="${line(paths.proposed)}"/>
 <path d="M${x(index)} 2V85" stroke="#edeeff"/>
 <circle r="4" cx="${x(index)}" cy="${y(original)}" fill="#7be0ee" stroke="#111a24"/>
 <circle r="4" cx="${x(index)}" cy="${y(changed)}" fill="#ffbf6a" stroke="#111a24"/>`;
}
$('#properties').onclick = closeAndDraw;
$('#navigator').onclick = openPlan;
for (const id of ['#burn', '#along', '#left', '#target']) $(id).oninput = compute;
$('#neutral').onclick = () => {
  $('#along').value = 0;
  $('#left').value = 0;
  compute();
};
$('#seek').oninput = () => {
  scrub();
  render();
};
$('#baselineMin').onclick = () => {
  if (proposal) {
    $('#seek').value = proposal.referenceMin;
    scrub();
    render();
  }
};
$('#closest').onclick = () => {
  if (proposal) {
    $('#seek').value = proposal.proposedMin;
    scrub();
    render();
  }
};
$('#report').onclick = () => {
  if (proposal) download('manoeuvre.csv', comparisonCSV(proposal), 'text/csv;charset=utf-8');
};
function clearRecovery() {
  recovery = null;
  $('#rollback').hidden = true;
}
$('#commit').onclick = () => {
  if (!proposal) return;
  recovery = { before: validate(world), selected, preset: $('#preset').value };
  world = validate(proposal.checkpoint);
  closePlan();
  $('#rollback').hidden = false;
  $('#preset').value = '4';
  baselineHere();
};
$('#rollback').onclick = () => {
  if (!recovery) return;
  world = recovery.before;
  selected = recovery.selected;
  $('#preset').value = recovery.preset;
  sign = 1;
  closePlan();
  clearRecovery();
  baselineHere();
};
function form() {
  const o = body();
  $('#object').innerHTML = world.bodies
    .map((b, i) => '<option value="' + i + '">B' + String(b.id).padStart(2, '0') + '</option>')
    .join('');
  $('#object').value = selected;
  $('#object').style.color = colour(o.id);
  refreshObjects();
  $('#mass').value = o.mass;
  $('#x').value = digits(o.x);
  $('#y').value = digits(o.y);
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
  for (const id of ['#mass', '#x', '#y', '#vx', '#vy', '#apply']) $(id).disabled = playing;
}
function render() {
  if ($('#track').checked) view.center(body().x, body().y);
  view.render(
    world,
    selected,
    projection,
    $('#trail').checked ? trails : new Map(),
    aim,
    $('#grid').checked,
    proposal
  );
  $('#time').textContent = 't  ' + world.time.toFixed(3);
  $('#speed').textContent = Math.hypot(body().vx, body().vy).toFixed(3);
  if (playing) {
    $('#x').value = digits(body().x);
    $('#y').value = digits(body().y);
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
  if (history.length) {
    curve.beginPath();
    curve.arc(history.length > 1 ? 445 : 5, 45 - (40 * history.at(-1)) / max, 4, 0, Math.PI * 2);
    curve.fillStyle = '#ffce79';
    curve.fill();
  }
}
function project() {
  projection = $('#predict').checked
    ? forecast(world, world.bodies.length > 9 ? 120 : 218, 4, sign)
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
  closePlan();
  clearRecovery();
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
    closePlan();
    clearRecovery();
    selected = Math.min(selected, world.bodies.length - 1);
    $('#preset').value = '4';
    baselineHere();
  } catch {
    toast(t('Skontroluj hmotnosť, polohu a rýchlosť.', 'Check mass, position and velocity.'));
    form();
  }
}
function selectBody(index) {
  cancelHandle();
  selected = index;
  form();
  if (planning) compute();
  else render();
}
$('#object').onchange = (e) => {
  selectBody(+e.target.value);
};
$('#apply').onclick = () => {
  const next = validate(world),
    o = next.bodies[selected];
  for (const key of ['mass', 'x', 'y', 'vx', 'vy']) {
    const val = $('#' + key).value;
    if (val === '') {
      form();
      return;
    }
    if (key === 'mass' || Number(val) !== digits(o[key])) o[key] = Number(val);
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
  const extra = proposal
    ? proposal.paths.proposed.flatMap((s) => [s.position, s.target].map(([x, y]) => ({ x, y })))
    : [];
  view.fit([...world.bodies, ...extra]);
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
  closePlan();
  sign = -sign;
  showState();
  trails.clear();
  project();
  render();
};
$('#run').onclick = () => {
  if (planning) closeAndDraw();
  if (playing) pause();
  else {
    playing = true;
    last = performance.now();
    showState();
  }
};
$('#step').onclick = () => {
  closePlan();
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
function startHandle(p, e) {
  if (!proposal) return false;
  const start = view.project(proposal.paths.proposed[proposal.burn].position);
  const [vx, vy] = proposal.vector;
  const distance = (point) => Math.hypot(p[0] - point[0], p[1] - point[1]);
  if (
    distance(start) > 20 &&
    distance([start[0] + vx * arrowScale, start[1] - vy * arrowScale]) > 20
  )
    return false;
  const craft = proposal.checkpoint.bodies[selected];
  const basis = impulse({ ...craft, vx: craft.vx - vx, vy: craft.vy - vy }, 1, 0);
  handle = {
    id: e.pointerId,
    start,
    from: p,
    basis,
    along: $('#along').value,
    left: $('#left').value,
  };
  space.setPointerCapture(e.pointerId);
  return true;
}
function dragHandle(e) {
  if (!handle || e.pointerId !== handle.id) return;
  const [x, y] = view.local(e);
  if (Math.hypot(x - handle.from[0], y - handle.from[1]) < 3) return;
  const dx = (x - handle.start[0]) / arrowScale,
    dy = (handle.start[1] - y) / arrowScale;
  const [ux, uy] = handle.basis;
  $('#along').value = clamp(dx * ux + dy * uy, -3, 3);
  $('#left').value = clamp(-dx * uy + dy * ux, -3, 3);
  compute();
}
function cancelHandle() {
  if (!handle) return;
  $('#along').value = handle.along;
  $('#left').value = handle.left;
  handle = null;
  compute();
}
space.onpointerdown = (e) => {
  if (aim || handle || e.button !== 0) return;
  const p = view.local(e),
    hit = world.bodies.findIndex((b) => view.hit(p, b));
  if (startHandle(p, e)) return;
  if (hit !== -1) {
    selectBody(hit);
    return;
  }
  if (planning) return;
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
  if (handle) {
    dragHandle(e);
    return;
  }
  if (!aim || aim.id !== e.pointerId) return;
  aim.b = view.local(e);
  const candidate = validate(world);
  candidate.bodies.push(launch());
  aim.predict = forecast(candidate, 106, 5, sign).at(-1);
  render();
};
space.onpointerup = (e) => {
  if (handle?.id === e.pointerId) {
    dragHandle(e);
    handle = null;
    return;
  }
  if (!aim || aim.id !== e.pointerId) return;
  aim.b = view.local(e);
  const next = launch(),
    moved = Math.hypot(aim.a[0] - aim.b[0], aim.a[1] - aim.b[1]);
  aim = null;
  if (moved > 4) extra(next);
  else render();
};
space.onpointercancel = space.onlostpointercapture = (e) => {
  if (handle?.id === e.pointerId) cancelHandle();
  if (aim) {
    aim = null;
    render();
  }
};
space.onkeydown = (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
  const buttons = {
    Space: '#run',
    Period: '#step',
    KeyM: '#navigator',
    Escape: '#properties',
    KeyF: '#home',
    Equal: '#plus',
    Minus: '#minus',
  };
  if (e.code === 'Escape' && handle) {
    cancelHandle();
    e.preventDefault();
    return;
  }
  if (e.code === 'Escape' && aim) {
    aim = null;
    render();
    e.preventDefault();
    return;
  }
  if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    selectBody(
      (selected + (e.code === 'ArrowLeft' ? -1 : 1) + world.bodies.length) % world.bodies.length
    );
    return;
  }
  if (Object.hasOwn(buttons, e.code)) {
    e.preventDefault();
    $(buttons[e.code]).click();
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
