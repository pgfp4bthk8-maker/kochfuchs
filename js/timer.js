// Timer: laufen über die Uhrzeit (Ende als Zeitpunkt), überleben also Seitenwechsel und Neuladen.
// Anzeige oben als Leiste (#timers). Ist die Zeit um, erscheint ein großes Fenster (#ring) mit Klingelton.
// Hinweis: Wird das iPad gesperrt oder die App verlassen, schläft JavaScript – geklingelt wird dann,
// sobald die App wieder offen ist. Deshalb hält die App den Bildschirm an, solange ein Timer läuft.
import { S, save } from './store.js';
import { esc, uid } from './kitchen.js';
import { stopSpeak } from './speak.js';

// Länger abgelaufene Timer (z. B. von gestern) verschwinden still, statt zu klingeln.
const STALE = 2 * 3600e3;

let actx = null;
let beepLoop = null;
let onChange = () => {};

// Ton freischalten: iPad erlaubt Töne erst nach einem Fingertipp
export function unlockAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    // iPad: nach Sperren oder App-Wechsel steht der Ton oft auf „suspended“ oder „interrupted“
    if (actx.state !== 'running') {
      const p = actx.resume();
      if (p && p.catch) p.catch(() => {});
    }
  } catch (e) { /* ohne Ton geht es auch */ }
}

function beep() {
  unlockAudio();
  // Solange der Ton gesperrt ist, nichts einplanen: Sonst sammeln sich die Töne und kommen alle auf einmal.
  if (!actx || actx.state !== 'running') return;
  const t0 = actx.currentTime;
  [0, 0.25, 0.5].forEach((d, i) => {
    const o = actx.createOscillator();
    const g = actx.createGain();
    o.type = 'sine';
    o.frequency.value = i === 2 ? 1175 : 880;
    g.gain.setValueAtTime(0.0001, t0 + d);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.2);
    o.connect(g);
    g.connect(actx.destination);
    o.start(t0 + d);
    o.stop(t0 + d + 0.22);
  });
}

export function initTimers(changed) {
  onChange = changed || onChange;
  setInterval(tick, 500);
  tick();
}

export function startTimer(label, minutes, ref) {
  unlockAudio();
  const ms = Math.round(minutes * 60000);
  S.timers.push({ id: uid(), label, end: Date.now() + ms, total: ms, ref: ref || '' });
  save();
  tick();
  onChange();
}

export function stopTimer(id) {
  S.timers = S.timers.filter((t) => t.id !== id);
  save();
  tick();
  onChange();
}

export function addMinute(id) {
  const t = S.timers.find((x) => x.id === id);
  if (!t) return;
  t.end = Math.max(t.end, Date.now()) + 60000;
  save();
  tick();
}

export const timerFor = (ref) => S.timers.find((t) => t.ref === ref);

export function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

// „Vor 12 Minuten abgelaufen“ – leer, wenn es gerade erst passiert ist
export function lateText(ms) {
  const min = Math.floor(ms / 60000);
  if (min < 1) return '';
  if (min < 60) return `Vor ${min} ${min === 1 ? 'Minute' : 'Minuten'} abgelaufen`;
  return 'Vor über einer Stunde abgelaufen';
}

function tick() {
  const now = Date.now();
  if (S.timers.some((t) => now - t.end > STALE)) {
    S.timers = S.timers.filter((t) => now - t.end <= STALE);
    save();
    onChange();
  }
  const bar = document.getElementById('timers');
  if (bar) {
    const html = S.timers.map((t) => {
      const left = t.end - now;
      const done = left <= 0;
      return `<div class="tchip${done ? ' done' : ''}">
        <a href="${t.ref ? '#/kochen/' + esc(t.ref) : '#/'}" class="tlabel">⏱ ${esc(t.label)}</a>
        <span class="tleft">${done ? 'Fertig!' : clock(left)}</span>
        <button class="tstop" data-tstop="${esc(t.id)}" aria-label="Timer anhalten">✕</button>
      </div>`;
    }).join('');
    if (bar.innerHTML !== html) bar.innerHTML = html;
    bar.hidden = !S.timers.length;
    document.body.classList.toggle('has-timers', S.timers.length > 0);
  }
  // Klingeln?
  const ringing = S.timers.filter((t) => t.end <= now);
  const box = document.getElementById('ring');
  if (!box) return;
  if (ringing.length) {
    const t = ringing[0];
    if (box.hidden || box.dataset.id !== t.id) {
      box.dataset.id = t.id;
      box.innerHTML = `<div class="ringbox">
        <div class="ringicon">⏰</div>
        <h2>Zeit ist um!</h2>
        <p>${esc(t.label)}</p>
        <p class="ringlate" hidden></p>
        <p class="ringhint" hidden>🔈 Kein Ton? Tipp einmal irgendwo auf den Bildschirm.</p>
        <button class="btn big primary" data-ringoff="${esc(t.id)}">✓ Alles klar – aus</button>
        <button class="btn" data-ringplus="${esc(t.id)}">+ 1 Minute</button>
      </div>`;
      box.hidden = false;
      stopSpeak(); // das Klingeln geht vor
    }
    const late = box.querySelector('.ringlate');
    if (late) { late.textContent = lateText(now - t.end); late.hidden = !late.textContent; }
    const hint = box.querySelector('.ringhint');
    if (hint) hint.hidden = !!actx && actx.state === 'running';
    if (!beepLoop) { beep(); beepLoop = setInterval(beep, 1200); }
  } else {
    box.hidden = true;
    box.dataset.id = '';
    if (beepLoop) { clearInterval(beepLoop); beepLoop = null; }
  }
}

// Knöpfe in Timer-Leiste und Klingel-Fenster
document.addEventListener('click', (e) => {
  const stop = e.target.closest('[data-tstop]');
  if (stop) {
    const t = S.timers.find((x) => x.id === stop.dataset.tstop);
    if (t && (t.end <= Date.now() || confirm(`Timer „${t.label}“ anhalten?`))) stopTimer(t.id);
    return;
  }
  const off = e.target.closest('[data-ringoff]');
  if (off) { stopTimer(off.dataset.ringoff); return; }
  const plus = e.target.closest('[data-ringplus]');
  if (plus) addMinute(plus.dataset.ringplus);
});
