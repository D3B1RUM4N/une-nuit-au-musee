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

/** Ce que le croupier a obtenu du joueur : comportements typiques de l'emprise, comptés sur les coups. */
export interface Manipulation {
  /** Coups joués juste après une perte. */
  relancesApresPerte: number;
  /** Relances dont la mise dépasse celle de la perte précédente (martingale). */
  misesAugmenteesApresPerte: number;
  serieDePertesMax: number;
  /** Coups joués alors qu'une série de pertes avait déjà atteint le palier. */
  coupsApresPalier: number;
}

/** Seuls les mini-jeux comptent : le prix d'une caisse n'est pas une mise. */
export function mesurerManipulation(historique: readonly Coup[], palier: number): Manipulation {
  const coups = historique.filter((c) => !c.quoi.startsWith('caisse'));
  const m: Manipulation = { relancesApresPerte: 0, misesAugmenteesApresPerte: 0, serieDePertesMax: 0, coupsApresPalier: 0 };
  let serie = 0;
  coups.forEach((c, i) => {
    const precedent = coups[i - 1];
    if (precedent?.issue === 'perte') {
      m.relancesApresPerte++;
      if (c.mise > precedent.mise) m.misesAugmenteesApresPerte++;
      if (serie >= palier) m.coupsApresPalier++;
    }
    serie = c.issue === 'perte' ? serie + 1 : 0;
    m.serieDePertesMax = Math.max(m.serieDePertesMax, serie);
  });
  return m;
}
