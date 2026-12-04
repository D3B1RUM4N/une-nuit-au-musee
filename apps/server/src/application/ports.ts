// Interfaces dont dépendent les cas d'usage (inversion des dépendances) :
// les implémentations vivent dans infrastructure/ et sont branchées dans main.ts.
import type { Bilan, ResumePartie, Replique, Souvenir } from '@musee/shared';
import type { Partie, Evenement } from '../domain/Partie.ts';

/** Stockage des parties : en mémoire, ou en mémoire avec sauvegarde Postgres. */
export interface DepotParties {
  creer(fabrique: (id: string) => Partie): Partie;
  trouver(id: string): Partie | null;
  supprimerExpirees(): void;
  /** Sauvegarde une partie après modification. Ne lève jamais : le jeu continue. */
  enregistrer(partie: Partie): Promise<void>;
}

/** Source du catalogue des souvenirs. */
export interface Catalogue {
  tous(): readonly Souvenir[];
}

/** Contexte transmis au croupier pour personnaliser sa réplique. */
export type ContexteCroupier = Record<string, string | number | null | undefined>;

/** Le croupier : IA, répliques écrites, ou les deux. */
export interface Croupier {
  replique(evenements: Evenement[], contexte: ContexteCroupier, options?: { ia?: boolean }): Promise<Replique>;
}

/** L'analyste de fin de partie. */
export interface Analyste {
  analyser(resume: ResumePartie): Promise<Bilan['analyse']>;
}

/** Ligne du Hall of Fame : une par partie nommée, avec son record de neurones. */
export interface LigneClassement {
  partie: string;
  nom: string;
  neurones: number;
  souvenirs: number;
  /** Date du record (ms). Départage les ex æquo : le premier arrivé passe devant. */
  quand: number;
}

/** Hall of Fame : en mémoire, ou en mémoire avec sauvegarde Postgres. */
export interface Classement {
  /** Garde le meilleur record de la partie. Ne lève jamais : le jeu continue. */
  noter(ligne: LigneClassement): void;
  meilleurs(n: number): LigneClassement[];
  /** RGPD : retire les lignes plus vieilles que la durée de conservation. */
  supprimerAnciennes(): void;
}
