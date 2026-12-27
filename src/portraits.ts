// One vector master for the dashboard, story, PNG and video.
const marks: Record<string, string> = {
  compass: 'M 83 -123 L 28 27 L -83 123 L -28 -27 Z M0 -22 A22 22 0 1 0 0 22 A22 22 0 1 0 0 -22',
  moon: 'M 35 -129 A 133 133 0 1 0 131 37 A 112 112 0 0 1 35 -129 M75 -95 L84 -66 L113 -57 L84 -48 L75 -19 L66 -48 L37 -57 L66 -66Z',
  peak: 'M -152 80 L -46 -105 L 6 -19 L 50 -75 L 153 80 Z M -87 40 L -46 -31 L -5 40 Z',
  sun: 'M-118 8 A118 118 0 0 1 118 8Z M-128 31 H128 V54 H-128Z M-84 76 H84 V99 H-84Z',
  bolt: 'M 15 -135 H96 L21 -28 H95 L-63 146 L-22 30 H-99 Z',
  wave: 'M -145 0 Q -108 -107 -72 0 T 0 0 T 72 0 T 145 0 V52 Q108 -55 72 52 T0 52 T-72 52 T-145 52Z',
};
export function portrait(
  ctx: CanvasRenderingContext2D,
  s: any,
  x: number,
  y: number,
  size: number,
  t = 1,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 500, size / 500);
  const tau = Math.PI * 2;
  const gradient = ctx.createLinearGradient(-150, -180, 140, 165);
  gradient.addColorStop(0, s.color);
  gradient.addColorStop(1, s.accent);
  ctx.fillStyle = '#101321';
  ctx.beginPath();
  ctx.arc(0, 0, 222, 0, tau);
  ctx.fill();
  ctx.lineCap = 'round';
  ctx.strokeStyle = s.summary ? '#ffd477' : gradient;
  ctx.rotate((t - 1) * 1.3);
  // The closing card sets the personal emblem inside a gold medal.
  if (s.summary) {
    ctx.save();
    ctx.strokeStyle = '#ffda82';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 243, 0, tau * t);
    ctx.stroke();
    ctx.restore();
  }
  for (let i = 0; i < 4; i++) {
    const a = (tau * i) / 4;
    ctx.beginPath();
    ctx.arc(0, 0, 218, a + 0.09, a + 0.09 + 1.39 * t);
    ctx.lineWidth = 28;
    ctx.stroke();
  }
  for (let i = 0; i < 48; i++) {
    ctx.rotate(tau / 48);
    ctx.globalAlpha = i % 4 ? 0.48 : 1;
    ctx.beginPath();
    ctx.moveTo(0, 185);
    ctx.lineTo(0, i % 4 ? 179 : 164);
    ctx.lineWidth = i % 4 ? 4 : 7;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.scale(t, t);
  ctx.fillStyle = gradient;
  ctx.shadowColor = s.color + '55';
  ctx.shadowBlur = 30;
  ctx.fill(new Path2D(marks[s.art]), 'evenodd');
  ctx.restore();
}

function animate(draw: (t: number) => void) {
  const start = performance.now();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = 0;
  function step(now: number) {
    const elapsed = reduce ? 1 : Math.min(1, Math.max(0, (now - start) / 990));
    draw(1 - (1 - elapsed) ** 3);
    if (elapsed < 1) frame = requestAnimationFrame(step);
  }
  step(start);
  return {
    destroy() {
      cancelAnimationFrame(frame);
    },
  };
}
export function reveal(canvas: HTMLCanvasElement, s: any) {
  const c = canvas.getContext('2d')!;
  return animate((t) => {
    c.clearRect(0, 0, 500, 500);
    portrait(c, s, 250, 250, 500, t);
  });
}

// Share the same localized count animation with both video encoders.
export function numberFrame(value: string, cz: boolean, progress: number) {
  if (progress >= 1) return value;
  const match = /^([\d.,\s]+?)(\s+[a-zA-Zá-ž]+|×|%)?$/.exec(value);
  if (!match) return value;
  const normalized = cz
    ? match[1].replace(/\s/g, '').replace(',', '.')
    : match[1].replace(/,/g, '');
  const n = Number(normalized);
  if (!Number.isFinite(n)) return value;
  const digits = normalized.split('.')[1]?.length ?? 0;
  return (
    (n * progress).toLocaleString(cz ? 'cs-CZ' : 'en-US', { maximumFractionDigits: digits }) +
    (match[2] ?? '')
  );
}
export function countUp(node: HTMLElement, { value, cz }: { value: string; cz: boolean }) {
  if (numberFrame(value, cz, 0) === value) return;
  return animate((t) => {
    node.textContent = numberFrame(value, cz, t);
  });
}
