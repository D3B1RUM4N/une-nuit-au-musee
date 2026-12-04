import type { NomJeu, TypePari } from '@musee/shared';
import type { Rng } from '../rng.ts';

export interface ParamsMiniJeu {
  couleur?: 'rouge' | 'noir' | undefined;
  /** Roulette : type de pari et numéros joués. */
  pari?: TypePari | undefined;
  numeros?: number[] | undefined;
}

export interface ResultatMiniJeu {
  /** Gain = mise totale × multiplicateur (0 = perdu). */
  multiplicateur: number;
  /** Données d'affichage (numéro, rouleaux, segment, grille…). */
  details: Record<string, unknown>;
  /** Presque-gagné, exploité par le croupier et les animations. */
  presque: boolean;
}

/**
 * Un mini-jeu du casino. Pour en ajouter un : implémenter cette interface et
 * l'enregistrer dans le registre (`registre.ts`). Rien d'autre à modifier.
 */
export interface MiniJeu {
  readonly nom: NomJeu;
  resoudre(rng: Rng, params: ParamsMiniJeu): ResultatMiniJeu;
  /** Retour au joueur exact (espérance du multiplicateur), pour l'écran de vérité. */
  retourAuJoueur(): number;
}
