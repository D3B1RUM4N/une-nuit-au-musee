// Animations des mini-jeux et mises en scène. Le résultat est déjà décidé par
// le serveur : ici on ne fait que le dévoiler.
import type { Fin, NomJeu, ResultatCaisse, ResultatJeu } from '@musee/shared';
import { RARETE_COULEUR, RARETE_NOM, attendre, echapper, etat } from '../etat.ts';
import type { MuseeScene } from '../scene/MuseeScene.ts';
import { bip, effet, jingle } from '../sons.ts';

const SYMB: Record<string, string> = { NEURONE: '🧠', CERISE: '🍒', ETOILE: '⭐', CLOCHE: '🔔', '7': '7️⃣' };
const ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

type Animation = (scene: MuseeScene, r: ResultatJeu, zone: HTMLElement) => Promise<void>;

// La bille passe sur des numéros de plus en plus lentement.
const roulette: Animation = async (scene, r, zone) => {
  const d = r.details as { numero: number; tombe: string };
  for (let i = 0; i < 22; i++) {
    const n = i === 21 ? d.numero : Math.floor(Math.random() * 37);
    const c = n === 0 ? '#1f9d55' : ROUGES.has(n) ? '#d62839' : '#222';
    zone.innerHTML = `<span style="display:inline-block;min-width:3.5rem;padding:.3rem;border-radius:50%;background:${c}">${n}</span>`;
    bip(500 + (i % 2) * 120, 0.02);
    scene.secouerMachine('roulette', 0.6);
    await attendre(25 + i * i * 0.7);
  }
  zone.innerHTML += ` ${echapper(d.tombe.toUpperCase())}`;
};

// Les rouleaux s'arrêtent un par un ; le dernier traîne (presque-gagné).
const machine: Animation = async (scene, r, zone) => {
  const d = r.details as { rouleaux: string[] };
  const cles = Object.keys(SYMB);
  const affiche = ['❔', '❔', '❔'];
  const rendre = () => { zone.innerHTML = `<span style="font-size:2.2rem;letter-spacing:.6rem">${affiche.join('')}</span>`; };
  for (let rouleau = 0; rouleau < 3; rouleau++) {
    const traine = rouleau === 2 && r.presque;
    for (let i = 0; i < (traine ? 18 : 10); i++) {
      affiche[rouleau] = SYMB[cles[Math.floor(Math.random() * cles.length)]!]!;
      rendre();
      bip(350 + i * 15, 0.02);
      scene.secouerMachine('machine', 0.5);
      await attendre(traine ? 40 + i * 6 : 45);
    }
    affiche[rouleau] = SYMB[d.rouleaux[rouleau]!] ?? '❔';
    rendre();
    bip(220, 0.08, 'sawtooth');
  }
};

// La roue 3D tourne et s'arrête sur le bon segment.
const roue: Animation = async (scene, r, zone) => {
  const d = r.details as { index: number; segments: number[] };
  const n = d.segments.length;
  const pas = (Math.PI * 2) / n;
  const rotation = scene.roue.rotation;
  const depart = rotation.z;
  const cible = depart - (depart % (Math.PI * 2)) + Math.PI * 2 * 5 + d.index * pas;
  const duree = etat.calme ? 200 : 2600;
  const t0 = performance.now();
  let dernier = -1;
  await new Promise<void>((ok) => {
    const tourner = () => {
      const t = Math.min(1, (performance.now() - t0) / duree);
      rotation.z = depart + (cible - depart) * (1 - (1 - t) ** 3);
      const seg = Math.round(rotation.z / pas) % n;
      if (seg !== dernier) { dernier = seg; bip(700, 0.015); }
      zone.textContent = `🎡 x${d.segments[seg]}`;
      if (t < 1) requestAnimationFrame(tourner);
      else ok();
    };
    tourner();
  });
  zone.innerHTML = `🎡 La roue s'arrête sur <b>x${d.segments[d.index]}</b>`;
};

// Le ticket se gratte case par case.
const grattage: Animation = async (_scene, r, zone) => {
  const d = r.details as { grille: string[] };
  const cases = d.grille.map(() => '▒▒');
  for (let i = 0; i < d.grille.length; i++) {
    cases[i] = d.grille[i]!;
    zone.innerHTML = `<div style="display:grid;grid-template-columns:repeat(3,4rem);gap:.3rem;justify-content:center">${cases.map((c) =>
      `<span style="background:#2a1a40;border:1px solid #ff2bd6;padding:.4rem">${echapper(c)}</span>`).join('')}</div>`;
    bip(900 - i * 40, 0.03, 'triangle');
    await attendre(i === d.grille.length - 1 && r.presque ? 700 : 160);
  }
};

const ANIMATIONS: Record<NomJeu, Animation> = { roulette, machine, roue, grattage };

export async function animerJeu(scene: MuseeScene, r: ResultatJeu, zone: HTMLElement): Promise<void> {
  await ANIMATIONS[r.jeu](scene, r, zone);
  const verdict = r.gagne ? `GAGNÉ : +${r.gain}` : r.presque ? 'PERDU... à un cheveu !' : r.gain > 0 ? `Retour : ${r.gain}` : 'PERDU';
  zone.innerHTML += `<br>${verdict}${r.perdus.length ? `<br><span class="erreur">${r.perdus.length} souvenir(s) perdu(s)</span>` : ''}`;
  if (r.gagne) {
    jingle();
    effet('flash');
    scene.gerbe(scene.positionJeu(r.jeu), 0xffc83d, r.multiplicateur >= 5 ? 300 : 120);
  } else effet('secousse');
}

export async function animerCaisse(scene: MuseeScene, r: ResultatCaisse, zone: HTMLElement): Promise<void> {
  // Défilement façon roulette qui ralentit.
  const noms = r.defilement.map((id) => etat.catalogue.find((s) => s.id === id)?.titre ?? id);
  for (const [i, nom] of noms.entries()) {
    zone.textContent = nom;
    bip(400 + i * 40, 0.03);
    await attendre(40 + i * i * 4);
  }
  zone.innerHTML = r.tirages.map((t) => `<span class="r-${t.souvenir.rarete}">${echapper(t.souvenir.titre)} (${RARETE_NOM[t.souvenir.rarete]})</span>
    ${t.doublon ? `<small>doublon détruit : +${t.remboursement}</small>` : '<small>nouveau !</small>'}`).join('<br>');
  if (r.doublon) return;
  const s = r.souvenir;
  jingle();
  scene.gerbe(scene.positionComptoir.clone(), RARETE_COULEUR[s.rarete], s.rarete === 'legendaire' ? 300 : s.rarete === 'commun' ? 60 : 150);
  const tableau = scene.positionTableau(s.id);
  if (tableau) scene.gerbe(tableau, RARETE_COULEUR[s.rarete], 80);
  if (s.rarete !== 'commun') effet('flash');
}

/** Mise en scène de fin dans la 3D avant le bilan. */
export async function sceneDeFin(scene: MuseeScene, fin: Fin): Promise<void> {
  if (fin === 'victoire') {
    scene.gerbesSurTousLesTableaux();
    jingle();
    setTimeout(jingle, 500);
  } else if (fin === 'defaite') {
    // Le musée s'éteint.
    for (let i = 0; i <= 20; i++) {
      scene.lumiere(1 - i / 20);
      await attendre(60);
    }
    bip(110, 0.6, 'sawtooth', 0.05);
  }
  await attendre(fin === 'abandon' ? 0 : 1200);
}
