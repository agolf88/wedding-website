// The collection: three real rocks or minerals for each game, one for each level.
// `shape` picks the model, `c` its colours (light side to dark side is worked out from the first).
import { calm, el, pick, range } from './core.js';

const r = (id, name, shape, c, fact) => ({id, name, shape, c, fact});
export const ROCKS = {
  count: [
    r('sandstone', 'Sandstone', 'boulder', '#d9a566', 'Sandstone is sand that got squeezed together for a very, very long time.'),
    r('limestone', 'Limestone', 'boulder', '#cfc8b0', 'Limestone is often made from tiny old seashells.'),
    r('chalk', 'Chalk', 'slab', '#f1efe6', 'Chalk is a soft rock. It is made from the shells of tiny sea creatures.')],
  shapes: [
    r('slate', 'Slate', 'slab', '#66788a', 'Slate splits into thin, flat sheets. Some roofs are made of it.'),
    r('marble', 'Marble', 'boulder', '#e7e3ee', 'Marble starts out as limestone. Heat and squeezing change it.'),
    r('granite', 'Granite', 'boulder', '#c08a86', 'Granite is melted rock that cooled slowly, deep underground.')],
  patterns: [
    r('agate', 'Agate', 'geode', '#e8794a', 'Agate has stripes. They grew one layer at a time.'),
    r('jasper', 'Jasper', 'boulder', '#b5402c', 'Jasper is often red. Iron gives it the color.'),
    r('tigers-eye', 'Tiger’s eye', 'slab', '#c98a24', 'Tilt a tiger’s eye and a shiny stripe slides across it.')],
  taste: [
    r('halite', 'Halite', 'cube', '#f3c9cf', 'Halite is rock salt. It is the same stuff as the salt on your table.'),
    r('rhodochrosite', 'Rhodochrosite', 'slab', '#ee6f86', 'Rhodochrosite can have pink stripes. Some people say it looks like bacon!'),
    r('carnelian', 'Carnelian', 'gem', '#ef6a2a', 'Carnelian is orange, like a slice of cooked carrot. Iron gives it the color.')],
  bake: [
    r('selenite', 'Selenite', 'slab', '#f4f0e4', 'Selenite is so soft that you can scratch it with a fingernail.'),
    r('lepidolite', 'Lepidolite', 'boulder', '#b58bd0', 'Lepidolite is purple and sparkly. It is made of thin sheets, like the pages of a book.'),
    r('aventurine', 'Aventurine', 'gem', '#58b27c', 'Aventurine is quartz with tiny sparkles inside.')],
  peek: [
    r('mica', 'Mica', 'slab', '#cbb994', 'Mica peels into sheets so thin that you can see through them.'),
    r('labradorite', 'Labradorite', 'boulder', '#54708a', 'Labradorite looks gray until you tilt it. Then a blue flash comes out of hiding.'),
    r('thunderegg', 'Thunderegg', 'geode', '#5fa8c9', 'A thunderegg looks plain outside. There can be a pretty surprise hiding in the middle.')],
  bells: [
    r('phonolite', 'Phonolite', 'column', '#7d8b86', 'Phonolite can ring like a bell when you tap it. Its name means sounding stone.'),
    r('jade', 'Jade', 'slab', '#4fa577', 'Long ago in China, people made musical chimes from jade.'),
    r('lapis', 'Lapis lazuli', 'boulder', '#2747b0', 'Lapis lazuli is deep blue. The gold specks in it are pyrite.')],
  tictactoe: [
    r('pumice', 'Pumice', 'boulder', '#b9b3a8', 'Pumice is full of tiny bubbles. It is a rock that can float!'),
    r('basalt', 'Basalt', 'column', '#4f585e', 'Basalt comes from lava. Most of the ocean floor is made of it.'),
    r('obsidian', 'Obsidian', 'shard', '#3a3350', 'Obsidian is glass made by a volcano.')],
  lastrock: [
    r('galena', 'Galena', 'cube', '#8b93a6', 'Galena is heavy because it’s full of lead. It’s a rock to look at, not to touch.'),
    r('calcite', 'Calcite', 'tilt', '#ffe2a0', 'Look through a clear piece of calcite and you see two of everything.'),
    r('magnetite', 'Magnetite', 'octa', '#4a5160', 'Magnets stick to magnetite.')],
  four: [
    r('copper', 'Copper', 'cluster', '#d9743c', 'Copper is a metal from the ground. Old copper turns green.'),
    r('azurite', 'Azurite', 'cluster', '#2f62d6', 'Azurite is bright blue. Long ago, artists made paint from it.'),
    r('malachite', 'Malachite', 'boulder', '#1f9d63', 'Malachite is green because it has copper inside.')],
  quick: [
    r('spinel', 'Spinel', 'octa', '#f44768', 'A spinel crystal can look like two little pyramids stuck together.'),
    r('sodalite', 'Sodalite', 'boulder', '#456bd1', 'Sodalite can be deep blue with white streaks like clouds in the sky.'),
    r('beryl', 'Golden beryl', 'crystal', '#ffc533', 'Golden beryl and green emerald are two colors of the same mineral.')],
  frames: [
    r('quartz', 'Quartz', 'crystal', '#e6f2f5', 'Lots of clocks use a tiny piece of quartz to keep time.'),
    r('rose-quartz', 'Rose quartz', 'cluster', '#f5a3b5', 'Quartz comes in many colors. This one is pink.'),
    r('citrine', 'Citrine', 'crystal', '#f7b52c', 'Citrine is quartz too. This one is yellow.')],
  tricks: [
    r('amethyst', 'Amethyst', 'geode', '#9a5bd6', 'Amethyst is purple quartz. It can grow inside a hollow rock.'),
    r('garnet', 'Garnet', 'dodeca', '#b01e3f', 'A garnet crystal often has twelve flat sides.'),
    r('pyrite', 'Pyrite', 'cube', '#e2bd4a', 'Pyrite looks like gold, but it isn’t. People call it fool’s gold.')],
  sprint: [
    r('moonstone', 'Moonstone', 'gem', '#cfe0f5', 'Moonstone has a soft glow, a bit like the moon.'),
    r('peridot', 'Peridot', 'gem', '#9acb2f', 'Peridot is green. Some has been found inside rocks from space!'),
    r('topaz', 'Topaz', 'gem', '#ff9b3d', 'Topaz is so hard that it can scratch quartz.')],
  magic: [
    r('sunstone', 'Sunstone', 'gem', '#f08a4b', 'Sunstone has tiny shiny flakes inside. They glitter when you turn it.'),
    r('alexandrite', 'Alexandrite', 'gem', '#3f9f8a', 'Alexandrite does a magic trick. It looks green in sunlight and red by candlelight.'),
    r('meteorite', 'Meteorite', 'boulder', '#5a5250', 'A meteorite is a rock that fell to Earth from space.')],
  golf: [
    r('flint', 'Flint', 'shard', '#5d6166', 'Strike flint against steel and you get sparks.'),
    r('sapphire', 'Sapphire', 'gem', '#2456c8', 'Sapphires come in lots of colors. Blue is the famous one.'),
    r('tourmaline', 'Tourmaline', 'crystal', '#e0568f', 'One tourmaline crystal can be pink at one end and green at the other.')],
  shop: [
    r('silver', 'Silver', 'cluster', '#c9d1d6', 'Silver is a metal from the ground. Dimes used to be made with it.'),
    r('gold', 'Gold', 'boulder', '#f2b81f', 'Gold is so soft that it can be hammered thinner than paper.'),
    r('platinum', 'Platinum', 'cube', '#aab4bd', 'A lump of platinum is even heavier than a lump of gold the same size.')],
  robot: [
    r('fluorite', 'Fluorite', 'octa', '#4fc9a4', 'Some fluorite glows under a special lamp.'),
    r('turquoise', 'Turquoise', 'boulder', '#30b8c0', 'People have made jewelry from turquoise for thousands of years.'),
    r('opal', 'Opal', 'gem', '#f2d9ec', 'Opal flashes with rainbow colors when you turn it.')],
  lights: [
    r('emerald', 'Emerald', 'column', '#12a064', 'Emeralds are green. They are the birthstone for May.'),
    r('ruby', 'Ruby', 'gem', '#e0244f', 'Rubies and sapphires are the same mineral in different colors.'),
    r('diamond', 'Diamond', 'gem', '#d8f3ff', 'Diamond is the hardest mineral of all.')]
};
export const ALL = Object.entries(ROCKS).flatMap(([game, list]) => list.map((rock, i) => ({...rock, game, level: i + 1})));

/* ---- models: a handful of points, wrapped in flat faces ---- */
const ring = (n, radius, y, turn = 0) => range(n).map(i => {
  const a = (i + turn) / n * Math.PI * 2;
  return [Math.cos(a) * radius, y, Math.sin(a) * radius];
});
const lumps = id => {                       // the same rock always gets the same lumps
  let seed = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32;
};
const box = (x, y, z) => [-1, 1].flatMap(a => [-1, 1].flatMap(b => [-1, 1].map(c => [a * x, b * y, c * z])));
const crystal = (radius, bottom, top, n = 6) => [...ring(n, radius, bottom), ...ring(n, radius, top), [0, top - radius * 1.1, 0]];
const MODELS = {
  boulder: rnd => [range(18).map(i => {
    const y = 1 - (i + .5) / 9, s = Math.sqrt(1 - y * y), a = i * 2.4, k = 36 + rnd() * 12;
    return [Math.cos(a) * s * k, y * k * .82, Math.sin(a) * s * k];
  })],
  slab: rnd => [[...ring(7, 42, 9), ...ring(7, 38, -9, .1)].map(([x, y, z]) => [x * (.85 + rnd() * .3), y, z * (.8 + rnd() * .3)])],
  crystal: () => [[...crystal(20, 40, -18)]],
  column: () => [[...ring(6, 26, 36), ...ring(6, 26, -36)]],
  cube: () => [box(28, 28, 28), box(13, 13, 13).map(([x, y, z]) => [x + 26, y + 18, z + 14])],
  tilt: () => [box(32, 24, 24).map(([x, y, z]) => [x + y * .45, y, z])],
  octa: () => [[...ring(4, 38, 0), [0, -44, 0], [0, 44, 0]]],
  dodeca: () => [[...box(24, 24, 24), [48, 0, 0], [-48, 0, 0], [0, 48, 0], [0, -48, 0], [0, 0, 48], [0, 0, -48]].map(p => p.map(n => n * .86))],
  gem: () => [[...ring(8, 24, -24), ...ring(8, 42, -8, .5), [0, 40, 0]]],
  shard: () => [[[-30, 34, 8], [26, 38, -10], [34, 6, 14], [-36, 0, -8], [6, -46, 0], [-4, 6, 24], [8, 10, -22]]],
  cluster: () => [[0, 0, 0, 1], [-20, 8, 6, .72], [20, 10, -4, .78], [4, 12, 20, .6], [-6, 14, -20, .62]].map(([x, y, z, k]) =>
    crystal(13 * k, 36, -26 * k).map(([a, b, c]) => { const lean = (36 - b) / 70; return [a + x + x * lean, b + y * .2, c + z + z * lean]; })),
  geode: () => [[...ring(10, 44, 0), ...ring(8, 34, 22), ...ring(5, 14, 36)],
    ...[[0, 0, 1], [18, 6, .7], [-17, 8, .75], [4, 20, .7], [-6, -19, .65], [16, -16, .55], [-20, -10, .5], [-16, 22, .5]].map(([x, z, k]) =>
      crystal(8 * k, 2, -14 * k).map(([a, b, c]) => [a + x, b, c + z]))]
};

const sub = (a, b) => a.map((n, i) => n - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const mean = list => list[0].map((_, i) => list.reduce((n, p) => n + p[i], 0) / list.length);

// Every flat face of the smallest solid that holds the points.
function faces(points) {
  const found = new Map(), n = points.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    let normal = cross(sub(points[j], points[i]), sub(points[k], points[i]));
    const size = Math.hypot(...normal);
    if (size < 1e-6) continue;
    normal = normal.map(v => v / size);
    let d = points.map(p => dot(normal, sub(p, points[i])));
    if (d.every(v => v > -1e-4)) { normal = normal.map(v => -v); d = d.map(v => -v); }
    if (!d.every(v => v < 1e-4)) continue;
    const key = normal.map(v => Math.round(v * 500)).join();
    if (found.has(key)) continue;
    const flat = points.filter((_, m) => Math.abs(d[m]) < 1e-3), mid = mean(flat);
    const u = sub(flat[0], mid), w = cross(normal, u);
    found.set(key, {normal, mid, points: flat.map(p => [Math.atan2(dot(sub(p, mid), w), dot(sub(p, mid), u)), p]).sort((a, b) => a[0] - b[0]).map(p => p[1])});
  }
  return [...found.values()];
}

const mix = (hex, light) => {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const to = light > 0 ? 255 : 18, k = Math.abs(light);
  return `rgb(${rgb.map(v => Math.round(v + (to - v) * k)).join()})`;
};

// Draws a rock on a canvas. Returns {spin(), stop()}. Uses Zdog, from the repo radar.
export function model(canvas, rock, {zoom = 1, still = false} = {}) {
  const {Zdog} = window;
  if (!Zdog) return {spin() {}, stop() {}};
  const illo = new Zdog.Illustration({element: canvas, zoom, rotate: {x: -.45, y: .6}, dragRotate: !still});
  const v = ([x, y, z]) => ({x, y, z});
  const sides = [];
  MODELS[rock.shape](lumps(rock.id)).forEach((points, part) => {
    const base = rock.shape === 'geode' && part === 0 && !rock.hidden ? '#8a7a6d' : rock.c;
    const group = new Zdog.Anchor({addTo: illo});
    for (const f of faces(points)) sides.push({normal: f.normal, base, shape: new Zdog.Shape({
      addTo: group, path: f.points.map(v), closed: true, fill: true, stroke: .8, color: base,
      front: v(f.normal), backface: false})});
  });
  let id = 0;
  const draw = () => {
    illo.updateGraph();
    for (const s of sides) {
      const a = s.shape.renderOrigin, b = s.shape.renderFront;
      const n = [b.x - a.x, b.y - a.y, b.z - a.z];
      const light = (n[0] * -.45 + n[1] * -.75 + n[2] * .5) / (Math.hypot(...n) || 1);
      s.shape.color = mix(s.base, rock.hidden ? light * .12 : light * (light > 0 ? .62 : .6));
    }
    illo.renderGraph();
  };
  const tick = () => { illo.rotate.y += .016; draw(); id = requestAnimationFrame(tick); };
  draw();
  return {
    spin() { if (!id) { if (calm.matches) draw(); else tick(); } },
    stop() { cancelAnimationFrame(id); id = 0; }
  };
}

export function rockPicture(rock, size = 96) {
  const canvas = el('canvas', {width: size, height: size, 'aria-hidden': 'true'});
  model(canvas, rock, {zoom: size / 118, still: true});
  return canvas;
}

/* ---- Digby the mole, who watches the pointer ---- */
export function mole(canvas) {
  const {Zdog} = window;
  if (!Zdog) return null;
  const C = {fur: '#5b4650', soft: '#7d6370', nose: '#ff7f8e', hat: '#e8432e', dark: '#1d2b2a', lamp: '#fff6c9', paw: '#ffb3a7', white: '#ffffff'};
  const illo = new Zdog.Illustration({element: canvas, zoom: canvas.width / 200});
  const all = new Zdog.Anchor({addTo: illo, translate: {y: 34}});
  const dotAt = (addTo, stroke, color, x, y, z) => new Zdog.Shape({addTo, stroke, color, translate: {x, y, z}});
  dotAt(all, 104, C.fur, 0, 52, 0);
  dotAt(all, 66, C.soft, 0, 58, 24);
  const head = new Zdog.Anchor({addTo: all, translate: {y: -14}});
  dotAt(head, 88, C.fur, 0, 0, 0);
  new Zdog.Shape({addTo: head, path: [{y: 10, z: 34}, {y: 8, z: 48}], stroke: 34, color: C.soft});
  dotAt(head, 17, C.nose, 0, 2, 70);
  const eyes = [-1, 1].map(s => {
    dotAt(head, 21, C.white, s * 19, -9, 37);
    return dotAt(head, 11, C.dark, s * 19, -9, 46);
  });
  [-1, 1].forEach(s => dotAt(head, 11, C.nose, s * 31, 12, 32));
  const hat = new Zdog.Anchor({addTo: head, translate: {y: -20, z: -3}, rotate: {x: -.16}});
  new Zdog.Hemisphere({addTo: hat, diameter: 80, stroke: 6, color: C.hat, backface: C.dark, rotate: {x: Math.PI / 2}});
  new Zdog.Ellipse({addTo: hat, diameter: 94, stroke: 8, color: C.hat, fill: true, rotate: {x: Math.PI / 2}});
  dotAt(hat, 26, C.dark, 0, -16, 40);
  const lamp = dotAt(hat, 19, C.lamp, 0, -16, 48);
  const paws = [-1, 1].map(s => {
    const p = new Zdog.Anchor({addTo: all, translate: {x: s * 52, y: 42, z: 30}});
    dotAt(p, 30, C.paw, 0, 0, 0);
    [-9, 0, 9].forEach(x => new Zdog.Shape({addTo: p, path: [{x, y: 6, z: 8}, {x: x * 1.3, y: 17, z: 14}], stroke: 6, color: C.white}));
    return p;
  });
  const look = {x: 0, y: 0};
  let id = 0, jump = 0, t = 0;
  const draw = () => {
    t += .03;
    illo.rotate.y += (look.x * -.6 - illo.rotate.y) * .1;
    head.rotate.x += (look.y * .32 - head.rotate.x) * .1;
    head.rotate.y += (look.x * -.35 - head.rotate.y) * .1;
    jump *= .93;
    all.translate.y = 34 + Math.sin(t) * 1.8 - Math.abs(Math.sin(jump * 9)) * jump * 46;
    paws.forEach((p, i) => { p.translate.y = 42 - Math.max(0, Math.sin(t * .8 + i * 3)) * 5 - jump * 34; });
    const blink = Math.sin(t * .9) > .985 ? 1 : 11;
    eyes.forEach(e => { e.stroke = blink; });
    lamp.color = Math.sin(t * 2) > -.7 ? C.lamp : '#ffd95e';
    illo.updateRenderGraph();
  };
  const tick = () => { draw(); id = requestAnimationFrame(tick); };
  addEventListener('pointermove', e => {
    const b = canvas.getBoundingClientRect();
    look.x = Math.max(-1, Math.min(1, (e.clientX - b.x - b.width / 2) / innerWidth * 1.8));
    look.y = Math.max(-1, Math.min(1, (e.clientY - b.y - b.height / 2) / innerHeight * 1.8));
  }, {passive: true});
  draw();
  new IntersectionObserver(([e]) => {
    cancelAnimationFrame(id);
    if (e.isIntersecting && !calm.matches) tick();
  }).observe(canvas);
  return {jump() { jump = 1; }, line: () => pick(['That tickles!', 'Let’s dig!', 'I love rocks.', 'What will we find today?', 'My lamp is on. I’m ready!'])};
}
