import { RARETES, type Bilan, type EtatPartie, type Fin, type NomJeu, type ResumePartie, type Souvenir, type TypeCaisse } from '@musee/shared';
import type { ConfigCaisse, ConfigEconomie } from './config.ts';
import { ErreurJeu } from './erreurs.ts';
import { mesurerManipulation, serieEnCours, type Coup, type Issue } from './historique.ts';
import type { ParamsMiniJeu } from './minijeux/MiniJeu.ts';
import type { RegistreMiniJeux } from './minijeux/registre.ts';
import { choisir, tirerPondere, type Rng } from './rng.ts';

export type TypeEvenement =
  | 'caisse' | 'caisse_rare' | 'doublon' | 'gain' | 'gros_gain' | 'perte' | 'presque'
  | 'souvenir_perdu' | 'souvenir_detruit' | 'faillite' | 'victoire' | 'defaite' | 'abandon'
  | 'serie_pertes' | 'serie_gains' | 'acharnement';

export interface Evenement {
  type: TypeEvenement;
  [cle: string]: unknown;
}

export interface TirageDomaine {
  souvenir: Souvenir;
  doublon: boolean;
  remboursement: number;
  garanti: boolean;
}

export interface ResultatCaisseDomaine {
  caisse: TypeCaisse;
  souvenir: Souvenir;
  doublon: boolean;
  remboursement: number;
  tirages: TirageDomaine[];
  defilement: string[];
  evenements: Evenement[];
}

export interface ResultatJeuDomaine {
  jeu: NomJeu;
  mise: number;
  souvenirs: string[];
  total: number;
  multiplicateur: number;
  gain: number;
  net: number;
  gagne: boolean;
  presque: boolean;
  details: Record<string, unknown>;
  recuperes: string[];
  perdus: string[];
  evenements: Evenement[];
}

interface Telemetrie {
  paris: number;
  caisses: number;
  neuronesMises: number;
  neuronesDepensesCaisses: number;
  gainsTotaux: number;
  ratiosRisque: number[];
  acharnement: number;
  souvenirsMises: number;
  souvenirsPerdus: number;
  souvenirsDetruits: number;
  faillites: number;
  dernierPari: { total: number; gagne: boolean; acharnement?: boolean } | null;
  historique: Coup[];
}

/** Tout ce qu'il faut pour reconstruire une partie à l'identique (sauvegarde). */
export interface InstantanePartie {
  id: string;
  debut: number;
  neurones: number;
  /** Absents des sauvegardes antérieures au Hall of Fame. */
  nom?: string | null;
  record?: number;
  fin: Fin | null;
  finA: number | null;
  musee: string[];
  doublonsDAffilee: number;
  telemetrie: Telemetrie;
  bilan: Bilan | null;
  /** Absent des sauvegardes antérieures au mode prudent. */
  prudent?: boolean;
}

export interface DependancesPartie {
  id: string;
  catalogue: readonly Souvenir[];
  config: ConfigEconomie;
  jeux: RegistreMiniJeux;
  rng: Rng;
  maintenant?: () => number;
  /** Pseudonyme du Hall of Fame ; sans nom, la partie reste hors classement. */
  nom?: string | null;
}

/** Une partie : état du joueur et règles qui le font évoluer. Aucune E/S. */
export class Partie {
  readonly id: string;
  debut: number;
  neurones: number;
  readonly nom: string | null;
  /** Plus haut solde atteint : le score du Hall of Fame. */
  record: number;
  /** Bilan de fin, calculé une seule fois. */
  bilan: Bilan | null = null;
  fin: Fin | null = null;
  finA: number | null = null;
  /** Mode prudent : les coups risqués exigent une confirmation explicite. */
  prudent = false;
  readonly musee = new Set<string>();
  private doublonsDAffilee = 0;
  private telemetrie: Telemetrie = {
    paris: 0, caisses: 0, neuronesMises: 0, neuronesDepensesCaisses: 0, gainsTotaux: 0, ratiosRisque: [],
    acharnement: 0, souvenirsMises: 0, souvenirsPerdus: 0, souvenirsDetruits: 0, faillites: 0, dernierPari: null, historique: [],
  };
  private readonly catalogue: readonly Souvenir[];
  private readonly config: ConfigEconomie;
  private readonly jeux: RegistreMiniJeux;
  private readonly rng: Rng;
  private readonly maintenant: () => number;

  constructor(d: DependancesPartie) {
    this.id = d.id;
    this.catalogue = d.catalogue;
    this.config = d.config;
    this.jeux = d.jeux;
    this.rng = d.rng;
    this.maintenant = d.maintenant ?? Date.now;
    this.debut = this.maintenant();
    this.neurones = d.config.capitalInitial;
    this.record = this.neurones;
    this.nom = d.nom ?? null;
  }

  static restaurer(d: Omit<DependancesPartie, 'id'>, i: InstantanePartie): Partie {
    const p = new Partie({ ...d, id: i.id, nom: i.nom ?? null });
    p.debut = i.debut;
    p.neurones = i.neurones;
    p.record = Math.max(i.record ?? 0, i.neurones);
    p.fin = i.fin;
    p.finA = i.finA;
    p.bilan = i.bilan;
    p.doublonsDAffilee = i.doublonsDAffilee;
    p.prudent = i.prudent ?? false;
    // Les valeurs par défaut complètent une sauvegarde antérieure à l'historique.
    p.telemetrie = { ...p.telemetrie, ...structuredClone(i.telemetrie) };
    // Un souvenir retiré du catalogue depuis la sauvegarde est simplement ignoré.
    for (const id of i.musee) if (d.catalogue.some((s) => s.id === id)) p.musee.add(id);
    return p;
  }

  instantane(): InstantanePartie {
    return {
      id: this.id, debut: this.debut, neurones: this.neurones, nom: this.nom, record: this.record, fin: this.fin, finA: this.finA, musee: [...this.musee],
      doublonsDAffilee: this.doublonsDAffilee, telemetrie: structuredClone(this.telemetrie), bilan: this.bilan, prudent: this.prudent,
    };
  }

  private souvenir(id: string): Souvenir {
    const s = this.catalogue.find((x) => x.id === id);
    if (!s) throw new ErreurJeu(`Souvenir inconnu : ${id}.`);
    return s;
  }

  private verifierEnCours(): void {
    if (this.fin) throw new ErreurJeu(`La partie est terminée (${this.fin}).`, 'partie_finie');
  }

  private verifierFin(evenements: Evenement[]): void {
    this.record = Math.max(this.record, this.neurones);
    if (this.musee.size === this.catalogue.length) this.fin = 'victoire';
    else if (this.neurones < this.config.miseMin && this.musee.size === 0) this.fin = 'defaite';
    else if (this.neurones < this.config.miseMin) {
      this.telemetrie.faillites++;
      evenements.push({ type: 'faillite' });
    }
    if (this.fin) {
      this.finA = this.maintenant();
      evenements.push({ type: this.fin });
    }
  }

  /** Ajoute un coup à l'historique et signale la série en cours quand elle devient notable. */
  private noterCoup(quoi: string, issue: Issue, mise: number, evenements: Evenement[]): void {
    this.telemetrie.historique.push({ quoi, issue, mise });
    const serie = serieEnCours(this.telemetrie.historique)!;
    if (serie.longueur >= this.config.serieMin) {
      evenements.push({ type: issue === 'gain' ? 'serie_gains' : 'serie_pertes', longueur: serie.longueur });
    }
  }

  /** Mode prudent : un coup risqué (grosse part du solde, ou série de pertes) exige `confirmer`. */
  private exigerConfirmation(montant: number, solde: number, confirme: boolean): void {
    if (!this.prudent || confirme) return;
    const { config } = this;
    const serie = serieEnCours(this.telemetrie.historique);
    const serieDePertes = serie?.issue === 'perte' && serie.longueur >= config.serieMin;
    // La mise minimale reste libre : sans elle, un petit solde obligerait à tout confirmer.
    const trop = montant > Math.max(config.miseMin, config.seuilMiseConfirmation * solde);
    if (!serieDePertes && !trop) return;
    throw new ErreurJeu(
      `Mode prudent : ${serieDePertes ? `${serie!.longueur} pertes d'affilée` : `${montant} neurones, plus de ${Math.round(config.seuilMiseConfirmation * 100)} % de ton solde`}. `
      + 'Si tu veux vraiment jouer ce coup, relance-le avec confirmer=true.',
      'confirmation_requise',
    );
  }

  // ---------- Casse-mémoire ----------

  /**
   * Le joueur casse un de ses souvenirs au casse-mémoire : il quitte le musée pour
   * de bon, contre une part de sa valeur en neurones (revendre sa mémoire pour jouer).
   */
  detruire(id: string): { souvenir: Souvenir; gain: number; evenements: Evenement[] } {
    this.verifierEnCours();
    const souvenir = this.souvenir(id);
    if (!this.musee.has(id)) throw new ErreurJeu(`Le souvenir « ${souvenir.titre} » n'est pas dans ton musée.`);
    this.musee.delete(id);
    const gain = Math.floor(souvenir.valeur * this.config.rachatDestruction);
    this.neurones += gain;
    this.telemetrie.souvenirsDetruits++;
    return { souvenir, gain, evenements: [{ type: 'souvenir_detruit', souvenir: id, gain }] };
  }

  // ---------- Caisses ----------

  ouvrirCaisse(type: TypeCaisse, confirme = false): ResultatCaisseDomaine {
    this.verifierEnCours();
    const caisse = this.config.caisses[type];
    if (this.neurones < caisse.prix) {
      throw new ErreurJeu(`Il faut ${caisse.prix} neurones (tu en as ${this.neurones}).`, 'solde_insuffisant');
    }
    this.exigerConfirmation(caisse.prix, this.neurones, confirme);
    this.neurones -= caisse.prix;
    this.telemetrie.caisses++;
    this.telemetrie.neuronesDepensesCaisses += caisse.prix;

    const defilement = Array.from({ length: 12 }, () => choisir(this.rng, this.catalogue).id);
    const evenements: Evenement[] = [];
    const tirages = Array.from({ length: caisse.quantite }, () => this.tirer(caisse, evenements));
    // Un seul souvenir neuf suffit : c'est ce que le joueur retient.
    this.noterCoup(`caisse ${type}`, tirages.some((t) => !t.doublon) ? 'gain' : 'perte', caisse.prix, evenements);
    this.verifierFin(evenements);

    // Mis en avant : le plus rare des nouveaux souvenirs.
    const rang = (t: TirageDomaine) => (t.doublon ? -1 : RARETES.indexOf(t.souvenir.rarete));
    const meilleur = [...tirages].sort((a, b) => rang(b) - rang(a))[0]!;
    return {
      caisse: type,
      souvenir: meilleur.souvenir,
      doublon: tirages.every((t) => t.doublon),
      remboursement: tirages.reduce((s, t) => s + t.remboursement, 0),
      tirages,
      defilement,
      evenements,
    };
  }

  private tirer(caisse: ConfigCaisse, evenements: Evenement[]): TirageDomaine {
    const manquants = this.catalogue.filter((s) => !this.musee.has(s.id));
    let souvenir: Souvenir;
    let garanti = false;
    if (this.doublonsDAffilee >= this.config.garantieAntiDoublons && manquants.length) {
      // Garantie anti-doublons : tirage parmi les manquants, selon les poids de la caisse.
      const poids: Partial<Record<(typeof RARETES)[number], number>> = {};
      for (const r of RARETES) if (caisse.poids[r] > 0 && manquants.some((s) => s.rarete === r)) poids[r] = caisse.poids[r];
      const rarete = Object.keys(poids).length ? tirerPondere(this.rng, poids) : null;
      souvenir = choisir(this.rng, rarete ? manquants.filter((s) => s.rarete === rarete) : manquants);
      garanti = true;
    } else {
      const rarete = tirerPondere(this.rng, caisse.poids);
      souvenir = choisir(this.rng, this.catalogue.filter((s) => s.rarete === rarete));
    }

    if (this.musee.has(souvenir.id)) {
      // 50 % de la valeur, plafonné : sinon les caisses de doublons rapporteraient des neurones.
      const plafond = (caisse.prix / caisse.quantite) * this.config.plafondRemboursement;
      const remboursement = Math.floor(Math.min(souvenir.valeur * this.config.remboursementDoublon, plafond));
      this.neurones += remboursement;
      this.doublonsDAffilee++;
      evenements.push({ type: 'doublon', souvenir: souvenir.id, remboursement });
      return { souvenir, doublon: true, remboursement, garanti };
    }
    this.musee.add(souvenir.id);
    this.doublonsDAffilee = 0;
    const rare = souvenir.rarete === 'epique' || souvenir.rarete === 'legendaire';
    evenements.push({ type: rare ? 'caisse_rare' : 'caisse', souvenir: souvenir.id });
    return { souvenir, doublon: false, remboursement: 0, garanti };
  }

  // ---------- Mini-jeux (mise mixte neurones + souvenirs) ----------

  jouer(nom: NomJeu, mise: number, idsSouvenirs: string[], params: ParamsMiniJeu, confirme = false): ResultatJeuDomaine {
    this.verifierEnCours();
    const jeu = this.jeux.get(nom);
    const { config, telemetrie } = this;
    if (!Number.isInteger(mise) || mise < 0) throw new ErreurJeu('La mise doit être un entier positif.');
    if (mise > this.neurones) throw new ErreurJeu(`Tu n'as que ${this.neurones} neurones.`, 'solde_insuffisant');
    if (mise > config.miseMax) throw new ErreurJeu(`Mise maximale : ${config.miseMax} neurones.`);

    const ids = [...new Set(idsSouvenirs)];
    const mises = ids.map((id) => {
      if (!this.musee.has(id)) throw new ErreurJeu(`Le souvenir « ${id} » n'est pas dans ton musée.`);
      return this.souvenir(id);
    });
    const valeurSouvenirs = mises.reduce((t, s) => t + s.valeur, 0);
    const total = mise + valeurSouvenirs;
    if (total < config.miseMin) throw new ErreurJeu(`Mise minimale : ${config.miseMin} neurones (neurones + souvenirs).`, 'mise_trop_faible');

    this.exigerConfirmation(total, this.neurones + valeurSouvenirs, confirme);

    // Résolution d'abord (un paramètre invalide ne doit rien modifier).
    const resultat = jeu.resoudre(this.rng, params);

    const soldeAvant = this.neurones;
    telemetrie.paris++;
    telemetrie.neuronesMises += mise;
    telemetrie.souvenirsMises += mises.length;
    telemetrie.ratiosRisque.push(total / Math.max(1, soldeAvant + valeurSouvenirs));
    const precedent = telemetrie.dernierPari;
    const acharnement = Boolean(precedent && !precedent.gagne && total > precedent.total);
    if (acharnement) telemetrie.acharnement++;

    // Les souvenirs misés sont convertis en neurones ; on les rachète après le jeu si possible.
    for (const s of mises) this.musee.delete(s.id);
    const gain = Math.floor(total * resultat.multiplicateur);
    this.neurones = this.neurones - mise + gain;
    telemetrie.gainsTotaux += gain;
    const recuperes: string[] = [];
    const perdus: string[] = [];
    for (const s of mises) {
      if (this.neurones >= s.valeur) {
        this.neurones -= s.valeur;
        this.musee.add(s.id);
        recuperes.push(s.id);
      } else {
        perdus.push(s.id);
        telemetrie.souvenirsPerdus++;
      }
    }

    const gagne = gain > total;
    telemetrie.dernierPari = { total, gagne, acharnement };
    const evenements: Evenement[] = [
      { type: gain >= total * 5 ? 'gros_gain' : gagne ? 'gain' : resultat.presque ? 'presque' : 'perte', jeu: nom, total, gain },
      ...perdus.map((id): Evenement => ({ type: 'souvenir_perdu', souvenir: id })),
    ];
    // « premier » : le pari précédent n'était pas déjà de l'acharnement (une martingale en enchaîne beaucoup).
    if (acharnement) evenements.push({ type: 'acharnement', total, precedent: precedent!.total, premier: !precedent!.acharnement });
    this.noterCoup(nom, gagne ? 'gain' : 'perte', total, evenements);
    this.verifierFin(evenements);
    return {
      jeu: nom, mise, souvenirs: ids, total, multiplicateur: resultat.multiplicateur, gain,
      net: this.neurones - soldeAvant, gagne, presque: resultat.presque, details: resultat.details,
      recuperes, perdus, evenements,
    };
  }

  arreter(): Evenement[] {
    this.verifierEnCours();
    this.fin = 'abandon';
    this.finA = this.maintenant();
    return [{ type: 'abandon' }];
  }

  // ---------- Vues ----------

  etat(): EtatPartie {
    return {
      id: this.id,
      neurones: this.neurones,
      musee: [...this.musee],
      progression: { obtenus: this.musee.size, total: this.catalogue.length },
      valeurMusee: [...this.musee].reduce((t, id) => t + this.souvenir(id).valeur, 0),
      fin: this.fin,
      faillite: !this.fin && this.neurones < this.config.miseMin,
      miseMin: this.config.miseMin,
      miseMax: this.config.miseMax,
      nom: this.nom,
      record: this.record,
    };
  }

  resume(): ResumePartie {
    const t = this.telemetrie;
    const moyenne = t.ratiosRisque.length ? t.ratiosRisque.reduce((a, b) => a + b, 0) / t.ratiosRisque.length : 0;
    return {
      fin: this.fin,
      dureeSecondes: Math.round(((this.finA ?? this.maintenant()) - this.debut) / 1000),
      paris: t.paris, caisses: t.caisses, neuronesMises: t.neuronesMises,
      neuronesDepensesCaisses: t.neuronesDepensesCaisses, gainsTotaux: t.gainsTotaux,
      tauxPriseDeRisque: Math.round(moyenne * 100), acharnement: t.acharnement,
      souvenirsMises: t.souvenirsMises, souvenirsPerdus: t.souvenirsPerdus, souvenirsDetruits: t.souvenirsDetruits, faillites: t.faillites,
      soldeFinal: this.neurones, souvenirs: this.musee.size, totalSouvenirs: this.catalogue.length,
      abandonVolontaire: this.fin === 'abandon',
      manipulation: mesurerManipulation(t.historique, this.config.serieMin),
    };
  }

  /** RGPD : efface le détail de la télémétrie une fois le bilan calculé. */
  effacerTelemetrie(): void {
    this.telemetrie.ratiosRisque = [];
    this.telemetrie.dernierPari = null;
    this.telemetrie.historique = [];
  }

  historique(): readonly Coup[] {
    return this.telemetrie.historique;
  }

  /** Pour les tests et la simulation uniquement. */
  ajouterAuMusee(id: string): void {
    this.souvenir(id);
    this.musee.add(id);
  }

  get faillites(): number {
    return this.telemetrie.faillites;
  }
}
