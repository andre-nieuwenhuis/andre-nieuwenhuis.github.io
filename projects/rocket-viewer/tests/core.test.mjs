// Unit tests for the pure modules. Run with:  node tests/core.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  globToRegExp, baseName, accumulateVolume, finishCentroid, noseNeedsFlip,
  explodeOffsets, computeCG, stability, assemblyOrder, niceStep,
} from '../js/core/math.js';
import { normaliseConfig, resolvePartMeta, upsertPartRule, serialiseConfig, modelKey } from '../js/core/config.js';
import { materialPreset, appearanceFor } from '../js/core/appearance.js';
import { simulateFlight, stateAt, totalImpulse, thrustAt, GENERIC_G, parseEng } from '../js/core/flight.js';

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok  ' + name); };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b} ± ${tol}, got ${a}`);

console.log('math');
test('glob matching', () => {
  assert.ok(globToRegExp('Fin*').test('Fin-1'));
  assert.ok(globToRegExp('fin').test('FIN'));
  assert.ok(!globToRegExp('Fin').test('Fin can'));
  assert.ok(globToRegExp('*centring ring').test('Forward centring ring'));
  assert.ok(globToRegExp('Motor (29 mm dummy)').test('Motor (29 mm dummy)'));
});

test('baseName strips CAD instance suffixes', () => {
  assert.equal(baseName('Fin-2'), 'Fin');
  assert.equal(baseName('Fin<3>'), 'Fin');
  assert.equal(baseName('Nose Cone v3:1'), 'Nose Cone');
  assert.equal(baseName('Rail button (2)'), 'Rail button');
  assert.equal(baseName('Bracket.001'), 'Bracket');
  assert.equal(baseName('Av-bay bulkhead (forward)'), 'Av-bay bulkhead (forward)');
  assert.equal(baseName('G79W'), 'G79W');
  assert.equal(baseName('-1'), '-1');
});

function boxMesh(x0, x1, y0, y1, z0, z1) {
  const p = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const tri = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [0, 4, 7], [0, 7, 3]];
  return { pos: p.flat(), index: tri.flat() };
}

test('volume centroid of a box', () => {
  const m = boxMesh(100, 300, -5, 5, -10, 10);
  const acc = accumulateVolume(m.pos, m.index, { v: 0, x: 0, y: 0, z: 0 });
  const c = finishCentroid(acc, { min: [100, -5, -10], max: [300, 5, 10] });
  near(c.volume, 200 * 10 * 20, 1e-6, 'volume');
  near(c.x, 200, 1e-9, 'x');
  near(c.y, 0, 1e-9, 'y');
  near(c.z, 0, 1e-9, 'z');
});

test('inverted winding still gives the right centroid', () => {
  const m = boxMesh(0, 10, 0, 10, 0, 10);
  const inv = [];
  for (let i = 0; i < m.index.length; i += 3) inv.push(m.index[i], m.index[i + 2], m.index[i + 1]);
  const c = finishCentroid(accumulateVolume(m.pos, inv, { v: 0, x: 0, y: 0, z: 0 }));
  near(c.x, 5, 1e-9);
  near(c.volume, 1000, 1e-6);
});

test('open surface returns null', () => {
  const pos = [0, 0, 0, 1, 0, 0, 0, 1, 0];
  assert.equal(finishCentroid(accumulateVolume(pos, null, { v: 0, x: 0, y: 0, z: 0 })), null);
});

function cloud(fn, n = 4000) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 1000;
    const r = fn(x);
    const a = i * 2.399;
    out.push(x, r * Math.cos(a), r * Math.sin(a));
  }
  return new Float32Array(out);
}

test('nose detection: nose at min end stays', () => {
  const pts = cloud((x) => (x < 200 ? (x / 200) * 27 : x > 850 ? 80 : 27));
  assert.equal(noseNeedsFlip(pts), false);
});
test('nose detection: nose at max end flips', () => {
  const pts = cloud((x) => (x > 800 ? ((1000 - x) / 200) * 27 : x < 150 ? 80 : 27));
  assert.equal(noseNeedsFlip(pts), true);
});
test('nose detection: symmetric tube is left alone', () => {
  assert.equal(noseNeedsFlip(cloud(() => 27)), false);
});

test('explode: nose goes forward, tail goes back, fins go outward', () => {
  const items = [
    { centreX: 100, cy: 0, cz: 0 },   // nose
    { centreX: 500, cy: 0, cz: 0 },   // tube
    { centreX: 880, cy: 50, cz: 0 },  // fin (+Y)
    { centreX: 900, cy: 0, cz: 0 },   // motor
  ];
  const o = explodeOffsets(items, { length: 1000, radius: 27, gap: 0.1 });
  assert.ok(o[0].axial < 0 && o[3].axial > 0, 'nose forward, motor aft');
  near(o[0].axial, -100, 1e-9, 'rank spacing (3 on-axis parts, step 100 mm)');
  assert.ok(o[2].radial > 0 && o[2].dy === 1, 'fin moves out along +Y');
  assert.ok(o[2].axial > o[1].axial && o[2].axial < o[3].axial, 'fin follows its neighbourhood');
  assert.equal(o[1].radial, 0);
});
test('explode overrides', () => {
  const o = explodeOffsets([{ centreX: 1, cy: 0, cz: 0, override: { axial_mm: 42, radial_mm: 7 } }], { length: 100, radius: 5 });
  assert.equal(o[0].axial, 42);
  assert.equal(o[0].radial, 7);
});

test('CG and stability', () => {
  near(computeCG([{ mass_g: 100, x: 0 }, { mass_g: 300, x: 400 }]), 300, 1e-9);
  assert.equal(computeCG([{ mass_g: null, x: 3 }]), null);
  const s = stability(500, 581, 54);
  near(s.margin, 1.5, 1e-9);
  assert.equal(s.status, 'good');
  assert.equal(stability(500, 520, 54).status, 'unsafe');
  assert.equal(stability(500, 540, 54).status, 'low');
  assert.equal(stability(500, 640, 54).status, 'high');
  assert.equal(stability(null, 640, 54).status, 'unknown');
});

test('assembly order', () => {
  const ids = assemblyOrder([
    { id: 'nose', modelIndex: 0, radialMax: 27, centreX: 100 },
    { id: 'motorTube', modelIndex: 2, radialMax: 15, centreX: 850 },
    { id: 'body', modelIndex: 2, radialMax: 27, centreX: 760 },
    { id: 'first', modelIndex: 0, radialMax: 27, centreX: 100, order: 1 },
  ]);
  assert.deepEqual(ids, ['first', 'motorTube', 'body', 'nose']);
});

test('niceStep', () => {
  assert.equal(niceStep(945, 8), 200);
  assert.equal(niceStep(100, 10), 10);
});

console.log('config');
const raw = JSON.parse(fs.readFileSync(new URL('../data/rocket.json', import.meta.url)));
const { config, warnings } = normaliseConfig(raw);

test('default rocket.json is valid', () => {
  assert.deepEqual(warnings, []);
  assert.equal(config.models.length, 3);
  assert.equal(config.models[1].gap_mm, -133.6);
  assert.equal(config.models[0].units, 'auto');
});

test('part rules resolve per model', () => {
  const aft = config.models[2];
  const fin = resolvePartMeta(config, 'Fin-3', aft);
  assert.equal(fin.mass_g, 14);
  assert.equal(fin.material, 'Birch plywood 3 mm');
  const ring = resolvePartMeta(config, 'Aft centring ring', aft);
  assert.equal(ring.label, 'Centring ring');
  const wrongModel = resolvePartMeta(config, 'Fin-1', config.models[0]);
  assert.equal(wrongModel.mass_g, undefined);
  assert.equal(modelKey(aft), 'placeholder:aft');
  assert.equal(modelKey({ file: 'models/Aft Section.step' }), 'Aft Section.step');
});

test('every placeholder part name has a rule', () => {
  const names = {
    forward: ['Nose cone', 'Avionics bay', 'Av-bay bulkhead (forward)', 'Av-bay bulkhead (aft)', 'Electronics sled', 'Flight computer (Arduino Nano)', 'Barometer', 'IMU', 'Battery', 'Arming switch', 'Recovery eyebolt'],
    recovery: ['Recovery body tube', 'Shock cord', 'Parachute (packed)', 'Nomex chute protector'],
    aft: ['Body tube (aft)', 'Motor tube', 'Forward centring ring', 'Aft centring ring', 'Thrust ring', 'Motor (29 mm dummy)', 'Motor retainer', 'Fin-1', 'Fin-2', 'Fin-3', 'Rail button-1', 'Rail button-2', 'Shock cord anchor'],
  };
  let total = 0;
  for (const m of config.models) {
    for (const n of names[m.placeholder]) {
      const meta = resolvePartMeta(config, n, m);
      assert.ok(Number.isFinite(meta.mass_g), `${n} has a mass`);
      assert.ok(meta.material, `${n} has a material`);
      total += meta.mass_g;
    }
  }
  near(total, 690, 1e-9, 'placeholder lift-off mass (g)');
});

test('upsertPartRule creates, updates and clears', () => {
  const c = normaliseConfig({ models: [{ file: 'models/a.step' }] }).config;
  const model = c.models[0];
  upsertPartRule(c, { partName: 'Fin-1', model, allInstances: true }, { material: 'Carbon fibre', mass_g: 9 });
  assert.equal(c.parts.length, 1);
  assert.equal(c.parts[0].match, 'Fin');
  assert.equal(resolvePartMeta(c, 'Fin-2', model).mass_g, 9);
  upsertPartRule(c, { partName: 'Fin-1', model, allInstances: true }, { mass_g: null, explode: { axial_mm: null, radial_mm: null } });
  assert.equal(c.parts.length, 1);
  assert.equal(c.parts[0].mass_g, undefined);
  assert.equal(c.parts[0].explode, undefined);
  upsertPartRule(c, { partName: 'Fin-1', model, allInstances: false }, { color: '#ff0000' });
  assert.equal(resolvePartMeta(c, 'Fin-1', model).color, '#ff0000');
  assert.equal(resolvePartMeta(c, 'Fin-2', model).color, undefined);
});

test('serialise round-trips', () => {
  const json = serialiseConfig(config);
  const again = normaliseConfig(JSON.parse(json)).config;
  assert.equal(serialiseConfig(again), json);
  assert.ok(!json.includes('"rotate_deg"'), 'defaults are not written out');
});

test('bad input produces warnings, not crashes', () => {
  const r = normaliseConfig({ rocket: { layout: 'weird' }, models: [{}, { file: 'x.stl', units: 'furlong' }], parts: [{ material: 'x' }] });
  assert.equal(r.config.rocket.layout, 'stack');
  assert.equal(r.config.models.length, 1);
  assert.equal(r.config.models[0].units, 'auto');
  assert.equal(r.warnings.length, 4);
  assert.equal(normaliseConfig(null).config.models.length, 0);
});

console.log('appearance');
test('material presets', () => {
  assert.equal(materialPreset('Aluminium 6061').metalness, 0.85);
  assert.equal(materialPreset('PETG (3D printed, black)').color, '#232428');
  assert.equal(materialPreset('Birch plywood 3 mm').color, '#d6b37c');
  assert.equal(materialPreset(''), null);
  assert.equal(materialPreset('unobtainium'), null);
  const look = appearanceFor({ meta: {}, cadColor: '#123456', modelIndex: 0 }, 'material');
  assert.equal(look.color, '#123456');
  assert.equal(appearanceFor({ meta: { color: '#abcdef', material: 'Aluminium' }, modelIndex: 0 }, 'material').color, '#abcdef');
  assert.equal(appearanceFor({ meta: {}, software: 'SolidWorks', modelIndex: 0 }, 'software').color, '#e5594f');
});

console.log('flight');
test('generic motor is a G (80–160 N·s) and thrust is zero outside the burn', () => {
  const I = totalImpulse(GENERIC_G);
  assert.ok(I > 80 && I <= 160, `impulse ${I}`);
  assert.equal(thrustAt(GENERIC_G, -1), 0);
  assert.equal(thrustAt(GENERIC_G, 10), 0);
  assert.ok(thrustAt(GENERIC_G, 0.5) > 50);
});
test('flight model: physically sensible, heavier flies lower', () => {
  const a = simulateFlight({ mass_g: 690, diameter_mm: 54 });
  const b = simulateFlight({ mass_g: 1000, diameter_mm: 54 });
  assert.ok(a.valid && b.valid);
  assert.ok(a.apogee > b.apogee, 'heavier rocket must fly lower');
  assert.ok(a.apogee > 300 && a.apogee < 900, `apogee ${a.apogee}`);
  // drag-free upper bound: energy at burnout can't exceed impulse-limited value
  const vmaxNoDrag = a.impulse / 0.66;
  assert.ok(a.vMax < vmaxNoDrag, 'drag and gravity must reduce peak speed');
  near(stateAt(a, a.tApogee).v, 0, 0.5, 'velocity ~0 at apogee');
  assert.ok(stateAt(a, 1).h > 0 && stateAt(a, 1).h < stateAt(a, 3).h);
});
test('too heavy to lift off is reported, not animated', () => {
  const s = simulateFlight({ mass_g: 20000, diameter_mm: 54 });
  assert.equal(s.valid, false);
});

test('reads a ThrustCurve .eng motor file', () => {
  const eng = `; AeroTech G79W\nG79W 29 124 6-10-14 0.0605 0.124 AT\n 0.02 60\n 0.1 95\n 0.8 80\n 1.3 40\n 1.4 0\n;`;
  const m = parseEng(eng);
  assert.equal(m.motor_name, 'AT G79W');
  assert.equal(m.propellant_g, 60.5);
  assert.deepEqual(m.curve[0], [0, 0]);
  assert.equal(m.curve[m.curve.length - 1][1], 0);
  assert.ok(simulateFlight({ mass_g: 700, diameter_mm: 54, motor: m }).valid);
  assert.throws(() => parseEng('nonsense'));
});

console.log(`\n${passed} tests passed`);
