export const arrowScale = 33;
export const colours = [
  '#ffbd67',
  '#73e4e6',
  '#9a9bfe',
  '#ff855b',
  '#dfce94',
  '#c99be8',
  '#baf88d',
  '#df658b',
  '#a5d5ff',
];
export const colour = (i) => colours[(i - 1) % colours.length];
const tau = Math.PI * 2;
function orb(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}
function gradient(g, x, y, w, a, b) {
  const shade = g.createRadialGradient(x, y, 0, x, y, w);
  shade.addColorStop(0, a);
  shade.addColorStop(1, b);
  orb(g, x, y, w, shade);
}
function stars(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  // Paint a small fixed dust plate once per resize. Fine point stars are added at full resolution.
  const plate = document.createElement('canvas');
  plate.width = Math.max(2, Math.ceil(w / 3));
  plate.height = Math.max(2, Math.ceil(h / 3));
  const paint = plate.getContext('2d'),
    img = paint.createImageData(plate.width, plate.height);
  let state = 31311;
  const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  const patch = Float32Array.from({ length: 65536 }, rnd);
  const grain = (x, y) => patch[(x & 255) + 256 * (y & 255)];
  const smooth = (t) => t * t * (3 - 2 * t);
  function cloud(x, y) {
    const u = Math.floor(x),
      v = Math.floor(y),
      a = smooth(x - u),
      b = smooth(y - v);
    return (
      ((1 - a) * grain(u, v) + a * grain(u + 1, v)) * (1 - b) +
      ((1 - a) * grain(u, v + 1) + a * grain(u + 1, v + 1)) * b
    );
  }
  for (let y = 0; y < plate.height; y++)
    for (let x = 0; x < plate.width; x++) {
      const i = 4 * (y * plate.width + x),
        u = x / plate.width,
        v = y / plate.height;
      let f = 3.4,
        weight = 0.43,
        noise = 0;
      for (let n = 0; n < 6; n++) {
        noise += weight * cloud(34 + u * f * 1.5, 17 + v * f);
        f *= 2.26;
        weight *= 0.6;
      }
      const ridge = v - 0.82 + 0.63 * u + 0.28 * (noise - 0.54);
      const glow = Math.exp(-10 * ridge * ridge) * noise * noise,
        dust = Math.exp(-93 * ridge * ridge) * noise;
      const edge = Math.max(0.31, 1 - 0.93 * ((u - 0.5) ** 2 + (v - 0.5) ** 2));
      img.data[i] = (8 + 58 * glow + 24 * dust * u) * edge;
      img.data[i + 1] = (14 + 114 * glow - 22 * dust) * edge;
      img.data[i + 2] = (27 + 136 * glow + 8 * dust) * edge;
      img.data[i + 3] = 255;
    }
  paint.putImageData(img, 0, 0);
  g.drawImage(plate, 0, 0, w, h);
  for (let i = 0; i < w * h * 0.004; i++) {
    const x = rnd() * w,
      y = rnd() * h,
      size = rnd() ** 6;
    const hue = i % 3 ? '#d2e7fb' : '#fed3af';
    if (size > 0.945) gradient(g, x, y, 6, hue + '5e', hue + '00');
    if (size > 0.996) {
      g.fillStyle = hue + '66';
      g.fillRect(x - 5, y - 0.4, 10, 0.8);
      g.fillRect(x - 0.4, y - 6, 0.8, 12);
    }
    g.globalAlpha = 0.26 + rnd() * 0.65;
    orb(g, x, y, 0.3 + size * 0.87, hue);
    g.globalAlpha = 1;
  }
  return c;
}
export function display(canvas) {
  const g = canvas.getContext('2d', { alpha: false });
  let w,
    h,
    back,
    z = 1,
    scale,
    origin = { x: 0, y: 0 };
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    g.scale(ratio, ratio);
    back = stars(w, h);
    update();
  }
  function update() {
    scale = Math.min(w / 8.35, h / 7.3) * z;
  }
  const project = ([x, y]) => [(x - origin.x) * scale + w / 2, h / 2 - (y - origin.y) * scale];
  const screen = (b) => project([b.x, b.y]);
  const radius = (b) =>
    Math.max(3, Math.min(h < 300 ? 14 : w < 520 ? 19 : 33, 7 + Math.cbrt(b.mass) * 6.4)) *
    (w < 490 ? 0.78 : 1);
  function hit(p, b) {
    const [x, y] = screen(b);
    return Math.hypot(p[0] - x, p[1] - y) < radius(b) + 9;
  }
  function local(e) {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.x, e.clientY - rect.y];
  }
  function unproject(x, y) {
    return { x: (x - w * 0.5) / scale + origin.x, y: (h * 0.5 - y) / scale + origin.y };
  }
  function path(points, hue, dash, line) {
    if (points.length < 2) return;
    g.beginPath();
    for (const p of points) g.lineTo(...project(p));
    g.lineWidth = line;
    g.strokeStyle = hue;
    g.setLineDash(dash);
    g.stroke();
    g.setLineDash([]);
  }
  function ring(x, y, r, a, b, d) {
    g.beginPath();
    g.ellipse(x, y, r * 1.95, r * 0.54, -0.34, a, b);
    g.lineWidth = r * 0.29;
    g.strokeStyle = d;
    g.stroke();
  }
  function body(b, active) {
    const [x, y] = screen(b),
      r = radius(b),
      hue = colour(b.id);
    if (x < -100 || x > w + 100 || y < -100 || y > h + 100) return;
    const star = b.mass > 12;
    if (star) {
      g.beginPath();
      for (let j = 0; j < 90; j++) {
        const a = (tau * j) / 90;
        const len = r * (1.12 + 0.62 * Math.sin(5.301 * j) ** 6);
        g.moveTo(x + r * 0.96 * Math.cos(a), y + r * 0.96 * Math.sin(a));
        g.lineTo(x + len * Math.cos(a), y + len * Math.sin(a));
      }
      g.lineWidth = 1.5;
      g.strokeStyle = hue + '64';
      g.stroke();
    }
    gradient(g, x, y, r * (star ? 3.7 : 2), hue + (star ? '8a' : '43'), hue + '00');
    if (star) {
      const flare = g.createRadialGradient(x - r * 0.2, y - r * 0.25, 0, x, y, r);
      flare.addColorStop(0, '#fffed4');
      flare.addColorStop(0.52, '#ffe891');
      flare.addColorStop(1, hue);
      g.shadowBlur = 22;
      g.shadowColor = hue;
      orb(g, x, y, r, flare);
      g.shadowBlur = 0;
      for (let j = 0; j < 52; j++) {
        const a = 2.39996 * j,
          f = Math.sqrt(j / 55) * r;
        orb(
          g,
          x + Math.cos(a) * f,
          y + Math.sin(a) * f,
          0.4 + Math.cos(j) ** 2 * r * 0.08,
          '#fff3c13f'
        );
      }
    } else {
      if (b.id === 4) ring(x, y, r, Math.PI, tau, '#e6ab8e');
      const shade = g.createRadialGradient(
        x - r * 0.45,
        y - r * 0.46,
        0,
        x - r * 0.21,
        y - r * 0.12,
        r * 1.21
      );
      shade.addColorStop(0, '#e6f4ff');
      shade.addColorStop(0.29, hue);
      shade.addColorStop(0.77, hue + 'ae');
      shade.addColorStop(1, '#0e162a');
      orb(g, x, y, r, shade);
      g.save();
      g.clip();
      g.translate(x, y);
      g.rotate(-0.27);
      for (let j = -4; j <= 4; j++) {
        const height = r * j * 0.21;
        g.beginPath();
        g.moveTo(-r, height - 1);
        g.bezierCurveTo(-0.25 * r, height + 3, 0.4 * r, height + 1, r, height - 2);
        g.strokeStyle = j % 2 ? '#15346755' : '#f6ead461';
        g.lineWidth = r * (j % 3 ? 0.07 : 0.15);
        g.stroke();
      }
      const shadow = g.createLinearGradient(-r * 0.25, -r * 0.25, r, r);
      shadow.addColorStop(0, '#1b204700');
      shadow.addColorStop(1, '#010a22e0');
      g.fillStyle = shadow;
      g.fillRect(-r, -r, r * 2, r * 2);
      g.restore();
      if (b.id === 4) ring(x, y, r, 0, Math.PI, '#ffe0b4');
    }
    if (active) {
      g.strokeStyle = '#e2f5ff';
      g.lineWidth = 1.5;
      for (let j = 0; j < 4; j++) {
        g.beginPath();
        g.arc(x, y, r + 6 + 4 * (b.id === 4), (j * tau) / 4 + 0.4, (j * tau) / 4 + 1.17);
        g.stroke();
      }
    }
    g.font = (w < 490 ? '10' : '12') + 'px Consolas, monospace';
    const label = 'B' + String(b.id).padStart(2, '0');
    const left =
      x + r + 9 + g.measureText(label).width > w
        ? x - r - 9 - g.measureText(label).width
        : x + r + 9;
    const top = Math.max(15, y - r - 6);
    g.strokeStyle = '#040b14d6';
    g.lineWidth = 3.5;
    g.strokeText(label, left, top);
    g.fillStyle = active ? '#fff' : hue;
    g.fillText(label, left, top);
  }
  function arrow(start, end, hue) {
    const dx = end[0] - start[0],
      dy = end[1] - start[1],
      a = Math.atan2(dy, dx);
    if (Math.hypot(dx, dy) < 6) return;
    g.beginPath();
    g.moveTo(...start);
    g.lineTo(...end);
    for (const sign of [-1, 1]) {
      const dir = a + sign * 0.52;
      g.moveTo(...end);
      g.lineTo(end[0] - Math.cos(dir) * 9, end[1] - Math.sin(dir) * 9);
    }
    g.lineWidth = 2;
    g.strokeStyle = hue;
    g.stroke();
  }
  function proposal({ paths, burn, vector, index }) {
    const proposed = paths.proposed,
      reference = paths.reference;
    const focus = proposed[index],
      base = reference[index],
      ignite = proposed[burn];
    const start = project(ignite.position);
    path(
      reference.map((s) => s.position),
      '#7be0ee',
      [4, 5],
      1.6
    );
    path(
      proposed.map((s) => s.target),
      '#d0bffab0',
      [1, 4],
      1.3
    );
    path(
      proposed.slice(burn).map((s) => s.position),
      '#ffc369',
      [],
      2.15
    );
    path([focus.position, focus.target], '#ffeacf', [2, 2], 1.6);
    for (const [p, hue] of [
      [base.position, '#7be0ee'],
      [focus.target, '#d0bffa'],
      [focus.position, '#ffc369'],
    ]) {
      const [x, y] = project(p);
      orb(g, x, y, 6, '#090e18');
      g.lineWidth = 2;
      g.strokeStyle = hue;
      g.stroke();
      orb(g, x, y, 2, hue);
    }
    const mag = Math.hypot(...vector);
    if (mag > 0) {
      const ratio = arrowScale;
      arrow(start, [start[0] + vector[0] * ratio, start[1] - vector[1] * ratio], '#fff4d8');
    }
    g.save();
    g.translate(...start);
    g.rotate(Math.PI / 4);
    g.fillStyle = '#ffbc56';
    g.strokeStyle = '#152237';
    g.lineWidth = 1.5;
    g.fillRect(-5, -5, 10, 10);
    g.strokeRect(-5, -5, 10, 10);
    g.restore();
  }
  function render(world, selected, projection, trails, aim, grid, activePlan = null) {
    g.drawImage(back, 0, 0, w, h);
    if (grid && scale > 9) {
      const start = screen({ x: 0, y: 0 });
      g.beginPath();
      for (let x = start[0] % scale; x < w; x += scale) {
        g.moveTo(x, 0);
        g.lineTo(x, h);
      }
      for (let y = start[1] % scale; y < h; y += scale) {
        g.moveTo(0, y);
        g.lineTo(w, y);
      }
      g.lineWidth = 0.75;
      g.strokeStyle = '#b8d7f018';
      g.stroke();
    }
    for (const [i, p] of projection.entries()) {
      const b = world.bodies[i];
      if (!b) continue;
      if (activePlan && (i === selected || b.id === activePlan.ids[1])) continue;
      path(
        p,
        colour(b.id) + (activePlan ? '47' : i === selected ? 'ce' : '97'),
        [5, 5],
        i === selected ? 1.6 : 1.04
      );
      if (i === selected && p.length > 12) {
        arrow(project(p[5]), project(p[10]), colour(b.id));
      }
    }
    for (const b of world.bodies) path(trails.get(b.id) || [], colour(b.id), [], 1.85);
    world.bodies.forEach((b, i) => body(b, i === selected));
    if (activePlan) proposal(activePlan);
    if (aim) {
      if (aim.predict) path(aim.predict, '#fff9c1', [2, 3], 1.3);
      const [x, y] = aim.a,
        [u, v] = aim.b;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.strokeStyle = '#ffeead';
      g.lineWidth = 2;
      g.stroke();
      orb(g, x, y, 6, '#fff2a1');
      arrow(aim.a, aim.b, '#fff2a1');
    }
    g.fillStyle = '#92a6bc';
    const units = 10 ** Math.max(0, Math.ceil(Math.log10(12 / scale)));
    const ruler = units * scale;
    g.fillRect(18, h - 23, ruler, 1);
    g.fillRect(18, h - 26, 1, 7);
    g.fillRect(18 + ruler, h - 26, 1, 7);
    g.font = '11px Consolas, monospace';
    g.fillText(units + ' u', 18, h - 30);
  }
  resize();
  return {
    render,
    resize,
    hit,
    local,
    project,
    unproject,
    fit(bodies) {
      const xs = bodies.map((b) => b.x),
        ys = bodies.map((b) => b.y);
      const l = Math.min(...xs),
        r = Math.max(...xs),
        t = Math.max(...ys),
        b = Math.min(...ys);
      origin = { x: (r + l) * 0.5, y: (t + b) * 0.5 };
      z = Math.min(
        1.6,
        Math.max(
          0.000001,
          Math.min((w - 94) / Math.max(1, r - l), (h - 104) / Math.max(1, t - b)) /
            Math.min(w / 8.35, h / 7.3)
        )
      );
      update();
    },
    zoom(q) {
      z = Math.max(Math.min(0.35, z * 0.5), 0.000001, Math.min(3, z * q));
      update();
    },
    center(x, y) {
      origin = { x, y };
    },
    reset() {
      z = 1;
      origin = { x: 0, y: 0 };
      update();
    },
  };
}
