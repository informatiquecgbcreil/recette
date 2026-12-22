import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALIMENT, nutrition, reconnaitre } from '../web/js/aliments.js';
import { POUR_LES_TESTS, remplacements } from '../web/js/substitutions.js';

test('reconnaissance : le bon aliment, pas son voisin', () => {
  for (const [nom, id] of [['farine', 'farine'], ['jaunes d’œufs', 'oeuf_jaune'], ['blancs d’œufs', 'oeuf_blanc'], ['beurre doux mou', 'beurre'], ['sel', 'sel']]) {
    assert.equal(reconnaitre(nom)?.id, id, nom);
  }
  assert.equal(reconnaitre('boulons de 12'), null);
});

test('calories : ordre de grandeur juste', () => {
  // 100 g de beurre ≈ 750 kcal, 100 g de sucre ≈ 400 kcal
  const n = nutrition(['100 g de beurre', '100 g de sucre']);
  assert.ok(n.total.kcal > 1050 && n.total.kcal < 1250, `kcal = ${n.total.kcal}`);
  assert.equal(n.oublies.length, 0);
});

test('calories : ce qui n’est pas compté est signalé', () => {
  const n = nutrition(['1 pincée de sel', '3 boulons de 12', 'beurre']);
  assert.deepEqual(n.details.map((d) => d.statut), ['negligeable', 'inconnu', 'sans-poids']);
  assert.equal(n.total.kcal, 0);
});

test('chaque remplacement désigne un aliment connu', () => {
  for (const id of [...Object.keys(POUR_LES_TESTS.T), ...Object.keys(POUR_LES_TESTS.COMME)]) assert.ok(ALIMENT[id], id);
  assert.ok(remplacements('100 g de beurre').length >= 2);
  assert.equal(remplacements('3 boulons').length, 0);
});
