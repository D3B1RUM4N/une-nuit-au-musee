import { JEUX, RARETES, TYPES_CAISSE, type NomJeu, type Souvenir, type Verite } from '@musee/shared';
import type { ConfigEconomie } from './config.ts';
import type { RegistreMiniJeux } from './minijeux/registre.ts';
import { Partie } from './Partie.ts';
import { creerRng } from './rng.ts';

/** Ce que l'interface montre de trompeur : le joueur doit l'apprendre à la fin. */
export const TRUCAGES = [
  "La bande qui défile à l'ouverture d'une caisse est décorative : le souvenir est tiré avant qu'elle démarre. Le légendaire qui s'arrête juste à côté du repère y est placé exprès, à chaque fois, pour te donner l'impression d'être passé tout près.",
  "Le dernier rouleau de la machine traîne quand deux symboles sont déjà alignés : ce « presque gagné » n'augmente en rien tes chances au tour suivant.",
  "La jauge de mise promet un gain toujours plus gros : c'est vrai pour le montant, mais tes chances de gagner restent exactement les mêmes. Miser plus, c'est surtout perdre plus vite.",
  "Le casse-mémoire rachetait tes souvenirs à moitié prix : on transforme ce qui a de la valeur (ta collection, ton temps, tes économies) en jetons pour continuer à jouer.",
  "Quand tu voulais quitter une table juste après une défaite, le croupier surgissait pour te retenir : c'est la pression sociale qu'exercent les casinos (et certaines applis) au moment précis où tu décides d'arrêter.",
  'Les lumières, la pluie d\'or et la musique saluent chaque gain, même petit, jamais les pertes : ta mémoire retient surtout les victoires.',
];

export const AIDE = 'Joueurs Info Service : 09 74 75 13 13, 7j/7 de 8h à 2h, anonyme et non surtaxé (joueurs-info-service.fr)';

/** Écran de vérité : probabilités et espérances réelles, calculées depuis les réglages. */
export function calculerVerite(catalogue: readonly Souvenir[], config: ConfigEconomie, jeux: RegistreMiniJeux): Verite {
  // Les souvenirs d'une même rareté n'ont pas tous la même valeur : on prend la moyenne.
  const valeurDe = (r: (typeof RARETES)[number]) => {
    const liste = catalogue.filter((s) => s.rarete === r);
    return liste.length ? liste.reduce((t, s) => t + s.valeur, 0) / liste.length : 0;
  };
  const caisses = TYPES_CAISSE.map((type) => {
    const c = config.caisses[type];
    const somme = RARETES.reduce((t, r) => t + c.poids[r], 0);
    const probas = Object.fromEntries(RARETES.map((r) => [r, c.poids[r] / somme])) as Record<(typeof RARETES)[number], number>;
    const valeurMoyenne = RARETES.reduce((t, r) => t + probas[r] * valeurDe(r), 0) * c.quantite;
    return {
      type, nom: c.nom, prix: c.prix, quantite: c.quantite, probas,
      valeurMoyenne: Math.round(valeurMoyenne),
      coutMoyenCollection: coutMoyenCollection(catalogue, config, jeux, type),
    };
  });
  const retourAuJoueur = Object.fromEntries(
    JEUX.map((j) => [j, Math.round(jeux.get(j).retourAuJoueur() * 1000) / 10]),
  ) as Record<NomJeu, number>;
  return {
    caisses,
    retourAuJoueur,
    valeurCollection: catalogue.reduce((t, s) => t + s.valeur, 0),
    capitalInitial: config.capitalInitial,
    trucages: TRUCAGES,
    aide: AIDE,
  };
}

function coutMoyenCollection(
  catalogue: readonly Souvenir[], config: ConfigEconomie, jeux: RegistreMiniJeux, type: (typeof TYPES_CAISSE)[number], essais = 200,
): number {
  let total = 0;
  const riche = 1e9;
  for (let i = 0; i < essais; i++) {
    const p = new Partie({ id: 'sim', catalogue, jeux, rng: creerRng(1000 + i), config: { ...config, capitalInitial: riche } });
    while (p.musee.size < catalogue.length) p.ouvrirCaisse(type);
    total += riche - p.neurones;
  }
  return Math.round(total / essais);
}
