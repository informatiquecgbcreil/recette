import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALIMENT, nutrition, reconnaitre } from '../web/js/aliments.js';
const lignes = (...textes) => textes.map((texte) => ({ texte, groupe: '' }));
import { POUR_LES_TESTS, remplacements } from '../web/js/substitutions.js';

test('reconnaissance : le bon aliment, pas son voisin', () => {
  for (const [nom, id] of [['farine', 'farine'], ['jaunes d’œufs', 'oeuf_jaune'], ['blancs d’œufs', 'oeuf_blanc'], ['beurre doux mou', 'beurre'], ['sel', 'sel']]) {
    assert.equal(reconnaitre(nom)?.id, id, nom);
  }
  assert.equal(reconnaitre('boulons de 12'), null);
});

test('calories : ordre de grandeur juste', () => {
  // 100 g de beurre ≈ 750 kcal, 100 g de sucre ≈ 400 kcal
  const n = nutrition(lignes('100 g de beurre', '100 g de sucre'));
  assert.ok(n.total.kcal > 1050 && n.total.kcal < 1250, `kcal = ${n.total.kcal}`);
  assert.equal(n.oublies.length, 0);
});

test('calories : ce qui n’est pas compté est signalé', () => {
  const n = nutrition(lignes('1 pincée de sel', '3 boulons de 12', 'beurre'));
  assert.deepEqual(n.details.map((d) => d.statut), ['negligeable', 'inconnu', 'sans-poids']);
  assert.equal(n.total.kcal, 0);
});

test('chaque remplacement désigne un aliment connu', () => {
  for (const id of [...Object.keys(POUR_LES_TESTS.T), ...Object.keys(POUR_LES_TESTS.COMME)]) assert.ok(ALIMENT[id], id);
  assert.ok(remplacements('100 g de beurre').length >= 2);
  assert.equal(remplacements('3 boulons').length, 0);
});

test('faux amis : le voisin de rayon ne prend pas la place', () => {
  for (const [nom, id] of [['tomates', 'tomate'], ['tomates pelées', 'tomates_pelees'], ['prunes', 'prune'], ['thé vert', 'the'], ['pâtes', 'pates'], ['pâtes feuilletées', 'pate_feuilletee'], ['pâte de cacao', 'cacao']]) {
    assert.equal(reconnaitre(nom)?.id, id, nom);
  }
  assert.notEqual(reconnaitre('pâte à bombe')?.id, 'pates');
});

test('calories : un litre de bouillon n’est pas un litre de poudre', () => {
  assert.ok(nutrition(lignes('1,2 l de bouillon de volaille')).total.kcal < 150);
  assert.ok(nutrition(lignes('2 bouillons cubes')).total.kcal < 100);
  const [entieres, decortiquees] = ['600 g de crevettes entières', '600 g de crevettes décortiquées'].map((l) => nutrition(lignes(l)).total.kcal);
  assert.equal(entieres * 2, decortiquees);
});

test('calories : une préparation faite dans la recette n’est comptée qu’une fois', () => {
  const praline = [{ groupe: 'Praliné', texte: '100 g de noisettes' }, { groupe: 'Praliné', texte: '100 g de sucre' }];
  const croustillant = { groupe: 'Croustillant', texte: '120 g de praliné amande noisette' };
  const n = nutrition([...praline, croustillant]);
  assert.equal(n.details[2].statut, 'maison');
  assert.equal(n.total.kcal, nutrition(praline).total.kcal);
  assert.ok(nutrition([croustillant]).total.kcal > 500, 'acheté tout prêt, il compte');
  // Un ingrédient brut n'est jamais pris pour une préparation.
  const creme = nutrition([{ groupe: 'Crème', texte: '20 cl de crème liquide' }, { groupe: 'Crème', texte: '20 g de sucre' }, { groupe: 'Ganache', texte: '20 cl de crème liquide' }]);
  assert.ok(creme.details.every((d) => d.statut === 'compte'));
});
