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

export const jingle = () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => bip(f, 0.12, 'triangle', 0.06), i * 90));

/** Flash ou secousse de l'écran (désactivés en mode calme). */
export function effet(classe: 'flash' | 'secousse'): void {
  if (etat.calme) return;
  document.body.classList.remove(classe);
  void document.body.offsetWidth;
  document.body.classList.add(classe);
}
