// Builds data/maps.json from Natural Earth's public-domain boundary data.
// Run with: npm run maps   (needs `npm install` first; downloads about 75 MB into tools/cache once)
//
// Each map is flattened to plain SVG path strings on a whole-number grid, so the
// game itself needs no mapping library.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { geoArea, geoCentroid, geoConicEqualArea, geoConicConformal, geoAzimuthalEqualArea, geoDistance, geoGraticule, geoPath } from 'd3-geo';
import { geoProject } from 'd3-geo-projection';
import { topology } from 'topojson-server';
import { presimplify, simplify } from 'topojson-simplify';
import { feature, merge, mesh } from 'topojson-client';
import { PLACES, CANADA, STATES } from '../js/places.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const cache = path.join(here, 'cache');
const SOURCE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';

async function load(name) {
  const file = path.join(cache, name + '.geojson');
  if (!fs.existsSync(file)) {
    fs.mkdirSync(cache, { recursive: true });
    console.log('downloading', name);
    const res = await fetch(SOURCE + name + '.geojson');
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')).features;
}

// ---------- source data ----------

// d3 needs clockwise outer rings; flip any that would otherwise cover most of the globe.
function wind(f) {
  const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates];
  const inverted = ring => geoArea({ type: 'Polygon', coordinates: [ring] }) > 2 * Math.PI;
  const coordinates = polys.map(([outer, ...holes]) => [
    inverted(outer) ? [...outer].reverse() : outer,
    ...holes.map(h => (inverted(h) ? h : [...h].reverse())),
  ]);
  return { ...f, geometry: { type: 'MultiPolygon', coordinates } };
}

const plain = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f.]/g, '').replace(/\s+/g, ' ').replace(/saint /gi, 'st ').toLowerCase().trim();

const provinces = (await load('ne_10m_admin_1_states_provinces_lakes'))
  .filter(f => ['CAN', 'USA'].includes(f.properties.adm0_a3))
  .map(f => wind({ type: 'Feature', id: f.properties.postal, properties: { c: f.properties.adm0_a3 }, geometry: f.geometry }));
const world = (await load('ne_10m_admin_0_countries_lakes'))
  .filter(f => !['CAN', 'USA', 'ATA'].includes(f.properties.ADM0_A3))
  .map(f => wind({ type: 'Feature', id: f.properties.ADM0_A3, properties: { c: f.properties.ADM0_A3 }, geometry: f.geometry }));
const cities = await load('ne_10m_populated_places');

const capitals = {};
for (const p of Object.values(PLACES)) {
  const want = plain(p.capital).replace(/^quebec city$/, 'quebec');
  const hits = cities.filter(c => plain(c.properties.ADM1NAME) === plain(p.name) && plain(c.properties.NAME) === want);
  if (!hits.length) throw new Error('no coordinates for ' + p.capital);
  hits.sort((a, b) => b.properties.POP_MAX - a.properties.POP_MAX);
  capitals[p.id] = hits[0].geometry.coordinates.slice(0, 2);
}

// ---------- geometry helpers ----------

const ringArea = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(s / 2); };
const polygons = g => (!g ? [] : g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : g.type === 'GeometryCollection' ? g.geometries.flatMap(polygons) : []);

// Relative path commands on a whole-number grid keep the file small.
function encode(points, closed) {
  let x = Math.round(points[0][0]), y = Math.round(points[0][1]), out = `M${x} ${y}l`, n = 0;
  for (const p of closed ? points.slice(1, -1) : points.slice(1)) {
    const X = Math.round(p[0]), Y = Math.round(p[1]);
    if (X === x && Y === y) continue;
    out += (n === 0 || X < x ? '' : ' ') + (X - x) + (Y < y ? '' : ' ') + (Y - y);
    x = X; y = Y; n++;
  }
  return n < (closed ? 2 : 1) ? '' : out + (closed ? 'z' : '');
}
function polygonPath(geometry, minIsland, keepBiggest) {
  const sorted = polygons(geometry).map(p => ({ p, a: ringArea(p[0]) })).sort((a, b) => b.a - a.a)
    .filter((o, i) => (keepBiggest && i === 0) || o.a >= minIsland);
  return { shapes: sorted.map(o => o.p), d: sorted.map(o => o.p.filter((r, i) => i === 0 || ringArea(r) >= minIsland).map(r => encode(r, true)).join('')).join('') };
}
const linePath = g => (!g ? [] : g.type === 'MultiLineString' ? g.coordinates : g.type === 'LineString' ? [g.coordinates] : []).map(l => encode(l, false)).join('');

function spans(poly, y) {
  const xs = [];
  for (const r of poly) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j], b = r[i];
    if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
  }
  xs.sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
  return out;
}
// Where a line of type fits best inside a shape: centre, usable width and height.
function labelSpot(poly, band) {
  let top = Infinity, bottom = -Infinity;
  for (const p of poly[0]) { top = Math.min(top, p[1]); bottom = Math.max(bottom, p[1]); }
  const mid = (top + bottom) / 2, height = bottom - top, b = Math.min(band, height * 0.6);
  let best = null;
  for (let i = 1; i < 60; i++) {
    const y = top + height * i / 60;
    let run = spans(poly, y);
    for (const dy of [-b / 2, -b / 4, b / 4, b / 2]) {
      const other = spans(poly, y + dy);
      run = run.flatMap(a => other.map(o => [Math.max(a[0], o[0]), Math.min(a[1], o[1])]).filter(o => o[1] > o[0]));
    }
    for (const [l, r] of run) {
      const score = (r - l) * (1 - 0.45 * Math.abs(y - mid) / (height / 2 || 1));
      if (!best || score > best.score) best = { score, x: (l + r) / 2, y, w: r - l };
    }
  }
  if (!best) return [...poly[0][0].map(Math.round), 0, 0];
  const inside = y => spans(poly, y).some(([l, r]) => best.x > l && best.x < r);
  let up = best.y, down = best.y;
  while (up > top && inside(up - 4)) up -= 4;
  while (down < bottom && inside(down + 4)) down += 4;
  return [best.x, (up + down) / 2 * 0.35 + best.y * 0.65, best.w, down - up].map(Math.round);
}
function bounds(shapes) {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of shapes) for (const p of s[0]) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }
  return b.map(Math.round);
}

// ---------- one projected drawing ----------

function draw({ projection, ids, clip, detail, minIsland, band, neighbours = provinces.map(p => p.id), others = world, water = [] }) {
  projection.clipExtent(clip);
  const project = list => ({
    type: 'FeatureCollection',
    features: list.map(f => ({ type: 'Feature', id: f.id, properties: f.properties, geometry: geoProject(f, projection)?.geometry })).filter(f => polygons(f.geometry).length),
  });
  let topo = topology({
    places: project(provinces.filter(f => ids.includes(f.id))),
    near: project(provinces.filter(f => !ids.includes(f.id) && neighbours.includes(f.id))),
    world: project(others),
  }, 1e6);
  topo = simplify(presimplify(topo), detail);
  const out = { places: {}, land: '', border: '', grid: '', caps: {} };
  for (const f of feature(topo, topo.objects.places).features) {
    const { d, shapes } = polygonPath(f.geometry, minIsland, true);
    if (d) out.places[f.id] = { d, label: labelSpot(shapes[0], band), box: bounds(shapes) };
  }
  const byCountry = {};
  for (const g of [...topo.objects.near.geometries, ...topo.objects.world.geometries]) (byCountry[g.properties.c] ??= []).push(g);
  out.land = Object.values(byCountry).map(gs => polygonPath(merge(topo, gs), minIsland * 6, false).d).join('');
  const all = { type: 'GeometryCollection', geometries: Object.values(topo.objects).flatMap(o => o.geometries) };
  const ours = g => ['CAN', 'USA'].includes(g.properties.c);
  out.border = linePath(mesh(topo, all, (a, b) => a !== b && a.properties.c !== b.properties.c && (ours(a) || ours(b))));
  out.grid = linePath(geoProject({ type: 'Feature', geometry: geoGraticule().step([10, 10])() }, projection)?.geometry);
  for (const id of ids) {
    const p = capitals[id] && projection(capitals[id]);
    if (p && p[0] > clip[0][0] && p[0] < clip[1][0] && p[1] > clip[0][1] && p[1] < clip[1][1]) out.caps[id] = p.map(Math.round);
  }
  out.reach = [[clip[0][0], clip[0][1]], [clip[1][0], clip[1][1]]].flat().map(Math.round);
  out.water = water.map(([text, at, turn, size]) => [text, ...projection(at).map(Math.round), turn, size]);
  return out;
}
const only = ids => ({ type: 'FeatureCollection', features: provinces.filter(f => ids.includes(f.id)) });
function fit(projection, target, width, pad) {
  projection.fitWidth(width - 2 * pad, target);
  const b = geoPath(projection).bounds(target), t = projection.translate();
  projection.translate([t[0] - b[0][0] + pad, t[1] - b[0][1] + pad]);
  return Math.round(geoPath(projection).bounds(target)[1][1] + pad);
}
const margin = (w, h, mx, my) => [[-w * mx, -h * my], [w * (1 + mx), h * (1 + my)]];
const hawaiiPoints = { type: 'MultiPoint', coordinates: [[-160.4, 22.3], [-154.7, 18.8]] };

function insetBox(id, rect, pad, projection, target, detail, neighbours) {
  projection.fitExtent([[rect[0] + pad, rect[1] + pad], [rect[2] - pad, rect[3] - pad]], target);
  const d = draw({ projection, ids: [id], clip: [[rect[0], rect[1]], [rect[2], rect[3]]], detail, minIsland: 40, band: 90, neighbours, others: neighbours.length ? world.filter(f => f.id === 'RUS') : [] });
  return { id, rect, d };
}
function addInset(main, inset) {
  Object.assign(main.places, inset.d.places);
  Object.assign(main.caps, inset.d.caps);
  main.insets.push({ id: inset.id, rect: inset.rect, land: inset.d.land, border: inset.d.border });
}
const hawaii = () => geoConicEqualArea().parallels([8, 18]).rotate([157, 0]).center([0, 20]).precision(0.5);

const W = 6000, maps = {};

{ // United States: the lower 48, with Alaska and Hawaii in boxes
  const lower48 = STATES.filter(id => !['AK', 'HI'].includes(id));
  const projection = geoConicEqualArea().parallels([29.5, 45.5]).rotate([96, 0]).center([0, 38]).precision(0.5);
  const h = fit(projection, only(lower48), W, 70);
  maps.us = { w: W, h, insets: [], ...draw({ projection, ids: lower48, clip: margin(W, h, 0.35, 0.45), detail: 16, minIsland: 90, band: 95,
    water: [['Pacific Ocean', [-126.2, 36.6], 68, 0.9], ['Atlantic Ocean', [-74.6, 31.6], -58, 1]] }) };
  const ak = [60, h - 1130, 1380, h - 40], hi = [1430, h - 760, 2280, h - 40];
  addInset(maps.us, insetBox('AK', ak, 44, geoConicEqualArea().parallels([55, 65]).rotate([154, 0]).center([0, 62]).precision(0.5), only(['AK']), 16, ['YT', 'BC', 'NT']));
  addInset(maps.us, insetBox('HI', hi, 70, hawaii(), hawaiiPoints, 9, []));
}
{ // Canada
  const projection = geoConicConformal().parallels([49, 77]).rotate([93, 0]).center([0, 62]).precision(0.5);
  const h = fit(projection, only(CANADA), W, 70);
  maps.ca = { w: W, h, insets: [], ...draw({ projection, ids: CANADA, clip: margin(W, h, 0.5, 0.25), detail: 20, minIsland: 150, band: 130,
    water: [['Hudson Bay', [-86.3, 59.6], 0, 0.72], ['Pacific Ocean', [-136.5, 51], -62, 0.95], ['Atlantic Ocean', [-54, 45.2], -30, 0.95], ['Arctic Ocean', [-131, 74.5], -34, 1]] }) };
}
{ // Canada and the United States, with Hawaii in a box
  const projection = geoAzimuthalEqualArea().rotate([98, -50]).precision(0.5);
  const mainland = [...CANADA, ...STATES.filter(id => id !== 'HI')];
  // Leave the far end of the Aleutians to the margin so everything else can be bigger.
  const target = { type: 'FeatureCollection', features: [...only(mainland.filter(id => id !== 'AK')).features, { type: 'Feature', geometry: { type: 'MultiPoint', coordinates: [[-168.2, 65.6], [-166.8, 53.4], [-162, 54.5]] } }] };
  const h = fit(projection, target, W, 60);
  maps.na = { w: W, h, insets: [], ...draw({ projection, ids: mainland, clip: margin(W, h, 0.5, 0.2), detail: 16, minIsland: 130, band: 90,
    neighbours: ['DC'], // Hawaii is in its own box, so it isn't also drawn out at sea
    water: [['Pacific Ocean', [-134, 38.5], -58, 1.1], ['Atlantic Ocean', [-68.5, 33.2], 46, 0.95], ['Hudson Bay', [-86.2, 59.5], 0, 0.62]] }) };
  addInset(maps.na, insetBox('HI', [80, h - 860, 1060, h - 60], 80, hawaii(), hawaiiPoints, 9, []));
}
// Enlarged boxes. Each is one drawing that more than one map can use.
function enlarge(name, corners, middle, parallels, ids) {
  const projection = geoConicEqualArea().parallels(parallels).rotate([middle, 0]).center([0, (parallels[0] + parallels[1]) / 2]).precision(0.4);
  const h = fit(projection, { type: 'MultiPoint', coordinates: corners }, 2000, 0);
  maps[name] = { w: 2000, h, insets: [], ...draw({ projection, ids, clip: margin(2000, h, 0.45, 0.45), detail: 7, minIsland: 40, band: 70 }) };
}
enlarge('ne', [[-77.6, 38.4], [-69.75, 38.4], [-77.6, 45.15], [-69.75, 45.15]], 73.7, [39, 44], ['ME', 'NH', 'VT', 'MA', 'RI', 'CT', 'NY', 'NJ', 'PA', 'DE', 'MD', 'VA', 'WV', 'QC', 'ON']);
enlarge('mar', [[-68.3, 43.4], [-59.7, 43.4], [-68.3, 48.15], [-59.7, 48.15]], 64, [44, 48], ['NB', 'NS', 'PE', 'QC', 'NL', 'ME']);

// ---------- which places and capitals are near each other ----------

const centre = Object.fromEntries(provinces.filter(f => PLACES[f.id]).map(f => {
  const biggest = f.geometry.coordinates.map(c => ({ type: 'Polygon', coordinates: c })).sort((a, b) => geoArea(b) - geoArea(a))[0];
  return [f.id, geoCentroid(biggest)];
}));
const nearest = (id, spot) => Object.keys(PLACES)
  .filter(o => o !== id && PLACES[o].country === PLACES[id].country)
  .sort((a, b) => geoDistance(spot[id], spot[a]) - geoDistance(spot[id], spot[b])).slice(0, 6);
const near = Object.fromEntries(Object.keys(PLACES).map(id => [id, nearest(id, centre)]));
const nearCapitals = Object.fromEntries(Object.keys(PLACES).map(id => [id, nearest(id, capitals)]));

// ---------- small outlines for the map picker ----------

const outline = {};
for (const key of ['ca', 'us', 'na']) {
  const m = maps[key], ids = Object.keys(m.places);
  // Re-draw at thumbnail size from the already flattened shapes.
  const s = 220 / m.w;
  const shrink = d => d.replace(/M(-?\d+) (-?\d+)l([^zM]*)z?/g, (_, mx, my, rest) => {
    let x = +mx, y = +my; const nums = rest.match(/-?\d+/g).map(Number), pts = [[x, y]];
    for (let i = 0; i < nums.length; i += 2) { x += nums[i]; y += nums[i + 1]; pts.push([x, y]); }
    if (ringArea(pts) * s * s < 2.2) return '';
    const kept = pts.filter((p, i) => i % 3 === 0).map(p => [p[0] * s, p[1] * s]);
    return encode([...kept, kept[0]], true);
  });
  outline[key] = { w: 220, h: Math.round(m.h * s), d: ids.map(id => shrink(m.places[id].d)).join('') };
}

// One record per line, so a rebuild gives a readable diff.
const lines = [];
for (const [key, m] of Object.entries(maps)) {
  const { places, ...rest } = m;
  lines.push(`"${key}":{${Object.entries(rest).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(',\n')},\n"places":{\n${Object.entries(places).map(([id, p]) => `"${id}":${JSON.stringify(p)}`).join(',\n')}\n}}`);
}
fs.writeFileSync(path.join(here, '..', 'data', 'maps.json'), `{${lines.join(',\n')},\n"outline":${JSON.stringify(outline)},\n"near":${JSON.stringify(near)},\n"nearCapitals":${JSON.stringify(nearCapitals)}}\n`);
for (const [k, m] of Object.entries(maps)) {
  const kb = s => Math.round(s / 1024);
  console.log(k, `${m.w}x${m.h}`, Object.keys(m.places).length, 'places', kb(Object.values(m.places).reduce((s, p) => s + p.d.length, 0)), 'KB, other land', kb(m.land.length), 'KB,', Object.keys(m.caps).length, 'capitals');
}
console.log('maps.json', Math.round(fs.statSync(path.join(here, '..', 'data', 'maps.json')).size / 1024), 'KB; outlines', Object.values(outline).map(o => o.d.length).join('/'));
