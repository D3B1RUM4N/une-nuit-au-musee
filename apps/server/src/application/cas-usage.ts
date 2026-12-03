// Cas d'usage : une classe par action du joueur. Les routes HTTP, la version curl
// et le serveur MCP appellent exactement les mêmes cas d'usage.
import type { EtatPartie, NomJeu, ResultatCaisse, ResultatFin, ResultatJeu, TypeCaisse, Verite } from '@musee/shared';
import type { ConfigEconomie } from '../domain/config.ts';
import { ErreurJeu } from '../domain/erreurs.ts';
import type { RegistreMiniJeux } from '../domain/minijeux/registre.ts';
import { Partie, type Evenement } from '../domain/Partie.ts';
import { creerRng } from '../domain/rng.ts';
import { calculerVerite } from '../domain/verite.ts';
import type { Analyste, Catalogue, ContexteCroupier, Croupier, DepotParties } from './ports.ts';

/** Dernier événement de chaque partie, pour la réplique IA différée du client 3D. */
export class MemoireCroupier {
  private readonly derniers = new Map<string, { evenements: Evenement[]; contexte: ContexteCroupier }>();
  retenir(id: string, evenements: Evenement[], contexte: ContexteCroupier): void {
    this.derniers.set(id, { evenements, contexte });
    // Borne la mémoire : les parties abandonnées sans bilan ne s'accumulent pas.
    const plusAncien = this.derniers.keys().next().value;
    if (this.derniers.size > 5000 && plusAncien !== undefined) this.derniers.delete(plusAncien);
  }
  lire(id: string) {
    return this.derniers.get(id) ?? null;
  }
  oublier(id: string): void {
    this.derniers.delete(id);
  }
}

function trouver(depot: DepotParties, id: string): Partie {
  const p = depot.trouver(id);
  if (!p) throw new ErreurJeu(`Partie introuvable : ${id}.`, 'introuvable');
  return p;
}

export class CreerPartie {
  constructor(
    private readonly depot: DepotParties,
    private readonly catalogue: Catalogue,
    private readonly config: ConfigEconomie,
    private readonly jeux: RegistreMiniJeux,
  ) {}
  executer(): EtatPartie {
    this.depot.supprimerExpirees();
    const partie = this.depot.creer(
      (id) => new Partie({ id, catalogue: this.catalogue.tous(), config: this.config, jeux: this.jeux, rng: creerRng() }),
    );
    return partie.etat();
  }
}

export class ConsulterPartie {
  constructor(private readonly depot: DepotParties) {}
  executer(id: string): EtatPartie {
    return trouver(this.depot, id).etat();
  }
}

export class OuvrirCaisse {
  constructor(
    private readonly depot: DepotParties,
    private readonly croupier: Croupier,
    private readonly memoire: MemoireCroupier,
  ) {}
  async executer(id: string, type: TypeCaisse, options: { iaDifferee?: boolean } = {}): Promise<ResultatCaisse> {
    const partie = trouver(this.depot, id);
    const r = partie.ouvrirCaisse(type);
    await this.depot.enregistrer(partie);
    const etat = partie.etat();
    const contexte = {
      souvenir: r.souvenir.titre, rarete: r.souvenir.rarete, neurones: etat.neurones,
      replique: r.doublon ? null : r.souvenir.replique_croupier,
    };
    this.memoire.retenir(id, r.evenements, contexte);
    const croupier = await this.croupier.replique(r.evenements, contexte, { ia: !options.iaDifferee });
    const { evenements: _e, ...resultat } = r;
    return { ...resultat, etat, croupier };
  }
}

export class Jouer {
  constructor(
    private readonly depot: DepotParties,
    private readonly croupier: Croupier,
    private readonly memoire: MemoireCroupier,
  ) {}
  async executer(
    id: string, jeu: NomJeu,
    entree: { mise: number; souvenirs: string[]; couleur?: 'rouge' | 'noir' | undefined },
    options: { iaDifferee?: boolean } = {},
  ): Promise<ResultatJeu> {
    const partie = trouver(this.depot, id);
    const r = partie.jouer(jeu, entree.mise, entree.souvenirs, { couleur: entree.couleur });
    await this.depot.enregistrer(partie);
    const etat = partie.etat();
    const contexte = { jeu, mise: r.total, gain: r.gain, neurones: etat.neurones, souvenirsRestants: etat.musee.length };
    this.memoire.retenir(id, r.evenements, contexte);
    const croupier = await this.croupier.replique(r.evenements, contexte, { ia: !options.iaDifferee });
    const { evenements: _e, ...resultat } = r;
    return { ...resultat, etat, croupier };
  }
}

export class RepliqueDifferee {
  constructor(private readonly croupier: Croupier, private readonly memoire: MemoireCroupier) {}
  async executer(id: string) {
    const d = this.memoire.lire(id);
    return d ? this.croupier.replique(d.evenements, d.contexte) : null;
  }
}

export class ConsulterVerite {
  private cache: Verite | null = null;
  constructor(private readonly catalogue: Catalogue, private readonly config: ConfigEconomie, private readonly jeux: RegistreMiniJeux) {}
  executer(): Verite {
    this.cache ??= calculerVerite(this.catalogue.tous(), this.config, this.jeux);
    return this.cache;
  }
}

/** Bilan de fin : calculé une fois, puis la télémétrie détaillée est effacée (RGPD). */
export class TerminerPartie {
  constructor(
    private readonly depot: DepotParties,
    private readonly analyste: Analyste,
    private readonly verite: ConsulterVerite,
    private readonly memoire: MemoireCroupier,
  ) {}

  async arreter(id: string): Promise<ResultatFin> {
    trouver(this.depot, id).arreter();
    return this.bilan(id);
  }

  async bilan(id: string): Promise<ResultatFin> {
    const partie = trouver(this.depot, id);
    if (!partie.fin) throw new ErreurJeu('La partie est encore en cours.');
    let bilan = partie.bilan;
    if (!bilan) {
      const resume = partie.resume();
      bilan = { resume, analyse: await this.analyste.analyser(resume) };
      partie.bilan = bilan;
      partie.effacerTelemetrie();
      this.memoire.oublier(id);
      await this.depot.enregistrer(partie);
    }
    return { etat: partie.etat(), bilan, verite: this.verite.executer() };
  }
}
