// A small sketch of the game: one stroke, two chairs, a step above and an arbour below. Not the game's own physics.
const WOOD = 0.075, PAD = 1.5, STEP = 0.62, STEP_X = 4.6, BEAM = 1.66, BEAM_FROM = 4.2, BEAM_TO = 5.8, TABLE = 8, DT = 1 / 120;

const hook = r => { const p = [[0, 0]]; for (let i = 0; i <= 16; i++) p.push([r * Math.cos(1.5 * i / 16), r * Math.sin(1.5 * i / 16)]); return p; };
const wheel = r => { const p = []; for (let i = 0; i <= 40; i++) p.push([r * Math.sin(i * Math.PI / 20), r * Math.cos(i * Math.PI / 20)]); return p; };
const bar = r => [[0, 0], [r, 0]];

function toLegs(stroke) {
  const line = [];
  for (let i = 1; i < stroke.length; i++) {
    const [ax, ay] = stroke[i - 1], [bx, by] = stroke[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.08));
    for (let k = 0; k < n; k++) line.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
  }
  if (line.length < 5) return null;
  line.push(stroke[stroke.length - 1]);
  const near = line.reduce((a, b) => Math.hypot(...a) <= Math.hypot(...b) ? a : b);
  return { line, near };
}

class Chair {
  constructor(step) { this.step = step; this.x = 1.3; this.y = 0; this.turn = 0; this.legs = null; this.still = 0; this.best = 1.3; }
  get home() { return this.x >= TABLE - 1.05; }
  get stuck() { return this.still > 1.2; }
  floor(x) { return this.step && x > STEP_X ? STEP : 0; }
  // How high the pin must be for these legs to clear the road.
  need(x, turn) {
    const c = Math.cos(turn), s = Math.sin(turn);
    let y = -9;
    for (const [px, py] of this.legs.line) {
      const rx = px * c + py * s, ry = py * c - px * s;
      y = Math.max(y, this.floor(x + rx) - ry, this.floor(x - rx) + ry);
    }
    return y + WOOD;
  }
  wear(legs) { this.legs = legs; this.turn = 0; this.still = 0; this.best = this.x; this.y = this.need(this.x, 0); }
  tick() {
    if (!this.legs || this.home) return;
    const turn = this.turn + 3.1 * DT, dx = 3.1 * DT * Math.max(0.15, this.y - this.floor(this.x));
    for (const [x, t] of [[this.x + dx, turn], [this.x, turn], [this.x - dx, turn], [this.x - 3 * dx, turn]]) {
      const y = this.need(x, t);
      if (y - this.y > 0.05) continue;
      if (!this.step && x > BEAM_FROM - 0.45 && x < BEAM_TO + 0.45 && Math.max(y, this.y - 0.06) + 1 > BEAM) continue;
      this.x = x; this.turn = t; this.y = Math.max(y, this.y - 0.06);
      break;
    }
    if (this.x > this.best + 0.02) { this.best = this.x; this.still = 0; } else this.still += DT;
  }
}
const run = (chair, legs) => { chair.wear(legs); for (let i = 0; i < 60 / DT && !chair.home && !chair.stuck; i++) chair.tick(); return chair.home; };

function start() {
  const lanes = document.getElementById('lanes'), plate = document.getElementById('plate'), say = document.getElementById('say');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = lanes.getContext('2d'), p = plate.getContext('2d');
  let chairs = [new Chair(true), new Chair(false)], stroke = [], legs = null, drawing = false, frame = 0, last = 0, owed = 0;

  const line = (c, pts, color, w) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); };
  const fill = (c, pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.fill(); };
  const disc = (c, x, y, r, color, ry = r) => { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, 7); c.fill(); };
  function leg(c, l, turn) {
    const k = Math.cos(turn), s = Math.sin(turn), at = ([x, y]) => [x * k + y * s, y * k - x * s];
    if (Math.hypot(...l.near) > 0.1) { line(c, [[0, 0], at(l.near)], '#3B2A52', 0.13); line(c, [[0, 0], at(l.near)], '#F3C93F', 0.065); }
    const w = l.line.map(at);
    line(c, w, '#3B2A52', WOOD * 2 + 0.065); line(c, w, '#E0A458', WOOD * 2);
  }
  const pin = c => { disc(c, 0, 0, 0.135, '#3B2A52'); disc(c, 0, 0, 0.1, '#F3C93F'); };
  function seat(c, i) {
    const colour = ['#D8432B', '#2F6FB0'][i], rails = i
      ? [[0.06, [[-0.19, 0.16], [-0.2, 0.92]]], [0.06, [[0, 0.16], [0, 0.95]]], [0.06, [[0.19, 0.16], [0.2, 0.92]]], [0.1, [[-0.38, 0.16], [-0.4, 0.86], [-0.2, 0.95], [0, 0.97], [0.2, 0.95], [0.4, 0.86], [0.38, 0.16]]]]
      : [0.36, 0.19].map((h, k) => { const top = k ? 0.74 : 0.96, a = []; for (let j = 0; j <= 14; j++) { const t = Math.PI * j / 14; a.push([-h * Math.cos(t) * 1.04, top - h + h * Math.sin(t)]); } return [k ? 0.08 : 0.1, [[-h, 0.16], ...a, [h, 0.16]]]; });
    for (const [w, pts] of rails) { line(c, pts, '#3B2A52', w + 0.065); line(c, pts, colour, w); }
    disc(c, 0, 0.1, 0.5, '#3B2A52', 0.155); disc(c, 0, 0.115, 0.455, colour, 0.115); disc(c, 0, 0.13, 0.35, ['#F07A55', '#73AEDE'][i], 0.075);
  }
  function lane(i, w, h) {
    const [sky, sun, hill, field, furrow] = [['#F8DC8C', '#FFF3CF', '#C3B3DC', '#8F77BD', '#6F54A3'], ['#F3C9A0', '#FBE6C8', '#CAA4C4', '#8A63A8', '#6E4A8F']][i];
    const u = w / 10.3, floor = h * 0.87, hz = h * 0.42, chair = chairs[i];
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.fillStyle = sky; g.fillRect(0, 0, w, h); disc(g, w * (i ? 0.86 : 0.77), hz * 0.6, w * 0.06, sun);
    const peaks = i ? [0.5, 0.2, 0.8, 0.3, 0.66, 0.24] : [0.1, 0.62, 0.22, 0.86, 0.2, 0.6];
    fill(g, [...peaks.map((q, k) => [w * k / 5, hz - q * h * 0.27]), [w, h], [0, h]], hill);
    fill(g, [[0, hz + 4], [w, hz - 2], [w, h], [0, h]], field);
    for (let k = -14; k < 15; k++) fill(g, [[w * 0.54 + k * 7, hz + 3], [w * 0.54 + k * 7 + 3, hz + 3], [w * 0.54 + k * 58 + 25, h], [w * 0.54 + k * 58, h]], furrow);
    g.translate(0, floor); g.scale(u, -u);
    const road = i ? [[-1, 0], [11, 0]] : [[-1, 0], [STEP_X, 0], [STEP_X, STEP], [11, STEP]], top = i ? 0 : STEP;
    fill(g, [...road, [11, -4], [-1, -4]], '#F4EAD2');
    if (!i) { g.fillStyle = '#CBB68D'; g.fillRect(STEP_X, 0, 0.14, STEP); }
    line(g, road, '#7D8F4E', 0.09);
    if (i) {
      g.fillStyle = '#8A5A34'; for (const x of [BEAM_FROM, BEAM_TO - 0.16]) g.fillRect(x, 0, 0.16, BEAM); g.fillRect(BEAM_FROM - 0.12, BEAM, BEAM_TO - BEAM_FROM + 0.24, 0.1);
      g.fillStyle = '#4C6B4C'; g.fillRect(BEAM_FROM - 0.12, BEAM + 0.1, BEAM_TO - BEAM_FROM + 0.24, 3);
      for (let k = 0; k < 30; k++) disc(g, BEAM_FROM + (k * 0.618 % 1) * (BEAM_TO - BEAM_FROM), BEAM + 0.42 + (k * 0.381 % 1) * 1.3, 0.13, ['#5D7F55', '#789A58'][k % 2]);
      for (let k = 0; k < 5; k++) disc(g, BEAM_FROM + 0.2 + k * 0.3, BEAM + 0.2, 0.11, '#7B3F8C', 0.09);
    }
    g.save(); g.translate(TABLE, top);
    g.fillStyle = '#8A5A34'; g.fillRect(0.2, 0, 0.13, 0.9); g.fillRect(1.6, 0, 0.13, 0.9);
    const cloth = [[-0.1, 1.08], [2.1, 1.08], [2.1, 0.74]]; for (let k = 0; k < 8; k++) cloth.push([2.1 - (k + 0.5) * 0.275, 0.58], [2.1 - (k + 1) * 0.275, 0.74]);
    fill(g, cloth, '#FFF7E2'); line(g, [...cloth, cloth[0]], '#3B2A52', 0.05);
    disc(g, 1, 1.3, 0.36, '#3B2A52', 0.28); disc(g, 1, 1.29, 0.31, '#8F77BD', 0.23); disc(g, 1, 1.42, 0.33, '#3B2A52', 0.17); disc(g, 1, 1.43, 0.28, '#FFF7E2', 0.12); disc(g, 1, 1.62, 0.06, '#3B2A52');
    g.restore();
    const shown = drawing ? toLegs(stroke) || chair.legs : chair.legs, turn = drawing ? 0 : chair.turn;
    g.translate(chair.x, chair.y || 0);
    if (shown) leg(g, shown, turn + Math.PI);
    seat(g, i);
    if (shown) leg(g, shown, turn);
    pin(g);
    if (chair.stuck && !chair.home) for (const [a, b] of [[-0.22, -0.34], [0, 0], [0.22, 0.34]]) line(g, [[a, 1.14], [b, 1.38]], '#D8432B', 0.07);
    g.restore();
  }
  function size(c, x) { const r = Math.min(3, devicePixelRatio || 1), b = c.getBoundingClientRect(), w = Math.round(b.width * r), h = Math.round(b.height * r); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } x.setTransform(r, 0, 0, r, 0, 0); return b; }
  function paint() {
    const b = size(lanes, g), h = (b.height - 6) / 2;
    g.fillStyle = '#EFE7D6'; g.fillRect(0, 0, b.width, b.height);
    lane(0, b.width, h); g.save(); g.translate(0, h + 6); lane(1, b.width, h); g.restore();
    const q = size(plate, p), r = q.width / 2;
    p.clearRect(0, 0, q.width, q.height);
    disc(p, r, r, r - 2, '#3B2A52'); disc(p, r, r, r - 4, '#8F77BD'); disc(p, r, r, r - 10, '#FFFAF0');
    p.save(); p.translate(r, r); p.scale(r / 1.62, -r / 1.62);
    const now = drawing ? toLegs(stroke) : legs;
    if (now) leg(p, now, 0);
    pin(p); p.restore();
  }
  function tell() {
    const [a, b] = chairs, off = c => c.home || c.stuck;
    const text = a.home && b.home ? 'Supper’s served! Draw to walk it again.'
      : drawing ? 'Everything waits while you draw.'
      : b.stuck && !b.home ? (b.y > 0.8 ? 'The bottom chair is stuck. Draw shorter legs.' : 'The bottom chair is stuck. Draw again.')
      : a.stuck && !a.home ? 'The top chair is stuck. Draw an end that reaches up.'
      : 'Draw on the plate. Both chairs get your line.';
    if (say.textContent !== text) say.textContent = text;
    return off(a) && off(b);
  }
  function step(now) {
    frame = 0;
    owed += Math.min(0.05, last ? (now - last) / 1000 : 0); last = now;
    while (owed >= DT) { owed -= DT; chairs.forEach(c => c.tick()); }
    const rest = tell(); paint();
    if (!rest && !drawing) frame = requestAnimationFrame(step);
  }
  function wear(shape) {
    if (chairs.every(c => c.home)) chairs = [new Chair(true), new Chair(false)];
    legs = shape;
    for (const c of chairs) if (!c.home) calm ? run(c, legs) : c.wear(legs);
    last = 0; if (!frame) calm ? (tell(), paint()) : frame = requestAnimationFrame(step);
  }
  const at = e => { const b = plate.getBoundingClientRect(), r = b.width / 2; let x = (e.clientX - b.left - r) / r * 1.62, y = -(e.clientY - b.top - r) / r * 1.62; const d = Math.hypot(x, y); return d > PAD ? [x * PAD / d, y * PAD / d] : [x, y]; };
  let finger = null;
  plate.addEventListener('pointerdown', e => { if (finger !== null) return; finger = e.pointerId; plate.setPointerCapture(finger); drawing = true; stroke = [at(e)]; tell(); paint(); });
  plate.addEventListener('pointermove', e => { if (e.pointerId !== finger) return; stroke.push(at(e)); paint(); });
  const end = e => { if (e.pointerId !== finger) return; finger = null; drawing = false; const l = e.type === 'pointerup' && toLegs(stroke); if (l) wear(l); else { tell(); paint(); last = 0; if (!frame && !calm && legs) frame = requestAnimationFrame(step); } };
  plate.addEventListener('pointerup', end); plate.addEventListener('pointercancel', end);
  document.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => wear(toLegs({ hook: hook(0.55), wheel: wheel(0.45), bar: bar(1.3) }[b.dataset.shape]))));
  new ResizeObserver(paint).observe(lanes);
  document.querySelector('.try').classList.add('on');
  wear(toLegs(hook(1.2)));
}
if (typeof document !== 'undefined') start(); else module.exports = { Chair, toLegs, hook, wheel, bar, run };
