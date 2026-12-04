// Tapis de roulette cliquable : on construit un pari du vrai casino (plein,
// cheval, transversale, carré, sixain, douzaine, colonne, chances simples).
// Le serveur revalide tout ; ici on ne fait que guider le joueur.
import { PARIS, couleurDe, couverture, libellePari, multiplicateurPari, type TypePari } from '@musee/shared';

export interface PariRoulette { pari: TypePari; numeros: number[] }

type Mode = 'plein' | 'cheval' | 'transversale' | 'carre' | 'sixain';
const MODES: Mode[] = ['plein', 'cheval', 'transversale', 'carre', 'sixain'];

let pari: PariRoulette = { pari: 'rouge', numeros: [] };
let mode: Mode = 'plein';
/** Premier numéro d'un cheval en attente du second. */
let enAttente: number | null = null;
let auChangement: () => void = () => {};

/** Le pari en cours s'il est complet, sinon null (cheval à moitié choisi). */
export function pariRoulette(): PariRoulette | null {
  return enAttente === null && typeof couverture(pari.pari, pari.numeros) !== 'string' ? pari : null;
}

/** Multiplicateur du pari en cours (mise comprise), pour la jauge de gain. */
export function multiplicateurRoulette(): number {
  const c = couverture(pari.pari, pari.numeros);
  return typeof c === 'string' ? 2 : multiplicateurPari(c.length);
}

const caseNumero = (n: number) =>
  `<button type="button" class="case c-${couleurDe(n)}" data-n="${n}" aria-label="${n} ${couleurDe(n)}">${n}</button>`;
const caseExterieure = (type: TypePari, num: number | null, texte: string, classe = '') =>
  `<button type="button" class="case ext ${classe}" data-pari="${type}"${num ? ` data-num="${num}"` : ''}>${texte}</button>`;

export function htmlTapis(): string {
  const rangs = [3, 2, 1].map((k) => Array.from({ length: 12 }, (_, i) => caseNumero(3 * i + k)).join('') + caseExterieure('colonne', k, '2:1', 'col')).join('');
  return `<div class="tapis-roulette">
    <div class="modes" role="group" aria-label="Pari sur les numéros">${MODES.map((m) =>
      `<button type="button" class="mode" data-mode="${m}" title="${PARIS[m].aide}">${PARIS[m].nom}<small>${36 / { plein: 1, cheval: 2, transversale: 3, carre: 4, sixain: 6 }[m] - 1}:1</small></button>`).join('')}</div>
    <div class="grille-tapis">
      <button type="button" class="case c-vert zero" data-n="0" aria-label="0 vert">0</button>
      ${rangs}
      ${[1, 2, 3].map((d) => caseExterieure('douzaine', d, `${d}<sup>re</sup> 12`.replace('2<sup>re', '2<sup>e').replace('3<sup>re', '3<sup>e'), 'dz')).join('')}
      ${caseExterieure('manque', null, '1-18', 'simple')}${caseExterieure('pair', null, 'Pair', 'simple')}
      ${caseExterieure('rouge', null, '◆', 'simple c-rouge')}${caseExterieure('noir', null, '◆', 'simple c-noir')}
      ${caseExterieure('impair', null, 'Impair', 'simple')}${caseExterieure('passe', null, '19-36', 'simple')}
    </div>
    <p id="pari-resume" class="pari-resume" aria-live="polite"></p>
  </div>`;
}

/** Numéros d'un pari intérieur à partir d'un clic sur le numéro `n`, selon le mode. */
function depuisNumero(n: number): PariRoulette | null {
  switch (mode) {
    case 'plein': return { pari: 'plein', numeros: [n] };
    case 'transversale': return { pari: 'transversale', numeros: n === 0 ? [0, 1, 2] : [n] };
    case 'sixain': return n === 0 ? null : { pari: 'sixain', numeros: [n > 33 ? n - 3 : n] };
    case 'carre': {
      if (n === 0) return { pari: 'carre', numeros: [0, 1, 2, 3] };
      // Le numéro cliqué est le coin en bas à gauche du carré, recalé s'il est au bord du tapis.
      let b = n % 3 === 0 ? n - 1 : n;
      if (b > 32) b -= 3;
      return { pari: 'carre', numeros: [b, b + 1, b + 3, b + 4] };
    }
    case 'cheval': {
      if (enAttente !== null && enAttente !== n && typeof couverture('cheval', [enAttente, n]) !== 'string') {
        const a = enAttente;
        enAttente = null;
        return { pari: 'cheval', numeros: [a, n] };
      }
      enAttente = n;
      return { pari: 'plein', numeros: [n] };
    }
  }
}

function majAffichage(): void {
  const c = couverture(pari.pari, pari.numeros);
  const couverts = typeof c === 'string' ? [] : c;
  document.querySelectorAll<HTMLButtonElement>('.grille-tapis [data-n]').forEach((b) => {
    b.classList.toggle('couvert', couverts.includes(Number(b.dataset.n)));
    b.classList.toggle('attente', enAttente === Number(b.dataset.n));
  });
  document.querySelectorAll<HTMLButtonElement>('.grille-tapis [data-pari]').forEach((b) => {
    b.classList.toggle('couvert', b.dataset.pari === pari.pari && (!b.dataset.num || Number(b.dataset.num) === pari.numeros[0]));
  });
  document.querySelectorAll<HTMLButtonElement>('.modes [data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
  const resume = document.querySelector('#pari-resume');
  if (!resume) return;
  if (enAttente !== null) {
    resume.innerHTML = `Cheval : choisis un numéro <b>voisin</b> du ${enAttente} (à côté ou au-dessus).`;
    return;
  }
  const n = couverts.length;
  resume.innerHTML = `<b>${libellePari(pari.pari, couverts, pari.numeros)}</b> · paie <b>${36 / n - 1} contre 1</b> · ${n} chance${n > 1 ? 's' : ''} sur 37`;
}

export function brancherTapis(changement: () => void): void {
  auChangement = changement;
  enAttente = null;
  document.querySelectorAll<HTMLButtonElement>('.modes [data-mode]').forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.mode as Mode;
    enAttente = null;
    majAffichage();
  }));
  document.querySelectorAll<HTMLButtonElement>('.grille-tapis [data-n]').forEach((b) => b.addEventListener('click', () => {
    const p = depuisNumero(Number(b.dataset.n));
    if (p) pari = p;
    majAffichage();
    auChangement();
  }));
  document.querySelectorAll<HTMLButtonElement>('.grille-tapis [data-pari]').forEach((b) => b.addEventListener('click', () => {
    enAttente = null;
    pari = { pari: b.dataset.pari as TypePari, numeros: b.dataset.num ? [Number(b.dataset.num)] : [] };
    majAffichage();
    auChangement();
  }));
  majAffichage();
}
