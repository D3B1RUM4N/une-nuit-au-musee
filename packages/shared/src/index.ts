// Contrat d'API unique, partagé par le serveur (validation) et le client (types).
import { z } from 'zod';
import { TYPES_PARI } from './roulette.ts';
export * from './roulette.ts';

// Messages de validation en français, pour le joueur comme pour l'équipe.
z.config(z.locales.fr());

export const RARETES = ['commun', 'rare', 'epique', 'legendaire'] as const;
export const CATEGORIES = ['exploit', 'decouverte', 'invention', 'culture', 'meme', 'ecologie', 'societe'] as const;
export const JEUX = ['roulette', 'machine', 'roue', 'grattage'] as const;
export const TYPES_CAISSE = ['bronze', 'argent', 'or'] as const;
export const FINS = ['victoire', 'defaite', 'abandon'] as const;

export const Rarete = z.enum(RARETES);
export const Categorie = z.enum(CATEGORIES);
export const NomJeu = z.enum(JEUX);
export const TypeCaisse = z.enum(TYPES_CAISSE);
export const Fin = z.enum(FINS);
export const IdPartie = z.string().regex(/^[a-f0-9]{6}$/, 'Identifiant de partie invalide');
export const IdSouvenir = z.string().regex(/^[a-z0-9-]+$/);

export const Souvenir = z.object({
  id: IdSouvenir,
  titre: z.string().min(1).max(60),
  annee: z.number().int().min(2026).max(2046),
  categorie: Categorie,
  rarete: Rarete,
  valeur: z.number().int().positive(),
  description: z.string().min(1).max(280),
  /** Vrai fait de 2026 (sinon, fiction du futur). */
  reel: z.boolean().optional(),
  /** Ce qui s'est passé : le récit complet, affiché sur la fiche du souvenir. */
  recit: z.string().max(1000).optional(),
  /** Le fait réel qui inspire le souvenir (ou une anecdote vraie sur lui). */
  anecdote: z.string().max(280).optional(),
  replique_croupier: z.string().min(1),
  image: z.string().refine((s) => !/^https?:/.test(s), 'Image locale uniquement (RGPD)'),
  ascii: z.string().refine((s) => {
    const l = s.split('\n');
    return l.length <= 10 && l.every((x) => x.length <= 40);
  }, 'ascii : 10 lignes × 40 colonnes max'),
});

// ---------- Requêtes ----------

/** Pseudonyme du Hall of Fame : court, lettres, chiffres, espaces et quelques signes. */
export const NomJoueur = z.string().trim().min(1, 'Nom vide').max(16, '16 caractères au plus')
  .regex(/^[\p{L}\p{N}][\p{L}\p{N} _.'-]*$/u, 'Lettres, chiffres, espaces et . _ \' - seulement');
export const CorpsNouvelle = z.object({ nom: z.preprocess((v) => (v === '' ? undefined : v), NomJoueur.optional()) });

export const ParamsPartie = z.object({ id: IdPartie });
export const ParamsCaisse = z.object({ id: IdPartie, type: TypeCaisse });
export const ParamsDestruction = z.object({ id: IdPartie, souvenir: IdSouvenir });
export const ParamsJeu = z.object({ id: IdPartie, jeu: NomJeu });

const listeSouvenirs = z
  .union([z.array(IdSouvenir), z.string()])
  .optional()
  .transform((v) => (Array.isArray(v) ? v : (v ?? '').split(',').map((s) => s.trim()).filter(Boolean)));

export const CorpsJeu = z.object({
  mise: z.coerce.number().int().min(0).default(0),
  souvenirs: listeSouvenirs,
  /** Ancien pari rouge/noir de la roulette (équivaut à pari=rouge ou pari=noir). */
  couleur: z.enum(['rouge', 'noir']).optional(),
  /** Roulette : type de pari du casino (plein, cheval, douzaine, rouge…). */
  pari: z.enum(TYPES_PARI).optional(),
  /** Roulette : numéros joués (17 ; 17,18 ; 1,2,4,5…), voir `couverture`. */
  numeros: z.union([z.array(z.coerce.number().int()), z.string()]).optional()
    .transform((v) => (Array.isArray(v) ? v : (v ?? '').split(/[,\s-]+/).filter(Boolean).map(Number))),
  ia: z.enum(['async']).optional(),
});
export const CorpsCaisse = z.object({ ia: z.enum(['async']).optional() });
export const CorpsCasse = z.object({
  angle: z.coerce.number().min(10).max(170).default(60),
  force: z.coerce.number().min(1).max(10).default(5),
});

// ---------- Réponses ----------

export const Replique = z.object({
  type: z.string(),
  texte: z.string(),
  source: z.enum(['ia', 'ecrite']),
  iaPossible: z.boolean().optional(),
});

export const EtatPartie = z.object({
  id: IdPartie,
  neurones: z.number(),
  musee: z.array(IdSouvenir),
  progression: z.object({ obtenus: z.number(), total: z.number() }),
  valeurMusee: z.number(),
  fin: Fin.nullable(),
  faillite: z.boolean(),
  miseMin: z.number(),
  miseMax: z.number(),
  /** Pseudonyme du Hall of Fame (null : partie anonyme, hors classement). */
  nom: z.string().nullable(),
  /** Plus haut solde atteint pendant la partie : c'est lui qui compte au Hall of Fame. */
  record: z.number(),
});

/** Ligne du Hall of Fame. */
export const EntreeClassement = z.object({ rang: z.number(), nom: z.string(), neurones: z.number(), souvenirs: z.number() });

export const InfoCaisse = z.object({
  type: TypeCaisse, nom: z.string(), prix: z.number(), quantite: z.number(),
  /** Vraies chances de chaque rareté pour un souvenir tiré. */
  probas: z.record(Rarete, z.number()),
});

export const Tirage = z.object({ souvenir: Souvenir, doublon: z.boolean(), remboursement: z.number(), garanti: z.boolean() });

export const ResultatCaisse = z.object({
  caisse: TypeCaisse,
  souvenir: Souvenir,
  doublon: z.boolean(),
  remboursement: z.number(),
  tirages: z.array(Tirage),
  defilement: z.array(IdSouvenir),
  etat: EtatPartie,
  croupier: Replique,
});

/** Un souvenir cassé au casse-mémoire : il quitte le musée contre une part de sa valeur. */
export const ResultatDestruction = z.object({
  souvenir: Souvenir,
  gain: z.number(),
  etat: EtatPartie,
  croupier: Replique,
});

export const ResultatJeu = z.object({
  jeu: NomJeu,
  mise: z.number(),
  souvenirs: z.array(IdSouvenir),
  total: z.number(),
  multiplicateur: z.number(),
  gain: z.number(),
  net: z.number(),
  gagne: z.boolean(),
  presque: z.boolean(),
  details: z.record(z.string(), z.unknown()),
  recuperes: z.array(IdSouvenir),
  perdus: z.array(IdSouvenir),
  etat: EtatPartie,
  croupier: Replique,
});

export const ResumePartie = z.object({
  fin: Fin.nullable(),
  dureeSecondes: z.number(),
  paris: z.number(),
  caisses: z.number(),
  neuronesMises: z.number(),
  neuronesDepensesCaisses: z.number(),
  gainsTotaux: z.number(),
  tauxPriseDeRisque: z.number(),
  acharnement: z.number(),
  souvenirsMises: z.number(),
  souvenirsPerdus: z.number(),
  /** Souvenirs cassés au casse-mémoire, revendus à moitié prix. */
  souvenirsDetruits: z.number().default(0),
  faillites: z.number(),
  soldeFinal: z.number(),
  souvenirs: z.number(),
  totalSouvenirs: z.number(),
  abandonVolontaire: z.boolean(),
  /** Comportements obtenus du joueur par le croupier (absent des anciennes sauvegardes). */
  manipulation: z
    .object({
      relancesApresPerte: z.number(),
      misesAugmenteesApresPerte: z.number(),
      serieDePertesMax: z.number(),
      coupsApresPalier: z.number(),
    })
    .optional(),
});

export const Verite = z.object({
  caisses: z.array(
    z.object({
      type: TypeCaisse,
      nom: z.string(),
      prix: z.number(),
      quantite: z.number(),
      probas: z.record(Rarete, z.number()),
      valeurMoyenne: z.number(),
      coutMoyenCollection: z.number(),
    }),
  ),
  retourAuJoueur: z.record(NomJeu, z.number()),
  valeurCollection: z.number(),
  capitalInitial: z.number(),
  /** Mises en scène trompeuses du jeu, révélées en fin de partie. */
  trucages: z.array(z.string()),
  aide: z.string(),
});

export const Bilan = z.object({
  resume: ResumePartie,
  analyse: z.object({ texte: z.string(), source: z.enum(['ia', 'ecrite']) }),
});

export const ResultatFin = z.object({ etat: EtatPartie, bilan: Bilan, verite: Verite });

export type Rarete = z.infer<typeof Rarete>;
export type Categorie = z.infer<typeof Categorie>;
export type NomJeu = z.infer<typeof NomJeu>;
export type TypeCaisse = z.infer<typeof TypeCaisse>;
export type Fin = z.infer<typeof Fin>;
export type Souvenir = z.infer<typeof Souvenir>;
export type CorpsJeu = z.infer<typeof CorpsJeu>;
export type Replique = z.infer<typeof Replique>;
export type EtatPartie = z.infer<typeof EtatPartie>;
export type InfoCaisse = z.infer<typeof InfoCaisse>;
export type Tirage = z.infer<typeof Tirage>;
export type ResultatCaisse = z.infer<typeof ResultatCaisse>;
export type ResultatJeu = z.infer<typeof ResultatJeu>;
export type ResultatDestruction = z.infer<typeof ResultatDestruction>;
export type ResumePartie = z.infer<typeof ResumePartie>;
export type Verite = z.infer<typeof Verite>;
export type Bilan = z.infer<typeof Bilan>;
export type ResultatFin = z.infer<typeof ResultatFin>;
export type EntreeClassement = z.infer<typeof EntreeClassement>;
