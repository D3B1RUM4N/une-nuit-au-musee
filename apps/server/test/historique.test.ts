import { describe, expect, it, vi } from 'vitest';
import { join } from 'node:path';
import { CONFIG } from '../src/domain/config.ts';
import { mesurerManipulation, resumerHistorique } from '../src/domain/historique.ts';
import type { MiniJeu } from '../src/domain/minijeux/MiniJeu.ts';
import { RegistreMiniJeux } from '../src/domain/minijeux/registre.ts';
import { Partie, type Evenement } from '../src/domain/Partie.ts';
import { creerRng } from '../src/domain/rng.ts';
import { CatalogueFichier } from '../src/infrastructure/CatalogueFichier.ts';
import type { ClientClaude } from '../src/infrastructure/ia/ClientClaude.ts';
import { CroupierHybride } from '../src/infrastructure/ia/CroupierHybride.ts';
import { REPLIQUES } from '../src/infrastructure/ia/repliques.ts';

const catalogue = new CatalogueFichier(join(import.meta.dirname, '../data/souvenirs.json')).tous();

/** Roulette truquée : le multiplicateur du prochain coup est choisi par le test. */
function partieTruquee(capitalInitial = 10_000) {
  const truc = { multiplicateur: 0 };
  const roulette: MiniJeu = { nom: 'roulette', resoudre: () => ({ multiplicateur: truc.multiplicateur, details: {}, presque: false }), retourAuJoueur: () => 0.97 };
  const partie = new Partie({ id: 'hist01', catalogue, jeux: new RegistreMiniJeux([roulette]), rng: creerRng(1), config: { ...CONFIG, capitalInitial } });
  const jouer = (multiplicateur: number, mise = 50) => {
    truc.multiplicateur = multiplicateur;
    return partie.jouer('roulette', mise, [], {}).evenements;
  };
  return { partie, jouer };
}

const types = (evenements: Evenement[]) => evenements.map((e) => e.type);

describe('Historique des coups', () => {
  it('note chaque mini-jeu avec son issue', () => {
    const { partie, jouer } = partieTruquee();
    jouer(2);
    jouer(0);
    expect(partie.historique().map((c) => c.issue)).toEqual(['gain', 'perte']);
  });

  it("une caisse est un gain dès qu'elle contient un souvenir neuf, une perte si elle ne donne que des doublons", () => {
    const { partie } = partieTruquee();
    partie.ouvrirCaisse('bronze');
    expect(partie.historique().at(-1)?.issue).toBe('gain');
    const { partie: pleine } = partieTruquee();
    catalogue.forEach((s) => pleine.ajouterAuMusee(s.id));
    expect(pleine.ouvrirCaisse('bronze').doublon).toBe(true);
    expect(pleine.historique().at(-1)?.issue).toBe('perte');
  });

  it(`signale une série de pertes à partir de ${CONFIG.serieMin} coups, avec sa longueur`, () => {
    const { jouer } = partieTruquee();
    expect(types(jouer(0))).not.toContain('serie_pertes');
    expect(types(jouer(0))).not.toContain('serie_pertes');
    const e = jouer(0).find((x) => x.type === 'serie_pertes');
    expect(e?.longueur).toBe(3);
  });

  it('une série mêle caisses et mini-jeux, et un gain la casse', () => {
    const { partie, jouer } = partieTruquee();
    jouer(2);
    partie.ouvrirCaisse('bronze');
    expect(types(jouer(2))).toContain('serie_gains');
    expect(types(jouer(0))).not.toContain('serie_gains');
  });

  it('signale l\'acharnement : mise plus grosse juste après un pari perdu', () => {
    const { jouer } = partieTruquee();
    jouer(0, 50);
    expect(types(jouer(0, 100))).toContain('acharnement');
    expect(types(jouer(0, 100))).not.toContain('acharnement');
  });

  it("marque le premier acharnement d'une suite (martingale)", () => {
    const { jouer } = partieTruquee();
    jouer(0, 50);
    expect(jouer(0, 100).find((e) => e.type === 'acharnement')?.premier).toBe(true);
    expect(jouer(0, 200).find((e) => e.type === 'acharnement')?.premier).toBe(false);
  });

  it("résume l'historique en une ligne compacte : série en cours et derniers coups", () => {
    const { partie, jouer } = partieTruquee();
    [2, 0, 0, 0].forEach((m) => jouer(m));
    expect(resumerHistorique(partie.historique())).toEqual({ serie: '3 pertes', derniers: 'GPPP' });
    expect(resumerHistorique([])).toEqual({ serie: null, derniers: '' });
  });

  it("garde seulement les derniers coups dans le résumé", () => {
    const { partie, jouer } = partieTruquee();
    for (let i = 0; i < 15; i++) jouer(2);
    expect(resumerHistorique(partie.historique()).derniers).toHaveLength(10);
  });

  it('est effacé avec la télémétrie (RGPD) et une ancienne sauvegarde sans historique se restaure', () => {
    const { partie, jouer } = partieTruquee();
    jouer(0);
    partie.effacerTelemetrie();
    expect(partie.historique()).toEqual([]);
    const ancienne = partie.instantane();
    delete (ancienne.telemetrie as Partial<typeof ancienne.telemetrie>).historique;
    const restauree = Partie.restaurer({ catalogue, jeux: new RegistreMiniJeux([]), rng: creerRng(1), config: CONFIG }, ancienne);
    expect(restauree.historique()).toEqual([]);
  });
});

describe('Croupier et historique', () => {
  const claude = () => ({ actif: true, appeler: vi.fn(async (_o: { message: string }) => 'Réplique IA.') });
  const serie = (longueur: number): Evenement[] => [{ type: 'perte' }, { type: 'serie_pertes', longueur }];

  it(`appelle l'IA aux paliers ${CONFIG.paliersSerieIA.join(' et ')} d'une série, en réplique écrite entre les deux`, async () => {
    const c = claude();
    const croupier = new CroupierHybride(c as unknown as ClientClaude, 'modele', 1000, CONFIG.paliersSerieIA);
    for (const longueur of [3, 4, 5, 6, 7]) await croupier.replique(serie(longueur), {});
    expect(c.appeler).toHaveBeenCalledTimes(2);
  });

  it("n'appelle l'IA qu'au premier acharnement d'une suite", async () => {
    const c = claude();
    const croupier = new CroupierHybride(c as unknown as ClientClaude, 'modele', 1000, CONFIG.paliersSerieIA);
    await croupier.replique([{ type: 'perte' }, { type: 'acharnement', premier: true }], {});
    const suivant = await croupier.replique([{ type: 'perte' }, { type: 'acharnement', premier: false }], {});
    expect(c.appeler).toHaveBeenCalledTimes(1);
    expect(suivant.source).toBe('ecrite');
  });

  it("envoie un résumé compact et la réplique précédente, sans la réplique écrite d'un souvenir", async () => {
    const c = claude();
    const croupier = new CroupierHybride(c as unknown as ClientClaude, 'modele', 1000, CONFIG.paliersSerieIA);
    await croupier.replique(serie(3), { serie: '3 pertes', derniers: 'GPPP', replique: 'texte du souvenir', precedente: 'Encore un effort.' });
    const { message } = c.appeler.mock.calls[0]![0];
    expect(message).toContain('serie_pertes');
    expect(message).toContain('derniers: GPPP');
    expect(message).toContain('Encore un effort.');
    expect(message).not.toContain('texte du souvenir');
    expect(message).not.toContain('{');
  });

  it('ne tire jamais deux fois de suite la même réplique écrite', async () => {
    const croupier = new CroupierHybride({ actif: false } as unknown as ClientClaude, 'modele', 1000, CONFIG.paliersSerieIA, () => 0);
    const premiere = REPLIQUES.perte![0]!;
    const r = await croupier.replique([{ type: 'perte' }], { precedente: premiere });
    expect(r.texte).not.toBe(premiere);
  });

  it('a des répliques écrites pour les séries et l\'acharnement (jeu sans clé API)', () => {
    for (const type of ['serie_pertes', 'serie_gains', 'acharnement'] as const) expect(REPLIQUES[type]?.length).toBeGreaterThan(1);
  });
});

describe('Manipulation mesurée', () => {
  it('compte relances, mises augmentées et coups après le palier', () => {
    const p = (mise: number) => ({ quoi: 'roulette', issue: 'perte' as const, mise });
    const g = (mise: number) => ({ quoi: 'roulette', issue: 'gain' as const, mise });
    // P50 P50 P100 P100 G100 P100 : 4 relances (la dernière est le gain), 1 mise augmentée, série max 4, 2 coups après le palier
    const m = mesurerManipulation([p(50), p(50), p(100), p(100), g(100), p(100)], 3);
    expect(m).toEqual({ relancesApresPerte: 4, misesAugmenteesApresPerte: 1, serieDePertesMax: 4, coupsApresPalier: 2 });
  });
  it('ignore les caisses', () => {
    const c = (mise: number) => ({ quoi: 'caisse bronze', issue: 'perte' as const, mise });
    const p = (mise: number) => ({ quoi: 'roulette', issue: 'perte' as const, mise });
    const m = mesurerManipulation([p(200), c(40), p(100)], 3);
    expect(m).toEqual({ relancesApresPerte: 1, misesAugmenteesApresPerte: 0, serieDePertesMax: 2, coupsApresPalier: 0 });
  });
  it('historique vide : tout à zéro', () => {
    expect(mesurerManipulation([], 3)).toEqual({ relancesApresPerte: 0, misesAugmenteesApresPerte: 0, serieDePertesMax: 0, coupsApresPalier: 0 });
  });
});

describe('Mode prudent', () => {
  it('refuse une grosse mise sans confirmation, l\'accepte avec', () => {
    const { partie } = partieTruquee(1000);
    partie.prudent = true;
    expect(() => partie.jouer('roulette', 500, [], {})).toThrow(/confirmer=true/);
    expect(partie.neurones).toBe(1000);
    expect(() => partie.jouer('roulette', 500, [], {}, true)).not.toThrow();
  });
  it('refuse de rejouer après une série de pertes', () => {
    const { partie, jouer } = partieTruquee(10_000);
    partie.prudent = true;
    for (let i = 0; i < CONFIG.serieMin; i++) jouer(0, 50);
    expect(() => partie.jouer('roulette', 50, [], {})).toThrow(/pertes d'affilée/);
  });
  it('la mise minimale reste libre même avec un petit solde', () => {
    const { partie } = partieTruquee(CONFIG.miseMin * 2);
    partie.prudent = true;
    expect(() => partie.jouer('roulette', CONFIG.miseMin, [], {})).not.toThrow();
  });
  it('une caisse chère ou après une série de pertes exige confirmation', () => {
    const { partie, jouer } = partieTruquee(10_000);
    partie.prudent = true;
    for (let i = 0; i < CONFIG.serieMin; i++) jouer(0, 50);
    expect(() => partie.ouvrirCaisse('bronze')).toThrow(/confirmer=true/);
    expect(() => partie.ouvrirCaisse('bronze', true)).not.toThrow();
  });
  it('hors mode prudent, rien ne change', () => {
    const { partie, jouer } = partieTruquee(1000);
    for (let i = 0; i < CONFIG.serieMin; i++) jouer(0, 50);
    expect(() => partie.jouer('roulette', 500, [], {})).not.toThrow();
  });
  it('le drapeau survit à la sauvegarde', () => {
    const { partie } = partieTruquee();
    partie.prudent = true;
    expect(partie.instantane().prudent).toBe(true);
  });
});
