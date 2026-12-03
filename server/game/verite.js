// Écran de vérité : vraies probabilités et espérances, calculées depuis config.js.
import { CONFIG, RARETES } from './config.js';
import { creerPartie, ouvrirCaisse } from './engine.js';

function rtpMachine(conf) {
  const total = conf.symboles.reduce((t, x) => t + x.poids, 0);
  let esperance = 0;
  for (const a of conf.symboles) for (const b of conf.symboles) for (const c of conf.symboles) {
    const p = (a.poids * b.poids * c.poids) / total ** 3;
    const r = [a.s, b.s, c.s];
    let m = 0;
    if (a.s === b.s && b.s === c.s) m = conf.triples[a.s];
    else if (r.filter((s) => s === 'CERISE').length === 2) m = conf.doubleCerise;
    esperance += p * m;
  }
  return esperance;
}

function rtpGrattage(conf) {
  // Énumération exacte des 3 lignes indépendantes : on calcule la loi du meilleur multiplicateur.
  const total = conf.symboles.reduce((t, x) => t + x.poids, 0);
  const pTriple = conf.symboles.map((x) => ({ mult: x.mult, p: (x.poids / total) ** 3 }));
  const pRien = 1 - pTriple.reduce((t, x) => t + x.p, 0);
  // P(max des 3 lignes <= m) = (pRien + somme des p de mult <= m)^3
  const mults = [...new Set(conf.symboles.map((x) => x.mult))].sort((a, b) => a - b);
  let esperance = 0;
  let cumulPrec = pRien ** 3;
  let acc = pRien;
  for (const m of mults) {
    acc += pTriple.filter((x) => x.mult === m).reduce((t, x) => t + x.p, 0);
    const cumul = acc ** 3;
    esperance += m * (cumul - cumulPrec);
    cumulPrec = cumul;
  }
  return esperance;
}

function coutMoyenCollection(catalogue, config, type, essais = 200) {
  let total = 0;
  for (let i = 0; i < essais; i++) {
    const p = creerPartie(catalogue, { seed: 1000 + i, config: { ...config, capitalInitial: 1e9 } });
    while (p.musee.size < catalogue.length) ouvrirCaisse(p, type);
    total += 1e9 - p.neurones;
  }
  return Math.round(total / essais);
}

let cache = null;

export function verite(catalogue, config = CONFIG) {
  if (cache) return cache;
  const valeurs = Object.fromEntries(RARETES.map((r) => {
    const s = catalogue.find((x) => x.rarete === r);
    return [r, s ? s.valeur : 0];
  }));
  const caisses = Object.entries(config.caisses).map(([type, c]) => {
    const somme = Object.values(c.poids).reduce((a, b) => a + b, 0);
    const probas = Object.fromEntries(RARETES.map((r) => [r, c.poids[r] / somme]));
    const valeurMoyenne = RARETES.reduce((t, r) => t + probas[r] * valeurs[r], 0);
    return {
      type, nom: c.nom, prix: c.prix, probas, quantite: c.quantite ?? 1,
      valeurMoyenne: Math.round(valeurMoyenne * (c.quantite ?? 1)),
      coutMoyenCollection: coutMoyenCollection(catalogue, config, type),
    };
  });
  const roulette = config.jeux.roulette;
  const segments = config.jeux.roue.segments;
  const jeux = {
    roulette: (roulette.rouges / roulette.cases) * roulette.multiplicateur,
    machine: rtpMachine(config.jeux.machine),
    roue: segments.reduce((a, b) => a + b, 0) / segments.length,
    grattage: rtpGrattage(config.jeux.grattage),
  };
  cache = {
    caisses,
    // Retour au joueur : pour 100 neurones misés, combien reviennent en moyenne.
    retourAuJoueur: Object.fromEntries(Object.entries(jeux).map(([k, v]) => [k, Math.round(v * 1000) / 10])),
    valeurCollection: catalogue.reduce((t, s) => t + s.valeur, 0),
    capitalInitial: config.capitalInitial,
    aide: "Joueurs Info Service : 09 74 75 13 13, 7j/7 de 8h à 2h, anonyme et non surtaxé — joueurs-info-service.fr",
  };
  return cache;
}
