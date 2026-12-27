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
  if (s.art) portrait(c, s, 540, 600, 765, progress);
  else if (google) rosette(c, 540, 600, 765, 1, i % 4);
  else rings(c, 540, 600, 765);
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
