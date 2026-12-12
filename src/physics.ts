/** Dimensionless units, G = 1. Softening is part of both force and potential. */
export type Body = { id: number; mass: number; x: number; y: number; vx: number; vy: number };
export type World = { time: number; bodies: Body[] };
export const epsilon = 0.085,
  dt = 1 / 384,
  limit = 14;
const eps2 = epsilon * epsilon;
const finite = (n: number, bound: number) => Number.isFinite(n) && Math.abs(n) <= bound;
export function validate(data: unknown): World {
  if (!data || typeof data !== 'object') throw Error('format');
  const { time, bodies } = data as World;
  if (!finite(time, 1e6) || !Array.isArray(bodies) || !bodies.length || bodies.length > limit)
    throw Error('bounds');
  const seen = new Set();
  return {
    time,
    bodies: bodies.map(({ id, mass, x, y, vx, vy }) => {
      if (
        !Number.isInteger(id) ||
        id < 1 ||
        id > 999999 ||
        seen.has(id) ||
        !finite(mass, 500) ||
        mass < 0.01 ||
        !finite(x, 1e6) ||
        !finite(y, 1e6) ||
        !finite(vx, 1000) ||
        !finite(vy, 1000)
      )
        throw Error('body');
      seen.add(id);
      return { id, mass, x, y, vx, vy };
    }),
  };
}
export function momentum(w: World) {
  let x = 0,
    y = 0,
    vx = 0,
    vy = 0,
    total = 0,
    L = 0;
  for (const b of w.bodies) {
    total += b.mass;
    x += b.mass * b.x;
    y += b.mass * b.y;
    vx += b.mass * b.vx;
    vy += b.mass * b.vy;
    L += b.mass * (b.x * b.vy - b.y * b.vx);
  }
  return { total, x: x / total, y: y / total, vx, vy, L };
}
export function center(w: World) {
  const m = momentum(w);
  for (const p of w.bodies) {
    p.x -= m.x;
    p.y -= m.y;
    p.vx -= m.vx / m.total;
    p.vy -= m.vy / m.total;
  }
  return w;
}
export function energy(w: World) {
  let k = 0,
    v = 0;
  for (let i = 0; i < w.bodies.length; i++) {
    const a = w.bodies[i];
    k += 0.5 * a.mass * (a.vx * a.vx + a.vy * a.vy);
    for (let j = 0; j < i; j++) {
      const b = w.bodies[j];
      v -= (a.mass * b.mass) / Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + eps2);
    }
  }
  return k + v;
}
function kick(bodies: Body[], t: number) {
  for (let i = 0; i < bodies.length; i++)
    for (let j = 0; j < i; j++) {
      const a = bodies[i],
        b = bodies[j],
        x = b.x - a.x,
        y = b.y - a.y;
      const rr = x * x + y * y + eps2,
        f = t / (rr * Math.sqrt(rr));
      a.vx += x * f * b.mass;
      a.vy += y * f * b.mass;
      b.vx -= x * f * a.mass;
      b.vy -= y * f * a.mass;
    }
}
export function advance(w: World, steps: number, sign = 1) {
  if (!Number.isInteger(steps) || steps < 0 || steps > 65536 || (sign !== -1 && sign !== 1))
    throw Error('step');
  if (steps === 0) return;
  const h = dt * sign;
  // Leapfrog kick–drift–kick. Adjacent half-kicks share the same positions.
  kick(w.bodies, h * 0.5);
  for (let i = 0; i < steps; i++) {
    for (const a of w.bodies) {
      a.x += a.vx * h;
      a.y += a.vy * h;
    }
    kick(w.bodies, i === steps - 1 ? h * 0.5 : h);
  }
  w.time += h * steps;
}
export function forecast(state: World, samples = 330, stride = 8, sign = 1) {
  if (
    !Number.isInteger(samples) ||
    samples < 1 ||
    samples > 2048 ||
    !Number.isInteger(stride) ||
    stride < 1 ||
    stride > 32
  )
    throw Error('forecast');
  const w = validate(state);
  const paths = w.bodies.map((p) => [[p.x, p.y]]);
  for (let j = 0; j < samples; j++) {
    advance(w, stride, sign);
    w.bodies.forEach((b, i) => paths[i].push([b.x, b.y]));
  }
  return paths;
}
export function csv(state: World, sign = 1) {
  const paths = forecast(state, 384, 4, sign);
  const rows = ['time,id,mass,x,y'];
  for (let j = 0; j < paths[0].length; j++)
    state.bodies.forEach((p, i) => {
      rows.push(
        [
          (state.time + j * 4 * dt * sign).toFixed(7),
          p.id,
          p.mass,
          ...paths[i][j].map((n) => n.toFixed(8)),
        ].join(',')
      );
    });
  return rows.join('\r\n') + '\r\n';
}
export function orbitSpeed(mass: number, distance: number) {
  return Math.sqrt((mass * distance * distance) / Math.pow(distance * distance + eps2, 1.5));
}
export function system(id: number): World {
  const w: World = { time: 0, bodies: [] };
  const add = (mass: number, x: number, y: number, vx: number, vy: number) =>
    w.bodies.push({ id: w.bodies.length + 1, mass, x, y, vx, vy });
  const orbit = (mass: number, d: number, angle: number, parent: number, ratio = 1) => {
    const v = orbitSpeed(parent, d) * ratio,
      c = Math.cos(angle),
      s = Math.sin(angle);
    add(mass, d * c, d * s, -v * s, v * c);
  };
  switch (id) {
    case 0:
      add(82, 0, 0, 0, 0);
      orbit(0.12, 1.08, -1.06, 82);
      orbit(0.26, 1.85, 0.88, 82, 0.94);
      orbit(0.7, 2.7, 2.51, 82, 1.03);
      orbit(0.09, 3.54, -2.62, 82, 0.75);
      break;
    case 1: {
      const v = orbitSpeed(64, 2.5) * 0.5;
      add(32, -1.25, 0, 0, -v);
      add(32, 1.25, 0, 0, v);
      orbit(0.14, 3.4, 1.4, 64);
      break;
    }
    case 2: {
      const r = 2,
        m = 8,
        v = Math.sqrt((3 * m * r * r) / Math.pow(3 * r * r + eps2, 1.5));
      for (let i = 0; i < 3; i++) {
        const a = (i * 2 * Math.PI) / 3;
        add(m, r * Math.cos(a), r * Math.sin(a), -v * Math.sin(a), v * Math.cos(a));
      }
      break;
    }
    case 3:
      add(50, 0, 0, 0, 0);
      orbit(0.1, 2.4, 0.15, 50);
      add(0.08, -3.3, 1.62, 6, -0.41);
      break;
    default:
      throw Error('preset');
  }
  return center(w);
}
