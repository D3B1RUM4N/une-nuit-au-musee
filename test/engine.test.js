import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creerPartie, ouvrirCaisse, jouer, arreter, etat, ErreurJeu } from '../server/game/engine.js';
import { CONFIG } from '../server/game/config.js';

const catalogue = JSON.parse(readFileSync(new URL('../server/data/souvenirs.json', import.meta.url)));
const partie = (seed = 1, cfg = {}) => creerPartie(catalogue, { id: 't', seed, config: { ...CONFIG, ...cfg } });

test('capital initial et état', () => {
  const p = partie();
  assert.equal(etat(p).neurones, CONFIG.capitalInitial);
  assert.equal(etat(p).progression.total, 40);
});

test('ouvrir une caisse débite et ajoute un souvenir', () => {
  const p = partie();
  const r = ouvrirCaisse(p, 'bronze');
  assert.equal(p.musee.size, 1);
  assert.equal(p.neurones, CONFIG.capitalInitial - CONFIG.caisses.bronze.prix);
  assert.ok(r.souvenir.id);
});

test('doublon remboursé à 50 % puis garantie anti-doublons', () => {
  const unSeul = [catalogue[0], catalogue[1]];
  const p = creerPartie(unSeul, { seed: 3, config: { ...CONFIG, capitalInitial: 100000,
    caisses: { t: { prix: 10, poids: { commun: 1, rare: 0, epique: 0, legendaire: 0 } } } } });
  p.musee.add(unSeul[0].id);
  p.doublonsDAffilee = CONFIG.garantieAntiDoublons;
  const r = ouvrirCaisse(p, 't');
  assert.equal(r.garanti, true);
  assert.equal(r.souvenir.id, unSeul[1].id);
  assert.equal(p.fin, 'victoire');
});

test('caisse trop chère refusée', () => {
  const p = partie(1, { capitalInitial: 5 });
  assert.throws(() => ouvrirCaisse(p, 'or'), ErreurJeu);
});

test('mise minimale et solde vérifiés', () => {
  const p = partie();
  assert.throws(() => jouer(p, 'roulette', { mise: 1, couleur: 'rouge' }), /minimale/);
  assert.throws(() => jouer(p, 'roulette', { mise: 99999, couleur: 'rouge' }), ErreurJeu);
  assert.throws(() => jouer(p, 'roulette', { mise: 50, couleur: 'bleu' }), ErreurJeu);
});

test('roulette : gain x2 ou perte de la mise', () => {
  for (let seed = 1; seed < 30; seed++) {
    const p = partie(seed);
    const r = jouer(p, 'roulette', { mise: 100, couleur: 'rouge' });
    assert.equal(p.neurones, CONFIG.capitalInitial + (r.gagne ? 100 : -100));
  }
});

test('mise mixte : souvenir racheté si le solde suffit, perdu sinon', () => {
  const s = catalogue.find((x) => x.rarete === 'rare'); // 150
  for (let seed = 1; seed < 40; seed++) {
    const p = partie(seed, { capitalInitial: 0 });
    p.musee.add(s.id);
    p.musee.add(catalogue[0].id); // pour ne pas finir en défaite immédiate
    const r = jouer(p, 'roulette', { souvenirs: [s.id], couleur: 'noir' });
    if (r.gagne) {
      // gain 300, rachat 150 -> garde le souvenir et +150
      assert.equal(p.neurones, 150);
      assert.ok(p.musee.has(s.id));
    } else {
      assert.equal(p.neurones, 0);
      assert.ok(!p.musee.has(s.id));
      assert.deepEqual(r.perdus, [s.id]);
    }
  }
});

test('défaite : solde sous la mise minimale et musée vide', () => {
  const s = catalogue[0];
  let vu = false;
  for (let seed = 1; seed < 40 && !vu; seed++) {
    const p = partie(seed, { capitalInitial: 0 });
    p.musee.add(s.id);
    const r = jouer(p, 'roulette', { souvenirs: [s.id], couleur: 'rouge' });
    if (!r.gagne) { assert.equal(p.fin, 'defaite'); vu = true; }
  }
  assert.ok(vu);
});

test('abandon puis actions refusées', () => {
  const p = partie();
  arreter(p);
  assert.equal(p.fin, 'abandon');
  assert.throws(() => ouvrirCaisse(p, 'bronze'), /terminée/);
});

test('les quatre jeux se résolvent', () => {
  const p = partie(7, { capitalInitial: 10000 });
  for (const jeu of ['machine', 'roue', 'grattage']) {
    const r = jouer(p, jeu, { mise: 10 });
    assert.ok(r.multiplicateur >= 0);
  }
});

test('caisse à plusieurs souvenirs', () => {
  const p = partie(5);
  const r = ouvrirCaisse(p, 'or');
  assert.equal(r.tirages.length, CONFIG.caisses.or.quantite);
  assert.ok(p.musee.size >= 1 && p.musee.size <= CONFIG.caisses.or.quantite);
});
