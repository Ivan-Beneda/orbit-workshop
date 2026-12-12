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
  g.fillStyle = '#080e1c';
  g.fillRect(0, 0, w, h);
  let state = 31311;
  const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  gradient(g, w * 0.7, h * 0.46, w * 0.69, '#1c2d48', '#070f1c00');
  for (let i = 0; i < 220; i++) {
    const x = rnd() * w,
      y = h * (0.25 + (0.46 * x) / w) + (rnd() - 0.5) * h * 0.6;
    gradient(g, x, y, 15 + 110 * rnd(), i % 2 ? '#96638e09' : '#497a930e', '#17152c00');
  }
  for (let i = 0; i < w * h * 0.004; i++) {
    const x = rnd() * w,
      y = rnd() * h,
      size = rnd() ** 6;
    const hue = i % 3 ? '#d2e7fb' : '#fed3af';
    if (size > 0.945) gradient(g, x, y, 4.7, hue + '5e', hue + '00');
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
    scale = Math.min(w / 8.35, h / 6.85) * z;
  }
  const project = ([x, y]) => [(x - origin.x) * scale + w / 2, h / 2 - (y - origin.y) * scale];
  const screen = (b) => project([b.x, b.y]);
  const radius = (b) =>
    Math.max(3, Math.min(w < 520 ? 19 : 29, 6 + Math.cbrt(b.mass) * 5.5)) * (w < 490 ? 0.78 : 1);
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
      for (let i = -1; i <= 1; i++) {
        g.fillStyle = i % 2 ? '#24305349' : '#ffce8f54';
        g.fillRect(-r, i * r * 0.6 - r * 0.1, r * 2, r * 0.18);
      }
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
    g.fillStyle = hue;
    g.fillText('B' + String(b.id).padStart(2, '0'), x + r + 9, y - r - 6);
  }
  function render(world, selected, projection, trails, aim, grid) {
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
      path(p, colour(b.id) + (i === selected ? 'ce' : '87'), [5, 4], i === selected ? 1.5 : 1.04);
    }
    for (const b of world.bodies) path(trails.get(b.id) || [], colour(b.id), [], 1.85);
    world.bodies.forEach((b, i) => body(b, i === selected));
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
      orb(g, u, v, 3, '#fff2a1');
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
            Math.min(w / 8.35, h / 6.85)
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
