// Grundbausteine: Kategorien, Küchengeräte (mit Symbolen), Mengen umrechnen und anzeigen,
// Zutaten-Zeilen einlesen. Reine Logik ohne Speicher – wird von allen anderen Dateien benutzt.

export const CATS = [
  { id: 'haupt', name: 'Hauptgerichte', emoji: '🍝' },
  { id: 'backen', name: 'Backen & Süßes', emoji: '🧁' },
  { id: 'fruehstueck', name: 'Frühstück & Snacks', emoji: '🥞' },
  { id: 'gesund', name: 'Gesund & Gemüse', emoji: '🥦' },
];
export const CAT_IDS = CATS.map((c) => c.id);
export const catOf = (id) => CATS.find((c) => c.id === id) || CATS[0];

export const LEVELS = { 1: 'Leicht', 2: 'Mittel', 3: 'Knifflig' };

// Symbole als einfache Strichzeichnungen (viewBox 0 0 48 48, Farbe = currentColor).
export const DEVICES = {
  ofen: { name: 'Backofen', svg: '<rect x="6" y="6" width="36" height="36" rx="4"/><line x1="6" y1="15" x2="42" y2="15"/><circle cx="13" cy="10.5" r="1.6"/><circle cx="19" cy="10.5" r="1.6"/><rect x="12" y="21" width="24" height="15" rx="2"/><line x1="16" y1="25" x2="32" y2="25"/>' },
  herd: { name: 'Herdplatte', svg: '<rect x="5" y="5" width="38" height="38" rx="5"/><circle cx="17" cy="17" r="6.5"/><circle cx="31.5" cy="31.5" r="7.5"/><circle cx="32" cy="16" r="4"/><circle cx="16" cy="32" r="4"/>' },
  handruehrer: { name: 'Handrührgerät', svg: '<path d="M7 13h27a6.5 6.5 0 0 1 0 13H7z"/><path d="M13 13V8h15v5"/><line x1="17" y1="26" x2="17" y2="38"/><line x1="26" y1="26" x2="26" y2="38"/><path d="M14 38a3 3 0 0 0 6 0M23 38a3 3 0 0 0 6 0"/>' },
  standmixer: { name: 'Standmixer', svg: '<path d="M12 5h24l-3 24H15z"/><rect x="11" y="29" width="26" height="14" rx="2.5"/><circle cx="24" cy="36" r="2.2"/><line x1="15" y1="13" x2="33" y2="13"/>' },
  puerierstab: { name: 'Pürierstab', svg: '<rect x="18.5" y="3" width="11" height="20" rx="4.5"/><line x1="24" y1="23" x2="24" y2="36"/><path d="M15.5 36h17l-3 8h-11z"/><line x1="21" y1="9" x2="27" y2="9"/>' },
  wasserkocher: { name: 'Wasserkocher', svg: '<path d="M12 16h22l3 26H9z"/><path d="M34.5 20H38a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4h-2"/><path d="M15 16l2.5-7h11l2.5 7"/><line x1="12" y1="34" x2="34" y2="34"/>' },
  mikrowelle: { name: 'Mikrowelle', svg: '<rect x="4" y="9" width="40" height="30" rx="3"/><rect x="9" y="14" width="22" height="20" rx="2"/><line x1="37" y1="15" x2="37" y2="19"/><circle cx="37" cy="28" r="2"/>' },
  kuehlschrank: { name: 'Kühlschrank', svg: '<rect x="11" y="4" width="26" height="40" rx="3"/><line x1="11" y1="18" x2="37" y2="18"/><line x1="16" y1="9" x2="16" y2="14"/><line x1="16" y1="23" x2="16" y2="30"/>' },
};
export const DEVICE_IDS = Object.keys(DEVICES);

export function devIcon(type, cls = 'dicon') {
  const d = DEVICES[type];
  return d ? `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${d.svg}</svg>` : '';
}

// Herd-Hitze: Anteil an der höchsten Stufe. Wird auf die Stufen des eigenen Herds umgerechnet.
export const HEAT = {
  niedrig: ['Kleine Hitze', 0.3],
  mittel: ['Mittlere Hitze', 0.55],
  mittelhoch: ['Mittlere bis hohe Hitze', 0.72],
  hoch: ['Hohe Hitze', 0.9],
};

// Was im Geräte-Kasten steht: { name, main, subs }.
// prefs: { herdMax, ovenMode: 'umluft' | 'ou' }
export function deviceInfo(dev, prefs) {
  const d = DEVICES[dev.type] || { name: dev.type };
  const out = { name: d.name, main: '', subs: [] };
  if (dev.type === 'ofen' && dev.temp) {
    const u = prefs.ovenMode === 'umluft';
    out.main = u ? `${dev.temp - 20} °C Umluft` : `${dev.temp} °C Ober-/Unterhitze`;
    out.subs.push(u ? `oder ${dev.temp} °C Ober-/Unterhitze` : `oder ${dev.temp - 20} °C Umluft`);
  } else if (dev.type === 'herd' && HEAT[dev.heat]) {
    const [label, f] = HEAT[dev.heat];
    const max = prefs.herdMax || 9;
    out.main = label;
    out.subs.push(`Stufe ${Math.max(1, Math.min(max, Math.round(max * f)))} von ${max}`);
  }
  if (dev.text) {
    if (out.main) out.subs.unshift(dev.text);
    else out.main = dev.text;
  }
  return out;
}

// ---------- Mengen ----------

const FRAC = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
const comma = (x) => String(x).replace('.', ',');

// Zahl schön schreiben: 1.5 → „1½“, 0.25 → „¼“, 2.3 → „2,3“
export function numText(x) {
  const w = Math.floor(x + 1e-9);
  const r = Math.round((x - w) * 100) / 100;
  if (r === 0) return String(w);
  if (FRAC[r]) return (w ? String(w) : '') + FRAC[r];
  return comma(Math.round(x * 10) / 10);
}

const UNIT_PLURAL = { Dose: 'Dosen', Tasse: 'Tassen', Scheibe: 'Scheiben', Prise: 'Prisen', Zehe: 'Zehen', Glas: 'Gläser' };

// Menge für einen Faktor runden. Gibt [Zahl als Text, Einheit] zurück.
// fine: auch ganze Stücke auf Viertel genau (wenn das Gewicht dabeisteht, z. B. „¼ Kürbis (etwa 250 g)“)
export function scaleAmount(a, u, f, fine = false) {
  if (a == null) return ['', u];
  if (f === 1 || u === 'Prise') return [numText(a), u];
  let x = a * f;
  if (u === 'kg' && x < 1) { u = 'g'; x *= 1000; }
  if (u === 'l' && x < 1) { u = 'ml'; x *= 1000; }
  if (u === 'g' || u === 'ml') {
    if (x >= 300) x = Math.round(x / 10) * 10;
    else if (x >= 20) x = Math.round(x / 5) * 5;
    else if (x >= 2) x = Math.round(x);
    else x = Math.round(x * 10) / 10;
    return [comma(x), u];
  }
  if (u === 'kg' || u === 'l') return [comma(Math.round(x * 10) / 10), u];
  // Stück, EL, TL, Dose …: auf halbe runden, ab 5 auf ganze. Kleine Löffel- und Dosenmengen auf Viertel.
  if (x >= 5) x = Math.round(x);
  else if (fine || (u && x < 1)) x = Math.max(0.25, Math.round(x * 4) / 4);
  else x = Math.max(0.5, Math.round(x * 2) / 2);
  return [numText(x), u];
}

// Angebrochene Päckchen kann niemand abmessen – dafür gibt es gestrichene Teelöffel (1 Päckchen = … TL).
const PACK_TL = { Backpulver: 4, Vanillezucker: 2 };
function packText(a, n, inStep) {
  const per = PACK_TL[n.split(' ')[0]];
  if (!per) return '';
  let tl = a * per;
  tl = tl < 1 ? Math.max(0.25, Math.round(tl * 4) / 4) : Math.round(tl * 2) / 2;
  const packs = Math.floor(tl / per);
  const rest = tl - packs * per;
  return [packs ? `${packs} Pck.` : '', rest ? `${numText(rest)} ${rest > 1 ? 'gestrichene' : inStep ? 'gestrichenen' : 'gestrichener'} TL` : ''].filter(Boolean).join(' und ') + ' ' + n;
}

// Gewicht in der Klammer, z. B. „400 g“ oder „etwa 1 kg“
const WEIGHT = /^((?:etwa|ca\.)\s+)?(\d+(?:[.,]\d+)?)\s*(g|kg|ml|l)$/;

// Klammer passend zur Menge: „½ Dose Tomaten (200 g)“. Ist unklar, worauf sie sich bezieht, fällt sie weg.
function scaleNote(note, a, f) {
  const m = note.match(WEIGHT);
  if (f === 1 || !m) return note;
  if (a != null && a !== 1) return '';
  const [amt, u] = scaleAmount(Number(m[2].replace(',', '.')), m[3], f);
  return `${a != null && f > 1 ? 'zusammen ' : ''}${m[1] || ''}${amt} ${u}`;
}

// „Tomaten (400 g)“ → ['Tomaten', '400 g'] (eigene Rezepte haben die Klammer im Namen)
function splitNote(n) {
  const m = n.match(/^(.*\S)\s*\(([^()]*)\)$/);
  return m ? [m[1], m[2].trim()] : [n, ''];
}

// Zutat als Text, z. B. „2 Eier“, „1½ EL Öl“, „Salz und Pfeffer“.
// g: { a: Menge|null, u: Einheit, n: Name, p?: Mehrzahl, x?: Hinweis }
export function ingText(g, f = 1, withNote = true) {
  if (f !== 1 && !g.x) {
    const [n, x] = splitNote(g.n);
    if (WEIGHT.test(x)) return ingText({ a: g.a, u: g.u, n, x }, f, true);
  }
  if (f !== 1 && g.u === 'Pck.' && g.a != null) {
    const t = packText(g.a * f, g.n, !withNote);
    if (t) return t;
  }
  const [amt, u0] = scaleAmount(g.a, g.u || '', f, !!g.x && WEIGHT.test(g.x));
  const many = g.a != null && g.a * f > 1;
  const u = many && UNIT_PLURAL[u0] ? UNIT_PLURAL[u0] : u0;
  const name = many && g.p ? g.p : g.n;
  const main = [amt, u, name].filter(Boolean).join(' ');
  const note = withNote && g.x ? scaleNote(g.x, g.a, f) : '';
  return note ? `${main} (${note})` : main;
}

// ---------- Einkaufen ----------

// Davon kauft man nur ganze Stück: aus ½ Dose wird 1 Dose.
const WHOLE = ['', 'Pck.', 'Dose', 'Bund', 'Glas', 'Becher'];

// Zutat fürs Einkaufen: genaue Menge (noch nicht gerundet), Hinweis getrennt vom Namen
export function shopIng(g, f = 1) {
  const [n, x] = g.x ? [g.n, g.x] : splitNote(g.n);
  const out = { a: g.a == null ? null : g.u === 'Prise' ? g.a : g.a * f, u: g.u || '', n };
  if (g.p) out.p = g.p;
  if (x) out.x = x;
  return out;
}

export function shopText(s) {
  let amt = '', u = s.u, many = false, note = s.x || '';
  if (s.a != null) {
    let a = s.a;
    if (WHOLE.includes(u)) {
      a = Math.ceil(a - 1e-6);
      if (a > 1 && WEIGHT.test(note)) note = 'je ' + note;
      amt = String(a);
    } else if (u === 'g' || u === 'ml' || u === 'kg' || u === 'l') {
      const big = u === 'g' || u === 'kg' ? 'kg' : 'l';
      const small = big === 'kg' ? 'g' : 'ml';
      if (u === big) a *= 1000;
      a = Math.round(a * 100) / 100;
      if (a >= 1000 && a % 100 === 0) { amt = comma(a / 1000); u = big; }
      else { amt = String(Number.isInteger(a) ? a : Math.ceil(a)); u = small; }
    } else {
      amt = Number.isInteger(a * 4) ? numText(a) : scaleAmount(a, u, 1 + 1e-9)[0];
    }
    many = a > 1;
  }
  const main = [amt, many && UNIT_PLURAL[u] ? UNIT_PLURAL[u] : u, many && s.p ? s.p : s.n].filter(Boolean).join(' ');
  return note ? `${main} (${note})` : main;
}

// Gleiche Zutaten zusammenzählen. entries: [{ g, id, from }], canon(name) → { n, p } oder null.
// Ergebnis nach Name sortiert: [{ g, ids, from: [Rezepte] }]
export function mergeShop(entries, canon) {
  const map = new Map();
  for (const e of entries) {
    const g = Object.assign({}, e.g, canon(e.g.n) || {});
    if (g.a != null && g.u === 'kg') { g.a *= 1000; g.u = 'g'; }
    if (g.a != null && g.u === 'l') { g.a *= 1000; g.u = 'ml'; }
    const key = [fold(g.n), g.u, g.a == null ? 'ohne' : 'mit'].join('|');
    const old = map.get(key);
    if (!old) { map.set(key, { g, ids: [e.id], from: e.from ? [e.from] : [] }); continue; }
    if (g.a != null) old.g.a += g.a;
    if (old.g.x !== g.x) delete old.g.x;
    old.ids.push(e.id);
    if (e.from && !old.from.includes(e.from)) old.from.push(e.from);
  }
  return [...map.values()].sort((a, b) => a.g.n.localeCompare(b.g.n, 'de') || a.g.u.localeCompare(b.g.u, 'de'));
}

// ---------- Zutaten-Zeilen einlesen (eigene Rezepte) ----------

const UNITS = {
  g: 'g', gr: 'g', 'gr.': 'g', gramm: 'g', kg: 'kg', kilo: 'kg', ml: 'ml', l: 'l', liter: 'l',
  el: 'EL', 'el.': 'EL', esslöffel: 'EL', tl: 'TL', 'tl.': 'TL', teelöffel: 'TL',
  prise: 'Prise', prisen: 'Prise', pck: 'Pck.', 'pck.': 'Pck.', päckchen: 'Pck.', packung: 'Pck.', pkg: 'Pck.', 'pkg.': 'Pck.',
  dose: 'Dose', dosen: 'Dose', becher: 'Becher', bund: 'Bund', tasse: 'Tasse', tassen: 'Tasse',
  msp: 'Msp.', 'msp.': 'Msp.', handvoll: 'Handvoll', scheibe: 'Scheibe', scheiben: 'Scheibe',
  glas: 'Glas', gläser: 'Glas', stück: 'Stück', stk: 'Stück', 'stk.': 'Stück', zehe: 'Zehe', zehen: 'Zehe',
};
const UNICODE_FRAC = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

function parseNum(s) {
  const mixed = s.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  s = s.replace(/\s+/g, '');
  const uf = s.match(/^(\d*)([½¼¾])$/);
  if (uf) return (uf[1] ? Number(uf[1]) : 0) + UNICODE_FRAC[uf[2]];
  const fr = s.match(/^(\d+(?:[.,]\d+)?)\/(\d+)$/);
  if (fr) return Number(fr[1].replace(',', '.')) / Number(fr[2]);
  return Number(s.replace(',', '.'));
}

// „200 g Mehl“ → { a: 200, u: 'g', n: 'Mehl' }; „Salz und Pfeffer“ → { a: null, u: '', n: 'Salz und Pfeffer' }
export function parseIng(line) {
  const s = String(line || '').trim().replace(/^[-•*]\s*/, '');
  if (!s) return null;
  const m = s.match(/^(\d+\s+\d+\s*\/\s*\d+|\d+\s*[½¼¾]|\d+(?:[.,]\d+)?\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾])\s*(.*)$/);
  if (!m || /^[-–]\s*\d/.test(m[2]) || !m[2]) return { a: null, u: '', n: s };
  const a = parseNum(m[1]);
  if (!isFinite(a) || a <= 0) return { a: null, u: '', n: s };
  let rest = m[2].trim();
  let u = '';
  const w = rest.match(/^([A-Za-zÄÖÜäöüß.]+)\s+(.+)$/);
  if (w && UNITS[w[1].toLowerCase()]) { u = UNITS[w[1].toLowerCase()]; rest = w[2].trim(); }
  return { a, u, n: rest };
}

// Zutat zurück in eine Zeile (zum Bearbeiten).
export function ingLine(g) {
  return [g.a != null ? numText(g.a) : '', g.u, g.n + (g.x ? ` (${g.x})` : '')].filter(Boolean).join(' ');
}

// ---------- Kleinkram ----------

export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Für die Suche: klein, ohne Umlaute-Unterschiede
export const fold = (s) => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// Schritt-Text mit Zutaten-Platzhaltern {0}, {1} … als HTML (Mengen passend zur Portionenzahl, fett)
export function stepHtml(t, r, f) {
  return esc(t).replace(/\{(\d+)\}/g, (all, i) => {
    const g = r.ings[Number(i)];
    return g ? `<b>${esc(ingText(g, f, false))}</b>` : all;
  });
}

// Dasselbe als reiner Text (für Kopien eines fertigen Rezepts)
export function stepPlain(t, r, f = 1) {
  return String(t).replace(/\{(\d+)\}/g, (all, i) => {
    const g = r.ings[Number(i)];
    return g ? ingText(g, f, false) : all;
  });
}
