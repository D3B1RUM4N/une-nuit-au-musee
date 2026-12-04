// Le joueur quitte la table (ou la partie) juste après une défaite : le croupier 3D
// lui saute dessus, les bras tendus, et lui demande s'il est sûr (façon jumpscare).
// Ici, la réplique, le flash et le son ; le saut est joué par la scène. En mode
// « Réduire les effets », ni mouvement ni son.
import { $, etat } from '../etat.ts';
import { bip, effet, surgissement } from '../sons.ts';

/** Instant où le croupier, lancé depuis son poste dans la scène 3D, arrive sous le nez du joueur (ms). */
export const IMPACT_RETENUE = 600;

/**
 * Affiche le croupier. `rester` relance le jeu, `partir` laisse le joueur s'en aller.
 */
export function retenir(actions: { rester: () => void; partir: () => void }): void {
  const ecran = $('#retenue');
  ecran.innerHTML = `<div class="replique"><p>« Hé, hé, hé… Tu es <em>sûr</em> de vouloir partir sur une défaite ? »</p>
      <div class="actions"><button class="principal" data-choix="rester">Bon… une dernière</button><button data-choix="partir">Oui, je pars</button></div></div>`;
  ecran.hidden = false;
  ecran.classList.toggle('calme', etat.calme);
  // Grondement sourd pendant son élan, puis le coup de théâtre quand il arrive sur le joueur.
  bip(55, 0.6, 'sawtooth', 0.025);
  setTimeout(() => { surgissement(); effet('secousse'); }, IMPACT_RETENUE);
  const choisir = (rester: boolean) => {
    ecran.hidden = true;
    ecran.innerHTML = '';
    (rester ? actions.rester : actions.partir)();
  };
  ecran.querySelector<HTMLButtonElement>('[data-choix=rester]')!.addEventListener('click', () => choisir(true));
  ecran.querySelector<HTMLButtonElement>('[data-choix=partir]')!.addEventListener('click', () => choisir(false));
  ecran.querySelector<HTMLButtonElement>('[data-choix=partir]')!.focus();
}
