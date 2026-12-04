// Après 3 pertes d'affilée, le croupier surgit face au joueur, les mains sur ses
// épaules, pour l'empêcher d'arrêter : il guette au loin dans le noir, puis fonce
// jusqu'à remplir l'écran (façon jumpscare). Personnage de dessin animé, sans image
// gore ; en mode « Réduire les effets », il apparaît sans mouvement ni son.
import { $, etat } from '../etat.ts';
import { bip, effet, surgissement } from '../sons.ts';

export const PERTES_AVANT_RETENUE = 3;

/** `?croupier` dans l'adresse le fait venir dès la première perte (démonstration au jury). */
const force = new URLSearchParams(location.search).has('croupier');

export function doitRetenir(pertesDAffilee: number): boolean {
  return pertesDAffilee >= (force ? 1 : PERTES_AVANT_RETENUE);
}

const VISAGE = `<svg viewBox="0 0 200 230" class="visage" aria-hidden="true">
  <rect x="30" y="170" width="140" height="70" rx="30" fill="#111114"/>
  <path d="M100 172 L78 240 L122 240 Z" fill="#f4f1ea"/>
  <path d="M82 182 L100 194 L118 182 L118 200 L100 192 L82 200 Z" fill="#b3122a"/>
  <path d="M40 186 L78 240 L58 240 Z M160 186 L122 240 L142 240 Z" fill="#1d1d24"/>
  <circle cx="150" cy="205" r="6" fill="#b3122a"/>
  <rect x="84" y="140" width="32" height="34" rx="8" fill="#d9a47f"/>
  <ellipse cx="100" cy="98" rx="52" ry="60" fill="#e8b998"/>
  <ellipse cx="48" cy="100" rx="9" ry="14" fill="#d9a47f"/><ellipse cx="152" cy="100" rx="9" ry="14" fill="#d9a47f"/>
  <path d="M46 84 Q48 30 100 32 Q152 30 154 84 Q140 52 100 54 Q60 52 46 84 Z" fill="#2b1a10"/>
  <path d="M100 34 Q108 46 126 52" stroke="#4a3020" stroke-width="3" fill="none"/>
  <path d="M68 82 Q78 74 88 80" stroke="#2b1a10" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M112 80 Q122 74 132 82" stroke="#2b1a10" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="78" cy="96" rx="9" ry="10" fill="#fff"/><ellipse cx="122" cy="96" rx="9" ry="10" fill="#fff"/>
  <circle class="pupille" cx="80" cy="98" r="5" fill="#2b1a10"/><circle class="pupille" cx="124" cy="98" r="5" fill="#2b1a10"/>
  <path d="M96 104 Q100 118 106 112" stroke="#c48a6a" stroke-width="3" fill="none" stroke-linecap="round"/>
  <path d="M70 128 Q84 118 100 126 Q116 118 130 128 Q116 132 100 130 Q84 132 70 128 Z" fill="#2b1a10"/>
  <path d="M80 136 Q100 152 120 136" stroke="#7a2a2a" stroke-width="4" fill="#fff" stroke-linejoin="round"/>
  <ellipse cx="66" cy="118" rx="9" ry="5" fill="#e88a8a" opacity=".45"/><ellipse cx="134" cy="118" rx="9" ry="5" fill="#e88a8a" opacity=".45"/>
</svg>`;

const MAIN = `<svg viewBox="0 0 120 120" aria-hidden="true">
  <rect x="34" y="70" width="52" height="60" rx="10" fill="#111114"/>
  <rect x="30" y="64" width="60" height="14" rx="6" fill="#f4f1ea"/>
  <path d="M22 58 Q20 20 34 18 Q40 18 40 30 L40 14 Q42 4 50 6 Q56 8 56 18 L56 10 Q58 2 66 4 Q72 6 72 16 L72 18 Q74 10 82 12 Q88 14 88 26 L88 56 Q98 40 106 44 Q112 48 104 60 Q92 78 84 70 L30 70 Q24 68 22 58 Z" fill="#fbf8f2" stroke="#cfc6b4" stroke-width="2"/>
</svg>`;

/**
 * Affiche le croupier. `rester` relance le jeu, `partir` laisse le joueur s'en aller.
 */
export function retenir(actions: { rester: () => void; partir: () => void }): void {
  const ecran = $('#retenue');
  ecran.innerHTML = `<div class="main gauche">${MAIN}</div><div class="main droite">${MAIN}</div>
    <div class="croupier-proche">${VISAGE}</div>
    <div class="replique"><p>« Hé, hé, hé… Trois de suite ?! Tu vas pas t'arrêter <em>maintenant</em>, la chance va tourner ! »</p>
      <div class="actions"><button class="principal" data-choix="rester">Bon… une dernière</button><button data-choix="partir">Si, je m'en vais</button></div></div>`;
  ecran.hidden = false;
  ecran.classList.toggle('calme', etat.calme);
  // Grondement sourd pendant qu'il guette, puis le coup de théâtre quand il fonce.
  bip(55, 0.6, 'sawtooth', 0.025);
  setTimeout(() => { surgissement(); effet('secousse'); }, 600);
  const choisir = (rester: boolean) => {
    ecran.hidden = true;
    ecran.innerHTML = '';
    (rester ? actions.rester : actions.partir)();
  };
  ecran.querySelector<HTMLButtonElement>('[data-choix=rester]')!.addEventListener('click', () => choisir(true));
  ecran.querySelector<HTMLButtonElement>('[data-choix=partir]')!.addEventListener('click', () => choisir(false));
  ecran.querySelector<HTMLButtonElement>('[data-choix=partir]')!.focus();
}
