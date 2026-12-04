// Historique des coups d'une partie : ce que le croupier sait des résultats récents du joueur.

export type Issue = 'gain' | 'perte';

/** Un coup : une partie de mini-jeu ou une ouverture de caisse. */
export interface Coup {
  /** Nom du jeu, ou `caisse <type>`. */
  quoi: string;
  issue: Issue;
  /** Mise totale (neurones + souvenirs), ou prix de la caisse. */
  mise: number;
}

/** Nombre de coups résumés pour le croupier : il réagit au récent, et chaque coup coûte des tokens. */
const DERNIERS = 10;

/** Série en cours à la fin de l'historique (un coup seul compte comme une série de 1). */
export function serieEnCours(coups: readonly Coup[]): { issue: Issue; longueur: number } | null {
  const dernier = coups.at(-1);
  if (!dernier) return null;
  let longueur = 0;
  for (let i = coups.length - 1; i >= 0 && coups[i]!.issue === dernier.issue; i--) longueur++;
  return { issue: dernier.issue, longueur };
}

/** Résumé compact pour le croupier : « 3 pertes », et les derniers coups (G = gain, P = perte). */
export function resumerHistorique(coups: readonly Coup[]): { serie: string | null; derniers: string } {
  const s = serieEnCours(coups);
  return {
    serie: s && s.longueur >= 2 ? `${s.longueur} ${s.issue === 'gain' ? 'gains' : 'pertes'}` : null,
    derniers: coups.slice(-DERNIERS).map((c) => (c.issue === 'gain' ? 'G' : 'P')).join(''),
  };
}
