// Speicher der App.
// - Einstellungen, Lieblinge, Einkaufsliste, Häkchen und Timer: localStorage (Schlüssel „kochfuchs“)
// - Eigene Rezepte mit Fotos: IndexedDB „kochfuchs“, Tabelle „recipes“ (localStorage fasst nur ca. 5 MB)
// - Sicherung: eine JSON-Datei mit allem, was der Familie gehört (eigene Rezepte, Lieblinge, Einkaufsliste, Einstellungen)
// Alte Sicherungen müssen immer einspielbar bleiben: neue Felder so lesen, dass sie fehlen dürfen.
import { CAT_IDS, DEVICE_IDS, uid } from './kitchen.js';

export const SCHEMA = 1;
const KEY = 'kochfuchs';
const DAY = 864e5;

const str = (v, max = 2000) => (v == null ? '' : String(v)).slice(0, max);
const num = (v, d) => { const n = Number(v); return v !== '' && v != null && isFinite(n) ? n : d; };
const clamp = (v, lo, hi, d) => Math.min(hi, Math.max(lo, Math.round(num(v, d))));
const arr = (v) => (Array.isArray(v) ? v : []);

const defaults = () => ({
  schema: SCHEMA,
  favs: [], // Rezept-IDs
  shopping: [], // { id, t, from, done, g?: { a, u, n, p?, x? } } – g fehlt bei alten und selbst geschriebenen Einträgen
  have: {}, // Rezept-ID → abgehakte Zutaten (Nummern)
  servings: {}, // Rezept-ID → gewählte Portionen
  herdMax: 9, // höchste Stufe des eigenen Herds
  ovenMode: 'umluft', // 'umluft' | 'ou' (Ober-/Unterhitze)
  lastBackup: 0,
  changedAt: 0, // letzte Änderung an eigenen Rezepten
  snoozeUntil: 0, // Sicherungs-Erinnerung „später“
  timers: [], // { id, label, end, total, ref }
  cooked: {}, // Kochtagebuch: Rezept-ID → [Zeitpunkte]
  cookAt: {}, // Weiterkochen: Rezept-ID → { n: Schritt, at: Zeitpunkt } (nur auf diesem Gerät, nicht in der Sicherung)
  shopView: 'rezept', // Einkaufsliste 'rezept' | 'zutat'
  kids: [], // Zusammen kochen: { id, name, emoji, level: 1|2|3, updated, deleted: 0|Zeitpunkt }
  cookedBy: {}, // Kochtagebuch, wer dabei war: Rezept-ID → { Zeitpunkt: [Kind-IDs] }
  team: {}, // laufende Verteilung: Rezept-ID → { at, kids: [IDs], who: [Kind-ID oder 'A' je Schritt] } (nicht in der Sicherung)
  lastKids: [], // zuletzt ausgewählte Kinder (nicht in der Sicherung)
});

export const S = loadSettings();

function loadSettings() {
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { raw = {}; }
  return normalize(raw);
}

function normalize(x) {
  const s = Object.assign(defaults(), x && typeof x === 'object' ? x : {});
  for (const k of ['favs', 'shopping', 'timers', 'kids', 'lastKids']) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['have', 'servings', 'cooked', 'cookAt', 'cookedBy', 'team']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
  if (![3, 6, 9, 12].includes(s.herdMax)) s.herdMax = 9;
  if (!['umluft', 'ou'].includes(s.ovenMode)) s.ovenMode = 'umluft';
  if (!['rezept', 'zutat'].includes(s.shopView)) s.shopView = 'rezept';
  s.cooked = cleanCooked(s.cooked);
  s.cookedBy = cleanBy(s.cookedBy, s.cooked);
  s.kids = cleanKids(s.kids);
  for (const id of Object.keys(s.team)) {
    const t = s.team[id];
    if (!t || !Array.isArray(t.kids) || !Array.isArray(t.who) || !(Date.now() - t.at < DAY)) delete s.team[id];
  }
  s.schema = SCHEMA;
  return s;
}

// Kochtagebuch prüfen: nur echte Zeitpunkte, ohne Doppelte, der älteste zuerst
function cleanCooked(c) {
  const out = {};
  if (!c || typeof c !== 'object' || Array.isArray(c)) return out;
  for (const id of Object.keys(c)) {
    if (!Array.isArray(c[id])) continue;
    const list = [...new Set(c[id].filter((x) => typeof x === 'number' && isFinite(x) && x > 0))].sort((a, b) => a - b);
    if (list.length) out[id] = list;
  }
  return out;
}

// Wer war dabei: nur zu Einträgen, die es im Kochtagebuch gibt
function cleanBy(by, cooked) {
  const out = {};
  if (!by || typeof by !== 'object' || Array.isArray(by)) return out;
  for (const id of Object.keys(by)) {
    for (const at of Object.keys(by[id] || {})) {
      const list = Array.isArray(by[id][at]) ? [...new Set(by[id][at].filter((x) => typeof x === 'string' && x))] : [];
      if (list.length && (cooked[id] || []).includes(Number(at))) (out[id] || (out[id] = {}))[at] = list;
    }
  }
  return out;
}

function cleanKids(list) {
  return arr(list).filter((k) => k && typeof k === 'object' && k.id && str(k.name).trim()).map((k) => ({
    id: str(k.id, 40), name: str(k.name, 30).trim(), emoji: str(k.emoji, 16) || '🐻',
    level: clamp(k.level, 1, 3, 1), updated: num(k.updated, 0), deleted: num(k.deleted, 0) || 0,
  }));
}

// Speichern und an die Sicherung erinnern (für alles, was nach einem Datenverlust weh täte)
export function touch() {
  S.changedAt = Date.now();
  save();
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { console.warn('Speichern fehlgeschlagen', e); }
}

// ---------- Eigene Rezepte (IndexedDB) ----------

let dbp = null;
function openDb() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('kochfuchs', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('recipes', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}

function run(mode, fn) {
  return openDb().then((db) => new Promise((res, rej) => {
    const t = db.transaction('recipes', mode);
    const req = fn(t.objectStore('recipes'));
    t.oncomplete = () => res(req ? req.result : undefined);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('Speichern abgebrochen'));
  }));
}

export let OWN = []; // alle eigenen Rezepte, auch gelöschte (deleted > 0)
export let dbOk = true;

export async function loadOwn() {
  try {
    const all = (await run('readonly', (st) => st.getAll())) || [];
    OWN = all.map(cleanRecipe).filter(Boolean);
  } catch (e) {
    console.warn('IndexedDB nicht verfügbar', e);
    dbOk = false;
    OWN = [];
  }
  return OWN;
}

function remember(r) {
  const i = OWN.findIndex((x) => x.id === r.id);
  if (i >= 0) OWN[i] = r; else OWN.push(r);
}

export async function putOwn(raw) {
  const r = cleanRecipe(raw);
  r.updated = Date.now();
  await run('readwrite', (st) => st.put(r));
  remember(r);
  S.changedAt = Date.now();
  save();
  return r;
}

// Löschen in den Papierkorb (zurückholbar)
export async function trashOwn(id) {
  const r = OWN.find((x) => x.id === id);
  if (r) await putOwn(Object.assign({}, r, { deleted: Date.now() }));
}
export async function restoreOwn(id) {
  const r = OWN.find((x) => x.id === id);
  if (r) await putOwn(Object.assign({}, r, { deleted: 0 }));
}
// Endgültig löschen – nur nach Rückfrage aufrufen
export async function purgeOwn(id) {
  await run('readwrite', (st) => st.delete(id));
  OWN = OWN.filter((x) => x.id !== id);
  S.changedAt = Date.now();
  save();
}


// Bringt ein eigenes Rezept (auch aus alten Sicherungen) in eine sichere Form.
export function cleanRecipe(r) {
  if (!r || typeof r !== 'object' || !r.id) return null;
  return {
    id: str(r.id, 60),
    own: true,
    title: str(r.title, 120).trim() || 'Ohne Titel',
    emoji: str(r.emoji, 16) || '🍽️',
    cat: CAT_IDS.includes(r.cat) ? r.cat : 'haupt',
    time: clamp(r.time, 0, 1440, 0),
    level: clamp(r.level, 1, 3, 1),
    servings: clamp(r.servings, 1, 100, 4),
    veg: !!r.veg,
    intro: str(r.intro, 1000),
    ings: arr(r.ings).filter((g) => g && g.n).map((g) => ({
      a: num(g.a, null), u: str(g.u, 20), n: str(g.n, 160),
    })),
    tools: arr(r.tools).map((t) => str(t, 80).trim()).filter(Boolean),
    steps: arr(r.steps).filter((s) => s && String(s.t || '').trim()).map((s) => ({
      t: str(s.t, 1500),
      dev: s.dev && DEVICE_IDS.includes(s.dev.type) ? { type: s.dev.type, text: str(s.dev.text, 120) } : null,
      timer: clamp(s.timer, 0, 600, 0),
      adult: s.adult ? (typeof s.adult === 'string' ? str(s.adult, 200) : true) : false,
    })),
    photo: typeof r.photo === 'string' && r.photo.startsWith('data:image/') ? r.photo : '',
    created: num(r.created, Date.now()),
    updated: num(r.updated, Date.now()),
    deleted: num(r.deleted, 0) || 0,
  };
}

export const newId = () => 'e' + uid();

// ---------- Sicherung ----------

export function backupData(version) {
  return {
    app: 'kochfuchs',
    schema: SCHEMA,
    version,
    exported: new Date().toISOString(),
    recipes: OWN,
    settings: { favs: S.favs, shopping: S.shopping, herdMax: S.herdMax, ovenMode: S.ovenMode, cooked: S.cooked, kids: S.kids, cookedBy: S.cookedBy },
  };
}

export function markBackup() {
  S.lastBackup = Date.now();
  S.snoozeUntil = 0;
  save();
}

export function checkBackup(obj) {
  if (!obj || obj.app !== 'kochfuchs' || !Array.isArray(obj.recipes)) throw new Error('Das ist keine Kochfuchs-Sicherung.');
  return { date: obj.exported ? new Date(obj.exported) : null, count: obj.recipes.filter((r) => r && !r.deleted).length };
}

// Einspielen fügt hinzu und bringt auf den neueren Stand – es löscht nie etwas.
export async function importBackup(obj) {
  checkBackup(obj);
  let added = 0, updated = 0, kept = 0;
  for (const raw of obj.recipes) {
    const r = cleanRecipe(raw);
    if (!r) continue;
    const old = OWN.find((x) => x.id === r.id);
    if (old && old.updated >= r.updated) { kept++; continue; }
    await run('readwrite', (st) => st.put(r));
    remember(r);
    if (old) updated++; else added++;
  }
  const st = obj.settings || {};
  if (Array.isArray(st.favs)) {
    for (const f of st.favs) if (typeof f === 'string' && !S.favs.includes(f)) S.favs.push(f);
  }
  if (Array.isArray(st.shopping)) {
    for (const it of st.shopping) {
      if (it && it.t && !S.shopping.some((x) => x.t === it.t && x.from === (it.from || ''))) {
        const neu = { id: str(it.id, 40) || uid(), t: str(it.t, 200), from: str(it.from, 120), done: !!it.done };
        if (it.g && typeof it.g === 'object' && it.g.n) {
          neu.g = { a: num(it.g.a, null), u: str(it.g.u, 20), n: str(it.g.n, 160) };
          if (it.g.p) neu.g.p = str(it.g.p, 160);
          if (it.g.x) neu.g.x = str(it.g.x, 160);
        }
        S.shopping.push(neu);
      }
    }
  }
  const cooked = cleanCooked(st.cooked);
  for (const id of Object.keys(cooked)) S.cooked[id] = cleanCooked({ x: (S.cooked[id] || []).concat(cooked[id]) }).x;
  for (const k of cleanKids(st.kids)) {
    const old = S.kids.find((x) => x.id === k.id);
    if (!old) S.kids.push(k); else if (k.updated > old.updated) Object.assign(old, k);
  }
  const by = cleanBy(st.cookedBy, S.cooked);
  for (const id of Object.keys(by)) {
    const mine = S.cookedBy[id] || (S.cookedBy[id] = {});
    for (const at of Object.keys(by[id])) mine[at] = [...new Set((mine[at] || []).concat(by[id][at]))];
  }
  if ([3, 6, 9, 12].includes(st.herdMax)) S.herdMax = st.herdMax;
  if (['umluft', 'ou'].includes(st.ovenMode)) S.ovenMode = st.ovenMode;
  save();
  return { added, updated, kept };
}

// Soll die Startseite ans Sichern erinnern?
export function backupDue() {
  if (!S.changedAt || (S.lastBackup && S.changedAt <= S.lastBackup)) return false;
  if (Date.now() < S.snoozeUntil) return false;
  if (!S.lastBackup) return true;
  return Date.now() - S.lastBackup > 14 * DAY;
}

export function snoozeBackup() {
  S.snoozeUntil = Date.now() + 3 * DAY;
  save();
}

// Browser bitten, die Daten nicht von selbst zu löschen (Safari entscheidet selbst)
export function askPersist() {
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* egal */ }
}
