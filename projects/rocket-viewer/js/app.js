// Page controller: loads rocket.json, builds the rocket, drives the panels and toolbar.
import * as THREE from 'three';
import { RocketViewer } from './core/viewer.js';
import {
  normaliseConfig, resolvePartMeta, fileBase, fileExt, modelTitle, COLOUR_MODES,
} from './core/config.js';
import { loadSource } from './core/loaders.js';
import { layoutModels } from './core/layout.js';
import {
  baseName, explodeOffsets, computeCG, stability, assemblyOrder, fmt, slug, clamp,
} from './core/math.js';
import { appearanceFor, SOFTWARE_COLOURS, sectionColour } from './core/appearance.js';
import { h, $, escapeHtml } from './ui/dom.js';
import { simulateFlight, GENERIC_G } from './core/flight.js';

const qs = new URLSearchParams(location.search);
const EDIT = qs.has('edit');
const EMBED = qs.has('embed');
const CONFIG_URL = qs.get('config') || 'data/rocket.json';

const app = $('#app');
const viewer = new RocketViewer($('#viewport'), $('#overlay'), { accent: '#ff8a3d' });

export const state = {
  config: null,
  configUrl: CONFIG_URL,
  edit: EDIT,
  parts: [],
  items: [],
  layout: null,
  modelStatus: {},
  rocket: {},
  colourMode: 'material',
  tab: 'parts',
  droppedFiles: new Map(),
  blobUrls: new Map(),
  sourceCache: new Map(),
  firstBuild: true,
  reportedErrors: new Set(),
};

let editor = null;

// ------------------------------------------------------------------ boot
async function boot() {
  app.classList.toggle('embed', EMBED);
  app.classList.toggle('editing', EDIT);
  viewer.setTheme(document.documentElement.dataset.theme !== 'light');
  if (EMBED) {
    const full = new URL(location.href);
    full.searchParams.delete('embed');
    const link = $('#fullLink');
    link.href = full.toString();
    link.hidden = false;
    if (window.innerWidth < 900) app.classList.add('panel-collapsed');
  }
  if (window.innerWidth < 720) app.classList.add('panel-collapsed');

  let raw = null;
  try {
    const res = await fetch(CONFIG_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    raw = await res.json();
  } catch (e) {
    if (!EDIT) return fatal(configError(e));
    raw = { rocket: { title: 'New rocket' }, models: [] };
    toast(`Couldn't read ${CONFIG_URL} (${e.message}). Starting with an empty design.`, 'warn');
  }
  const { config, warnings } = normaliseConfig(raw);
  state.config = config;
  state.savedJson = JSON.stringify(raw);
  warnings.forEach((w) => toast(w, 'warn'));
  state.colourMode = config.viewer.colour_mode;

  if (EDIT) {
    const mod = await import('./editor.js');
    editor = mod.createEditor(context());
    $('#editorTab').hidden = false;
    $('#modeChip').hidden = false;
    setupDropzone();
    editor.checkDraft();
  }

  initToolbar();
  initTabs();
  initKeys();
  applyHeader();
  await build({ fit: true });
  if (config.viewer.start_exploded) { viewer.setExplode(1); syncExplodeSlider(); }
  deepLink();
}

function configError(e) {
  if (location.protocol === 'file:') {
    return `This page has to be served by a web server (it can't read files when opened straight from disk).
      Put it on GitHub Pages, or run <code>python -m http.server</code> in this folder and open
      <code>http://localhost:8000</code>.`;
  }
  return `Couldn't load <code>${escapeHtml(CONFIG_URL)}</code>: ${escapeHtml(e.message)}.<br>
    Check the file exists and is valid JSON (paste it into jsonlint.com to find the error).`;
}

function fatal(html) {
  const l = $('#loading');
  l.hidden = false;
  l.classList.add('error');
  $('#loadingText').innerHTML = html;
}

// Shared hooks for the editor module
function context() {
  return {
    state, viewer, toast,
    rebuild: (opts) => build(opts),
    refresh: (opts) => refreshMeta(opts),
    applyHeader,
    selectPart: (id, opts) => viewer.select(id, opts),
    setColourMode,
    addDroppedFiles: (files) => files.forEach((f) => state.droppedFiles.set(f.name.toLowerCase(), f)),
    invalidateSource: (model) => state.sourceCache.delete(sourceRequest(model).key),
    renderAll,
  };
}

// ------------------------------------------------------------------ sources & build
function stripExt(s) { return String(s).replace(/\.[^.]+$/, ''); }

function sourceRequest(m) {
  if (m.placeholder) {
    return { key: `ph:${m.placeholder}:${JSON.stringify(m.params || {})}`, placeholder: m.placeholder, params: m.params };
  }
  const base = fileBase(m.file);
  const ext = fileExt(m.file);
  const dropped = state.droppedFiles.get(base.toLowerCase());
  if (dropped) {
    let url = state.blobUrls.get(dropped);
    if (!url) { url = URL.createObjectURL(dropped); state.blobUrls.set(dropped, url); }
    return { key: `drop:${base}:${dropped.size}:${dropped.lastModified}`, url, ext, displayName: stripExt(base) };
  }
  return { key: `url:${m.file}`, url: m.file, ext, displayName: stripExt(base) };
}

function getSource(m) {
  const req = sourceRequest(m);
  if (!state.sourceCache.has(req.key)) {
    const pr = loadSource(req);
    state.sourceCache.set(req.key, pr);
    pr.catch(() => state.sourceCache.delete(req.key));
  }
  return state.sourceCache.get(req.key);
}

let buildToken = 0;
export async function build({ fit = false } = {}) {
  const token = ++buildToken;
  if (viewer.flying) viewer.stopFlight();
  const cfg = state.config;
  const n = cfg.models.length;
  showLoading(n ? `Loading ${n} section${n === 1 ? '' : 's'}…` : '');
  const results = await Promise.all(cfg.models.map((m, i) => getSource(m).then(
    (source) => ({ index: i, entry: m, source }),
    (error) => ({ index: i, entry: m, error }),
  )));
  if (token !== buildToken) return;

  state.modelStatus = {};
  for (const r of results) {
    state.modelStatus[r.index] = r.error
      ? { ok: false, error: r.error.message || String(r.error) }
      : { ok: true, parts: r.source.parts.length, kind: r.source.kind };
    if (r.error) {
      console.error(r.error);
      const msg = `${modelTitle(r.entry)}: ${r.error.message || r.error}`;
      if (!state.reportedErrors.has(msg)) { state.reportedErrors.add(msg); toast(msg, 'error', 9000); }
    }
  }
  const ok = results.filter((r) => !r.error);
  let layout = { parts: [], length: 0, radialMax: 0, modelInfo: {}, warnings: [] };
  try {
    if (ok.length) layout = layoutModels(ok, cfg);
  } catch (e) {
    console.error(e);
    toast(`Couldn't arrange the models: ${e.message}`, 'error');
  }
  layout.warnings.forEach((w) => { if (!state.reportedErrors.has(w)) { state.reportedErrors.add(w); toast(w, 'warn', 8000); } });
  state.layout = layout;
  state.parts = layout.parts;
  for (const p of state.parts) p.base = p.group.position.clone();

  computeDerived();
  viewer.setParts(state.parts, { length: state.rocket.length || 1000, diameter: state.rocket.diameter || 50, radialMax: layout.radialMax || 50 });
  applyVisuals();
  hideLoading();
  if (!state.parts.length) showEmpty();
  renderAll();
  if (state.firstBuild) { state.firstBuild = false; if (matchMedia('(prefers-reduced-motion: reduce)').matches) viewer.fitView(false); else viewer.intro(); }
  else if (fit) viewer.fitView(false);
}

function refreshMeta({ render = true } = {}) {
  computeDerived();
  viewer.info.diameter = state.rocket.diameter || viewer.info.diameter;
  applyVisuals();
  if (render) renderAll();
}

function computeDerived() {
  const cfg = state.config;
  const parts = state.parts;
  for (const p of parts) {
    p.meta = resolvePartMeta(cfg, p.name, p.model);
    p.label = p.meta.label || baseName(p.name);
    p.software = p.meta.software || p.model.software || 'Other';
    p.section = p.meta.section || p.model.section;
    p.hidden = p.userHidden ?? !!p.meta.hidden;
  }

  const map = new Map();
  for (const p of parts) {
    const key = `${p.label}|${p.meta.material || ''}`.toLowerCase();
    let it = map.get(key);
    if (!it) { it = { key, label: p.label, material: p.meta.material || '', parts: [] }; map.set(key, it); }
    it.parts.push(p);
  }
  const items = [...map.values()];
  for (const it of items) it.parts.sort((a, b) => a.a.front - b.a.front);
  items.sort((a, b) => a.parts[0].a.front - b.parts[0].a.front || a.label.localeCompare(b.label));
  items.forEach((it, i) => {
    it.number = i + 1;
    it.qty = it.parts.length;
    it.modelIndex = it.parts[0].modelIndex;
    it.software = it.parts[0].software;
    const masses = it.parts.map((p) => p.meta.mass_g).filter(Number.isFinite);
    it.massTotal = masses.length ? masses.reduce((s, m) => s + m, 0) : null;
    it.massEach = masses.length === it.qty && masses.every((m) => m === masses[0]) ? masses[0] : null;
    it.parts.forEach((p, k) => { p.item = it; p.instance = k + 1; });
  });
  state.items = items;

  const L = state.layout ? state.layout.length : 0;
  let D = cfg.rocket.diameter_mm;
  let diameterSource = 'entered';
  if (!(D > 0)) {
    let longest = null;
    for (const p of parts) if (!longest || p.a.length > longest.a.length) longest = p;
    D = longest ? Math.round(longest.a.radialMax * 20) / 10 : 0;
    diameterSource = 'measured';
  }

  const cgEntries = [];
  let total = 0, weighed = 0;
  for (const p of parts) {
    if (Number.isFinite(p.meta.mass_g)) {
      total += p.meta.mass_g;
      weighed++;
      cgEntries.push({ mass_g: p.meta.mass_g, x: p.a.centroid.x });
    }
  }
  for (const e of cfg.extra_masses) {
    if (!Number.isFinite(e.mass_g)) continue;
    total += e.mass_g;
    if (Number.isFinite(e.station_mm)) cgEntries.push({ mass_g: e.mass_g, x: e.station_mm });
  }
  const cgComputed = computeCG(cgEntries);
  const cg = Number.isFinite(cfg.stability.cg_mm) ? cfg.stability.cg_mm : cgComputed;
  const cp = cfg.stability.cp_mm;
  const st = stability(cg, cp, D);
  state.rocket = {
    length: L, diameter: D, diameterSource, totalMass: total, weighed, partCount: parts.length,
    cg, cgComputed, cgSource: Number.isFinite(cfg.stability.cg_mm) ? 'entered' : 'computed', cp, ...st,
  };

  const offs = explodeOffsets(
    parts.map((p) => ({ centreX: p.a.centre.x, cy: p.a.centre.y, cz: p.a.centre.z, override: p.meta.explode })),
    { length: L, radius: D / 2, gap: cfg.viewer.explode_gap },
  );
  parts.forEach((p, i) => {
    const o = offs[i];
    p.explode = new THREE.Vector3(o.axial, o.radial * o.dy, o.radial * o.dz);
  });
}

function applyVisuals() {
  const parts = state.parts;
  for (const p of parts) {
    viewer.setAppearance(p.id, appearanceFor(p, state.colourMode));
    viewer.setHidden(p.id, p.hidden);
  }
  viewer.setExplodeVectors(new Map(parts.map((p) => [p.id, p.explode])));
  viewer.setBalloons(state.items.map((it) => ({ key: it.key, number: it.number, text: it.label, partIds: it.parts.map((p) => p.id) })));
  const R = state.rocket;
  const markers = [];
  if (Number.isFinite(R.cg)) {
    markers.push({ key: 'cg', kind: 'cg', station: R.cg, label: `CG ${fmt(R.cg)}`,
      title: `Centre of gravity (${R.cgSource === 'entered' ? 'entered value' : 'computed from part masses'}): ${fmt(R.cg)} mm from the nose tip` });
  }
  if (Number.isFinite(R.cp)) {
    markers.push({ key: 'cp', kind: 'cp', station: R.cp, label: `CP ${fmt(R.cp)}`,
      title: `Centre of pressure${state.config.stability.source ? ` (${state.config.stability.source})` : ''}: ${fmt(R.cp)} mm from the nose tip` });
  }
  viewer.setMarkers(markers);
  renderLegend();
  renderChips();
  renderHud();
}

function renderHud() {
  const R = state.rocket;
  const el = $('#hud');
  if (!state.parts.length) { el.hidden = true; return; }
  el.hidden = false;
  const cell = (k, v, cls = '') => `<div class="${cls}"><span>${k}</span><b>${v}</b></div>`;
  el.innerHTML =
    cell('Length', `${fmt(R.length)}<small>mm</small>`) +
    cell('Ø', `${fmt(R.diameter, 1)}<small>mm</small>`) +
    cell('Mass', R.totalMass ? `${fmt(R.totalMass)}<small>g</small>` : '–') +
    cell('CG', Number.isFinite(R.cg) ? `${fmt(R.cg)}<small>mm</small>` : '–') +
    cell('CP', Number.isFinite(R.cp) ? `${fmt(R.cp)}<small>mm</small>` : '–') +
    cell('Margin', R.margin != null ? `${fmt(R.margin, 2)}<small>cal</small>` : '–', `st-${R.status}`);
}

function setColourMode(mode) {
  state.colourMode = COLOUR_MODES[mode] ? mode : 'material';
  $('#colourMode').value = state.colourMode;
  for (const p of state.parts) viewer.setAppearance(p.id, appearanceFor(p, state.colourMode));
  renderLegend();
}

// ------------------------------------------------------------------ header, chips, legend
function applyHeader() {
  const r = state.config.rocket;
  $('#title').textContent = r.title || 'Rocket';
  $('#subtitle').textContent = r.subtitle || '';
  document.title = `${r.title || 'Rocket'} · 3D viewer`;
  const back = $('#backLink');
  if (r.project_url && !EMBED) { back.href = r.project_url; back.hidden = false; } else back.hidden = true;
}

function renderChips() {
  const chips = $('#chips');
  chips.innerHTML = '';
  const ph = state.config.models.filter((m) => m.placeholder).length;
  if (ph) {
    const all = ph === state.config.models.length;
    chips.append(h('span', { class: 'chip placeholder', title: 'Simplified stand-in geometry, replaced section by section as the real CAD is finished' },
      all ? 'Placeholder design · real CAD in progress' : `${ph} placeholder section${ph > 1 ? 's' : ''}`));
  }
}

function renderLegend() {
  const el = $('#legend');
  el.innerHTML = '';
  let entries = [];
  if (state.colourMode === 'software') {
    const seen = [...new Set(state.parts.map((p) => p.software))];
    entries = seen.map((s) => [s, SOFTWARE_COLOURS[s] || SOFTWARE_COLOURS.Other]);
  } else if (state.colourMode === 'section') {
    entries = state.config.models.map((m, i) => [m.section, sectionColour(i)]);
  }
  el.hidden = !entries.length;
  for (const [name, colour] of entries) {
    el.append(h('span', { class: 'lg' }, h('i', { style: `background:${colour}` }), name));
  }
}

// ------------------------------------------------------------------ panels
function initTabs() {
  $('#tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]');
    if (b) showTab(b.dataset.tab);
  });
}

function showTab(tab) {
  state.tab = tab;
  for (const b of document.querySelectorAll('#tabs [data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  for (const p of document.querySelectorAll('.pane')) p.hidden = p.dataset.pane !== tab;
  renderPane(tab);
}

export function renderAll() {
  renderPane(state.tab);
}

function renderPane(tab) {
  if (tab === 'parts') renderParts();
  else if (tab === 'details') renderDetails();
  else if (tab === 'rocket') renderRocket();
  else if (tab === 'editor' && editor) editor.renderPanel($('#paneEditor'));
}

function chip(software) {
  return h('span', { class: 'sw-chip', style: `--c:${SOFTWARE_COLOURS[software] || SOFTWARE_COLOURS.Other}` }, software);
}

function renderParts() {
  const pane = $('#paneParts');
  pane.innerHTML = '';
  const R = state.rocket;
  if (!state.parts.length) {
    pane.append(h('p', { class: 'empty' }, EDIT ? 'No parts yet. Drop CAD files anywhere on the page, or use the Editor tab.' : 'No parts to show yet.'));
    return;
  }
  pane.append(h('div', { class: 'summary' },
    h('span', {}, h('b', {}, String(state.items.length)), ' items'),
    h('span', {}, h('b', {}, String(state.parts.length)), ' parts'),
    h('span', {}, h('b', {}, R.totalMass ? `${fmt(R.totalMass)} g` : '–'), R.weighed < state.parts.length && R.totalMass ? ` (${R.weighed}/${state.parts.length} weighed)` : ' total'),
  ));
  const table = h('table', { class: 'bom' },
    h('thead', {}, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Part'), h('th', { class: 'r' }, 'Qty'), h('th', { class: 'r' }, 'Mass'), h('th', {}))));
  const tbody = h('tbody');
  state.config.models.forEach((m, mi) => {
    const items = state.items.filter((it) => it.modelIndex === mi);
    if (!items.length) return;
    tbody.append(h('tr', { class: 'section-row' }, h('td', { colspan: 5 },
      h('span', { class: 'sec-name' }, m.section), chip(m.software),
      m.placeholder ? h('span', { class: 'ph-badge' }, 'placeholder') : null)));
    for (const it of items) {
      const allHidden = it.parts.every((p) => p.hidden);
      const selected = viewer.selected && viewer.selected.item === it;
      const row = h('tr', { class: `item-row${selected ? ' selected' : ''}${allHidden ? ' is-hidden' : ''}`, 'data-key': it.key },
        h('td', {}, h('span', { class: 'num-badge' }, String(it.number))),
        h('td', {}, h('div', { class: 'pname' }, it.label), it.material ? h('div', { class: 'pmat' }, it.material) : null),
        h('td', { class: 'r mono' }, String(it.qty)),
        h('td', { class: 'r mono' }, it.massTotal != null ? `${fmt(it.massTotal, it.massTotal < 10 ? 1 : 0)} g` : '–'),
        h('td', { class: 'r' }, h('button', {
          class: 'eye', type: 'button', title: allHidden ? 'Show' : 'Hide', 'aria-label': allHidden ? 'Show part' : 'Hide part',
          onclick: (e) => {
            e.stopPropagation();
            for (const p of it.parts) { p.userHidden = !allHidden; p.hidden = !allHidden; viewer.setHidden(p.id, p.hidden); }
            renderParts();
          },
        }, eyeIcon(!allHidden))),
      );
      row.addEventListener('click', () => {
        const cur = viewer.selected;
        let next = it.parts[0];
        if (cur && cur.item === it) next = it.parts[(it.parts.indexOf(cur) + 1) % it.parts.length];
        if (next.hidden) { next.userHidden = false; next.hidden = false; viewer.setHidden(next.id, false); }
        viewer.select(next.id);
      });
      row.addEventListener('dblclick', () => viewer.focus(it.parts[0].id));
      row.addEventListener('pointerenter', () => viewer._hoverPart(it.parts[0]));
      row.addEventListener('pointerleave', () => viewer._hoverPart(null));
      tbody.append(row);
    }
  });
  table.append(tbody);
  pane.append(table);
  if (state.parts.some((p) => p.hidden)) {
    pane.append(h('button', { class: 'btn small', type: 'button', onclick: () => {
      for (const p of state.parts) { p.userHidden = false; p.hidden = false; viewer.setHidden(p.id, false); }
      renderParts();
    } }, 'Show all parts'));
  }
  pane.append(h('p', { class: 'hint' }, 'Click a row or a part in 3D to see its details. Double-click to zoom to it.'));
}

function eyeIcon(open) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.innerHTML = open
    ? '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
    : '<path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4M6.6 6.6A17.4 17.4 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/>';
  return s;
}

function renderDetails() {
  const pane = $('#paneDetails');
  pane.innerHTML = '';
  const p = viewer.selected;
  if (!p) {
    pane.append(h('div', { class: 'empty' },
      h('p', {}, 'Click any part in the 3D view, a numbered balloon, or a row in the parts list.'),
      h('p', { class: 'hint' }, 'Tip: explode the rocket first to reach the parts inside.')));
    return;
  }
  const it = p.item;
  const m = p.meta;
  pane.append(h('div', { class: 'detail-head' },
    h('span', { class: 'num-badge big' }, String(it.number)),
    h('div', {}, h('h2', {}, p.label), h('div', { class: 'sub' }, chip(p.software), h('span', {}, p.section),
      p.isPlaceholder ? h('span', { class: 'ph-badge' }, 'placeholder') : null))));
  if (m.description) pane.append(h('p', { class: 'desc' }, m.description));

  const a = p.a;
  const facts = [
    ['Material', m.material || '–'],
    ['Mass', Number.isFinite(m.mass_g) ? `${fmt(m.mass_g, m.mass_g < 10 ? 1 : 0)} g${it.qty > 1 ? ' each' : ''}` : 'not weighed yet'],
    ['Quantity', it.qty > 1 ? `${it.qty} (this is #${p.instance})` : '1'],
    ['Position', `${fmt(a.front)} – ${fmt(a.aft)} mm from nose tip`],
    ['Length', `${fmt(a.length, 1)} mm`],
    ['Max diameter', `${fmt(a.radialMax * 2, 1)} mm`],
    ['Centroid', `${fmt(a.centroid.x)} mm from nose tip`],
    ['Source', `${modelTitle(p.model)}${p.name !== p.label ? ` · "${p.name}"` : ''}`],
  ];
  pane.append(h('dl', { class: 'facts' }, ...facts.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));

  const iso = viewer.isolated === p;
  pane.append(h('div', { class: 'actions' },
    h('button', { class: 'btn', type: 'button', onclick: () => viewer.focus(p.id) }, 'Zoom to part'),
    h('button', { class: 'btn', type: 'button', onclick: () => { viewer.isolate(iso ? null : p.id); renderDetails(); } }, iso ? 'Show everything' : 'Isolate'),
    h('button', { class: 'btn', type: 'button', onclick: () => { p.userHidden = true; p.hidden = true; viewer.setHidden(p.id, true); renderAll(); } }, 'Hide'),
    m.link ? h('a', { class: 'btn', href: m.link, target: '_blank', rel: 'noopener' }, 'More ↗') : null,
  ));
  if (EDIT && editor) editor.renderPartForm(pane, p);
}

function renderRocket() {
  const pane = $('#paneRocket');
  pane.innerHTML = '';
  const R = state.rocket;
  const cfg = state.config;
  const stat = (k, v, sub) => h('div', { class: 'stat' }, h('span', { class: 'k' }, k), h('span', { class: 'v' }, v), sub ? h('span', { class: 's' }, sub) : null);
  pane.append(h('div', { class: 'stats' },
    stat('Length', `${fmt(R.length)} mm`),
    stat('Diameter', `${fmt(R.diameter, 1)} mm`, R.diameterSource === 'measured' ? 'measured from CAD' : 'entered'),
    stat('Fineness', R.diameter ? `${fmt(R.length / R.diameter, 1)} : 1` : '–', 'length / diameter'),
    stat('Mass', R.totalMass ? `${fmt(R.totalMass)} g` : '–', R.weighed < R.partCount ? `${R.weighed} of ${R.partCount} parts weighed` : 'all parts weighed'),
    stat('Parts', `${state.items.length} / ${R.partCount}`, 'items / pieces'),
    stat('Sections', String(cfg.models.length), `${cfg.rocket.layout === 'assembly' ? 'shared origin' : 'stacked'} layout`),
  ));

  // Stability
  const st = h('div', { class: `stability ${R.status}` });
  st.append(h('h3', {}, 'Stability'));
  st.append(h('div', { class: 'stab-row' },
    h('div', {}, h('span', { class: 'k' }, 'CG'), h('span', { class: 'v mono' }, Number.isFinite(R.cg) ? `${fmt(R.cg)} mm` : '–'),
      h('span', { class: 's' }, R.cgSource === 'entered' ? 'entered' : 'from part masses')),
    h('div', {}, h('span', { class: 'k' }, 'CP'), h('span', { class: 'v mono' }, Number.isFinite(R.cp) ? `${fmt(R.cp)} mm` : '–'),
      h('span', { class: 's' }, cfg.stability.source || 'not entered')),
    h('div', {}, h('span', { class: 'k' }, 'Margin'), h('span', { class: 'v mono' }, R.margin != null ? `${fmt(R.margin, 2)} cal` : '–'),
      h('span', { class: 's' }, statusText(R.status))),
  ));
  if (R.margin != null) {
    const max = 4;
    const pos = clamp(R.margin / max, 0, 1) * 100;
    st.append(h('div', { class: 'gauge', title: 'Target: 1–2 calibers' },
      h('div', { class: 'band', style: `left:${(1 / max) * 100}%;width:${(1 / max) * 100}%` }),
      h('div', { class: 'needle', style: `left:${pos}%` }),
      h('div', { class: 'ticks' }, ...[0, 1, 2, 3, 4].map((t) => h('span', { style: `left:${(t / max) * 100}%` }, String(t))))));
  } else {
    st.append(h('p', { class: 'hint' }, Number.isFinite(R.cp)
      ? 'Add part masses to compute the CG.'
      : 'Enter the CP from OpenRocket (Editor → Rocket & stability) to show the stability margin.'));
  }
  pane.append(st);

  // Sections
  pane.append(h('h3', {}, 'Sections'));
  const list = h('ul', { class: 'models' });
  cfg.models.forEach((m, i) => {
    const s = state.modelStatus[i] || {};
    const info = state.layout && state.layout.modelInfo[i];
    list.append(h('li', {},
      h('i', { class: 'swatch', style: `background:${sectionColour(i)}` }),
      h('div', {},
        h('div', { class: 'mname' }, m.section, ' ', chip(m.software), m.placeholder ? h('span', { class: 'ph-badge' }, 'placeholder') : null),
        h('div', { class: 'msub' }, s.ok === false
          ? h('span', { class: 'err' }, s.error)
          : `${modelTitle(m)}${s.parts ? ` · ${s.parts} parts` : ''}${info ? ` · ${fmt(info.length)} mm` : ''}`))));
  });
  pane.append(list);

  if (cfg.extra_masses.length) {
    pane.append(h('h3', {}, 'Other masses (not modelled)'));
    pane.append(h('ul', { class: 'extras' }, ...cfg.extra_masses.map((e) => h('li', {},
      h('span', {}, e.name), h('span', { class: 'mono' }, `${fmt(e.mass_g)} g${Number.isFinite(e.station_mm) ? ` @ ${fmt(e.station_mm)} mm` : ''}`)))));
  }
  pane.append(h('p', { class: 'hint' }, 'All stations are measured in millimetres from the nose tip.'));
}

function statusText(s) {
  return {
    good: 'within the 1–2 cal target', low: 'below target — add nose weight or bigger fins', unsafe: 'unstable — do not fly',
    high: 'above target — may weathercock', 'very-high': 'very overstable', unknown: '',
  }[s] || '';
}

// ------------------------------------------------------------------ toolbar
function initToolbar() {
  const sel = $('#colourMode');
  for (const [k, v] of Object.entries(COLOUR_MODES)) sel.append(h('option', { value: k }, v));
  sel.value = state.colourMode;
  sel.addEventListener('change', () => setColourMode(sel.value));

  const slider = $('#explode');
  slider.addEventListener('input', () => { if (viewer.assembling) stopAssembly(); viewer.setExplode(slider.value / 100); });

  const toggles = [
    ['labelsBtn', 'labels', (v) => viewer.setLabels(v)],
    ['cutBtn', 'cutaway', (v) => viewer.setCutaway(v)],
    ['markersBtn', 'markers', (v) => viewer.setMarkersVisible(v)],
    ['rulerBtn', 'ruler', (v) => viewer.setRuler(v)],
    ['gridBtn', 'grid', (v) => viewer.setGrid(v)],
    ['xrayBtn', 'xray', (v) => viewer.setXray(v)],
    ['spinBtn', 'spin', (v) => viewer.setAutoSpin(v)],
  ];
  const v = state.config.viewer;
  const initial = { labels: v.labels, cutaway: false, markers: v.markers, ruler: v.ruler, grid: v.grid, xray: false, spin: v.turntable !== false };
  viewer.setLabelStyle(v.label_style);
  for (const [id, key, fn] of toggles) {
    const b = $('#' + id);
    const set = (on) => { b.setAttribute('aria-pressed', String(on)); fn(on); };
    set(!!initial[key]);
    b.addEventListener('click', () => set(b.getAttribute('aria-pressed') !== 'true'));
  }

  $('#assembleBtn').addEventListener('click', () => (viewer.assembling ? stopAssembly() : playAssembly()));
  $('#launchBtn').addEventListener('click', () => (viewer.flying ? viewer.stopFlight() : launch()));
  const pop = $('#layersPop'), lb = $('#layersBtn');
  $('#viewport').appendChild(pop); // outside the scrolling toolbar so it isn't clipped
  const closePop = () => { pop.hidden = true; lb.setAttribute('aria-expanded', 'false'); };
  lb.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = pop.hidden;
    pop.hidden = !open; lb.setAttribute('aria-expanded', String(open));
    if (open) {
      const r = lb.getBoundingClientRect(), vr = $('#viewport').getBoundingClientRect();
      pop.style.left = Math.max(8, Math.min(r.left - vr.left, vr.width - 230)) + 'px';
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#layersMenu, #layersPop')) closePop(); });
  $('#toolbar').addEventListener('scroll', closePop, { passive: true });
  $('#fitBtn').addEventListener('click', () => viewer.fitView(true));
  $('#viewSelect').addEventListener('change', (e) => viewer.viewFrom(e.target.value));
  $('#shotBtn').addEventListener('click', screenshot);
  $('#panelBtn').addEventListener('click', () => {
    app.classList.toggle('panel-collapsed');
    setTimeout(() => viewer._resize(), 260);
  });
  $('#themeBtn').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) { /* storage blocked */ }
    viewer.setTheme(next === 'dark');
  });

  viewer.on('select', () => {
    if (viewer.selected && state.tab !== 'editor' && state.tab !== 'details') showTab('details');
    else renderAll();
  });
  viewer.on('balloon', (it) => viewer.select(it.partIds[0]));
  viewer.on('hover', (p) => showTooltip(p));
  $('#viewport').addEventListener('pointermove', (e) => moveTooltip(e.clientX, e.clientY));
}

function syncExplodeSlider() { $('#explode').value = Math.round(viewer.explodeTarget * 100); }

// ------------------------------------------------------------------ launch preview
function motorFromConfig() {
  const f = state.config.flight || {};
  if (Array.isArray(f.curve) && f.curve.length > 1) {
    return { name: f.motor_name || 'Custom motor', propellant_g: Number(f.propellant_g) || 0, curve: f.curve };
  }
  return GENERIC_G;
}

function launch() {
  if (viewer.assembling) stopAssembly();
  const R = state.rocket;
  const motor = motorFromConfig();
  const cd = Number((state.config.flight || {}).cd) || 0.55;
  const sim = simulateFlight({ mass_g: R.totalMass || 600, diameter_mm: R.diameter || 54, motor, cd });
  if (!sim.valid) { toast('This rocket is too heavy for the motor to lift off.', 'warn'); return; }
  const fh = $('#flightHud');
  const generic = motor === GENERIC_G;
  $('#fhNote').textContent = generic
    ? `Illustrative only: ${fmt(R.totalMass || 600)} g lift-off mass and a generic G-class thrust curve (motor not chosen yet).`
    : `${motor.name} · ${fmt(R.totalMass || 600)} g lift-off mass · drag coefficient ${cd}. Simple 1D model.`;
  $('#fhApo').textContent = `${fmt(sim.apogee)} m`;
  $('#fhBar').style.height = '0%';
  const ok = viewer.playFlight(sim, {
    onEvent: (name, data) => {
      if (name === 'prep') showCaption('Launch preview', 'Raising the rocket onto the rail');
      else if (name === 'count') countdown(`T−${data}`);
      else if (name === 'ignition') { countdown('Ignition', true); $('#caption').hidden = true; }
      else if (name === 'burnout') flash('Motor burnout');
      else if (name === 'apogee') { countdown(`Apogee ${fmt(data.apogee)} m`, true, true); }
    },
    onUpdate: (st) => {
      $('#fhT').textContent = fmt(st.t, 2);
      $('#fhH').textContent = fmt(st.h);
      $('#fhV').textContent = fmt(Math.max(0, st.v));
      $('#fhA').textContent = fmt(st.a / 9.80665 + 1, 1); // what an on-board accelerometer would read
      $('#fhP').textContent = { boost: 'Boost', coast: 'Coast', apogee: 'Apogee' }[st.phase];
      $('#fhBar').style.height = `${Math.min(100, (st.h / sim.apogee) * 100)}%`;
    },
    onDone: () => {
      app.classList.remove('flying');
      fh.classList.remove('on');
      setTimeout(() => { if (!viewer.flying) fh.hidden = true; }, 500);
      $('#countdown').className = 'countdown';
      $('#caption').hidden = true;
      setLaunchBtn(false);
    },
  });
  if (!ok) return;
  app.classList.add('flying');
  $('#explode').value = 0;
  fh.hidden = false;
  requestAnimationFrame(() => fh.classList.add('on'));
  ['fhT', 'fhH', 'fhV', 'fhA'].forEach((id) => { $('#' + id).textContent = '0'; });
  $('#fhP').textContent = 'Pad';
  setLaunchBtn(true);
}

function setLaunchBtn(flying) {
  const b = $('#launchBtn');
  b.classList.toggle('abort', flying);
  b.querySelector('span').textContent = flying ? 'Abort' : 'Launch';
}

let countTimer = null;
function countdown(text, big = false, hold = false) {
  const el = $('#countdown');
  el.textContent = text;
  el.className = 'countdown';
  void el.offsetWidth; // restart the CSS animation
  el.className = `countdown on${big ? ' big' : ''}${hold ? ' hold' : ''}`;
  clearTimeout(countTimer);
  countTimer = setTimeout(() => { el.className = 'countdown'; }, hold ? 2600 : 900);
}

function flash(text) {
  showCaption('Event', text);
  setTimeout(() => { if (viewer.flying) $('#caption').hidden = true; }, 1600);
}

function playAssembly() {
  const order = assemblyOrder(state.parts.filter((p) => !p.hidden).map((p) => ({
    id: p.id, order: p.meta.order, modelIndex: p.modelIndex, radialMax: p.a.radialMax, centreX: p.a.centre.x,
  })));
  const btn = $('#assembleBtn');
  btn.classList.add('playing');
  btn.querySelector('span').textContent = 'Stop';
  viewer.isolate(null);
  viewer.playAssembly(order, {
    onStep: (i, n, p) => showCaption(`Step ${i + 1} of ${n}`, p.label),
    onDone: () => { stopAssembly(); },
  });
  $('#explode').value = 0;
}

function stopAssembly() {
  viewer.stopAssembly();
  const btn = $('#assembleBtn');
  btn.classList.remove('playing');
  btn.querySelector('span').textContent = 'Assemble';
  setTimeout(() => { $('#caption').hidden = true; }, 900);
}

function showCaption(step, text) {
  const c = $('#caption');
  c.innerHTML = '';
  c.append(h('span', { class: 'step' }, step), h('span', {}, text));
  c.hidden = false;
}

function screenshot() {
  const url = viewer.screenshot();
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug(state.config.rocket.title)}.png`;
  a.click();
}

function showTooltip(p) {
  const t = $('#tooltip');
  if (!p) { t.hidden = true; return; }
  t.innerHTML = '';
  t.append(h('b', {}, `${p.item ? p.item.number + '  ' : ''}${p.label}`));
  const bits = [p.meta.material, Number.isFinite(p.meta.mass_g) ? `${fmt(p.meta.mass_g, p.meta.mass_g < 10 ? 1 : 0)} g` : null].filter(Boolean);
  if (bits.length) t.append(h('span', {}, bits.join(' · ')));
  t.hidden = false;
  if (viewer.lastClient) moveTooltip(viewer.lastClient.x, viewer.lastClient.y);
}

function moveTooltip(x, y) {
  const t = $('#tooltip');
  if (t.hidden) return;
  const r = $('#viewport').getBoundingClientRect();
  const w = t.offsetWidth, hgt = t.offsetHeight;
  let left = x - r.left + 14, top = y - r.top + 16;
  if (left + w > r.width - 8) left = x - r.left - w - 14;
  if (top + hgt > r.height - 8) top = y - r.top - hgt - 12;
  t.style.transform = `translate(${left}px, ${top}px)`;
}

function initKeys() {
  window.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const click = (id) => $('#' + id).click();
    if (viewer.flying && k !== ' ' && k !== 'escape') return;
    if (k === 'e') { viewer.setExplode(viewer.explodeTarget > 0.5 ? 0 : 1); syncExplodeSlider(); }
    else if (k === 'l') click('labelsBtn');
    else if (k === 'c') click('cutBtn');
    else if (k === 'm') click('markersBtn');
    else if (k === 'r') click('rulerBtn');
    else if (k === 'g') click('gridBtn');
    else if (k === 'f') viewer.fitView(true);
    else if (k === 'a') click('assembleBtn');
    else if (k === 'x') click('xrayBtn');
    else if (k === 't') click('spinBtn');
    else if (k === ' ') click('launchBtn');
    else if (k === 'escape') { if (viewer.flying) viewer.stopFlight(); else { viewer.isolate(null); viewer.select(null); } }
    else return;
    e.preventDefault();
  });
}

function deepLink() {
  const want = (qs.get('part') || '').toLowerCase();
  if (!want) return;
  const p = state.parts.find((x) => x.label.toLowerCase() === want || x.name.toLowerCase() === want)
    || state.parts.find((x) => x.label.toLowerCase().includes(want));
  if (p) setTimeout(() => viewer.select(p.id, { focus: true }), 300);
}

// ------------------------------------------------------------------ loading, toasts, drop
function showLoading(text) {
  const l = $('#loading');
  if (!text) { l.hidden = true; return; }
  l.classList.remove('error');
  $('#loadingText').textContent = text;
  l.hidden = false;
}
function hideLoading() { $('#loading').hidden = true; }

function showEmpty() {
  if (!EDIT) fatal('This rocket has no models yet.');
}

export function toast(msg, kind = 'info', ms = 5000) {
  const t = h('div', { class: `toast ${kind}`, role: kind === 'error' ? 'alert' : 'status' }, msg);
  t.addEventListener('click', () => t.remove());
  $('#toasts').append(t);
  setTimeout(() => t.classList.add('out'), ms);
  setTimeout(() => t.remove(), ms + 400);
}

function setupDropzone() {
  const dz = $('#dropzone');
  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; depth++; dz.hidden = false; e.preventDefault(); });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) dz.hidden = true; });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    depth = 0;
    dz.hidden = true;
    editor.addFiles([...e.dataTransfer.files]);
    showTab('editor');
  });
}

// The portfolio page tells an embedded viewer when its theme changes.
window.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.type !== 'theme' || (d.theme !== 'light' && d.theme !== 'dark')) return;
  if (document.documentElement.dataset.theme === d.theme) return;
  document.documentElement.dataset.theme = d.theme;
  viewer.setTheme(d.theme === 'dark');
});

window.addEventListener('beforeunload', (e) => {
  if (EDIT && editor && editor.hasUnexported()) { e.preventDefault(); e.returnValue = ''; }
});

export { showTab };
boot().catch((e) => { console.error(e); fatal(`Something went wrong starting the viewer: ${escapeHtml(e.message)}`); });
