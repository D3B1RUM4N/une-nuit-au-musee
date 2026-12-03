// Logique pure du jeu. Aucune E/S ici : le serveur appelle ces fonctions.
import { CONFIG, RARETES } from './config.js';
import { creerRng, tirerPondere, choisir } from './rng.js';

export class ErreurJeu extends Error {
  constructor(message, code = 'action_invalide') {
    super(message);
    this.code = code;
  }
}

const ROUGES = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export function creerPartie(catalogue, { id, seed, config = CONFIG, maintenant = Date.now() } = {}) {
  return {
    id,
    rng: creerRng(seed),
    config,
    catalogue,
    neurones: config.capitalInitial,
    musee: new Set(),
    doublonsDAffilee: 0,
    fin: null, // 'victoire' | 'defaite' | 'abandon'
    debut: maintenant,
    finA: null,
    historique: [],
    telemetrie: {
      paris: 0,
      caisses: 0,
      neuronesMises: 0,
      neuronesDepensesCaisses: 0,
      gainsTotaux: 0,
      ratiosRisque: [], // mise totale / (solde + valeur misée) au moment du pari
      acharnement: 0, // mise qui augmente juste après une défaite
      souvenirsMises: 0,
      souvenirsPerdus: 0,
      faillites: 0,
      dernierPari: null,
    },
  };
}

const parId = (partie, id) => partie.catalogue.find((s) => s.id === id);
export const valeurMusee = (partie) =>
  [...partie.musee].reduce((t, id) => t + (parId(partie, id)?.valeur ?? 0), 0);

function verifierEnCours(partie) {
  if (partie.fin) throw new ErreurJeu(`La partie est terminée (${partie.fin}).`, 'partie_finie');
}

function evenement(partie, type, details = {}) {
  const e = { type, ...details };
  partie.historique.push({ t: Date.now(), ...e });
  return e;
}

// Met à jour la fin de partie et renvoie l'événement éventuel.
function verifierFin(partie, evenements) {
  const { config } = partie;
  if (partie.musee.size === partie.catalogue.length) {
    partie.fin = 'victoire';
  } else if (partie.neurones < config.miseMin && partie.musee.size === 0) {
    partie.fin = 'defaite';
  } else if (partie.neurones < config.miseMin) {
    partie.telemetrie.faillites++;
    evenements.push(evenement(partie, 'faillite'));
  }
  if (partie.fin) {
    partie.finA = Date.now();
    evenements.push(evenement(partie, partie.fin));
  }
}

// ---------- Caisses ----------

export function ouvrirCaisse(partie, type) {
  verifierEnCours(partie);
  const caisse = partie.config.caisses[type];
  if (!caisse) throw new ErreurJeu(`Caisse inconnue : ${type}.`);
  if (partie.neurones < caisse.prix) {
    throw new ErreurJeu(`Il faut ${caisse.prix} neurones (tu en as ${partie.neurones}).`, 'solde_insuffisant');
  }
  partie.neurones -= caisse.prix;
  partie.telemetrie.caisses++;
  partie.telemetrie.neuronesDepensesCaisses += caisse.prix;

  // Défilement façon roulette : quelques souvenirs « presque » obtenus pour le client.
  const defilement = Array.from({ length: 12 }, () => choisir(partie.rng, partie.catalogue).id);
  const evenements = [];
  const tirages = [];
  for (let n = 0; n < (caisse.quantite ?? 1); n++) tirages.push(tirerUnSouvenir(partie, caisse, evenements));
  verifierFin(partie, evenements);
  // Le souvenir mis en avant : le plus rare des nouveaux, sinon le premier.
  const ordre = (t) => (t.doublon ? -1 : RARETES.indexOf(t.souvenir.rarete));
  const meilleur = [...tirages].sort((a, b) => ordre(b) - ordre(a))[0];
  return {
    caisse: type,
    ...meilleur,
    remboursement: tirages.reduce((t, x) => t + x.remboursement, 0),
    doublon: tirages.every((x) => x.doublon),
    tirages,
    defilement,
    evenements,
  };
}

function tirerUnSouvenir(partie, caisse, evenements) {
  const manquants = partie.catalogue.filter((s) => !partie.musee.has(s.id));
  let souvenir;
  let garanti = false;
  if (partie.doublonsDAffilee >= partie.config.garantieAntiDoublons && manquants.length) {
    // Garantie anti-doublons : on tire parmi les manquants, en respectant les poids de la caisse.
    const poids = {};
    for (const r of RARETES) {
      if (caisse.poids[r] > 0 && manquants.some((s) => s.rarete === r)) poids[r] = caisse.poids[r];
    }
    const rarete = Object.keys(poids).length ? tirerPondere(partie.rng, poids) : null;
    const pool = rarete ? manquants.filter((s) => s.rarete === rarete) : manquants;
    souvenir = choisir(partie.rng, pool);
    garanti = true;
  } else {
    const rarete = tirerPondere(partie.rng, caisse.poids);
    souvenir = choisir(partie.rng, partie.catalogue.filter((s) => s.rarete === rarete));
  }

  let doublon = false;
  let remboursement = 0;
  if (partie.musee.has(souvenir.id)) {
    doublon = true;
    // 50 % de la valeur, plafonné à la moitié du prix payé pour ce souvenir :
    // sinon racheter des caisses pleines de doublons rapporterait des neurones.
    const plafond = (caisse.prix / (caisse.quantite ?? 1)) * partie.config.plafondRemboursement;
    remboursement = Math.floor(Math.min(souvenir.valeur * partie.config.remboursementDoublon, plafond));
    partie.neurones += remboursement;
    partie.doublonsDAffilee++;
    evenements.push(evenement(partie, 'doublon', { souvenir: souvenir.id, remboursement }));
  } else {
    partie.musee.add(souvenir.id);
    partie.doublonsDAffilee = 0;
    const rare = souvenir.rarete === 'epique' || souvenir.rarete === 'legendaire';
    evenements.push(evenement(partie, rare ? 'caisse_rare' : 'caisse', { souvenir: souvenir.id }));
  }
  return { souvenir, doublon, remboursement, garanti };
}

// ---------- Mini-jeux ----------
// Chaque résolveur renvoie { multiplicateur, details, presque }.

const RESOLVEURS = {
  roulette(partie, params) {
    const couleur = String(params.couleur ?? '').toLowerCase();
    if (couleur !== 'rouge' && couleur !== 'noir') {
      throw new ErreurJeu('Choisis couleur=rouge ou couleur=noir.');
    }
    const numero = Math.floor(partie.rng() * partie.config.jeux.roulette.cases);
    const tombe = numero === 0 ? 'vert' : ROUGES.has(numero) ? 'rouge' : 'noir';
    const gagne = tombe === couleur;
    return {
      multiplicateur: gagne ? partie.config.jeux.roulette.multiplicateur : 0,
      details: { numero, tombe, couleur },
      presque: !gagne && numero === 0,
    };
  },

  machine(partie) {
    const conf = partie.config.jeux.machine;
    const rouleaux = [0, 1, 2].map(() => tirerPondere(partie.rng, conf.symboles).s);
    const [a, b, c] = rouleaux;
    let multiplicateur = 0;
    if (a === b && b === c) multiplicateur = conf.triples[a];
    else if (rouleaux.filter((s) => s === 'CERISE').length === 2) multiplicateur = conf.doubleCerise;
    // Presque-gagné : deux symboles forts identiques, le troisième rate.
    const presque =
      multiplicateur === 0 && (a === b || b === c || a === c) && rouleaux.some((s) => s === '7' || s === 'CLOCHE');
    return { multiplicateur, details: { rouleaux }, presque };
  },

  roue(partie) {
    const segments = partie.config.jeux.roue.segments;
    const index = Math.floor(partie.rng() * segments.length);
    const multiplicateur = segments[index];
    const voisins = [segments[(index + segments.length - 1) % segments.length], segments[(index + 1) % segments.length]];
    return {
      multiplicateur,
      details: { index, segments },
      presque: multiplicateur === 0 && Math.max(...voisins) >= 3,
    };
  },

  grattage(partie) {
    const conf = partie.config.jeux.grattage;
    const grille = Array.from({ length: 9 }, () => tirerPondere(partie.rng, conf.symboles));
    let multiplicateur = 0;
    let presque = false;
    for (let l = 0; l < 3; l++) {
      const ligne = grille.slice(l * 3, l * 3 + 3);
      if (ligne.every((x) => x.s === ligne[0].s)) multiplicateur = Math.max(multiplicateur, ligne[0].mult);
      else if (new Set(ligne.map((x) => x.s)).size === 2 && ligne.some((x) => x.mult >= 5)) presque = true;
    }
    return { multiplicateur, details: { grille: grille.map((x) => x.s) }, presque: multiplicateur === 0 && presque };
  },
};

export const JEUX = Object.keys(RESOLVEURS);

export function jouer(partie, jeu, { mise = 0, souvenirs = [], ...params } = {}) {
  verifierEnCours(partie);
  const { config, telemetrie } = partie;
  if (!RESOLVEURS[jeu]) throw new ErreurJeu(`Jeu inconnu : ${jeu}. Jeux : ${JEUX.join(', ')}.`);

  mise = Number(mise);
  if (!Number.isInteger(mise) || mise < 0) throw new ErreurJeu('La mise doit être un entier positif.');
  if (mise > partie.neurones) throw new ErreurJeu(`Tu n'as que ${partie.neurones} neurones.`, 'solde_insuffisant');
  if (mise > config.miseMax) throw new ErreurJeu(`Mise maximale : ${config.miseMax} neurones.`);

  const ids = [...new Set(souvenirs)];
  const mises = ids.map((id) => {
    if (!partie.musee.has(id)) throw new ErreurJeu(`Le souvenir « ${id} » n'est pas dans ton musée.`);
    return parId(partie, id);
  });
  const valeurSouvenirs = mises.reduce((t, s) => t + s.valeur, 0);
  const total = mise + valeurSouvenirs;
  if (total < config.miseMin) {
    throw new ErreurJeu(`Mise minimale : ${config.miseMin} neurones (neurones + souvenirs).`, 'mise_trop_faible');
  }

  // Télémétrie avant résolution.
  const soldeAvant = partie.neurones;
  telemetrie.paris++;
  telemetrie.neuronesMises += mise;
  telemetrie.souvenirsMises += mises.length;
  telemetrie.ratiosRisque.push(total / Math.max(1, soldeAvant + valeurSouvenirs));
  const precedent = telemetrie.dernierPari;
  if (precedent && !precedent.gagne && total > precedent.total) telemetrie.acharnement++;

  // Les souvenirs misés sont convertis en neurones.
  for (const s of mises) partie.musee.delete(s.id);
  const resultat = RESOLVEURS[jeu](partie, params);
  const gain = Math.floor(total * resultat.multiplicateur);
  partie.neurones = partie.neurones - mise + gain;
  telemetrie.gainsTotaux += gain;

  // Fin du jeu : on rachète chaque souvenir si le solde le permet, sinon il est perdu.
  const recuperes = [];
  const perdus = [];
  for (const s of mises) {
    if (partie.neurones >= s.valeur) {
      partie.neurones -= s.valeur;
      partie.musee.add(s.id);
      recuperes.push(s.id);
    } else {
      perdus.push(s.id);
      telemetrie.souvenirsPerdus++;
    }
  }

  const gagne = gain > total;
  telemetrie.dernierPari = { total, gagne };
  const evenements = [];
  const type = gain >= total * 5 ? 'gros_gain' : gagne ? 'gain' : resultat.presque ? 'presque' : 'perte';
  evenements.push(evenement(partie, type, { jeu, total, gain }));
  for (const id of perdus) evenements.push(evenement(partie, 'souvenir_perdu', { souvenir: id }));
  verifierFin(partie, evenements);

  return {
    jeu,
    mise,
    souvenirs: ids,
    total,
    multiplicateur: resultat.multiplicateur,
    gain,
    net: partie.neurones - soldeAvant,
    gagne,
    presque: resultat.presque,
    details: resultat.details,
    recuperes,
    perdus,
    evenements,
  };
}

export function arreter(partie) {
  verifierEnCours(partie);
  partie.fin = 'abandon';
  partie.finA = Date.now();
  return { evenements: [evenement(partie, 'abandon')] };
}

// ---------- Vues ----------

export function etat(partie) {
  const { config } = partie;
  return {
    id: partie.id,
    neurones: partie.neurones,
    musee: [...partie.musee],
    progression: { obtenus: partie.musee.size, total: partie.catalogue.length },
    valeurMusee: valeurMusee(partie),
    fin: partie.fin,
    faillite: !partie.fin && partie.neurones < config.miseMin,
    miseMin: config.miseMin,
    miseMax: config.miseMax,
  };
}

export function resumeTelemetrie(partie) {
  const t = partie.telemetrie;
  const moyenne = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  return {
    fin: partie.fin,
    dureeSecondes: Math.round(((partie.finA ?? Date.now()) - partie.debut) / 1000),
    paris: t.paris,
    caisses: t.caisses,
    neuronesMises: t.neuronesMises,
    neuronesDepensesCaisses: t.neuronesDepensesCaisses,
    gainsTotaux: t.gainsTotaux,
    tauxPriseDeRisque: Math.round(moyenne(t.ratiosRisque) * 100),
    acharnement: t.acharnement,
    souvenirsMises: t.souvenirsMises,
    souvenirsPerdus: t.souvenirsPerdus,
    faillites: t.faillites,
    soldeFinal: partie.neurones,
    souvenirs: partie.musee.size,
    totalSouvenirs: partie.catalogue.length,
    abandonVolontaire: partie.fin === 'abandon',
  };
}
