// Kochfuchs – Einstieg: Router und die Ansichten Startseite, Rezept, Kochmodus, Einkaufsliste, Mehr, Küchen-Regeln.
// Das Formular für eigene Rezepte steht in edit.js.
import { CATS, catOf, LEVELS, DEVICES, devIcon, deviceInfo, ingText, stepHtml, stepPlain, parseIng, shopIng, shopText, mergeShop, esc, fold, uid } from './kitchen.js';
import { RECIPES } from './recipes.js';
import { S, save, OWN, loadOwn, dbOk, trashOwn, restoreOwn, purgeOwn, backupData, markBackup, checkBackup, importBackup, backupDue, snoozeBackup, askPersist } from './store.js';
import { initTimers, startTimer, timerFor, clock, unlockAudio } from './timer.js';
import { initSpeak, canSpeak, isSpeaking, speak, stopSpeak } from './speak.js';
import { viewEdit } from './edit.js';
import { kids, kidChips, faces, pickHtml, teamOf, setTeam, suggestTeam, whoHtml, whoSpeech, swapTo, whoCooked, setWhoCooked, toggle, newBadges, newBadgesHtml, viewBadges, viewKids } from './team.js';

export const APP_VERSION = '1.2.0';

const app = document.getElementById('app');
const ui = { cat: 'alle', q: '', homeScroll: 0 };
let current = { acts: {} };

// ---------- Hilfen ----------

export function getRecipe(id) {
  return RECIPES.find((r) => r.id === id) || OWN.find((r) => r.id === id && !r.deleted) || null;
}
const allRecipes = () => RECIPES.concat(OWN.filter((r) => !r.deleted).sort((a, b) => a.title.localeCompare(b.title, 'de')));

const servingsOf = (r) => S.servings[r.id] || r.servings;
const factorOf = (r) => servingsOf(r) / r.servings;
function yieldText(r, n) {
  const [one, many] = r.yield || ['Portion', 'Portionen'];
  return `${n} ${n === 1 ? one : many}`;
}
const devTypes = (r) => [...new Set(r.steps.filter((s) => s.dev).map((s) => s.dev.type))];
const isFav = (id) => S.favs.includes(id);

// − Portionen + (auf der Rezeptseite und beim Bereitlegen)
const servingsHtml = (r) => `<div class="servings">
    <button class="round" data-act="less" aria-label="weniger">−</button>
    <span><b>${yieldText(r, servingsOf(r))}</b>${servingsOf(r) !== r.servings ? ` <button class="link" data-act="resetserv">(Original: ${r.servings})</button>` : ''}</span>
    <button class="round" data-act="more" aria-label="mehr">+</button>
  </div>`;
function servingActs(r) {
  const set = (v) => {
    v = Math.max(1, Math.min(100, v));
    if (v === r.servings) delete S.servings[r.id]; else S.servings[r.id] = v;
    save();
    render();
  };
  return { less: () => set(servingsOf(r) - 1), more: () => set(servingsOf(r) + 1), resetserv: () => set(r.servings) };
}

// Weiterkochen: zuletzt gesehener Schritt, gilt 12 Stunden
function resumeStep(r) {
  const c = S.cookAt[r.id];
  return c && Date.now() - c.at < 12 * 3600e3 && c.n >= 1 && c.n <= r.steps.length ? c.n : 0;
}

// Kochtagebuch: Einträge aus den letzten 3 Stunden zählen als „heute schon eingetragen“
const cookedList = (id) => S.cooked[id] || [];
function cookedNow(id) {
  const l = cookedList(id);
  return l.length > 0 && Date.now() - l[l.length - 1] < 3 * 3600e3;
}

function pic(r, cls = 'pic') {
  return r.photo
    ? `<div class="${cls} photo"><img src="${r.photo}" alt=""></div>`
    : `<div class="${cls}"><span>${esc(r.emoji)}</span></div>`;
}

export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 2600);
}

function fmtDate(ms) {
  return new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
}

function shopCount() {
  const n = S.shopping.filter((x) => !x.done).length;
  const b = document.getElementById('shopBadge');
  if (b) { b.textContent = n; b.hidden = !n; }
}

// ---------- Bildschirm anlassen ----------

let lock = null;
const needWake = () => location.hash.startsWith('#/kochen/') || S.timers.length > 0;
async function wake() {
  const want = needWake() && document.visibilityState === 'visible';
  try {
    if (want && !lock && 'wakeLock' in navigator) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!want && lock) {
      const l = lock; lock = null; await l.release();
    }
  } catch (e) { lock = null; }
}
document.addEventListener('visibilitychange', wake);

// ---------- Startseite ----------

function filtered() {
  const q = fold(ui.q.trim());
  return allRecipes().filter((r) => {
    if (ui.cat === 'fav' && !isFav(r.id)) return false;
    if (ui.cat === 'own' && !r.own) return false;
    if (CATS.some((c) => c.id === ui.cat) && r.cat !== ui.cat) return false;
    if (!q) return true;
    return fold(r.title + ' ' + r.ings.map((g) => g.n).join(' ')).includes(q);
  });
}

function cardHtml(r) {
  return `<a class="card cat-${r.cat}" href="#/rezept/${esc(r.id)}">
    ${pic(r)}
    <div class="cbody">
      <h3>${esc(r.title)}</h3>
      <div class="meta">${r.time ? `⏱ ${r.time} Min · ` : ''}${LEVELS[r.level]}${r.veg ? ' · 🌱' : ''}</div>
      ${cookedList(r.id).length ? `<div class="cookedmark">✓ ${cookedList(r.id).length}× gekocht</div>` : ''}
      <div class="devs">${devTypes(r).map((t) => devIcon(t)).join('')}</div>
    </div>
    ${isFav(r.id) ? '<span class="favmark" aria-label="Liebling">⭐</span>' : ''}
    ${r.own ? '<span class="ownmark">eigenes</span>' : ''}
  </a>`;
}

function gridHtml() {
  const list = filtered();
  if (list.length) return list.map(cardHtml).join('');
  if (ui.cat === 'own' && !ui.q) return `<div class="empty">✏️ Ihr habt noch keine eigenen Rezepte.<br><a class="btn primary" href="#/neu">➕ Erstes eigenes Rezept anlegen</a></div>`;
  if (ui.cat === 'fav' && !ui.q) return `<div class="empty">⭐ Noch keine Lieblinge.<br>Tipp im Rezept auf den Stern ☆, dann erscheint es hier.</div>`;
  return `<div class="empty">🔍 Nichts gefunden. Versuch es mit einem anderen Wort.</div>`;
}

function viewHome() {
  const chips = [['alle', '🍽️ Alle']].concat(CATS.map((c) => [c.id, `${c.emoji} ${c.name}`]), [['fav', '⭐ Lieblinge'], ['own', '✏️ Eigene']]);
  app.innerHTML = `
    <header class="top">
      <div class="brand"><span class="fox">🦊</span><h1>Kochfuchs</h1></div>
      <a class="pill" href="#/abzeichen">🏅 Abzeichen</a>
      <a class="pill" href="#/regeln">🧼 Küchen-Regeln</a>
    </header>
    ${!dbOk ? '<div class="banner warn">⚠️ Dieser Browser kann keine eigenen Rezepte speichern (privates Surfen?). Die fertigen Rezepte funktionieren trotzdem.</div>' : ''}
    ${backupDue() ? `<div class="banner">
      <div>💾 <b>Eure neuesten Einträge sind noch nicht gesichert.</b> Eine Sicherungsdatei in iCloud Drive schützt eigene Rezepte, Kochtagebuch und Abzeichen, falls der Browser seine Daten löscht.</div>
      <div class="row"><button class="btn primary" data-act="backup">💾 Jetzt sichern</button><button class="btn" data-act="snooze">Später</button></div>
    </div>` : ''}
    <div class="search"><input id="q" type="search" placeholder="🔍 Rezept oder Zutat suchen …" value="${esc(ui.q)}" autocomplete="off"></div>
    <div class="chips">${chips.map(([id, label]) => `<button class="chip${ui.cat === id ? ' on' : ''}${CATS.some((c) => c.id === id) ? ' cat-' + id : ''}" data-act="cat" data-cat="${id}">${esc(label)}</button>`).join('')}</div>
    <div class="grid" id="grid">${gridHtml()}</div>`;
  const q = document.getElementById('q');
  q.addEventListener('input', () => { ui.q = q.value; document.getElementById('grid').innerHTML = gridHtml(); });
  requestAnimationFrame(() => window.scrollTo(0, ui.homeScroll));
  return {
    acts: {
      cat: (b) => { ui.cat = b.dataset.cat; ui.homeScroll = 0; render(); },
      backup: () => exportBackup(),
      snooze: () => { snoozeBackup(); render(); },
    },
    leave: (same) => { if (!same) ui.homeScroll = window.scrollY; },
  };
}

// ---------- Rezept ----------

function viewRecipe(id) {
  const r = getRecipe(id);
  if (!r) return viewMissing();
  const f = factorOf(r);
  const at = resumeStep(r);
  const cooked = cookedList(r.id);
  const have = S.have[r.id] || [];
  const cat = catOf(r.cat);
  const devs = devTypes(r);
  app.innerHTML = `
    <div class="bar"><a class="back" href="#/">‹ Rezepte</a><span class="sp"></span>
      <button class="iconbtn" data-act="fav" aria-label="Liebling">${isFav(r.id) ? '⭐' : '☆'}</button></div>
    <section class="hero cat-${r.cat}">
      ${pic(r, 'pic big')}
      <div class="herotext">
        <span class="catlabel">${cat.emoji} ${esc(cat.name)}${r.own ? ' · eigenes Rezept' : ''}</span>
        <h1>${esc(r.title)}</h1>
        ${r.intro ? `<p>${esc(r.intro)}</p>` : ''}
        <div class="facts">${r.time ? `<span>⏱ ${r.time} Min</span>` : ''}<span>🥄 ${LEVELS[r.level]}</span>${r.veg ? '<span>🌱 Vegetarisch</span>' : ''}${cooked.length ? `<span>✓ ${cooked.length}× gekocht, zuletzt am ${fmtDate(cooked[cooked.length - 1])}</span>` : ''}</div>
      </div>
    </section>
    ${!r.steps.length ? '' : at
        ? `<div class="gorow"><a class="btn go" href="#/kochen/${esc(r.id)}/${at}">▶ Weiterkochen bei Schritt ${at}</a><a class="btn big" href="#/kochen/${esc(r.id)}/0">↺ Von vorn</a></div>`
        : `<a class="btn go" href="#/kochen/${esc(r.id)}/0">👩‍🍳 Los geht's – Schritt für Schritt</a>`}
    <div class="cols">
      <div>
        <section class="box">
          <h2>Zutaten</h2>
          ${servingsHtml(r)}
          <ul class="ings">${r.ings.map((g, i) => `<li class="${have.includes(i) ? 'have' : ''}" data-act="have" data-i="${i}"><span class="check">${have.includes(i) ? '✓' : ''}</span><span>${esc(ingText(g, f))}</span></li>`).join('')}</ul>
          <p class="hint">Tipp: Hakt ab, was ihr schon da habt.</p>
          <div class="row">
            <button class="btn" data-act="toshop">🛒 Fehlendes auf die Einkaufsliste</button>
            ${have.length ? '<button class="btn" data-act="clearhave">Haken weg</button>' : ''}
          </div>
        </section>
        ${devs.length ? `<section class="box"><h2>Geräte</h2><ul class="devlist">${devs.map((t) => `<li>${devIcon(t)}<span>${esc(DEVICES[t].name)}</span></li>`).join('')}</ul></section>` : ''}
        ${r.tools.length ? `<section class="box"><h2>Das brauchst du noch</h2><ul class="tools">${r.tools.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>` : ''}
      </div>
      <section class="box">
        <h2>So geht's</h2>
        <ol class="steps">${r.steps.map((s, i) => `<li><a href="#/kochen/${esc(r.id)}/${i + 1}">
          ${s.dev ? devIcon(s.dev.type, 'dicon small') : ''}${stepHtml(s.t, r, f)}${s.adult ? ' <span class="adulttag">👋 mit Erwachsenen</span>' : ''}${s.timer ? ` <span class="timertag">⏱ ${s.timer} Min</span>` : ''}
        </a></li>`).join('')}</ol>
      </section>
    </div>
    <div class="row actions">
      ${r.own
        ? `<a class="btn" href="#/bearbeiten/${esc(r.id)}">✏️ Bearbeiten</a><button class="btn danger" data-act="del">🗑 Löschen</button>`
        : `<a class="btn" href="#/kopie/${esc(r.id)}">📋 Als eigenes Rezept kopieren und ändern</a>`}
    </div>`;
  return {
    acts: {
      ...servingActs(r),
      fav: () => { S.favs = isFav(r.id) ? S.favs.filter((x) => x !== r.id) : S.favs.concat(r.id); save(); render(); },
      have: (b) => {
        const i = Number(b.dataset.i);
        const list = S.have[r.id] || [];
        S.have[r.id] = list.includes(i) ? list.filter((x) => x !== i) : list.concat(i);
        if (!S.have[r.id].length) delete S.have[r.id];
        save();
        render();
      },
      clearhave: () => { delete S.have[r.id]; save(); render(); },
      toshop: () => {
        let added = 0;
        r.ings.forEach((g, i) => {
          if (have.includes(i)) return;
          const s = shopIng(g, f);
          const t = shopText(s);
          if (S.shopping.some((x) => x.t === t && x.from === r.title && !x.done)) return;
          S.shopping.push({ id: uid(), t, from: r.title, done: false, g: s });
          added++;
        });
        save();
        shopCount();
        toast(added ? `🛒 ${added} ${added === 1 ? 'Zutat' : 'Zutaten'} auf die Einkaufsliste gesetzt` : 'Alles schon auf der Liste oder abgehakt');
      },
      del: async () => {
        if (!confirm(`„${r.title}“ löschen?\n\nDu kannst es unter „Mehr“ → „Gelöschte Rezepte“ zurückholen.`)) return;
        await trashOwn(r.id);
        toast('🗑 Rezept gelöscht – unter „Mehr“ zurückholbar');
        location.hash = '#/';
      },
    },
  };
}

// ---------- Kochmodus ----------

function viewCook(id, nStr) {
  const r = getRecipe(id);
  if (!r) return viewMissing();
  document.body.classList.add('cooking');
  const last = r.steps.length + 1;
  const n = Math.max(0, Math.min(last, Number(nStr) || 0));
  const f = factorOf(r);
  // Stelle merken; nach „Geschafft“ fängt das Rezept wieder von vorn an
  if (n === last) { if (S.cookAt[r.id]) { delete S.cookAt[r.id]; save(); } }
  else if (n > 0 && (!S.cookAt[r.id] || S.cookAt[r.id].n !== n)) { S.cookAt[r.id] = { n, at: Date.now() }; save(); }
  const go = (k) => { if (k >= 0 && k <= last) location.replace(`#/kochen/${r.id}/${k}`); };
  let body = '';
  const ref0 = `${r.id}/${n}`;
  if (ui.swap && ui.swap !== ref0) ui.swap = '';
  // Wer war dabei? Vorschlag: das Team von heute
  const lastAt = cookedNow(r.id) ? cookedList(r.id)[cookedList(r.id).length - 1] : 0;
  if (!ui.who || ui.who.id !== r.id || n < last) ui.who = { id: r.id, set: (teamOf(r) || { kids: [] }).kids.slice() };
  if (n === 0) {
    suggestTeam(r);
    // Bereitlegen
    const ready = ui.ready && ui.ready.id === r.id ? ui.ready.set : [];
    body = `
      <div class="stepkind">Bevor es losgeht</div>
      <h2 class="steptext">Hände waschen 🧼, Schürze an und alles bereitlegen.</h2>
      ${servingsHtml(r)}
      ${pickHtml(r)}
      <ul class="ings big">${r.ings.map((g, i) => `<li class="${ready.includes(i) ? 'have' : ''}" data-act="ready" data-i="${i}"><span class="check">${ready.includes(i) ? '✓' : ''}</span><span>${esc(ingText(g, f))}</span></li>`).join('')}</ul>
      ${r.tools.length ? `<h3>Das brauchst du noch</h3><ul class="tools">${r.tools.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`;
  } else if (n === last) {
    body = `
      <div class="done">
        <div class="party">🎉</div>
        <h2 class="steptext">Geschafft! Guten Appetit!</h2>
        <p class="sub">Und danach: gemeinsam aufräumen 🧽 – dann macht das nächste Mal Kochen wieder Spaß.</p>
        ${kids().length ? `<h3>Wer hat mitgekocht?</h3>${kidChips(lastAt ? whoCooked(r.id, lastAt) : ui.who.set, 'whowas')}` : ''}
        ${lastAt
          ? `${newBadgesHtml(newBadges(r.id, lastAt))}<p class="cookedok">✓ Eingetragen: ${cookedList(r.id).length}× gekocht <button class="link" data-act="uncooked">Rückgängig</button></p>`
          : '<div class="row center"><button class="btn primary big" data-act="cooked">✓ Das haben wir gekocht!</button></div>'}
        <div class="row center">
          <a class="btn big" href="#/rezept/${esc(r.id)}">Zurück zum Rezept</a>
          ${lastAt ? '<a class="btn big" href="#/abzeichen">🏅 Abzeichen ansehen</a>' : ''}
          ${!isFav(r.id) ? '<button class="btn big" data-act="fav">⭐ Als Liebling merken</button>' : ''}
        </div>
      </div>`;
  } else {
    const s = r.steps[n - 1];
    const ref = `${r.id}/${n}`;
    const run = timerFor(ref);
    let dev = '';
    if (s.dev) {
      const d = deviceInfo(s.dev, S);
      dev = `<div class="devbox">${devIcon(s.dev.type, 'dicon large')}<div><div class="devname">${esc(d.name)}</div>${d.main ? `<div class="devmain">${esc(d.main)}</div>` : ''}${d.subs.map((x) => `<div class="devsub">${esc(x)}</div>`).join('')}</div></div>`;
    }
    body = `
      <div class="stephd"><div class="stepkind">Schritt ${n} von ${r.steps.length}</div>
        <button class="btn speakbtn" data-act="speak" id="speakbtn" ${canSpeak() ? '' : 'hidden'}>${speakLabel()}</button></div>
      ${whoHtml(r, n, ui.swap === ref)}
      ${s.adult ? `<div class="adult">👋 <div><b>Mit Erwachsenen</b>${typeof s.adult === 'string' ? `<br>${esc(s.adult)}` : ''}</div></div>` : ''}
      ${dev}
      <p class="steptext">${stepHtml(s.t, r, f)}</p>
      ${s.timer ? (run
        ? `<div class="timerbox running" data-ref="${esc(ref)}">⏱ Timer läuft: <b class="tleft-live">${clock(run.end - Date.now())}</b></div>`
        : `<button class="btn timerbtn" data-act="timer">⏱ Timer starten: ${s.timer} ${s.timer === 1 ? 'Minute' : 'Minuten'}</button>`) : ''}
      ${s.tip ? `<div class="tip">💡 ${esc(s.tip)}</div>` : ''}`;
  }
  const pct = Math.round((n / last) * 100);
  app.innerHTML = `
    <div class="cook cat-${r.cat}">
      <div class="cooktop">
        <a class="iconbtn" href="#/rezept/${esc(r.id)}" aria-label="Kochmodus beenden">✕</a>
        <div class="cooktitle">${esc(r.emoji)} ${esc(r.title)}</div>
        <span class="cookn">${n < last ? `${n}/${last - 1}` : '✓'}</span>
      </div>
      <div class="progress"><div style="width:${pct}%"></div></div>
      <div class="cookbody" id="cookbody">${body}</div>
      <div class="cooknav">
        <button class="btn big" data-act="prev" ${n === 0 ? 'disabled' : ''}>◀ Zurück</button>
        ${n < last ? `<button class="btn big primary" data-act="next">${n === 0 ? 'Los geht\'s ▶' : n === last - 1 ? 'Fertig! 🎉' : 'Weiter ▶'}</button>` : ''}
      </div>
    </div>`;
  // Wischen
  const cb = app.querySelector('.cook');
  let sx = 0, sy = 0;
  cb.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  cb.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? n + 1 : n - 1);
  }, { passive: true });
  // laufender Timer im Schritt live mitzählen
  const live = setInterval(() => {
    const el = app.querySelector('.tleft-live');
    if (!el) return;
    const t = timerFor(el.closest('[data-ref]').dataset.ref);
    if (t) el.textContent = t.end > Date.now() ? clock(t.end - Date.now()) : 'Fertig!';
    else render();
  }, 500);
  return {
    acts: {
      ...servingActs(r),
      speak: () => {
        if (isSpeaking()) { stopSpeak(); return; }
        const s = r.steps[n - 1];
        const d = s.dev ? deviceInfo(s.dev, S) : null;
        const who = whoSpeech(r, n);
        speak([
          who,
          s.adult ? (who ? '' : 'Mit Erwachsenen.') + (typeof s.adult === 'string' ? ' ' + s.adult : '') : '',
          d ? [d.name, d.main].concat(d.subs.filter((x) => !x.startsWith('oder '))).filter(Boolean).join(', ') + '.' : '',
          stepPlain(s.t, r, f),
        ].filter(Boolean).join(' '));
        updateSpeak();
      },
      kids: openKids,
      pick: (b) => {
        const t = teamOf(r);
        const ids = toggle(t ? t.kids : [], b.dataset.kid);
        S.lastKids = ids;
        setTeam(r, ids);
        render();
      },
      swap: () => { ui.swap = ui.swap ? '' : ref0; render(); },
      swapto: (b) => { swapTo(r, n, b.dataset.kid); ui.swap = ''; render(); },
      whowas: (b) => {
        if (lastAt) setWhoCooked(r.id, lastAt, toggle(whoCooked(r.id, lastAt), b.dataset.kid));
        else ui.who.set = toggle(ui.who.set, b.dataset.kid);
        render();
      },
      cooked: () => {
        const at = Date.now();
        S.cooked[r.id] = cookedList(r.id).concat(at);
        setWhoCooked(r.id, at, ui.who.set.slice());
        render();
      },
      uncooked: () => {
        ui.who.set = whoCooked(r.id, lastAt);
        setWhoCooked(r.id, lastAt, []);
        S.cooked[r.id] = cookedList(r.id).slice(0, -1);
        if (!S.cooked[r.id].length) delete S.cooked[r.id];
        save();
        render();
      },
      prev: () => go(n - 1),
      next: () => { unlockAudio(); go(n + 1); },
      timer: () => {
        const s = r.steps[n - 1];
        startTimer(s.tl || `${r.title} · Schritt ${n}`, s.timer, `${r.id}/${n}`);
        wake();
        render();
      },
      ready: (b) => {
        if (!ui.ready || ui.ready.id !== r.id) ui.ready = { id: r.id, set: [] };
        const i = Number(b.dataset.i);
        ui.ready.set = ui.ready.set.includes(i) ? ui.ready.set.filter((x) => x !== i) : ui.ready.set.concat(i);
        render();
      },
      fav: () => { if (!isFav(r.id)) S.favs.push(r.id); save(); render(); },
    },
    keys: (e) => {
      if (e.key === 'ArrowRight') go(n + 1);
      if (e.key === 'ArrowLeft') go(n - 1);
    },
    leave: (same) => { if (!same) stopSpeak(); clearInterval(live); document.body.classList.remove('cooking'); },
  };
}

// Kinder anlegen und danach dorthin zurück, wo man herkam
function openKids() {
  ui.kidsFrom = location.hash;
  location.hash = '#/kinder';
}

const speakLabel = () => (isSpeaking() ? '⏹ Stopp' : '🔊 Vorlesen');
function updateSpeak() {
  const b = document.getElementById('speakbtn');
  if (b) { b.textContent = speakLabel(); b.hidden = !canSpeak(); }
}

// ---------- Einkaufsliste ----------

// „Eier“ und „Ei“ sollen als dieselbe Zutat zählen: Mehrzahlen aus den fertigen Rezepten
const NAMES = {};
RECIPES.forEach((r) => r.ings.forEach((g) => { if (g.p) NAMES[fold(g.n)] = NAMES[fold(g.p)] = { n: g.n, p: g.p }; }));
const canonName = (n) => NAMES[fold(n)] || null;
const shopLines = (items) => mergeShop(items.map((it) => ({ id: it.id, from: it.from, g: it.g || shopIng(parseIng(it.t) || { a: null, u: '', n: it.t }) })), canonName);

function viewShop() {
  const groups = {};
  S.shopping.forEach((it) => { (groups[it.from || ''] = groups[it.from || ''] || []).push(it); });
  const keys = Object.keys(groups).sort((a, b) => (a === '' ? -1 : b === '' ? 1 : a.localeCompare(b, 'de')));
  const done = S.shopping.filter((x) => x.done).length;
  const byIng = S.shopView === 'zutat';
  const openLines = byIng ? shopLines(S.shopping.filter((x) => !x.done)) : [];
  const doneLines = byIng ? shopLines(S.shopping.filter((x) => x.done)) : [];
  const lineHtml = (l, isDone) => `<li class="${isDone ? 'have' : ''}" data-act="toggleline" data-ids="${esc(l.ids.join(' '))}"><span class="check">${isDone ? '✓' : ''}</span><span>${esc(shopText(l.g))}${l.from.length ? `<small class="from">${esc(l.from.join(', '))}</small>` : ''}</span></li>`;
  const seg = (v, label) => `<button class="seg${S.shopView === v ? ' on' : ''}" data-act="shopview" data-v="${v}">${label}</button>`;
  app.innerHTML = `
    <header class="top"><div class="brand"><span class="fox">🛒</span><h1>Einkaufsliste</h1></div></header>
    <form class="addrow" id="addform"><input id="additem" placeholder="Etwas dazuschreiben, z. B. Milch" autocomplete="off"><button class="btn primary" type="submit">➕</button></form>
    ${S.shopping.length ? `<div class="segs">${seg('rezept', '📖 Nach Rezept')}${seg('zutat', '🥕 Nach Zutat')}</div>` : ''}
    ${S.shopping.length && byIng ? `
      <section class="box">
        <ul class="ings">${openLines.map((l) => lineHtml(l, false)).join('')}${doneLines.map((l) => lineHtml(l, true)).join('')}</ul>
      </section>` : S.shopping.length ? keys.map((k) => `
      <section class="box">
        <h2>${k ? esc(k) : 'Sonstiges'}</h2>
        <ul class="ings">${groups[k].map((it) => `<li class="${it.done ? 'have' : ''}" data-act="toggle" data-id="${esc(it.id)}"><span class="check">${it.done ? '✓' : ''}</span><span>${esc(it.t)}</span></li>`).join('')}</ul>
      </section>`).join('') : '<div class="empty">🛒 Die Einkaufsliste ist leer.<br>Im Rezept setzt „🛒 Fehlendes auf die Einkaufsliste“ alle Zutaten darauf, die ihr nicht abgehakt habt.</div>'}
    ${S.shopping.length ? `<div class="row actions">
      <button class="btn" data-act="share">📤 Liste teilen</button>
      ${done ? `<button class="btn" data-act="cleardone">✓ Abgehakte entfernen (${done})</button>` : ''}
      <button class="btn danger" data-act="clearall">🗑 Alles leeren</button>
    </div>` : ''}`;
  document.getElementById('addform').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = document.getElementById('additem');
    const t = inp.value.trim();
    if (!t) return;
    S.shopping.push({ id: uid(), t, from: '', done: false });
    save();
    shopCount();
    render();
    document.getElementById('additem').focus();
  });
  const text = () => (byIng
    ? openLines.map((l) => `– ${shopText(l.g)}`).join('\n')
    : keys.filter((k) => groups[k].some((x) => !x.done)).map((k) => `${k || 'Sonstiges'}:\n` + groups[k].filter((x) => !x.done).map((x) => `– ${x.t}`).join('\n')).join('\n\n'));
  return {
    acts: {
      toggle: (b) => {
        const it = S.shopping.find((x) => x.id === b.dataset.id);
        if (it) it.done = !it.done;
        save(); shopCount(); render();
      },
      toggleline: (b) => {
        const ids = b.dataset.ids.split(' ');
        const to = !b.classList.contains('have');
        S.shopping.forEach((x) => { if (ids.includes(x.id)) x.done = to; });
        save(); shopCount(); render();
      },
      shopview: (b) => { S.shopView = b.dataset.v; save(); render(); },
      cleardone: () => {
        if (!confirm(`${done} abgehakte ${done === 1 ? 'Sache' : 'Sachen'} von der Liste nehmen?`)) return;
        S.shopping = S.shopping.filter((x) => !x.done); save(); shopCount(); render();
      },
      clearall: () => {
        if (!confirm('Die ganze Einkaufsliste leeren?')) return;
        S.shopping = []; save(); shopCount(); render();
      },
      share: async () => {
        const t = 'Einkaufsliste\n\n' + text();
        if (navigator.share) { try { await navigator.share({ title: 'Einkaufsliste', text: t }); return; } catch (e) { if (e.name === 'AbortError') return; } }
        try { await navigator.clipboard.writeText(t); toast('📋 Liste kopiert'); } catch (e) { toast('Teilen geht in diesem Browser nicht'); }
      },
    },
  };
}

// ---------- Mehr: Einstellungen, Sicherung, Papierkorb ----------

function exportBackup() {
  const data = JSON.stringify(backupData(APP_VERSION));
  const d = new Date();
  const name = `kochfuchs-sicherung-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  const file = new File([data], name, { type: 'application/json' });
  const touch = navigator.maxTouchPoints > 1;
  if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Kochfuchs-Sicherung' })
      .then(() => { markBackup(); toast('💾 Gesichert'); render(); })
      .catch((e) => { if (e.name !== 'AbortError') download(file); });
    return;
  }
  download(file);
}
function download(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  markBackup();
  toast('💾 Sicherung gespeichert');
  render();
}

function viewMore() {
  const trash = OWN.filter((r) => r.deleted).sort((a, b) => b.deleted - a.deleted);
  const ownN = OWN.filter((r) => !r.deleted).length;
  const diary = Object.keys(S.cooked)
    .map((id) => ({ r: RECIPES.concat(OWN).find((x) => x.id === id), id }))
    .filter((x) => x.r)
    .flatMap(({ r, id }) => S.cooked[id].map((at) => ({ r, id, at })))
    .sort((a, b) => b.at - a.at);
  const opt = (act, val, cur, label) => `<button class="seg${val === cur ? ' on' : ''}" data-act="${act}" data-v="${val}">${label}</button>`;
  app.innerHTML = `
    <header class="top"><div class="brand"><span class="fox">⚙️</span><h1>Mehr</h1></div></header>
    <section class="box">
      <h2>Eure Küche</h2>
      <p>Bis zu welcher Stufe geht euer Herd? Die App rechnet „mittlere Hitze“ usw. passend um.</p>
      <div class="segs">${[3, 6, 9, 12].map((v) => opt('herd', v, S.herdMax, `bis ${v}`)).join('')}</div>
      <p>Wie backt ihr meistens?</p>
      <div class="segs">${opt('oven', 'umluft', S.ovenMode, 'Umluft')}${opt('oven', 'ou', S.ovenMode, 'Ober-/Unterhitze')}</div>
      <p class="hint">Bei Umluft zeigt die App 20 °C weniger an. Die andere Temperatur steht immer klein darunter.</p>
    </section>
    <section class="box">
      <h2>👫 Zusammen kochen</h2>
      <p>${kids().length ? `Dabei: ${faces(kids().map((k) => k.id))}` : 'Legt die Kinder an, dann sagt euch der Fuchs bei jedem Schritt, wer dran ist.'}</p>
      <div class="row"><button class="btn" data-act="kids">${kids().length ? '✏️ Kinder ändern' : '➕ Kinder anlegen'}</button><a class="btn" href="#/abzeichen">🏅 Abzeichen ansehen</a></div>
    </section>
    <section class="box">
      <h2>📔 Zuletzt gekocht</h2>
      ${diary.length ? `<p>Ihr habt schon <b>${diary.length}×</b> mit Kochfuchs gekocht!</p>
      <ul class="trash diary">${diary.slice(0, ui.allDiary ? undefined : 15).map((d) => `<li><span><a href="#/rezept/${esc(d.id)}">${esc(d.r.emoji)} ${esc(d.r.title)}</a>${whoCooked(d.id, d.at).length ? `<small>mit ${faces(whoCooked(d.id, d.at))}</small>` : ''}</span>
        <span class="row">${fmtDate(d.at)}${kids().length ? `<button class="iconbtn" data-act="diarywho" data-key="${esc(d.id)}/${d.at}" aria-label="Wer war dabei?">👫</button>` : ''}<button class="iconbtn" data-act="undiary" data-id="${esc(d.id)}" data-at="${d.at}" aria-label="Eintrag entfernen">✕</button></span>
        ${ui.diaryWho === `${d.id}/${d.at}` ? `<div class="diarywho"><b>Wer war dabei?</b>${kidChips(whoCooked(d.id, d.at), 'diarykid', ` data-id="${esc(d.id)}" data-at="${d.at}"`)}</div>` : ''}</li>`).join('')}</ul>
      ${diary.length > 15 && !ui.allDiary ? `<button class="btn" data-act="alldiary">Alle ${diary.length} Einträge zeigen</button>` : ''}`
      : '<p>Noch nichts eingetragen. Am Ende eines Rezepts tippt ihr auf „✓ Das haben wir gekocht!“, dann steht es hier.</p>'}
    </section>
    <section class="box">
      <h2>💾 Sicherung</h2>
      <p>Eure eigenen Rezepte (${ownN}), Fotos, Lieblinge, das Kochtagebuch, die Kinder mit ihren Abzeichen und die Einkaufsliste liegen nur auf diesem Gerät. Speichert ab und zu eine Sicherungsdatei, am besten in iCloud Drive.</p>
      <p><b>Zuletzt gesichert:</b> ${S.lastBackup ? fmtDate(S.lastBackup) : 'noch nie'}</p>
      <div class="row">
        <button class="btn primary" data-act="backup">💾 Sicherung erstellen</button>
        <button class="btn" data-act="restore">📥 Sicherung einspielen</button>
        <input type="file" id="restorefile" accept=".json,application/json" hidden>
      </div>
      <p class="hint">Auf dem iPad: „Sicherung erstellen“ → „In Dateien sichern“ → iCloud Drive wählen. Beim Einspielen wird nichts gelöscht: Neue Rezepte kommen dazu, geänderte werden auf den neueren Stand gebracht.</p>
    </section>
    ${trash.length ? `<section class="box">
      <h2>🗑 Gelöschte Rezepte</h2>
      <ul class="trash">${trash.map((r) => `<li><span>${esc(r.emoji)} ${esc(r.title)} <small>gelöscht am ${fmtDate(r.deleted)}</small></span>
        <span class="row"><button class="btn" data-act="undel" data-id="${esc(r.id)}">↩ Zurückholen</button><button class="btn danger" data-act="purge" data-id="${esc(r.id)}">Endgültig löschen</button></span></li>`).join('')}</ul>
    </section>` : ''}
    <section class="box">
      <h2>📱 Kochfuchs aufs iPad holen</h2>
      <ol>
        <li>Diese Seite in <b>Safari</b> öffnen.</li>
        <li>Auf das Teilen-Symbol tippen (Quadrat mit Pfeil nach oben).</li>
        <li><b>„Zum Home-Bildschirm“</b> wählen – fertig. Kochfuchs startet dann wie eine App und funktioniert auch ohne Internet.</li>
      </ol>
    </section>
    <section class="box">
      <h2>🦊 Über Kochfuchs</h2>
      <p>Version ${APP_VERSION} · ${RECIPES.length} fertige Rezepte · keine Werbung, kein Konto, alles bleibt auf eurem Gerät.</p>
      <p><a href="#/regeln">🧼 Küchen-Regeln</a></p>
    </section>`;
  const fileInp = document.getElementById('restorefile');
  fileInp.addEventListener('change', async () => {
    const file = fileInp.files[0];
    fileInp.value = '';
    if (!file) return;
    try {
      const obj = JSON.parse(await file.text());
      const info = checkBackup(obj);
      const when = info.date && !isNaN(info.date) ? ` vom ${fmtDate(info.date.getTime())}` : '';
      if (!confirm(`Sicherung${when} mit ${info.count} eigenen ${info.count === 1 ? 'Rezept' : 'Rezepten'} einspielen?\n\nEs wird nichts gelöscht. Gleiche Rezepte werden auf den neueren Stand gebracht.`)) return;
      const res = await importBackup(obj);
      toast(`📥 Fertig: ${res.added} neu, ${res.updated} aktualisiert, ${res.kept} unverändert`);
      shopCount();
      render();
    } catch (e) {
      alert('Die Datei konnte nicht eingespielt werden.\n\n' + (e.message || e));
    }
  });
  return {
    acts: {
      herd: (b) => { S.herdMax = Number(b.dataset.v); save(); render(); },
      oven: (b) => { S.ovenMode = b.dataset.v; save(); render(); },
      backup: () => exportBackup(),
      restore: () => fileInp.click(),
      kids: openKids,
      alldiary: () => { ui.allDiary = true; render(); },
      diarywho: (b) => { ui.diaryWho = ui.diaryWho === b.dataset.key ? '' : b.dataset.key; render(); },
      diarykid: (b) => { const { id, at, kid } = b.dataset; setWhoCooked(id, at, toggle(whoCooked(id, at), kid)); render(); },
      undiary: (b) => {
        const id = b.dataset.id, at = Number(b.dataset.at);
        if (!confirm(`Eintrag vom ${fmtDate(at)} aus dem Kochtagebuch entfernen?`)) return;
        setWhoCooked(id, at, []);
        S.cooked[id] = cookedList(id).filter((x) => x !== at);
        if (!S.cooked[id].length) delete S.cooked[id];
        save();
        render();
      },
      undel: async (b) => { await restoreOwn(b.dataset.id); toast('↩ Rezept ist wieder da'); render(); },
      purge: async (b) => {
        const r = OWN.find((x) => x.id === b.dataset.id);
        if (!r || !confirm(`„${r.title}“ endgültig löschen?\n\nDas kann nicht rückgängig gemacht werden – außer mit einer älteren Sicherungsdatei.`)) return;
        await purgeOwn(r.id);
        render();
      },
    },
  };
}

// ---------- Küchen-Regeln ----------

function viewRules() {
  const rules = [
    ['🧼', 'Hände waschen', 'Vor dem Kochen, nach rohem Fleisch und rohen Eiern: mit Seife, 20 Sekunden lang.'],
    ['👕', 'Schürze an, Haare zusammen', 'Lange Haare zum Zopf binden, weite Ärmel hochkrempeln.'],
    ['🔪', 'Krallengriff', 'Finger der Haltehand einrollen, die Fingerknöchel führen das Messer. Messer nie ins Spülwasser legen – dort sieht man es nicht.'],
    ['🍳', 'Pfannenstiel nach innen', 'Griffe von Töpfen und Pfannen zeigen nie über den Herdrand. So bleibt niemand hängen.'],
    ['🧤', 'Topflappen für alles aus dem Ofen', 'Bleche, Formen und Topfdeckel sind heiß, auch wenn man es nicht sieht.'],
    ['⚡', 'Mixer und Pürierstab', 'Erst den Stecker ziehen, dann hineinfassen oder sauber machen.'],
    ['💨', 'Vorsicht Dampf', 'Beim Deckel-Abnehmen und Abgießen das Gesicht nicht über den Topf halten.'],
    ['👋', 'Mit Erwachsenen', 'Steht bei einem Schritt „👋 Mit Erwachsenen“, holt ihr euch Hilfe dazu.'],
    ['🧽', 'Aufräumen gehört dazu', 'Wer kocht, räumt mit auf – zusammen geht es schnell.'],
  ];
  app.innerHTML = `
    <div class="bar"><a class="back" href="#/">‹ Rezepte</a></div>
    <header class="top"><div class="brand"><span class="fox">🧼</span><h1>Küchen-Regeln</h1></div></header>
    <ul class="rules">${rules.map(([e, h, t]) => `<li><span class="remoji">${e}</span><div><b>${esc(h)}</b><br>${esc(t)}</div></li>`).join('')}</ul>
    <section class="box">
      <h2>Die Geräte-Zeichen</h2>
      <ul class="devlist">${Object.keys(DEVICES).map((t) => `<li>${devIcon(t)}<span>${esc(DEVICES[t].name)}</span></li>`).join('')}</ul>
    </section>`;
  return { acts: {} };
}

function viewMissing() {
  app.innerHTML = `<div class="empty">🤔 Dieses Rezept gibt es nicht (mehr).<br><a class="btn primary" href="#/">Zu den Rezepten</a></div>`;
  return { acts: {} };
}

// ---------- Router ----------

const routes = [
  [/^#?\/?$/, () => viewHome(), 'rezepte'],
  [/^#\/rezept\/([^/]+)$/, (m) => viewRecipe(decodeURIComponent(m[1])), 'rezepte'],
  [/^#\/kochen\/([^/]+)\/(\d+)$/, (m) => viewCook(decodeURIComponent(m[1]), m[2]), ''],
  [/^#\/einkauf$/, () => viewShop(), 'einkauf'],
  [/^#\/neu$/, () => viewEdit(null, false, ctx), 'neu'],
  [/^#\/bearbeiten\/([^/]+)$/, (m) => viewEdit(decodeURIComponent(m[1]), false, ctx), 'neu'],
  [/^#\/kopie\/([^/]+)$/, (m) => viewEdit(decodeURIComponent(m[1]), true, ctx), 'neu'],
  [/^#\/mehr$/, () => viewMore(), 'mehr'],
  [/^#\/regeln$/, () => viewRules(), 'mehr'],
  [/^#\/kinder$/, () => viewKids(ctx), 'mehr'],
  [/^#\/abzeichen$/, () => viewBadges(ctx), 'mehr'],
];

const ctx = { app, getRecipe, toast, render: () => render(), openKids, kidsBack: () => ui.kidsFrom || '#/mehr' };

let lastHash = null;
function render() {
  const h = location.hash || '#/';
  const same = h === lastHash;
  if (current.leave) current.leave(same);
  const found = routes.find(([re]) => re.test(h));
  if (!found) { location.replace('#/'); return; }
  const m = h.match(found[0]);
  current = found[1](m) || { acts: {} };
  document.querySelectorAll('#tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === found[2]));
  if (!same && !/^#?\/?$/.test(h)) window.scrollTo(0, 0);
  lastHash = h;
  shopCount();
  wake();
}

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || !app.contains(b)) return;
  const fn = current.acts && current.acts[b.dataset.act];
  if (fn) { e.preventDefault(); fn(b, e); }
});
document.addEventListener('keydown', (e) => {
  if (current.keys && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) current.keys(e);
});
window.addEventListener('hashchange', render);
// Ton fürs Klingeln bei jedem Fingertipp und beim Zurückkehren freischalten (das iPad schaltet ihn beim Sperren ab)
document.addEventListener('pointerdown', unlockAudio);
document.addEventListener('visibilitychange', () => { if (!document.hidden) unlockAudio(); });

async function start() {
  await loadOwn();
  askPersist();
  initSpeak(updateSpeak);
  initTimers(() => { wake(); if (location.hash.startsWith('#/kochen/')) render(); });
  render();
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
start();
