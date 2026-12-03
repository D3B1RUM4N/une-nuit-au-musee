import { ErreurJeu } from '../erreurs.ts';
import type { Rng } from '../rng.ts';
import type { MiniJeu, ParamsMiniJeu, ResultatMiniJeu } from './MiniJeu.ts';

const ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

/** Roulette européenne, pari rouge/noir : 18 chances sur 37, gain x2. */
export class Roulette implements MiniJeu {
  readonly nom = 'roulette' as const;
  private readonly cases = 37;
  private readonly multiplicateur = 2;

  resoudre(rng: Rng, { couleur }: ParamsMiniJeu): ResultatMiniJeu {
    if (couleur !== 'rouge' && couleur !== 'noir') throw new ErreurJeu('Choisis couleur=rouge ou couleur=noir.');
    const numero = Math.floor(rng() * this.cases);
    const tombe = numero === 0 ? 'vert' : ROUGES.has(numero) ? 'rouge' : 'noir';
    const gagne = tombe === couleur;
    return { multiplicateur: gagne ? this.multiplicateur : 0, details: { numero, tombe, couleur }, presque: !gagne && numero === 0 };
  }

  retourAuJoueur(): number {
    return (18 / this.cases) * this.multiplicateur;
  }
}
