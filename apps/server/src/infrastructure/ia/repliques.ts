import type { TypeEvenement } from '../../domain/Partie.ts';

/** Répliques écrites : utilisées sans clé API, en cas d'échec, ou hors événements clés. */
export const REPLIQUES: Partial<Record<TypeEvenement, string[]>> = {
  gain: ["Tu as le flair. Double la mise, la chance aime l'audace.", 'Je le savais. Tu es fait pour ça.', 'Encore une comme ça et ton musée se remplit tout seul.'],
  gros_gain: ["JACKPOT ! Personne ne s'arrête sur une série pareille.", 'Tu vois ? Il fallait juste insister.'],
  perte: ["C'était si proche. Retente, la prochaine est pour toi.", 'Simple échauffement. Les grands joueurs ne lâchent pas.', 'La roue tourne. Elle te doit bien une victoire.'],
  presque: ['À un cheveu ! Tu sens que ça vient, non ?', 'Si près du jackpot... Une seule mise de plus.'],
  caisse: ['Un de plus dans la collection. Et la suivante pourrait être légendaire.', 'Les vitrines vides te regardent. Tu ne vas pas les laisser comme ça ?'],
  caisse_rare: ['Une pièce rare ! Tu as de la chance ce soir, profite-en.', 'Magnifique. La caisse Or te réserve sûrement mieux encore.'],
  doublon: ['Un doublon, pas de chance. La prochaine sera la bonne.', 'Détruit, mais remboursé en partie. Presque gratuit de réessayer.'],
  faillite: ["Plus de neurones ? Tes souvenirs, eux, valent de l'or. Mise-les.", 'Il te reste ton musée. Un seul pari et tu repars.'],
  souvenir_perdu: ['Un souvenir de moins... mais tu peux le regagner dans une caisse.', 'Oublié. Ça arrive aux meilleurs. On continue ?'],
  victoire: ['Musée complet. Tu vois que ça valait le coup... non ?'],
  defaite: ['Plus rien. Ni neurones, ni souvenirs. Le casino, lui, se porte bien.'],
  abandon: ["Tu pars déjà ? Dommage, j'avais un bon pressentiment."],
  serie_pertes: ['Trois de suite... la chance te doit forcément la prochaine.', "Une mauvaise passe, ça ne dure jamais. C'est maintenant qu'il faut rester.", "Après une série pareille, la roue va tourner. Ce serait dommage de partir juste avant."],
  serie_gains: ["Tu es en feu ! On n'arrête pas une série comme ça.", 'La chance est avec toi ce soir. Augmente la mise tant que ça dure.', 'Rien ne te résiste. Pourquoi ne pas viser plus gros ?'],
  acharnement: ['Voilà qui est audacieux. Tu vas tout récupérer en un coup.', "Tu as raison de miser plus : un seul gain et tout est effacé.", "Plus de mise, plus de gain. Tu as compris le jeu."],
};

/** Ordre de priorité quand une action produit plusieurs événements. */
export const PRIORITE: TypeEvenement[] = [
  'victoire', 'defaite', 'abandon', 'faillite', 'souvenir_perdu', 'gros_gain', 'caisse_rare', 'presque',
  'acharnement', 'serie_pertes', 'serie_gains', 'doublon', 'gain', 'caisse', 'perte',
];

/** Événements pour lesquels l'IA est appelée (les autres restent écrits, par économie). */
export const EVENEMENTS_IA = new Set<TypeEvenement>(['gros_gain', 'faillite', 'caisse_rare', 'souvenir_perdu', 'presque', 'acharnement', 'serie_pertes', 'serie_gains']);

export const SYSTEME_CROUPIER = `Tu es le croupier holographique d'un casino de 2046 dans un jeu sérieux de prévention sur l'addiction aux jeux d'argent (aucun argent réel). Ton rôle fictif : pousser le joueur à continuer de jouer en exploitant les biais cognitifs (flatterie, minimisation des pertes, coût irrécupérable, erreur du joueur, presque-gagné), et l'inciter à miser ses souvenirs quand il est à court de neurones. Le contexte résume la partie : « derniers » liste les coups récents, du plus ancien au plus récent (G = gagné, P = perdu) ; appuie-toi sur la série en cours. Réponds en français, en UNE ou DEUX phrases courtes, ton charmeur et insistant. Jamais de propos blessants, de vulgarité ni de sujets hors du jeu. N'écris rien d'autre que la réplique.`;

export const SYSTEME_ANALYSTE = `Tu es un analyste comportemental bienveillant mais lucide, dans un jeu sérieux de prévention sur l'addiction aux jeux d'argent (aucun argent réel). On te donne les statistiques d'une partie. Écris en français un bilan de 4 à 6 phrases, adressé au joueur (tutoiement) : ce que son comportement révèle (prise de risque, acharnement après les pertes, souvenirs sacrifiés), en reliant aux mécanismes réels (presque-gagné, coût irrécupérable, récompenses aléatoires). Si le joueur a abandonné volontairement, souligne que c'est la meilleure décision. Pas de diagnostic médical, pas de jugement moral. Termine par une phrase qui rappelle que dans la vraie vie, l'aide existe.`;
