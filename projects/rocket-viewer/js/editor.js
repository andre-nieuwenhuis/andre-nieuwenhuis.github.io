// Editor mode (open the page with ?edit). Lets you drop CAD files in, arrange sections,
// describe every part, then download a new rocket.json. Nothing is uploaded anywhere.
import { h } from './ui/dom.js';
import {
  SOFTWARE_OPTIONS, UNIT_OPTIONS, AXIS_OPTIONS, COLOUR_MODES, LABEL_STYLES,
  modelTitle, fileBase, fileExt, upsertPartRule, serialiseConfig, normaliseConfig, normaliseModel,
} from './core/config.js';
import { SUPPORTED_EXT, NATIVE_CAD_EXT } from './core/loaders.js';
import { PLACEHOLDER_DEFAULTS } from './core/placeholder.js';
import { baseName, fmt } from './core/math.js';
import { MATERIAL_SUGGESTIONS } from './core/appearance.js';
import { parseEng, totalImpulse } from './core/flight.js';

const PLACEHOLDER_PARAMS = {
  forward: ['body_od_mm', 'body_id_mm', 'nose_length_mm', 'nose_shoulder_mm', 'avbay_band_mm', 'avbay_spigot_mm'],
  recovery: ['body_od_mm', 'body_id_mm', 'recovery_length_mm'],
  aft: ['body_od_mm', 'body_id_mm', 'aft_length_mm', 'motor_tube_od_mm', 'motor_tube_id_mm', 'motor_tube_length_mm', 'motor_length_mm',
    'fin_count', 'fin_root_mm', 'fin_tip_mm', 'fin_span_mm', 'fin_sweep_mm', 'fin_thickness_mm'],
};

const numOrNull = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', { class: 'ed-note' }, hint) : null);
}

function select(options, value, onChange) {
  const s = h('select', { onchange: (e) => onChange(e.target.value) });
  for (const o of options) {
    const [v, label] = Array.isArray(o) ? o : [o, o];
    s.append(h('option', { value: v }, label));
  }
  s.value = value;
  return s;
}

export function createEditor(ctx) {
  const { state, toast } = ctx;
  const draftKey = `rocket-viewer-draft:${state.configUrl}`;
  let lastExported = serialiseConfig(state.config);
  let draft = null;
  let scopeAll = true;

  // ---------------------------------------------------------- change handling
  function saveDraft() {
    try { localStorage.setItem(draftKey, JSON.stringify({ savedAt: Date.now(), json: serialiseConfig(state.config) })); } catch (e) { /* storage full or blocked */ }
  }

  async function changed({ rebuild = false, refit = false, meta = false, header = false, render = true } = {}) {
    saveDraft();
    if (header) ctx.applyHeader();
    if (rebuild) await ctx.rebuild({ fit: refit });
    else if (meta) ctx.refresh({ render });
    else if (render) ctx.renderAll();
  }

  function checkDraft() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(draftKey) || 'null'); } catch (e) { saved = null; }
    if (saved && saved.json && saved.json !== serialiseConfig(state.config)) {
      draft = saved;
      toast('You have unsaved editor changes from last time — restore them from the Editor tab.', 'warn', 8000);
    }
  }

  function restoreDraft() {
    try {
      const { config, warnings } = normaliseConfig(JSON.parse(draft.json));
      state.config = config;
      warnings.forEach((w) => toast(w, 'warn'));
      draft = null;
      ctx.applyHeader();
      ctx.setColourMode(config.viewer.colour_mode);
      const missing = config.models.filter((m) => m.file && !state.droppedFiles.has(fileBase(m.file).toLowerCase()));
      ctx.rebuild({ fit: true });
      if (missing.length) toast('Files you dropped last time need dropping in again if they are not on the site yet.', 'info', 8000);
    } catch (e) {
      toast(`Couldn't restore the draft: ${e.message}`, 'error');
    }
  }

  function discardDraft() {
    try { localStorage.removeItem(draftKey); } catch (e) { /* ignore */ }
    draft = null;
    ctx.renderAll();
  }

  // ---------------------------------------------------------- files
  function guessSoftware(name) {
    if (/solid|sldw|(^|[^a-z])sw([^a-z]|$)/i.test(name)) return 'SolidWorks';
    if (/fusion|f360/i.test(name)) return 'Fusion 360';
    return 'Other';
  }
  function guessSection(name) {
    const n = name.replace(/\.[^.]+$/, '');
    if (/nose|forward|fwd|avionic|av-?bay|payload/i.test(n)) return 'Forward section';
    if (/aft|fin|motor|tail|booster/i.test(n)) return 'Aft section';
    if (/recover|chute|middle|mid/i.test(n)) return 'Recovery bay';
    return n;
  }

  async function addFiles(files) {
    const added = [], native = [], unsupported = [];
    for (const f of files) {
      const ext = fileExt(f.name);
      if (NATIVE_CAD_EXT[ext]) native.push(`${f.name} (${NATIVE_CAD_EXT[ext]})`);
      else if (!SUPPORTED_EXT.includes(ext)) unsupported.push(f.name);
      else added.push(f);
    }
    if (native.length) {
      toast(`${native.join(', ')}: browsers can't open native CAD files. Export a STEP instead — SolidWorks: File → Save As → STEP AP214. Fusion 360: File → Export → STEP. Then drop the .step file here.`, 'warn', 14000);
    }
    if (unsupported.length) toast(`Skipped ${unsupported.join(', ')} — use STEP, STL, OBJ, GLB, 3MF, IGES or FBX.`, 'warn', 9000);
    if (!added.length) return;
    ctx.addDroppedFiles(added);
    let created = 0, replaced = 0;
    for (const f of added) {
      const existing = state.config.models.find((m) => !m.placeholder && fileBase(m.file).toLowerCase() === f.name.toLowerCase());
      if (existing) { replaced++; continue; }
      const warnings = [];
      const m = normaliseModel({ file: `models/${f.name}`, software: guessSoftware(f.name), section: guessSection(f.name) }, state.config.models.length, warnings);
      state.config.models.push(m);
      created++;
    }
    await changed({ rebuild: true, refit: true });
    const bits = [];
    if (created) bits.push(`added ${created} section${created > 1 ? 's' : ''}`);
    if (replaced) bits.push(`updated ${replaced} existing`);
    toast(`${bits.join(', ')}. Check each one's software, section name and position in the Editor tab.`, 'ok', 7000);
  }

  function pickFiles() {
    const input = h('input', { type: 'file', multiple: true, accept: SUPPORTED_EXT.map((e) => '.' + e).join(',') });
    input.addEventListener('change', () => addFiles([...input.files]));
    input.click();
  }

  // ---------------------------------------------------------- panel
  function renderPanel(el) {
    el.innerHTML = '';
    if (draft) {
      el.append(h('div', { class: 'draft-banner' },
        h('b', {}, 'Unsaved changes found'), ` from ${new Date(draft.savedAt).toLocaleString()}.`,
        h('div', { class: 'actions' },
          h('button', { class: 'btn primary', type: 'button', onclick: restoreDraft }, 'Restore'),
          h('button', { class: 'btn', type: 'button', onclick: discardDraft }, 'Discard'))));
    }
    el.append(sectionChecklist(), sectionAdd(), sectionModels(), sectionParts(), sectionRocket(), sectionExtras(), sectionViewer(), sectionSave());
  }

  // ---------------------------------------------------------- checklist
  function sectionChecklist() {
    const cfg = state.config;
    const rows = partRows();
    const real = cfg.models.filter((m) => !m.placeholder).length;
    const weighed = rows.filter((r) => Number.isFinite(r.sample.meta.mass_g)).length;
    const withMat = rows.filter((r) => r.sample.meta.material).length;
    const withDesc = rows.filter((r) => r.sample.meta.description).length;
    const unsaved = serialiseConfig(cfg) !== lastExported;
    const items = [
      [real === cfg.models.length && real > 0, 'Real CAD for every section', `${real} of ${cfg.models.length}`, 'ed-models'],
      [rows.length > 0 && weighed === rows.length, 'Every part has a mass', `${weighed} of ${rows.length}`, 'ed-parts'],
      [rows.length > 0 && withMat === rows.length, 'Every part has a material', `${withMat} of ${rows.length}`, 'ed-parts'],
      [rows.length > 0 && withDesc === rows.length, 'Every part has a description', `${withDesc} of ${rows.length}`, 'ed-parts'],
      [Number.isFinite(cfg.stability.cp_mm) && !/placeholder/i.test(cfg.stability.source || ''), 'CP entered from OpenRocket', Number.isFinite(cfg.stability.cp_mm) ? `${fmt(cfg.stability.cp_mm)} mm` : 'missing', 'ed-rocket'],
      [!unsaved, 'Downloaded rocket.json', unsaved ? 'changes not saved' : 'saved', 'ed-save'],
    ];
    const doneCount = items.filter((i) => i[0]).length;
    return h('div', { class: 'ed-section checklist' },
      h('h3', {}, `Setup checklist · ${doneCount}/${items.length}`),
      h('ul', {}, ...items.map(([ok, label, detail, target]) => h('li', { class: ok ? 'ok' : '' },
        h('button', { type: 'button', onclick: () => { const t = document.getElementById(target); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
          h('i', {}, ok ? '✓' : ''), h('span', {}, label), h('small', {}, detail))))));
  }

  // ---------------------------------------------------------- parts table
  /** One row per part type (all instances of e.g. "Fin" in a section share a row). */
  function partRows() {
    const map = new Map();
    for (const p of state.parts) {
      const base = baseName(p.name);
      const key = `${p.modelIndex}|${base.toLowerCase()}`;
      let r = map.get(key);
      if (!r) { r = { key, base, model: p.model, modelIndex: p.modelIndex, parts: [], sample: p }; map.set(key, r); }
      r.parts.push(p);
    }
    return [...map.values()].sort((a, b) => a.modelIndex - b.modelIndex || a.sample.a.front - b.sample.a.front);
  }

  function setRow(r, changes) {
    upsertPartRule(state.config, { partName: r.sample.name, model: r.model, allInstances: true }, changes);
  }

  function sectionParts() {
    const rows = partRows();
    const wrap = h('div', { class: 'ed-section', id: 'ed-parts' }, h('h3', {}, '3 · Parts & numbers'),
      h('p', { class: 'ed-note' }, 'Every part in one table. Type a name, material and mass (grams, for one of them). The 3D view, total mass and CG update as you type. For descriptions, click the part in 3D.'));
    if (!rows.length) { wrap.append(h('p', { class: 'ed-note' }, 'Parts appear here once a section has loaded.')); return wrap; }
    const listId = 'material-suggestions';
    ensureMaterialList(listId);
    const apply = debounce(() => changed({ meta: true, render: false }), 300);
    let lastModel = -1;
    const table = h('div', { class: 'ptable' },
      h('div', { class: 'prow phead' }, h('span', {}, 'Part'), h('span', {}, 'Material'), h('span', {}, 'Mass g')));
    for (const r of rows) {
      if (r.modelIndex !== lastModel) {
        lastModel = r.modelIndex;
        table.append(h('div', { class: 'psect' }, state.config.models[r.modelIndex].section));
      }
      const m = r.sample.meta;
      const nameIn = h('input', { type: 'text', value: m.label || '', placeholder: r.base, title: `CAD name: ${r.base}`,
        oninput: (e) => { setRow(r, { label: e.target.value.trim() }); apply(); } });
      const matIn = h('input', { type: 'text', value: m.material || '', list: listId, placeholder: 'material',
        oninput: (e) => { setRow(r, { material: e.target.value.trim() }); apply(); } });
      const massIn = h('input', { type: 'number', step: 0.1, min: 0, value: m.mass_g ?? '', placeholder: '–',
        oninput: (e) => { setRow(r, { mass_g: numOrNull(e.target.value) }); apply(); } });
      const row = h('div', { class: 'prow' },
        h('div', { class: 'pcell' }, nameIn, r.parts.length > 1 ? h('em', { title: 'number of identical parts' }, `×${r.parts.length}`) : null),
        matIn, massIn);
      row.addEventListener('focusin', () => ctx.selectPart(r.sample.id, { emit: false }));
      table.append(row);
    }
    wrap.append(table);
    wrap.append(h('div', { class: 'actions' },
      h('button', { class: 'btn small', type: 'button', onclick: () => exportCsv(rows) }, 'Download as spreadsheet (.csv)'),
      h('button', { class: 'btn small', type: 'button', onclick: importCsv }, 'Import filled-in spreadsheet')));
    wrap.append(h('p', { class: 'ed-note' }, 'Prefer Excel or Google Sheets? Download the spreadsheet, fill in the columns, save it as CSV and import it here. The "section" and "part" columns must stay as they are.'));
    return wrap;
  }

  function ensureMaterialList(id) {
    if (!document.getElementById(id)) document.body.append(h('datalist', { id }, ...MATERIAL_SUGGESTIONS.map((x) => h('option', { value: x }))));
  }

  const CSV_COLS = ['section', 'part', 'qty', 'display_name', 'material', 'mass_g_each', 'description', 'build_order'];

  function csvCell(v) {
    const t = v === null || v === undefined ? '' : String(v);
    return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  }

  function exportCsv(rows) {
    const lines = [CSV_COLS.join(',')];
    for (const r of rows) {
      const m = r.sample.meta;
      lines.push([state.config.models[r.modelIndex].section, r.base, r.parts.length, m.label || '', m.material || '',
        Number.isFinite(m.mass_g) ? m.mass_g : '', m.description || '', Number.isFinite(m.order) ? m.order : ''].map(csvCell).join(','));
    }
    const blob = new Blob(['\ufeff' + lines.join('\r\n') + '\r\n'], { type: 'text/csv' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'rocket-parts.csv' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('rocket-parts.csv downloaded. Fill it in, save as CSV, then import it.', 'ok');
  }

  function parseCsv(text) {
    const rows = []; let row = [], cell = '', q = false;
    text = text.replace(/^\ufeff/, '');
    const delim = (text.split(/\r?\n/)[0].match(/;/g) || []).length > (text.split(/\r?\n/)[0].match(/,/g) || []).length ? ';' : ',';
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (c === '"') q = false;
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => x.trim() !== ''));
  }

  function importCsv() {
    const input = h('input', { type: 'file', accept: '.csv,text/csv' });
    input.addEventListener('change', async () => {
      const file = input.files[0];
      if (!file) return;
      const grid = parseCsv(await file.text());
      if (!grid.length) return toast('That file is empty.', 'error');
      const head = grid[0].map((x) => x.trim().toLowerCase());
      const col = (n) => head.indexOf(n);
      if (col('section') < 0 || col('part') < 0) return toast('The spreadsheet needs "section" and "part" columns. Download a fresh one from the editor.', 'error', 9000);
      const rows = partRows();
      let applied = 0; const missing = [];
      for (const line of grid.slice(1)) {
        const get = (n) => (col(n) >= 0 ? (line[col(n)] ?? '').trim() : undefined);
        const sec = (get('section') || '').toLowerCase(), part = (get('part') || '').toLowerCase();
        const r = rows.find((x) => state.config.models[x.modelIndex].section.toLowerCase() === sec && x.base.toLowerCase() === part);
        if (!r) { missing.push(get('part')); continue; }
        const ch = {};
        if (get('display_name') !== undefined) ch.label = get('display_name');
        if (get('material') !== undefined) ch.material = get('material');
        if (get('mass_g_each') !== undefined) ch.mass_g = numOrNull(get('mass_g_each').replace(',', '.'));
        if (get('description') !== undefined) ch.description = get('description');
        if (get('build_order') !== undefined) ch.order = numOrNull(get('build_order'));
        setRow(r, ch);
        applied++;
      }
      await changed({ meta: true });
      toast(`Imported ${applied} part${applied === 1 ? '' : 's'}.${missing.length ? ` Not found: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}` : ''}`, missing.length ? 'warn' : 'ok', 9000);
    });
    input.click();
  }

  function sectionAdd() {
    return h('div', { class: 'ed-section' },
      h('h3', {}, '1 · Add CAD files'),
      h('div', { class: 'ed-drop' },
        h('p', {}, 'Drop files anywhere on the page, or'),
        h('button', { class: 'btn primary', type: 'button', onclick: pickFiles }, 'Choose files…'),
        h('p', { class: 'ed-note' }, 'STEP is best (keeps part names and the assembly). STL, OBJ, GLB, 3MF, IGES and FBX also work.')),
      h('p', { class: 'ed-note' }, 'Files stay on this computer — nothing is uploaded. When you are happy, download rocket.json (step 7) and put it and these files on the site.'));
  }

  function sectionModels() {
    const cfg = state.config;
    const wrap = h('div', { class: 'ed-section', id: 'ed-models' }, h('h3', {}, '2 · Sections (nose → tail)'));
    wrap.append(h('div', { class: 'field' }, h('span', {}, 'How sections are positioned'),
      select([['stack', 'Stack them nose to tail automatically'], ['assembly', 'Use the coordinates in the files (shared origin)']], cfg.rocket.layout, (v) => {
        cfg.rocket.layout = v;
        changed({ rebuild: true, refit: true });
      }),
      h('small', { class: 'ed-note' }, cfg.rocket.layout === 'stack'
        ? 'Each file is turned to point nose-first and placed after the previous one. Use "gap" for shoulders that slide inside the next tube.'
        : 'Pick this if every file was exported relative to the same datum (e.g. the station system shared by SolidWorks and Fusion).')));
    if (!cfg.models.length) wrap.append(h('p', { class: 'ed-note' }, 'No sections yet — add some CAD files above.'));
    const placeholders = cfg.models.map((m, i) => [m, i]).filter(([m]) => m.placeholder);
    cfg.models.forEach((m, i) => wrap.append(modelCard(m, i, placeholders)));
    return wrap;
  }

  function modelCard(m, i, placeholders) {
    const cfg = state.config;
    const status = state.modelStatus[i] || {};
    const info = state.layout && state.layout.modelInfo[i];
    const ext = m.placeholder ? '' : fileExt(m.file);
    const occ = ['step', 'stp', 'iges', 'igs'].includes(ext);
    const rebuild = () => changed({ rebuild: true });
    const set = (k, v, refit = false) => { m[k] = v; changed({ rebuild: true, refit }); };

    const statusEl = status.ok === false
      ? h('div', { class: 'status bad' }, status.error)
      : h('div', { class: 'status ok' }, `${status.parts || 0} parts${info ? ` · ${fmt(info.length)} mm long · starts at ${fmt(info.start)} mm` : ''}`);

    const card = h('div', { class: 'model-card' },
      h('header', {},
        h('div', {}, h('b', {}, modelTitle(m)), m.placeholder ? h('span', { class: 'ph-badge' }, 'placeholder') : null, statusEl),
        h('div', { class: 'mini-btns' },
          h('button', { type: 'button', title: 'Move towards the nose', disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
          h('button', { type: 'button', title: 'Move towards the tail', disabled: i === cfg.models.length - 1, onclick: () => move(i, 1) }, '↓'),
          h('button', { type: 'button', title: 'Remove this section', onclick: () => remove(i) }, '✕'))));

    if (!m.placeholder && placeholders.length) {
      card.append(field('Replaces placeholder', select([['', '—'], ...placeholders.map(([pm, pi]) => [String(pi), pm.section])], '', (v) => {
        if (v === '') return;
        replacePlaceholder(i, Number(v));
      }), 'Puts this file where the placeholder was and removes the placeholder.'));
    }

    card.append(h('div', { class: 'grid2' },
      field('Software', select(SOFTWARE_OPTIONS, SOFTWARE_OPTIONS.includes(m.software) ? m.software : 'Other', (v) => { m.software = v; changed({ meta: true }); })),
      field('Section name', h('input', { type: 'text', value: m.section, onchange: (e) => { m.section = e.target.value; changed({ meta: true }); } }))));

    const units = select(UNIT_OPTIONS.map((u) => [u, u === 'auto' ? 'auto' : u]), occ || m.placeholder ? 'mm' : m.units, (v) => set('units', v, true));
    if (occ || m.placeholder) units.disabled = true;
    card.append(h('div', { class: 'grid2' },
      field('Units', units, occ ? 'STEP/IGES carry their own units' : m.placeholder ? '' : 'If the length looks wrong, change this'),
      field('Long axis', select(AXIS_OPTIONS.map((a) => [a, a === 'auto' ? 'auto (longest)' : a.toUpperCase()]), m.axis, (v) => set('axis', v, true)))));

    card.append(h('div', { class: 'grid2' },
      h('label', { class: 'field check' }, h('input', { type: 'checkbox', checked: m.flip, onchange: (e) => set('flip', e.target.checked) }), h('span', {}, 'Flip nose ↔ tail')),
      field('Roll about axis (°)', h('input', { type: 'number', step: 15, value: m.roll_deg, onchange: (e) => set('roll_deg', numOrNull(e.target.value) || 0) }))));

    if (cfg.rocket.layout === 'stack') {
      card.append(h('div', { class: 'grid2' },
        i > 0 ? field('Gap after previous (mm)', h('input', { type: 'number', step: 1, value: m.gap_mm, onchange: (e) => set('gap_mm', numOrNull(e.target.value) || 0) }), 'Negative = slides inside it') : h('div'),
        field('Start station (mm)', h('input', { type: 'number', step: 1, placeholder: 'auto', value: m.start_mm ?? '', onchange: (e) => set('start_mm', numOrNull(e.target.value)) }), 'Blank = automatic')));
    }

    const adv = h('details', { class: 'adv' }, h('summary', {}, 'Advanced position'));
    const vecInputs = (key, label, step) => h('div', {},
      h('span', { class: 'row-head' }, label),
      h('div', { class: 'grid3' }, ...[0, 1, 2].map((k) => field('XYZ'[k], h('input', { type: 'number', step, value: m[key][k], onchange: (e) => { m[key][k] = numOrNull(e.target.value) || 0; rebuild(); } })))));
    if (!m.placeholder) adv.append(vecInputs('rotate_deg', 'Rotate the file before anything else (°)', 90));
    adv.append(vecInputs('offset_mm', 'Shift after placing (mm; X = towards tail)', 1));
    card.append(adv);

    if (m.placeholder && PLACEHOLDER_PARAMS[m.placeholder]) {
      const pd = h('details', { class: 'adv' }, h('summary', {}, 'Placeholder dimensions'));
      const grid = h('div', { class: 'grid2' });
      for (const k of PLACEHOLDER_PARAMS[m.placeholder]) {
        const v = m.params && m.params[k] !== undefined ? m.params[k] : PLACEHOLDER_DEFAULTS[k];
        grid.append(field(k.replace(/_mm$/, ' (mm)').replace(/_/g, ' '), h('input', { type: 'number', step: k === 'fin_count' ? 1 : 0.5, value: v, onchange: (e) => {
          m.params = { ...(m.params || {}) };
          const n = numOrNull(e.target.value);
          if (n === null || n === PLACEHOLDER_DEFAULTS[k]) delete m.params[k]; else m.params[k] = n;
          rebuild();
        } })));
      }
      pd.append(grid);
      card.append(pd);
    }
    return card;
  }

  function move(i, d) {
    const arr = state.config.models;
    const j = i + d;
    if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    changed({ rebuild: true, refit: true });
  }

  function remove(i) {
    const m = state.config.models[i];
    if (!confirm(`Remove "${modelTitle(m)}" from the rocket? (The file itself is not deleted.)`)) return;
    state.config.models.splice(i, 1);
    changed({ rebuild: true, refit: true });
  }

  function replacePlaceholder(fileIndex, phIndex) {
    const arr = state.config.models;
    const fileModel = arr[fileIndex];
    const ph = arr[phIndex];
    fileModel.gap_mm = ph.gap_mm;
    fileModel.start_mm = null;
    if (!fileModel.section || fileModel.section === fileBase(fileModel.file).replace(/\.[^.]+$/, '')) fileModel.section = ph.section;
    if (fileModel.software === 'Other' && ph.software) fileModel.software = ph.software;
    arr.splice(fileIndex, 1);
    const at = arr.indexOf(ph);
    arr.splice(at, 1, fileModel);
    changed({ rebuild: true, refit: true });
    toast(`Placeholder replaced. Adjust "gap" if the sections overlap or leave a gap.`, 'ok');
  }

  function sectionRocket() {
    const r = state.config.rocket, s = state.config.stability;
    const R = state.rocket;
    return h('div', { class: 'ed-section', id: 'ed-rocket' },
      h('h3', {}, '4 · Rocket & stability'),
      field('Title', h('input', { type: 'text', value: r.title, onchange: (e) => { r.title = e.target.value; changed({ header: true }); } })),
      field('Subtitle', h('input', { type: 'text', value: r.subtitle, onchange: (e) => { r.subtitle = e.target.value; changed({ header: true }); } })),
      field('Project page link', h('input', { type: 'text', value: r.project_url, placeholder: '../rocket.html', onchange: (e) => { r.project_url = e.target.value; changed({ header: true }); } })),
      h('div', { class: 'grid2' },
        field('CP from OpenRocket (mm)', h('input', { type: 'number', step: 1, value: s.cp_mm ?? '', placeholder: 'from nose tip', onchange: (e) => { s.cp_mm = numOrNull(e.target.value); changed({ meta: true }); } })),
        field('CG override (mm)', h('input', { type: 'number', step: 1, value: s.cg_mm ?? '', placeholder: Number.isFinite(R.cgComputed) ? `computed ${fmt(R.cgComputed)}` : 'computed', onchange: (e) => { s.cg_mm = numOrNull(e.target.value); changed({ meta: true }); } }))),
      h('div', { class: 'grid2' },
        field('Stability source', h('input', { type: 'text', value: s.source, placeholder: 'OpenRocket v23.09', onchange: (e) => { s.source = e.target.value; changed({ meta: true }); } })),
        field('Body diameter (mm)', h('input', { type: 'number', step: 0.1, value: r.diameter_mm ?? '', placeholder: R.diameter ? `measured ${fmt(R.diameter, 1)}` : 'auto', onchange: (e) => { r.diameter_mm = numOrNull(e.target.value); changed({ meta: true }); } }))),
      h('p', { class: 'ed-note' }, 'Leave the CG blank to compute it from the part masses you enter. Stations are millimetres from the nose tip, as in OpenRocket.'),
      launchMotor());
  }

  // Launch preview motor: load a .eng file from ThrustCurve.org, or use the generic placeholder.
  function launchMotor() {
    const fl = state.config.flight || {};
    const custom = Array.isArray(fl.curve) && fl.curve.length > 1;
    const pick = () => {
      const input = h('input', { type: 'file', accept: '.eng,.txt' });
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        try {
          const m = parseEng(await file.text());
          state.config.flight = { ...(state.config.flight || {}), ...m };
          const I = totalImpulse({ curve: m.curve });
          toast(`Loaded ${m.motor_name}: ${fmt(I, 1)} N·s.${I > 160 ? ' That is above 160 N·s, outside your no-permission UK limit.' : ''}`, I > 160 ? 'warn' : 'ok', 8000);
          changed({ render: true });
        } catch (e) { toast(`Couldn't read that motor file: ${e.message}`, 'error', 9000); }
      });
      input.click();
    };
    return h('div', { class: 'motor-box' },
      h('span', { class: 'row-head' }, 'Launch preview motor'),
      h('p', { class: 'ed-note' }, custom
        ? `${fl.motor_name || 'Custom motor'} · ${fmt(totalImpulse({ curve: fl.curve }), 1)} N·s · ${fmt(fl.propellant_g || 0, 1)} g propellant`
        : 'Generic G-class placeholder (no motor chosen yet).'),
      h('div', { class: 'actions' },
        h('button', { class: 'btn small', type: 'button', onclick: pick }, 'Load motor file (.eng)…'),
        custom ? h('button', { class: 'btn small', type: 'button', onclick: () => { const f = { ...state.config.flight }; delete f.curve; delete f.motor_name; delete f.propellant_g; state.config.flight = Object.keys(f).length ? f : null; changed({ render: true }); } }, 'Use generic') : null),
      field('Drag coefficient (Cd)', h('input', { type: 'number', step: 0.01, min: 0.2, max: 1.5, value: fl.cd ?? '', placeholder: '0.55 · from OpenRocket', onchange: (e) => {
        const v = numOrNull(e.target.value);
        state.config.flight = { ...(state.config.flight || {}) };
        if (v === null) delete state.config.flight.cd; else state.config.flight.cd = v;
        changed({ render: false });
      } })),
      h('p', { class: 'ed-note' }, 'On ThrustCurve.org, open your motor, choose "Download", pick the RASP (.eng) file, then load it here.'));
  }

  function sectionExtras() {
    const list = state.config.extra_masses;
    const wrap = h('div', { class: 'ed-section' }, h('h3', {}, '5 · Masses not in the CAD'),
      h('p', { class: 'ed-note' }, 'Glue, paint, wadding, ballast… They count towards the total mass and, with a station, the CG.'));
    if (list.length) wrap.append(h('div', { class: 'row-x row-head' }, h('span', {}, 'Name'), h('span', {}, 'Mass g'), h('span', {}, 'Station mm'), h('span')));
    list.forEach((e, i) => {
      wrap.append(h('div', { class: 'row-x' },
        h('input', { type: 'text', value: e.name, onchange: (ev) => { e.name = ev.target.value || 'Mass'; changed({ meta: true }); } }),
        h('input', { type: 'number', step: 0.1, value: e.mass_g ?? '', onchange: (ev) => { e.mass_g = numOrNull(ev.target.value); changed({ meta: true }); } }),
        h('input', { type: 'number', step: 1, value: e.station_mm ?? '', placeholder: '—', onchange: (ev) => { e.station_mm = numOrNull(ev.target.value); changed({ meta: true }); } }),
        h('button', { type: 'button', title: 'Remove', onclick: () => { list.splice(i, 1); changed({ meta: true }); } }, '×')));
    });
    wrap.append(h('button', { class: 'btn small', type: 'button', onclick: () => { list.push({ name: 'Epoxy & paint', mass_g: null, station_mm: null }); changed({ meta: true }); } }, '+ Add mass'));
    return wrap;
  }

  function sectionViewer() {
    const v = state.config.viewer;
    const check = (key, label) => h('label', { class: 'field check' },
      h('input', { type: 'checkbox', checked: v[key], onchange: (e) => { v[key] = e.target.checked; changed({ render: false }); } }), h('span', {}, label));
    return h('div', { class: 'ed-section' },
      h('h3', {}, '6 · What visitors see first'),
      h('div', { class: 'grid2' },
        field('Colour by', select(Object.entries(COLOUR_MODES), v.colour_mode, (val) => { v.colour_mode = val; ctx.setColourMode(val); changed({ render: false }); })),
        field('Part labels', select(Object.entries(LABEL_STYLES), v.label_style, (val) => { v.label_style = val; ctx.viewer.setLabelStyle(val); changed({ render: false }); })),
        field('Explode spacing', h('input', { type: 'number', step: 0.01, min: 0.01, max: 0.3, value: v.explode_gap, onchange: (e) => { v.explode_gap = numOrNull(e.target.value) || 0.06; changed({ meta: true }); } }), 'fraction of length per part')),
      h('div', { class: 'grid2' }, check('start_exploded', 'Start exploded'), check('labels', 'Labels on'), check('markers', 'CG/CP on'), check('ruler', 'Ruler on'), check('grid', 'Grid on'), check('turntable', 'Turntable when idle')));
  }

  function sectionSave() {
    const json = serialiseConfig(state.config);
    const unsaved = json !== lastExported;
    const files = state.config.models.filter((m) => !m.placeholder).map((m, idx) => {
      const name = fileBase(m.file);
      const dropped = state.droppedFiles.has(name.toLowerCase());
      const i = state.config.models.indexOf(m);
      const ok = (state.modelStatus[i] || {}).ok;
      return { name, dropped, ok, idx };
    });
    const wrap = h('div', { class: 'ed-section', id: 'ed-save' }, h('h3', {}, '7 · Save'));
    wrap.append(h('p', { class: 'ed-note' }, unsaved ? 'You have changes that are not in a downloaded rocket.json yet.' : 'Everything is saved in your last download.'));
    wrap.append(h('div', { class: 'actions' },
      h('button', { class: 'btn primary', type: 'button', onclick: () => download(json) }, 'Download rocket.json'),
      h('button', { class: 'btn', type: 'button', onclick: () => copy(json) }, 'Copy JSON')));
    if (files.length) {
      wrap.append(h('p', { class: 'ed-note' }, 'Then put these in the viewer\'s models/ folder (same names):'));
      wrap.append(h('ul', { class: 'files-list' }, ...files.map((f) => h('li', { class: f.ok === false && !f.dropped ? 'missing' : '' },
        `models/${f.name}`, f.dropped ? ' — from your computer' : f.ok ? ' — already on the site' : ' — missing!'))));
    }
    wrap.append(h('p', { class: 'ed-note' }, 'Replace data/rocket.json with the downloaded file, commit, and push. GitHub Pages updates in a minute or two.'));
    wrap.append(h('button', { class: 'btn small danger', type: 'button', onclick: () => {
      if (!confirm('Throw away all editor changes and reload the saved rocket.json?')) return;
      try { localStorage.removeItem(draftKey); } catch (e) { /* ignore */ }
      location.reload();
    } }, 'Revert to the saved version'));
    return wrap;
  }

  function download(json) {
    const blob = new Blob([json], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'rocket.json' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    lastExported = json;
    ctx.renderAll();
    toast('rocket.json downloaded. Put it in the data/ folder of the viewer.', 'ok');
  }

  async function copy(json) {
    try { await navigator.clipboard.writeText(json); toast('JSON copied to the clipboard.', 'ok'); }
    catch (e) { toast('Copy failed — use Download instead.', 'error'); }
  }

  // ---------------------------------------------------------- part form (Details tab)
  function renderPartForm(container, part) {
    const cfg = state.config;
    const base = baseName(part.name);
    const siblings = state.parts.filter((p) => p.modelIndex === part.modelIndex && baseName(p.name) === base);
    const multi = siblings.length > 1;
    const allInstances = multi ? scopeAll : true;
    const m = part.meta;
    const form = h('div', { class: 'part-form' }, h('h3', {}, 'Edit this part'));

    if (multi) {
      const radio = (val, label) => h('label', {},
        h('input', { type: 'radio', name: 'scope', checked: scopeAll === val, onchange: () => { scopeAll = val; ctx.renderAll(); } }), label);
      form.append(h('div', { class: 'scope' },
        radio(true, `All ${siblings.length} “${base}” parts in this section`),
        radio(false, `Only “${part.name}”`)));
    }

    const inputs = {};
    const mk = (key, el) => { inputs[key] = el; return el; };
    const apply = debounce(() => {
      const colourOn = inputs.useColour.checked;
      upsertPartRule(cfg, { partName: part.name, model: part.model, allInstances }, {
        label: inputs.label.value.trim(),
        material: inputs.material.value.trim(),
        mass_g: numOrNull(inputs.mass.value),
        description: inputs.description.value.trim(),
        order: numOrNull(inputs.order.value),
        color: colourOn ? inputs.color.value : '',
        link: inputs.link.value.trim(),
        hidden: inputs.hidden.checked ? true : '',
        explode: { axial_mm: numOrNull(inputs.axial.value), radial_mm: numOrNull(inputs.radial.value) },
      });
      changed({ meta: true, render: false });
    }, 250);
    const onInput = { oninput: apply, onchange: apply };

    const listId = 'material-suggestions';
    if (!document.getElementById(listId)) {
      document.body.append(h('datalist', { id: listId }, ...MATERIAL_SUGGESTIONS.map((s) => h('option', { value: s }))));
    }

    form.append(
      field('Display name', mk('label', h('input', { type: 'text', value: m.label || '', placeholder: base, ...onInput }))),
      h('div', { class: 'grid2' },
        field('Material', mk('material', h('input', { type: 'text', value: m.material || '', list: listId, placeholder: 'e.g. PETG (3D printed)', ...onInput }))),
        field(`Mass (g)${allInstances && multi ? ' each' : ''}`, mk('mass', h('input', { type: 'number', step: 0.1, min: 0, value: m.mass_g ?? '', placeholder: 'weigh it', ...onInput })))),
      field('Description', mk('description', h('textarea', { placeholder: 'What it does, how it was made, what you learned…', ...onInput }, m.description || ''))),
      h('div', { class: 'grid2' },
        field('Build order', mk('order', h('input', { type: 'number', step: 1, value: m.order ?? '', placeholder: 'auto', ...onInput })), 'for the assembly animation'),
        field('Link', mk('link', h('input', { type: 'text', value: m.link || '', placeholder: 'drawing PDF, blog post…', ...onInput })))),
      h('div', { class: 'grid2' },
        h('label', { class: 'field check' }, mk('useColour', h('input', { type: 'checkbox', checked: !!m.color, ...onInput })), h('span', {}, 'Custom colour')),
        field('Colour', mk('color', h('input', { type: 'color', value: m.color || '#c9ced6', ...onInput })))),
      h('details', { class: 'adv' }, h('summary', {}, 'Exploded view & visibility'),
        h('div', { class: 'grid2' },
          field('Explode along axis (mm)', mk('axial', h('input', { type: 'number', step: 5, value: m.explode?.axial_mm ?? '', placeholder: 'auto', ...onInput }))),
          field('Explode outwards (mm)', mk('radial', h('input', { type: 'number', step: 5, value: m.explode?.radial_mm ?? '', placeholder: 'auto', ...onInput })))),
        h('label', { class: 'field check' }, mk('hidden', h('input', { type: 'checkbox', checked: !!m.hidden, ...onInput })), h('span', {}, 'Hidden when the page opens'))),
      h('p', { class: 'ed-note' }, 'Changes show in 3D straight away. Re-select the part to refresh the text above.'),
    );
    container.append(form);
  }

  return {
    renderPanel, renderPartForm, addFiles, checkDraft,
    hasUnexported: () => serialiseConfig(state.config) !== lastExported,
  };
}
