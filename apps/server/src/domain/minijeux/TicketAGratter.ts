import { tirerPondere, type Rng } from '../rng.ts';
import type { MiniJeu, ResultatMiniJeu } from './MiniJeu.ts';

type Case = 'x2' | 'x3' | 'x5' | 'x20';

/** Ticket 3x3 : une ligne de 3 symboles identiques fait gagner son multiplicateur. */
export class TicketAGratter implements MiniJeu {
  readonly nom = 'grattage' as const;
  private readonly poids: Record<Case, number> = { x2: 5, x3: 3, x5: 2, x20: 1 };
  private readonly mult: Record<Case, number> = { x2: 2, x3: 3, x5: 5, x20: 20 };

  resoudre(rng: Rng): ResultatMiniJeu {
    const grille = Array.from({ length: 9 }, () => tirerPondere(rng, this.poids));
    let multiplicateur = 0;
    let presque = false;
    for (let l = 0; l < 3; l++) {
      const ligne = grille.slice(l * 3, l * 3 + 3);
      if (ligne.every((x) => x === ligne[0])) multiplicateur = Math.max(multiplicateur, this.mult[ligne[0]!]);
      else if (new Set(ligne).size === 2 && ligne.some((x) => this.mult[x] >= 5)) presque = true;
    }
    return { multiplicateur, details: { grille }, presque: multiplicateur === 0 && presque };
  }

  retourAuJoueur(): number {
    // Lignes indépendantes : loi du meilleur multiplicateur sur 3 lignes.
    const cases = Object.keys(this.poids) as Case[];
    const total = cases.reduce((t, c) => t + this.poids[c], 0);
    const pTriple = (c: Case) => (this.poids[c] / total) ** 3;
    const pRien = 1 - cases.reduce((t, c) => t + pTriple(c), 0);
    const tries = [...cases].sort((a, b) => this.mult[a] - this.mult[b]);
    let e = 0;
    let acc = pRien;
    let cumulPrec = pRien ** 3;
    for (const c of tries) {
      acc += pTriple(c);
      e += this.mult[c] * (acc ** 3 - cumulPrec);
      cumulPrec = acc ** 3;
    }
    return e;
  }
}
