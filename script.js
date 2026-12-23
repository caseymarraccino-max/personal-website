// Photo and video viewer
const viewer = document.getElementById('viewer');
const media = document.getElementById('viewer-media');
const caption = document.getElementById('viewer-caption');
const prev = document.getElementById('viewer-prev');
const next = document.getElementById('viewer-next');
let items = [];
let index = 0;

function show(i) {
  index = i;
  const item = items[i];
  const text = item.dataset.alt || item.querySelector('img').alt;
  let el;
  if (item.dataset.video) {
    el = document.createElement('video');
    el.src = item.dataset.video;
    el.poster = item.dataset.full;
    el.controls = true;
    el.autoplay = true;
    el.muted = true;
    el.playsInline = true;
  } else {
    el = document.createElement('img');
    el.src = item.dataset.full;
    el.alt = text;
  }
  media.replaceChildren(el);
  caption.textContent = item.closest('[data-no-captions]') ? '' : item.dataset.caption || text;
  prev.disabled = i === 0;
  next.disabled = i === items.length - 1;
}

function step(by) {
  const target = index + by;
  if (target >= 0 && target < items.length) show(target);
}

document.querySelectorAll('[data-gallery]').forEach(gallery => {
  const buttons = [...gallery.querySelectorAll('button[data-full]')];
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    items = buttons;
    show(i);
    viewer.showModal();
  }));
});

prev.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
document.getElementById('viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('close', () => media.replaceChildren());
viewer.addEventListener('click', e => { if (e.target === media) viewer.close(); });
viewer.addEventListener('keydown', e => {
  if (e.target.tagName === 'VIDEO') return;
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});

// Travel globe: drag to spin, pick a pin to see that stop's photos
const globe = document.querySelector('.globe');
const canvas = globe.querySelector('canvas');
const pins = [...globe.querySelectorAll('.pin')];
const stops = pins.map(pin => document.getElementById(`place-${pin.dataset.place}`));
const places = pins.map(pin => [Number(pin.dataset.lon), Number(pin.dataset.lat)]);
const zoomIn = document.getElementById('globe-in');
const zoomOut = document.getElementById('globe-out');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const ctx = canvas.getContext('2d');
const projection = globeLib.geoOrthographic().clipAngle(90).precision(.4);
const path = globeLib.geoPath(projection, ctx);
const graticule = globeLib.geoGraticule10();
const maxZoom = 10;
let size = 0;
let zoom = 1;
let stop = 0;
let motion = 0;
let labelSizes = [];
const labelSpots = [];

// Globe colors come from the stylesheet, so each theme can set its own
let colors = {};
function readColors() {
  const css = getComputedStyle(document.documentElement);
  for (const name of ['sea', 'sea-edge', 'grid', 'land', 'visited', 'borders', 'hatch']) colors[name] = css.getPropertyValue(`--globe-${name}`).trim();
  colors.pattern = null;
  if (colors.hatch === 'none') return;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 7;
  const t = tile.getContext('2d');
  t.strokeStyle = colors.hatch;
  t.lineWidth = 1;
  t.beginPath(); t.moveTo(-1, 8); t.lineTo(8, -1); t.stroke();
  colors.pattern = ctx.createPattern(tile, 'repeat');
}
readColors();

function draw() {
  const r = size / 2;
  projection.translate([r, r]).scale((r - 1) * zoom);
  ctx.clearRect(0, 0, size, size);
  const sea = ctx.createRadialGradient(r * .7, r * .6, r * .1, r, r, r);
  sea.addColorStop(0, colors.sea);
  sea.addColorStop(1, colors['sea-edge']);
  ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = sea; ctx.fill();
  ctx.beginPath(); path(graticule); ctx.strokeStyle = colors.grid; ctx.lineWidth = 1; ctx.stroke();
  ctx.beginPath(); path(globeLib.unvisited); ctx.fillStyle = colors.land; ctx.fill();
  if (colors.pattern) { ctx.fillStyle = colors.pattern; ctx.fill(); }
  ctx.beginPath(); path(globeLib.visited); ctx.fillStyle = colors.visited; ctx.fill();
  ctx.beginPath(); path(globeLib.stateBorders); ctx.strokeStyle = colors.borders; ctx.lineWidth = .5; ctx.stroke();
  ctx.beginPath(); path(globeLib.borders); ctx.strokeStyle = colors.borders; ctx.lineWidth = .75; ctx.stroke();

  const [lon, lat] = projection.rotate();
  const box = globe.clientWidth < 420 ? { w: 9, h: 18 } : { w: 10, h: 20 };
  const heads = pins.map((pin, i) => {
    const [x, y] = projection(places[i]);
    const facing = globeLib.geoDistance(places[i], [-lon, -lat]) < 1.4;
    pin.hidden = !facing || Math.hypot(x - r, y - r) > r - 4;
    if (pin.hidden) return null;
    pin.style.left = `${x}px`;
    pin.style.top = `${y}px`;
    const grow = i === stop ? 1.3 : 1;
    return [x - box.w * grow / 2, y - box.h * grow, x + box.w * grow / 2, y];
  });
  const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  // Distance from a name to the middle of a pin
  const away = (label, head) => {
    const x = (head[0] + head[2]) / 2;
    const y = (head[1] + head[3]) / 2;
    return Math.hypot(Math.max(label[0] - x, 0, x - label[2]), Math.max(label[1] - y, 0, y - label[3]));
  };
  const labels = [];
  // The open stop goes first so its name always shows. Each name takes the first spot around
  // its pin that is clear of every other pin and name and closest to its own pin, and is
  // dropped if there is none.
  const order = [stop, ...pins.keys()].filter((i, n, all) => all.indexOf(i) === n);
  order.forEach(i => {
    const head = heads[i];
    if (!head) return;
    const pin = pins[i];
    const [x, y] = [(head[0] + head[2]) / 2, head[3]];
    const [w, h] = labelSizes[i];
    const middle = (head[1] + y) / 2 - h / 2;
    const right = head[2] + 2;
    const left = head[0] - 2 - w;
    const sides = pin.dataset.side === 'left' ? [left, right] : [right, left];
    const spots = [
      ...sides.map(side => [side, middle]),
      ...sides.map(side => [side, head[1] - h / 2]),
      ...sides.map(side => [side, y - h / 2]),
      ...[w / 2, 0, w].map(shift => [x - shift, y + 2]),
      ...[w / 2, 0, w].map(shift => [x - shift, head[1] - h - 2])
    ];
    const covered = ([sx, sy]) => {
      const label = [sx, sy, sx + w, sy + h];
      if (sx < 0 || sy < 0 || label[2] > size || label[3] > size) return Infinity;
      const near = away(label, head);
      const others = heads.filter((other, n) => other && n !== i);
      const hits = [...labels, ...others].filter(other => overlaps(label, other)).length;
      return hits * 10 + others.filter(other => away(label, other) < near).length;
    };
    // Keep the last spot while it still works, so names don't jump around during a spin
    const last = labelSpots[i];
    const counts = spots.map(covered);
    const spot = counts[last] === 0 ? last : counts.indexOf(Math.min(...counts));
    const quiet = counts[spot] > 0 && i !== stop;
    if (!quiet) labelSpots[i] = spot;
    const [sx, sy] = spots[spot];
    if (!quiet) labels.push([sx, sy, sx + w, sy + h]);
    pin.style.setProperty('--x', `${sx - x}px`);
    pin.style.setProperty('--y', `${sy - y}px`);
    pin.classList.toggle('pin--quiet', quiet);
  });
}

function fit() {
  size = canvas.clientWidth;
  if (!size) return; // its tab is closed
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = canvas.height = Math.round(size * scale);
  pins.forEach(pin => { pin.hidden = false; });
  labelSizes = pins.map(pin => {
    const label = pin.querySelector('span');
    return [label.offsetWidth, label.offsetHeight];
  });
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  draw();
}

function halt() { cancelAnimationFrame(motion); }

function animate(ms, frame) {
  halt();
  if (calm.matches) { frame(1); draw(); return; }
  const start = performance.now();
  (function tick(now) {
    const t = Math.min(Math.max((now - start) / ms, 0), 1);
    frame(1 - (1 - t) ** 3);
    draw();
    if (t < 1) motion = requestAnimationFrame(tick);
  })(start);
}

function turn(lon, lat) {
  projection.rotate([lon, Math.max(-85, Math.min(85, lat))]);
}

function spinTo(i) {
  const [lon0, lat0] = projection.rotate();
  const lon = ((-places[i][0] - lon0 + 540) % 360 + 360) % 360 - 180;
  const lat = -places[i][1] - lat0;
  animate(900, t => turn(lon0 + lon * t, lat0 + lat * t));
}

function openStop(i) {
  stop = (i + stops.length) % stops.length;
  // Cities from one trip share its photos, under the name of the city that was picked
  stops.forEach(place => { place.hidden = place !== stops[stop]; });
  stops[stop].querySelector('h4').textContent = pins[stop].textContent;
  pins.forEach((pin, n) => pin.setAttribute('aria-pressed', String(n === stop)));
}

function visit(i) {
  openStop(i);
  spinTo(stop);
}

// Previous and next go trip by trip, past places that have no photos
function visitTrip(by) {
  let i = stop;
  do i = (i + by + stops.length) % stops.length;
  while (stops[i] === stops[stop] || !stops[i].querySelector('.place__photos'));
  while (stops[i - 1] === stops[i]) i--;
  visit(i);
}

let zoomGoal = 1;
function setZoom(value, ms = 300) {
  const from = zoom;
  const to = zoomGoal = Math.max(1, Math.min(maxZoom, value));
  zoomIn.disabled = to === maxZoom;
  zoomOut.disabled = to === 1;
  animate(ms, t => { zoom = from + (to - from) * t; });
}

// The scroll wheel zooms while the mouse is over the globe. A scroll that started elsewhere on
// the page keeps scrolling the page, and so does scrolling out from a globe at its normal size.
let wheelAt = -Infinity;
let wheelZooms = false;
window.addEventListener('wheel', e => {
  if (e.timeStamp - wheelAt > 250) {
    const further = e.deltaY < 0 ? zoomGoal < maxZoom : zoomGoal > 1;
    wheelZooms = globe.contains(e.target) && e.deltaY !== 0 && (further || e.ctrlKey);
  }
  wheelAt = e.timeStamp;
  if (!wheelZooms || !globe.contains(e.target)) return;
  e.preventDefault();
  const pixels = e.deltaY * [1, 33, 400][e.deltaMode];
  const step = Math.max(-150, Math.min(150, pixels)) * (e.ctrlKey ? .01 : .002);
  const next = Math.max(1, Math.min(maxZoom, zoomGoal * Math.exp(-step)));
  if (next !== zoomGoal) setZoom(next, 150);
}, { passive: false });

// Dragging, with a little momentum on release
let drag = null;
let dragged = false;

globe.addEventListener('pointerdown', e => {
  if (e.button) return;
  halt();
  dragged = false;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, vx: 0, vy: 0 };
});
globe.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (!dragged) {
    if (Math.hypot(dx, dy) < 5) return;
    dragged = true;
    globe.setPointerCapture(e.pointerId);
    globe.classList.add('is-dragging');
  }
  const degrees = 115 / (size * zoom);
  const [lon, lat] = projection.rotate();
  turn(lon + dx * degrees, lat - dy * degrees);
  const ms = Math.max(e.timeStamp - drag.at, 1);
  Object.assign(drag, { x: e.clientX, y: e.clientY, at: e.timeStamp, vx: dx * degrees / ms, vy: -dy * degrees / ms });
  draw();
});
function release(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const { vx, vy, at } = drag;
  drag = null;
  globe.classList.remove('is-dragging');
  if (!dragged || calm.matches || e.timeStamp - at > 80 || Math.hypot(vx, vy) < .01) return;
  const [lon, lat] = projection.rotate();
  animate(1200, t => turn(lon + vx * 400 * t, lat + vy * 400 * t));
}
globe.addEventListener('pointerup', release);
globe.addEventListener('pointercancel', release);
globe.addEventListener('click', e => {
  if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; }
}, true);

canvas.addEventListener('keydown', e => {
  const by = { ArrowLeft: [15, 0], ArrowRight: [-15, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
  if (!by) return;
  e.preventDefault();
  halt();
  const [lon, lat] = projection.rotate();
  turn(lon + by[0] / zoom, lat + by[1] / zoom);
  draw();
});

pins.forEach((pin, i) => pin.addEventListener('click', () => visit(i)));
document.getElementById('place-prev').addEventListener('click', () => visitTrip(-1));
document.getElementById('place-next').addEventListener('click', () => visitTrip(1));
zoomIn.addEventListener('click', () => setZoom(zoomGoal * 1.6));
zoomOut.addEventListener('click', () => setZoom(zoomGoal / 1.6));
document.querySelector('.travel__globe').hidden = false;
turn(-places[0][0], -places[0][1]);
openStop(0);
new ResizeObserver(fit).observe(canvas);
document.fonts.ready.then(fit);

// Steel bridge 3D model: loaded only when it comes near the screen, over a still picture of the same view
const model = document.getElementById('bridge-model');
new IntersectionObserver((entries, watch) => {
  if (!entries.some(e => e.isIntersecting)) return;
  watch.disconnect();
  const code = document.createElement('script');
  code.src = model.dataset.src;
  document.body.append(code);
}, { rootMargin: '400px' }).observe(model);
