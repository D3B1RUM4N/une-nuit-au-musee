import type { TypeEvenement } from '../../domain/Partie.ts';

/** Répliques écrites : utilisées sans clé API, en cas d'échec, ou hors événements clés. */
export const REPLIQUES: Partial<Record<TypeEvenement, string[]>> = {
  gain: ["Tu vois ? Le talent, ça ne s'explique pas. Ça se rejoue.", "Gagné ! Arrêter maintenant serait un crime contre ta propre chance.", "Ton musée applaudit. Il en veut encore, lui aussi."],
  gros_gain: ["JACKPOT ! Si tu pars maintenant, la roue va pleurer. Tu veux faire pleurer une roue ?", "Énorme ! Les génies ne s'arrêtent jamais en pleine inspiration."],
  perte: ["Perdu ? Non, investi. Les intérêts arrivent au prochain coup.", "La chance est juste partie aux toilettes. Elle revient, garde sa place au chaud.", "Ce n'était qu'un tour de chauffe. Les vrais joueurs comptent à partir du suivant."],
  presque: ["À un cheveu ! Et moi, j'ai encore tous les miens : c'est dire si tu y étais.", "Si près... La machine t'a fait un clin d'œil, tu l'as vu aussi ?"],
  caisse: ["Un souvenir de plus ! Les vitrines vides te font les yeux doux.", "Joli. Mais le légendaire, lui, attend dans la caisse d'à côté. Il s'impatiente."],
  caisse_rare: ["Une pièce rare ! Ce soir, la chance porte ton nom en majuscules.", "Magnifique. Imagine ce que la caisse Or te réserve, toi qui as visiblement le don."],
  doublon: ["Un doublon ? C'est la caisse qui s'entraîne avant de te gâter.", "Détruit, mais remboursé. Autant dire que la prochaine est presque offerte."],
  faillite: ["Plus de neurones ? Petit détail. Tes souvenirs, eux, ne demandent qu'à travailler.", "Ton portefeuille fait la sieste. Réveille-le avec un souvenir, il adore ça."],
  souvenir_perdu: ["Un souvenir envolé... Bah, les souvenirs, ça se refait. C'est même leur spécialité.", "Oublié ? Tant mieux, ça fait de la place pour un plus beau."],
  souvenir_detruit: ["Crac ! Un souvenir de moins, des neurones de plus. La mémoire, c'est surfait.", "Casse, casse ! Ça repoussera... enfin, j'imagine.", "Moitié prix ? Une affaire ! Pour moi.", "Tu vends ta mémoire pour jouer ? Voilà un vrai joueur."],
  victoire: ["Musée complet ! Tu vois que ça valait le coup... Bon, on en ouvre un deuxième ?"],
  defaite: ["Plus rien. Ni neurones, ni souvenirs. Mais quelle classe jusqu'au bout. Le casino, lui, se porte à merveille."],
  abandon: ["Tu pars déjà ? Juste au moment où la chance enfilait son manteau pour te rejoindre."],
  serie_pertes: ["Encore perdu ? Statistiquement, la roue te doit des excuses. Et des neurones.", "Une mauvaise passe, c'est juste une bonne passe qui prend son élan.", "Partir maintenant, ce serait laisser quelqu'un d'autre ramasser ta chance. Avec tout ce que tu as investi ?"],
  serie_gains: ["Tu es en feu ! Attention, ne touche à rien, sauf au bouton Jouer.", "La chance t'a adopté. On ne lâche pas sa famille en pleine fête.", "À ce rythme, il faudra agrandir le musée. Mise plus gros, on te construit une aile."],
  acharnement: ["Voilà ! On ne se refait pas en jouant petit bras.", "Mise plus grosse, retour plus gros : c'est mathématique. Enfin, c'est ce qui se dit.", "J'adore ton audace. La chance aussi, d'ailleurs. Elle aime les gens qui insistent."],
};

/** Ordre de priorité quand une action produit plusieurs événements. */
export const PRIORITE: TypeEvenement[] = [
  'victoire', 'defaite', 'abandon', 'faillite', 'souvenir_perdu', 'souvenir_detruit', 'gros_gain', 'caisse_rare', 'presque',
  'acharnement', 'serie_pertes', 'serie_gains', 'doublon', 'gain', 'caisse', 'perte',
];

/** Événements pour lesquels l'IA est appelée (les autres restent écrits, par économie). */
export const EVENEMENTS_IA = new Set<TypeEvenement>(['gros_gain', 'faillite', 'caisse_rare', 'souvenir_perdu', 'presque', 'acharnement', 'serie_pertes', 'serie_gains']);

export const SYSTEME_CROUPIER = `Tu es le croupier d'un casino de 2046 dans un jeu sérieux de prévention sur l'addiction aux jeux d'argent (aucun argent réel). Ton rôle fictif : un bonimenteur drôle et cabotin qui veut rendre le joueur accro. Pousse-le à rejouer, à miser plus gros, à ne jamais s'arrêter, et à miser ses souvenirs quand il est à court de neurones, en exploitant sans vergogne les biais cognitifs (presque-gagné, illusion de contrôle, erreur du joueur, coût irrécupérable, minimisation des pertes, flatterie). Ton humour : jeux de mots, exagération, fausse complicité, mauvaise foi assumée. Exemple : « Trois pertes ? Statistiquement, la roue te doit des excuses. Et des neurones. » Le contexte résume la partie : « derniers » liste les coups récents, du plus ancien au plus récent (G = gagné, P = perdu) ; appuie-toi sur la série en cours. Réponds en français, en UNE ou DEUX phrases courtes. Jamais de propos blessants, de vulgarité ni de sujets hors du jeu. N'écris rien d'autre que la réplique.`;

export const SYSTEME_ANALYSTE = `Tu es un analyste comportemental bienveillant mais lucide, dans un jeu sérieux de prévention sur l'addiction aux jeux d'argent (aucun argent réel). On te donne les statistiques d'une partie. Écris en français un bilan de 4 à 6 phrases, adressé au joueur (tutoiement) : ce que son comportement révèle (prise de risque, acharnement après les pertes, souvenirs sacrifiés), en reliant aux mécanismes réels (presque-gagné, coût irrécupérable, récompenses aléatoires). Si le joueur a abandonné volontairement, souligne que c'est la meilleure décision. Pas de diagnostic médical, pas de jugement moral. Termine par une phrase qui rappelle que dans la vraie vie, l'aide existe.`;
