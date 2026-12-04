// Cas d'usage : une classe par action du joueur. Les routes HTTP, la version curl
// et le serveur MCP appellent exactement les mêmes cas d'usage.
import type { EntreeClassement, EtatPartie, NomJeu, ResultatCaisse, ResultatDestruction, ResultatFin, ResultatJeu, TypeCaisse, Verite } from '@musee/shared';
import type { ConfigEconomie } from '../domain/config.ts';
import { ErreurJeu } from '../domain/erreurs.ts';
import { resumerHistorique } from '../domain/historique.ts';
import type { ParamsMiniJeu } from '../domain/minijeux/MiniJeu.ts';
import type { RegistreMiniJeux } from '../domain/minijeux/registre.ts';
import { Partie, type Evenement } from '../domain/Partie.ts';
import { creerRng } from '../domain/rng.ts';
import { calculerVerite } from '../domain/verite.ts';
import type { Analyste, Catalogue, Classement, ContexteCroupier, Croupier, DepotParties } from './ports.ts';

/** Une partie nommée inscrit son record au Hall of Fame après chaque coup. */
function inscrire(classement: Classement, partie: Partie): void {
  if (!partie.nom) return;
  classement.noter({ partie: partie.id, nom: partie.nom, neurones: partie.record, souvenirs: partie.musee.size, quand: Date.now() });
}

/** Dernier événement et dernière réplique de chaque partie : réplique IA différée du client 3D, et pas de répétition. */
export class MemoireCroupier {
  private readonly derniers = new Map<string, { evenements: Evenement[]; contexte: ContexteCroupier; replique: string | null }>();
  retenir(id: string, evenements: Evenement[], contexte: ContexteCroupier): void {
    this.derniers.set(id, { evenements, contexte, replique: this.derniereReplique(id) });
    // Borne la mémoire : les parties abandonnées sans bilan ne s'accumulent pas.
    const plusAncien = this.derniers.keys().next().value;
    if (this.derniers.size > 5000 && plusAncien !== undefined) this.derniers.delete(plusAncien);
  }
  lire(id: string) {
    return this.derniers.get(id) ?? null;
  }
  derniereReplique(id: string): string | null {
    return this.derniers.get(id)?.replique ?? null;
  }
  noterReplique(id: string, texte: string): void {
    const d = this.derniers.get(id);
    if (d) d.replique = texte;
  }
  oublier(id: string): void {
    this.derniers.delete(id);
  }
}

/** Ce que le croupier sait de la partie, en quelques mots (chaque caractère envoyé à l'IA coûte). */
function contexteCommun(partie: Partie, etat: EtatPartie, config: ConfigEconomie, memoire: MemoireCroupier): ContexteCroupier {
  return {
    ...resumerHistorique(partie.historique()),
    solde: `${etat.neurones} (départ ${config.capitalInitial})`,
    musee: `${etat.progression.obtenus}/${etat.progression.total}`,
    precedente: memoire.derniereReplique(partie.id),
  };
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
  executer(nom?: string, options: { prudent?: boolean } = {}): EtatPartie {
    this.depot.supprimerExpirees();
    const partie = this.depot.creer((id) => {
      const p = new Partie({ id, nom, catalogue: this.catalogue.tous(), config: this.config, jeux: this.jeux, rng: creerRng() });
      p.prudent = options.prudent ?? false;
      return p;
    });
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
    private readonly config: ConfigEconomie,
    private readonly classement: Classement,
  ) {}
  async executer(id: string, type: TypeCaisse, options: { iaDifferee?: boolean; confirmer?: boolean } = {}): Promise<ResultatCaisse> {
    const partie = trouver(this.depot, id);
    const r = partie.ouvrirCaisse(type, options.confirmer);
    await this.depot.enregistrer(partie);
    inscrire(this.classement, partie);
    const etat = partie.etat();
    const contexte = {
      coup: `caisse ${type}, ${r.doublon ? 'perte' : 'gain'}`, souvenir: r.souvenir.titre, rarete: r.souvenir.rarete,
      ...contexteCommun(partie, etat, this.config, this.memoire),
      replique: r.doublon ? null : r.souvenir.replique_croupier,
    };
    this.memoire.retenir(id, r.evenements, contexte);
    const croupier = await this.croupier.replique(r.evenements, contexte, { ia: !options.iaDifferee });
    this.memoire.noterReplique(id, croupier.texte);
    const { evenements: _e, ...resultat } = r;
    return { ...resultat, etat, croupier };
  }
}

export class Jouer {
  constructor(
    private readonly depot: DepotParties,
    private readonly croupier: Croupier,
    private readonly memoire: MemoireCroupier,
    private readonly config: ConfigEconomie,
    private readonly classement: Classement,
  ) {}
  async executer(
    id: string, jeu: NomJeu,
    entree: { mise: number; souvenirs: string[] } & ParamsMiniJeu,
    options: { iaDifferee?: boolean; confirmer?: boolean } = {},
  ): Promise<ResultatJeu> {
    const partie = trouver(this.depot, id);
    const r = partie.jouer(jeu, entree.mise, entree.souvenirs, { couleur: entree.couleur, pari: entree.pari, numeros: entree.numeros }, options.confirmer);
    await this.depot.enregistrer(partie);
    inscrire(this.classement, partie);
    const etat = partie.etat();
    const contexte = {
      coup: `${jeu}, ${r.gagne ? 'gain' : 'perte'}, mise ${r.total}, gain ${r.gain}`,
      ...contexteCommun(partie, etat, this.config, this.memoire),
    };
    this.memoire.retenir(id, r.evenements, contexte);
    const croupier = await this.croupier.replique(r.evenements, contexte, { ia: !options.iaDifferee });
    this.memoire.noterReplique(id, croupier.texte);
    const { evenements: _e, ...resultat } = r;
    return { ...resultat, etat, croupier };
  }
}

/** Casse-mémoire : un souvenir cassé quitte le musée contre une part de sa valeur. Réplique écrite seulement (un appel par brique). */
export class DetruireSouvenir {
  constructor(private readonly depot: DepotParties, private readonly croupier: Croupier) {}
  async executer(id: string, idSouvenir: string): Promise<ResultatDestruction> {
    const partie = trouver(this.depot, id);
    const r = partie.detruire(idSouvenir);
    await this.depot.enregistrer(partie);
    const croupier = await this.croupier.replique(r.evenements, { coup: `souvenir cassé, +${r.gain}` }, { ia: false });
    return { souvenir: r.souvenir, gain: r.gain, etat: partie.etat(), croupier };
  }
}

export class RepliqueDifferee {
  constructor(private readonly croupier: Croupier, private readonly memoire: MemoireCroupier) {}
  async executer(id: string) {
    const d = this.memoire.lire(id);
    if (!d) return null;
    const r = await this.croupier.replique(d.evenements, d.contexte);
    this.memoire.noterReplique(id, r.texte);
    return r;
  }
}

/** Hall of Fame : les meilleurs records de neurones, du premier au n-ième. */
export class ConsulterClassement {
  constructor(private readonly classement: Classement) {}
  executer(n = 10): EntreeClassement[] {
    return this.classement.meilleurs(n).map((l, i) => ({ rang: i + 1, nom: l.nom, neurones: l.neurones, souvenirs: l.souvenirs }));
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
