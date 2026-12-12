import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advance,
  forecast,
  energy,
  center,
  momentum,
  system,
  validate,
  orbitSpeed,
  dt,
  csv,
} from '../src/physics.ts';
const near = (a, b, tol = 1e-8) => assert.ok(Math.abs(a - b) < tol, a + ' vs ' + b);
test('free particle drifts at constant speed', () => {
  const w = { time: 0, bodies: [{ id: 1, mass: 1, x: 0, y: 2, vx: 3, vy: -2 }] };
  advance(w, 384);
  near(w.bodies[0].x, 3);
  near(w.bodies[0].y, 0);
  near(w.time, 1);
});
test('paired kicks preserve net momentum and angular momentum', () => {
  for (let i = 0; i < 4; i++) {
    const w = system(i),
      before = momentum(w);
    advance(w, 1024);
    const after = momentum(w);
    near(before.vx, after.vx);
    near(before.vy, after.vy);
    near(before.L, after.L);
  }
});
test('negative steps reverse the trajectory', () => {
  const w = system(0),
    start = validate(w);
  advance(w, 400);
  advance(w, 400, -1);
  for (let i = 0; i < w.bodies.length; i++)
    for (const key of ['x', 'y', 'vx', 'vy']) near(w.bodies[i][key], start.bodies[i][key]);
  near(w.time, 0);
});
test('forecast matches the integrated future without advancing the present', () => {
  const w = system(1),
    future = forecast(w, 60, 8);
  assert.equal(w.time, 0);
  advance(w, 60 * 8);
  w.bodies.forEach((b, i) => {
    near(b.x, future[i].at(-1)[0]);
    near(b.y, future[i].at(-1)[1]);
  });
});
test('long binary run has small relative energy drift', () => {
  const w = system(1);
  w.bodies.pop();
  center(w);
  const e = energy(w);
  advance(w, 32768);
  near(energy(w) / e, 1, 1e-6);
  near(Math.hypot(w.bodies[0].x, w.bodies[0].y), 1.25, 0.0002);
});
test('overlapping softened bodies remain finite', () => {
  const w = system(2);
  w.bodies.forEach((b) => {
    b.x = b.y = 0;
  });
  advance(w, 12);
  assert.ok(Number.isFinite(energy(w)));
  assert.equal(orbitSpeed(30, 0), 0);
});
test('rotation-symmetric initial condition', () => {
  const w = system(2);
  advance(w, Math.round(1 / dt));
  for (const b of w.bodies) near(Math.hypot(b.x, b.y), 2, 0.0002);
});
test('rejects invalid files and unbounded step counts', () => {
  const w = system(0);
  assert.throws(() => validate({ time: 0, bodies: [] }));
  assert.throws(() => advance(w, 65537));
  assert.throws(() => forecast(w, 10000000));
  w.bodies[1].id = 1;
  assert.throws(() => validate(w));
  w.bodies[1].id = 2;
  w.bodies[1].x = Infinity;
  assert.throws(() => validate(w));
});
test('trajectory CSV has fixed time samples and one row per body', () => {
  const w = system(3),
    data = csv(w);
  assert.equal(data.trim().split('\r\n').length, 1 + w.bodies.length * 385);
  assert.equal(w.time, 0);
});
