// Gradient ribbons with raised rounded tips. Rendered locally at device resolution.
export function rings(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, t = 1) {
  const pi = Math.PI;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 500, size / 500);
  [
    ['#fa003d', '#ff477e', 213, 0.83],
    ['#76dc00', '#d6ff07', 146, 0.7],
    ['#00a8ea', '#43fff3', 79, 0.6],
  ].forEach(([a, b, r, f]: any, i) => {
    ctx.lineWidth = 61;
    const angle = -pi / 2,
      end = angle + f * pi * 2 * t;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, 2 * pi);
    ctx.strokeStyle = ['#450a20', '#203608', '#07313c'][i];
    ctx.stroke();
    const g = ctx.createConicGradient(angle, 0, 0);
    g.addColorStop(0, a);
    g.addColorStop(f, b);
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.arc(0, -r, 30.5, 0, 2 * pi);
    ctx.fill();
    ctx.strokeStyle = g;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(0, 0, r, angle, end);
    ctx.stroke();
    ctx.lineCap = 'round';
    ctx.save();
    ctx.rotate(end);
    ctx.translate(r, 0);
    ctx.shadowColor = '#0007';
    ctx.shadowOffsetY = 6;
    ctx.shadowBlur = 14;
    ctx.fillStyle = b;
    ctx.beginPath();
    ctx.arc(0, 0, 30.5, 0, 2 * pi);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(0, -r);
    if (i === 2) ctx.rotate(-pi / 2);
    ctx.strokeStyle = '#090a0d';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, 0);
    ctx.lineTo(13, 0);
    for (const s of i === 1 ? [-4, 10] : [0]) {
      ctx.moveTo(2 + s, -12);
      ctx.lineTo(14 + s, 0);
      ctx.lineTo(2 + s, 12);
    }
    ctx.stroke();
    ctx.restore();
  });
  ctx.restore();
}

export function draw(node: HTMLCanvasElement) {
  const start = performance.now(),
    ctx = node.getContext('2d')!;
  let frame;
  function render(now: number) {
    const t = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 1
      : Math.min(1, (now - start) / 1200);
    ctx.clearRect(0, 0, 1000, 1000);
    rings(ctx, 500, 500, 1000, 1 - (1 - t) ** 4);
    if (t < 1) frame = requestAnimationFrame(render);
  }
  render(start);
  return {
    destroy() {
      cancelAnimationFrame(frame);
    },
  };
}

// Draw a shareable story card at 1080 × 1920 pixels.
import { portrait, numberFrame } from './portraits';
export function renderSlide(
  s: any,
  y: string | number,
  i: number,
  demo: boolean,
  google = false,
  xiaomi = false,
  label = '',
  progress = 1,
  canvas = document.createElement('canvas'),
  phase = 0,
) {
  if (canvas.width !== 1080) canvas.width = 1080;
  if (canvas.height !== 1920) canvas.height = 1920;
  const c = canvas.getContext('2d')!;
  c.fillStyle = google ? '#192333' : '#080809';
  c.fillRect(0, 0, 1080, 1920);
  c.strokeStyle = s.color + '55';
  c.lineWidth = 3;
  for (let k = 0; k < 34; k++) {
    c.beginPath();
    c.ellipse(540, 600, 370 + k * 17, 370 + k * 10, k * 0.026, 0, 7);
    c.stroke();
  }
  c.save();
  c.translate(80, 140);
  c.scale(1.84, 1.84);
  storyMark(c, s, i, google, phase, progress);
  c.restore();
  function line(text: string, y: number, size: number, color = '#fff') {
    c.textAlign = 'center';
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px Arial';
    c.fillText(text, 540, y, 960);
  }
  line(
    (label
      ? label + '  /  '
      : xiaomi
        ? 'Mi Fitness  /  '
        : google
          ? 'Health Connect  /  '
          : 'Health Wrapped  /  ') +
      y +
      (demo ? '  •  DEMO' : ''),
    110,
    44,
  );
  line(s.title, 1220, 74);
  line(numberFrame(s.value, s.cz, progress), 1430, 172, s.color);
  let str = '',
    pos = 1570;
  for (const w of s.sub.split(' ')) {
    if ((str + w).length > 32) {
      line(str, pos, 49);
      pos += 66;
      str = '';
    }
    str += w + ' ';
  }
  line(str, pos, 49);
  return canvas;
}

export function save(...args: Parameters<typeof renderSlide>) {
  const canvas = renderSlide(...args);
  const [, y, i] = args;
  const link = document.createElement('a');
  link.download = 'Wrapped-' + y + '-' + (i + 1) + '.png';
  link.href = canvas.toDataURL();
  link.click();
}

// A segmented rosette for the Health Connect demo, drawn with local canvas paths.
function rosette(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  t = 1,
  variant = 0,
) {
  const tau = 2 * Math.PI;
  const palette = ['#a9c8ff', '#85e3bd', '#ffad9f', '#cdbbff'];
  c.save();
  c.translate(x, y);
  c.scale(size / 500, size / 500);
  c.rotate((1 - t) * -0.9);
  c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = (i * tau) / 4 - 0.4;
    c.strokeStyle = palette[(i + variant) % 4];
    c.lineWidth = 57;
    c.beginPath();
    c.arc(0, 0, 214, a, a + 1.215 * t);
    c.stroke();
  }
  c.rotate((1 - t) * 2);
  for (let i = 0; i < 32; i++) {
    c.rotate(tau / 32);
    c.strokeStyle = i < Math.round(26 * t) ? '#ffda83' : '#ffffff32';
    c.lineWidth = 12;
    c.beginPath();
    c.moveTo(0, 143);
    c.lineTo(0, 163);
    c.stroke();
  }
  c.fillStyle = palette[(variant + 1) % 4];
  c.beginPath();
  for (let i = 0; i <= 400; i++) {
    const a = (i * tau) / 400,
      r = 111 + 11 * Math.cos((8 + variant) * a);
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.fill();
  c.fillStyle = '#192737';
  c.beginPath();
  c.moveTo(0, 56);
  c.bezierCurveTo(-112, -16, -41, -81, 0, -36);
  c.bezierCurveTo(41, -81, 112, -16, 0, 56);
  c.fill();
  c.restore();
}

export function connect(node: HTMLCanvasElement, variant = 0) {
  const ctx = node.getContext('2d')!,
    start = performance.now();
  let frame = 0;
  function render(now: number) {
    const t = matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 1
      : Math.min(1, (now - start) / 1050);
    ctx.clearRect(0, 0, 1000, 1000);
    rosette(ctx, 500, 500, 1000, 1 - (1 - t) ** 3, variant);
    if (t < 1) frame = requestAnimationFrame(render);
  }
  render(start);
  return {
    destroy() {
      cancelAnimationFrame(frame);
    },
  };
}

// The preview, exported video and still card share the same drawing commands.
// Phase runs from zero to one over a slide. Reveal controls its opening beat.
export function storyMark(
  c: CanvasRenderingContext2D,
  s: any,
  i: number,
  google: boolean,
  phase: number,
  reveal: number,
) {
  const turn = 2 * Math.PI;
  c.save();
  c.translate(250, 250);
  if (s.summary) {
    drawCup(c, phase, reveal);
  } else if (s.symbol || s.series) {
    drawStatistic(c, s, phase, reveal);
  } else {
    c.rotate(Math.sin(phase * turn) * 0.12);
    const size = 382 + 15 * Math.sin(phase * turn * 2);
    if (s.art) portrait(c, s, 0, 0, size, reveal);
    else if (google) rosette(c, 0, 0, size, reveal, i % 4);
    else rings(c, 0, 0, size, reveal);
  }
  // Orbiting trails stay in motion while the figures remain readable.
  c.rotate(phase * turn);
  c.lineCap = 'round';
  for (let j = 0; j < 3; j++) {
    c.rotate(turn / 3);
    c.strokeStyle = s.color + '75';
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 230, 0, 1.3 * reveal);
    c.stroke();
    c.fillStyle = s.color;
    c.beginPath();
    c.arc(230, 0, 6, 0, turn);
    c.fill();
  }
  c.restore();
}

function drawCup(c: CanvasRenderingContext2D, phase: number, reveal: number) {
  const gold = c.createLinearGradient(-115, -130, 102, 148);
  gold.addColorStop(0, '#ffb745');
  gold.addColorStop(0.4, '#fff6bd');
  gold.addColorStop(0.65, '#ffbd47');
  gold.addColorStop(1, '#e68124');
  c.save();
  c.translate(0, 50 * (1 - reveal) + Math.sin(phase * 2 * Math.PI) * 8);
  c.scale(reveal, reveal);
  c.strokeStyle = gold;
  c.lineWidth = 17;
  c.stroke(new Path2D('M-96 -88 H-151 Q-149 -5 -65 13 M96 -88 H151 Q149 -5 65 13'));
  c.fillStyle = gold;
  c.fill(
    new Path2D(
      'M-108 -119 H108 Q105 26 19 44 L15 88 L67 107 H-67 L-15 88 L-19 44 Q-105 26 -108 -119 M-80 120 H80 V142 H-80Z',
    ),
  );
  c.fillStyle = '#774115';
  c.fill(
    new Path2D('M0 -88 L13 -61 L44 -56 L22 -35 L27 -4 L0 -18 L-27 -4 L-22 -35 L-44 -56 L-13 -61Z'),
  );
  c.restore();
  for (let n = 0; n < 28; n++) {
    const a = (n * Math.PI) / 14,
      radius = 175 + 26 * Math.sin(phase * Math.PI * 2 + n * 7);
    c.save();
    c.translate(Math.sin(a) * radius, Math.cos(a) * radius);
    c.rotate(n + phase * Math.PI * 3);
    c.fillStyle = ['#ffe19b', '#ff9773', '#8dedcf', '#cab6ff'][n % 4];
    c.fillRect(-3, -7, 6, 14);
    c.restore();
  }
}

export function previewMark(canvas: HTMLCanvasElement, options: any) {
  const c = canvas.getContext('2d')!;
  function draw({ story, index, google, phase, opening }) {
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 500, 500);
    storyMark(c, story, index, google, phase, opening);
  }
  draw(options);
  return { update: draw };
}

function drawStatistic(c: CanvasRenderingContext2D, s: any, phase: number, reveal: number) {
  c.save();
  const gradient = c.createLinearGradient(-150, 150, 150, -150);
  gradient.addColorStop(0, s.color);
  gradient.addColorStop(1, '#fff');
  c.strokeStyle = gradient;
  c.fillStyle = gradient;
  c.lineCap = 'round';
  if (s.symbol === 'route') {
    const route = new Path2D('M-144 120 H80 A60 60 0 0 0 80 0 H-80 A60 60 0 0 1 -80 -120 H144');
    c.lineWidth = 28;
    c.globalAlpha = 0.16;
    c.stroke(route);
    c.globalAlpha = 1;
    c.setLineDash([1000 * reveal, 1200]);
    c.stroke(route);
    for (const sign of [-1, 1]) {
      c.beginPath();
      c.arc(sign * 144, -sign * 120, 23 + 5 * Math.sin(phase * Math.PI * 4), 0, Math.PI * 2);
      c.fill();
    }
  } else if (s.symbol === 'star') {
    c.rotate(Math.sin(phase * Math.PI * 2) * 0.18);
    c.scale(reveal, reveal);
    for (let i = 0; i < 16; i++) {
      c.rotate(Math.PI / 8);
      c.lineWidth = 10;
      c.beginPath();
      c.moveTo(0, 164);
      c.lineTo(0, 187 + 9 * Math.sin(phase * Math.PI * 4 + i));
      c.stroke();
    }
    c.fill(
      new Path2D(
        'M0 -139 L41 -45 L139 -38 L63 31 L85 125 L0 74 L-85 125 L-63 31 L-139 -38 L-41 -45Z',
      ),
    );
  } else {
    // Scale the measured period or hour bins together. Missing samples stay blank.
    const max = Math.max(...s.series);
    const step = 316 / s.series.length;
    c.lineWidth = Math.min(44, step * 0.68);
    s.series.forEach((value: number, i: number) => {
      if (value == null) return;
      const x = (i - (s.series.length - 1) / 2) * step;
      const h = ((245 * value) / max) * reveal;
      c.globalAlpha = 0.7 + 0.3 * Math.cos(phase * Math.PI * 2 - i * 0.6);
      c.beginPath();
      c.moveTo(x, 122);
      c.lineTo(x, 122 - h);
      c.stroke();
    });
  }
  c.restore();
}
