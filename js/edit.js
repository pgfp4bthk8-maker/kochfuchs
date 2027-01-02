// Formular für eigene Rezepte: neu anlegen, bearbeiten, fertiges Rezept als Kopie übernehmen.
// Der Entwurf bleibt im Speicher, solange die App offen ist – wer kurz wegtippt, verliert nichts.
import { CATS, LEVELS, DEVICES, DEVICE_IDS, parseIng, ingLine, stepPlain, deviceInfo, esc } from './kitchen.js';
import { S, save, putOwn, newId, dbOk } from './store.js';

const EMOJIS = ['🍽️', '🍝', '🍕', '🥔', '🍗', '🍔', '🌭', '🌮', '🌯', '🥙', '🍲', '🍛', '🍜', '🥘', '🍚', '🐟', '🥗', '🥦', '🥕', '🎃', '🍅', '🥒', '🍳', '🥞', '🧇', '🥐', '🍞', '🥪', '🧀', '🥚', '🍎', '🍌', '🍓', '🍒', '🍰', '🎂', '🧁', '🍪', '🍩', '🍫', '🍮', '🍦', '🥤', '🍿'];

let draft = null;

const emptyStep = () => ({ t: '', dev: '', devText: '', timer: '', adult: false, adultText: '' });

function makeDraft(id, copy, getRecipe) {
  const key = location.hash;
  const r = id ? getRecipe(id) : null;
  if (!r) {
    return { key, id: '', title: '', emoji: '🍽️', cat: 'haupt', servings: 4, time: '', level: 1, veg: false, intro: '', ings: '', tools: '', steps: [emptyStep()], photo: '', created: 0, missing: !!id };
  }
  const steps = r.steps.map((s) => {
    let devText = '';
    if (s.dev) {
      if (r.own) devText = s.dev.text || '';
      else { const d = deviceInfo(s.dev, S); devText = [d.main].concat(d.subs).filter(Boolean).join(' · '); }
    }
    return {
      t: r.own ? s.t : stepPlain(s.t, r),
      dev: s.dev ? s.dev.type : '',
      devText,
      timer: s.timer || '',
      adult: !!s.adult,
      adultText: typeof s.adult === 'string' ? s.adult : '',
    };
  });
  return {
    key,
    id: copy ? '' : r.id,
    title: copy ? `${r.title} (unsere Version)` : r.title,
    emoji: r.emoji,
    cat: r.cat,
    servings: r.servings,
    time: r.time || '',
    level: r.level,
    veg: !!r.veg,
    intro: r.intro || '',
    ings: r.ings.map(ingLine).join('\n'),
    tools: r.tools.join(', '),
    steps: steps.length ? steps : [emptyStep()],
    photo: copy ? '' : r.photo || '',
    created: copy ? 0 : r.created || 0,
  };
}

// Foto verkleinern (längste Seite 1200 px, JPEG) – so bleibt der Speicher klein.
function readPhoto(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      res(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Das Bild konnte nicht gelesen werden.')); };
    img.src = url;
  });
}

function stepEditor(s, i, n) {
  return `<fieldset class="stepedit" data-i="${i}">
    <div class="stephead"><b>Schritt ${i + 1}</b><span class="sp"></span>
      <button type="button" class="iconbtn" data-eact="up" ${i === 0 ? 'disabled' : ''} aria-label="nach oben">▲</button>
      <button type="button" class="iconbtn" data-eact="down" ${i === n - 1 ? 'disabled' : ''} aria-label="nach unten">▼</button>
      <button type="button" class="iconbtn" data-eact="rmstep" aria-label="Schritt löschen">🗑</button>
    </div>
    <textarea data-f="t" rows="3" placeholder="Was ist zu tun? Kurz und klar, z. B. „Rühre die Eier mit dem Zucker schaumig.“">${esc(s.t)}</textarea>
    <div class="grid3">
      <label>Gerät<select data-f="dev"><option value="">– kein Gerät –</option>${DEVICE_IDS.map((t) => `<option value="${t}"${s.dev === t ? ' selected' : ''}>${esc(DEVICES[t].name)}</option>`).join('')}</select></label>
      <label>Einstellung<input data-f="devText" value="${esc(s.devText)}" placeholder="z. B. 180 °C Umluft, Stufe 6"></label>
      <label>Timer (Minuten)<input data-f="timer" type="number" inputmode="numeric" min="0" max="600" value="${esc(s.timer)}"></label>
    </div>
    <label class="checkrow"><input type="checkbox" data-f="adult"${s.adult ? ' checked' : ''}> 👋 Mit Erwachsenen</label>
    <input data-f="adultText" class="${s.adult ? '' : 'hide'}" value="${esc(s.adultText)}" placeholder="Warum? z. B. „Heißes Fett kann spritzen.“">
  </fieldset>`;
}

function ingPreview(text) {
  const list = text.split('\n').map(parseIng).filter(Boolean);
  if (!list.length) return '';
  return 'So versteht die App die Zutaten: ' + list.map((g) => `<span class="pi">${g.a != null ? `<b>${esc(ingLine({ a: g.a, u: g.u, n: '' }).trim())}</b> ` : ''}${esc(g.n)}</span>`).join(' ');
}

export function viewEdit(id, copy, ctx) {
  const { app, getRecipe, toast } = ctx;
  if (!draft || draft.key !== location.hash) draft = makeDraft(id, copy, getRecipe);
  const d = draft;
  const backTo = d.id ? `#/rezept/${d.id}` : id ? `#/rezept/${id}` : '#/';
  const heading = d.missing ? 'Neues Rezept' : copy ? 'Rezept kopieren' : id ? 'Rezept bearbeiten' : 'Neues Rezept';
  app.innerHTML = `<div id="editview">
    <div class="bar"><a class="back" href="${esc(backTo)}" data-eact="cancel">‹ Abbrechen</a></div>
    <header class="top"><div class="brand"><span class="fox">✏️</span><h1>${heading}</h1></div></header>
    ${copy ? '<div class="banner">📋 Das ist eine Kopie. Ändere, was ihr anders macht – das Original bleibt, wie es ist.</div>' : ''}
    <form id="ef" class="form" autocomplete="off">
      <section class="box">
        <label>Name des Rezepts<input name="title" value="${esc(d.title)}" placeholder="z. B. Omas Kartoffelsuppe" maxlength="120"></label>
        <div class="flabel">Bild</div>
        <div class="photorow">
          <div id="photoprev">${photoPrev(d)}</div>
          <div class="row">
            <button type="button" class="btn" data-eact="photo">📷 Foto machen oder wählen</button>
            ${d.photo ? '<button type="button" class="btn" data-eact="nophoto">Foto entfernen</button>' : ''}
          </div>
          <input type="file" id="photofile" accept="image/*" hidden>
        </div>
        <details class="emojis"><summary>Oder ein Zeichen aussuchen: ${esc(d.emoji)}</summary>
          <div class="emojigrid">${EMOJIS.map((e) => `<button type="button" class="${e === d.emoji ? 'on' : ''}" data-eact="emoji" data-e="${e}">${e}</button>`).join('')}</div>
        </details>
        <label>Kategorie<select name="cat">${CATS.map((c) => `<option value="${c.id}"${d.cat === c.id ? ' selected' : ''}>${c.emoji} ${esc(c.name)}</option>`).join('')}</select></label>
        <div class="grid3">
          <label>Portionen<input name="servings" type="number" inputmode="numeric" min="1" max="100" value="${esc(d.servings)}"></label>
          <label>Zeit gesamt (Min.)<input name="time" type="number" inputmode="numeric" min="0" max="1440" value="${esc(d.time)}"></label>
          <label>Schwierigkeit<select name="level">${[1, 2, 3].map((l) => `<option value="${l}"${Number(d.level) === l ? ' selected' : ''}>${LEVELS[l]}</option>`).join('')}</select></label>
        </div>
        <label class="checkrow"><input type="checkbox" name="veg"${d.veg ? ' checked' : ''}> 🌱 Vegetarisch</label>
        <label>Kurze Beschreibung<textarea name="intro" rows="2" placeholder="Was ist das Besondere?">${esc(d.intro)}</textarea></label>
      </section>
      <section class="box">
        <h2>Zutaten</h2>
        <p class="hint">Eine Zutat pro Zeile, die Menge vorne: „200 g Mehl“, „2 Eier“, „1 Prise Salz“. Dann kann die App die Portionen umrechnen.</p>
        <textarea name="ings" rows="8" placeholder="200 g Mehl&#10;2 Eier&#10;1 Prise Salz">${esc(d.ings)}</textarea>
        <p class="hint" id="ingprev">${ingPreview(d.ings)}</p>
        <label>Was man sonst braucht (mit Komma getrennt)<input name="tools" value="${esc(d.tools)}" placeholder="Schüssel, Schneebesen, Pfanne"></label>
      </section>
      <section class="box">
        <h2>Schritte</h2>
        <div id="steps">${d.steps.map((s, i) => stepEditor(s, i, d.steps.length)).join('')}</div>
        <button type="button" class="btn" data-eact="addstep">➕ Schritt dazu</button>
      </section>
      <div class="row actions">
        <button type="submit" class="btn primary big">💾 Speichern</button>
        <a class="btn big" href="${esc(backTo)}" data-eact="cancel">Abbrechen</a>
      </div>
    </form></div>`;

  const form = document.getElementById('ef');
  const sync = () => {
    const fd = new FormData(form);
    for (const k of ['title', 'cat', 'servings', 'time', 'level', 'intro', 'ings', 'tools']) d[k] = fd.get(k) || '';
    d.veg = !!form.elements.veg.checked;
    form.querySelectorAll('.stepedit').forEach((fs) => {
      const s = d.steps[Number(fs.dataset.i)];
      if (!s) return;
      fs.querySelectorAll('[data-f]').forEach((el) => { s[el.dataset.f] = el.type === 'checkbox' ? el.checked : el.value; });
    });
  };
  const redrawSteps = () => {
    document.getElementById('steps').innerHTML = d.steps.map((s, i) => stepEditor(s, i, d.steps.length)).join('');
  };

  form.addEventListener('input', (e) => {
    sync();
    if (e.target.name === 'ings') document.getElementById('ingprev').innerHTML = ingPreview(d.ings);
    if (e.target.dataset.f === 'adult') e.target.closest('.stepedit').querySelector('[data-f="adultText"]').classList.toggle('hide', !e.target.checked);
  });

  const photoInp = document.getElementById('photofile');
  photoInp.addEventListener('change', async () => {
    const f = photoInp.files[0];
    photoInp.value = '';
    if (!f) return;
    try {
      sync();
      d.photo = await readPhoto(f);
      ctx.render();
    } catch (e) { alert(e.message); }
  });

  // Alle Knöpfe mit data-eact über einen einzigen Zuhörer (auch nach dem Neuzeichnen der Schritte)
  document.getElementById('editview').addEventListener('click', (e) => {
    const b = e.target.closest('[data-eact]');
    if (!b) return;
    const act = b.dataset.eact;
    if (act === 'cancel') { draft = null; return; } // der Link führt zurück
    e.preventDefault();
    sync();
    const fs = b.closest('.stepedit');
    const i = fs ? Number(fs.dataset.i) : -1;
    if (act === 'photo') photoInp.click();
    else if (act === 'nophoto') { d.photo = ''; ctx.render(); }
    else if (act === 'emoji') { d.emoji = b.dataset.e; ctx.render(); }
    else if (act === 'addstep') {
      d.steps.push(emptyStep());
      redrawSteps();
      const last = document.querySelector('.stepedit:last-child textarea');
      if (last) last.focus();
    } else if (act === 'rmstep') {
      if (d.steps[i].t.trim() && !confirm(`Schritt ${i + 1} löschen?`)) return;
      d.steps.splice(i, 1);
      if (!d.steps.length) d.steps.push(emptyStep());
      redrawSteps();
    } else if (act === 'up' && i > 0) { [d.steps[i - 1], d.steps[i]] = [d.steps[i], d.steps[i - 1]]; redrawSteps(); }
    else if (act === 'down' && i < d.steps.length - 1) { [d.steps[i + 1], d.steps[i]] = [d.steps[i], d.steps[i + 1]]; redrawSteps(); }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    sync();
    if (!d.title.trim()) { alert('Bitte gib dem Rezept einen Namen.'); form.elements.title.focus(); return; }
    if (!dbOk) { alert('Dieser Browser kann leider keine eigenen Rezepte speichern (privates Surfen?).'); return; }
    const r = {
      id: d.id || newId(),
      title: d.title.trim(),
      emoji: d.emoji,
      cat: d.cat,
      servings: Number(d.servings) || 4,
      time: Number(d.time) || 0,
      level: Number(d.level) || 1,
      veg: d.veg,
      intro: d.intro.trim(),
      ings: d.ings.split('\n').map(parseIng).filter(Boolean),
      tools: d.tools.split(',').map((t) => t.trim()).filter(Boolean),
      steps: d.steps.filter((s) => s.t.trim()).map((s) => ({
        t: s.t.trim(),
        dev: s.dev ? { type: s.dev, text: s.devText.trim() } : null,
        timer: Number(s.timer) || 0,
        adult: s.adult ? (s.adultText.trim() || true) : false,
      })),
      photo: d.photo,
      created: d.created || Date.now(),
    };
    try {
      const saved = await putOwn(r);
      delete S.have[saved.id];
      delete S.servings[saved.id];
      delete S.cookAt[saved.id];
      delete S.team[saved.id];
      save();
      draft = null;
      toast('💾 Rezept gespeichert');
      location.hash = `#/rezept/${saved.id}`;
    } catch (err) {
      alert('Speichern hat nicht geklappt.\n\n' + (err.message || err) + '\n\nVielleicht ist der Speicher voll – ein kleineres Foto hilft.');
    }
  });
  return { acts: {} };
}

function photoPrev(d) {
  return d.photo
    ? `<div class="pic big photo"><img src="${d.photo}" alt="Foto des Rezepts"></div>`
    : `<div class="pic big"><span>${esc(d.emoji)}</span></div>`;
}
