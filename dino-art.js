/*
 * dino-art.js — the dinosaurs, drawn here so each one looks like itself (there are only two dinosaur emoji).
 * All face right and stand on y = 226 in a 300 x 240 box. dinoSVG(id) returns the drawing; the head is in
 * a group of its own (.d-head) so it can nod and chomp.
 *
 * say: how the iPad's voice should read the name, where that differs. eats: 'leaf' | 'meat' | 'fish'.
 */
const INK = '#3b2a45';
// a smooth closed shape through the points
function blob(pts) {
  const n = pts.length, at = (i) => pts[(i + n) % n], f = (v) => v.toFixed(1);
  let d = `M${pts[0].join(' ')}`;
  for (let i = 0; i < n; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${c.join(' ')}`;
  }
  return d + 'Z';
}
const line = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const shape = (d, fill) => `<path d="${d}" fill="${fill}" ${line}/>`;
const body = (pts, fill) => shape(blob(pts), fill);
const patch = (pts, fill, o = 1) => `<path d="${blob(pts)}" fill="${fill}" opacity="${o}"/>`;
const tri = (...p) => 'M' + p.map((q) => q.join(' ')).join('L') + 'Z';
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const dots = (list, fill) => list.map(([x, y, r]) => dot(x, y, r, fill)).join('');
const eye = (x, y, r = 9) => `<g class="d-eye">${dot(x, y, r, '#fff')}<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${INK}" stroke-width="3"/>${dot(x + r * 0.25, y, r * 0.55, INK)}${dot(x + r * 0.45, y - r * 0.25, r * 0.2, '#fff')}</g>`;
const curve = (d, w = 4) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
// a sturdy leg, open at the top so it joins the body
const leg = (x, y, w, fill) => `<path d="M${x} ${y}L${x + 2} 216q0 10 10 10h${w}q9 0 9-8q0-8-11-11L${x + w} ${y}" fill="${fill}" ${line}/>${dot(x + w + 1, 220, 2.6, '#fff')}${dot(x + w + 10, 219, 2.6, '#fff')}`;
// a running leg: thigh, shin and a long foot
const run = (x, y, fill) => `<path d="M${x - 26} ${y}C${x - 34} ${y + 34} ${x - 14} ${y + 42} ${x - 14} ${y + 46}L${x - 22} 212q-2 14 10 14h38q8 0 8-7q0-8-14-9l-14-2L${x + 14} ${y + 40}C${x + 34} ${y + 26} ${x + 30} ${y + 8} ${x + 24} ${y - 4}" fill="${fill}" ${line}/>${dot(x + 14, 220, 2.6, '#fff')}${dot(x + 24, 220, 2.6, '#fff')}`;
const head = (s) => `<g class="d-head">${s}</g>`;

export const DINOS = [
  { id: 'trex', name: 'T. rex', say: 'T Rex', eats: 'meat', voice: 0.7, color: '#6fbf4b',
    draw: () => `${run(150, 150, '#4f9a35')}
      ${body([[8, 112], [60, 122], [105, 98], [150, 82], [185, 62], [215, 78], [214, 118], [200, 158], [160, 184], [115, 176], [62, 148]], '#6fbf4b')}
      ${patch([[208, 100], [204, 146], [168, 176], [140, 176], [176, 150], [192, 118]], '#d9efb0')}
      ${[[70, 124], [96, 108], [124, 96], [150, 86]].map(([x, y]) => `<path d="M${x} ${y}l10 26" stroke="#3f8429" stroke-width="7" stroke-linecap="round"/>`).join('')}
      ${run(128, 158, '#6fbf4b')}
      <path d="M200 132q16 0 22 10l-4 8m4-8l6 5" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M200 132q16 0 22 10" fill="none" stroke="#6fbf4b" stroke-width="6" stroke-linecap="round"/>
      ${head(`${shape('M196 92C214 116 250 118 272 106L276 94L206 78Z', '#5aa83a')}<path d="M212 84L276 92L268 102Q240 108 214 96Z" fill="#a8324a"/>
        ${shape('M168 72C164 34 190 16 222 18C256 18 288 30 292 58C294 78 286 86 274 88L206 86C196 92 176 92 168 72Z', '#6fbf4b')}
        ${[214, 230, 246, 262].map((x) => `<path d="${tri([x, 86], [x + 12, 87], [x + 6, 100])}" fill="#fff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`).join('')}
        ${eye(216, 46, 11)}${curve('M202 32q12-8 26-2', 5)}${dot(280, 52, 3.5, INK)}`)}` },
  { id: 'triceratops', name: 'Triceratops', eats: 'leaf', voice: 0.9, color: '#5b9bd8',
    draw: () => `${leg(64, 170, 28, '#3f7bb5')}${leg(150, 170, 28, '#3f7bb5')}
      ${body([[8, 172], [34, 138], [70, 100], [125, 84], [180, 100], [204, 145], [180, 188], [120, 198], [62, 186], [34, 172]], '#5b9bd8')}
      ${patch([[60, 182], [120, 172], [186, 172], [170, 191], [118, 196]], '#cfe6fa')}
      ${dots([[80, 118, 8], [106, 106, 6], [128, 122, 9], [100, 138, 6], [152, 112, 6]], '#3f7bb5')}
      ${leg(38, 168, 30, '#5b9bd8')}${leg(120, 170, 30, '#5b9bd8')}
      ${head(`${shape('M214 160C184 166 160 142 158 112C150 104 152 92 160 88C160 74 170 66 180 66C188 52 204 50 212 56C224 48 240 54 242 66C254 74 252 90 248 98Z', '#f08a5d')}
        ${dots([[176, 92, 6], [192, 76, 6], [212, 70, 6], [176, 114, 6]], '#ffd166')}
        ${shape('M196 118C200 96 224 90 244 100C262 108 280 122 292 146C296 156 288 164 278 160C262 172 226 176 208 160C198 150 194 134 196 118Z', '#5b9bd8')}
        ${shape('M276 126C290 134 298 148 294 162C288 164 280 162 276 158Z', '#ffd9a0')}
        ${shape(tri([212, 104], [230, 98], [252, 34]), '#fff3d6')}${shape(tri([234, 102], [252, 104], [286, 52]), '#fff3d6')}${shape(tri([262, 118], [277, 126], [284, 98]), '#fff3d6')}
        ${eye(232, 126, 10)}${curve('M246 160q16 2 26-8')}`)}` },
  { id: 'stegosaurus', name: 'Stegosaurus', eats: 'leaf', voice: 1, color: '#f2a03d',
    draw: () => `${[[62, 118, 15], [88, 92, 20], [118, 76, 25], [152, 72, 26], [184, 88, 21], [208, 112, 15]].map(([x, y, s]) => shape(`M${x - s * 0.7} ${y + 16}L${x - s} ${y - s * 0.7}L${x} ${y - s * 1.9}L${x + s} ${y - s * 0.7}L${x + s * 0.7} ${y + 16}Z`, '#e4572e')).join('')}
      ${shape(tri([22, 134], [36, 128], [14, 96]), '#fff3d6')}${shape(tri([38, 128], [52, 124], [38, 92]), '#fff3d6')}
      ${leg(82, 174, 26, '#cc7d1f')}${leg(170, 174, 24, '#cc7d1f')}
      ${body([[8, 140], [46, 128], [82, 102], [130, 84], [178, 92], [212, 122], [226, 150], [206, 178], [150, 194], [92, 188], [54, 158]], '#f2a03d')}
      ${patch([[80, 180], [140, 176], [208, 164], [200, 180], [148, 192]], '#ffe3b0')}
      ${dots([[104, 126, 8], [134, 114, 7], [164, 126, 9], [126, 146, 6], [82, 138, 6]], '#d98420')}
      ${leg(60, 166, 30, '#f2a03d')}${leg(146, 176, 28, '#f2a03d')}
      ${head(`${shape('M204 138C214 128 230 134 244 136C262 136 284 146 290 160C292 172 282 178 268 178C246 182 222 180 206 168Z', '#f2a03d')}${eye(254, 152, 8)}${curve('M266 170q12 0 18-6')}${dot(284, 156, 2.8, INK)}`)}` },
  { id: 'brachiosaurus', name: 'Brachiosaurus', eats: 'leaf', voice: 0.6, color: '#58b8a6',
    draw: () => `${leg(70, 172, 26, '#3c9484')}${leg(150, 172, 26, '#3c9484')}
      ${body([[4, 186], [34, 158], [68, 126], [112, 110], [156, 106], [186, 82], [204, 48], [216, 22], [242, 22], [246, 52], [234, 96], [214, 142], [190, 176], [130, 192], [74, 184], [40, 176]], '#58b8a6')}
      ${patch([[66, 180], [124, 172], [184, 160], [216, 112], [234, 60], [240, 62], [230, 104], [208, 148], [184, 176], [128, 189]], '#d5f2e3')}
      ${dots([[84, 136, 9], [112, 126, 7], [140, 134, 9], [166, 120, 6], [198, 90, 6], [210, 62, 5], [104, 152, 6]], '#3c9484')}
      ${leg(46, 168, 28, '#58b8a6')}${leg(126, 172, 28, '#58b8a6')}
      ${head(`${shape('M208 34C206 12 226 4 242 10C252 16 262 24 276 28C290 34 288 52 274 54C254 58 220 60 208 34Z', '#58b8a6')}${eye(234, 28, 8)}${curve('M252 46q14 2 24-4')}${dot(274, 34, 2.8, INK)}`)}` },
  { id: 'ankylosaurus', name: 'Ankylosaurus', eats: 'leaf', voice: 0.8, color: '#b98a5a',
    draw: () => `${leg(88, 178, 26, '#8f6438')}${leg(176, 178, 26, '#8f6438')}
      ${shape(blob([[30, 150], [70, 152], [90, 168], [60, 176], [30, 168]]), '#b98a5a')}
      ${shape('M8 156a20 19 0 1 1 40 0a20 19 0 1 1-40 0Z', '#7d5a86')}
      ${body([[58, 160], [84, 118], [136, 96], [190, 108], [224, 146], [212, 184], [140, 196], [78, 186]], '#b98a5a')}
      ${shape('M62 158C76 104 116 88 142 90C184 90 214 116 224 150C176 164 110 168 62 158Z', '#7d5a86')}
      ${[[94, 128], [122, 112], [152, 108], [182, 120], [108, 144], [138, 134], [168, 138], [198, 142]].map(([x, y]) => `<path d="${tri([x - 9, y + 7], [x + 9, y + 7], [x, y - 11])}" fill="#ffd9a0" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`).join('')}
      ${[78, 104, 130, 156, 182, 206].map((x) => `<path d="${tri([x - 9, 160], [x + 9, 160], [x - 3, 180])}" fill="#fff3d6" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`).join('')}
      ${leg(66, 180, 28, '#b98a5a')}${leg(152, 182, 28, '#b98a5a')}
      ${head(`${shape(tri([212, 128], [230, 124], [212, 104]), '#fff3d6')}${shape('M208 148C208 124 234 118 256 126C280 132 294 150 290 166C286 180 262 184 240 180C218 178 208 168 208 148Z', '#b98a5a')}${shape(tri([232, 124], [250, 124], [242, 104]), '#fff3d6')}${eye(248, 146, 9)}${curve('M260 170q14 0 22-8')}${dot(282, 150, 3, INK)}`)}` },
  { id: 'velociraptor', name: 'Velociraptor', eats: 'meat', voice: 1.6, color: '#e2574c',
    draw: () => `${run(158, 150, '#b53a33')}
      ${body([[4, 104], [60, 122], [112, 116], [160, 108], [192, 82], [214, 74], [222, 96], [208, 134], [176, 160], [128, 162], [66, 140]], '#e2574c')}
      ${patch([[214, 100], [202, 134], [172, 156], [136, 158], [178, 136], [200, 108]], '#ffd9c2')}
      ${[[50, 122], [76, 124], [102, 122], [128, 118], [152, 114]].map(([x, y]) => `<path d="M${x} ${y}l6 18" stroke="#8f2a2a" stroke-width="7" stroke-linecap="round"/>`).join('')}
      ${[[14, 106, -16], [24, 110, -13], [34, 114, -10]].map(([x, y, h]) => `<path d="M${x} ${y}l-6 ${h}" stroke="#ffb703" stroke-width="7" stroke-linecap="round"/>`).join('')}
      ${run(134, 148, '#e2574c')}<path d="M140 212q2-16 14-14q-8 4-6 14Z" fill="#fff3d6" stroke="${INK}" stroke-width="3"/>
      ${shape('M178 128C186 150 200 158 222 152L214 146L228 142L216 136L226 128C206 134 200 124 194 116Z', '#ffb703')}
      ${head(`${[[186, 46, -34], [196, 36, -20], [208, 30, -6]].map(([x, y, a]) => `<path d="M${x + 8} ${y + 10}l0 -26" transform="rotate(${a} ${x + 8} ${y + 10})" stroke="#ffb703" stroke-width="9" stroke-linecap="round"/>`).join('')}
        ${shape('M192 74C188 48 210 36 232 42C256 48 282 58 290 70C294 80 286 86 276 86L232 92C214 98 196 94 192 74Z', '#e2574c')}${eye(222, 60, 10)}${curve('M288 78q-24 2-50-2')}
        ${[250, 264].map((x) => `<path d="${tri([x, 78], [x + 9, 78], [x + 5, 87])}" fill="#fff"/>`).join('')}${dot(278, 66, 2.8, INK)}`)}` },
  { id: 'spinosaurus', name: 'Spinosaurus', eats: 'fish', voice: 0.75, color: '#7a6fd0',
    draw: () => `${run(158, 154, '#574bab')}
      ${shape('M62 128C66 62 104 14 134 14C168 16 190 58 194 112Z', '#ff9f43')}
      ${[[86, 124, 92, 58], [110, 118, 116, 30], [136, 112, 138, 24], [160, 110, 162, 42]].map(([a, b, c, d]) => `<path d="M${a} ${b}L${c} ${d}" stroke="#d9702b" stroke-width="6" stroke-linecap="round"/>`).join('')}
      ${body([[4, 138], [56, 136], [104, 116], [156, 108], [192, 90], [216, 82], [222, 106], [206, 142], [168, 172], [118, 174], [62, 156]], '#7a6fd0')}
      ${patch([[214, 104], [202, 142], [166, 168], [128, 171], [172, 146], [198, 116]], '#ddd8ff')}
      ${run(132, 156, '#7a6fd0')}
      <path d="M196 140q14 2 18 14m0 0l-6 5m6-5l7 4" fill="none" stroke="${INK}" stroke-width="12" stroke-linecap="round"/><path d="M196 140q14 2 18 14" fill="none" stroke="#7a6fd0" stroke-width="6" stroke-linecap="round"/>
      ${head(`${shape('M200 92C214 108 262 108 292 98L290 88L214 82Z', '#574bab')}
        ${shape('M194 84C188 58 210 48 228 54C244 58 268 68 290 72C300 76 298 90 288 90L222 92C208 98 196 96 194 84Z', '#7a6fd0')}
        ${[232, 246, 260, 274].map((x) => `<path d="${tri([x, 89], [x + 9, 89], [x + 5, 99])}" fill="#fff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`).join('')}
        ${shape(tri([212, 54], [230, 54], [218, 40]), '#ff9f43')}${eye(222, 70, 9)}${dot(284, 79, 2.8, INK)}`)}` },
  { id: 'parasaurolophus', name: 'Parasaurolophus', eats: 'leaf', voice: 1.2, color: '#f27ea9',
    draw: () => `${run(110, 158, '#c9557f')}${leg(178, 158, 18, '#c9557f')}
      ${body([[4, 158], [44, 140], [88, 110], [140, 98], [182, 88], [200, 62], [220, 56], [232, 76], [222, 112], [204, 154], [162, 180], [108, 184], [54, 170]], '#f27ea9')}
      ${patch([[226, 84], [216, 122], [198, 156], [160, 176], [118, 180], [172, 150], [204, 110]], '#ffe0ea')}
      ${[[64, 130], [88, 116], [114, 106], [140, 102], [166, 96]].map(([x, y]) => `<path d="M${x} ${y}l6 22" stroke="#c9557f" stroke-width="8" stroke-linecap="round"/>`).join('')}
      ${run(86, 164, '#f27ea9')}${leg(160, 160, 18, '#f27ea9')}
      ${head(`${shape('M214 52C196 40 168 32 146 14C136 6 128 16 136 26C152 48 184 66 208 74Z', '#8e5bd0')}
        ${shape('M198 66C196 42 218 34 238 40C250 44 262 54 276 58C294 62 298 76 286 82C264 90 236 92 216 88C204 84 198 78 198 66Z', '#f27ea9')}
        ${shape('M268 56C288 58 300 70 290 80C282 84 272 84 264 84C270 74 272 66 268 56Z', '#ffd9a0')}${eye(230, 58, 9)}${curve('M246 80q10 2 20-2')}`)}` },
  { id: 'pteranodon', name: 'Pteranodon', eats: 'fish', voice: 1.9, flies: true, color: '#4fb0c6',
    draw: () => `${shape('M150 118C130 70 84 44 8 40C30 58 34 70 34 84C52 84 60 94 64 108C84 104 98 114 104 130C122 126 138 132 148 146Z', '#4fb0c6')}
      ${shape('M166 116C176 62 214 26 280 10C268 30 270 44 274 58C256 62 250 74 250 90C230 90 218 102 214 118C200 116 184 126 174 142Z', '#4fb0c6')}
      ${curve('M150 120C120 84 80 60 20 44', 4)}${curve('M166 116C186 72 224 36 272 16', 4)}
      ${shape('M132 176l-22 34m30-28l-8 38', 'none')}
      ${body([[116, 188], [134, 146], [156, 112], [180, 110], [190, 130], [170, 164], [142, 188]], '#4fb0c6')}
      ${patch([[126, 184], [150, 158], [176, 128], [184, 134], [166, 162], [142, 184]], '#d9f3f7')}
      ${head(`${shape('M182 118C166 104 146 100 122 78C148 80 176 86 196 98Z', '#ff7f50')}
        ${shape('M172 118C172 98 192 92 208 98C232 108 262 134 288 164C262 158 232 150 206 146C186 144 172 134 172 118Z', '#4fb0c6')}
        ${shape('M216 104C240 116 266 138 288 164C262 158 236 150 212 146C218 134 220 120 216 104Z', '#ffd166')}${curve('M216 130q34 10 62 28', 3)}${eye(196, 116, 9)}`)}` },
  { id: 'pachycephalosaurus', name: 'Pachycephalosaurus', eats: 'leaf', voice: 1.3, color: '#a5b83a',
    draw: () => `${run(158, 156, '#7f9024')}
      ${body([[8, 142], [56, 142], [104, 122], [152, 112], [184, 88], [208, 84], [218, 104], [208, 146], [174, 176], [122, 178], [64, 162]], '#a5b83a')}
      ${patch([[210, 104], [204, 146], [170, 172], [134, 174], [176, 146], [198, 114]], '#eef3bf')}
      ${dots([[84, 140, 7], [108, 132, 8], [134, 126, 6], [118, 150, 6], [156, 124, 7]], '#7f9024')}
      ${run(134, 160, '#a5b83a')}
      <path d="M194 136q16 2 20 14" fill="none" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M194 136q16 2 20 14" fill="none" stroke="#a5b83a" stroke-width="7" stroke-linecap="round"/>
      ${head(`${shape('M182 68C178 24 212 6 240 16C262 24 268 46 262 62Z', '#d2693c')}${curve('M206 30q14-12 30-6', 5)}
        ${shape('M180 76C184 58 212 54 240 56C262 56 284 68 286 84C286 98 266 102 246 102C216 106 182 104 180 76Z', '#a5b83a')}
        ${[[184, 64], [198, 57], [214, 54], [246, 54], [262, 58], [274, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" fill="#fff3d6" stroke="${INK}" stroke-width="3"/>`).join('')}
        ${eye(230, 74, 9)}${curve('M250 92q16 2 26-6')}${dot(278, 78, 2.8, INK)}`)}` },
];
const BY = Object.fromEntries(DINOS.map((d) => [d.id, d]));
export const dinoById = (id) => BY[id];
export const dinoSVG = (id, cls = '') => `<svg class="dino ${cls}" viewBox="0 -4 304 238" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${BY[id].draw()}</svg>`;
