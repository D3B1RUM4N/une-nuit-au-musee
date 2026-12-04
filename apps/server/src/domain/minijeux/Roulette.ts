import { CYLINDRE, PARIS, couleurDe, couverture, libellePari, multiplicateurPari, type TypePari } from '@musee/shared';
import { ErreurJeu } from '../erreurs.ts';
import type { Rng } from '../rng.ts';
import type { MiniJeu, ParamsMiniJeu, ResultatMiniJeu } from './MiniJeu.ts';

/**
 * Roulette européenne (37 cases, un seul zéro) avec tous les paris du casino :
 * plein, cheval, transversale, carré, sixain, douzaine, colonne et chances simples.
 * Chaque pari paie 36 / numéros couverts (mise comprise) : quel que soit le pari,
 * le joueur récupère en moyenne 36/37 de sa mise. Le zéro fait la marge de la maison.
 */
export class Roulette implements MiniJeu {
  readonly nom = 'roulette' as const;
  private readonly cases = 37;

  resoudre(rng: Rng, { pari, numeros, couleur }: ParamsMiniJeu): ResultatMiniJeu {
    const type: TypePari | undefined = pari ?? couleur;
    if (!type) throw new ErreurJeu('Choisis un pari : pari=rouge, pari=plein&numeros=17, pari=douzaine&numeros=2… (voir /aide).');
    const couverts = couverture(type, numeros ?? []);
    if (typeof couverts === 'string') throw new ErreurJeu(couverts);
    const numero = Math.floor(rng() * this.cases);
    const gagne = couverts.includes(numero);
    const multiplicateur = gagne ? multiplicateurPari(couverts.length) : 0;
    return {
      multiplicateur,
      details: {
        numero, tombe: couleurDe(numero), pari: type, nom: PARIS[type].nom,
        libelle: libellePari(type, couverts, numeros ?? []), couverts, paiement: `${36 / couverts.length - 1} contre 1`,
        // Compatibilité : l'ancien pari rouge/noir.
        ...(type === 'rouge' || type === 'noir' ? { couleur: type } : {}),
      },
      presque: !gagne && this.presque(numero, couverts),
    };
  }

  /** Presque : la bille tombe juste à côté, sur le cylindre, d'un numéro joué (ou sur le zéro pour un pari extérieur). */
  private presque(numero: number, couverts: number[]): boolean {
    if (couverts.length >= 12) return numero === 0;
    const i = CYLINDRE.indexOf(numero);
    const voisins = [CYLINDRE[(i + 1) % 37]!, CYLINDRE[(i + 36) % 37]!];
    return voisins.some((v) => couverts.includes(v));
  }

  /** Identique pour tous les paris : 36/37, soit 2,7 % de marge pour la maison. */
  retourAuJoueur(): number {
    return 36 / this.cases;
  }
}
