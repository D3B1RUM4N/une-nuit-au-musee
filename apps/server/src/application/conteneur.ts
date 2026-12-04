// Racine de composition : assemble domaine, cas d'usage et infrastructure.
// Pour changer une implémentation (ex. dépôt Postgres), c'est ici et nulle part ailleurs.
import { join } from 'node:path';
import { CONFIG, type ConfigEconomie } from '../domain/config.ts';
import { registreParDefaut } from '../domain/minijeux/registre.ts';
import { CatalogueFichier } from '../infrastructure/CatalogueFichier.ts';
import { ClassementMemoire } from '../infrastructure/ClassementMemoire.ts';
import { ClassementPostgres } from '../infrastructure/ClassementPostgres.ts';
import { DepotPartiesMemoire } from '../infrastructure/DepotPartiesMemoire.ts';
import { DepotPartiesPostgres } from '../infrastructure/DepotPartiesPostgres.ts';
import { AnalysteHybride } from '../infrastructure/ia/AnalysteHybride.ts';
import { ClientClaude } from '../infrastructure/ia/ClientClaude.ts';
import { CroupierHybride } from '../infrastructure/ia/CroupierHybride.ts';
import {
  ConsulterClassement, ConsulterPartie, ConsulterVerite, CreerPartie, DetruireSouvenir, Jouer, MemoireCroupier, OuvrirCaisse, RepliqueDifferee, TerminerPartie,
} from './cas-usage.ts';
import type { Catalogue, Classement, DepotParties } from './ports.ts';

export interface Conteneur {
  depot: DepotParties;
  classement: Classement;
  config: ConfigEconomie;
  catalogue: Catalogue;
  creerPartie: CreerPartie;
  consulterPartie: ConsulterPartie;
  ouvrirCaisse: OuvrirCaisse;
  jouer: Jouer;
  detruire: DetruireSouvenir;
  repliqueDifferee: RepliqueDifferee;
  consulterVerite: ConsulterVerite;
  terminerPartie: TerminerPartie;
  consulterClassement: ConsulterClassement;
}

export interface OptionsConteneur {
  cheminCatalogue?: string;
  config?: ConfigEconomie;
  env?: NodeJS.ProcessEnv;
  depot?: DepotParties;
  classement?: Classement;
}

const CATALOGUE = join(import.meta.dirname, '../../data/souvenirs.json');

/** Dépôt Postgres si `DATABASE_URL` est défini et joignable, mémoire seule sinon. */
export async function creerDepot(env: NodeJS.ProcessEnv = process.env, avertir: (m: string) => void = console.warn): Promise<DepotParties> {
  const config = CONFIG;
  if (!env.DATABASE_URL) return new DepotPartiesMemoire(config.dureePartieMaxMs);
  const catalogue = new CatalogueFichier(CATALOGUE).tous();
  try {
    return await DepotPartiesPostgres.connecter(env.DATABASE_URL, { catalogue, config, jeux: registreParDefaut() }, avertir);
  } catch (e) {
    avertir(`Postgres indisponible (${e instanceof Error ? e.message : e}) : parties gardées en mémoire seulement.`);
    return new DepotPartiesMemoire(config.dureePartieMaxMs);
  }
}

/** Hall of Fame dans Postgres si `DATABASE_URL` est défini et joignable, en mémoire sinon. */
export async function creerClassement(env: NodeJS.ProcessEnv = process.env, avertir: (m: string) => void = console.warn): Promise<Classement> {
  const duree = CONFIG.conservationClassementMs;
  if (!env.DATABASE_URL) return new ClassementMemoire(duree);
  try {
    return await ClassementPostgres.connecter(env.DATABASE_URL, duree, avertir);
  } catch (e) {
    avertir(`Postgres indisponible (${e instanceof Error ? e.message : e}) : Hall of Fame gardé en mémoire seulement.`);
    return new ClassementMemoire(duree);
  }
}

export function creerConteneur(o: OptionsConteneur = {}): Conteneur {
  const env = o.env ?? process.env;
  const config = o.config ?? CONFIG;
  const catalogue = new CatalogueFichier(o.cheminCatalogue ?? CATALOGUE);
  const jeux = registreParDefaut();
  const depot = o.depot ?? new DepotPartiesMemoire(config.dureePartieMaxMs);
  const classement = o.classement ?? new ClassementMemoire(config.conservationClassementMs);
  const claude = new ClientClaude(env.ANTHROPIC_API_KEY || undefined, Number(env.CLAUDE_APPELS_PAR_MINUTE ?? 30));
  const croupier = new CroupierHybride(claude, env.CLAUDE_MODELE_CROUPIER ?? 'claude-haiku-5-5', Number(env.CLAUDE_DELAI_MS ?? 2500), config.paliersSerieIA);
  const analyste = new AnalysteHybride(claude, env.CLAUDE_MODELE_ANALYSTE ?? 'claude-haiku-5-5');
  const memoire = new MemoireCroupier();
  const consulterVerite = new ConsulterVerite(catalogue, config, jeux);
  return {
    depot,
    classement,
    config,
    catalogue,
    creerPartie: new CreerPartie(depot, catalogue, config, jeux),
    consulterPartie: new ConsulterPartie(depot),
    ouvrirCaisse: new OuvrirCaisse(depot, croupier, memoire, config, classement),
    jouer: new Jouer(depot, croupier, memoire, config, classement),
    detruire: new DetruireSouvenir(depot, croupier),
    repliqueDifferee: new RepliqueDifferee(croupier, memoire),
    consulterVerite,
    terminerPartie: new TerminerPartie(depot, analyste, consulterVerite, memoire),
    consulterClassement: new ConsulterClassement(classement),
  };
}
