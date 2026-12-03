// Tous les réglages d'économie. À ajuster avec `npm run simuler`.

export const RARETES = ['commun', 'rare', 'epique', 'legendaire'];

export const CONFIG = {
  capitalInitial: 2200, // réglé avec npm run simuler (voir HANDOFF.md)
  miseMin: 10,
  miseMax: 1000,
  remboursementDoublon: 0.5,
  // Plafond du remboursement d'un doublon : part du prix payé pour ce souvenir.
  plafondRemboursement: 0.5,
  // Après ce nombre de doublons d'affilée, la caisse suivante donne un souvenir manquant.
  garantieAntiDoublons: 1,
  dureePartieMaxMs: 2 * 60 * 60 * 1000,

  // Poids de tirage par rareté (pas forcément sur 100). quantite = souvenirs par caisse.
  caisses: {
    bronze: { nom: 'Caisse Bronze', prix: 35, poids: { commun: 78, rare: 18, epique: 4, legendaire: 0 } },
    argent: { nom: 'Caisse Argent', prix: 100, quantite: 3, poids: { commun: 45, rare: 40, epique: 13, legendaire: 2 } },
    or: { nom: 'Caisse Or', prix: 240, quantite: 6, poids: { commun: 15, rare: 40, epique: 35, legendaire: 10 } },
  },

  jeux: {
    // Roulette européenne : 18 rouges, 18 noirs, 1 zéro vert. Gain x2.
    roulette: { cases: 37, rouges: 18, noirs: 18, multiplicateur: 2 },

    // Machine à sous : 3 rouleaux, symboles pondérés.
    machine: {
      symboles: [
        { s: 'NEURONE', poids: 6 },
        { s: 'CERISE', poids: 5 },
        { s: 'ETOILE', poids: 3 },
        { s: 'CLOCHE', poids: 2 },
        { s: '7', poids: 1 },
      ],
      // Trois identiques -> multiplicateur. Deux CERISE -> x1.5.
      // Retour au joueur ≈ 94 % (voir /verite).
      triples: { NEURONE: 5, CERISE: 8, ETOILE: 15, CLOCHE: 30, '7': 100 },
      doubleCerise: 2,
    },

    // Roue de la fortune : 20 segments égaux, multiplicateur (0 = perte).
    // Les gros gains sont placés à côté de cases perdantes (effet presque-gagné).
    roue: { segments: [0, 5, 0, 1.5, 0, 0.5, 2, 0, 1.5, 0, 3, 0, 0.5, 0, 2, 1.5, 0, 0, 0, 0] },

    // Ticket à gratter : 3x3 cases, on gagne si une ligne a 3 symboles identiques.
    grattage: {
      symboles: [
        { s: 'x2', mult: 2, poids: 5 },
        { s: 'x3', mult: 3, poids: 3 },
        { s: 'x5', mult: 5, poids: 2 },
        { s: 'x20', mult: 20, poids: 1 },
      ],
    },
  },
};
