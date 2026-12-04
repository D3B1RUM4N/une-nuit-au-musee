import { etat } from './etat.ts';

// Sons synthétisés : aucun fichier ni service externe.
let audio: AudioContext | undefined;

export function bip(freq = 880, duree = 0.08, type: OscillatorType = 'square', volume = 0.04): void {
  if (etat.calme) return;
  audio ??= new AudioContext();
  const o = audio.createOscillator();
  const g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.value = volume;
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + duree);
}

/** Coup de théâtre : souffle grave puis accord dissonant qui claque et s'éteint. */
export function surgissement(): void {
  if (etat.calme) return;
  audio ??= new AudioContext();
  const t = audio.currentTime;
  const sortie = audio.createGain();
  sortie.gain.setValueAtTime(0.22, t);
  sortie.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
  sortie.connect(audio.destination);
  // Souffle : bruit blanc bref.
  const bruit = audio.createBuffer(1, audio.sampleRate * 0.4, audio.sampleRate);
  const d = bruit.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = audio.createBufferSource();
  src.buffer = bruit;
  src.connect(sortie);
  src.start(t);
  // Accord dissonant (triton + seconde mineure), qui glisse vers le grave.
  for (const f of [233, 330, 349, 466]) {
    const o = audio.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.7, t + 0.8);
    o.connect(sortie);
    o.start(t);
    o.stop(t + 0.9);
  }
}

export const jingle = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => bip(f, 0.12, 'triangle', 0.06), i * 90));

/** Flash ou secousse de l'écran (désactivés en mode calme). */
export function effet(classe: 'flash' | 'secousse'): void {
  if (etat.calme) return;
  document.body.classList.remove(classe);
  void document.body.offsetWidth;
  document.body.classList.add(classe);
}
