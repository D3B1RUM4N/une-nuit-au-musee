import { tirerPondere, type Rng } from '../rng.ts';
import type { MiniJeu, ResultatMiniJeu } from './MiniJeu.ts';

type Symbole = 'NEURONE' | 'CERISE' | 'ETOILE' | 'CLOCHE' | '7';

/** Machine à sous à 3 rouleaux. Retour au joueur ≈ 94 %. */
export class MachineASous implements MiniJeu {
  readonly nom = 'machine' as const;
  private readonly poids: Record<Symbole, number> = { NEURONE: 6, CERISE: 5, ETOILE: 3, CLOCHE: 2, '7': 1 };
  private readonly triples: Record<Symbole, number> = { NEURONE: 5, CERISE: 8, ETOILE: 15, CLOCHE: 30, '7': 100 };
  private readonly doubleCerise = 2;

  private multiplicateur(r: Symbole[]): number {
    const [a, b, c] = r;
    if (a === b && b === c) return this.triples[a!];
    return r.filter((s) => s === 'CERISE').length === 2 ? this.doubleCerise : 0;
  }

  resoudre(rng: Rng): ResultatMiniJeu {
    const rouleaux = [0, 1, 2].map(() => tirerPondere(rng, this.poids));
    const multiplicateur = this.multiplicateur(rouleaux);
    const [a, b, c] = rouleaux;
    const presque = multiplicateur === 0 && (a === b || b === c || a === c) && rouleaux.some((s) => s === '7' || s === 'CLOCHE');
    return { multiplicateur, details: { rouleaux }, presque };
  }

  retourAuJoueur(): number {
    const symboles = Object.keys(this.poids) as Symbole[];
    const total = symboles.reduce((t, s) => t + this.poids[s], 0);
    let e = 0;
    for (const a of symboles) for (const b of symboles) for (const c of symboles) {
      e += ((this.poids[a] * this.poids[b] * this.poids[c]) / total ** 3) * this.multiplicateur([a, b, c]);
    }
    return e;
  }
}
