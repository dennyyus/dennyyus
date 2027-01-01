// Draws the past year of GitHub contributions as a pixel city: one building per week.
// Run: GITHUB_TOKEN=... node scripts/city.mjs   (or pass a saved API response as the first argument)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const LOGIN = 'dennyyus';
const query = `{user(login:"${LOGIN}"){contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}`;

async function load() {
  if (process.argv[2]) return JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${process.env.GITHUB_TOKEN}` },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  return res.json();
}

const body = await load();
const cal = body.data?.user?.contributionsCollection?.contributionCalendar;
if (!cal) throw new Error(`No contribution data: ${JSON.stringify(body.errors ?? body)}`);
const allWeeks = cal.weeks.map(w => ({
  start: w.contributionDays[0].date,
  n: w.contributionDays.reduce((s, d) => s + d.contributionCount, 0),
}));

const themes = {
  light: { ink: '#1f2328', soft: '#59636e', line: '#d1d9e0', walls: ['#2da44e', '#1a7f37', '#4ac26b'], roof: '#116329', lit: '#fff3b0', dim: '#aceebb', plot: '#dfe5ea', edge: '#231a18' },
  dark: { ink: '#f0f6fc', soft: '#9198a1', line: '#3d444d', walls: ['#2ea043', '#196c2e', '#3fb950'], roof: '#7ee787', lit: '#ffe27a', dim: '#0f5323', plot: '#2a313a', edge: '#0d1117' },
};

// Tala, the builder from dennyyus.github.io: 13 body rows, then two pairs of leg rows
const tala = [
  '.....TTTT.......',
  '....TTTTTT......',
  '...TTTTTTTT.....',
  '...TTTSSSST.....',
  '...TTSSeSeS.....',
  '...TTSSeSeS.....',
  '...TTSSSSSS.ggg.',
  '....OOOOOO..ggg.',
  '..OOOOOOOO...n..',
  '.OO.CCCCCC...n..',
  '....CCCCCCCSSn..',
  '....CCYYCC...n..',
  '....CCCCCC......',
  '....NN..NN......',
  '...nnn..nnn.....',
  '.....NNNN.......',
  '.....nnnnn......',
];
const hue = { e: '#231a18', T: '#2f8f83', S: '#e9b48a', O: '#f08a3c', C: '#fff3e2', Y: '#f7c948', N: '#7a68a0', n: '#8a5a3c', g: '#8a94a3' };

const r = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;

function sprite(rows, px, edge, rowOffset = 0) {
  const at = (i, j) => rows[j]?.[i] ?? '.';
  let out = '';
  for (let j = -1; j <= rows.length; j++) for (let i = -1; i <= 16; i++) {
    const v = at(i, j);
    const touches = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)].some(n => n !== '.');
    if (v === '.' && !touches) continue;
    out += r(i * px, (j + rowOffset) * px, px, px, v === '.' ? edge : hue[v]);
  }
  return out;
}

// A round number at or above the busiest week, so the scale reads cleanly
function niceMax(n) {
  for (let p = 10; ; p *= 10) for (const m of [1, 2, 3, 5]) if (m * p >= n) return m * p;
}

const monthOf = w => w?.start.slice(5, 7);

function draw(t, { W, count, font }) {
  const weeks = allWeeks.slice(-count);
  const full = weeks.length === allWeeks.length;
  const total = full ? cal.totalContributions : weeks.reduce((s, w) => s + w.n, 0);
  const span = full ? 'in the last year' : 'in the last 6 months';
  const H = 300, left = font * 2.6, ground = H - font - 16, top = font * 2 + 34;
  const step = (W - left - 4) / weeks.length, bw = Math.floor(step) - 2;
  const max = niceMax(Math.max(...weeks.map(w => w.n), 1));
  const y = n => ground - Math.round(((ground - top) * n) / max);
  const text = (x, yy, s, extra = '') => `<text x="${x}" y="${yy}" fill="${t.soft}" font-size="${font}" ${extra}>${s}</text>`;

  let out = text(0, font + 2, `<tspan font-weight="600" fill="${t.ink}">${total.toLocaleString('en-US')} contributions</tspan> ${span}`);
  out += text(W, font + 2, 'by week', 'text-anchor="end"');
  for (const n of [max / 2, max]) {
    out += `<line x1="${left}" x2="${W}" y1="${y(n)}" y2="${y(n)}" stroke="${t.line}" stroke-dasharray="2 6"/>`;
    out += text(left - 8, y(n) + font / 3, n, 'text-anchor="end"');
  }

  let lastLabel = -99;
  weeks.forEach((w, i) => {
    const x = Math.round(left + i * step);
    const newMonth = i ? monthOf(w) !== monthOf(weeks[i - 1]) : monthOf(weeks[2]) === monthOf(w);
    if (newMonth && i - lastLabel >= 3 && x < W - font * 2) {
      lastLabel = i;
      out += text(x, H - 4, new Date(`${w.start}T00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }));
    }
    if (!w.n) { out += r(x, ground - 3, bw, 3, t.plot); return; }
    const tall = Math.max(ground - y(w.n), 5);
    let b = r(x, ground - tall, bw, tall, t.walls[i % 3]) + r(x, ground - tall, bw, 3, t.roof);
    if (tall > 46 && i % 2) b += r(x + Math.floor(bw / 2) - 1, ground - tall - 9, 2, 9, t.roof);
    const cols = bw >= 11 ? 2 : 1, gap = (bw - cols * 3) / (cols + 1);
    for (let wy = ground - tall + 8, k = 0; wy < ground - 6; wy += 8, k++) for (let c = 0; c < cols; c++) {
      b += r(+(x + gap + c * (3 + gap)).toFixed(1), wy, 3, 4, (i * 7 + k * 5 + c * 3) % 4 ? t.lit : t.dim);
    }
    out += `<g class="b" style="animation-delay:${(i * 0.045).toFixed(2)}s">${b}</g>`;
  });
  out += r(left, ground, W - left, 2, t.soft);

  // Tala walks the street and back. Stands still for people who ask for less motion.
  const px = 2, end = W - 36;
  const legs = [tala.slice(13, 15), tala.slice(15, 17)].map((rows, k) => `<g class="l${k}">${sprite(rows, px, t.edge, 13)}</g>`).join('');
  out += `<g class="walk"><g transform="translate(0 ${ground - 30})"><g class="face">${legs}${sprite(tala.slice(0, 13), px, t.edge)}</g></g></g>`;

  const label = `${total} GitHub contributions ${span}, drawn as a city with one building per week`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI','Noto Sans',Helvetica,Arial,sans-serif">
<style>
.walk{transform:translateX(${end}px)}.l1{visibility:hidden}.face{transform-origin:16px 0}
@media(prefers-reduced-motion:no-preference){
.b{transform-box:fill-box;transform-origin:50% 100%;animation:rise .9s cubic-bezier(.2,.8,.3,1) backwards}
.walk{animation:walk ${Math.round(W / 13)}s linear infinite}.face{animation:face ${Math.round(W / 13)}s step-end infinite}
.l0{animation:a .5s step-end infinite}.l1{animation:b .5s step-end infinite}}
@keyframes rise{from{transform:scaleY(0)}}
@keyframes walk{0%,100%{transform:translateX(${left}px)}50%{transform:translateX(${end}px)}}
@keyframes face{0%{transform:none}50%{transform:scaleX(-1)}}
@keyframes a{0%{visibility:visible}50%{visibility:hidden}}
@keyframes b{0%{visibility:hidden}50%{visibility:visible}}
</style>
${out}
</svg>
`;
}

mkdirSync('assets', { recursive: true });
for (const [name, t] of Object.entries(themes)) {
  writeFileSync(`assets/city-${name}.svg`, draw(t, { W: 840, count: allWeeks.length, font: 15 }));
  writeFileSync(`assets/city-${name}-small.svg`, draw(t, { W: 400, count: 26, font: 15 }));
}
console.log(`Drew ${cal.totalContributions} contributions over ${allWeeks.length} weeks`);
