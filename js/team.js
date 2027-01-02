// Zusammen kochen (Kinder anlegen, Schritte verteilen) und Abzeichen.
// Namen stehen nur im Speicher des Geräts und in der Sicherungsdatei – nie hier im Code.
import { RECIPES } from './recipes.js';
import { S, save, touch } from './store.js';
import { esc, uid } from './kitchen.js';

export const KID_LEVELS = {
  1: { name: 'Anfänger', text: 'Waschen, abmessen, mischen und verteilen. Bei Messer und Herd hilft ein Erwachsener.' },
  2: { name: 'Geübt', text: 'Schneidet, rührt mit dem Handrührgerät und kocht am Herd.' },
  3: { name: 'Profi', text: 'Bekommt die kniffligen Schritte. Bei heißen und scharfen Sachen ist ein Erwachsener dabei.' },
};
const FACES = ['🐻', '🐰', '🐼', '🦁', '🐯', '🐸', '🐵', '🦄', '🐙', '🐢', '🦉', '🐝', '🦖', '🐬', '🐧', '🐱', '🐶', '🐨', '🦋', '🐹'];
export const ADULT = 'A'; // Platzhalter in der Verteilung: ein Erwachsener macht den Schritt
const TEAM_MS = 12 * 3600e3; // so lange gilt eine Verteilung (wie das Weiterkochen)

export const kids = () => S.kids.filter((k) => !k.deleted);
export const kidById = (id) => S.kids.find((k) => k.id === id && !k.deleted) || null;

// ---------- Schritte einstufen ----------

const HOT_TEXT = /topflappen|aus dem (back)?ofen|blech heraus|abgieß|gieß.* ab\b|frittier/i;
const SKILL_TEXT = /schneid|schäl|hack|würfel|halbier|viertel sie|messer|reibe|hobel|raspel|\bkoch|brat|heiß|pfanne|pürier|mixer/i;

// 1 = leicht, 2 = Messer, Herd oder Mixer, 3 = nur zusammen mit einem Erwachsenen
export function stepLevel(s) {
  if (s.adult) return 3;
  if (s.lv) return s.lv;
  if (HOT_TEXT.test(s.t)) return 3;
  if (s.dev && !['ofen', 'kuehlschrank'].includes(s.dev.type)) return 2;
  return SKILL_TEXT.test(s.t) ? 2 : 1;
}

// Braucht dieses Kind bei diesem Schritt einen Erwachsenen neben sich?
export const withAdult = (s, kid) => stepLevel(s) === 3 || (stepLevel(s) === 2 && kid.level === 1);

// Verteilt die Schritte: erst die heiklen, dann die leichten an alle, die noch wenig haben.
// „turn“ dreht die Reihenfolge, damit nicht immer dasselbe Kind anfängt.
export function assign(steps, team, turn = 0) {
  const who = steps.map(() => null);
  if (!team.length) return who;
  const order = team.map((_, i) => team[(i + turn) % team.length]);
  const count = {};
  order.forEach((k) => { count[k.id] = 0; });
  // Schritte, die beim selben Kind bleiben müssen (same), zusammenfassen
  const best = Math.max(...order.map((k) => k.level));
  const groups = [];
  steps.forEach((s, i) => {
    // Macht der Erwachsene den heiklen Teil allein, dürfen die Kinder danach trotzdem weitermachen
    const split = best === 1 && i > 0 && stepLevel(steps[i - 1]) === 3;
    if (s.same && groups.length && !split) groups[groups.length - 1].push(i); else groups.push([i]);
  });
  const lv = (g) => Math.max(...g.map((i) => stepLevel(steps[i])));
  for (const want of [3, 2, 1]) {
    for (const g of groups.filter((x) => lv(x) === want)) {
      let pool = order;
      if (want === 3) pool = best > 1 ? order.filter((k) => k.level === best) : [];
      if (want === 2 && best > 1) pool = order.filter((k) => k.level > 1);
      if (!pool.length) { g.forEach((i) => { who[i] = ADULT; }); continue; }
      const near = (k) => (who[g[0] - 1] === k.id ? 1 : 0) + (who[g[g.length - 1] + 1] === k.id ? 1 : 0);
      const pick = pool.slice().sort((a, b) => count[a.id] - count[b.id] || near(a) - near(b) || a.level - b.level)[0];
      g.forEach((i) => { who[i] = pick.id; });
      count[pick.id] += g.length;
    }
  }
  return who;
}

const cookTurns = () => Object.keys(S.cooked).reduce((n, id) => n + S.cooked[id].length, 0);

// Gültige Verteilung für ein Rezept oder null. Passt sie nicht mehr (Kind entfernt, Rezept geändert), wird neu verteilt.
export function teamOf(r) {
  const t = S.team[r.id];
  if (!t || Date.now() - t.at > TEAM_MS) return null;
  const ids = t.kids.filter(kidById);
  if (!ids.length) return null;
  if (ids.length !== t.kids.length || t.who.length !== r.steps.length) return setTeam(r, ids);
  return t;
}

export function setTeam(r, ids) {
  const team = kids().filter((k) => ids.includes(k.id));
  if (!team.length) { delete S.team[r.id]; save(); return null; }
  S.team[r.id] = { at: Date.now(), kids: team.map((k) => k.id), who: assign(r.steps, team, cookTurns() % team.length) };
  save();
  return S.team[r.id];
}

// Beim Bereitlegen: dieselben Kinder wie beim letzten Mal vorschlagen
export function suggestTeam(r) {
  if (teamOf(r)) return;
  const ids = S.lastKids.filter(kidById);
  if (ids.length) setTeam(r, ids);
}

// ---------- Bausteine für den Kochmodus ----------

const chip = (k, on, act, extra = '') => `<button class="kidchip${on ? ' on' : ''}" data-act="${act}" data-kid="${esc(k.id)}" aria-pressed="${on}"${extra}><span>${esc(k.emoji)}</span>${esc(k.name)}</button>`;
export const kidChips = (sel, act, extra) => `<div class="kidchips">${kids().map((k) => chip(k, sel.includes(k.id), act, extra)).join('')}</div>`;
export const faces = (ids) => ids.map(kidById).filter(Boolean).map((k) => `<span title="${esc(k.name)}">${esc(k.emoji)} ${esc(k.name)}</span>`).join(' ');

// Auswahl „Wer kocht heute mit?“ auf der Bereitlegen-Seite
export function pickHtml(r) {
  if (!r.steps.length) return '';
  if (!kids().length) {
    return '<p class="hint teamhint">👫 Ihr kocht zu mehreren? <button class="link" data-act="kids">Legt die Kinder an</button>, dann sagt euch der Fuchs bei jedem Schritt, wer dran ist.</p>';
  }
  const t = teamOf(r);
  let plan = '';
  if (t) {
    const nums = (id) => t.who.map((w, i) => (w === id ? i + 1 : 0)).filter(Boolean);
    const line = (face, name, list) => `<li><span>${esc(face)} <b>${esc(name)}</b></span><span>${list.length ? `${list.length === 1 ? 'Schritt' : 'Schritte'} ${list.join(', ')}` : 'hilft mit: Zutaten holen und abwaschen'}</span></li>`;
    plan = `<ul class="teamplan">${t.kids.map((id) => { const k = kidById(id); return line(k.emoji, k.name, nums(id)); }).join('')}${nums(ADULT).length ? line('🧑‍🍳', 'Erwachsener', nums(ADULT)) : ''}</ul>`;
  }
  return `<section class="box teambox"><h3>Wer kocht heute mit?</h3>${kidChips(t ? t.kids : [], 'pick')}${plan}
    ${t ? '<p class="hint">Passt etwas nicht? Im Schritt könnt ihr tauschen.</p>' : ''}</section>`;
}

const ROLE = (s, w) => {
  const k = kidById(w);
  return k
    ? { face: k.emoji, name: k.name, sub: withAdult(s, k) ? 'zusammen mit einem Erwachsenen' : '' }
    : { face: '🧑‍🍳', name: 'Ein Erwachsener', sub: 'Die Kinder schauen zu.' };
};

// „… ist dran!“ im Schritt n (ab 1)
export function whoHtml(r, n, swapping) {
  const t = teamOf(r);
  if (!t) return '';
  const w = t.who[n - 1];
  const o = ROLE(r.steps[n - 1], w);
  const next = n < r.steps.length && t.who[n] !== w ? ROLE(r.steps[n], t.who[n]) : null;
  const opts = t.kids.map(kidById).map((k) => chip(k, k.id === w, 'swapto')).join('')
    + chip({ id: ADULT, emoji: '🧑‍🍳', name: 'Erwachsener' }, w === ADULT, 'swapto');
  return `<div class="whobox">
      <button class="who" data-act="swap" aria-expanded="${!!swapping}"><span class="whoface">${esc(o.face)}</span>
        <span class="whotext"><b>${esc(o.name)} ist dran!</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</span>
        <span class="whoswap">🔄 <span>Tauschen</span></span></button>
      ${swapping ? `<div class="kidchips">${opts}</div>` : ''}
      ${next ? `<div class="whonext">Danach: ${esc(next.face)} ${esc(next.name)}</div>` : ''}
    </div>`;
}

export function whoSpeech(r, n) {
  const t = teamOf(r);
  if (!t) return '';
  const o = ROLE(r.steps[n - 1], t.who[n - 1]);
  return `${o.name} ist dran${kidById(t.who[n - 1]) && o.sub ? ', ' + o.sub : ''}.`;
}

export function swapTo(r, n, id) {
  const t = teamOf(r);
  if (!t || (id !== ADULT && !t.kids.includes(id))) return;
  t.who[n - 1] = id;
  save();
}

// ---------- Kochtagebuch: Wer war dabei? ----------

export const whoCooked = (id, at) => ((S.cookedBy[id] || {})[at] || []).filter(kidById);
export function setWhoCooked(id, at, list) {
  const m = S.cookedBy[id] || (S.cookedBy[id] = {});
  if (list.length) m[at] = list; else delete m[at];
  if (!Object.keys(m).length) delete S.cookedBy[id];
  touch();
}
export const toggle = (list, id) => (list.includes(id) ? list.filter((x) => x !== id) : list.concat(id));

// ---------- Abzeichen ----------

// own: eigene Rezepte zählen mit. Das letzte zählt nur fertige Rezepte; es bleibt bei 16, auch wenn neue dazukommen.
export const BADGES = [
  { id: 'r1', emoji: '🥄', name: 'Erster Löffel', need: 1, own: true, text: '1 Rezept gekocht' },
  { id: 'r5', emoji: '🍳', name: 'Pfannen-Ass', need: 5, own: true, text: '5 verschiedene Rezepte' },
  { id: 'r10', emoji: '🌟', name: 'Küchen-Star', need: 10, own: true, text: '10 verschiedene Rezepte' },
  { id: 'r16', emoji: '🦊', name: 'Meister-Fuchs', need: 16, own: false, text: '16 fertige Kochfuchs-Rezepte' },
];
const isReady = (id) => RECIPES.some((r) => r.id === id);

// Verschiedene Rezepte eines Kindes (kid) oder der Familie (kid = null). skip = ein Eintrag, der nicht zählen soll.
export function cookedRecipes(kid, skip) {
  return Object.keys(S.cooked).filter((id) => S.cooked[id].some((at) => !(skip && skip.id === id && skip.at === at)
    && (!kid || ((S.cookedBy[id] || {})[at] || []).includes(kid))));
}
const have = (b, list) => (b.own ? list.length : list.filter(isReady).length);
const earned = (list) => BADGES.filter((b) => have(b, list) >= b.need);

// Abzeichen, die erst durch diesen Eintrag dazugekommen sind
export function newBadges(id, at) {
  const out = [];
  const check = (kid, face, name) => {
    const before = earned(cookedRecipes(kid, { id, at }));
    earned(cookedRecipes(kid)).forEach((b) => { if (!before.includes(b)) out.push({ b, face, name }); });
  };
  whoCooked(id, at).map(kidById).forEach((k) => check(k.id, k.emoji, k.name));
  check(null, '🏠', 'Eure Familie');
  return out;
}

export const newBadgesHtml = (list) => (list.length ? `<div class="newbadges"><h3>🏅 ${list.length === 1 ? 'Neues Abzeichen!' : 'Neue Abzeichen!'}</h3>
  <ul>${list.map((x) => `<li><span class="medal">${x.b.emoji}</span><b>${esc(x.b.name)}</b><span>${esc(x.face)} ${esc(x.name)}</span></li>`).join('')}</ul></div>` : '');

function badgeCard(face, name, kid) {
  const list = cookedRecipes(kid);
  const next = BADGES.find((b) => have(b, list) < b.need);
  const left = next ? next.need - have(next, list) : 0;
  return `<section class="box badgecard">
    <h2>${esc(face)} ${esc(name)} <small>${list.length} ${list.length === 1 ? 'Rezept' : 'verschiedene Rezepte'}</small></h2>
    <ul class="badges">${BADGES.map((b) => {
      const ok = have(b, list) >= b.need;
      return `<li class="${ok ? 'on' : ''}"><span class="medal">${ok ? b.emoji : '🔒'}</span><b>${esc(b.name)}</b><small>${ok ? '✓ geschafft' : `${have(b, list)} von ${b.need}`}</small><small>${esc(b.text)}</small></li>`;
    }).join('')}</ul>
    <p class="sub">${next ? `Noch <b>${left}</b> ${left === 1 ? 'neues Rezept' : 'neue Rezepte'} bis „${esc(next.name)}“ ${next.emoji}` : '🎉 Alle Abzeichen geschafft!'}</p>
  </section>`;
}

export function viewBadges(ctx) {
  ctx.app.innerHTML = `
    <div class="bar"><a class="back" href="#/">‹ Rezepte</a></div>
    <header class="top"><div class="brand"><span class="fox">🏅</span><h1>Abzeichen</h1></div></header>
    <p>Jedes <b>neue</b> Rezept zählt. Tippt am Ende auf „✓ Das haben wir gekocht!“.</p>
    ${kids().map((k) => badgeCard(k.emoji, k.name, k.id)).join('')}
    ${badgeCard('🏠', 'Eure Familie', null)}
    ${kids().length ? '<p class="hint">War jemand früher schon dabei? Unter „Mehr“ → „Zuletzt gekocht“ könnt ihr das nachtragen.</p>'
      : '<section class="box"><p>👫 Jedes Kind kann eigene Abzeichen sammeln.</p><button class="btn primary" data-act="kids">➕ Kinder anlegen</button></section>'}`;
  return { acts: { kids: ctx.openKids } };
}

// ---------- Kinder anlegen ----------

let form = null; // { id, name, emoji, level }

export function viewKids(ctx) {
  const list = kids();
  const gone = S.kids.filter((k) => k.deleted);
  const row = (k) => `<li><span class="kidrow"><span class="whoface">${esc(k.emoji)}</span><span><b>${esc(k.name)}</b><small>${KID_LEVELS[k.level].name}</small></span></span>
    <button class="btn" data-act="edit" data-kid="${esc(k.id)}">✏️ Ändern</button></li>`;
  const formHtml = () => `<section class="box form" id="kidform">
      <h2>${form.id ? 'Kind ändern' : 'Neues Kind'}</h2>
      <label>Name<input id="kidname" maxlength="30" autocomplete="off" autocapitalize="words" placeholder="Vorname oder Spitzname" value="${esc(form.name)}"></label>
      <div class="flabel">Bild<div class="emojigrid">${FACES.map((e) => `<button type="button" class="${e === form.emoji ? 'on' : ''}" data-act="face" data-e="${e}" aria-label="Bild ${e}">${e}</button>`).join('')}</div></div>
      <div class="flabel">Wie gut klappt es schon in der Küche?</div>
      <div class="levels">${[1, 2, 3].map((l) => `<button type="button" class="levelbtn${l === form.level ? ' on' : ''}" data-act="level" data-l="${l}" aria-pressed="${l === form.level}"><b>${KID_LEVELS[l].name}</b><small>${KID_LEVELS[l].text}</small></button>`).join('')}</div>
      <div class="row"><button class="btn primary" data-act="savekid">✓ Speichern</button><button class="btn" data-act="cancel">Abbrechen</button>
        ${form.id ? '<button class="btn danger" data-act="delkid">🗑 Entfernen</button>' : ''}</div>
    </section>`;
  ctx.app.innerHTML = `
    <div class="bar"><a class="back" href="${esc(ctx.kidsBack())}">‹ Zurück</a></div>
    <header class="top"><div class="brand"><span class="fox">👫</span><h1>Wer kocht mit?</h1></div></header>
    ${list.length ? `<section class="box"><ul class="trash">${list.map(row).join('')}</ul></section>` : '<p>Legt jedes Kind einmal an. Beim Kochen verteilt der Fuchs dann die Schritte, passend zum Können.</p>'}
    ${form ? formHtml() : `<button class="btn primary big" data-act="newkid">➕ ${list.length ? 'Noch ein Kind' : 'Kind'} anlegen</button>`}
    <p class="hint">🔒 Die Namen bleiben auf diesem Gerät und in eurer Sicherungsdatei.</p>
    ${gone.length ? `<section class="box"><h2>🗑 Entfernte Kinder</h2><ul class="trash">${gone.map((k) => `<li><span>${esc(k.emoji)} ${esc(k.name)}</span>
      <span class="row"><button class="btn" data-act="undel" data-kid="${esc(k.id)}">↩ Zurückholen</button><button class="btn danger" data-act="purge" data-kid="${esc(k.id)}">Endgültig löschen</button></span></li>`).join('')}</ul></section>` : ''}`;
  const inp = document.getElementById('kidname');
  const keep = () => { if (form && inp) form.name = inp.value; };
  const show = () => { keep(); ctx.render(); };
  const change = (id, x) => { Object.assign(S.kids.find((k) => k.id === id), x, { updated: Date.now() }); touch(); ctx.render(); };
  const saveKid = () => {
    keep();
    const name = form.name.trim().slice(0, 30);
    if (!name) { ctx.toast('Wie heißt das Kind? Bitte einen Namen eintragen.'); inp.focus(); return; }
    const data = { name, emoji: form.emoji, level: form.level, updated: Date.now(), deleted: 0 };
    const old = form.id && S.kids.find((k) => k.id === form.id);
    if (old) {
      if (old.level !== data.level) Object.keys(S.team).forEach((id) => { S.team[id].who = []; }); // andere Stufe: teamOf() verteilt neu
      Object.assign(old, data);
    } else S.kids.push(Object.assign({ id: 'k' + uid() }, data));
    form = null;
    touch();
    ctx.toast(`${data.emoji} ${name} ist dabei!`);
    ctx.render();
  };
  if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); saveKid(); } });
  return {
    acts: {
      newkid: () => {
        const used = list.map((k) => k.emoji);
        form = { id: null, name: '', emoji: FACES.find((e) => !used.includes(e)) || FACES[0], level: 1 };
        ctx.render();
        document.getElementById('kidname').focus();
      },
      edit: (b) => { const k = kidById(b.dataset.kid); form = { id: k.id, name: k.name, emoji: k.emoji, level: k.level }; ctx.render(); document.getElementById('kidform').scrollIntoView({ block: 'nearest' }); },
      face: (b) => { form.emoji = b.dataset.e; show(); },
      level: (b) => { form.level = Number(b.dataset.l); show(); },
      cancel: () => { form = null; ctx.render(); },
      savekid: saveKid,
      delkid: () => {
        const id = form.id;
        if (!confirm(`„${kidById(id).name}“ entfernen?\n\nDie Abzeichen bleiben gespeichert. Ihr könnt das Kind hier wieder zurückholen.`)) return;
        form = null;
        change(id, { deleted: Date.now() });
      },
      undel: (b) => change(b.dataset.kid, { deleted: 0 }),
      purge: (b) => {
        const k = S.kids.find((x) => x.id === b.dataset.kid);
        if (!confirm(`„${k.name}“ und die Abzeichen endgültig löschen?\n\nDas kann nicht rückgängig gemacht werden – außer mit einer älteren Sicherungsdatei.`)) return;
        S.kids = S.kids.filter((x) => x !== k);
        for (const id of Object.keys(S.cookedBy)) for (const at of Object.keys(S.cookedBy[id])) setWhoCooked(id, at, S.cookedBy[id][at].filter((x) => x !== k.id));
        touch();
        ctx.render();
      },
    },
    leave: (same) => { if (!same) form = null; },
  };
}
