// Racine de composition : assemble domaine, cas d'usage et infrastructure.
// Pour changer une implémentation (ex. dépôt Postgres), c'est ici et nulle part ailleurs.
import { join } from 'node:path';
import { CONFIG, type ConfigEconomie } from '../domain/config.ts';
import { registreParDefaut } from '../domain/minijeux/registre.ts';
import { CatalogueFichier } from '../infrastructure/CatalogueFichier.ts';
import { DepotPartiesMemoire } from '../infrastructure/DepotPartiesMemoire.ts';
import { AnalysteHybride } from '../infrastructure/ia/AnalysteHybride.ts';
import { ClientClaude } from '../infrastructure/ia/ClientClaude.ts';
import { CroupierHybride } from '../infrastructure/ia/CroupierHybride.ts';
import {
  ConsulterPartie, ConsulterVerite, CreerPartie, Jouer, MemoireCroupier, OuvrirCaisse, RepliqueDifferee, TerminerPartie,
} from './cas-usage.ts';
import type { Catalogue } from './ports.ts';

export interface Conteneur {
  config: ConfigEconomie;
  catalogue: Catalogue;
  creerPartie: CreerPartie;
  consulterPartie: ConsulterPartie;
  ouvrirCaisse: OuvrirCaisse;
  jouer: Jouer;
  repliqueDifferee: RepliqueDifferee;
  consulterVerite: ConsulterVerite;
  terminerPartie: TerminerPartie;
}

export interface OptionsConteneur {
  cheminCatalogue?: string;
  config?: ConfigEconomie;
  env?: NodeJS.ProcessEnv;
}

export function creerConteneur(o: OptionsConteneur = {}): Conteneur {
  const env = o.env ?? process.env;
  const config = o.config ?? CONFIG;
  const catalogue = new CatalogueFichier(o.cheminCatalogue ?? join(import.meta.dirname, '../../data/souvenirs.json'));
  const jeux = registreParDefaut();
  const depot = new DepotPartiesMemoire(config.dureePartieMaxMs);
  const claude = new ClientClaude(env.ANTHROPIC_API_KEY || undefined, Number(env.CLAUDE_APPELS_PAR_MINUTE ?? 30));
  const croupier = new CroupierHybride(claude, env.CLAUDE_MODELE_CROUPIER ?? 'claude-haiku-5-5', Number(env.CLAUDE_DELAI_MS ?? 2500));
  const analyste = new AnalysteHybride(claude, env.CLAUDE_MODELE_ANALYSTE ?? 'claude-haiku-5-5');
  const memoire = new MemoireCroupier();
  const consulterVerite = new ConsulterVerite(catalogue, config, jeux);
  return {
    config,
    catalogue,
    creerPartie: new CreerPartie(depot, catalogue, config, jeux),
    consulterPartie: new ConsulterPartie(depot),
    ouvrirCaisse: new OuvrirCaisse(depot, croupier, memoire),
    jouer: new Jouer(depot, croupier, memoire),
    repliqueDifferee: new RepliqueDifferee(croupier, memoire),
    consulterVerite,
    terminerPartie: new TerminerPartie(depot, analyste, consulterVerite, memoire),
  };
}
