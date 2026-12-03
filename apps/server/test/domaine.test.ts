import { DepotPartiesMemoire } from '../src/infrastructure/DepotPartiesMemoire.ts';
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { CONFIG, type ConfigEconomie } from '../src/domain/config.ts';
import { ErreurJeu } from '../src/domain/erreurs.ts';
import { registreParDefaut } from '../src/domain/minijeux/registre.ts';
import { Partie } from '../src/domain/Partie.ts';
import { creerRng } from '../src/domain/rng.ts';
import { calculerVerite } from '../src/domain/verite.ts';
import { CatalogueFichier } from '../src/infrastructure/CatalogueFichier.ts';

const catalogue = new CatalogueFichier(join(import.meta.dirname, '../data/souvenirs.json')).tous();
const jeux = registreParDefaut();
const partie = (seed = 1, cfg: Partial<ConfigEconomie> = {}) =>
  new Partie({ id: 'test01', catalogue, jeux, rng: creerRng(seed), config: { ...CONFIG, ...cfg } });

describe('Partie', () => {
  it('démarre avec le capital initial et 40 emplacements', () => {
    const e = partie().etat();
    expect(e.neurones).toBe(CONFIG.capitalInitial);
    expect(e.progression.total).toBe(40);
  });

  it('une caisse bronze débite son prix et ajoute un souvenir', () => {
    const p = partie();
    p.ouvrirCaisse('bronze');
    expect(p.musee.size).toBe(1);
    expect(p.neurones).toBe(CONFIG.capitalInitial - CONFIG.caisses.bronze.prix);
  });

  it('une caisse or contient plusieurs souvenirs', () => {
    const r = partie(5).ouvrirCaisse('or');
    expect(r.tirages).toHaveLength(CONFIG.caisses.or.quantite);
  });

  it('refuse une caisse trop chère', () => {
    expect(() => partie(1, { capitalInitial: 5 }).ouvrirCaisse('or')).toThrow(ErreurJeu);
  });

  it('le remboursement des doublons ne rapporte jamais plus que le prix payé', () => {
    const p = partie(2, { capitalInitial: 1e7 });
    for (const s of catalogue) p.ajouterAuMusee(s.id);
    const avant = p.neurones;
    // Musée complet = victoire : on teste sur une partie presque complète.
    const q = partie(3, { capitalInitial: 1e7, garantieAntiDoublons: 1000 });
    catalogue.slice(1).forEach((s) => q.ajouterAuMusee(s.id));
    for (let i = 0; i < 50 && !q.fin; i++) {
      const n = q.neurones;
      const r = q.ouvrirCaisse('or');
      if (r.tirages.every((t) => t.doublon)) expect(q.neurones).toBeLessThan(n);
    }
    expect(avant).toBe(1e7);
  });

  it('vérifie mise minimale, solde et paramètres', () => {
    const p = partie();
    expect(() => p.jouer('roulette', 1, [], { couleur: 'rouge' })).toThrow(/minimale/);
    expect(() => p.jouer('roulette', 99999, [], { couleur: 'rouge' })).toThrow(ErreurJeu);
    expect(() => p.jouer('roulette', 50, [], {})).toThrow(ErreurJeu);
    expect(p.neurones).toBe(CONFIG.capitalInitial); // un paramètre invalide ne coûte rien
  });

  it('roulette : gain x2 ou perte de la mise', () => {
    for (let seed = 1; seed < 30; seed++) {
      const p = partie(seed);
      const r = p.jouer('roulette', 100, [], { couleur: 'rouge' });
      expect(p.neurones).toBe(CONFIG.capitalInitial + (r.gagne ? 100 : -100));
    }
  });

  it('mise mixte : souvenir racheté si le solde suffit, perdu sinon', () => {
    const rare = catalogue.find((s) => s.rarete === 'rare')!;
    for (let seed = 1; seed < 40; seed++) {
      const p = partie(seed, { capitalInitial: 0 });
      p.ajouterAuMusee(rare.id);
      p.ajouterAuMusee(catalogue[0]!.id);
      const r = p.jouer('roulette', 0, [rare.id], { couleur: 'noir' });
      if (r.gagne) {
        expect(p.neurones).toBe(rare.valeur);
        expect(p.musee.has(rare.id)).toBe(true);
      } else {
        expect(p.neurones).toBe(0);
        expect(r.perdus).toEqual([rare.id]);
      }
    }
  });

  it('défaite quand le solde est sous la mise minimale et le musée vide', () => {
    let vu = false;
    for (let seed = 1; seed < 40 && !vu; seed++) {
      const p = partie(seed, { capitalInitial: 0 });
      p.ajouterAuMusee(catalogue[0]!.id);
      if (!p.jouer('roulette', 0, [catalogue[0]!.id], { couleur: 'rouge' }).gagne) {
        expect(p.fin).toBe('defaite');
        vu = true;
      }
    }
    expect(vu).toBe(true);
  });

  it('abandon puis actions refusées', () => {
    const p = partie();
    p.arreter();
    expect(p.fin).toBe('abandon');
    expect(() => p.ouvrirCaisse('bronze')).toThrow(/terminée/);
  });

  it('les quatre mini-jeux se résolvent', () => {
    const p = partie(7, { capitalInitial: 10000 });
    for (const j of ['machine', 'roue', 'grattage'] as const) expect(p.jouer(j, 10, [], {}).multiplicateur).toBeGreaterThanOrEqual(0);
  });
});

describe('Écran de vérité', () => {
  it('tous les jeux ont une espérance négative', () => {
    const v = calculerVerite(catalogue, CONFIG, jeux);
    for (const r of Object.values(v.retourAuJoueur)) expect(r).toBeLessThan(100);
  });
});

describe('dépôt mémoire', () => {
  it('borne le nombre de parties en retirant la plus ancienne', () => {
    const depot = new DepotPartiesMemoire(1000, 2);
    const [a, b, c] = [1, 2, 3].map(() => depot.creer((id) => ({ id, debut: Date.now() }) as Partie));
    expect(depot.trouver(a!.id)).toBeNull();
    expect(depot.trouver(b!.id)).toBe(b);
    expect(depot.trouver(c!.id)).toBe(c);
  });
});

describe('catalogue des souvenirs', () => {
  it('compte 40 souvenirs uniques, plus précieux quand ils sont plus rares', () => {
    expect(new Set(catalogue.map((s) => s.id)).size).toBe(40);
    const valeurs = (r: string) => catalogue.filter((s) => s.rarete === r).map((s) => s.valeur);
    const ordre = ['commun', 'rare', 'epique', 'legendaire'];
    for (let i = 1; i < ordre.length; i++) expect(Math.min(...valeurs(ordre[i]!))).toBeGreaterThan(Math.max(...valeurs(ordre[i - 1]!)));
  });

  it("l'écran de vérité utilise la valeur moyenne de chaque rareté", () => {
    const deux = [10, 30].map((valeur, i) => ({ ...catalogue[0]!, id: `s-${i}`, rarete: 'commun' as const, valeur }));
    const caisse = { nom: 'x', prix: 1, quantite: 1, poids: { commun: 1, rare: 0, epique: 0, legendaire: 0 } };
    const v = calculerVerite(deux, { ...CONFIG, caisses: { bronze: caisse, argent: caisse, or: caisse } }, jeux);
    expect(v.caisses[0]!.valeurMoyenne).toBe(20);
  });
});
