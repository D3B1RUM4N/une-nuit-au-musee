// Mini tutoriel au début d'une partie : la caméra visite chaque lieu, une carte
// explique ce qu'on y fait. « Passer » (ou Échap) l'arrête à tout moment.
import type { Lieu } from '../scene/MuseeScene.ts';
import { $, echapper } from '../etat.ts';

interface Etape { lieu: Lieu; titre: string; texte: string; cible?: string }

const ETAPES: Etape[] = [
  { lieu: 'hall', titre: 'Bienvenue en 2046', texte: "Les souvenirs de l'humanité se sont effacés. Ton but : retrouver les 40 et remplir le musée." },
  { lieu: 'caisses', titre: 'Le comptoir des caisses', texte: 'Tes neurones achètent des caisses, et chaque caisse contient des souvenirs. Un doublon est détruit et remboursé en partie.' },
  { lieu: 'musee', titre: 'Le mur du musée', texte: 'Chaque souvenir obtenu prend sa place au mur. Clique un tableau pour lire son histoire.' },
  { lieu: 'roulette', titre: 'Les jeux', texte: 'Plus assez de neurones ? Roulette, roue, machine à sous et grattage promettent de te refaire. Tu peux même y miser tes souvenirs…' },
  { lieu: 'classement', titre: 'Le Hall of Fame', texte: "Les plus hauts soldes atteints y sont gravés. Donne ton nom sur l'accueil pour y figurer." },
  { lieu: 'hall', titre: "Savoir s'arrêter", cible: '#btn-arreter',
    texte: "« Arrêter et partir » termine la partie quand tu veux. Le croupier fera tout pour te retenir : à la fin, l'écran de vérité montre les vrais chiffres." },
];

let enCours: { fermer: () => void } | null = null;

/** Lance le tutoriel. `aller` déplace la caméra ; `fini` est appelé à la fin ou quand on passe. */
export function lancerTuto(aller: (lieu: Lieu) => void, fini: () => void): void {
  enCours?.fermer();
  const zone = $('#tuto');
  let i = 0;
  let cible: HTMLElement | null = null;

  const fermer = (): void => {
    zone.hidden = true;
    zone.innerHTML = '';
    cible?.classList.remove('tuto-cible');
    removeEventListener('keydown', clavier, true);
    enCours = null;
    aller('hall');
    fini();
  };
  const montrer = (): void => {
    const e = ETAPES[i]!;
    cible?.classList.remove('tuto-cible');
    cible = e.cible ? document.querySelector<HTMLElement>(e.cible) : null;
    cible?.classList.add('tuto-cible');
    aller(e.lieu);
    const derniere = i === ETAPES.length - 1;
    zone.innerHTML = `<div class="tuto-carte">
      <p class="tuto-etape">${i + 1} / ${ETAPES.length}</p>
      <h2>${echapper(e.titre)}</h2>
      <p>${echapper(e.texte)}</p>
      <div class="tuto-actions">
        <button class="discret" data-tuto="passer">Passer le tuto</button>
        ${i ? '<button class="discret" data-tuto="retour">Retour</button>' : ''}
        <button class="principal" data-tuto="suivant">${derniere ? 'Jouer' : 'Suivant'}</button>
      </div>
    </div>`;
    zone.querySelector<HTMLButtonElement>('[data-tuto="suivant"]')!.focus();
  };
  const agir = (quoi: string | undefined): void => {
    if (quoi === 'passer') return fermer();
    if (quoi === 'retour' && i > 0) i--;
    else if (quoi === 'suivant') {
      if (i === ETAPES.length - 1) return fermer();
      i++;
    } else return;
    montrer();
  };
  // Capturé avant les raccourcis du jeu : Échap passe, flèches pour naviguer.
  const clavier = (ev: KeyboardEvent): void => {
    const quoi = { Escape: 'passer', ArrowRight: 'suivant', ArrowLeft: 'retour' }[ev.key];
    if (!quoi) return;
    ev.stopImmediatePropagation();
    ev.preventDefault();
    agir(quoi);
  };

  zone.onclick = (ev) => agir((ev.target as HTMLElement).closest<HTMLElement>('[data-tuto]')?.dataset.tuto);
  addEventListener('keydown', clavier, true);
  zone.hidden = false;
  enCours = { fermer };
  montrer();
}
