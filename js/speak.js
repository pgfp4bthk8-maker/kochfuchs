// Schritte vorlesen mit der deutschen Stimme des Geräts (Web Speech API, geht ohne Internet,
// wenn die Stimme auf dem Gerät liegt). Ohne deutsche Stimme zeigt die App den Knopf nicht an.

let current = null; // laufende Ansage (Verweis behalten, sonst bricht Safari sie manchmal ab)
let onState = () => {};

const synth = () => (typeof window !== 'undefined' && 'speechSynthesis' in window && window.SpeechSynthesisUtterance ? window.speechSynthesis : null);

function germanVoice() {
  const s = synth();
  if (!s) return null;
  const all = s.getVoices().filter((v) => /^de([-_]|$)/i.test(v.lang));
  return all.find((v) => v.localService && /^de[-_]DE/i.test(v.lang)) || all.find((v) => v.localService) || all[0] || null;
}

export const canSpeak = () => !!germanVoice();
export const isSpeaking = () => !!current;

// changed(): wird gerufen, wenn das Vorlesen endet oder die Stimmen geladen sind
export function initSpeak(changed) {
  onState = changed;
  const s = synth();
  if (!s) return;
  s.getVoices(); // stößt das Laden der Stimmen an
  if (s.addEventListener) s.addEventListener('voiceschanged', () => onState());
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopSpeak(); });
}

export function speak(text) {
  const s = synth();
  const voice = germanVoice();
  if (!s || !voice) return;
  stopSpeak();
  const u = new window.SpeechSynthesisUtterance(speakable(text));
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = 0.95;
  const done = () => { if (current === u) { current = null; onState(); } };
  u.onend = done;
  u.onerror = done;
  current = u;
  s.speak(u);
}

export function stopSpeak() {
  const s = synth();
  if (!current || !s) return;
  current = null;
  s.cancel();
  onState();
}

// Abkürzungen und Zeichen so umschreiben, dass die Stimme sie richtig liest.
const DER = '(?:gestrichenen |gestrichener )?(?:Esslöffel|Teelöffel|Bund|Becher|Liter|Apfel|Hokkaido)';
const DAS = '(?:Ei\\b|Päckchen|Glas|Stück|Kilogramm)';
const DIE = '(?:kleine |rote |reife )?(?:Dose|Prise|Tasse|Scheibe|Zehe|Messerspitze|Handvoll|Zwiebel|Knoblauchzehe|Banane|Karotte|Zucchini|Paprika|Salatgurke|Gurke|Zitrone|Kartoffel|Tomate|Minute|Kastenform)';
const WORDS = [
  [/z\. ?B\./g, 'zum Beispiel'],
  [/°\s?C/g, 'Grad'],
  [/\bkg\b/g, 'Kilogramm'], [/\bg\b/g, 'Gramm'], [/\bml\b/g, 'Milliliter'], [/([\d½¼¾]) l\b/g, '$1 Liter'],
  [/\bEL\b/g, 'Esslöffel'], [/\bTL\b/g, 'Teelöffel'], [/\bPck\./g, 'Päckchen'], [/\bMsp\./g, 'Messerspitze'],
  [/Ober-\/Unterhitze/g, 'Ober- und Unterhitze'],
  // „1 Zwiebel“ liest die Stimme sonst als „eins Zwiebel“
  [/(^|[^\d,.½¼¾])1½ /g, '$1eineinhalb '], [/2½ /g, 'zweieinhalb '], [/3½ /g, 'dreieinhalb '], [/4½ /g, 'viereinhalb '],
  [/(\d)½/g, '$1 einhalb'], [/(\d)¼/g, '$1 ein Viertel'], [/(\d)¾/g, '$1 drei Viertel'],
  [new RegExp(`½ (?=${DER})`, 'g'), 'einen halben '], [new RegExp(`½ (?=${DAS})`, 'g'), 'ein halbes '], [/½ /g, 'eine halbe '],
  [/¼ /g, 'ein Viertel '], [/¾ /g, 'drei Viertel '],
  [new RegExp(`(^|[^\\d,.])1 (?=${DER})`, 'g'), '$1einen '], [new RegExp(`(^|[^\\d,.])1 (?=${DAS})`, 'g'), '$1ein '], [new RegExp(`(^|[^\\d,.])1 (?=${DIE})`, 'g'), '$1eine '],
  [/[„“”"]/g, ''], [/\s*·\s*/g, ', '], [/\s+[–—]\s+/g, ', '],
];
export function speakable(text) {
  return WORDS.reduce((t, [re, to]) => t.replace(re, to), String(text)).replace(/\s+/g, ' ').trim();
}
