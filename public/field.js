const error = document.querySelector('#error');
if (error && new URLSearchParams(location.search).get('error') === 'login') {
  error.hidden = false;
  error.textContent = 'Check your username and password and try again.';
}

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const cover = canvas.closest('.cover');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pause = document.querySelector('#pause');
const pointer = { x: 0, y: 0, active: false };
let paused = reduced.matches;
let model = 'helix';
let width, height, phase = 0, last = 0, frame;
const palette = ['#7df6c2', '#49cced', '#aea7ff'];
const stars = Array.from({ length: 85 }, () => [Math.random(), Math.random(), Math.random()]);

function bend(x, y) {
  if (!pointer.active) return [x, y];
  const dx = x - pointer.x, dy = y - pointer.y;
  const distance = Math.hypot(dx, dy) || 1;
  const push = 42 * Math.exp(-distance * distance / 6000);
  return [x + dx / distance * push, y + dy / distance * push];
}
function dot(x, y, radius, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}
function render() {
  ctx.clearRect(0, 0, width, height);
  for (const [u, v, size] of stars) {
    const [x, y] = bend(u * width, ((v + phase * .008) % 1) * height);
    dot(x, y, .7 + size, '#b8fff0', .2 + size * .5);
  }
  const scale = Math.min(height * .24, width * .19);
  const centerY = height * (cover ? .4 : .5);
  for (let i = 0; i <= 146; i++) {
    const u = i / 146;
    const angle = u * Math.PI * 4 + phase;
    const x = width * (.02 + .96 * u);
    const y = centerY + (u - .5) * height * -.32;
    const amplitude = scale * (.55 + .45 * Math.sin(Math.PI * u));
    const wave = model === 'helix' ? Math.sin(angle) :
      .22 * Math.sin(2 * angle) + Math.pow(Math.max(0, Math.cos(angle)), 18) - .35 * Math.pow(Math.max(0, Math.cos(angle - .4)), 24);
    const offset = amplitude * wave;
    for (let strand = 0; strand < 2; strand++) {
      const side = strand ? -1 : 1;
      const depth = (1 + side * Math.cos(angle)) / 2;
      const color = palette[strand ? 2 : 0];
      const [px, py] = bend(x, y + side * offset);
      dot(px, py, 5 + depth * 4, color, .045);
      dot(px, py, 1.4 + depth * 1.8, color, .5 + depth * .5);
    }
    if (i % 4 === 0) {
      for (let j = 1; j < 11; j++) {
        const [px, py] = bend(x, y + offset * (j / 5.5 - 1));
        dot(px, py, 1.25, palette[1], .45);
      }
    }
  }
  ctx.globalAlpha = 1;
}
function tick(time) {
  if (last) phase += Math.min(time - last, 60) * .00048;
  last = time;
  render();
  frame = requestAnimationFrame(tick);
}
function syncMotion() {
  cancelAnimationFrame(frame);
  last = 0;
  if (pause) pause.textContent = paused ? 'Resume motion' : 'Pause motion';
  if (!paused && !document.hidden) frame = requestAnimationFrame(tick);
  render();
}
new ResizeObserver(() => {
  const box = canvas.getBoundingClientRect();
  width = box.width; height = box.height;
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  syncMotion();
}).observe(canvas);
function track(event) {
  const box = canvas.getBoundingClientRect();
  pointer.x = event.clientX - box.left; pointer.y = event.clientY - box.top;
  pointer.active = true; render();
}
const surface = cover || canvas;
surface.addEventListener('pointermove', track);
surface.addEventListener('pointerdown', track);
surface.addEventListener('pointerleave', () => { pointer.active = false; render(); });
pause?.addEventListener('click', () => { paused = !paused; syncMotion(); });
document.querySelectorAll('[data-model]').forEach(button => button.addEventListener('click', () => {
  model = button.dataset.model;
  document.querySelectorAll('[data-model]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  render();
}));
reduced.addEventListener('change', () => { paused = reduced.matches; syncMotion(); });
document.addEventListener('visibilitychange', syncMotion);
