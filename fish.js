/*
 * fish.js — the "My fish" jar style: each kid's own betta in a tank like their real one.
 *
 *   Stickers decorate the tank: plants at the first prize level, the kid's own decoration (pineapple
 *   house, shark, castle) at the second, a treasure chest and bubbles at the third, and at the top prize
 *   a bubble nest (what a happy betta builds). New stickers drop food in for the fish.
 *   The fish grows with time, from the day it arrived: full size after about six weeks. (Not from
 *   stickers, so joke stickers that get undone don't count.)
 *   On the kid's page, tapping the water drops a pellet and the fish swims over to eat it. After a few
 *   it's full: real bettas only need a little food.
 *
 * Each kid's fish settings live on the kid as `fish: { name, look, tank, decor, since }` (Settings).
 */

export const FISH_LOOKS = {
  pink: { name: 'Pink & lavender', body: '#f8e6ef', belly: '#fdf4f8', fin1: '#cdb0ef', fin2: '#f3a7c9', dorsal: '#d9b8f0', lips: '#e0566f' },
  yellow: { name: 'Yellow & blue marble', body: '#f2ad3a', belly: '#f7c66a', fin1: '#f4a62c', fin2: '#203b63', dorsal: '#172a49', lips: '#c97a1a', marble: ['#1b2d4d', '#2f6c9c', '#f1f1ec'] },
  blue: { name: 'Blue', body: '#3b82f6', belly: '#93c5fd', fin1: '#2563eb', fin2: '#7dd3fc', dorsal: '#1d4ed8', lips: '#1e3a8a' },
  red: { name: 'Red', body: '#ef4444', belly: '#fca5a5', fin1: '#dc2626', fin2: '#fb7185', dorsal: '#b91c1c', lips: '#7f1d1d' },
  purple: { name: 'Purple', body: '#8b5cf6', belly: '#c4b5fd', fin1: '#7c3aed', fin2: '#f0abfc', dorsal: '#6d28d9', lips: '#4c1d95' },
  white: { name: 'White', body: '#f8fafc', belly: '#ffffff', fin1: '#e2e8f0', fin2: '#cbd5e1', dorsal: '#e2e8f0', lips: '#f472b6' },
};
export const FISH_TANKS = { tall: 'Tall tank', wide: 'Wide tank' };
export const FISH_DECOR = { pineapple: 'Pineapple house', shark: 'Shark', castle: 'Castle', none: 'Nothing' };
const GROWN_DAYS = 42; // full size after about six weeks

// Sensible first settings (these two match the kids' real fish).
export function fishFor(kid, index = 0) {
  const presets = {
    shae: { name: 'Addison', look: 'pink', tank: 'tall', decor: 'pineapple' },
    ellis: { name: 'Ellis', look: 'yellow', tank: 'wide', decor: 'shark' },
  };
  const base = presets[String(kid.name).trim().toLowerCase()] || (index % 2 ? presets.ellis : { ...presets.shae, name: '' });
  return { since: new Date().toISOString().slice(0, 10), ...base, ...(kid.fish || {}) };
}
const fishName = (f) => (f.name || '').trim() || 'My fish';
const daysSince = (since) => Math.max(0, Math.floor((Date.now() - Date.parse(since || Date.now())) / 864e5));

const TANKS = {
  // x0, x1: water left/right; y0: water surface; y1: gravel top. Plus how the glass is drawn.
  tall: { x0: 50, x1: 168, y0: 44, y1: 226, fish: 0.9 },
  wide: { x0: 14, x1: 194, y0: 78, y1: 226, fish: 1.1 },
};

export function betta(look, flipId) {
  const L = FISH_LOOKS[look] || FISH_LOOKS.pink;
  const marble = L.marble
    ? `<ellipse cx="-6" cy="-4" rx="9" ry="5" fill="${L.marble[0]}" opacity=".85"/><ellipse cx="6" cy="3" rx="6" ry="4" fill="${L.marble[1]}" opacity=".8"/>
       <ellipse cx="-12" cy="4" rx="5" ry="3" fill="${L.marble[2]}" opacity=".9"/><ellipse cx="12" cy="-5" rx="4" ry="2.6" fill="${L.marble[0]}" opacity=".7"/>`
    : '';
  const rays = Array.from({ length: 7 }, (_, i) => {
    const a = (-0.75 + (i / 6) * 1.5);
    return `<path d="M-18,0 L${(-18 - 42 * Math.cos(a)).toFixed(1)},${(42 * Math.sin(a)).toFixed(1)}" stroke="${L.fin2}" stroke-width="1.6" opacity=".55"/>`;
  }).join('');
  return `<defs><linearGradient id="${flipId}-tail" x1="1" x2="0"><stop offset="0" stop-color="${L.fin1}"/><stop offset="1" stop-color="${L.fin2}"/></linearGradient></defs>
    <path class="fish-tail" d="M-16,-4 C-34,-34 -66,-36 -64,-6 C-66,4 -66,10 -64,14 C-62,38 -34,34 -16,5 Z" fill="url(#${flipId}-tail)"/>
    ${rays}
    <path d="M-4,-8 C-10,-30 -30,-30 -34,-12 C-26,-12 -14,-8 -10,-6 Z" fill="${L.dorsal}" opacity=".95"/>
    <path d="M-2,7 C-8,26 -30,30 -36,14 C-26,12 -14,10 -8,7 Z" fill="${L.fin1}" opacity=".9"/>
    <ellipse cx="0" cy="0" rx="24" ry="11" fill="${L.body}"/>
    <ellipse cx="2" cy="4" rx="18" ry="5" fill="${L.belly}" opacity=".8"/>
    ${marble}
    <path class="fish-pec" d="M8,3 C2,10 0,14 4,15 C8,12 10,8 10,4 Z" fill="${L.fin2}" opacity=".7"/>
    <circle cx="15" cy="-3" r="3.2" fill="#111827"/><circle cx="16" cy="-4" r="1" fill="#fff"/>
    <path d="M22,1 q2.5,0.5 2,2.5" stroke="${L.lips}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
}

function gravel(tank, key) {
  const t = TANKS[tank];
  const colors = ['#f472b6', '#60a5fa', '#facc15', '#4ade80', '#fb923c', '#a78bfa', '#f87171'];
  let out = '';
  let seed = 7;
  const r = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let y = t.y1 + 3; y < 246; y += 5)
    for (let x = t.x0 + 2; x < t.x1; x += 5.2) out += `<ellipse cx="${(x + r() * 3).toFixed(1)}" cy="${(y + r() * 2).toFixed(1)}" rx="2.6" ry="2.1" fill="${colors[Math.floor(r() * colors.length)]}"/>`;
  return `<g clip-path="url(#water-${key})">${out}</g>`;
}

function decorations(tank, decor, got, full, key) {
  const t = TANKS[tank];
  const floor = t.y1 + 2;
  let out = '';
  if (got >= 1) {
    // a green plant on the left, a pink one on the right
    const gx = t.x0 + 14;
    out += `<g class="sway">${[0, 1, 2, 3, 4].map((i) => `<path d="M${gx},${floor} q${-8 + i * 4},-${30 + i * 8} ${-4 + i * 3},-${50 + i * 10}" stroke="#22c55e" stroke-width="5" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
    const px = t.x1 - 16;
    out += `<g class="sway" style="animation-delay:.8s">${[0, 1, 2, 3].map((i) => `<path d="M${px},${floor} q${-6 + i * 4},-${22 + i * 6} ${-2 + i * 3},-${34 + i * 8}" stroke="#ec4899" stroke-width="6" fill="none" stroke-linecap="round"/>`).join('')}</g>`;
  }
  if (got >= 2) {
    const cx = tank === 'tall' ? t.x0 + 30 : (t.x0 + t.x1) / 2 + 12;
    if (decor === 'pineapple')
      out += `<g transform="translate(${cx} ${floor})">
        <path d="M-6,-48 l-6,-16 l8,8 l2,-14 l4,14 l8,-10 l-4,16 Z" fill="#65a30d"/>
        <ellipse cx="0" cy="-24" rx="20" ry="26" fill="#f6b73c"/>
        <path d="M-16,-36 L14,-8 M-6,-48 L18,-24 M-18,-20 L4,0 M14,-38 L-14,-8 M4,-48 L-18,-24 M18,-22 L-2,0" stroke="#c9851d" stroke-width="1.5"/>
        <circle cx="-4" cy="-28" r="6" fill="#64748b" stroke="#475569" stroke-width="2"/><path d="M4,0 v-12 a6,6 0 0 1 12,0 v12 Z" fill="#64748b"/>
      </g>`;
    else if (decor === 'shark')
      out += `<g transform="translate(${cx} ${floor})">
        <path d="M-34,0 C-34,-34 -10,-50 18,-46 C34,-44 40,-28 34,0 Z" fill="#94a3b8"/>
        <path d="M-22,0 C-22,-22 -6,-34 10,-32 C22,-30 26,-18 22,0 Z" fill="#b91c1c"/>
        <path d="M-20,-14 l4,7 l4,-8 l4,8 l4,-9 l4,9 l4,-9 l4,8 l4,-7" fill="#fff" stroke="#fff" stroke-width="1"/>
        <path d="M-21,-4 l4,-6 l4,6 l4,-6 l4,6 l4,-6 l4,6 l4,-6 l4,6" fill="#fff"/>
        <circle cx="26" cy="-30" r="2.5" fill="#111827"/><path d="M-10,-44 l10,-14 l6,14" fill="#94a3b8"/>
      </g>`;
    else if (decor === 'castle')
      out += `<g transform="translate(${cx} ${floor})" fill="#a8a29e">
        <rect x="-26" y="-40" width="52" height="40"/><rect x="-32" y="-56" width="16" height="56"/><rect x="16" y="-56" width="16" height="56"/>
        <path d="M-32,-56 h4 v-6 h4 v6 h4 v-6 h4 v6" /><path d="M16,-56 h4 v-6 h4 v6 h4 v-6 h4 v6"/><path d="M-8,0 v-16 a8,8 0 0 1 16,0 v16 Z" fill="#57534e"/>
      </g>`;
  }
  if (got >= 3) {
    const tx = tank === 'tall' ? t.x1 - 40 : t.x0 + 48; // wide tank: left of the middle decoration
    out += `<g transform="translate(${tx} ${floor})">
      <rect x="-16" y="-16" width="32" height="16" rx="2" fill="#92400e"/><path d="M-16,-16 a16,10 0 0 1 32,0 Z" fill="#b45309"/>
      <rect x="-3" y="-14" width="6" height="7" fill="#facc15"/><circle cx="-8" cy="-19" r="2.5" fill="#fde047"/><circle cx="6" cy="-21" r="2" fill="#fde047"/>
    </g>`;
    out += [0, 1, 2, 3, 4].map((i) => `<circle class="fish-bubble" cx="${tx + 4}" cy="${floor - 20}" r="${2 + (i % 3)}" style="--rise:${-(floor - 20 - t.y0 - 4)}px;animation-delay:${i * 0.7}s"/>`).join('');
  }
  if (full) {
    const nx = tank === 'tall' ? t.x0 + 34 : t.x0 + 40;
    out += `<g class="nest">${Array.from({ length: 14 }, (_, i) => `<circle cx="${nx + (i % 7) * 7 + (i > 6 ? 3 : 0)}" cy="${t.y0 + 3 + (i > 6 ? 4 : 0)}" r="${3 + (i % 3)}" fill="#fff" opacity=".85" stroke="#cbd5e1" stroke-width=".6"/>`).join('')}</g>`;
  }
  return out;
}

function glass(tank, fish) {
  const t = TANKS[tank];
  if (tank === 'tall')
    return `<path d="M${t.x0 - 6},30 L${t.x1 + 6},30 L${t.x1 + 6},252 L${t.x0 - 6},252 Z" class="tank-glass"/>
      <path d="M${t.x0 + 10},30 V252 M${t.x1 - 10},30 V252" stroke="#bfdbfe" stroke-width="1.5" opacity=".6"/>
      <path d="M${t.x0 - 12},18 L${t.x1 + 12},18 L${t.x1 + 6},34 L${t.x0 - 6},34 Z" fill="#1f2937"/>
      <path d="M${t.x0 - 10},250 L${t.x1 + 10},250 L${t.x1 + 10},262 L${t.x0 - 10},262 Z" fill="#1f2937"/>
      <text x="${(t.x0 + t.x1) / 2}" y="29" class="fish-label">🐟 ${escapeText(fishName(fish))}</text>`;
  return `<path d="M${t.x0 - 4},62 Q104,54 ${t.x1 + 4},62 L${t.x1 + 4},252 Q104,258 ${t.x0 - 4},252 Z" class="tank-glass"/>
    <path d="M${t.x0 - 8},50 Q104,40 ${t.x1 + 8},50 L${t.x1 + 4},66 Q104,58 ${t.x0 - 4},66 Z" fill="#1f2937"/>
    <path d="M${t.x0 - 8},250 Q104,258 ${t.x1 + 8},250 L${t.x1 + 8},262 L${t.x0 - 8},262 Z" fill="#1f2937"/>
    <text x="104" y="57" class="fish-label">🐟 ${escapeText(fishName(fish))}</text>`;
}
const escapeText = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Draws the tank inside the 262 × 272 jar picture. */
export function drawFishTank({ key, kid, bal, prevBal = bal, tiers = [], top }) {
  const fish = fishFor(kid);
  const tank = TANKS[fish.tank] ? fish.tank : 'tall';
  const t = TANKS[tank];
  const got = tiers.filter((x) => bal >= x.cost).length;
  const full = bal >= top;
  const grow = 0.7 + 0.3 * Math.min(1, daysSince(fish.since) / GROWN_DAYS);
  const size = t.fish * grow;
  const midY = (t.y0 + t.y1) / 2 - 10;
  // New stickers drop food in.
  const fed = Math.max(0, Math.min(5, Math.round(bal - prevBal)));
  const pellets = Array.from({ length: fed }, (_, i) => `<circle class="pellet drop" cx="${(t.x0 + 30 + ((i * 23) % (t.x1 - t.x0 - 60))).toFixed(1)}" cy="${t.y0 + 4}" r="2.8" style="--fall:${midY - t.y0}px;animation-delay:${0.3 + i * 0.25}s"/>`).join('');
  const tags = tiers
    .map((x, i) => `<g class="tag${bal >= x.cost ? ' got' : ''}" transform="translate(208 ${250 - i * 32})"><rect x="0" y="-13" width="54" height="26" rx="13"/><text class="te" x="15" y="1">${x.emoji}</text><text class="tn" x="38" y="1">${x.cost}</text></g>`)
    .join('');
  const range = `--x0:${t.x0 + 40 * size}px;--x1:${t.x1 - 30 * size}px;--y:${midY}px;--y2:${midY + 14}px`;
  return `<defs><clipPath id="water-${key}"><rect x="${t.x0 - 4}" y="${t.y0 - 6}" width="${t.x1 - t.x0 + 8}" height="${252 - t.y0}"/></clipPath></defs>
    <g class="fish-tank-art" data-kid="${escapeText(kid.id)}" data-name="${escapeText(fishName(fish))}" data-water="${t.x0},${t.y0},${t.x1},${t.y1}" data-size="${size.toFixed(3)}">
      <rect x="${t.x0 - 4}" y="${t.y0 - 6}" width="${t.x1 - t.x0 + 8}" height="${252 - t.y0}" fill="#e0f2fe" opacity=".75"/>
      <rect x="${t.x0 - 4}" y="${t.y0 - 6}" width="${t.x1 - t.x0 + 8}" height="6" fill="#bae6fd" opacity=".8"/>
      ${gravel(tank, key)}
      ${decorations(tank, fish.decor, got, full, key)}
      <g class="fish-food">${pellets}</g>
      <g class="fish-swim${full ? ' happy' : ''}" style="${range}"><g class="fish-flip"><g class="fish-wig"><g transform="scale(${size.toFixed(3)})">${betta(fish.look, `f-${key}`)}</g></g></g></g>
      ${glass(tank, fish)}
    </g>${tags}`;
}

/* ---------- tap to feed (on the kid's page) ---------- */
const meals = {}; // kidId -> times fed recently
export function startFishFeeding({ root, say, chime }) {
  root.addEventListener('click', (e) => {
    const art = e.target.closest?.('.kid-progress .fish-tank-art');
    if (!art) return;
    const svg = art.ownerSVGElement;
    const m = svg.getScreenCTM();
    if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const [x0, y0, x1, y1] = art.dataset.water.split(',').map(Number);
    if (p.x < x0 || p.x > x1 || p.y < y0 - 10 || p.y > y1) return;
    e.preventDefault();
    const kidId = art.dataset.kid;
    const now = Date.now();
    const recent = (meals[kidId] = (meals[kidId] || []).filter((t) => now - t < 90000));
    const swim = art.querySelector('.fish-swim');
    const flip = art.querySelector('.fish-flip');
    if (recent.length >= 5) {
      swim.classList.remove('full-wiggle');
      void swim.getBoundingClientRect();
      swim.classList.add('full-wiggle');
      say(`${art.dataset.name} is full! Bettas only need a few pellets.`);
      return;
    }
    recent.push(now);
    const x = Math.max(x0 + 8, Math.min(x1 - 8, p.x));
    const targetY = Math.max(y0 + 30, Math.min(y1 - 30, p.y + 30));
    // Drop a pellet where they tapped.
    const pellet = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    pellet.setAttribute('class', 'pellet');
    pellet.setAttribute('cx', x.toFixed(1));
    pellet.setAttribute('cy', y0 + 4);
    pellet.setAttribute('r', '3');
    art.querySelector('.fish-food').append(pellet);
    pellet.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${targetY - y0 - 4}px)` }], { duration: 1200, easing: 'ease-in', fill: 'forwards' });
    chime([880]);
    // The fish swims over to it, facing the right way.
    const box = swim.getBoundingClientRect();
    const fishX = (box.left + box.width / 2 - m.e) / m.a;
    const size = Number(art.dataset.size) || 1;
    swim.classList.add('feeding');
    flip.style.transform = `scaleX(${x >= fishX ? 1 : -1})`;
    swim.style.transform = `translate(${(x - (x >= fishX ? 22 : -22) * size).toFixed(1)}px, ${targetY.toFixed(1)}px)`;
    setTimeout(() => {
      pellet.remove();
      chime([660, 990]);
      if (recent.length === 1) say(`Yum! ${art.dataset.name} ate the food!`);
    }, 1250);
    clearTimeout(art._idle);
    art._idle = setTimeout(() => {
      swim.classList.remove('feeding');
      swim.style.transform = '';
      flip.style.transform = '';
    }, 4500);
  });
}
