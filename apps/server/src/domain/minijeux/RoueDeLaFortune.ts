import type { Rng } from '../rng.ts';
import type { MiniJeu, ResultatMiniJeu } from './MiniJeu.ts';

/** Roue à 20 segments égaux. Les gros gains sont voisins de cases perdantes (presque-gagné). */
export class RoueDeLaFortune implements MiniJeu {
  readonly nom = 'roue' as const;
  static readonly SEGMENTS = [0, 5, 0, 1.5, 0, 0.5, 2, 0, 1.5, 0, 3, 0, 0.5, 0, 2, 1.5, 0, 0, 0, 0] as const;

  resoudre(rng: Rng): ResultatMiniJeu {
    const s = RoueDeLaFortune.SEGMENTS;
    const index = Math.floor(rng() * s.length);
    const multiplicateur = s[index]!;
    const voisins = [s[(index + s.length - 1) % s.length]!, s[(index + 1) % s.length]!];
    return { multiplicateur, details: { index, segments: [...s] }, presque: multiplicateur === 0 && Math.max(...voisins) >= 3 };
  }

  retourAuJoueur(): number {
    const s = RoueDeLaFortune.SEGMENTS;
    return s.reduce<number>((a, b) => a + b, 0) / s.length;
  }
}
