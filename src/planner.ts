import type { World, Body } from './physics.ts';
import { advance, dt, validate } from './physics.ts';

export const intervals = 192,
  stride = 4;
export const interval = dt * stride;
type Config = { subject: number; target: number; burn: number; along: number; left: number };
type Point = [number, number];
type Sample = { position: Point; target: Point; distance: number };
type Paths = { reference: Sample[]; proposed: Sample[] };

/** The first axis follows the instantaneous velocity in the simulation's
 * inertial frame. The second is rotated 90 degrees counterclockwise in-plane. */
export function impulse(body: Body, along: number, left: number): Point {
  const speed = Math.hypot(body.vx, body.vy);
  const x = speed > 1e-12 ? body.vx / speed : 1,
    y = speed > 1e-12 ? body.vy / speed : 0;
  return [along * x - left * y, along * y + left * x];
}
function sample(w: World, opts: Config): Sample {
  const a = w.bodies[opts.subject],
    b = w.bodies[opts.target];
  return { position: [a.x, a.y], target: [b.x, b.y], distance: Math.hypot(a.x - b.x, a.y - b.y) };
}

/** Compare two independent N-body integrations at the same sample times.
 * The target reacts to the moving subject in the proposed trajectory. */
export function plan(state: World, options: Config) {
  const reference = validate(state),
    proposed = validate(state);
  const { subject, target, burn, along, left } = options;
  const legal = (i: number) => Number.isInteger(i) && i >= 0 && i < reference.bodies.length;
  if (
    !legal(subject) ||
    !legal(target) ||
    subject === target ||
    !Number.isInteger(burn) ||
    burn < 0 ||
    burn > 144 ||
    !Number.isFinite(along) ||
    !Number.isFinite(left) ||
    Math.abs(along) > 3 ||
    Math.abs(left) > 3
  )
    throw Error('burn');
  const paths: Paths = { reference: [], proposed: [] };
  let vector: Point = [0, 0],
    checkpoint: World | undefined;
  let referenceMin = burn,
    proposedMin = burn;
  for (let i = 0; i <= intervals; i++) {
    if (i === burn) {
      const craft = proposed.bodies[subject];
      vector = impulse(craft, along, left);
      craft.vx += vector[0];
      craft.vy += vector[1];
      checkpoint = validate(proposed);
    }
    paths.reference.push(sample(reference, options));
    paths.proposed.push(sample(proposed, options));
    if (i >= burn) {
      if (paths.reference[i].distance < paths.reference[referenceMin].distance) referenceMin = i;
      if (paths.proposed[i].distance < paths.proposed[proposedMin].distance) proposedMin = i;
    }
    if (i < intervals) {
      advance(reference, stride);
      advance(proposed, stride);
    }
  }
  if (!checkpoint) throw Error('burn position');
  validate(reference);
  validate(proposed);
  return {
    ids: [state.bodies[subject].id, state.bodies[target].id],
    start: state.time,
    burn,
    vector,
    checkpoint,
    paths,
    referenceMin,
    proposedMin,
  };
}
export type Plan = ReturnType<typeof plan>;
export function comparisonCSV(result: Plan) {
  const fixed = (n: number) => n.toFixed(9);
  const rows = [
    'time,subject,target,burn,dvx,dvy,base_x,base_y,base_target_x,base_target_y,base_distance,plan_x,plan_y,plan_target_x,plan_target_y,plan_distance',
  ];
  for (let i = 0; i <= intervals; i++) {
    const columns = (s: Sample) => [...s.position, ...s.target, s.distance].map(fixed);
    const firing = i === result.burn;
    rows.push(
      [
        fixed(result.start + i * interval),
        ...result.ids,
        +firing,
        ...(firing ? result.vector : [0, 0]).map(fixed),
        ...columns(result.paths.reference[i]),
        ...columns(result.paths.proposed[i]),
      ].join(',')
    );
  }
  return rows.join('\r\n') + '\r\n';
}
