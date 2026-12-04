// Révélation d'une carte façon jeu vidéo (loot box / gacha) : la carte de dos change
// de couleur palier par palier (bleu, puis violet, puis or), tremble, puis explose
// en se retournant. Plus la rareté est haute, plus l'attente et la fête sont longues :
// c'est ce crescendo qui rend les tirages rares si désirables.
import type { Souvenir } from '@musee/shared';
import { RARETE_NOM, attendre, etat } from '../etat.ts';
import { bip, effet } from '../sons.ts';

type Rarete = Souvenir['rarete'];
const ORDRE: Rarete[] = ['commun', 'rare', 'epique', 'legendaire'];
const TEINTE: Record<Rarete, string> = { commun: 'var(--commun)', rare: 'var(--rare)', epique: 'var(--epique)', legendaire: 'var(--legendaire)' };
/** Nombre d'éclats lancés à l'ouverture. */
const ECLATS: Record<Rarete, number> = { commun: 0, rare: 22, epique: 44, legendaire: 80 };

/**
 * Remplace chaque emplacement `.objet-3d[data-objet]` par l'objet 3D qui tourne
 * (chargé à la demande : Three.js est déjà là pour la scène). En cas d'échec,
 * l'image du souvenir reste affichée.
 */
export function monterObjets(racine: HTMLElement): void {
  const place = racine.querySelector<HTMLElement>('.objet-3d[data-objet]');
  if (!place) return;
  import('../scene/Apercu3D.ts')
    .then(({ monterApercu }) => { if (place.isConnected) monterApercu(place, place.dataset.objet!); })
    .catch(() => {});
}

/** Relance une animation CSS liée à une classe. */
function relancer(el: HTMLElement, classe: string): void {
  el.classList.remove(classe);
  void el.offsetWidth;
  el.classList.add(classe);
}

/** Éclats de lumière projetés depuis le centre d'un conteneur (position relative). */
export function lancerEclats(conteneur: HTMLElement, rarete: Rarete, nombre = ECLATS[rarete]): void {
  if (etat.calme || !nombre) return;
  const zone = document.createElement('div');
  zone.className = 'eclats';
  zone.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < nombre; i++) {
    const p = document.createElement('i');
    const angle = Math.random() * Math.PI * 2;
    const distance = 120 + Math.random() * (rarete === 'legendaire' ? 320 : 220);
    p.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * distance}px`);
    p.style.setProperty('--taille', `${3 + Math.random() * 6}px`);
    p.style.animationDelay = `${Math.random() * 0.15}s`;
    p.style.animationDuration = `${0.7 + Math.random() * 0.8}s`;
    if (Math.random() < 0.3) p.classList.add('blanc');
    zone.append(p);
  }
  conteneur.append(zone);
  setTimeout(() => zone.remove(), 1800);
}

/**
 * Joue la révélation dans `conteneur` et se termine quand la carte est retournée.
 * `face` est le HTML de la carte, `legende` le texte affiché dessous.
 */
export async function revelerCarte(conteneur: HTMLElement, s: Souvenir, face: string, doublon: boolean, legende: string): Promise<void> {
  const rang = ORDRE.indexOf(s.rarete);
  conteneur.className = `drop drop-${s.rarete}${doublon ? ' doublon' : ''}`;
  conteneur.style.setProperty('--teinte', 'var(--or)');
  conteneur.innerHTML = `
    <div class="drop-rayons" aria-hidden="true"></div>
    <div class="drop-onde" aria-hidden="true"></div>
    <div class="drop-pivot"><div class="drop-carte">
      <div class="drop-dos"><span>?</span></div>
      <div class="drop-face${rang >= 2 && !doublon ? ' holo' : ''}">${face}</div>
    </div></div>
    <div class="drop-bandeau">${doublon ? 'Doublon' : RARETE_NOM[s.rarete]}</div>
    <p class="legende">${legende}</p>`;
  const pivot = conteneur.querySelector<HTMLElement>('.drop-pivot')!;
  monterObjets(conteneur);

  // 1. Montée de couleur : un palier par niveau de rareté au-dessus de commun.
  await attendre(350);
  for (let palier = 1; palier <= rang; palier++) {
    conteneur.style.setProperty('--teinte', TEINTE[ORDRE[palier]!]);
    conteneur.dataset.palier = String(palier);
    relancer(pivot, 'monte');
    [0, 1, 2].forEach((k) => setTimeout(() => bip(330 * 2 ** ((palier * 3 + k) / 12) * 1.5, 0.09, 'triangle', 0.035), k * 70));
    await attendre(palier === rang ? 650 : 520);
  }
  // 2. Charge : la carte tremble, les rayons grandissent.
  if (rang >= 1) {
    conteneur.classList.add('charge');
    for (let i = 0; i < 6; i++) setTimeout(() => bip(200 + i * 90 + rang * 40, 0.05, 'sawtooth', 0.02), i * 70);
    await attendre(300 + rang * 180);
    conteneur.classList.remove('charge');
  }
  // 3. Ouverture : flash, onde de choc, retournement, éclats, bandeau.
  conteneur.classList.add('ouverte');
  if (rang >= 1) {
    bip(70, 0.45, 'sine', 0.09);
    bip(140, 0.25, 'square', 0.025);
    effet('flash');
    lancerEclats(conteneur, s.rarete, doublon ? Math.round(ECLATS[s.rarete] / 3) : ECLATS[s.rarete]);
  } else bip(520, 0.08, 'triangle');
  if (rang >= 3 && !doublon) effet('secousse');
  if (doublon) setTimeout(() => bip(180, 0.25, 'sawtooth', 0.03), 300);
  await attendre(700);
}
