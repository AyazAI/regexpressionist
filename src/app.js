const COLS = 32, ROWS = 16, LENGTH = COLS * ROWS + ROWS - 1;
const NAMES = 'cat fish house tree star sun butterfly umbrella flower snowman bicycle smiley'.split(' ');
const COLOURS = ['#ff8a3d', '#43b8ff', '#ff6a5e', '#3fcf74', '#ffd21f', '#ffae00', '#c58bff', '#5f9dff', '#ff7fc0', '#6fdce6', '#b4dc3a', '#ffe66b'];
const SOURCE = document.getElementById('regex').textContent.trim();
const EXAMPLES = JSON.parse(document.getElementById('examples').textContent);
const RE = new RegExp(SOURCE, 's');
const $ = id => document.getElementById(id);

/* ---------- Reading the pattern's own structure, so the wall can show what matched ---------- */

// Split the pattern into its lookaheads and note which capture groups each one holds.
// Bundles of lookaheads sit inside (?:(?!)|...), so a lookahead can start at depth 0 or 1.
const pieces = [];
{
  const open = [];
  let group = 0;
  for (let i = 0; i < SOURCE.length; i++) {
    const ch = SOURCE[i];
    if (ch === '\\') { i++; continue; }
    if (ch === '(') {
      open.push({ start: i, first: group + 1 });
      if (SOURCE[i + 1] !== '?' || /[a-z]/.test(SOURCE[i + 3])) group++;
    } else if (ch === ')') {
      const { start, first } = open.pop();
      if (open.length > 1) continue;
      const text = SOURCE.slice(start, i + 1);
      const kind = !open.length ? text.startsWith('(?:(?<') && 'verdict'
        : !text.startsWith('(?=') || SOURCE.startsWith('(?:(?<', open[0].start) ? ''
        : /^\(\?=\(\?:\\\d+\.\)\?/.test(text) ? 'neuron' : /^\(\?=\(\?:/.test(text) ? 'eye' : 'vote';
      if (kind) pieces.push({ start, end: i + 1, first, count: group - first + 1, kind, text });
    }
  }
}
const votes = pieces.filter(p => p.kind === 'vote');
const neurons = pieces.filter(p => p.kind === 'neuron');
const eyes = pieces.filter(p => p.kind === 'eye');
const verdict = pieces.find(p => p.kind === 'verdict');
// How many votes each neuron output gives each answer, read back out of the pattern.
const gives = {};
votes.forEach((v, k) => {
  for (const [, g, dots, n] of v.text.matchAll(/\(\?:\\(\d+)(?:\.\{(\d+)\}|(\.+))\)\?/g))
    (gives[g] ||= new Array(NAMES.length).fill(0))[k] = dots ? +dots : n.length;
});
const branches = [];
for (const m of verdict.text.matchAll(/\(\?<[a-z]+>/g)) branches.push(verdict.start + m.index);
branches.push(verdict.end);

/* ---------- Strokes to text ---------- */

let strokes = [];
function strokesToText(list) {
  const pts = list.flat();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = 29 / Math.max(x1 - x0, y1 - y0, 1), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill('.'));
  const clamp = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v)));
  const dot = (x, y) => { for (const d of [-0.5, 0.5]) grid[clamp(y / 2, ROWS)][clamp(x + d, COLS)] = '#'; };
  for (const s of list) {
    const q = s.map(([x, y]) => [(x - cx) * k + 16, (y - cy) * k + 16]);
    for (let i = 0; i + 1 < q.length; i++) {
      const dx = q[i + 1][0] - q[i][0], dy = q[i + 1][1] - q[i][1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 4));
      for (let t = 0; t < n; t++) dot(q[i][0] + dx * t / n, q[i][1] + dy * t / n);
    }
    dot(...q[q.length - 1]);
  }
  return grid.map(r => r.join('')).join('\n');
}
// Pasted art of another size: anything that isn't a space or a dot is ink. Fit it to the grid.
function textToGrid(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const cells = [];
  lines.forEach((l, y) => [...l].forEach((c, x) => { if (!/[\s.]/.test(c)) cells.push([x, y]); }));
  const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill('.'));
  if (cells.length) {
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 + 1, h = Math.max(...ys) - y0 + 1;
    const k = Math.min(30 / w, 15 / h), wide = Math.max(1, Math.round(w * k)), high = Math.max(1, Math.round(h * k));
    const ox = Math.floor((COLS - wide) / 2), oy = Math.floor((ROWS - high) / 2);
    const put = (x, y) => { grid[oy + Math.min(high - 1, y)][ox + Math.min(wide - 1, x)] = '#'; };
    if (k < 1) for (const [x, y] of cells) put(Math.floor((x - x0) * k), Math.floor((y - y0) * k));
    else {
      const ink = new Set(cells.map(c => c.join()));
      for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) if (ink.has([x0 + Math.floor(x / k), y0 + Math.floor(y / k)].join())) put(x, y);
    }
  }
  return grid.map(r => r.join('')).join('\n');
}
const BLANK = Array(ROWS).fill('.'.repeat(COLS)).join('\n');

/* ---------- The sketchpad ---------- */

const pad = $('pad'), pen = pad.getContext('2d');
let last = null, playing = 0;
function sizePad() { const r = Math.min(3, devicePixelRatio || 1), w = pad.clientWidth; pad.width = pad.height = Math.round(w * r); drawPad(); }
function drawPad() {
  const s = pad.width / 256;
  pen.setTransform(s, 0, 0, s, 0, 0); pen.clearRect(0, 0, 256, 256);
  pen.lineWidth = 7; pen.lineCap = pen.lineJoin = 'round'; pen.strokeStyle = '#15130f';
  for (const st of strokes) { pen.beginPath(); pen.moveTo(...st[0]); for (const p of st) pen.lineTo(...p); if (st.length === 1) pen.lineTo(st[0][0] + .1, st[0][1]); pen.stroke(); }
  $('hint').hidden = strokes.length > 0;
}
const at = e => { const b = pad.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 256, (e.clientY - b.top) / b.height * 256]; };
let fresh = true;
pad.addEventListener('pointerdown', e => {
  if (e.button) return;
  if (playing || !fresh) { strokes = []; } // an example was showing: start over
  playing++; playing = 0; stopPlaying(); fresh = true;
  pad.setPointerCapture(e.pointerId); last = [at(e)]; strokes.push(last); changed(); e.preventDefault();
});
pad.addEventListener('pointermove', e => {
  if (!last) return;
  for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) last.push(at(c));
  changed();
});
for (const t of ['pointerup', 'pointercancel']) pad.addEventListener(t, () => { last = null; });
let queued = false;
function changed() {
  if (queued) return; queued = true;
  requestAnimationFrame(() => { queued = false; drawPad(); setText(strokes.length ? strokesToText(strokes) : BLANK); });
}

/* ---------- Examples ---------- */

let timer = 0, turn = Math.floor(Math.random() * EXAMPLES.length);
function stopPlaying() { clearInterval(timer); timer = 0; }
function fit(drawing) {
  const w = Math.max(...drawing.flatMap(s => s[0])), h = Math.max(...drawing.flatMap(s => s[1])), k = 210 / Math.max(w, h, 1);
  return drawing.map(s => s[0].map((x, i) => [x * k + (256 - w * k) / 2, s[1][i] * k + (256 - h * k) / 2]));
}
function partOf(full, share) { // the first part of a drawing, by ink length
  const len = s => s.reduce((a, p, i) => i ? a + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 1, 0);
  let left = full.reduce((a, s) => a + len(s), 0) * share; const out = [];
  for (const s of full) {
    if (left <= 0) break; const part = [s[0]]; left--;
    for (let i = 1; i < s.length && left > 0; i++) {
      const d = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]), t = Math.min(1, left / (d || 1));
      part.push([s[i - 1][0] + (s[i][0] - s[i - 1][0]) * t, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * t]); left -= d;
    }
    out.push(part);
  }
  return out;
}
function show(share, full) { strokes = partOf(full, share); drawPad(); setText(strokesToText(strokes)); }
function play(n) {
  stopPlaying(); fresh = false;
  const full = fit(EXAMPLES[n][1]);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return show(1, full);
  const t0 = performance.now();
  timer = setInterval(() => { const f = Math.min(1, (performance.now() - t0) / 1100); show(f, full); if (f === 1) stopPlaying(); }, 33);
}

/* ---------- Running the regex ---------- */

const box = $('text');
let match = null;
function setText(t) { box.value = t; run(); }
function run() {
  const text = box.value, blank = !text.includes('#');
  const t0 = performance.now();
  match = blank ? null : RE.exec(text);
  const ms = performance.now() - t0;
  const word = $('word');
  if (match) {
    const name = NAMES.find(n => match.groups[n] !== undefined), k = NAMES.indexOf(name);
    word.textContent = name; word.style.background = COLOURS[k];
    $('note').textContent = `Matched in ${ms < 10 ? ms.toFixed(1) : Math.round(ms)} ms.`;
  } else {
    word.style.background = 'none'; word.textContent = blank ? '…' : 'no match';
    $('note').textContent = blank ? 'Nothing to match yet.' : `The pattern needs exactly ${ROWS} rows of ${COLS} characters, only # and dots.`;
  }
  const tally = votes.map(v => match ? LENGTH - match[v.first].length : 0), low = Math.min(...tally), high = Math.max(...tally);
  // Each tally is a capture: the shorter it is, the more votes. Bars start at last place.
  votes.forEach((v, k) => {
    bars[k].fill.style.transform = `scaleX(${high > low ? (tally[k] - low) / (high - low) : 0})`;
    bars[k].row.classList.toggle('top', !!match && match.groups[NAMES[k]] !== undefined);
  });
  paint();
}
const bars = NAMES.map((n, k) => {
  const row = document.createElement('li'), label = document.createElement('span'), track = document.createElement('i'), fill = document.createElement('b');
  label.textContent = n; fill.style.background = COLOURS[k]; track.append(fill); row.append(label, track); $('bars').append(row); return { row, fill };
});
box.addEventListener('input', () => { stopPlaying(); strokes = []; fresh = true; drawPad(); $('hint').hidden = true; run(); });
box.addEventListener('paste', e => {
  const t = e.clipboardData.getData('text');
  if (t.includes('\n')) { e.preventDefault(); stopPlaying(); strokes = []; drawPad(); $('hint').hidden = true; setText(new RegExp(`^([#.]{${COLS}}\\n){${ROWS - 1}}[#.]{${COLS}}\\n?$`).test(t) ? t.trimEnd() : textToGrid(t)); }
});

/* ---------- The wall ---------- */

const wall = $('wall'), g = wall.getContext('2d');
let ink, cw, lh, perRow, perCol, columns, step, dpr;
const GAP = 8;
// The pattern is set in narrow newspaper columns, so each neuron becomes a block instead of a thin line.
function layWall() {
  dpr = Math.min(2, devicePixelRatio || 1);
  const w = wall.parentElement.clientWidth;
  lh = w < 700 ? 3.6 : 4.6;
  columns = Math.max(3, Math.round(w / 156)); step = (w + GAP) / columns;
  perRow = Math.round((step - GAP) / (lh * .56)); cw = (step - GAP) / perRow;
  perCol = Math.ceil(SOURCE.length / perRow / columns);
  const h = perCol * lh;
  wall.style.height = h + 'px'; wall.width = w * dpr; wall.height = Math.ceil(h * dpr);
  ink = document.createElement('canvas'); ink.width = wall.width; ink.height = wall.height;
  const c = ink.getContext('2d'); c.scale(dpr, dpr); c.font = `${lh * .98}px "DM Mono", monospace`; c.fillStyle = '#15130f'; c.textBaseline = 'top';
  const scale = cw / c.measureText('.').width; c.scale(scale, 1);
  for (let r = 0; r * perRow < SOURCE.length; r++) c.fillText(SOURCE.substr(r * perRow, perRow), Math.floor(r / perCol) * step / scale, r % perCol * lh);
  paint();
}
function mark(a, b, colour) {
  g.fillStyle = colour;
  for (let r = Math.floor(a / perRow); r * perRow < b; r++) {
    const s = Math.max(a, r * perRow) - r * perRow, e = Math.min(b, (r + 1) * perRow) - r * perRow;
    // whole device pixels, so rows of one block meet without seams
    const y = Math.round(r % perCol * lh * dpr), y2 = Math.round((r % perCol + 1) * lh * dpr), x = Math.floor(r / perCol) * step;
    g.fillRect(Math.round((x + s * cw) * dpr), y, Math.round((e - s) * cw * dpr), y2 - y);
  }
}
function paint() {
  if (!ink) return;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, wall.width, wall.height);
  let on = 0;
  if (match) {
    for (const p of eyes) if (match[p.first] === '') mark(p.start, p.end, '#cfcabb');
    for (const p of neurons) {
      const sum = new Array(NAMES.length).fill(0); let lit = 0;
      for (let i = 0; i < p.count; i++) if (match[p.first + i] === '') { lit++; gives[p.first + i]?.forEach((v, k) => sum[k] += v); }
      if (!lit) continue; on++;
      g.globalAlpha = .4 + .6 * lit / p.count; mark(p.start, p.end, COLOURS[sum.indexOf(Math.max(...sum))]);
    }
    g.globalAlpha = 1;
    const k = NAMES.findIndex(n => match.groups[n] !== undefined);
    mark(votes[k].start, votes[k].end, COLOURS[k]); mark(branches[k], branches[k + 1] - 1, COLOURS[k]);
  }
  $('lit').textContent = `${on} of ${neurons.length} neurons on`;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .6; g.drawImage(ink, 0, 0); g.globalAlpha = 1;
}
// Magnifier
const lens = $('lens');
const about = i => {
  const p = pieces.find(p => i >= p.start && i < p.end); if (!p) return 'the ends';
  if (p.kind === 'eye') { const on = match?.[p.first] === ''; return `reads one character${match ? on ? ': yes' : ': no' : ''}`; }
  if (p.kind === 'neuron') { const n = [...Array(p.count).keys()].filter(j => match?.[p.first + j] === '').length; return `neuron ${neurons.indexOf(p) + 1}${match ? n ? ', on' : ', off' : ''}`; }
  if (p.kind === 'vote') return `counts votes for ${NAMES[votes.indexOf(p)]}`;
  const k = branches.findLastIndex(b => b <= i); return k < 0 ? 'picks the winner' : `true if ${NAMES[k]} wins`;
};
wall.addEventListener('pointermove', e => {
  const b = wall.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
  const c = Math.floor(x / step), col = Math.floor((x - c * step) / cw), row = c * perCol + Math.min(perCol - 1, Math.floor(y / lh)), i = row * perRow + col;
  if (col >= perRow || y < 0 || i < 0 || i >= SOURCE.length) return lens.hidden = true;
  lens.hidden = false; const lines = [];
  for (let r = -2; r <= 2; r++) { const s = (row + r) * perRow + Math.max(0, Math.min(perRow - 34, col - 17)); lines.push(s >= 0 ? SOURCE.slice(s, s + 34) : ''); }
  lens.firstElementChild.textContent = lines.join('\n'); lens.lastElementChild.textContent = about(i);
  const w = lens.offsetWidth; lens.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX - w / 2)) + 'px';
  const top = e.clientY - lens.offsetHeight - 18; lens.style.top = (top < 8 ? e.clientY + 22 : top) + 'px';
});
wall.addEventListener('pointerleave', () => { lens.hidden = true; });

/* ---------- Buttons ---------- */

$('clear').onclick = () => { stopPlaying(); strokes = []; fresh = true; drawPad(); setText(BLANK); };
$('example').onclick = () => { turn = (turn + 5) % EXAMPLES.length; play(turn); };
const copy = (id, get) => $(id).onclick = async e => {
  const b = e.currentTarget, was = b.dataset.label ||= b.textContent;
  try { await navigator.clipboard.writeText(get()); b.textContent = 'Copied'; } catch { b.textContent = 'Copying is blocked here'; }
  setTimeout(() => { b.textContent = was; }, 1500);
};
copy('copy', () => SOURCE); copy('copytext', () => box.value);
$('size').textContent = SOURCE.length.toLocaleString('en-US');

let width = 0;
new ResizeObserver(() => { if (innerWidth !== width) { width = innerWidth; sizePad(); layWall(); } }).observe(document.documentElement);
document.fonts.load('10px "DM Mono"').then(() => { sizePad(); layWall(); play(turn); });
if (window.__film) window.__app = { EXAMPLES, fit, show, stopPlaying };
