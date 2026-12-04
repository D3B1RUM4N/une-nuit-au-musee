import type { Rarete, TypeCaisse } from '@musee/shared';

export interface ConfigCaisse {
  nom: string;
  prix: number;
  /** Nombre de souvenirs par caisse. */
  quantite: number;
  /** Poids de tirage par rareté (pas forcément sur 100). */
  poids: Record<Rarete, number>;
}

export interface ConfigEconomie {
  capitalInitial: number;
  miseMin: number;
  miseMax: number;
  remboursementDoublon: number;
  /** Plafond du remboursement d'un doublon : part du prix payé pour ce souvenir. */
  plafondRemboursement: number;
  /** Après ce nombre de doublons d'affilée, la caisse suivante donne un souvenir manquant. */
  garantieAntiDoublons: number;
  /** Casse-mémoire : part de sa valeur rendue en neurones pour un souvenir cassé. */
  rachatDestruction: number;
  dureePartieMaxMs: number;
  /** Durée de conservation d'un pseudonyme au Hall of Fame (RGPD). */
  conservationClassementMs: number;
  /** Nombre de coups de même issue d'affilée à partir duquel le croupier parle de série. */
  serieMin: number;
  /** Longueurs de série où le croupier fait appel à l'IA ; répliques écrites entre deux paliers. */
  paliersSerieIA: readonly number[];
  /** Mode prudent : part du solde au-delà de laquelle une mise exige une confirmation. */
  seuilMiseConfirmation: number;
  caisses: Record<TypeCaisse, ConfigCaisse>;
}

/** Réglages d'économie. À ajuster avec `pnpm simuler` (voir HANDOFF.md). */
export const CONFIG: ConfigEconomie = {
  capitalInitial: 1800,
  miseMin: 10,
  miseMax: 1000,
  remboursementDoublon: 0.5,
  plafondRemboursement: 0.5,
  garantieAntiDoublons: 1,
  rachatDestruction: 0.5,
  dureePartieMaxMs: 2 * 60 * 60 * 1000,
  conservationClassementMs: 30 * 24 * 60 * 60 * 1000,
  serieMin: 3,
  paliersSerieIA: [3, 6],
  seuilMiseConfirmation: 0.25,
  caisses: {
    bronze: { nom: 'Caisse Bronze', prix: 40, quantite: 1, poids: { commun: 78, rare: 18, epique: 4, legendaire: 0 } },
    argent: { nom: 'Caisse Argent', prix: 100, quantite: 2, poids: { commun: 45, rare: 40, epique: 13, legendaire: 2 } },
    or: { nom: 'Caisse Or', prix: 240, quantite: 6, poids: { commun: 15, rare: 40, epique: 35, legendaire: 10 } },
  },
};
