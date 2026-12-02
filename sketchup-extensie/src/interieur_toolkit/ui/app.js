/* Interieur Toolkit – paneel. Praat met Ruby via sketchup.call(id, actie, json). */
(function () {
  'use strict';

  // ---------- communicatie ----------
  var pending = {};
  var seq = 0;

  function call(action, payload) {
    return new Promise(function (resolve, reject) {
      var id = 'r' + (++seq);
      pending[id] = { resolve: resolve, reject: reject };
      if (!window.sketchup || !window.sketchup.call) {
        delete pending[id];
        reject(new Error('Dit paneel werkt alleen binnen SketchUp.'));
        return;
      }
      window.sketchup.call(id, action, JSON.stringify(payload || {}));
    });
  }

  // Probeer een actie; toon fouten als melding. Geeft het resultaat of undefined.
  async function run(action, payload, okMessage) {
    try {
      var r = await call(action, payload);
      if (okMessage) toast(typeof okMessage === 'function' ? okMessage(r) : okMessage);
      return r;
    } catch (e) {
      toast(e.message, true);
      return undefined;
    }
  }

  // ---------- hulpjes ----------
  var view = document.getElementById('view');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg, isErr) {
    toastEl.textContent = msg;
    toastEl.className = 'toast' + (isErr ? ' err' : '');
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, isErr ? 6000 : 2600);
  }
  function val(id) { var el = document.getElementById(id); return el ? el.value : ''; }
  function num(id, fallback) {
    var v = parseFloat(String(val(id)).replace(',', '.'));
    return isNaN(v) ? fallback : v;
  }
  function checked(id) { var el = document.getElementById(id); return !!(el && el.checked); }
  function opts(list, selected, empty) {
    var out = empty != null ? '<option value="">' + esc(empty) + '</option>' : '';
    return out + list.map(function (o) {
      var v = typeof o === 'object' ? o.value : o;
      var l = typeof o === 'object' ? o.label : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(selected) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }
  function field(label, inner, cls) {
    return '<label class="field' + (cls ? ' ' + cls : '') + '"><span>' + esc(label) + '</span>' + inner + '</label>';
  }
  function input(id, value, type, extra) {
    return '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(value == null ? '' : value) + '"' + (extra || '') + '>';
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function kelvinColor(k) {
    var t = Math.max(1000, Math.min(40000, k || 2700)) / 100, r, g, b;
    r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = t >= 66 ? 255 : (t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307);
    var c = function (x) { return Math.round(Math.max(0, Math.min(255, x))); };
    return 'rgb(' + c(r) + ',' + c(g) + ',' + c(b) + ')';
  }
  // Remember small UI choices per session of the dialog.
  var ui = {
    activeLamp: null, placeMode: 'klikken', gridMode: 'afstand', editLamp: null,
    editVariant: null, matSearch: '', libSearch: '', tagFilter: '', currentMat: null,
    lastCheck: null, purgeArmed: false
  };

  // ---------- tabs ----------
  var current = 'licht';
  var tabs = {};

  function openTab(name) {
    if (!tabs[name]) return;
    current = name;
    document.querySelectorAll('.tabs [data-tab]').forEach(function (b) {
      b.setAttribute('aria-selected', b.dataset.tab === name ? 'true' : 'false');
    });
    refresh();
  }
  // keep = ingevulde velden behouden (bij een selectiewijziging wil je je invoer niet kwijt)
  var NO_KEEP = { 'n-use': 1, 'n-remove': 1 };
  async function refresh(keep) {
    var tab = tabs[current];
    var snapshot = {};
    if (keep === true) {
      view.querySelectorAll('input[id], select[id]').forEach(function (el) {
        if (!NO_KEEP[el.id]) snapshot[el.id] = el.type === 'checkbox' ? el.checked : el.value;
      });
    }
    try {
      var data = await call(tab.action, tab.payload ? tab.payload() : {});
      tab.data = data;
      var openDetails = keep === true ? Array.prototype.map.call(view.querySelectorAll('details[open] > summary'), function (s) { return s.textContent; }) : [];
      view.innerHTML = tab.render(data);
      Object.keys(snapshot).forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        if (el.type === 'checkbox') el.checked = snapshot[id]; else el.value = snapshot[id];
      });
      view.querySelectorAll('details > summary').forEach(function (s) {
        if (openDetails.indexOf(s.textContent) >= 0) s.parentNode.open = true;
      });
      if (tab.after) tab.after(data);
    } catch (e) {
      view.innerHTML = '<div class="card"><p class="help">' + esc(e.message) + '</p></div>';
    }
  }
  document.querySelector('.tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tab]');
    if (b) openTab(b.dataset.tab);
  });

  // Klikken op elementen met data-act gaan naar acties[...] van de actieve tab.
  view.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    var fn = tabs[current].acts[el.dataset.act];
    if (fn) { e.preventDefault(); fn(el.dataset, el, e); }
  });
  view.addEventListener('change', function (e) {
    var el = e.target.closest('[data-change]');
    if (!el) return;
    var fn = tabs[current].acts[el.dataset.change];
    if (fn) fn(el.dataset, el, e);
  });
  view.addEventListener('input', function (e) {
    var el = e.target.closest('[data-input]');
    if (!el) return;
    var fn = tabs[current].acts[el.dataset.input];
    if (fn) fn(el.dataset, el, e);
  });

  // ---------- selectiebalk ----------
  var selbar = document.getElementById('selbar');
  function renderSelection(s) {
    if (!s || !s.count) { selbar.innerHTML = 'Niets geselecteerd'; return; }
    var parts = [];
    if (s.lamps) parts.push(plural(s.lamps, 'lamp', 'lampen'));
    if (s.faces) parts.push(plural(s.faces, 'vlak', 'vlakken'));
    if (s.edges) parts.push(plural(s.edges, 'lijn', 'lijnen'));
    if (s.cabinet) parts.push('kast');
    if (s.light_candidate) parts.push(s.light_candidate.enscape ? 'Enscape-licht' : 'component');
    selbar.innerHTML = '<b>' + plural(s.count, 'object', 'objecten') + '</b> geselecteerd' + (parts.length ? ' · ' + esc(parts.join(', ')) : '');
  }

  // =================================================================
  // LICHT
  // =================================================================
  var KINDS = [
    { value: 'inbouwspot', label: 'Inbouwspot' }, { value: 'opbouwspot', label: 'Opbouwspot' },
    { value: 'hanglamp', label: 'Hanglamp' }, { value: 'wandlamp', label: 'Wandlamp' },
    { value: 'ledstrip', label: 'Ledstrip / lijnlicht' }, { value: 'alleen_licht', label: 'Geen armatuur (alleen licht)' }
  ];
  var KELVINS = [2200, 2700, 3000, 3500, 4000, 5000];
  var KIND_LABEL = {};
  KINDS.forEach(function (k) { KIND_LABEL[k.value] = k.label; });

  function lampMeta(t) {
    var m = [KIND_LABEL[t.kind] || t.kind, t.kelvin + ' K'];
    if (t.lumen) m.push(t.lumen + ' lm');
    if (t.beam) m.push(t.beam + '°');
    return m.join(' · ');
  }

  tabs.licht = {
    action: 'lights.state',
    render: function (d) {
      if (!d.types.some(function (t) { return t.id === ui.activeLamp; })) {
        ui.activeLamp = d.last_type && d.types.some(function (t) { return t.id === d.last_type; }) ? d.last_type : (d.types[0] && d.types[0].id);
      }
      var active = d.types.filter(function (t) { return t.id === ui.activeLamp; })[0];
      return [
        lampTypesCard(d),
        active ? placeCard(active, d) : '',
        selectionCard(d),
        circuitsCard(d),
        newTypeCard(d),
        inspectCard()
      ].join('');
    },
    acts: {
      pickLamp: function (ds, el, e) {
        if (e.target.closest('input, select, textarea, label') || ds.id === ui.activeLamp) return;
        ui.activeLamp = ds.id;
        refresh(true);
      },
      tool: function (ds) {
        run('lights.tool', Object.assign({ id: ds.id || ui.activeLamp }, clickParams()), 'Klik in het model om lampen te plaatsen. Esc = stoppen.');
      },
      select: function (ds) {
        run('lights.select', { id: ds.id }, function (r) {
          return plural(r.selected, 'lamp', 'lampen') + ' geselecteerd' + (r.elsewhere ? ' (' + r.elsewhere + ' zitten in groepen)' : '');
        });
      },
      swap: async function (ds) {
        if (await run('lights.swap', { id: ds.id }, function (r) { return plural(r.swapped, 'lamp', 'lampen') + ' gewisseld'; })) refresh();
      },
      duplicate: async function (ds) {
        var r = await run('lights.duplicate', { id: ds.id }, 'Kopie gemaakt. Stel het licht ervan apart in via Enscape.');
        if (r) { ui.activeLamp = r.id; refresh(); }
      },
      edit: function (ds) { ui.editLamp = ui.editLamp === ds.id ? null : ds.id; refresh(true); },
      saveEdit: async function (ds) {
        var r = await run('lights.update', {
          id: ds.id, name: val('le-name'), lumen: num('le-lumen', 0), beam: num('le-beam', 0), note: val('le-note')
        }, 'Lamptype bijgewerkt');
        if (r) { ui.editLamp = null; refresh(); }
      },
      placeMode: function (ds) { ui.placeMode = ds.mode; refresh(true); },
      gridMode: function (ds) { ui.gridMode = ds.mode; refresh(true); },
      grid: async function () {
        var p = {
          id: ui.activeLamp, mode: ui.gridMode,
          spacing_u: num('g-su', 1200), spacing_v: num('g-sv', 1200), cols: num('g-cols', 3), rows: num('g-rows', 2),
          margin: num('g-margin', 400), direction: val('g-dir'), rotation: num('g-rot', 0),
          surface_offset: num('g-off', 0), circuit: val('g-circuit')
        };
        if (await run('lights.grid', p, function (r) {
          return plural(r.placed, 'lamp', 'lampen') + ' geplaatst' + (r.skipped ? ' (' + r.skipped + ' vielen buiten het vlak)' : '');
        })) refresh();
      },
      line: async function () {
        var p = {
          id: ui.activeLamp, count: num('l-count', 3), end_margin: num('l-margin', 300),
          direction: val('l-dir'), align: checked('l-align'), circuit: val('l-circuit')
        };
        if (await run('lights.line', p, function (r) { return plural(r.placed, 'lamp', 'lampen') + ' geplaatst'; })) refresh();
      },
      nudge: function (ds) {
        var step = num('n-step', 50) * (ds.dir === 'down' ? -1 : 1);
        run('lights.nudge', { mm: step }, function (r) { return plural(r.moved, 'lamp', 'lampen') + ' ' + Math.abs(step) + ' mm verschoven'; });
      },
      erase: async function () {
        if (await run('lights.erase', {}, function (r) { return plural(r.erased, 'lamp', 'lampen') + ' verwijderd'; })) refresh();
      },
      assign: async function () {
        if (await run('lights.assign', { name: val('c-name') }, function (r) { return plural(r.assigned, 'lamp', 'lampen') + ' in groep gezet'; })) refresh();
      },
      toggleCircuit: async function (ds, el) {
        await run('lights.toggle', { name: ds.name, visible: el.checked });
        refresh();
      },
      presetApply: async function (ds) {
        var r = await run('lights.preset.apply', { name: ds.name });
        if (r) { toast('Lichtscène "' + ds.name + '" aan' + (r.missing.length ? ' (' + r.missing.length + ' groepen bestaan niet meer)' : '')); refresh(); }
      },
      presetSave: async function () {
        if (await run('lights.preset.save', { name: val('lp-name') }, 'Lichtscène opgeslagen')) refresh();
      },
      presetDelete: async function (ds) {
        if (await run('lights.preset.delete', { name: ds.name }, 'Lichtscène verwijderd')) refresh();
      },
      kindChange: function () { updateKindFields(); },
      create: async function () {
        var p = {
          name: val('n-name'), kind: val('n-kind'), kelvin: num('n-kelvin', 2700), lumen: num('n-lumen', 0),
          beam: num('n-beam', 0), shape: val('n-shape'), diameter: num('n-dia', 85), finish: val('n-finish'),
          height: num('n-height', 90), drop: num('n-drop', 800), length: num('n-length', 1000),
          use_selection: checked('n-use'), remove_original: checked('n-remove'), light_points_down: !checked('n-norot'),
          light_offset: num('n-loff', 15), note: val('n-note')
        };
        var r = await run('lights.create', p, function (t) { return 'Lamptype "' + t.name + '" gemaakt'; });
        if (r) { ui.activeLamp = r.id; refresh(); }
      },
      inspect: async function () {
        var r = await run('lights.inspect', {});
        var out = document.getElementById('inspect-out');
        if (!r || !out) return;
        out.innerHTML = r.map(function (t) {
          var body = t.dicts.length ? t.dicts.map(function (dct) {
            return '[' + esc(dct.name) + ']\n' + dct.values.map(function (kv) { return '  ' + esc(kv[0]) + ' = ' + esc(kv[1]); }).join('\n');
          }).join('\n') : '(geen gegevens)';
          return '<div><b>' + esc(t.label) + '</b><div class="dict">' + body + '</div></div>';
        }).join('');
      }
    },
    after: function () { updateKindFields(); }
  };

  function clickParams() {
    return { surface_offset: num('k-off', 0), rotation: num('k-rot', 0), circuit: val('k-circuit') };
  }

  function lampTypesCard(d) {
    if (!d.types.length) {
      return '<div class="card"><h2>Lamptypes</h2>' +
        '<p class="help"><b>Zo begin je:</b> maak in Enscape één licht tegen een plafond (naar beneden gericht) en stel sterkte en kleur in. ' +
        'Selecteer het en maak hieronder bij <b>Nieuw lamptype</b> een type. Daarna plaats je zoveel lampen als je wilt.</p>' +
        '<p class="help">Zonder Enscape-licht kun je ook alleen armaturen plaatsen; die geven dan licht via een gloeiende lens (zie tip bij Nieuw lamptype).</p></div>';
    }
    var items = d.types.map(function (t) {
      var editing = ui.editLamp === t.id;
      return '<div class="lamp" data-act="pickLamp" data-id="' + esc(t.id) + '" aria-current="' + (t.id === ui.activeLamp) + '">' +
        '<div class="top"><span class="dot" style="background:' + kelvinColor(t.kelvin) + ';color:' + kelvinColor(t.kelvin) + '"></span>' +
        '<div class="grow"><div class="name">' + esc(t.name) + '</div><div class="meta">' + esc(lampMeta(t)) + '</div></div>' +
        '<span class="meta" title="Aantal in model">' + t.count + '×</span></div>' +
        (t.has_light ? '' : '<div class="meta">zonder Enscape-licht</div>') +
        '<div class="actions">' +
        '<button class="btn small primary" data-act="tool" data-id="' + esc(t.id) + '">Plaatsen</button>' +
        '<button class="btn small" data-act="select" data-id="' + esc(t.id) + '">Selecteer alle</button>' +
        '<button class="btn small" data-act="swap" data-id="' + esc(t.id) + '"' + (d.selected_lamps ? '' : ' disabled title="Selecteer eerst lampen"') + '>Selectie → dit type</button>' +
        '<button class="btn small ghost" data-act="duplicate" data-id="' + esc(t.id) + '">Dupliceer</button>' +
        '<button class="btn small ghost" data-act="edit" data-id="' + esc(t.id) + '">' + (editing ? 'Sluiten' : 'Bewerk') + '</button>' +
        '</div>' +
        (editing ? '<div class="grid2">' +
          field('Naam', input('le-name', t.name), 'wide') +
          field('Lichtstroom (lm)', input('le-lumen', t.lumen || '', 'number')) +
          field('Stralingshoek (°)', input('le-beam', t.beam || '', 'number')) +
          field('Notitie (merk, type, artikelnr.)', input('le-note', t.note || ''), 'wide') +
          '<div class="row end field wide"><button class="btn small primary" data-act="saveEdit" data-id="' + esc(t.id) + '">Opslaan</button></div>' +
          '</div>' : '') +
        '</div>';
    }).join('');
    return '<div class="card"><h2>Lamptypes <span class="count">' + d.types.length + '</span></h2>' + items +
      '<p class="help"><b>Sterker, zachter of warmer?</b> Pas één lamp van een type aan in Enscape: alle lampen van dat type veranderen mee. ' +
      'Wil je er één anders, gebruik dan <b>Dupliceer</b> en wissel die lampen.</p></div>';
  }

  function seg(act, modes, active) {
    return '<div class="seg">' + modes.map(function (m) {
      return '<button data-act="' + act + '" data-mode="' + m[0] + '" aria-pressed="' + (m[0] === active) + '">' + m[1] + '</button>';
    }).join('') + '</div>';
  }

  function circuitOptions(d) {
    return '<datalist id="circuits">' + d.circuits.map(function (c) { return '<option value="' + esc(c.label) + '">'; }).join('') + '</datalist>';
  }

  function placeCard(t, d) {
    var body;
    if (ui.placeMode === 'klikken') {
      body = '<p class="help">Klik op een plafond, wand of meubel. De lamp schijnt naar jou toe. <b>Shift</b> = recht omlaag, ' +
        '<b>pijl omhoog/omlaag</b> = afstand tot het vlak, <b>Esc</b> = stoppen.</p>' +
        '<div class="grid3">' + field('Afstand vlak (mm)', input('k-off', 0, 'number')) + field('Draaiing (°)', input('k-rot', 0, 'number')) +
        field('Lichtgroep', input('k-circuit', '', 'text', ' list="circuits" placeholder="optioneel"')) + '</div>' +
        '<div class="row end"><button class="btn primary" data-act="tool" data-id="' + esc(t.id) + '">Start plaatsen</button></div>';
    } else if (ui.placeMode === 'raster') {
      var dist = ui.gridMode === 'afstand';
      body = '<p class="help">Selecteer een plafondvlak. Het raster volgt de langste rand van het vlak en wordt gecentreerd.</p>' +
        '<div class="row">' + seg('gridMode', [['afstand', 'Hart-op-hart'], ['aantal', 'Aantal']], ui.gridMode) + '</div>' +
        '<div class="grid3">' +
        (dist ? field('Lengte (mm)', input('g-su', 1200, 'number')) + field('Breedte (mm)', input('g-sv', 1200, 'number')) + field('Min. tot wand (mm)', input('g-margin', 400, 'number'))
              : field('Aantal lengte', input('g-cols', 3, 'number')) + field('Aantal breedte', input('g-rows', 2, 'number')) + '<span></span>') +
        field('Richting', '<select id="g-dir">' + opts([{ value: 'auto', label: 'Naar camera' }, { value: 'omlaag', label: 'Recht omlaag' }, { value: 'vlak', label: 'Vlak-normaal' }, { value: 'omgekeerd', label: 'Omgekeerd' }], 'auto') + '</select>') +
        field('Draaiing (°)', input('g-rot', 0, 'number')) + field('Afstand vlak (mm)', input('g-off', 0, 'number')) +
        field('Lichtgroep', input('g-circuit', '', 'text', ' list="circuits" placeholder="optioneel"'), 'wide') + '</div>' +
        '<div class="row end"><button class="btn primary" data-act="grid">Raster plaatsen</button></div>';
    } else {
      body = '<p class="help">Selecteer een of meer lijnen (bijv. boven het kookeiland). Per lijn worden de lampen gelijk verdeeld.</p>' +
        '<div class="grid3">' + field('Aantal per lijn', input('l-count', 3, 'number')) + field('Eindafstand (mm)', input('l-margin', 300, 'number')) +
        field('Richting', '<select id="l-dir">' + opts([{ value: 'omlaag', label: 'Omlaag' }, { value: 'omhoog', label: 'Omhoog' }], 'omlaag') + '</select>') +
        field('Lichtgroep', input('l-circuit', '', 'text', ' list="circuits" placeholder="optioneel"'), 'wide') + '</div>' +
        '<label class="check"><input type="checkbox" id="l-align" checked> Uitlijnen langs de lijn (voor ledstrips en rechthoekige armaturen)</label>' +
        '<div class="row end"><button class="btn primary" data-act="line">Op lijn plaatsen</button></div>';
    }
    return '<div class="card"><h2>Plaatsen: ' + esc(t.name) + '</h2>' +
      seg('placeMode', [['klikken', 'Klikken'], ['raster', 'Raster'], ['lijn', 'Op lijn']], ui.placeMode) + body + circuitOptions(d) + '</div>';
  }

  function selectionCard(d) {
    var n = d.selected_lamps;
    return '<div class="card"><h2>Geselecteerde lampen <span class="count">' + n + '</span></h2>' +
      (n ? '<div class="row"><span class="help">Verschuif langs de lichtrichting</span>' +
        '<input id="n-step" type="number" value="50" style="width:70px"> mm ' +
        '<button class="btn small" data-act="nudge" data-dir="up">Verder van vlak</button>' +
        '<button class="btn small" data-act="nudge" data-dir="down">Dichter bij vlak</button></div>' +
        '<div class="row"><input type="text" id="c-name" list="circuits" placeholder="Lichtgroep, bijv. Spots keuken">' +
        '<button class="btn small" data-act="assign">In groep zetten</button></div>' +
        '<div class="row end"><button class="btn small danger" data-act="erase">Verwijder geselecteerde lampen</button></div>'
        : '<p class="empty">Selecteer lampen in het model om ze te verschuiven (bijv. hanglampen hoger of lager), te groeperen of van type te wisselen.</p>') +
      '</div>';
  }

  function circuitsCard(d) {
    var list = d.circuits.length ? d.circuits.map(function (c) {
      return '<div class="toggle-row"><label><input type="checkbox" data-change="toggleCircuit" data-name="' + esc(c.name) + '"' + (c.visible ? ' checked' : '') + '>' +
        '<span class="grow">' + esc(c.label) + '</span></label><span class="meta">' + c.count + '×</span></div>';
    }).join('') : '<p class="empty">Nog geen lichtgroepen. Geef bij het plaatsen een lichtgroep op, of zet geselecteerde lampen in een groep.</p>';
    var chips = d.presets.map(function (p) {
      return '<span class="chip"><button data-act="presetApply" data-name="' + esc(p.name) + '">' + esc(p.name) + '</button>' +
        '<button class="x" data-act="presetDelete" data-name="' + esc(p.name) + '" aria-label="Verwijder ' + esc(p.name) + '">×</button></span>';
    }).join('');
    return '<div class="card"><h2>Lichtgroepen</h2><p class="help">Een groep uitzetten = in Enscape gaat dat licht uit.</p>' + list +
      '<h2>Lichtscènes</h2>' + (chips ? '<div class="chips">' + chips + '</div>' : '<p class="empty">Zet groepen aan/uit en sla dat op, bijvoorbeeld als "Avond" of "Werklicht".</p>') +
      '<div class="row"><input type="text" id="lp-name" placeholder="Naam lichtscène"><button class="btn small" data-act="presetSave">Huidige stand opslaan</button></div></div>';
  }

  function newTypeCard(d) {
    var cand = d.selected_light_candidate;
    var candText = cand
      ? (cand.enscape ? 'Geselecteerd Enscape-licht: <b>' + esc(cand.name) + '</b>' : 'Geselecteerd: <b>' + esc(cand.name) + '</b> (geen Enscape-gegevens gevonden; werkt alleen als dit echt een licht is)')
      : 'Geen licht geselecteerd. Selecteer een Enscape-licht om het in het type op te nemen.';
    return '<details class="card"' + (d.types.length ? '' : ' open') + '><summary>Nieuw lamptype</summary>' +
      '<div class="grid2">' +
      field('Naam', input('n-name', '', 'text', ' placeholder="bijv. Downlight 2700 K 450 lm"'), 'wide') +
      field('Soort', '<select id="n-kind" data-change="kindChange">' + opts(KINDS, 'inbouwspot') + '</select>') +
      field('Kleurtemperatuur', '<select id="n-kelvin">' + opts(KELVINS.map(function (k) { return { value: k, label: k + ' K' }; }), 2700) + '</select>') +
      field('Lichtstroom (lm)', input('n-lumen', '', 'number', ' placeholder="optioneel"')) +
      field('Stralingshoek (°)', input('n-beam', '', 'number', ' placeholder="optioneel"')) +
      field('Vorm', '<select id="n-shape">' + opts([{ value: 'rond', label: 'Rond' }, { value: 'vierkant', label: 'Vierkant' }], 'rond') + '</select>', 'k-shape') +
      field('Diameter (mm)', input('n-dia', 85, 'number'), 'k-dia') +
      field('Afwerking', '<select id="n-finish">' + opts([{ value: 'wit', label: 'Wit' }, { value: 'zwart', label: 'Zwart' }, { value: 'messing', label: 'Messing' }, { value: 'brons', label: 'Brons' }], 'wit') + '</select>', 'k-finish') +
      field('Hoogte armatuur/kap (mm)', input('n-height', 90, 'number'), 'k-height') +
      field('Pendellengte (mm)', input('n-drop', 800, 'number'), 'k-drop') +
      field('Lengte (mm)', input('n-length', 1000, 'number'), 'k-length') +
      field('Notitie', input('n-note', '', 'text', ' placeholder="merk, type, artikelnr."'), 'wide') +
      '</div>' +
      '<p class="help">' + candText + '</p>' +
      '<label class="check"><input type="checkbox" id="n-use"' + (cand ? ' checked' : ' disabled') + '> Geselecteerd licht in dit type opnemen</label>' +
      '<label class="check"><input type="checkbox" id="n-remove"' + (cand ? '' : ' disabled') + '> Origineel daarna verwijderen</label>' +
      '<details><summary class="help">Geavanceerd</summary><div class="grid2" style="margin-top:8px">' +
      field('Licht onder lens (mm)', input('n-loff', 15, 'number')) +
      '<label class="check field"><input type="checkbox" id="n-norot"> Licht niet omdraaien (was niet naar beneden gericht)</label></div></details>' +
      '<p class="help"><b>Tip:</b> elk armatuur krijgt een lens-materiaal "IT Lichtbron 2700K". Zet daar in Enscape één keer ' +
      '<b>zelfverlichting</b> op, dan gloeien alle lenzen van die kleurtemperatuur.</p>' +
      '<div class="row end"><button class="btn primary" data-act="create">Lamptype maken</button></div></details>';
  }

  function updateKindFields() {
    var kindEl = document.getElementById('n-kind');
    if (!kindEl) return;
    var k = kindEl.value;
    var show = {
      'k-shape': ['inbouwspot', 'opbouwspot', 'wandlamp'], 'k-dia': ['inbouwspot', 'opbouwspot', 'hanglamp', 'wandlamp'],
      'k-finish': ['inbouwspot', 'opbouwspot', 'hanglamp', 'wandlamp', 'ledstrip'], 'k-height': ['opbouwspot', 'hanglamp'],
      'k-drop': ['hanglamp'], 'k-length': ['ledstrip']
    };
    Object.keys(show).forEach(function (cls) {
      var el = document.querySelector('.' + cls);
      if (el) el.hidden = show[cls].indexOf(k) < 0;
    });
    var dia = document.getElementById('n-dia');
    var h = document.getElementById('n-height');
    if (k === 'hanglamp') { if (dia.value === '85') dia.value = 300; if (h.value === '90') h.value = 220; }
    if (k !== 'hanglamp') { if (dia.value === '300') dia.value = 85; if (h.value === '220') h.value = 90; }
  }

  function inspectCard() {
    return '<details class="card"><summary>Enscape-gegevens bekijken</summary>' +
      '<p class="help">Laat zien welke gegevens Enscape (en andere extensies) op het geselecteerde object opslaan. Alleen lezen.</p>' +
      '<div class="row"><button class="btn small" data-act="inspect">Toon gegevens van selectie</button></div><div id="inspect-out"></div></details>';
  }

  // =================================================================
  // VARIANTEN
  // =================================================================
  tabs.varianten = {
    action: 'variants.state',
    render: function (d) {
      var slots = d.slots.length ? d.slots.map(function (s) {
        return '<div class="item"><div class="grow"><div class="name">' + esc(s.name) + '</div>' +
          '<div class="meta">' + plural(s.count, 'object', 'objecten') + ' · ' + esc(s.material || 'geen materiaal') + '</div></div>' +
          '<button class="btn small" data-act="selectSlot" data-slot="' + esc(s.name) + '">Selecteer</button>' +
          '<button class="btn small ghost danger" data-act="removeSlot" data-slot="' + esc(s.name) + '" aria-label="Slot opheffen">×</button></div>';
      }).join('') : '<p class="empty">Nog geen slots.</p>';

      var variants = d.variants.length ? d.variants.map(function (v) {
        var editing = ui.editVariant === v.name;
        var mapText = Object.keys(v.map).map(function (k) { return k + ': ' + v.map[k]; }).join(' · ');
        return '<div class="lamp" aria-current="' + (d.active === v.name) + '">' +
          '<div class="top"><div class="grow"><div class="name">' + esc(v.name) + '</div><div class="meta">' + esc(mapText || 'leeg') + '</div></div>' +
          '<button class="btn small primary" data-act="apply" data-name="' + esc(v.name) + '">Toepassen</button></div>' +
          '<div class="actions"><button class="btn small ghost" data-act="edit" data-name="' + esc(v.name) + '">' + (editing ? 'Sluiten' : 'Bewerk') + '</button>' +
          '<button class="btn small ghost" data-act="overwrite" data-name="' + esc(v.name) + '">Overschrijf met huidige materialen</button>' +
          '<button class="btn small ghost danger" data-act="del" data-name="' + esc(v.name) + '">Verwijder</button></div>' +
          (editing ? '<div class="grid2">' + field('Naam', input('ve-name', v.name), 'wide') + d.slots.map(function (s, i) {
            return field(s.name, '<select data-slot="' + esc(s.name) + '" class="ve-map">' + opts(d.materials, v.map[s.name], '— niet wijzigen —') + '</select>');
          }).join('') + '<div class="row end field wide"><button class="btn small primary" data-act="saveEdit" data-name="' + esc(v.name) + '">Opslaan</button></div></div>' : '') +
          '</div>';
      }).join('') : '<p class="empty">Nog geen varianten. Zet de materialen goed in het model en sla de huidige stand op als variant.</p>';

      return '<div class="card"><h2>Slots <span class="count">' + d.slots.length + '</span></h2>' +
        '<p class="help">Een slot is een plek die van materiaal wisselt, zoals "Vloer" of "Fronten keuken". ' +
        'Selecteer vlakken of objecten en wijs ze een slot toe.</p>' + slots +
        '<div class="row"><input type="text" id="slot-name" list="slotlist" placeholder="Slotnaam"><datalist id="slotlist">' +
        d.slots.map(function (s) { return '<option value="' + esc(s.name) + '">'; }).join('') + '</datalist>' +
        '<button class="btn small" data-act="assign">Toewijzen aan selectie</button>' +
        '<button class="btn small ghost" data-act="clear">Slot van selectie halen</button></div></div>' +
        '<div class="card"><h2>Varianten <span class="count">' + d.variants.length + '</span></h2>' + variants +
        '<div class="row"><input type="text" id="var-name" placeholder="Naam, bijv. Variant A – eiken"><button class="btn small" data-act="save">Huidige materialen opslaan</button></div>' +
        '<p class="help">Varianten wisselen echte materialen, dus je Enscape-instellingen per materiaal blijven behouden. ' +
        'Scènes onthouden geen materialen: render per variant een batch.</p></div>';
    },
    acts: {
      assign: async function () { if (await run('variants.assign', { slot: val('slot-name') }, 'Slot toegewezen')) refresh(); },
      clear: async function () { if (await run('variants.clear', {}, 'Slot van selectie gehaald')) refresh(); },
      removeSlot: async function (ds) { if (await run('variants.removeslot', { slot: ds.slot }, 'Slot opgeheven')) refresh(); },
      selectSlot: function (ds) { run('variants.selectslot', { slot: ds.slot }, function (r) { return plural(r.selected, 'object', 'objecten') + ' geselecteerd'; }); },
      save: async function () { if (await run('variants.save', { name: val('var-name') }, 'Variant opgeslagen')) refresh(); },
      overwrite: async function (ds) { if (await run('variants.save', { name: ds.name }, 'Variant bijgewerkt met huidige materialen')) refresh(); },
      del: async function (ds) { if (await run('variants.delete', { name: ds.name }, 'Variant verwijderd')) refresh(); },
      edit: function (ds) { ui.editVariant = ui.editVariant === ds.name ? null : ds.name; refresh(); },
      saveEdit: async function (ds) {
        var map = {};
        document.querySelectorAll('.ve-map').forEach(function (s) { if (s.value) map[s.dataset.slot] = s.value; });
        if (await run('variants.save', { original: ds.name, name: val('ve-name'), map: map }, 'Variant opgeslagen')) { ui.editVariant = null; refresh(); }
      },
      apply: async function (ds) {
        var r = await run('variants.apply', { name: ds.name });
        if (r) {
          toast('Variant "' + ds.name + '" toegepast (' + r.changed + ' objecten)' + (r.missing.length ? '. Ontbreekt: ' + r.missing.join(', ') : ''), r.missing.length > 0);
          refresh();
        }
      }
    }
  };

  // =================================================================
  // ZON
  // =================================================================
  var MONTHS = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var sunTimer = null;

  tabs.zon = {
    action: 'sun.state',
    render: function (d) {
      var minutes = d.hour * 60 + d.minute;
      var chips = d.presets.map(function (p) {
        return '<span class="chip"><button data-act="preset" data-name="' + esc(p.name) + '" title="' + p.day + ' ' + MONTHS[p.month - 1] + ', ' + pad(p.hour) + ':' + pad(p.minute) + '">' + esc(p.name) + '</button>' +
          '<button class="x" data-act="presetDelete" data-name="' + esc(p.name) + '" aria-label="Verwijder ' + esc(p.name) + '">×</button></span>';
      }).join('');
      return '<div class="card"><h2>Zonnestand <span class="count">' + (d.summer_time ? 'zomertijd' : 'wintertijd') + '</span></h2>' +
        '<div class="row" style="justify-content:space-between"><div class="clock" id="clock">' + pad(d.hour) + ':' + pad(d.minute) + '</div>' +
        '<div class="help" id="datelabel">' + d.day + ' ' + MONTHS[d.month - 1] + '</div></div>' +
        '<div class="sunbar"></div>' +
        '<input type="range" id="s-time" min="300" max="1380" step="5" value="' + minutes + '" data-input="timeInput" data-change="timeCommit" aria-label="Tijd">' +
        '<div class="grid2">' + field('Maand', '<select id="s-month" data-change="timeCommit">' + opts(MONTHS.map(function (m, i) { return { value: i + 1, label: m }; }), d.month) + '</select>') +
        field('Dag', input('s-day', d.day, 'number', ' min="1" max="31" data-change="timeCommit"')) + '</div>' +
        '<p class="help">Vul de kloktijd in; de toolkit rekent de zomertijd om. Enscape volgt de zon direct.</p></div>' +
        '<div class="card"><h2>Presets</h2><div class="chips">' + chips + '</div>' +
        '<div class="row"><input type="text" id="sp-name" placeholder="Naam, bijv. Oplevering 15:00"><button class="btn small" data-act="presetSave">Huidige stand opslaan</button></div></div>' +
        '<div class="card"><h2>Locatie</h2><div class="grid2">' +
        field('Plaats', '<select id="s-city" data-change="city">' + opts(d.cities, d.city, d.cities.indexOf(d.city) < 0 ? (d.city || 'Kies een plaats') : null) + '</select>') +
        field('Noordrichting (°)', input('s-north', Math.round(d.north || 0), 'number', ' data-change="north"')) + '</div>' +
        '<p class="help">Draai de noordrichting zo dat de ramen in het model op de echte zon staan (zie bouwtekening).</p>' +
        '<label class="check"><input type="checkbox" data-change="shadows"' + (d.shadows ? ' checked' : '') + '> Schaduwen ook in SketchUp tonen</label></div>';
    },
    acts: {
      timeInput: function () {
        var m = num('s-time', 720);
        document.getElementById('clock').textContent = pad(Math.floor(m / 60)) + ':' + pad(m % 60);
        clearTimeout(sunTimer);
        sunTimer = setTimeout(sendTime, 180);
      },
      timeCommit: function () { clearTimeout(sunTimer); sendTime(); },
      preset: async function (ds) { if (await run('sun.preset.apply', { name: ds.name }, 'Zon: ' + ds.name)) refresh(); },
      presetSave: async function () { if (await run('sun.preset.save', { name: val('sp-name') }, 'Zon-preset opgeslagen')) refresh(); },
      presetDelete: async function (ds) { if (await run('sun.preset.delete', { name: ds.name }, 'Zon-preset verwijderd')) refresh(); },
      city: async function () { if (val('s-city') && await run('sun.location', { city: val('s-city') }, 'Locatie ingesteld')) refresh(); },
      north: function () { run('sun.north', { angle: num('s-north', 0) }, 'Noordrichting ingesteld'); },
      shadows: function (ds, el) { run('sun.shadows', { on: el.checked }); }
    }
  };
  function sendTime() {
    var m = num('s-time', 720);
    var month = num('s-month', 6);
    var day = num('s-day', 21);
    call('sun.time', { month: month, day: day, hour: Math.floor(m / 60), minute: m % 60 }).then(function (d) {
      var lbl = document.getElementById('datelabel');
      if (lbl) lbl.textContent = d.day + ' ' + MONTHS[d.month - 1];
    }).catch(function (e) { toast(e.message, true); });
  }

  // =================================================================
  // SCÈNES
  // =================================================================
  tabs.scenes = {
    action: 'scenes.state',
    render: function (d) {
      var boxes = function (cls, list) {
        if (!list.length) return '<p class="empty">Geen.</p>';
        return list.map(function (n) {
          return '<label class="check"><input type="checkbox" class="' + cls + '" value="' + esc(n) + '" data-change="count"> ' + esc(n) + '</label>';
        }).join('');
      };
      var scenes = d.scenes.length ? d.scenes.map(function (s) {
        var flags = [s.camera ? 'camera' : null, s.sun ? 'zon' : null, s.tags ? 'tags' : null].filter(Boolean).join(' · ');
        return '<div class="item"><input type="checkbox" class="sc-del" value="' + esc(s.name) + '" aria-label="Kies ' + esc(s.name) + '">' +
          '<div class="grow"><div class="name">' + esc(s.name) + (s.name === d.selected ? ' ◂' : '') + '</div><div class="meta">' + flags + '</div></div>' +
          '<button class="btn small" data-act="go" data-name="' + esc(s.name) + '">Ga naar</button>' +
          '<button class="btn small ghost" data-act="update" data-name="' + esc(s.name) + '" title="Huidige camera, zon en tags opslaan in deze scène">Bijwerken</button></div>';
      }).join('') : '<p class="empty">Nog geen scènes.</p>';

      return '<div class="card"><h2>Standaardcamera</h2><div class="grid3">' +
        field('Ooghoogte (mm)', input('c-eye', 1600, 'number')) + field('Vloerpeil (mm)', input('c-floor', 0, 'number')) +
        field('Beeldhoek (°)', input('c-fov', Math.round(d.camera.fov) || 60, 'number')) + '</div>' +
        '<label class="check"><input type="checkbox" id="c-2pt" checked> Tweepuntsperspectief (verticale lijnen recht)</label>' +
        '<div class="row end"><span class="help">Nu: ooghoogte ' + d.camera.eye_mm + ' mm</span><button class="btn primary" data-act="camera">Camera instellen</button></div></div>' +

        '<div class="card"><h2>Scène vastleggen</h2><div class="row"><input type="text" id="sc-name" placeholder="bijv. Woonkamer – vanuit deur"><button class="btn small primary" data-act="add">Toevoegen</button></div>' +
        '<div class="row"><label class="check"><input type="checkbox" id="sc-sun" checked> Zon onthouden</label><label class="check"><input type="checkbox" id="sc-tags" checked> Tags/licht onthouden</label></div></div>' +

        '<div class="card"><h2>Combinaties genereren <span class="count" id="gen-count">0 scènes</span></h2>' +
        '<p class="help">Kies standpunten en wat je wilt variëren. Elke combinatie wordt een scène; render ze daarna in één keer met <b>batch-rendering</b> in Enscape.</p>' +
        '<div class="grid2"><div class="field"><span>Standpunten (scènes)</span>' + boxes('g-base', d.scenes.map(function (s) { return s.name; })) + '</div>' +
        '<div class="field"><span>Zon-presets</span>' + boxes('g-sun', d.sun_presets) + '</div>' +
        '<div class="field"><span>Lichtscènes</span>' + boxes('g-light', d.light_presets) + '</div>' +
        '<div class="field"><span>Tag-presets</span>' + boxes('g-tag', d.tag_presets) + '</div></div>' +
        '<div class="row end"><button class="btn primary" data-act="generate">Scènes maken</button></div></div>' +

        '<div class="card"><h2>Scènes <span class="count">' + d.scenes.length + '</span></h2>' + scenes +
        (d.scenes.length ? '<div class="row end"><button class="btn small danger" data-act="del">Aangevinkte verwijderen</button></div>' : '') + '</div>';
    },
    acts: {
      camera: async function () {
        if (await run('scenes.camera', { eye_mm: num('c-eye', 1600), floor_mm: num('c-floor', 0), fov: num('c-fov', 60), two_point: checked('c-2pt') }, 'Camera ingesteld')) refresh();
      },
      add: async function () {
        if (await run('scenes.add', { name: val('sc-name'), sun: checked('sc-sun'), tags: checked('sc-tags') }, 'Scène toegevoegd')) refresh();
      },
      count: function () {
        var n = function (c) { return document.querySelectorAll('.' + c + ':checked').length; };
        var total = n('g-base') * Math.max(1, n('g-sun')) * Math.max(1, n('g-light')) * Math.max(1, n('g-tag'));
        document.getElementById('gen-count').textContent = plural(n('g-base') ? total : 0, 'scène', 'scènes');
      },
      generate: async function () {
        var pick = function (c) { return Array.prototype.map.call(document.querySelectorAll('.' + c + ':checked'), function (x) { return x.value; }); };
        var r = await run('scenes.generate', { bases: pick('g-base'), suns: pick('g-sun'), lights: pick('g-light'), tagsets: pick('g-tag') },
          function (res) { return plural(res.created.length, 'scène', 'scènes') + ' gemaakt'; });
        if (r) refresh();
      },
      go: async function (ds) { if (await run('scenes.go', { name: ds.name })) refresh(); },
      update: async function (ds) { if (await run('scenes.update', { name: ds.name }, 'Scène bijgewerkt')) refresh(); },
      del: async function () {
        var names = Array.prototype.map.call(document.querySelectorAll('.sc-del:checked'), function (x) { return x.value; });
        if (!names.length) { toast('Vink eerst scènes aan.', true); return; }
        if (await run('scenes.delete', { names: names }, plural(names.length, 'scène', 'scènes') + ' verwijderd')) refresh();
      }
    }
  };

  // =================================================================
  // TAGS
  // =================================================================
  tabs.tags = {
    action: 'tags.state',
    render: function (d) {
      var f = ui.tagFilter.toLowerCase();
      var list = d.tags.filter(function (t) { return !f || t.name.toLowerCase().indexOf(f) >= 0; }).map(function (t) {
        return '<div class="toggle-row"><label><input type="checkbox" data-change="toggle" data-name="' + esc(t.name) + '"' + (t.visible ? ' checked' : '') + '>' +
          '<span>' + esc(t.name) + '</span></label>' + (t.light ? '<span class="meta">licht</span>' : '') + '</div>';
      }).join('') || '<p class="empty">Geen tags gevonden.</p>';
      var chips = d.presets.map(function (p) {
        return '<span class="chip"><button data-act="apply" data-name="' + esc(p.name) + '">' + esc(p.name) + '</button>' +
          '<button class="x" data-act="del" data-name="' + esc(p.name) + '" aria-label="Verwijder ' + esc(p.name) + '">×</button></span>';
      }).join('');
      return '<div class="card"><h2>Presets</h2>' + (chips ? '<div class="chips">' + chips + '</div>' : '<p class="empty">Bijvoorbeeld "Leeg", "Gemeubileerd", "Optie kast B" of "Plafond uit".</p>') +
        '<div class="row"><input type="text" id="tp-name" placeholder="Naam preset"><button class="btn small" data-act="save">Huidige stand opslaan</button></div></div>' +
        '<div class="card"><h2>Tags <span class="count">' + d.tags.length + '</span></h2>' +
        '<div class="row"><input type="text" id="t-filter" placeholder="Zoeken" value="' + esc(ui.tagFilter) + '" data-input="filter"><button class="btn small" data-act="all">Alles tonen</button></div>' +
        '<div id="tag-list">' + list + '</div></div>' +
        '<div class="card"><h2>Tag toewijzen</h2><div class="row"><input type="text" id="t-new" list="taglist" placeholder="Tagnaam"><datalist id="taglist">' +
        d.tags.map(function (t) { return '<option value="' + esc(t.name) + '">'; }).join('') + '</datalist>' +
        '<button class="btn small" data-act="assign">Aan selectie geven</button></div></div>';
    },
    acts: {
      toggle: function (ds, el) { run('tags.toggle', { name: ds.name, visible: el.checked }); },
      all: async function () { if (await run('tags.showall', {}, 'Alle tags zichtbaar')) refresh(); },
      filter: function (ds, el) {
        ui.tagFilter = el.value;
        var html = tabs.tags.render(tabs.tags.data);
        var tmp = document.createElement('div');
        tmp.innerHTML = html;
        document.getElementById('tag-list').innerHTML = tmp.querySelector('#tag-list').innerHTML;
      },
      assign: async function () { if (await run('tags.assign', { name: val('t-new') }, 'Tag toegewezen')) refresh(); },
      save: async function () { if (await run('tags.preset.save', { name: val('tp-name') }, 'Preset opgeslagen')) refresh(); },
      apply: async function (ds) { if (await run('tags.preset.apply', { name: ds.name }, 'Preset "' + ds.name + '"')) refresh(); },
      del: async function (ds) { if (await run('tags.preset.delete', { name: ds.name }, 'Preset verwijderd')) refresh(); }
    }
  };

  // =================================================================
  // KASTEN
  // =================================================================
  var previewTimer = null;
  function cabinetParams() {
    return {
      type: val('k-type'), width: num('k-w', 1200), height: num('k-h', 720), depth: num('k-d', 600), thickness: num('k-t', 18),
      plinth: num('k-pl', 100), plinth_recess: num('k-pr', 50), sections: num('k-sec', 2), front: val('k-front'),
      drawers: num('k-dr', 3), shelves: num('k-sh', 1), gap: num('k-gap', 3), handle: val('k-handle'), back: num('k-back', 8),
      mat_body: val('k-mb'), mat_front: val('k-mf'), mat_plinth: val('k-mp'), mat_handle: val('k-mh')
    };
  }

  tabs.kasten = {
    action: 'cabinets.state',
    render: function (d) {
      var p = Object.assign({}, d.defaults, d.selected || {});
      var shelf = p.type === 'wandplank';
      var mats = function (id, v) { return '<select id="' + id + '" data-change="preview">' + opts(d.materials, v, '— geen —') + '</select>'; };
      return (d.selected ? '<div class="card" style="border-color:var(--accent)"><h2>Geselecteerde kast</h2>' +
          '<p class="help">De maten van de geselecteerde kast zijn hieronder geladen. Pas aan en klik <b>Bijwerken</b>.' +
          (d.selected_count > 1 ? ' Er zijn ' + d.selected_count + ' kopieën van deze kast.' : '') + '</p>' +
          (d.selected_count > 1 ? '<label class="check"><input type="checkbox" id="k-all"> Alle ' + d.selected_count + ' kopieën bijwerken</label>' : '') +
          '<div class="row end"><button class="btn primary" data-act="update">Bijwerken</button></div></div>' : '') +
        '<div class="card"><h2>' + (shelf ? 'Wandplank' : 'Kast') + '</h2>' +
        '<div class="row">' + '<select id="k-type" data-change="typeChange" style="width:auto">' + opts([{ value: 'kast', label: 'Kast' }, { value: 'wandplank', label: 'Wandplank' }], p.type) + '</select></div>' +
        '<div class="grid3">' +
        field('Breedte (mm)', input('k-w', p.width, 'number', ' data-input="preview"')) +
        (shelf ? '' : field('Hoogte (mm)', input('k-h', p.height, 'number', ' data-input="preview"'))) +
        field('Diepte (mm)', input('k-d', p.depth, 'number', ' data-input="preview"')) +
        field('Plaatdikte (mm)', input('k-t', p.thickness, 'number', ' data-input="preview"')) +
        (shelf ? '' :
          field('Vakken', input('k-sec', p.sections, 'number', ' min="1" data-input="preview"')) +
          field('Fronten', '<select id="k-front" data-change="preview">' + opts([{ value: 'deuren', label: 'Deuren' }, { value: 'laden', label: 'Laden' }, { value: 'open', label: 'Open' }], p.front) + '</select>') +
          field('Laden per vak', input('k-dr', p.drawers, 'number', ' min="1" data-input="preview"')) +
          field('Legplanken per vak', input('k-sh', p.shelves, 'number', ' min="0" data-input="preview"')) +
          field('Greep', '<select id="k-handle" data-change="preview">' + opts([{ value: 'staaf', label: 'Staafgreep' }, { value: 'knop', label: 'Knop' }, { value: 'geen', label: 'Greeploos' }], p.handle) + '</select>') +
          field('Plint (mm, 0 = zwevend)', input('k-pl', p.plinth, 'number', ' data-input="preview"')) +
          field('Plint terug (mm)', input('k-pr', p.plinth_recess, 'number', ' data-input="preview"')) +
          field('Voeg (mm)', input('k-gap', p.gap, 'number', ' data-input="preview"')) +
          field('Achterwand (mm)', input('k-back', p.back, 'number', ' data-input="preview"'))) +
        '</div>' +
        '<div class="preview" id="k-preview" aria-label="Vooraanzicht"></div>' +
        '<div class="grid2">' + field(shelf ? 'Materiaal' : 'Corpus', mats('k-mb', p.mat_body)) +
        (shelf ? '' : field('Fronten', mats('k-mf', p.mat_front)) + field('Plint', mats('k-mp', p.mat_plinth)) + field('Grepen', mats('k-mh', p.mat_handle))) + '</div>' +
        '<div class="row end"><button class="btn primary" data-act="create">Maken en plaatsen</button></div>' +
        '<p class="help">Na het maken hangt de kast aan je cursor: klik om hem neer te zetten (oorsprong linksvoor-onder).</p></div>' +

        '<div class="card"><h2>Plinten</h2><p class="help">Selecteer wandvlakken die tot de vloer lopen.</p><div class="grid3">' +
        field('Hoogte (mm)', input('pl-h', 70, 'number')) + field('Dikte (mm)', input('pl-t', 12, 'number')) +
        field('Materiaal', '<select id="pl-m">' + opts(d.materials, '', '— geen —') + '</select>') + '</div>' +
        '<label class="check"><input type="checkbox" id="pl-flip"> Andere kant van de wand</label>' +
        '<div class="row end"><button class="btn primary" data-act="skirting">Plinten maken</button></div></div>';
    },
    after: function () { drawPreview(); },
    acts: {
      preview: function () { clearTimeout(previewTimer); previewTimer = setTimeout(drawPreview, 150); },
      typeChange: function () {
        var d = tabs.kasten.data;
        d.selected = Object.assign({}, d.selected || {}, cabinetParams());
        view.innerHTML = tabs.kasten.render(d);
        drawPreview();
      },
      create: function () { run('cabinets.create', { params: cabinetParams() }, function (r) { return r.name + ': klik om te plaatsen'; }); },
      update: async function () {
        if (await run('cabinets.update', { params: cabinetParams(), all: checked('k-all') }, 'Kast bijgewerkt')) refresh();
      },
      skirting: function () {
        run('cabinets.skirting', { height: num('pl-h', 70), thickness: num('pl-t', 12), material: val('pl-m'), flip: checked('pl-flip') },
          function (r) { return plural(r.created, 'plint', 'plinten') + ' gemaakt'; });
      }
    }
  };

  // Vooraanzicht van de kast (x horizontaal, z verticaal), op schaal.
  async function drawPreview() {
    var box = document.getElementById('k-preview');
    if (!box) return;
    var parts;
    try { parts = await call('cabinets.preview', { params: cabinetParams() }); } catch (e) {
      box.innerHTML = '<p class="help">' + esc(e.message) + '</p>';
      return;
    }
    var maxX = 0, maxZ = 0, minY = 0;
    parts.forEach(function (p) { maxX = Math.max(maxX, p.x + p.w); maxZ = Math.max(maxZ, p.z + p.h); minY = Math.min(minY, p.y); });
    var pad = 40, W = maxX + pad * 2, H = maxZ + pad * 2;
    // Van achter naar voor tekenen zodat fronten en grepen bovenop liggen.
    var order = { back: 0, body: 1, plinth: 2, front: 3, handle: 4 };
    var fill = { back: 'var(--line)', body: 'var(--panel)', plinth: 'var(--muted)', front: 'var(--accent-soft)', handle: 'var(--ink)' };
    var rects = parts.slice().sort(function (a, b) { return order[a.role] - order[b.role]; }).map(function (p) {
      return '<rect x="' + (p.x + pad) + '" y="' + (H - pad - p.z - p.h) + '" width="' + p.w + '" height="' + p.h + '" fill="' + fill[p.role] +
        '" stroke="var(--ink)" stroke-width="' + (W / 400) + '" vector-effect="non-scaling-stroke"><title>' + esc(p.name) + '</title></rect>';
    }).join('');
    var label = Math.round(maxX) + ' × ' + Math.round(maxZ) + ' mm';
    box.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Vooraanzicht ' + label + '">' +
      '<line x1="0" x2="' + W + '" y1="' + (H - pad) + '" y2="' + (H - pad) + '" stroke="var(--muted)" stroke-width="1" vector-effect="non-scaling-stroke"/>' +
      rects + '</svg><div class="help" style="text-align:center">' + label + ' · ' + parts.length + ' onderdelen</div>';
  }

  // =================================================================
  // CHECK
  // =================================================================
  var LEVEL = { ok: ['ok', 'In orde'], info: ['info', 'Info'], 'let op': ['warn', 'Let op'], fout: ['err', 'Fout'] };
  tabs.check = {
    action: 'selection',
    render: function () {
      var r = ui.lastCheck;
      var issues = r ? r.issues.map(function (i) {
        var lv = LEVEL[i.level] || LEVEL.info;
        return '<div class="issue"><span class="pill ' + lv[0] + '">' + lv[1] + '</span>' +
          '<div class="t">' + esc(i.title) + (i.count ? ' <span class="meta">(' + i.count + ')</span>' : '') + '</div>' +
          '<div class="d">' + esc(i.detail) + '</div>' +
          (i.can_select || i.can_fix ? '<div class="row">' + (i.can_select ? '<button class="btn small" data-act="select" data-id="' + i.id + '">Selecteer</button>' : '') +
            (i.can_fix ? '<button class="btn small primary" data-act="fix" data-id="' + i.id + '">Herstellen</button>' : '') + '</div>' : '') + '</div>';
      }).join('') : '<p class="empty">Nog niet gecontroleerd.</p>';
      var stats = r ? '<p class="help">' + r.stats.faces + ' vlakken · ' + r.stats.materials + ' materialen · ' + r.stats.definitions + ' componenten · ' + r.stats.scenes + ' scènes</p>' : '';
      return '<div class="card"><h2>Render-check</h2><p class="help">Vindt wat in Enscape vaak misgaat: omgedraaide vlakken, flikkerende vlakken, te zware texturen en lampen die uit staan.</p>' +
        '<div class="row end"><button class="btn primary" data-act="run">' + (r ? 'Opnieuw controleren' : 'Controle starten') + '</button></div>' + stats + '</div>' +
        '<div class="card"><h2>Resultaat</h2>' + issues + '</div>' +
        '<div class="card"><h2>Opschonen</h2><p class="help">Verwijdert ongebruikte componenten, materialen, tags en stijlen. Het bestand wordt lichter; met Ctrl+Z draai je het terug.</p>' +
        '<div class="row end"><button class="btn' + (ui.purgeArmed ? ' primary' : '') + '" data-act="purge">' + (ui.purgeArmed ? 'Klik nogmaals om op te schonen' : 'Model opschonen') + '</button></div></div>';
    },
    acts: {
      run: async function (ds, el) {
        el.disabled = true; el.textContent = 'Bezig met controleren…';
        var r = await run('check.run', {});
        if (r) ui.lastCheck = r;
        refresh();
      },
      select: function (ds) { run('check.select', { id: ds.id }, function (r) { return plural(r.selected, 'object', 'objecten') + ' geselecteerd'; }); },
      fix: async function (ds) {
        var r = await run('check.fix', { id: ds.id }, 'Hersteld');
        if (r) { ui.lastCheck = r; refresh(); }
      },
      purge: async function () {
        if (!ui.purgeArmed) { ui.purgeArmed = true; refresh(); setTimeout(function () { ui.purgeArmed = false; if (current === 'check') refresh(); }, 5000); return; }
        ui.purgeArmed = false;
        var r = await run('check.purge', {});
        if (r) {
          var parts = Object.keys(r.removed).filter(function (k) { return r.removed[k] > 0; }).map(function (k) { return r.removed[k] + ' ' + k; });
          toast(parts.length ? 'Verwijderd: ' + parts.join(', ') : 'Er was niets ongebruikts');
        }
        refresh();
      }
    }
  };

  // =================================================================
  // MATERIALEN
  // =================================================================
  tabs.materialen = {
    action: 'materials.state',
    render: function (d) {
      var ls = ui.libSearch.toLowerCase();
      var lib = d.folder ? (d.library.filter(function (m) { return !ls || (m.group + ' ' + m.name).toLowerCase().indexOf(ls) >= 0; }).slice(0, 200).map(function (m) {
        return '<label class="check item"><input type="checkbox" class="lib-pick" value="' + esc(m.path) + '"><span class="grow"><span class="name">' + esc(m.name) + '</span>' +
          (m.group ? ' <span class="meta">' + esc(m.group) + '</span>' : '') + '</span></label>';
      }).join('') || '<p class="empty">Geen .skm-bestanden gevonden.</p>') : '<p class="empty">Kies een map met .skm-bestanden, bijvoorbeeld op de bureauserver.</p>';

      var ms = ui.matSearch.toLowerCase();
      var mats = d.materials.filter(function (m) { return !ms || m.label.toLowerCase().indexOf(ms) >= 0; }).map(function (m) {
        var bg = m.thumb ? 'background-image:url(' + m.thumb + ')' : 'background:' + m.color;
        return '<div class="mat" data-act="pickMat" data-name="' + esc(m.name) + '" aria-current="' + (ui.currentMat === m.name) + '">' +
          '<span class="sw" style="' + bg + '"></span><div class="grow"><div class="name" title="' + esc(m.label) + '">' + esc(m.label) + '</div>' +
          '<div class="meta">' + (m.texture ? m.texture.w_mm + '×' + m.texture.h_mm + ' mm' : esc(m.color)) + (m.enscape ? ' · E' : '') + '</div></div></div>';
      }).join('') || '<p class="empty">Geen materialen.</p>';

      var cur = d.materials.filter(function (m) { return m.name === ui.currentMat; })[0];
      var curCard = cur ? '<div class="card"><h2>' + esc(cur.label) + '</h2>' +
        (cur.texture ? '<p class="help">Textuur ' + cur.texture.px + ' px, nu ' + cur.texture.w_mm + ' × ' + cur.texture.h_mm + ' mm in het model.</p>' +
          '<div class="row"><span class="help">Echte breedte</span><input type="number" id="m-w" value="' + cur.texture.w_mm + '" style="width:90px"> mm' +
          '<button class="btn small" data-act="size">Toepassen</button></div>' : '<p class="help">Effen kleur ' + esc(cur.color) + '.</p>') +
        '<div class="row"><button class="btn small primary" data-act="paint">Op selectie toepassen</button>' +
        '<button class="btn small" data-act="export"' + (d.folder ? '' : ' disabled title="Kies eerst een bibliotheekmap"') + '>Naar bibliotheek exporteren</button></div></div>' : '';

      return '<div class="card"><h2>Bibliotheek <span class="count">' + (d.folder ? d.library.length : '') + '</span></h2>' +
        '<div class="row"><span class="help grow" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(d.folder) + '">' + esc(d.folder || 'Geen map gekozen') + '</span>' +
        '<button class="btn small" data-act="folder">Map kiezen</button></div>' +
        (d.folder ? '<input type="text" id="lib-search" placeholder="Zoeken in bibliotheek" value="' + esc(ui.libSearch) + '" data-change="libSearch">' : '') +
        '<div class="list" style="max-height:220px;overflow:auto">' + lib + '</div>' +
        (d.folder ? '<div class="row end"><button class="btn small primary" data-act="load">Aangevinkte laden in model</button></div>' : '') + '</div>' +
        curCard +
        '<div class="card"><h2>In dit model <span class="count">' + d.materials.length + '</span></h2>' +
        '<input type="text" id="mat-search" placeholder="Zoeken" value="' + esc(ui.matSearch) + '" data-change="matSearch">' +
        '<div class="mats">' + mats + '</div><p class="help">E = materiaal heeft Enscape-instellingen. Klik op een materiaal voor textuurmaat, toepassen en exporteren.</p></div>' +
        '<details class="card"><summary>Nieuw effen materiaal</summary><div class="row"><input type="text" id="nm-name" placeholder="bijv. Lak RAL 9010">' +
        '<input type="color" id="nm-color" value="#e9e6df" aria-label="Kleur"><button class="btn small" data-act="create">Maken</button></div></details>';
    },
    acts: {
      folder: async function () { if (await run('materials.folder', {})) refresh(); },
      libSearch: function (ds, el) { ui.libSearch = el.value; refresh(); },
      matSearch: function (ds, el) { ui.matSearch = el.value; refresh(); },
      load: async function () {
        var paths = Array.prototype.map.call(document.querySelectorAll('.lib-pick:checked'), function (x) { return x.value; });
        if (!paths.length) { toast('Vink eerst materialen aan.', true); return; }
        if (await run('materials.load', { paths: paths }, function (r) { return plural(r.loaded.length, 'materiaal', 'materialen') + ' geladen'; })) refresh();
      },
      pickMat: function (ds) { ui.currentMat = ui.currentMat === ds.name ? null : ds.name; refresh(); },
      size: async function () { if (await run('materials.size', { name: ui.currentMat, width_mm: num('m-w', 0) }, 'Textuurmaat aangepast')) refresh(); },
      paint: function () { run('materials.paint', { name: ui.currentMat }, function (r) { return 'Toegepast op ' + plural(r.painted, 'object', 'objecten'); }); },
      export: async function () {
        if (await run('materials.export', { names: [ui.currentMat] }, function (r) { return r.saved.length ? 'Opgeslagen als ' + r.saved[0] : 'Niet opgeslagen'; })) refresh();
      },
      create: async function () {
        if (await run('materials.create', { name: val('nm-name'), color: val('nm-color') }, 'Materiaal gemaakt')) refresh();
      }
    }
  };

  // ---------- publieke kant voor Ruby ----------
  window.App = {
    reply: function (id, ok, wrapped) {
      var p = pending[id];
      if (!p) return;
      delete pending[id];
      if (ok) p.resolve(wrapped.r); else p.reject(new Error(wrapped.r));
    },
    event: function (name, payload) {
      if (name === 'selection') {
        renderSelection(payload);
        if (current === 'licht' || current === 'kasten') refresh(current === 'licht');
      } else if (name === 'model' || name === 'lights.changed') {
        if (name === 'model') { ui.lastCheck = null; ui.currentMat = null; }
        refresh();
        call('selection').then(renderSelection).catch(function () {});
      }
    },
    openTab: openTab
  };

  openTab('licht');
  call('selection').then(renderSelection).catch(function () {});
  if (window.sketchup && window.sketchup.ready) window.sketchup.ready();
})();
