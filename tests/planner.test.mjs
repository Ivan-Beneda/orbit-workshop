import assert from 'node:assert/strict';
import test from 'node:test';
import { system, advance, validate } from '../src/physics.ts';
import { intervals, stride, interval, plan, comparisonCSV, impulse } from '../src/planner.ts';
const opts = { subject: 1, target: 2, along: 0.8, left: -0.3, burn: 24 };
const close = (a, b, tol = 1e-10) => assert.ok(Math.abs(a - b) < tol, 'Expected ' + a + ' ≈ ' + b);
test('The velocity frame rotates with the subject, and falls back to +X at rest', () => {
  assert.deepEqual(impulse({ vx: 0, vy: 1 }, 1.25, 2), [-2, 1.25]);
  assert.deepEqual(impulse({ vx: 0, vy: 0 }, 1.25, 2), [1.25, 2]);
  for (let j = 0; j < 20; j++)
    close(
      Math.hypot(...impulse({ vx: Math.cos(j), vy: Math.sin(j) }, 0.8, -0.3)),
      Math.hypot(0.8, 0.3)
    );
});
test('Impulse and preview never edit the input. Checkpoint is the post-burn state at the scheduled time', () => {
  const state = system(0),
    saved = validate(state),
    p = plan(state, opts);
  assert.deepEqual(state, saved);
  assert.equal(p.burn, 24);
  const w = validate(state);
  for (let i = 0; i < opts.burn; i++) advance(w, stride);
  close(p.checkpoint.time, 0.25);
  for (let i = 0; i < w.bodies.length; i++) {
    const a = w.bodies[i],
      b = p.checkpoint.bodies[i];
    close(a.x, b.x);
    close(a.y, b.y);
    close(b.vx - a.vx, i === opts.subject ? p.vector[0] : 0);
    close(b.vy - a.vy, i === opts.subject ? p.vector[1] : 0);
  }
  assert.deepEqual(p.paths.reference.slice(0, 25), p.paths.proposed.slice(0, 25));
  assert.notDeepEqual(p.paths.reference[26].target, p.paths.proposed[26].target);
});
test('The committed world exactly reproduces the sampled proposal for four systems', () => {
  for (let i = 0; i < 4; i++) {
    const p = plan(system(i), opts),
      w = validate(p.checkpoint);
    for (let j = opts.burn; j <= intervals; j++) {
      const a = w.bodies[opts.subject],
        b = w.bodies[opts.target];
      const sample = p.paths.proposed[j];
      assert.deepEqual(sample.position, [a.x, a.y]);
      assert.deepEqual(sample.target, [b.x, b.y]);
      close(sample.distance, Math.hypot(a.x - b.x, a.y - b.y));
      advance(w, stride);
    }
    for (const name of ['reference', 'proposed']) {
      const samples = p.paths[name],
        min = p[name + 'Min'];
      assert.equal(
        samples[min].distance,
        Math.min(...samples.slice(p.burn).map((s) => s.distance))
      );
      assert.ok(min >= p.burn);
    }
  }
});
test('Zero delta-v gives identical solutions through the horizon. Export uses signed components only on the burn row', () => {
  const state = system(1);
  const z = plan(state, { ...opts, along: 0, left: 0, burn: 144 });
  assert.deepEqual(z.paths.reference, z.paths.proposed);
  const p = plan(state, { ...opts, burn: 0 });
  const [head, ...rows] = comparisonCSV(p)
    .trim()
    .split('\r\n')
    .map((l) => l.split(','));
  assert.equal(head.length, 16);
  assert.equal(rows.length, 193);
  rows.forEach((s, i) => {
    assert.equal(s.length, 16);
    close(+s[0], state.time + i * interval, 1e-8);
    assert.equal(+s[3], Number(i === 0));
    close(+s[4], i === 0 ? p.vector[0] : 0, 1e-8);
    close(+s[15], Math.hypot(+s[11] - s[13], +s[12] - s[14]), 1e-8);
  });
});
test('Invalid subject, target, time or velocity is rejected before use', () => {
  for (const item of [
    { subject: 2 },
    { target: 8 },
    { target: 1.5 },
    { burn: -1 },
    { burn: 145 },
    { burn: 0.25 },
    { along: NaN },
    { left: Infinity },
    { left: -4 },
  ])
    assert.throws(() => plan(system(0), { ...opts, ...item }));
  const w = system(0);
  w.time = 1e6;
  assert.throws(() => plan(w, opts));
});
