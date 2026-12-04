// Animations des mini-jeux et mises en scène. Le résultat est déjà décidé par
// le serveur : ici on ne fait que le dévoiler.
import type { Fin, NomJeu, ResultatCaisse, ResultatJeu, Souvenir } from '@musee/shared';
import { $, RARETE_COULEUR, RARETE_NOM, attendre, echapper, etat } from '../etat.ts';
import type { MuseeScene } from '../scene/MuseeScene.ts';
import { bip, effet, jingle } from '../sons.ts';
import { gratterTicket } from './grattage.ts';
import { revelerCarte } from './revelation.ts';

const SYMB: Record<string, string> = { NEURONE: '🧠', CERISE: '🍒', ETOILE: '⭐', CLOCHE: '🔔', '7': '7️⃣' };
const ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

type Animation = (scene: MuseeScene, r: ResultatJeu, zone: HTMLElement) => Promise<void>;

// La vraie bille tourne dans le cylindre 3D et tombe sur le numéro tiré par le serveur.
const roulette: Animation = async (scene, r, zone) => {
  const d = r.details as { numero: number; tombe: string; libelle?: string };
  zone.textContent = 'Rien ne va plus…';
  const cliquetis = setInterval(() => bip(500 + Math.random() * 200, 0.015), 140);
  await scene.lancerBille(d.numero);
  clearInterval(cliquetis);
  const c = d.numero === 0 ? '#1c7a4c' : ROUGES.has(d.numero) ? '#9e1f2d' : '#16110f';
  zone.innerHTML = `<span class="numero" style="background:${c}">${d.numero}</span> ${echapper(d.tombe[0]!.toUpperCase() + d.tombe.slice(1))}${d.libelle ? ` <small class="pari-joue">· ton pari : ${echapper(d.libelle)}</small>` : ''}`;
};

// Les rouleaux 3D s'arrêtent un par un ; le dernier traîne (presque-gagné).
const machine: Animation = async (scene, r, zone) => {
  const d = r.details as { rouleaux: string[] };
  zone.textContent = 'Les rouleaux tournent…';
  const cliquetis = setInterval(() => bip(350 + Math.random() * 120, 0.02), 90);
  await scene.tournerRouleaux(d.rouleaux, r.presque);
  if (r.gagne) scene.machineFete(palierGain(r));
  clearInterval(cliquetis);
  bip(220, 0.08, 'sawtooth');
  zone.innerHTML = `<span style="font-size:2.2rem;letter-spacing:.6rem">${d.rouleaux.map((s) => SYMB[s] ?? '❔').join('')}</span>`;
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
  zone.innerHTML = d.segments[d.index] ? `🎡 La roue s'arrête sur <b>x${d.segments[d.index]}</b>` : "🎡 La roue s'arrête sur <b>✕</b>";
};

// Le joueur gratte lui-même le ticket ; le ticket 3D se découvre en même temps.
const grattage: Animation = async (scene, r, zone) => {
  const d = r.details as { grille: string[] };
  const ticket = d.grille.map(() => '');
  scene.majTicket(ticket);
  zone.textContent = 'Gratte ton ticket !';
  await gratterTicket(d.grille, (i) => {
    ticket[i] = d.grille[i]!;
    scene.majTicket(ticket);
  });
  zone.textContent = '';
};

/** Palier d'un gain : 1 petit, 2 beau, 3 gros, 4 jackpot. */
export function palierGain(r: ResultatJeu): number {
  if (r.multiplicateur >= 15 || r.gain >= 2000) return 4;
  if (r.multiplicateur >= 5 || r.gain >= 600) return 3;
  if (r.multiplicateur >= 2.5 || r.gain >= 200) return 2;
  return 1;
}

const TITRES_GAIN = ['', 'Gagné !', 'Beau gain !', 'GROS GAIN !', 'JACKPOT !!!'];

/** Le tirage en gros, repris sur l'écran de résultat (numéro, rouleaux, segment, ticket). */
function tirageEnGros(r: ResultatJeu): string {
  const d = r.details as { numero?: number; rouleaux?: string[]; index?: number; segments?: number[]; grille?: string[] };
  if (r.jeu === 'roulette' && d.numero !== undefined) {
    const c = d.numero === 0 ? 'vert' : ROUGES.has(d.numero) ? 'rouge' : 'noir';
    return `<span class="numero ${c}">${d.numero}</span>`;
  }
  if (r.jeu === 'machine' && d.rouleaux) return d.rouleaux.map((s) => `<span>${SYMB[s] ?? '❔'}</span>`).join('');
  if (r.jeu === 'roue' && d.segments && d.index !== undefined) return `🎡 ${d.segments[d.index] ? `x${d.segments[d.index]}` : '✕'}`;
  if (r.jeu === 'grattage' && d.grille) return `<span class="mini-grille">${d.grille.map((c) => `<span>${echapper(c)}</span>`).join('')}</span>`;
  return '';
}

/** Ligne sous le montant : souvenirs perdus ou récupérés pendant le coup. */
function ligneSouvenirs(r: ResultatJeu): string {
  if (r.perdus.length) return `<div class="souvenirs-perdus">${r.perdus.length} souvenir${r.perdus.length > 1 ? 's' : ''} perdu${r.perdus.length > 1 ? 's' : ''}</div>`;
  if (r.recuperes.length) return `<div class="sous">${r.recuperes.length} souvenir${r.recuperes.length > 1 ? 's' : ''} sauvé${r.recuperes.length > 1 ? 's' : ''}</div>`;
  return '';
}

let finGain: ReturnType<typeof setTimeout> | undefined;

/** Plus le gain est gros, plus la fête est longue, bruyante et lumineuse. */
function celebrer(scene: MuseeScene, r: ResultatJeu): void {
  const palier = palierGain(r);
  scene.feter(palier);
  for (let i = 0; i < palier; i++) setTimeout(() => { jingle(); effet('flash'); }, i * 450);
  scene.gerbe(scene.positionJeu(r.jeu), 0xe3c577, 80 * palier * palier);
  if (palier >= 3) effet('secousse');
  // Le résultat s'affiche en grand à chaque gain, même petit (en mode calme aussi, sans animation).
  clearTimeout(finGain);
  $('#perte').hidden = true;
  const ecran = $('#gain');
  ecran.className = `palier-${palier}`;
  ecran.innerHTML = `<div class="tirage-gros">${tirageEnGros(r)}</div><div class="titre-gain">${TITRES_GAIN[palier]}</div><div class="montant">+<span>0</span></div><div class="sous">neurones · x${r.multiplicateur}</div>${ligneSouvenirs(r)}`;
  // Pièces qui tombent : leur nombre grimpe avec le palier.
  if (!etat.calme) for (let i = 0; i < [0, 8, 25, 60, 140][palier]!; i++) {
    const piece = document.createElement('i');
    piece.className = 'piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.animationDelay = `${Math.random() * (palier * 0.6)}s`;
    piece.style.animationDuration = `${1.4 + Math.random() * 1.4}s`;
    ecran.append(piece);
  }
  ecran.hidden = false;
  // Compteur qui monte, avec un tic de plus en plus aigu.
  const montant = ecran.querySelector('.montant span')!;
  const duree = etat.calme ? 0 : 500 + 450 * palier;
  const t0 = performance.now();
  let dernier = 0;
  const compter = () => {
    const t = duree ? Math.min(1, (performance.now() - t0) / duree) : 1;
    const v = Math.round(r.gain * (1 - (1 - t) ** 3));
    montant.textContent = v.toLocaleString('fr-FR');
    if (v - dernier > r.gain / 25) { dernier = v; bip(500 + 700 * t, 0.025, 'triangle'); }
    if (t < 1) requestAnimationFrame(compter);
    else finGain = setTimeout(() => { ecran.hidden = true; ecran.innerHTML = ''; }, 900 + 400 * palier);
  };
  compter();
}

/** Grosse mise : la machine s'illumine avant même le résultat. */
export function annoncerMise(scene: MuseeScene, jeu: NomJeu, niveau: number): void {
  if (niveau < 2) return;
  scene.gerbe(scene.positionJeu(jeu), 0xffc457, 40 * niveau);
  [0, 1, 2, 3].slice(0, niveau).forEach((i) => setTimeout(() => bip(300 + i * 150, 0.09, 'sawtooth', 0.035), i * 110));
  if (niveau >= 4) effet('secousse');
}

const ANIMATIONS: Record<NomJeu, Animation> = { roulette, machine, roue, grattage };

export async function animerJeu(scene: MuseeScene, r: ResultatJeu, zone: HTMLElement): Promise<void> {
  await ANIMATIONS[r.jeu](scene, r, zone);
  // Le résultat s'affiche en grand au centre de l'écran (celebrer / perdre) ; le panneau
  // n'en garde qu'une phrase pour les lecteurs d'écran, pour ne pas l'afficher deux fois.
  const texte = r.gagne ? `Gagné : +${r.gain} neurones` : r.presque ? 'Perdu… à un cheveu !' : r.gain > 0 ? `Retour : ${r.gain} neurones` : `Perdu : −${r.total} neurones`;
  const detail = r.perdus.length ? `, ${r.perdus.length} souvenir(s) perdu(s)` : '';
  zone.innerHTML = `<span class="lecteur">${texte}${detail}</span>`;
  if (r.gagne) celebrer(scene, r);
  else perdre(scene, r);
}

/** Défaite : son qui descend, lumières qui baissent, montant perdu qui s'effondre. */
let finPerte: ReturnType<typeof setTimeout> | undefined;
function perdre(scene: MuseeScene, r: ResultatJeu): void {
  effet('secousse');
  [392, 330, 262, 196].forEach((f, i) => setTimeout(() => bip(f, 0.16, 'sawtooth', 0.03), i * 170));
  // Les lumières de la salle baissent un instant.
  if (!etat.calme) for (let i = 0; i <= 10; i++) setTimeout(() => scene.lumiere(1 - 0.55 * Math.sin((i / 10) * Math.PI)), i * 90);
  clearTimeout(finPerte);
  $('#gain').hidden = true;
  const ecran = $('#perte');
  // Un remboursement partiel reste une perte, mais on le présente comme un « retour ».
  const titre = r.presque ? 'Si près…' : r.gain > 0 ? 'Retour' : 'Perdu';
  const montant = r.gain > 0 ? `${r.net}` : `−${r.total}`;
  ecran.innerHTML = `<div class="tirage-gros">${tirageEnGros(r)}</div><div class="titre-perte">${titre}</div><b>${montant.replace('-', '−')}</b>${ligneSouvenirs(r)}<button class="principal rejouer">↻ Rejouer</button>`;
  ecran.hidden = false;
  finPerte = setTimeout(() => { ecran.hidden = true; }, 2600);
  // Rejouer tout de suite, sans chercher le bouton : la mise reste la même.
  ecran.querySelector('.rejouer')!.addEventListener('click', () => {
    clearTimeout(finPerte);
    ecran.hidden = true;
    document.querySelector<HTMLButtonElement>('#btn-miser')?.click();
  });
}

const CARTE_GAGNANTE = 40;

/** Carte d'un souvenir. Avec `objet`, un épique ou un légendaire montre son objet 3D à la place de l'image. */
function carte(s: Souvenir, classe = '', objet = false): string {
  const enRelief = objet && (s.rarete === 'epique' || s.rarete === 'legendaire');
  const visuel = enRelief
    ? `<div class="objet-3d" data-objet="${s.id}">${s.image ? `<img src="/${echapper(s.image)}" alt="">` : ''}</div>`
    : s.image ? `<img src="/${echapper(s.image)}" alt="" loading="eager">` : '';
  return `<div class="carte r-bord-${s.rarete} ${enRelief ? 'carte-objet' : ''} ${classe}">
    ${visuel}
    <b>${echapper(s.titre)}</b><small>${RARETE_NOM[s.rarete]}</small></div>`;
}

/**
 * Ouverture façon loot box : une bande de cartes défile sous un repère et ralentit
 * jusqu'au souvenir tiré par le serveur. La bande est décorative, et truquée comme
 * les vraies : un légendaire s'arrête presque toujours juste à côté du repère.
 */
async function bandeDefilante(r: ResultatCaisse): Promise<void> {
  const ecran = $('#ouverture');
  const parId = (id: string) => etat.catalogue.find((s) => s.id === id);
  const decor = r.defilement.map(parId).filter((s): s is Souvenir => Boolean(s));
  const legendaires = etat.catalogue.filter((s) => s.rarete === 'legendaire');
  const cartes = Array.from({ length: CARTE_GAGNANTE + 6 }, (_, i) => decor[i % decor.length] ?? r.souvenir);
  cartes[CARTE_GAGNANTE] = r.souvenir;
  const frole = legendaires.find((s) => s.id !== r.souvenir.id);
  if (frole) cartes[CARTE_GAGNANTE + (Math.random() < 0.5 ? 1 : -1)] = frole;
  ecran.innerHTML = `<div class="fenetre"><div class="bande">${cartes.map((s, i) => carte(s, i === CARTE_GAGNANTE ? 'gagnante' : '')).join('')}</div><div class="repere"></div></div>
    <div class="tirages"></div>`;
  ecran.hidden = false;
  const bande = ecran.querySelector<HTMLElement>('.bande')!;
  const fenetre = ecran.querySelector<HTMLElement>('.fenetre')!.clientWidth;
  const largeurCarte = bande.firstElementChild!.getBoundingClientRect().width;
  const pas = largeurCarte + 8; // écart de la bande
  // Arrêt au hasard dans la carte gagnante, parfois tout près du bord : suspense.
  const arrivee = CARTE_GAGNANTE * pas + largeurCarte / 2 - fenetre / 2 + (Math.random() - 0.5) * largeurCarte * 0.8;
  const duree = etat.calme ? 200 : 5200;
  const t0 = performance.now();
  let derniere = 0;
  await new Promise<void>((ok) => {
    const image = () => {
      const t = Math.min(1, (performance.now() - t0) / duree);
      const x = arrivee * (1 - (1 - t) ** 4);
      bande.style.transform = `translateX(${-x}px)`;
      const passee = Math.floor((x + fenetre / 2) / pas);
      if (passee !== derniere) { derniere = passee; bip(900, 0.012, 'triangle'); }
      if (t < 1) requestAnimationFrame(image);
      else ok();
    };
    image();
  });
  ecran.querySelector('.gagnante')?.classList.add('revelee');
  await attendre(etat.calme ? 0 : 600);
  // Le souvenir mis en avant se retourne en grand au centre.
  const meilleur = r.tirages.find((t) => t.souvenir.id === r.souvenir.id) ?? r.tirages[0]!;
  const drop = document.createElement('div');
  ecran.querySelector<HTMLElement>('.fenetre')!.replaceWith(drop);
  const legende = meilleur.doublon ? `Doublon : +${meilleur.remboursement} neurones` : `Nouveau souvenir ${RARETE_NOM[r.souvenir.rarete].toLowerCase()} !`;
  await revelerCarte(drop, r.souvenir, carte(r.souvenir, meilleur.doublon ? 'doublon' : '', true), meilleur.doublon, legende);
  if (!meilleur.doublon) jingle();
  await attendre(etat.calme ? 200 : 900 + 250 * ['commun', 'rare', 'epique', 'legendaire'].indexOf(r.souvenir.rarete));
  // Les autres souvenirs de la caisse se retournent un par un.
  const zone = ecran.querySelector<HTMLElement>('.tirages')!;
  if (r.tirages.length > 1) {
    for (const t of r.tirages) {
      zone.insertAdjacentHTML('beforeend', carte(t.souvenir, `retournee${t.doublon ? ' doublon' : ['epique', 'legendaire'].includes(t.souvenir.rarete) ? ' brille holo' : ''}`));
      bip(t.doublon ? 300 : 600 + 150 * ['commun', 'rare', 'epique', 'legendaire'].indexOf(t.souvenir.rarete), 0.05, 'triangle');
      await attendre(etat.calme ? 0 : 260);
    }
  }
  await attendre(etat.calme ? 300 : 1800);
  ecran.hidden = true;
}

export async function animerCaisse(scene: MuseeScene, r: ResultatCaisse, zone: HTMLElement): Promise<void> {
  zone.textContent = 'Ouverture…';
  await bandeDefilante(r);
  zone.innerHTML = r.tirages.map((t) => `<span class="r-${t.souvenir.rarete}">${echapper(t.souvenir.titre)} (${RARETE_NOM[t.souvenir.rarete]})</span>
    ${t.doublon ? `<small>doublon détruit : +${t.remboursement}</small>` : '<small>nouveau !</small>'}`).join('<br>');
  if (r.doublon) return;
  const s = r.souvenir;
  scene.gerbe(scene.positionComptoir.clone(), RARETE_COULEUR[s.rarete], s.rarete === 'legendaire' ? 300 : s.rarete === 'commun' ? 60 : 150);
  const tableau = scene.positionTableau(s.id);
  if (tableau) scene.gerbe(tableau, RARETE_COULEUR[s.rarete], 80);
  if (s.rarete === 'epique' || s.rarete === 'legendaire') scene.feter();
}

/** Mise en scène de fin dans la 3D avant le bilan. */
export async function sceneDeFin(scene: MuseeScene, fin: Fin): Promise<void> {
  if (fin === 'victoire') {
    scene.gerbesSurTousLesTableaux();
    scene.feter();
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
